/* =====================================================================
   api.js — la couche qui relie l'interface (js/app.js) au backend FastAPI.
   ---------------------------------------------------------------------
   • Si le backend répond sur /api/health  -> mode "api" :
       données réelles, écritures envoyées au serveur (SQLite).
   • Sinon (fichier ouvert sans serveur)   -> mode "demo" :
       les données de démonstration de app.js restent utilisées.
   ===================================================================== */
window.Tms = (function () {
  const API = "/api";
  const TOKEN_KEY = "tms-token";

  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const weekMonday = () => { const d = today0(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
  const isoToIdx = iso => Math.round((new Date(iso + "T00:00:00") - weekMonday()) / 864e5);
  const idxToIso = i => { const d = weekMonday(); d.setDate(d.getDate() + i); return d.toISOString().slice(0, 10); };
  const daysFromToday = iso => Math.round((new Date(iso + "T00:00:00") - today0()) / 864e5);

  const Tms = {
    mode: null,          // "api" | "demo"
    token: null,
    name: null,
    role: null,
    pos: {},             // positions GPS réelles : { [truck_id]: {p:[lat,lng], speed, ts} }
    ws: null,
    ready: null,

    get on() { return this.mode === "api"; },

    /* ---------- bas niveau ---------- */
    async req(path, { method = "GET", body } = {}) {
      const headers = {};
      if (body !== undefined) headers["Content-Type"] = "application/json";
      if (this.token) {                              // 3 canaux : proxy d'aperçu = Authorization parfois supprimé
        headers["Authorization"] = "Bearer " + this.token;
        headers["X-Tms-Token"] = this.token;
      }
      const r = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      let data = null;
      try { data = await r.json(); } catch (e) { /* 204 ou réponse vide */ }
      if (!r.ok) {
        let msg = "Erreur " + r.status;
        if (data && data.detail) {
          msg = Array.isArray(data.detail)
            ? data.detail.map(x => (x.loc ? x.loc.slice(-1)[0] + " : " : "") + x.msg).join(" · ")
            : data.detail;
        }
        if (r.status === 401 && this.token) { this.clearToken(); }
        const err = new Error(msg); err.status = r.status; throw err;
      }
      return data;
    },

    msg(err) { return (err && err.message) || "Erreur réseau"; },

    /* ---------- session ---------- */
    loadToken() { try { this.token = localStorage.getItem(TOKEN_KEY); } catch (e) { this.token = null; } },
    saveToken(t) {
      this.token = t;
      try { localStorage.setItem(TOKEN_KEY, t); } catch (e) {}
      try { document.cookie = "tms_token=" + encodeURIComponent(t) + "; path=/; SameSite=Lax"; } catch (e) {}
    },
    clearToken() {
      this.token = null;
      try { localStorage.removeItem(TOKEN_KEY); } catch (e) {}
      try { document.cookie = "tms_token=; path=/; max-age=0"; } catch (e) {}
    },

    async ping() {
      try {
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 2500);
        const r = await fetch(API + "/health", { signal: ctl.signal, cache: "no-store" });
        clearTimeout(t);
        if (!r.ok) return false;
        const j = await r.json();
        return !!j.ok;
      } catch (e) { return false; }
    },

    async login(email, password) {
      await this.ready;
      const j = await this.req("/auth/login", { method: "POST", body: { email, password } });
      this.saveToken(j.token);
      this.name = j.name; this.role = j.role;
      return j;
    },

    logout() {
      this.clearToken();
      this.mode = null; this.name = null; this.role = null; this.pos = {};
      if (this.ws) { try { this.ws.close(); } catch (e) {} this.ws = null; }
      try { sessionStorage.removeItem("tms-login"); } catch (e) {}
      if (typeof $ === "function" && $("login")) $("login").classList.remove("hide");
    },

    async me() {
      // Pas de court-circuit sur l'absence de jeton : un serveur lance en mode
      // demonstration (--no-auth) repond quand meme et l'application s'ouvre
      // directement, sans passer par l'ecran de connexion.
      try { return await this.req("/me"); } catch (e) { return null; }
    },

    /* ---------- chargement des données ---------- */
    async boot() {
      // NB : les variables globales de app.js (trucks, drivers, trips, orders,
      // invoices, settings) sont des déclarations `const`/`let` : on y accède
      // directement par leur nom, et on les modifie en place.
      const [TR, DR, ORD, INV, POS, SET] = await Promise.all([
        this.req("/trucks"), this.req("/drivers"), this.req("/orders"),
        this.req("/invoices"), this.req("/gps/latest").catch(() => []),
        this.req("/settings").catch(() => ({})),
      ]);

      // --- camions (tableau constant côté UI : on le vide et on le remplit) ---
      trucks.length = 0;
      TR.forEach(t => trucks.push({
        id: t.id, plate: t.plate, type: t.type, km: t.km || 0,
        service: t.service, ins: t.ins,
        tonnage: t.tonnage || null, photo: t.photo || null,
      }));

      // --- chauffeurs (l'UI utilise "truck", l'API "truck_id") ---
      drivers.length = 0;
      DR.forEach(d => drivers.push({
        id: d.id, name: d.name, tel: d.tel, permis: d.permis, exp: d.exp,
        note: d.note || 0, since: d.since, truck: d.truck_id || 0,
      }));

      // --- planning de la semaine en cours (l'UI compte les jours 0..6) ---
      trips = (await this.req("/trips")).map(t => ({
        id: t.id, truck: t.truck_id, driver: t.driver_id || 0, day: isoToIdx(t.day),
        from: t.origin, to: t.dest, s: t.s, e: t.e,
        status: t.status, client: t.client, load: t.load,
      })).filter(t => t.day >= 0 && t.day <= 6);

      // --- commandes à affecter ---
      orders = ORD.map(o => ({
        id: o.id, client: o.client, from: o.origin, to: o.dest, load: o.load, dur: o.dur,
        deadline: o.deadline || null,
      }));

      // --- factures (l'UI raisonne en décalage de jours, l'API en dates ISO) ---
      invoices = INV.map(i => ({
        n: i.n, client: i.client, type: i.type, amt: i.amt,
        date: daysFromToday(i.date), due: daysFromToday(i.due), paid: !!i.paid,
      }));

      // --- paramètres ---
      if (SET.company) settings.co = SET.company;
      if (SET.tva) settings.tva = Number(SET.tva);
      if (this.name) settings.user = this.name;

      // --- positions GPS connues ---
      this.pos = {};
      POS.forEach(p => { this.pos[p.truck_id] = { p: [p.lat, p.lng], speed: p.speed || 0, ts: p.ts }; });

      // --- incidents en cours -> alertes ---
      const inc = await this.req("/incidents").catch(() => []);
      if (typeof loadProblems === "function") loadProblems(inc);

      selTrip = null;
      if (typeof decorateDriverPhotos === "function") decorateDriverPhotos();  // avatars SVG
      if (typeof applySettings === "function") applySettings();
      if (typeof renderAll === "function") renderAll();
      this.connectWs();
    },

    /* ---------- GPS temps réel (WebSocket) ---------- */
    connectWs() {
      if (!this.token || this.ws) return;
      this.wsTries = (this.wsTries || 0) + 1;
      if (this.wsTries > 5) return;                  // proxy qui refuse le WebSocket : on arrête d'insister
      const proto = location.protocol === "https:" ? "wss" : "ws";
      try {
        const ws = new WebSocket(`${proto}://${location.host}/ws/gps?token=${encodeURIComponent(this.token)}`);
        this.ws = ws;
        ws.onopen = () => { this.wsOk = true; };
        ws.onmessage = ev => {
          try {
            const m = JSON.parse(ev.data);
            this.pos[m.truck_id] = { p: [m.lat, m.lng], speed: m.speed || 0, ts: m.ts };
            if (typeof renderGps === "function") renderGps();
            if (typeof renderMap === "function" && typeof map !== "undefined" && map) renderMap();
          } catch (e) {}
        };
        ws.onclose = () => {
          this.ws = null;
          if (!this.wsOk) this.startPolling();      // WebSocket refusé (proxy, mode mono-fichier)
          if (this.token && this.wsTries < 5) setTimeout(() => this.connectWs(), 5000);
        };
        const beat = setInterval(() => {
          if (ws.readyState === 1) ws.send("ping");
          else clearInterval(beat);
        }, 25000);
      } catch (e) { this.ws = null; this.startPolling(); }
    },

    // Repli sans WebSocket : on relit la dernière position toutes les 4 s.
    startPolling() {
      if (this.pollTimer) return;
      this.pollTimer = setInterval(async () => {
        const list = await this.req("/gps/latest").catch(() => null);
        if (!list || !list.length) return;
        list.forEach(p => { this.pos[p.truck_id] = { p: [p.lat, p.lng], speed: p.speed || 0, ts: p.ts }; });
        if (typeof renderGps === "function") renderGps();
        if (typeof renderMap === "function" && typeof map !== "undefined" && map) renderMap();
      }, 4000);
    },

    /* ---------- écritures ---------- */
    async createOrder(o) {
      const r = await this.req("/orders", { method: "POST", body: {
        client: o.client, origin: o.from, dest: o.to, load: o.load, dur: o.dur,
        deadline: o.deadline || null } });
      return r.id;
    },

    async assignOrder(orderId, truckId, dayIdx, driverId) {
      return this.req(`/orders/${orderId}/assign`, { method: "POST", body: {
        truck_id: truckId, day: idxToIso(dayIdx), driver_id: driverId || null } });
      // -> { trip_id, s, e, driver_id }
    },

    async setTripStatus(tripId, status) {
      return this.req(`/trips/${tripId}/status`, { method: "PATCH", body: { status } });
    },

    async createInvoice({ client, type, amt, dueDays }) {
      return this.req("/invoices", { method: "POST", body: {
        client, type, amt, due_days: dueDays } });            // -> { n }
    },

    async payInvoice(n) {
      return this.req(`/invoices/${encodeURIComponent(n)}/pay`, { method: "POST" });
    },
    /* CA facturé + ponctualité réels des 6 derniers mois (tableau de bord) */
    async statsMonthly() {
      try { return await this.req("/stats/monthly"); } catch (e) { return null; }
    },

    async createDriver({ name, tel, permis, exp, truckId }) {
      return this.req("/drivers", { method: "POST", body: {
        name, tel, permis, exp, truck_id: truckId || null } }); // -> { id }
    },

    async updateDriver(id, { name, tel, permis, exp, truckId }) {
      const body = {};
      if (name !== undefined) body.name = name;
      if (tel !== undefined) body.tel = tel;
      if (permis !== undefined) body.permis = permis;
      if (exp !== undefined) body.exp = exp;
      if (truckId !== undefined) body.truck_id = truckId || null;
      return this.req(`/drivers/${id}`, { method: "PUT", body });
    },

    async deleteDriver(id) {
      return this.req(`/drivers/${id}`, { method: "DELETE" });
    },

    async driverReport(id) {
      return this.req(`/drivers/${id}/report`);      // -> { driver, stats, incidents }
    },

    async createTruck({ plate, type, km, service, ins, driverId, tonnage, photo }) {
      return this.req("/trucks", { method: "POST", body: {
        plate, type, km, service, ins, tonnage: tonnage ?? null, photo: photo || null,
        driver_id: driverId || null } }); // -> { id }
    },

    async updateTruck(id, body) { return this.req("/trucks/" + id, { method: "PUT", body }); },
    async deleteTruck(id) { return this.req("/trucks/" + id, { method: "DELETE" }); },

    /* ---------- maintenance ---------- */
    async maintenance() { return this.req("/maintenance"); },      // synthèse par camion
    async fuelEntries() { return this.req("/fuel"); },
    async addFuel({ truckId, date, liters, price, km, note }) {
      const body = { truck_id: truckId, date, liters, price, km };
      if (note) body.note = note;
      return this.req("/fuel", { method: "POST", body });
    },
    async deleteFuel(id) { return this.req("/fuel/" + id, { method: "DELETE" }); },
    async partEntries() { return this.req("/parts"); },
    async addPart({ truckId, date, name, qty, cost, km, note }) {
      const body = { truck_id: truckId, date, name, qty, cost, km };
      if (note) body.note = note;
      return this.req("/parts", { method: "POST", body });
    },
    async deletePart(id) { return this.req("/parts/" + id, { method: "DELETE" }); },

    async createIncident({ truckId, type, text, driverId }) {
      return this.req("/incidents", { method: "POST", body: {
        truck_id: truckId, type, text, driver_id: driverId || null } });
    },

    async resolveIncident(id) {
      return this.req(`/incidents/${id}/resolve`, { method: "POST" });
    },

    async saveSettings({ company, tva }) {
      return this.req("/settings", { method: "PUT", body: { company, tva } });
    },

    /* ---------- démarrage ---------- */
    async start() {
      this.ready = (async () => {
        this.loadToken();
        this.mode = (await this.ping()) ? "api" : "demo";
        document.documentElement.dataset.mode = this.mode;

        if (this.mode !== "api") return;                     // pas de serveur : démo locale

        const me = await this.me();
        if (me) {                                            // jeton encore valide
          this.name = me.name; this.role = me.role;
          let ok = true;
          try { await this.boot(); } catch (e) { ok = false; this.clearToken(); }
          if (ok) {                                          // session reprise : on entre directement
            if (typeof $ === "function" && $("login")) $("login").classList.add("hide");
            try { sessionStorage.setItem("tms-login", "1"); } catch (e) {}
            if (typeof go === "function") go("dashboard");
          }
        }
        return this.mode;
      })();
      return this.ready;
    },
  };

  window.addEventListener("load", () => Tms.start());
  return Tms;
})();
