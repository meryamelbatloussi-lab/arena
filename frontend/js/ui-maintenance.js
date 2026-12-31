/* =====================================================================
   ui-maintenance.js — page « Maintenance » (responsable de parc)
   ---------------------------------------------------------------------
   Objectif : des chiffres LISIBLES, expliqués, dans cet ordre :
     1. 6 cartes de synthèse (kilométrage, carburant, consommation,
        pièces de rechange, coût total, coût au kilomètre) ;
     2. un encadré « Comment lire ces chiffres » (définitions) ;
     3. le tableau PAR CAMION avec une ligne de TOTAL en bas ;
     4. le coût par camion en barres (carburant + pièces) ;
     5. les derniers pleins et les dernières pièces (supprimables).
   ===================================================================== */
(() => {
  const todayISO = () => new Date().toISOString().slice(0, 10);
  const nb = n => (n === null || n === undefined || isNaN(n)) ? "—" : Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  const nb2 = n => (n === null || n === undefined || isNaN(n)) ? "—" : Number(n).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const mad = n => (n === null || n === undefined || isNaN(n)) ? "—" : nb2(n) + " MAD";
  const madI = n => nb(Math.round(n || 0)) + " MAD";
  const dFR = iso => iso ? new Date(String(iso).slice(0, 10) + "T00:00:00").toLocaleDateString("fr-FR") : "—";
  const days = iso => iso ? Math.round((new Date(String(iso).slice(0, 10) + "T00:00:00") - new Date(todayISO() + "T00:00:00")) / 864e5) : null;
  const sumBy = (arr, f) => arr.reduce((a, x) => a + (f(x) || 0), 0);

  let MT = { summary: [], fuel: [], parts: [] };

  /* ---------------- données ---------------- */
  async function loadMaint() {
    if (!Tms.on) { MT = { summary: [], fuel: [], parts: [] }; return; }
    try {
      const [sum, fuel, parts] = await Promise.all([Tms.maintenance(), Tms.fuelEntries(), Tms.partEntries()]);
      MT = { summary: sum || [], fuel: fuel || [], parts: parts || [] };
    } catch (e) { toast("Maintenance : " + Tms.msg(e)); }
  }

  /* ---------------- totaux de la flotte ---------------- */
  function totals() {
    const s = MT.summary;
    const km = sumBy(s, x => x.km);
    const litres = sumBy(s, x => x.fuel_liters);
    const cFuel = sumBy(s, x => x.fuel_cost);
    const cParts = sumBy(s, x => x.parts_cost);
    const nParts = sumBy(s, x => x.parts_count);
    const nFuel = sumBy(s, x => x.fuel_count);
    const kmSuivis = sumBy(s, x => x.km_parcourus);      // km couverts par les pleins
    // conso moyenne : litres ÷ km suivis (pondérée, pas une moyenne de moyennes)
    const conso = kmSuivis > 0 ? litres / kmSuivis * 100 : null;
    return { km, litres, cFuel, cParts, nParts, nFuel, kmSuivis, conso,
             total: cFuel + cParts,
             coutKm: kmSuivis > 0 ? (cFuel + cParts) / kmSuivis : null };
  }

  /* ---------------- 1. cartes de synthèse ---------------- */
  function kpis() {
    const host = $("mt-kpis");
    if (!host) return;
    const s = MT.summary, T = totals();
    const card = (t, v, sub) => `<div class="dcard"><div class="dcap">${t}</div><div class="dnum">${v}</div><div class="dsub">${sub || ""}</div></div>`;

    // coût par camion : carburant (bleu) + pièces (orange), barres empilées
    const rows = [...s].sort((a, b) => ((b.fuel_cost || 0) + (b.parts_cost || 0)) - ((a.fuel_cost || 0) + (a.parts_cost || 0)));
    const maxCout = Math.max(...rows.map(x => (x.fuel_cost || 0) + (x.parts_cost || 0)), 1);
    const bars = rows.map(x => {
      const cf = x.fuel_cost || 0, cp = x.parts_cost || 0;
      return `<div class="dcrow"><span class="dcplate">${esc(x.plate)}</span>
        <span class="dcbar"><i style="width:${(cf / maxCout * 100).toFixed(1)}%;background:#3E9FB8"></i><i style="width:${(cp / maxCout * 100).toFixed(1)}%;background:#E9A23B"></i></span>
        <b>${madI(cf + cp)}</b>
        <small>${x.cost_per_km != null ? nb2(x.cost_per_km) + " MAD/km" : "—"}</small></div>`;
    }).join("");

    host.innerHTML = [
      card("Kilométrage flotte", nb(T.km) + " km", s.length + " camions · compteur au dernier relevé"),
      card("Carburant", nb(T.litres) + " L", T.nFuel + " plein(s) · " + madI(T.cFuel)),
      card("Consommation moyenne", T.conso != null ? nb(T.conso) + " L/100" : "—",
           T.kmSuivis ? "sur " + nb(T.kmSuivis) + " km parcourus" : "aucun plein enregistré"),
      card("Pièces de rechange", madI(T.cParts), T.nParts + " pièce(s) / réparation(s)"),
      card("Coût total", madI(T.total), "carburant " + madI(T.cFuel) + " + pièces " + madI(T.cParts)),
      card("Coût au kilomètre", T.coutKm != null ? nb2(T.coutKm) + " MAD" : "—",
           T.kmSuivis ? "coût total ÷ " + nb(T.kmSuivis) + " km" : "—"),
      `<div class="dcard wc"><div class="dcap">Coût par camion</div>
        <div class="dsub">carburant + pièces · ${rows.length} camions · total ${madI(T.total)}</div>
        <div class="dleg2"><span><i style="background:#3E9FB8"></i>Carburant</span><span><i style="background:#E9A23B"></i>Pièces / entretien</span></div>
        ${bars || '<p class="empty">Aucun coût enregistré.</p>'}</div>`,
    ].join("");
  }

  /* ---------------- 2. tableau par camion (+ ligne de total) ---------------- */
  function truckRow(x) {
    const d = days(x.service);
    const ent = x.service ? `${dFR(x.service)}${d !== null ? (d < 0 ? " · en retard" : d <= 30 ? " · bientôt" : "") : ""}` : "—";
    const total = (x.fuel_cost || 0) + (x.parts_cost || 0);
    return `<tr>
      <td><b>${esc(x.plate)}</b><br><small>${esc(x.type || "")}</small></td>
      <td>${nb(x.km)} km</td>
      <td>${nb(x.fuel_liters)} L<br><small>${x.fuel_count} plein(s)</small></td>
      <td>${x.conso != null ? "<b>" + nb(x.conso) + " L/100</b>" : "<small>—</small>"}
          <br><small>${x.km_parcourus ? "sur " + nb(x.km_parcourus) + " km" : "pas assez de pleins"}</small></td>
      <td>${mad(x.fuel_cost)}${x.price_avg != null ? `<br><small>${nb2(x.price_avg)} MAD/L</small>` : ""}</td>
      <td>${x.parts_count || 0} pièce(s)<br><small>${mad(x.parts_cost)}</small></td>
      <td><b>${mad(total)}</b></td>
      <td>${x.cost_per_km != null ? nb2(x.cost_per_km) + " MAD/km" : "—"}</td>
      <td><small>${ent}</small></td>
      <td class="vacts">
        <button class="btn ghost mini" data-mfuel="${x.truck_id}">+ Plein</button>
        <button class="btn ghost mini" data-mpart="${x.truck_id}">+ Pièce</button>
      </td></tr>`;
  }

  function totalRow() {
    const foot = $("mt-foot");
    if (!foot) return;
    const s = MT.summary, T = totals();
    if (!s.length) { foot.innerHTML = ""; return; }
    foot.innerHTML = `<tr class="mt-total">
      <td><b>TOTAL FLOTTE</b><br><small>${s.length} camions</small></td>
      <td><b>${nb(T.km)} km</b></td>
      <td><b>${nb(T.litres)} L</b><br><small>${T.nFuel} pleins</small></td>
      <td><b>${T.conso != null ? nb(T.conso) + " L/100" : "—"}</b><br><small>${T.kmSuivis ? "sur " + nb(T.kmSuivis) + " km" : "—"}</small></td>
      <td><b>${mad(T.cFuel)}</b></td>
      <td><b>${T.nParts} pièce(s)</b><br><small>${mad(T.cParts)}</small></td>
      <td><b>${mad(T.total)}</b></td>
      <td><b>${T.coutKm != null ? nb2(T.coutKm) + " MAD/km" : "—"}</b></td>
      <td colspan="2"><small>carburant + pièces</small></td></tr>`;
  }

  /* ---------------- 5. historiques ---------------- */
  function lists() {
    $("mt-fuels").innerHTML = MT.fuel.length ? MT.fuel.slice(0, 40).map(f =>
      `<tr><td>${dFR(f.date)}</td><td>${esc(f.plate || "")}</td><td>${nb(f.liters)} L</td>
       <td>${mad(f.price)}</td><td>${nb(f.km)} km</td>
       <td><button class="btn ghost mini danger" data-dfuel="${f.id}">Supprimer</button></td></tr>`).join("")
      : '<tr><td colspan="6" class="empty">Aucun plein enregistré.</td></tr>';
    $("mt-parts").innerHTML = MT.parts.length ? MT.parts.slice(0, 40).map(p =>
      `<tr><td>${dFR(p.date)}</td><td>${esc(p.plate || "")}</td><td>${esc(p.name)}</td>
       <td>${p.qty}</td><td>${mad(p.cost)}</td><td>${nb(p.km)} km</td>
       <td><button class="btn ghost mini danger" data-dpart="${p.id}">Supprimer</button></td></tr>`).join("")
      : '<tr><td colspan="7" class="empty">Aucune pièce enregistrée.</td></tr>';
  }

  function renderMaint() {
    if (!$("mt-body")) return;
    kpis();
    $("mt-body").innerHTML = MT.summary.length ? MT.summary.map(truckRow).join("")
      : '<tr><td colspan="10" class="empty">Aucun camion dans la flotte.</td></tr>';
    totalRow();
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
    if (Tms.on) { try { await Tms.boot(); } catch (e) {} }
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
