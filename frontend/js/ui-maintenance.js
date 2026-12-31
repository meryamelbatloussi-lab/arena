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

  /* ---------------- recherche ---------------- */
  let MTQ = "";
  const norm = v => String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const driverOf = id => {
    const d = (window.drivers || []).find(x => x.truck === id);
    return d ? d.name : "";
  };
  function filtered() {
    if (!MTQ) return MT.summary;
    const q = norm(MTQ).trim();
    return MT.summary.filter(x => norm(x.plate).includes(q) || norm(x.type).includes(q)
      || norm(driverOf(x.truck_id)).includes(q));
  }

  /* ---------------- totaux (flotte entière ou sélection) ---------------- */
  function totals(list) {
    const s = list || MT.summary;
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

  /* ---------------- 1. bandeau : les 3 chiffres essentiels ---------------- */
  function hero(T, rows) {
    const set = (id, txt) => { const el = $(id); if (el) el.textContent = txt; };
    const list = rows || MT.summary;
    set("mt-h-total", madI(T.total));
    set("mt-h-km", T.coutKm != null ? nb2(T.coutKm) + " MAD" : "—");
    set("mt-h-conso", T.conso != null ? nb(T.conso) + " L/100" : "—");
    set("mt-h-kmt", nb(T.km) + " km");
    set("mt-h-n", String(list.length));
    set("mt-h-fuel", "Carburant " + madI(T.cFuel));
    set("mt-h-parts", "Pièces " + madI(T.cParts) + " · " + T.nParts);
    const retard = list.filter(x => { const d = days(x.service); return d !== null && d < 0; }).length;
    const bientot = list.filter(x => { const d = days(x.service); return d !== null && d >= 0 && d <= 30; }).length;
    set("mt-h-late", retard ? "Entretien : " + retard + " en retard" : bientot ? "Entretien : " + bientot + " bientôt" : "Entretien : à jour");
  }

  /* ---------------- 2. répartition carburant / pièces ---------------- */
  function split(T, n) {
    const host = $("mt-split"), leg = $("mt-split-leg"), sub = $("mt-split-sub");
    if (!host) return;
    const tot = T.total || 0;
    const pc = tot > 0 ? T.cFuel / tot * 100 : 0;
    const pp = tot > 0 ? T.cParts / tot * 100 : 0;
    host.innerHTML = tot > 0
      ? `<i style="width:${pc.toFixed(1)}%;background:#1E5A8A">${pc >= 18 ? "Carburant " + Math.round(pc) + "%" : ""}</i>
         <i style="width:${pp.toFixed(1)}%;background:#E9A23B">${pp >= 18 ? "Pièces " + Math.round(pp) + "%" : ""}</i>`
      : `<i style="width:100%;background:#EDF1F5"></i>`;
    if (leg) leg.innerHTML = `
      <span><i style="background:#1E5A8A"></i>Carburant · ${madI(T.cFuel)} (${Math.round(pc)}%) · ${nb(T.litres)} L</span>
      <span><i style="background:#E9A23B"></i>Pièces · ${madI(T.cParts)} (${Math.round(pp)}%) · ${T.nParts} pièce(s)</span>`;
    const nbC = n === undefined ? MT.summary.length : n;
    if (sub) sub.textContent = (MTQ ? `Sélection « ${MTQ} » · ${nbC} camion(s) · ` : `${nbC} camions · `)
      + `${nb(T.km)} km au compteur · coût total ${madI(T.total)}`;
  }

  /* ---------------- 3. une fiche par camion ---------------- */
  function truckCard(x) {
    const total = (x.fuel_cost || 0) + (x.parts_cost || 0);
    const d = days(x.service);
    const chip = !x.service ? "" : d < 0 ? `<span class="mtchip retard">Entretien en retard</span>`
      : d <= 30 ? `<span class="mtchip bientot">Entretien bientôt</span>`
      : `<span class="mtchip ok">Entretien ${dFR(x.service)}</span>`;
    const pc = total > 0 ? (x.fuel_cost || 0) / total * 100 : 0;
    return `<div class="mtcard">
      <div class="mtcard-top"><div><b>${esc(x.plate)}</b><br><small>${esc(x.type || "")}</small></div>${chip}</div>
      <div class="mtcard-met">
        <div><span>Kilométrage</span><b>${nb(x.km)} km</b></div>
        <div><span>Carburant</span><b>${nb(x.fuel_liters)} L</b><small>${x.fuel_count} plein(s)${x.price_avg != null ? " · " + nb2(x.price_avg) + " MAD/L" : ""}</small></div>
        <div><span>Consommation</span><b>${x.conso != null ? nb(x.conso) + " L/100" : "—"}</b><small>${x.km_parcourus ? "sur " + nb(x.km_parcourus) + " km" : "pas assez de pleins"}</small></div>
      </div>
      <div class="dcbar" style="margin:6px 0 12px"><i style="width:${pc.toFixed(1)}%;background:#1E5A8A"></i><i style="width:${(100 - pc).toFixed(1)}%;background:#E9A23B"></i></div>
      <div class="mtcard-cost">
        <div><b>${mad(total)}</b><br><small>${mad(x.fuel_cost)} carburant · ${mad(x.parts_cost)} pièces (${x.parts_count || 0})</small></div>
        <div style="text-align:right"><b>${x.cost_per_km != null ? nb2(x.cost_per_km) : "—"}</b><br><small>MAD / km</small></div>
      </div>
      <div class="mtcard-acts">
        <button class="btn ghost mini" data-mfuel="${x.truck_id}">+ Plein</button>
        <button class="btn ghost mini" data-mpart="${x.truck_id}">+ Pièce</button>
      </div></div>`;
  }

  function cards(list) {
    const host = $("mt-cards");
    if (!host) return;
    const rows = list || MT.summary;
    host.innerHTML = rows.length ? rows.map(truckCard).join("")
      : `<p class="empty">${MTQ ? "Aucun camion ne correspond à « " + esc(MTQ) + " »." : "Aucun camion dans la flotte."}</p>`;
  }

  /* ---------------- 4. bandeau total flotte ---------------- */
  function totalBar(T, n) {
    const host = $("mt-total");
    if (!host) return;
    const nbC = n === undefined ? MT.summary.length : n;
    host.innerHTML = nbC ? `<div class="mttot">
      <span>${MTQ ? "TOTAL SÉLECTION" : "TOTAL FLOTTE"} · ${nbC} camions</span>
      <b>${nb(T.km)} km</b>
      <b>${nb(T.litres)} L · ${T.nFuel} pleins</b>
      <b>${T.conso != null ? nb(T.conso) + " L/100" : "—"}</b>
      <b>${madI(T.cFuel)} carburant</b>
      <b>${T.nParts} pièces · ${madI(T.cParts)}</b>
      <b>${madI(T.total)}</b></div>` : "";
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
    if (!$("mt-cards")) return;
    const rows = filtered();
    const T = totals(rows);
    hero(T, rows); split(T, rows.length); cards(rows); totalBar(T, rows.length);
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
    $("mt-fuel-box").style.display = "block";   // les deux formulaires peuvent rester ouverts
    fillTrucks($("mt-f-truck"), id || (MT.summary[0] || {}).truck_id);
    $("mt-f-date").value = todayISO();
    $("mt-f-km").value = kmOfTruck(+$("mt-f-truck").value) + 600;
    $("mt-f-liters").value = ""; $("mt-f-price").value = "";
    $("mt-f-truck").onchange = () => { $("mt-f-km").value = kmOfTruck(+$("mt-f-truck").value) + 600; };
    if ($("mt-fuel-box").scrollIntoView) $("mt-fuel-box").scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function openPart(id) {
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
    if (e.target.id === "mt-search-clear") { $("mt-search").value = ""; MTQ = ""; renderMaint(); }
  });

  // recherche : plaque, type de camion ou nom du chauffeur
  const searchEl = $("mt-search");
  if (searchEl) searchEl.addEventListener("input", () => { MTQ = searchEl.value; renderMaint(); });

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
