/* =====================================================================
   ui-maintenance.js — la page « Maintenance » (rôle : responsable parc)
   ---------------------------------------------------------------------
   • par camion : kilométrage, carburant consommé, consommation moyenne
     (L/100 km), coût carburant, pièces de rechange et coût au km ;
   • saisie d'un plein (litres, prix, kilométrage) et d'une pièce /
     réparation (désignation, quantité, coût, km) ;
   • historique des derniers pleins et des dernières pièces, supprimables.
   ===================================================================== */
(() => {
  const todayISO = () => new Date().toISOString().slice(0, 10);
  const nb = n => (n === null || n === undefined || isNaN(n)) ? "—" : Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  const nb2 = n => (n === null || n === undefined || isNaN(n)) ? "—" : Number(n).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const mad = n => (n === null || n === undefined || isNaN(n)) ? "—" : nb2(n) + " MAD";
  const dFR = iso => iso ? new Date(String(iso).slice(0, 10) + "T00:00:00").toLocaleDateString("fr-FR") : "—";
  const days = iso => iso ? Math.round((new Date(String(iso).slice(0, 10) + "T00:00:00") - new Date(todayISO() + "T00:00:00")) / 864e5) : null;

  let MT = { summary: [], fuel: [], parts: [] };

  /* ---------------- données ---------------- */
  async function loadMaint() {
    if (!Tms.on) { MT = { summary: [], fuel: [], parts: [] }; return; }
    try {
      const [sum, fuel, parts] = await Promise.all([Tms.maintenance(), Tms.fuelEntries(), Tms.partEntries()]);
      MT = { summary: sum || [], fuel: fuel || [], parts: parts || [] };
    } catch (e) { toast("Maintenance : " + Tms.msg(e)); }
  }

  /* ---------------- rendu ---------------- */
  /* ---------------- tableau de bord (cartes + mini-graphiques) ---------------- */
  const sumBy = (arr, f) => arr.reduce((a, x) => a + (f(x) || 0), 0);
  const niceMax = v => {
    if (!v) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    return Math.ceil(v / p) * p;
  };

  // graphique en SVG (aucune librairie : fonctionne hors ligne)
  function svgChart(vals, color, kind) {
    const W = 320, H = 112, padL = 26, padR = 6, padT = 10, padB = 14;
    const max = niceMax(Math.max(...vals, 0));
    const n = Math.max(vals.length, 2);
    const x = i => padL + i * (W - padL - padR) / (n - 1);
    const y = v => H - padB - (v / max) * (H - padT - padB);
    const pts = vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
    const grid = [0, .5, 1].map(k => {
      const yy = (H - padB - k * (H - padT - padB)).toFixed(1);
      return `<line x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}" stroke="#EDF1F5" stroke-width="1"/>` +
        `<text x="${padL - 5}" y="${(+yy + 3).toFixed(1)}" text-anchor="end" font-size="8" fill="#9AA6B2">${nb(Math.round(max * k))}</text>`;
    }).join("");
    const area = kind === "area"
      ? `<polygon points="${padL},${H - padB} ${pts.join(" ")} ${x(vals.length - 1).toFixed(1)},${H - padB}" fill="${color}" opacity=".16"/>`
      : "";
    const line = `<polyline points="${pts.join(" ")}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    const dots = kind === "area" ? ""
      : vals.map((v, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="2.3" fill="#fff" stroke="${color}" stroke-width="1.6"/>`).join("");
    return `<svg class="dsvg" viewBox="0 0 ${W} ${H}" role="img">${grid}${area}${line}${dots}</svg>`;
  }

  function kpis() {
    const host = $("mt-kpis");
    if (!host) return;
    const s = MT.summary;
    const km = sumBy(s, x => x.km);
    const litres = sumBy(s, x => x.fuel_liters);
    const cFuel = sumBy(s, x => x.fuel_cost);
    const cParts = sumBy(s, x => x.parts_cost);
    const nParts = sumBy(s, x => x.parts_count);
    let L = 0, K = 0;                    // K = kilomètres réellement suivis par les pleins
    s.forEach(x => { if (x.conso != null && x.fuel_liters && x.conso > 0) { L += x.fuel_liters; K += x.fuel_liters / x.conso * 100; } });
    const consoMoy = K > 0 ? L / K * 100 : null;
    const coutKm = K > 0 ? (cFuel + cParts) / K : null;
    const retard = s.filter(x => { const d = days(x.service); return d !== null && d < 0; }).length;
    const proche = s.filter(x => { const d = days(x.service); return d !== null && d >= 0 && d <= 30; }).length;
    const aJour = s.length ? Math.round((s.length - retard) / s.length * 100) : 0;

    let eco = 0, norm = 0, haut = 0;     // tranches de consommation
    s.forEach(x => { const c = x.conso; if (c == null) return; if (c < 30) eco++; else if (c <= 40) norm++; else haut++; });
    const totT = (eco + norm + haut) || 1;
    const pE = Math.round(eco / totT * 100), pN = Math.round(norm / totT * 100), pH = 100 - pE - pN;

    // 8 dernières semaines de pleins
    const mon = new Date(todayISO() + "T00:00:00");
    mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    const start = new Date(mon); start.setDate(mon.getDate() - 7 * 7);
    const bL = Array(8).fill(0), bC = Array(8).fill(0);
    (MT.fuel || []).forEach(f => {
      const dt = new Date(String(f.date || "").slice(0, 10) + "T00:00:00");
      if (isNaN(dt) || dt < start) return;
      const i = Math.floor((dt - start) / (7 * 864e5));
      if (i >= 0 && i < 8) { bL[i] += f.liters || 0; bC[i] += f.price || 0; }
    });
    const wLab = i => { const d = new Date(start); d.setDate(d.getDate() + 7 * i); return "sem. " + d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }); };
    const gaugeLen = Math.PI * 54;

    const madI = n => nb(Math.round(n || 0)) + " MAD";
    const totalCout = cFuel + cParts;
    const coutMoyen = s.length ? totalCout / s.length : null;

    // coût par camion : carburant (bleu) + pièces (orange), barres empilées
    const coutRows = [...s].sort((a, b) => ((b.fuel_cost || 0) + (b.parts_cost || 0)) - ((a.fuel_cost || 0) + (a.parts_cost || 0)));
    const maxCout = Math.max(...coutRows.map(x => (x.fuel_cost || 0) + (x.parts_cost || 0)), 1);
    const bars = coutRows.map(x => {
      const cf = x.fuel_cost || 0, cp = x.parts_cost || 0;
      return `<div class="dcrow"><span class="dcplate">${esc(x.plate)}</span>
        <span class="dcbar"><i style="width:${(cf / maxCout * 100).toFixed(1)}%;background:#3E9FB8"></i><i style="width:${(cp / maxCout * 100).toFixed(1)}%;background:#E9A23B"></i></span>
        <b>${madI(cf + cp)}</b>
        <small>${x.cost_per_km != null ? nb2(x.cost_per_km) + " MAD/km" : "—"}</small></div>`;
    }).join("");

    const card = (t, v, sub) => `<div class="dcard"><div class="dcap">${t}</div><div class="dnum">${v}</div><div class="dsub">${sub || ""}</div></div>`;
    const chart = (t, sub, svg, axis) =>
      `<div class="dcard wc"><div class="dcap">${t}</div><div class="dsub">${sub}</div>${svg}
       <div class="daxis"><span>${axis[0]}</span><span>${axis[1]}</span></div></div>`;

    host.innerHTML = [
      card("Kilométrage flotte", nb(km) + " km", s.length + " camions suivis"),
      card("Carburant consommé", nb(litres) + " L", s.length ? "sur les pleins enregistrés" : "—"),
      card("Consommation moyenne", consoMoy ? nb(consoMoy) + " L/100" : "—", "litres / km suivis"),
      card("Entretien à prévoir", String(proche + retard), (retard ? retard + " en retard · " : "") + "sous 30 jours"),
      card("Coût carburant", madI(cFuel), litres ? nb(litres) + " L achetés" : "aucun plein"),
      card("Coût pièces &amp; entretien", madI(cParts), nParts + " pièce(s) / réparation(s)"),
      card("Coût total flotte", madI(totalCout), "carburant + pièces"),
      card("Coût au kilomètre", coutKm ? nb2(coutKm) + " MAD/km" : "—", "tous les coûts ÷ km suivis"),
      `<div class="dcard"><div class="dcap">Entretiens à jour</div>
        <svg viewBox="0 0 160 98" class="dgauge"><defs>
          <linearGradient id="mt-gauge" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stop-color="#E9A23B"/><stop offset="1" stop-color="#3E9FB8"/></linearGradient></defs>
          <path d="M 26 74 A 54 54 0 0 1 134 74" fill="none" stroke="#E9EEF3" stroke-width="13" stroke-linecap="round"/>
          <path d="M 26 74 A 54 54 0 0 1 134 74" fill="none" stroke="url(#mt-gauge)" stroke-width="13" stroke-linecap="round"
                stroke-dasharray="${(gaugeLen * aJour / 100).toFixed(1)} ${gaugeLen.toFixed(1)}"/>
          <text x="80" y="66" text-anchor="middle" font-size="25" font-weight="600" fill="#2E5C8A">${aJour}%</text>
          <text x="80" y="84" text-anchor="middle" font-size="9" fill="#93A1AE">des camions à jour</text></svg></div>`,
      `<div class="dcard"><div class="dcap">Répartition par consommation</div>
        <div class="dsub">camions par tranche de litres / 100 km</div>
        <div class="dstack"><i style="width:${pE}%;background:#2E5C8A"></i><i style="width:${pN}%;background:#3E9FB8"></i><i style="width:${pH}%;background:#E9A23B"></i></div>
        <div class="dleg">
          <div><span style="background:#2E5C8A"></span>Économe &lt; 30 <b>${pE}%</b><small>${eco}</small></div>
          <div><span style="background:#3E9FB8"></span>Normal 30–40 <b>${pN}%</b><small>${norm}</small></div>
          <div><span style="background:#E9A23B"></span>Élevée &gt; 40 <b>${pH}%</b><small>${haut}</small></div>
        </div></div>`,
      `<div class="dcard wc"><div class="dcap">Coût par camion</div>
        <div class="dsub">carburant + pièces · moyenne ${coutMoyen ? madI(coutMoyen) : "—"} par camion</div>
        <div class="dleg2"><span><i style="background:#3E9FB8"></i>Carburant</span><span><i style="background:#E9A23B"></i>Pièces / entretien</span></div>
        ${bars || '<p class="empty">Aucun coût enregistré.</p>'}</div>`,
      chart("Carburant par semaine", "litres des 8 dernières semaines", svgChart(bL, "#3E9FB8", "line"), [wLab(0), wLab(7)]),
      chart("Coût carburant par semaine", "MAD des 8 dernières semaines", svgChart(bC, "#2E5C8A", "area"), [wLab(0), wLab(7)]),
    ].join("");
  }

  function truckRow(x) {
    const d = days(x.service);
    const ent = x.service ? `${dFR(x.service)}${d !== null ? (d < 0 ? " (en retard)" : d <= 30 ? " (bientôt)" : "") : ""}` : "—";
    return `<tr>
      <td><b>${esc(x.plate)}</b><br><small>${esc(x.type || "")}</small></td>
      <td>${nb(x.km)} km</td>
      <td>${nb(x.fuel_liters)} L<br><small>${x.fuel_count} plein(s) · dernier ${dFR(x.last_fuel)}</small></td>
      <td>${x.conso != null ? "<b>" + nb(x.conso) + " L/100</b>" : "<small>—</small>"}</td>
      <td>${mad(x.fuel_cost)}${x.cost_per_km != null ? `<br><small>${nb2(x.cost_per_km)} MAD/km</small>` : ""}</td>
      <td>${x.parts_count} · ${mad(x.parts_cost)}<br><small>dernier ${dFR(x.last_part)}</small></td>
      <td>${ent}</td>
      <td class="vacts">
        <button class="btn ghost mini" data-mfuel="${x.truck_id}">+ Plein</button>
        <button class="btn ghost mini" data-mpart="${x.truck_id}">+ Pièce</button>
      </td></tr>`;
  }

  function lists() {
    $("mt-fuels").innerHTML = MT.fuel.length ? MT.fuel.slice(0, 40).map(f =>
      `<tr><td>${dFR(f.date)}</td><td>${esc(f.plate || "")}</td><td>${nb(f.liters)} L</td>
       <td>${mad(f.price)}</td><td>${nb(f.km)}</td>
       <td><button class="btn ghost mini danger" data-dfuel="${f.id}">Supprimer</button></td></tr>`).join("")
      : '<tr><td colspan="6" class="empty">Aucun plein enregistré.</td></tr>';
    $("mt-parts").innerHTML = MT.parts.length ? MT.parts.slice(0, 40).map(p =>
      `<tr><td>${dFR(p.date)}</td><td>${esc(p.plate || "")}</td><td>${esc(p.name)}</td>
       <td>${p.qty}</td><td>${mad(p.cost)}</td><td>${nb(p.km)}</td>
       <td><button class="btn ghost mini danger" data-dpart="${p.id}">Supprimer</button></td></tr>`).join("")
      : '<tr><td colspan="7" class="empty">Aucune pièce enregistrée.</td></tr>';
  }

  function renderMaint() {
    if (!$("mt-body")) return;
    kpis();
    $("mt-body").innerHTML = MT.summary.length ? MT.summary.map(truckRow).join("")
      : '<tr><td colspan="8" class="empty">Aucun camion dans la flotte.</td></tr>';
    lists();
    document.querySelectorAll("[data-mfuel]").forEach(b => b.onclick = () => openFuel(+b.dataset.mfuel));
    document.querySelectorAll("[data-mpart]").forEach(b => b.onclick = () => openPart(+b.dataset.mpart));
    document.querySelectorAll("[data-dfuel]").forEach(b => b.onclick = () => delFuel(+b.dataset.dfuel));
    document.querySelectorAll("[data-dpart]").forEach(b => b.onclick = () => delPart(+b.dataset.dpart));
  }

  /* ---------------- formulaires ---------------- */
  const fillTrucks = (sel, id) => {
    sel.innerHTML = trucks.map(k => `<option value="${k.id}">${esc(k.plate)} · ${esc(k.type)}</option>`).join("");
    if (id) sel.value = id;
  };
  const kmOfTruck = id => { const k = trucks.find(x => x.id === id); return k ? (k.km || 0) : 0; };

  function openFuel(id) {
    $("mt-part-box").style.display = "none";
    $("mt-fuel-box").style.display = "block";
    fillTrucks($("mt-f-truck"), id || (MT.summary[0] || {}).truck_id);
    $("mt-f-date").value = todayISO();
    $("mt-f-km").value = kmOfTruck(+$("mt-f-truck").value) + 600;
    $("mt-f-liters").value = ""; $("mt-f-price").value = "";
    $("mt-f-truck").onchange = () => { $("mt-f-km").value = kmOfTruck(+$("mt-f-truck").value) + 600; };
    if ($("mt-fuel-box").scrollIntoView) $("mt-fuel-box").scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function openPart(id) {
    $("mt-fuel-box").style.display = "none";
    $("mt-part-box").style.display = "block";
    fillTrucks($("mt-p-truck"), id || (MT.summary[0] || {}).truck_id);
    $("mt-p-date").value = todayISO();
    $("mt-p-name").value = ""; $("mt-p-qty").value = 1; $("mt-p-cost").value = "";
    $("mt-p-km").value = kmOfTruck(+$("mt-p-truck").value);
    $("mt-p-truck").onchange = () => { $("mt-p-km").value = kmOfTruck(+$("mt-p-truck").value); };
    if ($("mt-part-box").scrollIntoView) $("mt-part-box").scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function delFuel(id) {
    if (!confirm("Supprimer ce plein ?")) return;
    try { await Tms.deleteFuel(id); } catch (e) { toast("Refusé : " + Tms.msg(e)); return; }
    await refresh(); toast("Plein supprimé.");
  }
  async function delPart(id) {
    if (!confirm("Supprimer cette pièce ?")) return;
    try { await Tms.deletePart(id); } catch (e) { toast("Refusé : " + Tms.msg(e)); return; }
    await refresh(); toast("Pièce supprimée.");
  }
  async function refresh() {
    await loadMaint();
    renderMaint();
    if (Tms.on) { try { await Tms.boot(); } catch (e) {} }   // le kilométrage du camion a pu changer
  }

  document.addEventListener("click", e => {
    if (e.target.id === "mt-fuel-btn") openFuel(0);
    if (e.target.id === "mt-part-btn") openPart(0);
  });

  $("mt-fuel-form").onsubmit = async e => {
    e.preventDefault();
    const body = {
      truckId: +$("mt-f-truck").value, date: $("mt-f-date").value,
      liters: +$("mt-f-liters").value, price: +$("mt-f-price").value, km: +$("mt-f-km").value,
    };
    if (Tms.on) {
      try { await Tms.addFuel(body); } catch (err) { toast("Refusé : " + Tms.msg(err)); return; }
    } else { toast("Serveur requis pour enregistrer un plein."); return; }
    $("mt-fuel-box").style.display = "none";
    await refresh(); toast("Plein enregistré.");
  };

  $("mt-part-form").onsubmit = async e => {
    e.preventDefault();
    const body = {
      truckId: +$("mt-p-truck").value, date: $("mt-p-date").value, name: $("mt-p-name").value.trim(),
      qty: +$("mt-p-qty").value || 1, cost: +$("mt-p-cost").value, km: +$("mt-p-km").value,
    };
    if (Tms.on) {
      try { await Tms.addPart(body); } catch (err) { toast("Refusé : " + Tms.msg(err)); return; }
    } else { toast("Serveur requis pour enregistrer une pièce."); return; }
    $("mt-part-box").style.display = "none";
    await refresh(); toast("Pièce enregistrée.");
  };

  /* ---------------- branchement ---------------- */
  const goBase = window.go;
  window.go = p => {
    goBase(p);
    if (p === "maintenance") refresh();
  };
  const renderAllBase = renderAll;
  window.renderAll = renderAll = () => { renderAllBase(); renderMaint(); };

  loadMaint().then(renderMaint);
})();
