/* =====================================================================
   ui-alerts-dash.js — tableau de bord de la page « Alertes »
   ---------------------------------------------------------------------
   • 3 grands chiffres : alertes critiques · alertes moyennes · total ;
   • anneau « Top alertes » : répartition par catégorie (entretien,
     assurance, permis, factures, commandes, retards, incidents) ;
   • camembert « Top camions » : camions qui concentrent le plus d'alertes.
   Les données viennent de ui-reports.js (window.tmsAlertsData).
   Graphiques en SVG : rien à télécharger, fonctionne hors ligne.
   ===================================================================== */
(() => {
  const COLORS = {
    Incidents: "#C0504D", Retards: "#E8963C", Entretien: "#3E9FB8",
    Assurance: "#9B8AC4", Permis: "#D977A6", Factures: "#A9614F",
    Commandes: "#A8B36A", Autres: "#B3BEC9",
  };
  const TRUCK_COLORS = ["#A9614F", "#3E9FB8", "#E8963C", "#9B8AC4", "#A8B36A", "#D977A6", "#5B8DB8", "#B3BEC9"];

  /* ---------- géométrie des camemberts / anneaux ---------- */
  const pt = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];

  function wedge(cx, cy, r, hole, a0, a1) {
    if (a1 - a0 >= Math.PI * 2 - 1e-6) {             // cercle complet
      return hole
        ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z` +
          ` M ${cx} ${cy - hole} A ${hole} ${hole} 0 1 0 ${cx - 0.01} ${cy - hole} Z`
        : `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`;
    }
    const large = (a1 - a0) > Math.PI ? 1 : 0;
    const [x0, y0] = pt(cx, cy, r, a0), [x1, y1] = pt(cx, cy, r, a1);
    if (!hole) return `M ${cx} ${cy} L ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)} Z`;
    const [u0, v0] = pt(cx, cy, hole, a1), [u1, v1] = pt(cx, cy, hole, a0);
    return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}` +
           ` L ${u0.toFixed(1)} ${v0.toFixed(1)} A ${hole} ${hole} 0 ${large} 0 ${u1.toFixed(1)} ${v1.toFixed(1)} Z`;
  }

  function chart(items, { hole = 0, size = 200 } = {}) {
    const total = items.reduce((a, x) => a + x.n, 0);
    const cx = size / 2, cy = size / 2, r = size / 2 - 4;
    if (!total) return `<svg viewBox="0 0 ${size} ${size}" class="achart"><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#EDF1F5" stroke-width="${hole ? (r - hole) : r}"/></svg>`;
    let a = -Math.PI / 2, out = "";
    items.forEach(it => {
      const a1 = a + (it.n / total) * Math.PI * 2;
      out += `<path d="${wedge(cx, cy, r, hole, a, a1)}" fill="${it.color}" stroke="#fff" stroke-width="1.5"><title>${it.k} : ${it.n}</title></path>`;
      a = a1;
    });
    return `<svg viewBox="0 0 ${size} ${size}" class="achart">${out}</svg>`;
  }

  /* ---------- données ---------- */
  function data() {
    const A = (typeof window.tmsAlertsData === "function") ? window.tmsAlertsData() : [];
    const crit = A.filter(a => a.u).length;
    const groups = {};
    A.forEach(a => { const c = a.cat || "Autres"; groups[c] = (groups[c] || 0) + 1; });
    const cats = Object.entries(groups).sort((x, y) => y[1] - x[1])
      .map(([k, n]) => ({ k, n, color: COLORS[k] || COLORS.Autres }));
    const byTruck = {};
    A.forEach(a => { if (a.plate) byTruck[a.plate] = (byTruck[a.plate] || 0) + 1; });
    // camions uniquement : les alertes sans camion (factures, permis, commandes)
    // sont affichées à part, en une ligne, pour ne pas écraser le camembert
    const sansCamion = A.filter(a => !a.plate).length;
    const trk = Object.entries(byTruck).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, 8)
      .map(([k, n], i) => ({ k, n, color: TRUCK_COLORS[i % TRUCK_COLORS.length] }));
    return { total: A.length, crit, med: A.length - crit, cats, trk, sansCamion };
  }

  /* ---------- rendu ---------- */
  const card = (cap, n, color, sub) =>
    `<div class="acard"><div class="acap">${cap}</div><div class="anum" style="color:${color}">${n}</div><div class="asub">${sub}</div></div>`;

  const legend = items => {
    const total = items.reduce((a, x) => a + x.n, 0) || 1;
    return items.length
      ? `<ul class="aleg">${items.map(x => `<li><i style="background:${x.color}"></i>${esc(x.k)}<b>${x.n}</b>
          <small>${Math.round(x.n / total * 100)} %</small></li>`).join("")}</ul>`
      : `<p class="empty" style="margin:0">Aucune alerte à répartir.</p>`;
  };

  function render() {
    const host = document.getElementById("al-dash");
    if (!host) return;
    const d = data();
    const foot = d.sansCamion
      ? `<div class="afoot">+ ${d.sansCamion} alerte(s) sans camion (factures, permis, commandes) — voir « Top alertes ».</div>`
      : "";
    host.innerHTML = `
      <div class="acol3">
        ${card("Alertes critiques", d.crit, "#C0392B", "- urgentes : à traiter aujourd’hui -")}
        ${card("Alertes moyennes", d.med, "#4A90C2", "- à suivre cette semaine -")}
        ${card("Total alertes", d.total, "#2F3B4A", "- toutes les alertes ouvertes -")}
      </div>
      <div class="arow2">
        <div class="acard"><div class="acap">Top alertes</div><div class="anote">Nombre d’alertes par catégorie</div>
          <div class="apanelbody">${chart(d.cats, { hole: 62 })}${legend(d.cats)}</div></div>
        <div class="acard"><div class="acap">Top camions</div><div class="anote">Nombre d’alertes par camion (entretien, assurance, panne, retard…)</div>
          <div class="apanelbody">${chart(d.trk)}${legend(d.trk)}</div>${foot}</div>
      </div>`;
  }

  function mount() {
    const page = document.getElementById("p-alertes");
    if (!page || document.getElementById("al-dash")) return;
    const box = page.querySelector(".box");
    if (box) box.insertAdjacentHTML("beforebegin", '<div id="al-dash"></div>');
  }

  window.tmsAlertsDash = () => { mount(); render(); };
  mount(); render();

  const goBase = window.go;
  window.go = p => {
    goBase(p);
    if (p === "alertes") window.tmsAlertsDash();
  };
})();
