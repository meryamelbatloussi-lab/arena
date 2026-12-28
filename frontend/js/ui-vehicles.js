// ===================== 1) AJOUTER UN VÉHICULE =====================
(()=>{
const load=()=>{try{return JSON.parse(localStorage.getItem("tms-trucks")||"[]");}catch(e){return [];}};
const addTruck=v=>{trucks.push(v);
  if(v.driver){drivers.forEach(d=>{if(d.id===v.driver)d.truck=v.id;});}
  $("n-truck").insertAdjacentHTML("beforeend",`<option value="${v.id}">${esc(v.plate)} · ${esc(v.type)}</option>`);};
document.querySelector("#p-flotte .head").insertAdjacentHTML("afterend",`
<div style="margin-bottom:14px"><button class="btn" id="v-add">+ Nouveau véhicule</button></div>
<div class="box" id="v-new" style="display:none"><h2>Nouveau véhicule</h2><form class="fgrid" id="v-form">
<label>Immatriculation<input id="v-plate" required placeholder="11111-A-1"></label>
<label>Type<select id="v-type"></select></label>
<label>Kilométrage<input id="v-km" type="number" min="0" required></label>
<label>Prochain entretien<input id="v-service" type="date" required></label>
<label>Assurance jusqu’au<input id="v-ins" type="date" required></label>
<label>Chauffeur<select id="v-driver"></select></label>
<label>Photo<input id="v-photo" type="file" accept="image/*"></label>
<div style="display:flex;align-items:end"><button class="btn" type="submit">Enregistrer</button></div></form></div>`);
// le catalogue des types (tonnage + photo) alimente la liste déroulante
function fillTypes(sel){
  const cur=sel||"";
  $("v-type").innerHTML=TYPES_FLOTTE.map(t=>`<option value="${t.id}">${t.name} · ${t.tonnage} t</option>`).join("");
  if(cur)$("v-type").value=cur;
}
window.newVehicleOfType=id=>{                       // appelé depuis les cartes du catalogue
  $("v-new").style.display="block";fillTypes(id);
  $("v-plate").focus();$("v-plate").scrollIntoView({behavior:"smooth",block:"center"});};
$("v-add").onclick=()=>{const b=$("v-new"),open=b.style.display==="none";b.style.display=open?"block":"none";
  fillTypes();
  $("v-driver").innerHTML='<option value="0">Aucun</option>'+drivers.filter(d=>!d.truck).map(d=>`<option value="${d.id}">${esc(d.name)}</option>`).join("");};
$("v-form").onsubmit=e=>{e.preventDefault();
  const plate=$("v-plate").value.trim();
  if(trucks.some(k=>k.plate===plate)){toast("Cette immatriculation existe déjà.");return;}
  const save=async photo=>{
    const cat=TYPES_FLOTTE.find(t=>t.id===$("v-type").value)||TYPES_FLOTTE[1];
    const typeLabel=cat.name+" "+String(cat.tonnage).replace(".",",")+" t";
    const v={id:Math.max(...trucks.map(k=>k.id))+1,plate:esc(plate),type:typeLabel,km:+$("v-km").value,service:$("v-service").value,ins:$("v-ins").value,driver:+$("v-driver").value,photo};
    if(Tms.on){
      try{v.id=(await Tms.createTruck({plate,type:v.type,km:v.km,service:v.service,ins:v.ins,driverId:v.driver})).id;}
      catch(err){toast("Refusé : "+Tms.msg(err));return;}
    }else{
      try{localStorage.setItem("tms-trucks",JSON.stringify([...load(),v]));}catch(err){toast("Véhicule ajouté mais non enregistré (photo trop lourde).");}
    }
    addTruck(v);
    $("v-form").reset();$("v-new").style.display="none";renderAll();};
  const f=$("v-photo").files[0];f?readPhoto(f,save):save(null);};
const baseFleet=renderFleet;
renderFleet=()=>{baseFleet();document.querySelectorAll("#f-cards .vcard").forEach((c,i)=>{
  if(trucks[i].photo){const img=c.querySelector("img");img.onerror=null;img.src=trucks[i].photo;}});};
fillTypes();
load().forEach(addTruck);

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