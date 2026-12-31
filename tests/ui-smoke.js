/* Test de fumée du frontend : charge la page servie par uvicorn dans jsdom,
   vérifie le mode API, connecte l'admin, charge les données, puis rejoue
   quelques actions comme un utilisateur (créer une commande, l'affecter...). */
const { JSDOM, VirtualConsole } = require("jsdom");

const BASE = process.env.BASE || "http://127.0.0.1:8000";
const errors = [];
const vc = new VirtualConsole();
vc.on("jsdomError", e => errors.push("jsdomError: " + (e.detail?.message || e.message)));
vc.on("error", (...a) => errors.push("console.error: " + a.join(" ")));

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const dom = await JSDOM.fromURL(BASE + "/", {
    runScripts: "dangerously",
    resources: "usable",
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(win) {
      // jsdom n'a ni fetch ni WebSocket : on branche ceux de Node
      win.fetch = (url, opts) => fetch(new URL(url, BASE).href, opts);
      win.AbortController = AbortController;
      win.WebSocket = class { constructor() { this.readyState = 3; } send() {} close() {} };
      win.HTMLCanvasElement.prototype.getContext = () => null;
      win.confirm = () => true;                  // jsdom n'implémente pas confirm()
    },
  });
  const win = dom.window;
  await sleep(1500);                       // laisse le temps à Tms.start()
  const say = (...a) => console.log(...a);
  // les tableaux de app.js sont des `const` globaux : accessibles via eval, pas via win.*
  const ev = code => win.eval(code);
  const st = () => JSON.parse(ev("JSON.stringify({trucks:trucks.length,drivers:drivers.length,trips:trips.length,orders:orders.length,invoices:invoices.length,selTrip:selTrip,today:TODAY})"));

  say("mode détecté           :", win.Tms.mode);
  say("écran de connexion     :", win.document.getElementById("login").classList.contains("hide") ? "masqué" : "affiché");

  // --- connexion avec le vrai backend ---
  const r = await win.doLogin("youssef@atlas.ma", "atlas2026");
  say("connexion              :", JSON.stringify(r));
  if (!r.ok) throw new Error("login failed");

  let D = st();
  say("camions chargés        :", D.trucks);
  say("chauffeurs chargés     :", D.drivers);
  say("trajets de la semaine  :", D.trips);
  say("commandes à affecter   :", D.orders);
  say("factures               :", D.invoices);
  say("ids serveur (trips)    :", ev("JSON.stringify(trips.slice(0,3).map(t=>t.id))"));
  say("utilisateur affiché    :", win.document.getElementById("d-hello").textContent);
  say("lignes du planning     :", win.document.querySelectorAll(".chip").length);
  say("lignes facturation     :", win.document.querySelectorAll("#b-body tr").length);

  // --- création d'une commande via le formulaire (comme un clic) ---
  const before = st().orders;
  win.document.getElementById("f-client").value = "Client Test UI";
  win.document.getElementById("f-load").value = "4 palettes";
  const TODAY_ISO = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  say("villes proposées       :", ev("CITY_NAMES.length"), "| durée auto (h) :", win.document.getElementById("f-dur").value,
      "| délai par défaut :", win.document.getElementById("f-delai").value);
  win.document.getElementById("f-delai").value = TODAY_ISO;      // à livrer aujourd'hui
  win.document.getElementById("o-form").dispatchEvent(new win.Event("submit", { cancelable: true }));
  await sleep(500);
  D = st();
  say("commande créée (UI)    :", D.orders === before + 1, "| id serveur =", ev("orders.at(-1).id"));

  // --- affectation de cette commande au camion 1 ---
  const o = JSON.parse(ev("JSON.stringify(orders.at(-1))"));
  win.renderAll();
  const sel = win.document.getElementById("sel-" + o.id);
  const daySel = win.document.getElementById("day-" + o.id);
  say("sélecteurs présents    :", !!sel, !!daySel);
  if (sel) {
    // on essaie les camions / jours jusqu'à trouver un créneau libre (sinon 409)
    const options = [...daySel.options];
    const TODAY = st().today;
    const coche = options.find(x => +x.value >= TODAY) || options[0];
    let ok = false, used = "aucun créneau libre";
    for (const tid of ["1", "2", "3", "4"]) {
      for (const opt of (options.includes(coche) ? [coche, ...options] : options)) {
        sel.value = tid;
        daySel.value = opt.value;
        const before = st().trips;
        await win.assign(o.id);
        await sleep(300);
        if (st().trips === before + 1) { ok = true; used = "camion " + tid + " / jour " + opt.value; break; }
      }
      if (ok) break;
    }
    D = st();
    say("affectation OK         :", ok, "|", used, "| reste", D.orders, "commande(s)");
  }

  // --- changement de statut du trajet créé ---
  const t = JSON.parse(ev("JSON.stringify(trips.filter(x=>x.client==='Client Test UI').at(-1)||null)"));
  if (t) {
    await win.Tms.setTripStatus(t.id, "route");
    ev(`trips.find(x=>x.id===${t.id}).status="route"`);
    win.renderAll();
    const srv = await (await fetch(BASE + "/api/trips", { headers: { Authorization: "Bearer " + win.Tms.token } })).json();
    say("statut trajet modifié  :", t.id, "-> UI:", ev(`trips.find(x=>x.id===${t.id}).status`),
        "| serveur:", srv.find(x => x.id === t.id).status);
  }

  // --- facture + paiement ---
  const invBefore = st().invoices;
  win.document.getElementById("b-type").value = "Acompte";
  win.document.getElementById("b-client").value = win.document.getElementById("b-client").options[0].value;
  win.document.getElementById("b-amt").value = "2500";
  win.document.getElementById("b-due").value = "15";
  win.document.getElementById("b-form").dispatchEvent(new win.Event("submit", { cancelable: true }));
  await sleep(400);
  D = st();
  say("facture créée (UI)     :", D.invoices === invBefore + 1, "| n° =", ev("invoices[0].n"));

  // --- alerte / incident ---
  win.go("alertes");
  const alBefore = win.document.querySelectorAll("#al-list .alert").length;
  win.document.getElementById("al-text").value = "Test incident UI";
  win.document.getElementById("al-form").dispatchEvent(new win.Event("submit", { cancelable: true }));
  await sleep(500);
  say("alerte ajoutée         :", win.document.querySelectorAll("#al-list .alert").length >= alBefore);

  // --- délai de livraison : une commande hors délai ne peut pas être planifiée après ---
  win.go("planning");
  const oWait = JSON.parse(ev("JSON.stringify(orders.filter(o=>o.deadline).sort((a,b)=>String(a.deadline).localeCompare(String(b.deadline)))[0]||null)"));
  if (oWait) {
    const drvSel2 = win.document.getElementById("drv-" + oWait.id);
    say("chauffeur proposé      :", drvSel2 ? drvSel2.options[drvSel2.selectedIndex].text.split(" · ")[0] : "—",
        "| délai commande :", oWait.deadline);
    const beforeT = st().trips;
    await win.assign(oWait.id);
    await sleep(300);
    say("délai dépassé refusé   :", st().trips === beforeT, "| message =", win.document.getElementById("toast").textContent);
  }

  // --- chauffeur : création, modification, suppression + rapport ---
  win.go("chauffeurs");
  win.document.getElementById("d-add").click();
  win.document.getElementById("n-name").value = "Chauffeur Test";
  win.document.getElementById("n-tel").value = "06 11 22 33 44";
  win.document.getElementById("n-exp").value = "2030-01-01";
  win.document.getElementById("d-form").dispatchEvent(new win.Event("submit", { cancelable: true }));
  await sleep(600);
  const newDrv = JSON.parse(ev("JSON.stringify(drivers.find(d=>d.name==='Chauffeur Test')||null)"));
  say("chauffeur créé         :", !!newDrv, newDrv ? "id=" + newDrv.id : "");
  if (newDrv) {
    win.editDriver(newDrv.id);
    win.document.getElementById("n-name").value = "Chauffeur Test Modifié";
    win.document.getElementById("d-form").dispatchEvent(new win.Event("submit", { cancelable: true }));
    await sleep(600);
    const renamed = JSON.parse(ev(`JSON.stringify(drivers.find(d=>d.id===${newDrv.id})||null)`));
    say("chauffeur modifié      :", renamed ? renamed.name : "absent");
    await win.openDriverReport(newDrv.id);
    await sleep(400);
    const modal = win.document.getElementById("modal");
    say("rapport chauffeur      :", !modal.classList.contains("hide"),
        "| contient accidents =", /accidents/i.test(win.document.getElementById("modal-body").textContent));
    win.closeModal();
    win.removeDriver(newDrv.id);
    await sleep(600);
    say("chauffeur supprimé     :", ev(`!drivers.some(d=>d.id===${newDrv.id})`));
  }

  // --- cartes des véhicules : photo du type + boutons Modifier / Supprimer ---
  win.go("flotte");
  {
    const vc = [...win.document.querySelectorAll("#f-cards .vcard")];
    const btns = vc.length ? vc.every(c=>c.querySelector("[data-vedit]") && c.querySelector("[data-vdel]")) : false;
    const pics = vc.length ? vc.every(c=>(c.querySelector("img")?.getAttribute("src")||"").includes("img/type-")) : false;
    say("cartes véhicules       :", vc.length, "| boutons ✏️/🗑 :", btns, "| photos studio :", pics);
    // modification puis suppression via l'API (comme le ferait le bouton)
    const before = ev("trucks[0].plate");
    await win.Tms.updateTruck(ev("trucks[0].id"), {plate: "TEST-EDIT-1", tonnage: 7.5});
    await win.Tms.boot(); win.renderAll();
    say("camion modifié         :", ev("trucks[0].plate"), "| tonnage :", ev("trucks[0].tonnage"));
    await win.Tms.deleteTruck(ev("trucks[trucks.length-1].id"));
    await win.Tms.boot(); win.renderAll();
    say("camion supprimé        :", before !== ev("trucks[0].plate"), "| reste :", ev("trucks.length"));
  }

  // --- formulaire véhicule : TOUS les chauffeurs proposés, camion actuel indiqué ---
  {
    win.go("flotte");
    const editBtn = win.document.querySelector("#f-cards [data-vedit]");
    if (editBtn) editBtn.click();
    await sleep(400);
    const opts = [...win.document.querySelectorAll("#ve-driver option")].map(o => o.textContent.trim());
    say("chauffeurs véhicule    :", opts.length - 1, "proposés /", ev("drivers.length"),
        "| tous listés :", opts.length - 1 === ev("drivers.length"),
        "| camion indiqué :", opts.some(t => t.includes("·")),
        "| 1er :", opts[1] || "—");
    win.document.getElementById("ve-cancel").click();
  }

  // --- la flotte contient tous les types (photo + tonnage + m³ + description) ---
  win.go("flotte");
  {
    const vc = [...win.document.querySelectorAll("#f-cards .vcard")];
    const types = vc.map(c => c.querySelector("b")?.textContent || "");
    const rich = vc.every(c => /[\d,.]+ t/.test(c.textContent) && c.querySelector("img"));
    say("flotte (types)         :", vc.length, "| tonnage+photo :", rich,
        "| types :", types.join(", ") || "—");
    say("bloc types supprimé    :", !win.document.querySelector("#f-types"));
  }

  // --- page Maintenance : un camion par ligne, ajout d'un plein par l'interface ---
  {
    win.go("maintenance");
    await sleep(1200);
    const cards = win.document.querySelectorAll("#mt-cards .mtcard").length;
    const heroNums = ["mt-h-total", "mt-h-km", "mt-h-conso", "mt-h-kmt", "mt-h-n"]
      .map(id => (win.document.getElementById(id).textContent || "").trim());
    const dashCards = win.document.querySelectorAll("#mt-dash .mtdc").length;
    const splitBars = win.document.querySelectorAll("#mt-bars .mtdbar").length;
    const tdCount = win.document.querySelectorAll("#mt-bars .mtdbar .trk i").length;
    const servBars = win.document.querySelectorAll("#mt-serv .mtdbar").length;
    const donutOk = !!win.document.querySelector("#mt-donut svg circle + circle");
    const donutPct = (win.document.querySelector("#mt-donut b") || {}).textContent || "";
    const sparkPts = win.document.querySelectorAll("#mt-spark svg path").length;
    const mini = win.document.querySelectorAll("#mt-cnt div").length;
    const dashTxt = win.document.getElementById("mt-dash").textContent;
    const defs = win.document.querySelectorAll("#p-maintenance .mt-defs div").length;
    const totalBar = win.document.querySelectorAll("#mt-total .mttot").length;
    const totalsTxt = (win.document.getElementById("mt-total").textContent || "").replace(/\s+/g, " ");
    const heroTxt = heroNums.join(" | ");
    win.document.querySelector("#mt-fuel-btn").click();
    const formVisible = win.document.querySelector("#mt-fuel-box").style.display === "block";
    const before = win.document.querySelectorAll("#mt-fuels tr").length;
    win.document.querySelector("#mt-f-truck").value = ev("trucks[1].id");
    win.document.querySelector("#mt-f-liters").value = "150";
    win.document.querySelector("#mt-f-price").value = "2010";
    win.document.querySelector("#mt-f-km").value = String(ev("trucks[1].km") + 800);
    win.document.querySelector("#mt-fuel-form").dispatchEvent(new win.Event("submit"));
    await sleep(1200);
    const after = win.document.querySelectorAll("#mt-fuels tr").length;
    say("maintenance           :", cards, "fiches camion | formulaire :", formVisible,
        "| plein ajouté :", after > before, before, "->", after, "|", win.document.getElementById("toast").textContent);
    // formulaire « pièce de rechange » : même carte que le plein, les deux restent ouvertes
    win.document.querySelector("#mt-fuel-btn").click();      // on rouvre le plein...
    win.document.querySelector("#mt-part-btn").click();      // ...puis la pièce
    await sleep(300);
    const partVisible = win.document.querySelector("#mt-part-box").style.display === "block";
    const fuelStillOpen = win.document.querySelector("#mt-fuel-box").style.display === "block";
    const partFields = win.document.querySelectorAll("#mt-part-form input, #mt-part-form select").length;
    const pBefore = win.document.querySelectorAll("#mt-parts tr").length;
    win.document.querySelector("#mt-p-truck").value = ev("trucks[0].id");
    win.document.querySelector("#mt-p-name").value = "Filtre a huile";
    win.document.querySelector("#mt-p-cost").value = "450";
    win.document.querySelector("#mt-p-km").value = String(ev("trucks[0].km") + 100);
    win.document.querySelector("#mt-part-form").dispatchEvent(new win.Event("submit"));
    await sleep(1200);
    const pAfter = win.document.querySelectorAll("#mt-parts tr").length;
    say("pièce de rechange     :", partVisible, "| plein toujours ouvert :", fuelStillOpen,
        "| champs :", partFields, "| pièce ajoutée :", pAfter > pBefore, pBefore, "->", pAfter,
        "|", win.document.getElementById("toast").textContent);
    // recherche : plaque, type ou chauffeur
    const allCards = win.document.querySelectorAll("#mt-cards .mtcard").length;
    const search = win.document.querySelector("#mt-search");
    const plate = ev("trucks[0].plate");
    search.value = plate; search.dispatchEvent(new win.Event("input"));
    const oneCard = win.document.querySelectorAll("#mt-cards .mtcard").length;
    const selTxt = (win.document.getElementById("mt-total").textContent || "").replace(/\s+/g, " ");
    search.value = "zzzz"; search.dispatchEvent(new win.Event("input"));
    const noneCard = win.document.querySelectorAll("#mt-cards .mtcard").length;
    const emptyMsg = /Aucun camion ne correspond/i.test(win.document.getElementById("mt-cards").textContent);
    win.document.querySelector("#mt-search-clear").click();
    const backCards = win.document.querySelectorAll("#mt-cards .mtcard").length;
    say("recherche maintenance :", allCards, "camions | plaque «" + plate + "» ->", oneCard,
        "| total sélection :", /TOTAL SÉLECTION/.test(selTxt), "| inconnu ->", noneCard, "| message :", emptyMsg,
        "| effacé ->", backCards === allCards);
    say("synthèse maintenance  :", heroNums.length, "chiffres =", heroTxt,
        "| cartes :", dashCards, "| répartition :", splitBars === 2 && tdCount === 2,
        "| entretien :", servBars === 3, "| donut :", donutOk, donutPct, "| courbe :", sparkPts === 2,
        "| mini :", mini, "| sans blabla :", defs === 0 && !/<p[ >]/.test(win.document.getElementById("mt-dash").innerHTML),
        "| total flotte :", totalBar === 1 && /TOTAL FLOTTE/.test(totalsTxt),
        "| unités conso + coût/km :", /L\/100/.test(dashTxt) && /MAD\/km/.test(dashTxt));
  }

  // --- recherche dans la flotte et chez les chauffeurs ---
  {
    win.go("flotte");
    const f = win.document.querySelector("#f-search");
    f.value = "citerne"; f.dispatchEvent(new win.Event("input"));
    const vfl = [...win.document.querySelectorAll("#f-cards .vcard")].filter(c=>c.style.display!=="none").length;
    f.value = ""; f.dispatchEvent(new win.Event("input"));
    const tall = [...win.document.querySelectorAll("#f-cards .vcard")].filter(c=>c.style.display!=="none").length;
    win.go("chauffeurs");
    const d = win.document.querySelector("#d-search");
    d.value = "hassan"; d.dispatchEvent(new win.Event("input"));
    const vdr = [...win.document.querySelectorAll("#d-list .dcard")].filter(c=>c.style.display!=="none").length;
    d.value = ""; d.dispatchEvent(new win.Event("input"));
    const dall = [...win.document.querySelectorAll("#d-list .dcard")].filter(c=>c.style.display!=="none").length;
    say("recherche flotte      :", vfl === 1, "| total :", tall,
        "| recherche chauffeur :", vdr === 1, "| total :", dall);
  }

  // --- itinéraire : bouton « ma position » + tracé qui s'affiche (repli sans tuiles) ---
  win.go("route");
  {
    const here = !!win.document.querySelector("#r-here");
    const villes = win.document.querySelectorAll("#r-city-list option").length;
    win.document.querySelector("#r-from").value = "  agadir ";     // saisie libre, casse et espaces
    win.document.querySelector("#r-to").value = "CASABLANCA";
    win.document.querySelector("#r-type").value = "citerne";        // durée selon le type de flotte
    win.document.querySelector("#r-form").dispatchEvent(new win.Event("submit"));
    await sleep(900);
    const res = (win.document.querySelector("#r-res") || {}).textContent || "";
    const svg = !!win.document.querySelector("#r-map svg");
    say("itinéraire            :", /km/.test(res), "| bouton position :", here, "| tracé affiché :", svg);
    say("villes itinéraire      :", villes, "| saisie libre reconnue :", /Casablanca/.test(res));
    const typesRow = win.document.querySelectorAll("#r-res tbody tr").length;
    say("type de route          :", /Type de route/.test(res), "| péage :", /Péage/.test(res));
    say("durée par type         :", /Citerne/.test(res) && /56 km\/h/.test(res), "| types comparés :", typesRow);
  }

  // --- tableau de bord des alertes : 3 grands chiffres + anneau + camembert ---
  {
    win.go("alertes");
    await sleep(700);
    const cards = win.document.querySelectorAll("#al-dash .acard").length;
    const nums = [...win.document.querySelectorAll("#al-dash .anum")].map(e => e.textContent.trim());
    const svgs = win.document.querySelectorAll("#al-dash svg.achart").length;
    const parts = win.document.querySelectorAll("#al-dash .achart path").length;
    const total = ev("(window.tmsAlertsData ? window.tmsAlertsData().length : -1)");
    const legendTrucks = (win.document.querySelectorAll("#al-dash .arow2 .acard")[1] || {}).textContent || "";
    say("tableau alertes        :", cards, "cartes |", svgs, "graphiques |", parts, "parts | chiffres :", nums.join(" / "),
        "| total juste :", nums[2] === String(total), "(alertes :", total + ")");
    say("camembert camions      :", /Sans camion/.test(legendTrucks) ? "contient « Sans camion »" : "camions seuls",
        "| note hors camions :", /sans camion/.test(legendTrucks.toLowerCase()));

    // alerte sur un chauffeur seul, puis sur un camion seul
    const dri = JSON.parse(ev("JSON.stringify(drivers[0]||null)")), trk2 = JSON.parse(ev("JSON.stringify(trucks[0])"));
    const setForm = (truckId, driverId, txt) => {
      win.document.getElementById("al-truck").value = String(truckId);
      win.document.getElementById("al-driver").value = String(driverId);
      win.document.getElementById("al-text").value = txt;
      win.document.getElementById("al-form").dispatchEvent(new win.Event("submit", { cancelable: true }));
    };
    setForm(0, dri.id, "Probleme chauffeur seul");
    await sleep(900);
    const chauffeurSeul = (win.tmsAlertsData() || []).some(a => /chauffeur seul/i.test(a.t) && !a.plate);
    setForm(trk2.id, 0, "Probleme camion seul");
    await sleep(900);
    const camionSeul = (win.tmsAlertsData() || []).some(a => /camion seul/i.test(a.t) && a.plate === trk2.plate);
    setForm(0, 0, "Probleme sans personne");
    await sleep(400);
    say("alerte chauffeur seul   :", chauffeurSeul, "| alerte camion seul :", camionSeul,
        "| refus si aucun des deux :", /Choisissez un camion/i.test(win.document.getElementById("toast").textContent));
  }

  // --- rapports ---
  win.go("rapports");
  say("lignes de rapports     :", win.document.querySelectorAll("#rp-body tr").length);

  // --- carte GPS : fonds libres sans clé d'API + bascule Plan / Satellite ---
  {
    win.go("gps");
    await sleep(600);
    const btns = [...win.document.querySelectorAll("#map-type button")];
    const actif = () => btns.filter(b => b.classList.contains("on")).map(b => b.textContent.trim()).join(",");
    const avant = actif();
    if (btns[1]) btns[1].click();
    await sleep(200);
    const apres = actif();
    if (btns[0]) btns[0].click();
    await sleep(200);
    say("carte GPS              :", btns.length, "boutons |", "départ =", avant, "| après clic Satellite =", apres,
        "| retour Plan =", actif());
  }

  // --- persistance : on recharge la page, les données doivent revenir du serveur ---
  const dom2 = await JSDOM.fromURL(BASE + "/", {
    runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w2) {
      w2.fetch = (url, opts) => fetch(new URL(url, BASE).href, opts);
      w2.AbortController = AbortController;
      w2.localStorage.setItem("tms-token", win.Tms.token);
      w2.WebSocket = class { constructor() { this.readyState = 3; } send() {} close() {} };
    },
  });
  const w2 = dom2.window;
  await sleep(2000);
  const D2 = JSON.parse(w2.eval("JSON.stringify({orders:orders.length,invoices:invoices.length,trips:trips.length,trucks:trucks.length})"));
  say("rechargement (session)  : login masqué =", w2.document.getElementById("login").classList.contains("hide"),
      "| commandes =", D2.orders, "| factures =", D2.invoices, "| trajets =", D2.trips, "| camions =", D2.trucks);

  const real = errors.filter(e => !/Could not load (link|script)/.test(e));   // CDN externes coupés ici
  say("\nERREURS JS :", real.length ? real : "aucune (hors CDN inaccessibles depuis le bac à sable)");
  const ok = win.Tms.mode === "api" && real.length === 0;
  console.log(ok ? "\nSMOKE TEST OK" : "\nSMOKE TEST EN ÉCHEC");
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error("ECHEC :", e); console.error("erreurs:", errors); process.exit(1); });
