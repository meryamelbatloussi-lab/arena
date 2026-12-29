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
  function kpis() {
    const s = MT.summary;
    const km = s.reduce((a, x) => a + (x.km || 0), 0);
    const litres = s.reduce((a, x) => a + (x.fuel_liters || 0), 0);
    const cFuel = s.reduce((a, x) => a + (x.fuel_cost || 0), 0);
    const cParts = s.reduce((a, x) => a + (x.parts_cost || 0), 0);
    const nParts = s.reduce((a, x) => a + (x.parts_count || 0), 0);
    // consommation moyenne pondérée : litres / km suivis par les pleins
    let L = 0, K = 0;
    s.forEach(x => { if (x.conso != null && x.fuel_liters && x.conso > 0) { L += x.fuel_liters; K += x.fuel_liters / x.conso * 100; } });
    const consoMoy = K > 0 ? (L / K * 100) : null;
    const proches = s.filter(x => { const d = days(x.service); return d !== null && d <= 30; }).length;
    const cards = [
      ["Kilométrage flotte", nb(km) + " km", s.length + " camions"],
      ["Carburant consommé", nb(litres) + " L", mad(cFuel)],
      ["Consommation moyenne", consoMoy ? nb(consoMoy) + " L/100" : "—", "sur les pleins enregistrés"],
      ["Pièces de rechange", String(nParts), mad(cParts)],
      ["Entretien à prévoir", String(proches), "sous 30 jours"],
    ];
    $("mt-kpis").innerHTML = cards.map(([t, v, s2]) =>
      `<div class="kpi"><small>${t}</small><b>${v}</b><span>${s2}</span></div>`).join("");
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
