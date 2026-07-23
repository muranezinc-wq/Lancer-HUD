import OBR, { buildShape, buildText } from "https://esm.sh/@owlbear-rodeo/sdk";

// Mesma chave usada pelo painel lateral (main.js) para ler/escrever os stats
const STATS_KEY = "com.centelha.lancer-hud/stats";
// Chave usada só pelos itens (formas/texto) que este script cria e gerencia
const MARKER_KEY = "com.centelha.lancer-hud/hud-marker";

function pipString(stat) {
  const total = Math.max(1, stat?.max ?? 0);
  const filled = Math.max(0, Math.min(stat?.current ?? 0, total));
  return "■".repeat(filled) + "□".repeat(total - filled);
}

// Calcula a posição/tamanho reais do token na cena
async function getImageBounds(token) {
  const sceneDpi = await OBR.scene.grid.getDpi();
  const dpiScale = sceneDpi / token.grid.dpi;
  const width = token.image.width * dpiScale * token.scale.x;
  const height = token.image.height * dpiScale * token.scale.y;
  const offsetX = (token.grid.offset.x / token.image.width) * width;
  const offsetY = (token.grid.offset.y / token.image.height) * height;

  return {
    position: {
      x: token.position.x - offsetX,
      y: token.position.y - offsetY,
    },
    width,
    height,
  };
}

// Monta a lista de peças (formas + texto) que compõem a mini-HUD,
// posicionadas logo abaixo do token
function buildLayout(bounds, stats) {
  const rowH = Math.max(10, bounds.height * 0.11);
  const gap = rowH * 0.25;
  const barW = bounds.width;
  const fontSize = rowH * 0.8;
  const padding = rowH * 0.2;

  const startX = bounds.position.x;
  const panelTop = bounds.position.y + bounds.height + bounds.height * 0.06;
  let y = panelTop + padding;

  const specs = [];

  const mechName = stats.mechName || "Mech";
  specs.push({ role: "mechName", type: "text", z: 4, x: startX, y, width: barW, height: rowH, text: mechName });
  y += rowH + gap;

  const hp = stats.hp || { current: 0, max: 1 };
  const hpPct = hp.max ? Math.max(0, Math.min(1, hp.current / hp.max)) : 0;
  specs.push({ role: "hpBg", type: "shape", z: 2, x: startX, y, width: barW, height: rowH, color: "#0b1a24" });
  specs.push({ role: "hpFill", type: "shape", z: 3, x: startX, y, width: barW * hpPct, height: rowH, color: "#4fd8ff" });
  specs.push({ role: "hpText", type: "text", z: 4, x: startX, y, width: barW, height: rowH, text: `${hp.current} / ${hp.max}` });
  y += rowH + gap;

  const structure = stats.structure || { current: 0, max: 4 };
  const stress = stats.stress || { current: 0, max: 4 };
  const structTxt = `Estrutura ${pipString(structure)}   Estresse ${pipString(stress)}`;
  specs.push({ role: "structureStress", type: "text", z: 4, x: startX, y, width: barW, height: rowH, text: structTxt });
  y += rowH + gap;

  const heat = stats.heat || { current: 0, max: 8 };
  const heatPct = heat.max ? Math.max(0, Math.min(1, heat.current / heat.max)) : 0;
  specs.push({ role: "heatBg", type: "shape", z: 2, x: startX, y, width: barW, height: rowH, color: "#0b1a24" });
  specs.push({ role: "heatFill", type: "shape", z: 3, x: startX, y, width: barW * heatPct, height: rowH, color: "#e0913a" });
  specs.push({
    role: "heatRedline",
    type: "shape",
    z: 3.5,
    x: startX + barW * 0.75,
    y,
    width: Math.max(1, barW * 0.01),
    height: rowH,
    color: "#aa3333",
  });
  specs.push({ role: "heatText", type: "text", z: 4, x: startX, y, width: barW, height: rowH, text: `${heat.current} / ${heat.max}` });
  y += rowH;

  // painel de fundo, atrás de tudo, cobrindo a HUD inteira
  specs.unshift({
    role: "panelBg",
    type: "shape",
    z: 1,
    x: startX - padding,
    y: panelTop,
    width: barW + padding * 2,
    height: y + padding - panelTop,
    color: "#050b12",
  });

  return { specs, fontSize };
}

