import OBR, { buildImage } from "https://esm.sh/@owlbear-rodeo/sdk";

// Mesma chave usada pelo painel lateral (main.js) para ler/escrever os stats
const STATS_KEY = "com.centelha.lancer-hud/stats";
// Chave usada só pelos itens de imagem que este script cria e gerencia
const HUD_MARKER_KEY = "com.centelha.lancer-hud/hud-marker";

const HUD_WIDTH = 260;
const HUD_HEIGHT = 150; // proporção mantida ao escalar a HUD pro tamanho do token

function escapeXml(str) {
  return (str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function pct(stat) {
  if (!stat || !stat.max) return 0;
  return Math.max(0, Math.min(100, (stat.current / stat.max) * 100));
}

function pips(stat, x, y, w) {
  const count = Math.max(1, stat.max);
  const gap = 3;
  const boxW = (w - gap * (count - 1)) / count;
  let html = "";
  for (let i = 0; i < count; i++) {
    const filled = i < stat.current;
    html += `<rect x="${x + i * (boxW + gap)}" y="${y}" width="${boxW}" height="14"
      fill="${filled ? "#4fd8ff" : "#0b1a24"}" stroke="#1b3a4d" stroke-width="1"/>`;
  }
  return html;
}

function buildHudSvg(stats) {
  const mechName = escapeXml(stats.mechName) || "Mech";
  const hp = stats.hp || { current: 0, max: 1 };
  const structure = stats.structure || { current: 0, max: 4 };
  const stress = stats.stress || { current: 0, max: 4 };
  const heat = stats.heat || { current: 0, max: 8 };

  return `
  <svg xmlns="http://www.w3.org/2000/svg" width="${HUD_WIDTH}" height="${HUD_HEIGHT}"
       viewBox="0 0 ${HUD_WIDTH} ${HUD_HEIGHT}" font-family="Courier New, monospace">
    <rect x="1" y="1" width="${HUD_WIDTH - 2}" height="${HUD_HEIGHT - 2}"
      fill="#050b12" stroke="#1b3a4d" stroke-width="1"/>

    <path d="M4 14 V4 H14" stroke="#4fd8ff" stroke-width="2" fill="none"/>
    <path d="M${HUD_WIDTH - 14} 4 H${HUD_WIDTH - 4} V14" stroke="#4fd8ff" stroke-width="2" fill="none"/>
    <path d="M4 ${HUD_HEIGHT - 14} V${HUD_HEIGHT - 4} H14" stroke="#4fd8ff" stroke-width="2" fill="none"/>
    <path d="M${HUD_WIDTH - 14} ${HUD_HEIGHT - 4} H${HUD_WIDTH - 4} V${HUD_HEIGHT - 14}" stroke="#4fd8ff" stroke-width="2" fill="none"/>

    <text x="14" y="24" fill="#4fd8ff" font-size="14" letter-spacing="1">${mechName}</text>
    <line x1="12" y1="32" x2="${HUD_WIDTH - 12}" y2="32" stroke="#163043" stroke-width="1"/>

    <text x="14" y="48" fill="#7fc9e0" font-size="10" letter-spacing="1">Hp</text>
    <text x="${HUD_WIDTH - 14}" y="48" fill="#4fd8ff" font-size="10" text-anchor="end">${hp.current} / ${hp.max}</text>
    <rect x="14" y="52" width="${HUD_WIDTH - 28}" height="8" fill="#0b1a24" stroke="#1b3a4d" stroke-width="1"/>
    <rect x="14" y="52" width="${((HUD_WIDTH - 28) * pct(hp)) / 100}" height="8" fill="#4fd8ff"/>

    <text x="14" y="78" fill="#7fc9e0" font-size="9" letter-spacing="1">Estrutura</text>
    ${pips(structure, 14, 82, (HUD_WIDTH - 28) / 2 - 6)}

    <text x="${HUD_WIDTH / 2 + 6}" y="78" fill="#7fc9e0" font-size="9" letter-spacing="1">Estresse</text>
    ${pips(stress, HUD_WIDTH / 2 + 6, 82, (HUD_WIDTH - 28) / 2 - 6)}

    <text x="14" y="118" fill="#7fc9e0" font-size="10" letter-spacing="1">Calor</text>
    <text x="${HUD_WIDTH - 14}" y="118" fill="#e0913a" font-size="10" text-anchor="end">${heat.current} / ${heat.max}</text>
    <rect x="14" y="122" width="${HUD_WIDTH - 28}" height="8" fill="#0b1a24" stroke="#1b3a4d" stroke-width="1"/>
    <rect x="14" y="122" width="${((HUD_WIDTH - 28) * pct(heat)) / 100}" height="8" fill="#e0913a"/>
    <rect x="${14 + (HUD_WIDTH - 28) * 0.75}" y="120" width="1" height="12" fill="#aa3333"/>
  </svg>`;
}

function svgToDataUri(svg) {
  const base64 = btoa(unescape(encodeURIComponent(svg)));
  return `data:image/svg+xml;base64,${base64}`;
}

// O Owlbear só aceita imagens bitmap (PNG/JPEG/etc), não SVG cru.
// Por isso desenhamos o SVG num canvas escondido e exportamos como PNG.
function svgToPngDataUri(svg, width, height) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = reject;
    img.src = svgToDataUri(svg);
  });
}

