(()=>{
// ===================== 1) VÉHICULES : cartes, ajout, modification, suppression =====================
document.head.insertAdjacentHTML("beforeend",`<style>
.vacts{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}
.vacts .btn.mini{font-size:11.5px;padding:5px 9px}
.btn.mini.danger{color:#B42318;border-color:#F1B5AE}
.vmeta{color:var(--muted);font-size:12px}
#v-edit,#v-new{margin-bottom:14px}
</style>`);

const typeOf  = type => fleetTypeOf(type);                       // fiche du catalogue (tonnage, m³, photo)
const tonOf   = k => (k.tonnage != null && k.tonnage !== "") ? +k.tonnage : typeOf(k.type).tonnage;
const photoOf = k => k.photo || typeOf(k.type).img;
const kmOf    = k => (k.km == null ? 0 : +k.km);

// ---- petites icônes (SVG, pas d'emoji) pour Modifier / Supprimer ----
const ICON_EDIT = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
const ICON_DEL  = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>';

// ---- une carte véhicule : mêmes informations que les cartes du catalogue de types ----
function vehCard(k){
  const t = typeOf(k.type), ton = tonOf(k);
  const srch = [k.plate, k.type, t.name, t.desc, ton+" t", (drivers.find(d=>d.truck===k.id)||{}).name || ""].join(" ");
  return `<div class="vcard vveh" data-vid="${k.id}" data-srch="${esc(srch)}">
    <div class="vimg"><img src="${esc(photoOf(k))}" alt="${esc(k.type)}" loading="lazy"
         onerror="this.onerror=null;this.src='${t.img}'"></div>
    <b>${esc(k.type)}</b>
    <span><b>${String(ton).replace(".", ",")} t</b>${t.volume ? ` · ${t.volume} m³` : ""}</span>
    <small>${esc(t.desc)}</small>
    <small class="vmeta">${esc(k.plate)} · ${kmOf(k).toLocaleString("fr-FR")} km</small>
    <div class="vacts">
      <button class="btn ghost mini" data-vedit="${k.id}">${ICON_EDIT}Modifier</button>
      <button class="btn ghost mini danger" data-vdel="${k.id}">${ICON_DEL}Supprimer</button>
    </div></div>`;
}

// ---- fiches : nouveau véhicule + modification ----
document.querySelector("#p-flotte .head").insertAdjacentHTML("afterend",`
<div style="margin-bottom:14px"><button class="btn" id="v-add">+ Nouveau véhicule</button></div>
<div class="box" id="v-new" style="display:none"><h2>Nouveau véhicule</h2><form class="fgrid" id="v-form">
<label>Immatriculation<input id="v-plate" required placeholder="11111-A-1"></label>
<label>Type<select id="v-type"></select></label>
<label>Tonnage (t)<input id="v-tonnage" type="number" step="0.5" min="0" required></label>
<label>Kilométrage<input id="v-km" type="number" min="0" required></label>
<label>Prochain entretien<input id="v-service" type="date" required></label>
<label>Assurance jusqu’au<input id="v-ins" type="date" required></label>
<label>Chauffeur<select id="v-driver"></select></label>
<label>Photo (facultatif)<input id="v-photo" type="file" accept="image/*"></label>
<div style="display:flex;align-items:end"><button class="btn" type="submit">Enregistrer</button></div></form></div>
<div class="box" id="v-edit" style="display:none"><h2 id="ve-title">Modifier le véhicule</h2><form class="fgrid" id="ve-form">
<label>Immatriculation<input id="ve-plate" required></label>
<label>Type<select id="ve-type"></select></label>
<label>Tonnage (t)<input id="ve-tonnage" type="number" step="0.5" min="0" required></label>
<label>Kilométrage<input id="ve-km" type="number" min="0" required></label>
<label>Prochain entretien<input id="ve-service" type="date" required></label>
<label>Assurance jusqu’au<input id="ve-ins" type="date" required></label>
<label>Chauffeur<select id="ve-driver"></select></label>
<label>Photo (facultatif)<input id="ve-photo" type="file" accept="image/*"></label>
<label>ou photo studio<select id="ve-studio"></select></label>
<div style="display:flex;gap:8px;align-items:end"><button class="btn" type="submit">Enregistrer</button>
<button class="btn ghost" type="button" id="ve-cancel">Annuler</button></div></form></div>`);

const optsTypes = () => TYPES_FLOTTE.map(t=>`<option value="${t.id}">${t.name} · ${t.tonnage} t</option>`).join("");
const optsStudio = () => `<option value="">Photo du type</option>`+
  TYPES_FLOTTE.map(t=>`<option value="${t.img}">${t.name}</option>`).join("");

/* tous les chauffeurs sont proposés : le camion actuel est indiqué entre parenthèses.
   Le chauffeur de CE camion d'abord, puis les chauffeurs libres, puis les autres. */
const optsDrivers = (truckId = 0) => {
  const rank = d => (d.truck === truckId ? 0 : (!d.truck ? 1 : 2));
  const label = d => {
    if (!d.truck) return esc(d.name);
    if (d.truck === truckId) return esc(d.name) + " · ce camion";
    const k = trucks.find(t => t.id === d.truck);
    return esc(d.name) + " · " + esc(k ? k.plate : "autre camion");
  };
  return [...drivers].sort((a, b) => rank(a) - rank(b) || String(a.name).localeCompare(String(b.name)))
    .map(d => `<option value="${d.id}">${label(d)}</option>`).join("");
};

/* ---------- AJOUT ---------- */
$("v-type").innerHTML = optsTypes();
$("v-driver").innerHTML = '<option value="0">Aucun</option>';
$("v-type").onchange = () => { $("v-tonnage").value = typeOf($("v-type").value).tonnage; };
window.newVehicleOfType = id => {                          // appelé depuis le catalogue
  const box = $("v-new"), on = box.style.display === "none";
  box.style.display = on ? "block" : "none";
  if (!on) return;
  $("v-type").innerHTML = optsTypes(); $("v-type").value = id;
  $("v-tonnage").value = typeOf(id).tonnage;
  $("v-driver").innerHTML = '<option value="0">Aucun</option>' + optsDrivers(0);
  if ($("v-plate").scrollIntoView) $("v-plate").scrollIntoView({behavior:"smooth",block:"center"});
  $("v-plate").focus();
};
$("v-add").onclick = () => {
  const box = $("v-new"), on = box.style.display === "none";
  box.style.display = on ? "block" : "none"; $("v-edit").style.display = "none";
  if (!on) return;
  $("v-type").innerHTML = optsTypes();
  $("v-tonnage").value = typeOf($("v-type").value).tonnage;
  $("v-driver").innerHTML = '<option value="0">Aucun</option>' + optsDrivers(0);
};
$("v-form").onsubmit = e => {
  e.preventDefault();
  const plate = $("v-plate").value.trim();
  if (trucks.some(k=>k.plate===plate)) { toast("Cette immatriculation existe déjà."); return; }
  const save = async photo => {
    const cat = typeOf($("v-type").value);
    const body = { plate, type: cat.name+" "+String(cat.tonnage).replace(".",",")+" t",
                   km:+$("v-km").value, service:$("v-service").value, ins:$("v-ins").value,
                   driver_id:+$("v-driver").value, tonnage:+$("v-tonnage").value, photo };
    if (Tms.on) {
      try { await Tms.createTruck({ plate, type: body.type, km: body.km, service: body.service,
                                    ins: body.ins, driverId: body.driver_id, tonnage: body.tonnage, photo }); await Tms.boot(); }
      catch (err) { toast("Refusé : " + Tms.msg(err)); return; }
    } else {
      trucks.push({ id: Math.max(0,...trucks.map(k=>k.id))+1, ...body, driver:0 });
    }
    $("v-form").reset(); $("v-new").style.display = "none"; renderAll();
    toast("Véhicule ajouté.");
  };
  const f = $("v-photo").files[0]; f ? readPhoto(f, save) : save(null);
};

/* ---------- MODIFICATION ---------- */
let editPhoto = null;
function openTruck(id){
  const k = trucks.find(x=>x.id===id); if (!k) return;
  editPhoto = null;
  $("v-new").style.display = "none";
  $("v-edit").style.display = "block";
  $("ve-title").textContent = "Modifier " + k.plate;
  $("ve-type").innerHTML = optsTypes();
  const t = typeOf(k.type);
  $("ve-type").value = t.id;
  $("ve-plate").value = k.plate;
  $("ve-tonnage").value = tonOf(k);
  $("ve-km").value = kmOf(k);
  $("ve-service").value = String(k.service||"").slice(0,10);
  $("ve-ins").value = String(k.ins||"").slice(0,10);
  $("ve-studio").innerHTML = optsStudio();
  $("ve-studio").value = (k.photo && k.photo.indexOf("img/")===0) ? k.photo : "";
  const d = drivers.find(x=>x.truck===k.id);
  $("ve-driver").innerHTML = '<option value="0">Aucun</option>' + optsDrivers(k.id);
  $("ve-driver").value = d ? d.id : 0;
  $("ve-type").onchange = () => { $("ve-tonnage").value = typeOf($("ve-type").value).tonnage; };
  $("ve-photo").value = "";
  if ($("v-edit").scrollIntoView) $("v-edit").scrollIntoView({behavior:"smooth",block:"center"});
}
$("ve-cancel").onclick = () => { $("v-edit").style.display = "none"; };
$("ve-photo").onchange = e => readPhoto(e.target.files[0], u => { editPhoto = u; toast("Photo prête : cliquez sur Enregistrer."); });
$("ve-form").onsubmit = async e => {
  e.preventDefault();
  const id = +($("ve-form").dataset.id || 0);
  const k = trucks.find(x=>x.id===id); if (!k) return;
  const cat = typeOf($("ve-type").value);
  const plate = $("ve-plate").value.trim();
  if (trucks.some(x=>x.plate===plate && x.id!==id)) { toast("Cette immatriculation existe déjà."); return; }
  const body = {
    plate, type: cat.name+" "+String(cat.tonnage).replace(".",",")+" t",
    km: +$("ve-km").value, tonnage: +$("ve-tonnage").value,
    service: $("ve-service").value, ins: $("ve-ins").value,
    photo: editPhoto || $("ve-studio").value || null,
    driver_id: +$("ve-driver").value,
  };
  if (Tms.on) {
    try { await Tms.updateTruck(id, body); await Tms.boot(); }
    catch (err) { toast("Refusé : " + Tms.msg(err)); return; }
  } else {
    Object.assign(k, body, { driver: body.driver_id });
  }
  $("v-edit").style.display = "none"; renderAll(); toast("Véhicule modifié.");
};

/* ---------- SUPPRESSION ---------- */
async function delTruck(id){
  const k = trucks.find(x=>x.id===id); if (!k) return;
  if (!confirm(`Supprimer le véhicule ${k.plate} ?\nSes trajets et ses incidents seront aussi supprimés.`)) return;
  if (Tms.on) {
    try { await Tms.deleteTruck(id); await Tms.boot(); }
    catch (err) { toast("Refusé : " + Tms.msg(err)); return; }
  } else {
    trucks.splice(trucks.indexOf(k), 1);
  }
  $("v-edit").style.display = "none"; renderAll(); toast("Véhicule supprimé.");
}

/* ---------- rendu des cartes ---------- */
const baseFleet = renderFleet;
renderFleet = () => {
  baseFleet();
  $("f-cards").innerHTML = trucks.map(vehCard).join("");
  document.querySelectorAll("[data-vedit]").forEach(b=>b.onclick=()=>{ $("ve-form").dataset.id=b.dataset.vedit; openTruck(+b.dataset.vedit); });
  document.querySelectorAll("[data-vdel]").forEach(b=>b.onclick=()=>delTruck(+b.dataset.vdel));
  // même accès (modifier / supprimer) dans le tableau de la flotte
  const head = document.querySelector("#p-flotte thead tr");
  if (head && !head.querySelector("[data-vth]"))
    head.insertAdjacentHTML("beforeend", '<th data-vth>Tonnage</th><th data-vth>Actions</th>');
  document.querySelectorAll("#f-body tr").forEach((tr,i)=>{
    const k = trucks[i]; if (!k) return;
    tr.insertAdjacentHTML("beforeend", `<td>${String(tonOf(k)).replace(".",",")} t</td>
      <td class="vacts"><button class="btn ghost mini" data-vedit="${k.id}">${ICON_EDIT}Modifier</button>
      <button class="btn ghost mini danger" data-vdel="${k.id}">${ICON_DEL}Supprimer</button></td>`);
  });
  document.querySelectorAll("#f-body [data-vedit]").forEach(b=>b.onclick=()=>{ $("ve-form").dataset.id=b.dataset.vedit; openTruck(+b.dataset.vedit); });
  document.querySelectorAll("#f-body [data-vdel]").forEach(b=>b.onclick=()=>delTruck(+b.dataset.vdel));
};
renderFleet();

// ===================== 2) ITINÉRAIRE LE PLUS COURT (carte + ma position) =====================
document.querySelector('nav a[data-page="gps"]').insertAdjacentHTML("afterend",'<a data-page="route">Itinéraire</a>');
document.querySelector("main").insertAdjacentHTML("beforeend",`<div class="page" id="p-route">
<div class="head"><div><h1>Itinéraire</h1><p>Choisissez un départ et une arrivée : la carte s'ouvre sur la totalité du trajet</p></div></div>
<div class="box"><form class="form" id="r-form">
<label>Départ<input id="r-from" list="r-city-list" autocomplete="off" placeholder="Agadir"></label>
<label>Arrivée<input id="r-to" list="r-city-list" autocomplete="off" placeholder="Casablanca"></label>
<label>Type de flotte<select id="r-type"></select></label>
<button class="btn" type="submit">Trouver la route</button>
<button class="btn ghost" id="r-here" type="button" title="Utiliser la position de l'appareil">📍 Partir de ma position</button>
</form>
<datalist id="r-city-list"></datalist>
<p class="sub" id="r-hint" style="margin:8px 0 0"></p>
<p class="sub" id="r-pos" style="margin:4px 0 0"></p></div>
<div class="box" id="r-res" style="display:none"></div><div id="r-map" style="height:460px;border-radius:6px;z-index:0;position:relative"></div></div>`);

// Mêmes villes que la page Commandes : liste des 129 villes en suggestion,
// et on peut taper le nom librement (comme dans « Commandes »).
const CITY_OK = Object.keys(CITIES).sort((a,b)=>a.localeCompare(b,"fr"));
$("r-city-list").innerHTML = CITY_OK.map(c=>`<option value="${esc(c)}"></option>`).join("");
$("r-from").value = "Agadir"; $("r-to").value = "Casablanca";
// Barème ADM indicatif (dirhams par kilomètre d'autoroute), par classe de véhicule.
// Le prix exact est celui affiché à la gare de péage (il dépend de l'entrée et de la sortie).
const PEAGE_ADM = {1:0.50, 2:0.79, 3:1.06, 4:1.33, 5:0.28};
const CLASSES = {1:"classe 1 (voiture)", 2:"classe 2 (2 essieux)", 3:"classe 3 (3 essieux)", 4:"classe 4 (4 essieux et +)", 5:"classe 5 (moto)"};
const classOf = cat => { const e = cat.ess || 2; return e <= 2 ? 2 : (e === 3 ? 3 : 4); };
const telP = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const round2 = n => Math.round(n * 10) / 10;
const typeOpts = () => TYPES_FLOTTE.map(t=>`<option value="${t.id}">${t.name} · ${String(t.tonnage).replace(".",",")} t — ${t.vit} km/h</option>`).join("");
$("r-type").innerHTML = typeOpts();
const catOf = () => TYPES_FLOTTE.find(t=>t.id === $("r-type").value) || TYPES_FLOTTE[1];
const norm = v => String(v||"").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[’']/g,"'");
const cityKey = name => { const n = norm(name); return CITY_OK.find(c=>norm(c)===n) || null; };
const hint = () => {
  const a = cityKey($("r-from").value), b = cityKey($("r-to").value);
  if (a && b){ $("r-hint").textContent = `Distance estimée : ${Math.round(km(a,b)*1.3)} km — trajet ${a} → ${b}.`; }
  else if ($("r-from").value.trim() && $("r-to").value.trim()){
    $("r-hint").textContent = "Ville non reconnue : commencez à taper puis choisissez dans la liste (129 villes).";
  } else $("r-hint").textContent = "";
};
$("r-from").oninput = hint; $("r-to").oninput = hint;
$("r-from").onchange = hint; $("r-to").onchange = hint;
hint();
const dur = h => { const m = Math.round(h*60); return Math.floor(m/60)+" h "+String(m%60).padStart(2,"0"); };
const llOf = name => CITIES[name];

/* ---------- carte : Leaflet + fonds de tuiles, et tracé de secours sans internet ---------- */
// Fonds de carte LIBRES (sans clé d'API) : Esri, puis OSM-France, puis OSM, puis CARTO.
// Si aucun ne répond (pas d'internet), on dessine le tracé simplifié.
const TILESETS = [
  {url:"https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
   opt:{maxZoom:19,attribution:"© Esri, HERE, Garmin, OpenStreetMap"}},
  {url:"https://a.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",
   opt:{maxZoom:19,attribution:"© OpenStreetMap · HOT"}},
  {url:"https://tile.openstreetmap.org/{z}/{x}/{y}.png",
   opt:{maxZoom:19,attribution:"© OpenStreetMap"}},
  {url:"https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
   opt:{subdomains:"abcd",maxZoom:19,attribution:"© OpenStreetMap · © CARTO"}},
];
let rmap=null, rlayer=null, rTiles=null, tileset=0, tileErr=0, schemaOnly=false;

function openMap(){
  if (schemaOnly || typeof L === "undefined") return;
  if (!rmap){
    rmap = L.map("r-map", {zoomControl:true}).setView([31.3,-8],6);
    addTiles();
    rlayer = L.layerGroup().addTo(rmap);
  }
  setTimeout(()=>rmap&&rmap.invalidateSize(),60);
}
function addTiles(){
  if (!rmap) return;
  if (rTiles) rmap.removeLayer(rTiles);
  const t = TILESETS[tileset];
  rTiles = L.tileLayer(t.url, t.opt).addTo(rmap);
  tileErr = 0;
  rTiles.on("tileerror", () => {
    tileErr++;
    if (tileErr === 5){                       // ce fond ne répond pas : on tente le suivant
      if (tileset < TILESETS.length-1){ tileset++; addTiles(); }
      else switchToSchema();                  // aucun fond : tracé simplifié
    }
  });
}
function switchToSchema(){
  schemaOnly = true;
  if (rmap){ try { rmap.remove(); } catch(e){} rmap = null; rlayer = null; rTiles = null; }
  if (lastRoute) drawSchema(lastRoute);
}
document.querySelector('nav a[data-page="route"]').onclick = () => { go("route"); openMap(); if (lastRoute) drawRoute(lastRoute); };

// tracé simplifié (SVG maison) : villes, route, distance — fonctionne sans réseau
function drawSchema(r){
  const el = $("r-map");
  const W = 1000, H = 460, pad = 60;
  const pts = r.line.length > 1 ? r.line : [r.line[0], r.line[0]];
  const lats = pts.map(p=>p[0]), lngs = pts.map(p=>p[1]);
  let minLat = Math.min(...lats), maxLat = Math.max(...lats);
  let minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  const spanLat = Math.max(maxLat-minLat, 0.05), spanLng = Math.max(maxLng-minLng, 0.05);
  const X = lng => pad + (lng-minLng)/spanLng*(W-2*pad);
  const Y = lat => H - pad - (lat-minLat)/spanLat*(H-2*pad);
  const d = pts.map((p,i)=>(i?"L":"M")+X(p[1]).toFixed(1)+" "+Y(p[0]).toFixed(1)).join(" ");
  const grid = [];
  for (let i=0;i<=5;i++){
    grid.push(`<line x1="${pad+i*(W-2*pad)/5}" y1="${pad}" x2="${pad+i*(W-2*pad)/5}" y2="${H-pad}" stroke="#DCE7EE" stroke-width="1"/>`);
    grid.push(`<line x1="${pad}" y1="${pad+i*(H-2*pad)/5}" x2="${W-pad}" y2="${pad+i*(H-2*pad)/5}" stroke="#DCE7EE" stroke-width="1"/>`);
  }
  const a = pts[0], b = pts[pts.length-1];
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:100%;background:#F4F9FC;border-radius:6px" role="img" aria-label="Tracé du trajet">
    <rect width="${W}" height="${H}" fill="#F4F9FC"/>
    ${grid.join("")}
    <path d="${d}" fill="none" stroke="#BFE0F1" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${d}" fill="none" stroke="#0089C7" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${X(a[1])}" cy="${Y(a[0])}" r="9" fill="#0E7C3A" stroke="#fff" stroke-width="3"/>
    <circle cx="${X(b[1])}" cy="${Y(b[0])}" r="9" fill="#B42318" stroke="#fff" stroke-width="3"/>
    <text x="${X(a[1])}" y="${Y(a[0])-16}" text-anchor="middle" font-size="17" font-weight="600" fill="#0E3A4F">${esc(r.from)}</text>
    <text x="${X(b[1])}" y="${Y(b[0])+28}" text-anchor="middle" font-size="17" font-weight="600" fill="#0E3A4F">${esc(r.to)}</text>
    <text x="${pad}" y="${pad-18}" font-size="14" fill="#5B6B7A">Tracé simplifié (fond de carte indisponible) · ${Math.round(r.d)} km · ${dur(r.h)}${r.type?" · "+esc(r.type):""}</text>
  </svg>`;
}
function drawRoute(r){
  if (schemaOnly || !rmap){ drawSchema(r); return; }
  rlayer.clearLayers();
  const line = L.polyline(r.line, {color:"#0089C7", weight:5, opacity:.95}).addTo(rlayer);
  L.circleMarker(r.line[0], {radius:8, color:"#0E7C3A", fillColor:"#0E7C3A", fillOpacity:1, weight:3}).bindPopup("Départ : "+esc(r.from)).addTo(rlayer);
  L.circleMarker(r.line[r.line.length-1], {radius:8, color:"#B42318", fillColor:"#B42318", fillOpacity:1, weight:3}).bindPopup("Arrivée : "+esc(r.to)).addTo(rlayer);
  rmap.fitBounds(line.getBounds(), {padding:[40,40]});         // tout le trajet visible d'un coup
}

/* ---------- « partir de ma position » ---------- */
let myPos = null, lastRoute = null;
const showPos = () => {
  $("r-pos").innerHTML = myPos
    ? `Départ = <b>ma position</b> (${myPos.lat.toFixed(4)}, ${myPos.lng.toFixed(4)}) — <a href="#" id="r-clear">revenir à la liste des villes</a>`
    : "";
  $("r-from").disabled = !!myPos;
  const c = $("r-clear");
  if (c) c.onclick = e => { e.preventDefault(); myPos = null; $("r-here").textContent = "📍 Partir de ma position"; showPos(); };
};
$("r-here").onclick = () => {
  if (typeof navigator === "undefined" || !navigator.geolocation){ toast("Position non disponible sur cet appareil."); return; }
  $("r-here").textContent = "📍 Localisation…";
  navigator.geolocation.getCurrentPosition(
    p => { myPos = {lat:p.coords.latitude, lng:p.coords.longitude};
           $("r-here").textContent = "📍 Position utilisée";
           showPos(); toast("Position trouvée : choisissez une arrivée puis « Trouver la route »."); },
    () => { $("r-here").textContent = "📍 Partir de ma position";
            toast("Position refusée par le navigateur (autorisez la géolocalisation)."); },
    {enableHighAccuracy:true, timeout:8000});
};

/* ---------- type de route : autoroute (A..) / route nationale (N..) / autres ---------- */
// OSRM renvoie, pour chaque étape, la référence de la route suivie (A3, N1, R301…).
function roadInfo(route){
  const steps = (route.legs || []).flatMap(l => l.steps || []);
  let motor = 0, nat = 0, other = 0;
  const refs = {};
  for (const st of steps){
    const km = (st.distance || 0) / 1000;
    const label = String(st.ref || st.name || "").trim();
    const ref = (label.split(";")[0] || "").trim().toUpperCase();
    const isMotor = /^A\s?\d/.test(ref) || /autoroute/i.test(label);
    const isNat   = /^N\s?\d/.test(ref) || /nationale/i.test(label);
    if (isMotor){ motor += km; refs[ref || "Autoroute"] = (refs[ref || "Autoroute"] || 0) + km; }
    else if (isNat){ nat += km; }
    else other += km;
  }
  const total = motor + nat + other || 1;
  return {motor, nat, other, total, refs, motorPct: Math.round(motor / total * 100)};
}

/* ---------- calcul de la route ---------- */
$("r-form").onsubmit = async e => {
  e.preventDefault();
  const ra = $("r-from").value.trim(), rb = $("r-to").value.trim();
  const a = cityKey(ra), b = cityKey(rb), res = $("r-res");
  if (!b){ toast("Arrivée non reconnue : choisissez une ville dans la liste."); $("r-to").focus(); return; }
  if (!myPos && !a){ toast("Départ non reconnu : choisissez une ville dans la liste."); $("r-from").focus(); return; }
  if (!myPos && a === b){ toast("Départ et arrivée identiques."); return; }
  res.style.display = "block"; res.textContent = "Recherche de la route…";
  openMap();
  const A = myPos ? [myPos.lat, myPos.lng] : llOf(a), B = llOf(b);
  const fromName = myPos ? "Ma position" : a;
  const cat = catOf();
  let d, h, line, note, carH = null, roads = null;
  try {
    const p = c => c[1]+","+c[0];                   // OSRM attend lon,lat
    const j = await (await fetch(`https://router.project-osrm.org/route/v1/driving/${p(A)};${p(B)}?alternatives=3&overview=full&geometries=geojson&steps=true`)).json();
    const best = j.routes.sort((x,y)=>x.distance-y.distance)[0];
    d = best.distance/1000; carH = best.duration/3600;
    line = best.geometry.coordinates.map(c=>[c[1],c[0]]);
    roads = roadInfo(best);
    note = `La plus courte parmi ${j.routes.length} route(s) proposée(s).`;
  } catch (err) {
    d = (myPos ? km("Agadir",b) : km(a,b)) * 1.3;
    line = [A, B];
    note = "Service de routes injoignable : distance estimée, tracé direct entre les deux points.";
  }
  h = d / cat.vit;                       // durée réelle du camion choisi (vitesse moyenne en charge)
  const cls = classOf(cat);
  const toll = roads ? roads.motor * PEAGE_ADM[cls] : 0;
  const refsTxt = roads && Object.keys(roads.refs).length
    ? Object.entries(roads.refs).sort((x,y)=>y[1]-x[1]).map(([r])=>r).slice(0,3).join(" · ") : "";
  const routeTxt = !roads ? "Type de route : non déterminé (service de routes indisponible)"
    : roads.motor > 0
      ? `Type de route : <b>autoroute ${esc(refsTxt)}</b> sur ${Math.round(roads.motor)} km (${roads.motorPct} %)${roads.nat > 0 ? ` · route nationale sur ${Math.round(roads.nat)} km` : ""}`
      : `Type de route : <b>routes nationales / secondaires</b> — aucune autoroute sur ce trajet, donc <b>pas de péage</b>`;
  const tollTxt = !roads ? ""
    : roads.motor > 0
      ? `Péage estimé : <b>≈ ${telP(toll)} MAD</b> (${CLASSES[cls]}, ${round2(roads.motor)} km d'autoroute × ${String(PEAGE_ADM[cls]).replace(".",",")} MAD/km)`
      : `Péage : <b>0 MAD</b>`;
  lastRoute = {line, from:fromName, to:b, d, h, vit:cat.vit, type:cat.name, toll, cls};
  const rows = TYPES_FLOTTE.map(t=>{
    const hh = d / t.vit, on = t.id === cat.id, c = classOf(t);
    const pe = roads && roads.motor > 0 ? telP(roads.motor * PEAGE_ADM[c]) + " MAD" : "—";
    return `<tr${on?' style="background:#EAF6FC;font-weight:600"':''}><td>${esc(t.name)}${on?" (choisi)":""}</td>
      <td>${String(t.tonnage).replace(".",",")} t</td><td>${t.ess || 2} essieux</td><td>${t.vit} km/h</td>
      <td>${dur(hh)}</td><td>${CLASSES[c].replace(/ \(.*\)/, "")}</td><td>${pe}</td></tr>`;}).join("");
  res.innerHTML = `<h2>${esc(fromName)} → ${esc(b)}</h2>
    <p><b>${Math.round(d)} km</b>, environ <b>${dur(h)}</b> avec un <b>${esc(cat.name)}</b> (${String(cat.tonnage).replace(".",",")} t, ${cat.vit} km/h de moyenne en charge)</p>
    <p style="margin:6px 0 4px">${routeTxt}</p>
    ${tollTxt?`<p style="margin:0 0 4px">${tollTxt}</p>`:""}
    <p class="sub" style="margin:6px 0 10px">${note}${carH?` En voiture : ${dur(carH)} — un camion chargé met plus de temps.`:""}</p>
    <table style="margin-bottom:12px"><thead><tr><th>Type de flotte</th><th>Tonnage</th><th>Essieux</th><th>Vitesse moyenne</th><th>Durée estimée</th><th>Classe péage</th><th>Péage</th></tr></thead>
      <tbody>${rows}</tbody></table>
    <p class="sub" style="margin:0 0 12px">Péage calculé avec le barème ADM au kilomètre par classe ; le prix exact est celui affiché à la gare de péage (il dépend de l'entrée et de la sortie). Type de route fourni par OpenStreetMap/OSRM.</p>
    <button class="btn" id="r-order" type="button">Créer une commande avec ce trajet</button>`;
  drawRoute(lastRoute);
  $("r-order").onclick = () => {
    orders.push({id:Date.now(), client:"Client à préciser", from:(myPos?"Ma position":a), to:b,
                 load:(cat.name+" · "+String(cat.tonnage).replace(".",",")+" t"),
                 dur:Math.max(1.5,Math.round(h*2)/2)});
    renderAll(); toast("Commande créée, à affecter dans le Planning.");
  };
};
showPos();

// ===================== 3) RECHERCHE — FLOTTE & CHAUFFEURS =====================
// Un champ de recherche par page : on tape une plaque, un type, un nom de chauffeur,
// un téléphone ou un numéro de permis, et la liste se filtre pendant la frappe.
const SEARCH_STYLE = `<style>
.search{display:flex;align-items:center;gap:8px;margin:0 0 14px;max-width:420px}
.search input{flex:1;padding:10px 12px;border:1px solid var(--line,#D5DFE6);border-radius:6px;font:inherit}
.search button{border:0;background:none;cursor:pointer;color:var(--muted);font-size:18px;line-height:1;padding:2px 4px}
.search-empty{color:var(--muted);font-size:13px;margin:-6px 0 12px;display:none}
</style>`;
document.head.insertAdjacentHTML("beforeend", SEARCH_STYLE);

document.querySelector("#p-flotte .head").insertAdjacentHTML("afterend",
  `<div class="search"><input id="f-search" type="search" placeholder="Rechercher une plaque, un type, un chauffeur… (Ctrl+K)" autocomplete="off"><button type="button" id="f-clear" title="Effacer">✕</button></div>
   <p class="search-empty" id="f-empty">Aucun véhicule ne correspond à cette recherche.</p>`);
document.querySelector("#p-chauffeurs .head").insertAdjacentHTML("afterend",
  `<div class="search"><input id="d-search" type="search" placeholder="Rechercher un chauffeur, un téléphone, un camion… (Ctrl+K)" autocomplete="off"><button type="button" id="d-clear" title="Effacer">✕</button></div>
   <p class="search-empty" id="d-empty">Aucun chauffeur ne correspond à cette recherche.</p>`);

const normTxt = v => String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
let qFleet = "", qDrv = "";

function filterFleet(){
  const nq = normTxt(qFleet);
  let shown = 0;
  document.querySelectorAll("#f-cards .vcard").forEach(c => {
    const hit = !nq || normTxt(c.dataset.srch || c.textContent).includes(nq);
    c.style.display = hit ? "" : "none"; if (hit) shown++;
  });
  document.querySelectorAll("#f-body tr").forEach((tr, i) => {
    const k = trucks[i]; if (!k) return;
    const d = drivers.find(x => x.truck === k.id) || {};
    const hay = normTxt([k.plate, k.type, d.name].join(" "));
    tr.style.display = (!nq || hay.includes(nq)) ? "" : "none";
  });
  $("f-empty").style.display = (nq && shown === 0) ? "block" : "none";
}
function filterDrivers(){
  const nq = normTxt(qDrv);
  let shown = 0;
  document.querySelectorAll("#d-list .dcard").forEach(b => {
    const d = drivers.find(x => x.id === +b.dataset.d) || {};
    const k = trucks.find(x => x.id === d.truck) || {};
    const hay = normTxt([d.name, d.tel, d.permis, k.plate, k.type].join(" "));
    const hit = !nq || hay.includes(nq);
    b.style.display = hit ? "" : "none"; if (hit) shown++;
  });
  $("d-empty").style.display = (nq && shown === 0) ? "block" : "none";
}

$("f-search").oninput = e => { qFleet = e.target.value; filterFleet(); };
$("d-search").oninput = e => { qDrv = e.target.value; filterDrivers(); };
$("f-clear").onclick = () => { qFleet = ""; $("f-search").value = ""; filterFleet(); $("f-search").focus(); };
$("d-clear").onclick = () => { qDrv = ""; $("d-search").value = ""; filterDrivers(); $("d-search").focus(); };
// Ctrl+K : on saute dans la recherche de la page affichée
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k"){
    const page = document.querySelector(".page.on");
    const box = page && page.id === "p-chauffeurs" ? $("d-search") : (page && page.id === "p-flotte" ? $("f-search") : null);
    if (box){ e.preventDefault(); box.focus(); box.select(); }
  }
});

const afterFleet = renderFleet;
renderFleet = () => { afterFleet(); filterFleet(); };
const afterDrivers = renderDrivers;
renderDrivers = () => { afterDrivers(); filterDrivers(); };

renderAll();
})();