function materialize(spec, token, fontSize) {
  if (spec.type === "shape") {
    return buildShape()
      .shapeType("RECTANGLE")
      .position({ x: spec.x, y: spec.y })
      .width(spec.width)
      .height(spec.height)
      .fillColor(spec.color)
      .fillOpacity(1)
      .strokeWidth(0)
      .attachedTo(token.id)
      .layer(token.layer)
      .zIndex((token.zIndex ?? 0) + spec.z)
      .locked(true)
      .disableHit(true)
      .disableAttachmentBehavior(["ROTATION"])
      .visible(token.visible !== false)
      .name("Lancer HUD")
      .build();
  }

  return buildText()
    .textType("PLAIN")
    .plainText(spec.text)
    .position({ x: spec.x, y: spec.y })
    .width(spec.width)
    .height(spec.height)
    .textAlign("CENTER")
    .textAlignVertical("MIDDLE")
    .fontSize(fontSize)
    .fontWeight(600)
    .strokeColor("black")
    .strokeWidth(2)
    .lineHeight(1)
    .attachedTo(token.id)
    .layer(token.layer)
    .zIndex((token.zIndex ?? 0) + spec.z)
    .locked(true)
    .disableHit(true)
    .disableAttachmentBehavior(["ROTATION"])
    .visible(token.visible !== false)
    .name("Lancer HUD")
    .build();
}

async function sync() {
  const allItems = await OBR.scene.items.getItems();

  const tokensWithStats = allItems.filter((item) => item.metadata && item.metadata[STATS_KEY]);
  const hudItems = allItems.filter((item) => item.metadata && item.metadata[MARKER_KEY]);

  const hudGroupsByToken = new Map();
  for (const h of hudItems) {
    const srcId = h.metadata[MARKER_KEY].sourceId;
    if (!hudGroupsByToken.has(srcId)) hudGroupsByToken.set(srcId, []);
    hudGroupsByToken.get(srcId).push(h);
  }

  const validIds = new Set(tokensWithStats.map((t) => t.id));

  // remove HUDs cujo token de origem não existe mais
  const orphanIds = [];
  for (const [srcId, group] of hudGroupsByToken) {
    if (!validIds.has(srcId)) orphanIds.push(...group.map((g) => g.id));
  }
  if (orphanIds.length) {
    await OBR.scene.items.deleteItems(orphanIds);
  }

  for (const token of tokensWithStats) {
    const stats = token.metadata[STATS_KEY];
    const bounds = await getImageBounds(token);

    const signature = JSON.stringify({
      stats,
      bx: Math.round(bounds.position.x),
      by: Math.round(bounds.position.y),
      bw: Math.round(bounds.width),
      bh: Math.round(bounds.height),
      visible: token.visible !== false,
    });

    const existingGroup = hudGroupsByToken.get(token.id) || [];
    const existingSignature = existingGroup[0]?.metadata[MARKER_KEY]?.hash;

    if (existingGroup.length > 0 && existingSignature === signature) {
      continue; // nada mudou, não precisa recriar
    }

    if (existingGroup.length > 0) {
      await OBR.scene.items.deleteItems(existingGroup.map((g) => g.id));
    }

    const { specs, fontSize } = buildLayout(bounds, stats);
    const newItems = specs.map((spec) => {
      const built = materialize(spec, token, fontSize);
      built.metadata[MARKER_KEY] = { sourceId: token.id, role: spec.role, hash: signature };
      return built;
    });

    await OBR.scene.items.addItems(newItems);
  }
}

function logSyncError(err) {
  console.error("Lancer HUD sync error (objeto):", err);
  try {
    console.error("Lancer HUD sync error (json):", JSON.stringify(err));
  } catch (e2) {
    // ignore
  }
}

let syncTimer = null;
function scheduleSync() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    sync().catch(logSyncError);
  }, 150);
}

OBR.onReady(() => {
  scheduleSync();
  OBR.scene.items.onChange(() => scheduleSync());
  OBR.scene.onReadyChange((ready) => {
    if (ready) scheduleSync();
  });
});
