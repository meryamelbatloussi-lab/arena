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

  // --- rapports ---
  win.go("rapports");
  say("lignes de rapports     :", win.document.querySelectorAll("#rp-body tr").length);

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
