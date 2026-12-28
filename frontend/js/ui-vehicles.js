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
  return `<div class="vcard vveh" data-vid="${k.id}">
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
  $("v-driver").innerHTML = '<option value="0">Aucun</option>'+
    drivers.filter(d=>!d.truck).map(d=>`<option value="${d.id}">${esc(d.name)}</option>`).join("");
  $("v-plate").focus(); $("v-plate").scrollIntoView({behavior:"smooth",block:"center"});
};
$("v-add").onclick = () => {
  const box = $("v-new"), on = box.style.display === "none";
  box.style.display = on ? "block" : "none"; $("v-edit").style.display = "none";
  if (!on) return;
  $("v-type").innerHTML = optsTypes();
  $("v-tonnage").value = typeOf($("v-type").value).tonnage;
  $("v-driver").innerHTML = '<option value="0">Aucun</option>'+
    drivers.filter(d=>!d.truck).map(d=>`<option value="${d.id}">${esc(d.name)}</option>`).join("");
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
  $("ve-driver").innerHTML = '<option value="0">Aucun</option>'+
    drivers.filter(x=>!x.truck||x.truck===k.id).map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join("");
  $("ve-driver").value = d ? d.id : 0;
  $("ve-type").onchange = () => { $("ve-tonnage").value = typeOf($("ve-type").value).tonnage; };
  $("ve-photo").value = "";
  $("v-edit").scrollIntoView({behavior:"smooth",block:"center"});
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

// ===================== 2) ITINÉRAIRE LE PLUS COURT =====================
Object.assign(CITIES,{"Rabat":[34.0209,-6.8416],"Fès":[34.0331,-5.0003],"Meknès":[33.8935,-5.5473],"Oujda":[34.6814,-1.9086],
 "Kénitra":[34.261,-6.5802],"Tétouan":[35.5785,-5.3684],"Safi":[32.2994,-9.2372],"El Jadida":[33.2316,-8.5007],"Béni Mellal":[32.3373,-6.3498],
 "Nador":[35.1681,-2.9335],"Errachidia":[31.9314,-4.4244],"Ouarzazate":[30.9189,-6.8934],"Guelmim":[28.987,-10.0574],"Dakhla":[23.6848,-15.958]});
document.querySelector('nav a[data-page="gps"]').insertAdjacentHTML("afterend",'<a data-page="route">Itinéraire</a>');
document.querySelector("main").insertAdjacentHTML("beforeend",`<div class="page" id="p-route">
<div class="head"><div><h1>Itinéraire</h1><p>Choisissez un départ et une arrivée pour voir la route la plus courte</p></div></div>
<div class="box"><form class="form" id="r-form">
<label>Départ<select id="r-from"></select></label><label>Arrivée<select id="r-to"></select></label>
<button class="btn" type="submit">Trouver la route</button></form></div>
<div class="box" id="r-res" style="display:none"></div><div id="r-map" style="height:460px;border-radius:6px;z-index:0;position:relative"></div></div>`);
const list=Object.keys(CITIES).sort((a,b)=>a.localeCompare(b,"fr")).map(c=>`<option>${c}</option>`).join("");
$("r-from").innerHTML=list;$("r-to").innerHTML=list;$("r-from").value="Agadir";$("r-to").value="Casablanca";
let rmap,rlayer;
const openMap=()=>{if(typeof L==="undefined")return;
  if(!rmap){rmap=L.map("r-map").setView([31.3,-8],6);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"© OpenStreetMap"}).addTo(rmap);rlayer=L.layerGroup().addTo(rmap);}
  setTimeout(()=>rmap.invalidateSize(),60);};
document.querySelector('nav a[data-page="route"]').onclick=()=>{go("route");openMap();};
const dur=h=>{const m=Math.round(h*60);return Math.floor(m/60)+" h "+String(m%60).padStart(2,"0");};
$("r-form").onsubmit=async e=>{e.preventDefault();
  const a=$("r-from").value,b=$("r-to").value,res=$("r-res");
  if(a===b){toast("Départ et arrivée identiques.");return;}
  res.style.display="block";res.textContent="Recherche de la route…";openMap();
  let d,h,line,note;
  try{const p=c=>CITIES[c][1]+","+CITIES[c][0];
    const j=await (await fetch(`https://router.project-osrm.org/route/v1/driving/${p(a)};${p(b)}?alternatives=3&overview=full&geometries=geojson`)).json();
    const best=j.routes.sort((x,y)=>x.distance-y.distance)[0];
    d=best.distance/1000;h=best.duration/3600;line=best.geometry.coordinates.map(c=>[c[1],c[0]]);
    note=`La plus courte parmi ${j.routes.length} route(s) proposée(s). Durée pour une voiture : un camion mettra plus de temps.`;
  }catch(err){d=km(a,b)*1.3;h=d/60;line=[CITIES[a],CITIES[b]];note="Pas de connexion au service de routes : distance estimée, tracé en ligne droite.";}
  res.innerHTML=`<h2>${a} → ${b}</h2><p><b>${Math.round(d)} km</b>, environ <b>${dur(h)}</b></p><p class="sub" style="margin:6px 0 10px">${note}</p><button class="btn" id="r-order" type="button">Créer une commande avec ce trajet</button>`;
  if(rmap){rlayer.clearLayers();const l=L.polyline(line,{color:"#0089C7",weight:5}).addTo(rlayer);rmap.fitBounds(l.getBounds(),{padding:[30,30]});}
  $("r-order").onclick=()=>{orders.push({id:Date.now(),client:"Client à préciser",from:a,to:b,load:"À préciser",dur:Math.max(1.5,Math.round(h*2)/2)});renderAll();toast("Commande créée, à affecter dans le Planning.");};
};
renderAll();
})();