function statsHash(stats) {
  return JSON.stringify(stats);
}

// Calcula a posição/tamanho reais do token na cena (mesma lógica usada
// por outras extensões de HP bar, já que o SDK não expõe isso pronto)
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

async function sync() {
  const allItems = await OBR.scene.items.getItems();

  const tokensWithStats = allItems.filter(
    (item) => item.metadata && item.metadata[STATS_KEY]
  );
  const hudItems = allItems.filter(
    (item) => item.metadata && item.metadata[HUD_MARKER_KEY]
  );

  const hudByTokenId = new Map(
    hudItems.map((h) => [h.metadata[HUD_MARKER_KEY].sourceId, h])
  );
  const validTokenIds = new Set(tokensWithStats.map((t) => t.id));

  // remove HUDs cujo token de origem não existe mais (ou perdeu os stats)
  const orphanIds = hudItems
    .filter((h) => !validTokenIds.has(h.metadata[HUD_MARKER_KEY].sourceId))
    .map((h) => h.id);
  if (orphanIds.length) {
    await OBR.scene.items.deleteItems(orphanIds);
  }

  const sceneDpi = await OBR.scene.grid.getDpi();

  for (const token of tokensWithStats) {
    const stats = token.metadata[STATS_KEY];
    const hash = statsHash(stats);

    const bounds = await getImageBounds(token);
    // largura final da HUD na cena = mesma largura do token
    const desiredWidth = bounds.width;
    const assetDpi = (HUD_WIDTH * sceneDpi) / desiredWidth;
    const gap = sceneDpi * 0.06;

    const posX = bounds.position.x + bounds.width / 2;
    const posY = bounds.position.y + bounds.height + gap;

    const existing = hudByTokenId.get(token.id);

    if (existing) {
      const samePosition =
        Math.abs(existing.position.x - posX) < 0.01 &&
        Math.abs(existing.position.y - posY) < 0.01;
      const sameHash = existing.metadata[HUD_MARKER_KEY].hash === hash;
      const sameVisibility = existing.visible === (token.visible !== false);

      if (!samePosition || !sameHash || !sameVisibility) {
        const dataUri = await svgToPngDataUri(buildHudSvg(stats), HUD_WIDTH, HUD_HEIGHT);
        await OBR.scene.items.updateItems([existing.id], (items) => {
          for (const it of items) {
            it.image.url = dataUri;
            it.image.mime = "image/png";
            it.position = { x: posX, y: posY };
            it.visible = token.visible !== false;
            it.metadata[HUD_MARKER_KEY] = { sourceId: token.id, hash };
          }
        });
      }
    } else {
      const dataUri = await svgToPngDataUri(buildHudSvg(stats), HUD_WIDTH, HUD_HEIGHT);
      const item = buildImage(
        { width: HUD_WIDTH, height: HUD_HEIGHT, url: dataUri, mime: "image/png" },
        { dpi: assetDpi, offset: { x: HUD_WIDTH / 2, y: 0 } }
      )
        .position({ x: posX, y: posY })
        .attachedTo(token.id)
        .layer(token.layer)
        .zIndex((token.zIndex ?? 0) + 1)
        .locked(true)
        .disableHit(true)
        .disableAttachmentBehavior(["ROTATION"])
        .visible(token.visible !== false)
        .name("Lancer HUD")
        .build();

      item.metadata[HUD_MARKER_KEY] = { sourceId: token.id, hash };
      await OBR.scene.items.addItems([item]);
    }
  }
}

function logSyncError(err) {
  try {
    console.error("Lancer HUD sync error:", JSON.stringify(err, Object.getOwnPropertyNames(err)));
  } catch (e2) {
    console.error("Lancer HUD sync error (raw):", err);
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
