import OBR from "https://esm.sh/@owlbear-rodeo/sdk";

const METADATA_KEY = "com.centelha.lancer-hud/stats";

const DEFAULT_STATS = {
  mechName: "",
  pilotName: "",
  hp: { current: 10, max: 10 },
  structure: { current: 4, max: 4 },
  stress: { current: 4, max: 4 },
  heat: { current: 0, max: 8 },
};

const root = document.getElementById("app");
let selectedId = null;

function escapeHtml(str) {
  return (str || "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function pct(stat) {
  if (!stat.max) return 0;
  return Math.max(0, Math.min(100, (stat.current / stat.max) * 100));
}

function renderPips(stat) {
  let html = "";
  for (let i = 0; i < stat.max; i++) {
    html += `<div class="pip ${i < stat.current ? "filled" : ""}" data-index="${i}"></div>`;
  }
  return html;
}

function render(stats) {
  if (!stats) {
    root.innerHTML = `<div class="empty">Selecione um token de mech na cena.</div>`;
    return;
  }

  root.innerHTML = `
    <div class="panel">
      <div class="corner tl"></div><div class="corner tr"></div>
      <div class="corner bl"></div><div class="corner br"></div>

      <div class="header">
        <input id="mechName" class="mech-name" value="${escapeHtml(stats.mechName)}" placeholder="Nome do mech" />
        <div class="pilot-row">
          <span class="pilot-label">Piloto:</span>
          <input id="pilotName" class="pilot-name" value="${escapeHtml(stats.pilotName)}" placeholder="Nome do piloto" />
        </div>
      </div>

      <div class="stat-block">
        <div class="stat-row">
          <span>Hp</span>
          <span class="stat-value">
            <input type="number" id="hpCurrent" value="${stats.hp.current}" /> /
            <input type="number" id="hpMax" value="${stats.hp.max}" />
          </span>
        </div>
        <div class="bar"><div class="bar-fill hp" style="width:${pct(stats.hp)}%"></div></div>
      </div>

      <div class="pip-row">
        <div class="pip-group">
          <div class="stat-row"><span>Estrutura</span></div>
          <div class="pips" id="structurePips">${renderPips(stats.structure)}</div>
        </div>
        <div class="pip-group">
          <div class="stat-row"><span>Estresse</span></div>
          <div class="pips" id="stressPips">${renderPips(stats.stress)}</div>
        </div>
      </div>

      <div class="stat-block">
        <div class="stat-row">
          <span>Calor</span>
          <span class="stat-value">
            <input type="number" id="heatCurrent" value="${stats.heat.current}" /> /
            <input type="number" id="heatMax" value="${stats.heat.max}" />
          </span>
        </div>
        <div class="bar">
          <div class="bar-fill heat" style="width:${pct(stats.heat)}%"></div>
          <div class="redline"></div>
        </div>
      </div>
    </div>
  `;

  attachEvents(stats);
}

function clampNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
}

function attachEvents(stats) {
  document.getElementById("mechName").addEventListener("change", (e) => {
    updateStats({ mechName: e.target.value });
  });
  document.getElementById("pilotName").addEventListener("change", (e) => {
    updateStats({ pilotName: e.target.value });
  });
  document.getElementById("hpCurrent").addEventListener("change", (e) => {
    updateStats({ hp: { ...stats.hp, current: clampNumber(e.target.value) } });
  });
  document.getElementById("hpMax").addEventListener("change", (e) => {
    updateStats({ hp: { ...stats.hp, max: clampNumber(e.target.value) } });
  });
  document.getElementById("heatCurrent").addEventListener("change", (e) => {
    updateStats({ heat: { ...stats.heat, current: clampNumber(e.target.value) } });
  });
  document.getElementById("heatMax").addEventListener("change", (e) => {
    updateStats({ heat: { ...stats.heat, max: clampNumber(e.target.value) } });
  });

  document.querySelectorAll("#structurePips .pip").forEach((pip) => {
    pip.addEventListener("click", () => {
      const idx = Number(pip.dataset.index);
      const current = idx + 1 === stats.structure.current ? idx : idx + 1;
      updateStats({ structure: { ...stats.structure, current } });
    });
  });
  document.querySelectorAll("#stressPips .pip").forEach((pip) => {
    pip.addEventListener("click", () => {
      const idx = Number(pip.dataset.index);
      const current = idx + 1 === stats.stress.current ? idx : idx + 1;
      updateStats({ stress: { ...stats.stress, current } });
    });
  });
}

async function updateStats(partial) {
  if (!selectedId) return;
  await OBR.scene.items.updateItems([selectedId], (items) => {
    for (const item of items) {
      const current = item.metadata[METADATA_KEY] || DEFAULT_STATS;
      item.metadata[METADATA_KEY] = { ...current, ...partial };
    }
  });
}

async function loadSelection() {
  const selection = await OBR.player.getSelection();
  if (!selection || selection.length !== 1) {
    selectedId = null;
    render(null);
    return;
  }

  selectedId = selection[0];
  const items = await OBR.scene.items.getItems([selectedId]);
  const item = items[0];
  if (!item) {
    render(null);
    return;
  }

  const stats = item.metadata[METADATA_KEY] || DEFAULT_STATS;
  render(stats);
}

OBR.onReady(() => {
  loadSelection();
  OBR.player.onChange(() => loadSelection());
  OBR.scene.items.onChange(() => loadSelection());
});
