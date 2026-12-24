// ============ DONNÉES (à remplacer plus tard par ton API Python) ============
const TODAY = (new Date().getDay()+6)%7;   // 0 = lundi ... 6 = dimanche
const CITIES = {"Agadir":[30.4278,-9.5981],"Inezgane":[30.3553,-9.5347],"Taroudant":[30.4703,-8.8769],"Tiznit":[29.6974,-9.7316],
  "Essaouira":[31.5085,-9.7595],"Marrakech":[31.6295,-7.9811],"Casablanca":[33.5731,-7.5898],"Tanger":[35.7595,-5.8340],"Laâyoune":[27.1253,-13.1625]};
const addD = n => new Date(Date.now()+n*864e5).toISOString().slice(0,10);
const trucks = [
 {id:1,plate:"12345-A-1",type:"Semi 24 t",km:182400,service:addD(12),ins:addD(210)},
 {id:2,plate:"67890-B-6",type:"Porteur 12 t",km:96350,service:addD(48),ins:addD(120)},
 {id:3,plate:"24680-A-9",type:"Frigo 8 t",km:141800,service:addD(-3),ins:addD(300)},
 {id:4,plate:"13579-D-1",type:"Fourgon 3 t",km:58200,service:addD(75),ins:addD(25)}];
const drivers = [
 {id:1,name:"Hassan Benali",tel:"06 61 22 40 18",permis:"EC",exp:addD(420),note:4.8,since:2016,truck:1},
 {id:2,name:"Karim El Idrissi",tel:"06 62 77 19 03",permis:"C",exp:addD(95),note:4.6,since:2019,truck:2},
 {id:3,name:"Mohamed Amrani",tel:"06 70 15 88 42",permis:"C",exp:addD(610),note:4.9,since:2014,truck:3},
 {id:4,name:"Saïd Ouhssain",tel:"06 64 30 51 27",permis:"B",exp:addD(22),note:4.4,since:2021,truck:4}];
let trips = [
 {id:101,truck:1,day:0,from:"Agadir",to:"Casablanca",s:6.5,e:13,status:"livre",client:"Souss Agrumes",load:"22 palettes"},
 {id:102,truck:1,day:1,from:"Casablanca",to:"Agadir",s:7,e:13.5,status:"livre",client:"Maghreb Textile",load:"14 palettes"},
 {id:103,truck:1,day:2,from:"Agadir",to:"Marrakech",s:8,e:12.5,status:"route",client:"Atlas Boissons",load:"10 palettes"},
 {id:104,truck:1,day:2,from:"Marrakech",to:"Agadir",s:14,e:18.5,status:"planifie",client:"Atlas Boissons",load:"retour vide"},
 {id:105,truck:1,day:4,from:"Agadir",to:"Casablanca",s:6.5,e:13,status:"planifie",client:"Dari Couspate",load:"20 palettes"},
 {id:106,truck:2,day:1,from:"Agadir",to:"Tiznit",s:8,e:10,status:"livre",client:"Ciments du Sud",load:"12 t"},
 {id:107,truck:2,day:2,from:"Inezgane",to:"Tiznit",s:9.5,e:12,status:"route",client:"Ciments du Sud",load:"12 t"},
 {id:108,truck:2,day:3,from:"Agadir",to:"Marrakech",s:7.5,e:12,status:"planifie",client:"Coopérative Argan",load:"6 palettes"},
 {id:109,truck:2,day:5,from:"Agadir",to:"Essaouira",s:8,e:11,status:"planifie",client:"Pharma Sud",load:"90 colis"},
 {id:110,truck:3,day:0,from:"Taroudant",to:"Agadir",s:7,e:9,status:"livre",client:"Primeur Souss",load:"8 t à 4 °C"},
 {id:111,truck:3,day:2,from:"Taroudant",to:"Agadir",s:7,e:12,status:"retard",client:"Primeur Souss",load:"8 t à 4 °C"},
 {id:112,truck:3,day:2,from:"Agadir",to:"Marrakech",s:13,e:17.5,status:"planifie",client:"Primeur Souss",load:"6 t à 4 °C"},
 {id:113,truck:3,day:4,from:"Agadir",to:"Casablanca",s:6,e:12.5,status:"planifie",client:"Primeur Souss",load:"8 t à 4 °C"},
 {id:114,truck:4,day:1,from:"Agadir",to:"Essaouira",s:9,e:11.5,status:"livre",client:"Pharma Sud",load:"140 colis"},
 {id:115,truck:4,day:2,from:"Agadir",to:"Essaouira",s:9.5,e:12,status:"route",client:"Pharma Sud",load:"140 colis"},
 {id:116,truck:4,day:6,from:"Agadir",to:"Tiznit",s:8,e:10.5,status:"planifie",client:"Pharma Sud",load:"80 colis"}];
let orders = [
 {id:201,client:"Coopérative Argan",from:"Agadir",to:"Laâyoune",load:"6 palettes",dur:5},
 {id:202,client:"Ciments du Sud",from:"Inezgane",to:"Tiznit",load:"12 t",dur:2.5},
 {id:203,client:"Dari Couspate",from:"Agadir",to:"Marrakech",load:"9 palettes",dur:4.5}];
let invoices = [
 {n:"FAC-2026-112",client:"Souss Agrumes",amt:18400,date:-35,due:-5,paid:false},
 {n:"FAC-2026-115",client:"Maghreb Textile",amt:12900,date:-28,due:2,paid:false},
 {n:"FAC-2026-118",client:"Atlas Boissons",amt:7600,date:-20,due:10,paid:false},
 {n:"FAC-2026-121",client:"Ciments du Sud",amt:5200,date:-18,due:12,paid:true},
 {n:"FAC-2026-124",client:"Pharma Sud",amt:9800,date:-9,due:21,paid:false},
 {n:"FAC-2026-126",client:"Primeur Souss",amt:6300,date:-6,due:24,paid:true},
 {n:"FAC-2026-129",client:"Dari Couspate",amt:14100,date:-2,due:28,paid:false}];
let selTrip = null, selDrv = 1;
// Données démo : on les recale sur le jour d'aujourd'hui
trips.forEach(t=>{const d=t.day-2+TODAY;
  if(d<0)t.status="planifie"; else if(d>6)t.status="livre";
  t.day=(d+7)%7;});
const settings = {co:"TMS",ag:"Agence Agadir",user:"Youssef",tva:20};
try{Object.assign(settings,JSON.parse(localStorage.getItem("tms-settings")||"{}"));}catch(e){}
const TYPES = ["Transport de marchandises","Transport frigorifique","Location de camion","Frais d’attente","Acompte"];
[0,0,2,0,1,1,0].forEach((t,i)=>invoices[i].type=TYPES[t]);
const LABEL = {planifie:"Planifié",route:"En route",retard:"En retard",livre:"Livré"};

// ============ OUTILS ============
const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = h => {const H=Math.floor(h),M=Math.round((h-H)*60);return String(H).padStart(2,"0")+"h"+String(M).padStart(2,"0");};
const dayDate = i => {const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+i-TODAY);return d;};
const dayLbl = i => dayDate(i).toLocaleDateString("fr-FR",{weekday:"short",day:"numeric",month:"short"});
const fmtD = s => new Date(s).toLocaleDateString("fr-FR");
const left = s => Math.round((new Date(s)-Date.now())/864e5);
const money = n => n.toLocaleString("fr-FR")+" MAD";
const nowHour = () => {const d=new Date(),h=d.getHours()+d.getMinutes()/60;return h>=6&&h<=22?h:11.3;};
const driverOf = k => drivers.find(d=>d.truck===k.id) || {name:"Non assigné"};
const truckOf = id => trucks.find(k=>k.id===id);
const km = (a,b) => {const r=Math.PI/180,[x1,y1]=CITIES[a],[x2,y2]=CITIES[b];
  const d=Math.sin((x2-x1)*r/2)**2+Math.cos(x1*r)*Math.cos(x2*r)*Math.sin((y2-y1)*r/2)**2;return 12742*Math.asin(Math.sqrt(d));};
const due = n => n<0 ? '<span class="tag bad">dépassé</span>' : n<30 ? `<span class="tag retard">dans ${n} j</span>` : "";
function toast(m){const t=$("toast");t.textContent=m;t.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("show"),2600);}

// ============ NAVIGATION ============
function go(p){
  document.querySelectorAll(".page").forEach(e=>e.classList.toggle("on",e.id==="p-"+p));
  document.querySelectorAll("nav a").forEach(a=>a.classList.toggle("on",a.dataset.page===p));
  $("app").classList.toggle("plan",p==="planning");
  if(p==="dashboard")renderDash();
  if(p==="gps"){initMap();setTimeout(()=>{map.invalidateSize();renderMap();},60);}
}
document.querySelectorAll("nav a").forEach(a=>a.onclick=()=>go(a.dataset.page));

// ============ PLANNING ============
function renderWeek(){
  $("range").textContent = dayLbl(0)+" – "+dayLbl(6);
  let h='<div class="wk"><div class="wk-h"></div>';
  for(let i=0;i<7;i++) h+=`<div class="wk-h ${i===TODAY?"today":""}">${dayLbl(i)}</div>`;
  trucks.forEach(k=>{
    h+=`<div class="wk-t"><b>${k.plate}</b><span>${driverOf(k).name}</span></div>`;
    for(let i=0;i<7;i++) h+=`<div class="wk-c ${i===TODAY?"today":""}">`+trips.filter(t=>t.truck===k.id&&t.day===i).sort((a,b)=>a.s-b.s)
      .map(t=>`<button class="chip ${t.status} ${selTrip===t.id?"sel":""}" data-id="${t.id}"><b>${t.from} → ${t.to}</b><small>${fmt(t.s)} – ${fmt(t.e)}</small></button>`).join("")+"</div>";
  });
  $("week").innerHTML=h+"</div>";
  document.querySelectorAll(".chip").forEach(b=>b.onclick=()=>{selTrip=+b.dataset.id;showSide(true);renderAll();});
}
function renderAside(){
  const days=[...Array(7).keys()].filter(i=>i>=TODAY);
  $("orders").innerHTML = orders.length ? orders.map(o=>`<div class="order"><b>${esc(o.from)} → ${esc(o.to)}</b><br><span>${esc(o.client)} · ${esc(o.load)}</span>
    <div class="act"><select id="sel-${o.id}">${trucks.map(k=>`<option value="${k.id}">${k.plate}</option>`).join("")}</select>
    <select id="day-${o.id}">${days.map(i=>`<option value="${i}">${dayLbl(i)}</option>`).join("")}</select></div>
    <div class="act"><button class="btn" data-as="${o.id}">Affecter</button></div></div>`).join("") : '<p class="empty">Tout est affecté.</p>';
  document.querySelectorAll("[data-as]").forEach(b=>b.onclick=()=>assign(+b.dataset.as));
  const x=trips.find(t=>t.id===selTrip);
  if(!x){$("detail").innerHTML='<p class="empty">Clique sur un trajet du planning.</p>';return;}
  const k=truckOf(x.truck);
  $("detail").innerHTML=`<dl><dt>Trajet</dt><dd>${x.from} → ${x.to}</dd><dt>Client</dt><dd>${x.client}</dd><dt>Chargement</dt><dd>${x.load}</dd>
    <dt>Quand</dt><dd>${dayLbl(x.day)}, ${fmt(x.s)} – ${fmt(x.e)}</dd><dt>Camion</dt><dd>${k.plate}<br>${driverOf(k).name}</dd>
    <dt>Statut</dt><dd><span class="tag ${x.status}">${LABEL[x.status]}</span></dd></dl>
    <div class="btns"><button class="btn" data-st="route">Démarrer</button><button class="btn ghost" data-st="livre">Livré</button><button class="btn warn" data-st="retard">Retard</button></div>`;
  document.querySelectorAll("[data-st]").forEach(b=>b.onclick=async()=>{
    if(Tms.on){try{await Tms.setTripStatus(x.id,b.dataset.st);}catch(err){toast("Refusé : "+Tms.msg(err));return;}}
    x.status=b.dataset.st;toast("Statut : "+LABEL[x.status]);renderAll();});
}
async function assign(id){
  const o=orders.find(x=>x.id===id),k=+$("sel-"+id).value,day=+$("day-"+id).value;
  if(Tms.on){                                   // le serveur décide du créneau libre (et dit non si c'est plein)
    try{
      const r=await Tms.assignOrder(id,k,day);
      const t={id:r.trip_id,truck:k,day,from:o.from,to:o.to,s:r.s,e:r.e,status:"planifie",client:o.client,load:o.load};
      trips.push(t);orders=orders.filter(x=>x.id!==id);selTrip=t.id;toast("Commande affectée");renderAll();
    }catch(err){toast("Refusé : "+Tms.msg(err));}
    return;
  }
  const s=Math.max(6.5,...trips.filter(t=>t.truck===k&&t.day===day).map(t=>t.e+.5));
  if(s+o.dur>22){toast("Pas de créneau libre ce jour-là pour ce camion.");return;}
  const t={id:Date.now(),truck:k,day,from:o.from,to:o.to,s,e:s+o.dur,status:"planifie",client:o.client,load:o.load};
  trips.push(t);orders=orders.filter(x=>x.id!==id);selTrip=t.id;toast("Commande affectée");renderAll();
}
function renderKpis(){
  $("k-all").textContent=trips.length;$("k-route").textContent=trips.filter(t=>t.status==="route").length;
  $("k-late").textContent=trips.filter(t=>t.status==="retard").length;$("k-wait").textContent=orders.length;
}

// ============ COMMANDES ============
function renderOrdersPage(){
  const rows=[...orders.map(o=>({id:o.id,client:o.client,from:o.from,to:o.to,day:"—",load:o.load,truck:"Non affecté",st:"À affecter",c:"wait"})),
    ...trips.map(t=>({id:t.id,client:t.client,from:t.from,to:t.to,day:dayLbl(t.day),load:t.load,truck:truckOf(t.truck).plate,st:LABEL[t.status],c:t.status}))];
  $("o-count").textContent=rows.length+" commandes cette semaine";
  $("o-body").innerHTML=rows.map(r=>`<tr><td>CMD-${String(r.id).slice(-4)}</td><td>${esc(r.client)}</td><td>${r.from} → ${r.to}</td><td>${r.day}</td><td>${esc(r.load)}</td><td>${r.truck}</td><td><span class="tag ${r.c}">${r.st}</span></td></tr>`).join("");
}
const opts=Object.keys(CITIES).map(c=>`<option>${c}</option>`).join("");
$("f-from").innerHTML=opts;$("f-to").innerHTML=opts;$("f-to").value="Marrakech";
$("o-form").onsubmit=async e=>{e.preventDefault();
  const from=$("f-from").value,to=$("f-to").value;
  if(from===to){toast("Départ et arrivée identiques.");return;}
  const dur=Math.max(1.5,Math.round(km(from,to)*1.3/60*2)/2);
  const o={id:Date.now(),client:$("f-client").value.trim(),from,to,load:$("f-load").value.trim(),dur};
  if(Tms.on){
    try{o.id=await Tms.createOrder(o);}
    catch(err){toast("Refusé : "+Tms.msg(err));return;}
  }
  orders.push(o);
  $("f-client").value="";$("f-load").value="";toast("Commande créée ("+dur+" h estimées)");renderAll();};

// ============ FLOTTE ============
function renderFleet(){
  $("f-cards").innerHTML=trucks.map(k=>`<div class="vcard">${vehicle(k.type)}<b>${k.type}</b><span>${k.plate}</span></div>`).join("");
  $("f-body").innerHTML=trucks.map(k=>{const g=gps[k.id],l=left(k.service);
    return `<tr><td><b>${k.plate}</b></td><td>${k.type}</td><td>${driverOf(k).name}</td><td>${k.km.toLocaleString("fr-FR")} km</td>
    <td>${fmtD(k.service)} ${due(l)}</td><td>${fmtD(k.ins)} ${due(left(k.ins))}</td>
    <td><span class="tag ${g.trip?g.trip.status:"wait"}">${g.trip?LABEL[g.trip.status]:"Disponible"}</span></td></tr>`;}).join("");
}

// ============ GPS ============
const gps={},markers={};let map,layer;
function initGps(){trucks.forEach(k=>{
  const cur=trips.find(t=>t.truck===k.id&&t.day===TODAY&&(t.status==="route"||t.status==="retard")),o=gps[k.id];
  const done=trips.filter(t=>t.truck===k.id&&t.status==="livre").pop(),first=trips.find(t=>t.truck===k.id);
  gps[k.id]={trip:cur||null,speed:o?o.speed:0,city:done?done.to:first?first.from:"Agadir",time:new Date(),
    p:cur?(o&&o.trip&&o.trip.id===cur.id?o.p:Math.min(.9,Math.max(.1,(nowHour()-cur.s)/(cur.e-cur.s)))):0};
  if(!cur)gps[k.id].speed=0;
  const real=window.Tms&&Tms.pos[k.id];          // position envoyée par le camion (API)
  if(real){gps[k.id].pos=real.p;gps[k.id].speed=real.speed||0;if(real.ts)gps[k.id].time=new Date(real.ts);}});}
const ll=k=>{const g=gps[k.id];if(g&&g.pos)return g.pos;
  if(!g.trip)return CITIES[g.city];const [a,b]=CITIES[g.trip.from],[c,d]=CITIES[g.trip.to];return [a+(c-a)*g.p,b+(d-b)*g.p];};
// ----- COMMENT INSÉRER UNE CARTE (Leaflet) -----
// 1) <link> + <script> de Leaflet dans le <head>   2) <div id="map"> avec une hauteur CSS
// 3) L.map("map").setView([lat,lng],zoom) + L.tileLayer(...)   4) L.marker([lat,lng]).addTo(layer)
function initMap(){if(map)return;
  if(typeof L==="undefined"){                 // pas d'internet : Leaflet absent
    $("map").innerHTML='<p class="empty">Carte indisponible : Leaflet n\'a pas pu être chargé (connexion internet requise).</p>';
    return;}
  map=L.map("map").setView([31.3,-8.8],7);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:"© OpenStreetMap"}).addTo(map);
  layer=L.layerGroup().addTo(map);}
const COL={route:"#00679A",retard:"#C98A0B",livre:"#5B6B7A",planifie:"#7A8797"};
function renderMap(){if(!map)return;layer.clearLayers();
  trucks.forEach(k=>{const g=gps[k.id],st=g.trip?g.trip.status:"planifie";
    if(g.trip)L.polyline([CITIES[g.trip.from],CITIES[g.trip.to]],{color:COL[st],weight:3,dashArray:"6 8"}).addTo(layer);
    markers[k.id]=L.marker(ll(k),{icon:L.divIcon({className:"",html:`<div class="pin ${st}">${k.id}</div>`,iconSize:[28,28]})})
      .bindPopup(`<b>${k.plate}</b><br>${driverOf(k).name}`).addTo(layer);});}
function renderGps(){
  $("g-list").innerHTML=trucks.map(k=>{const g=gps[k.id],st=g.trip?g.trip.status:"wait";
    return `<button class="gcard" data-k="${k.id}"><div><b>${k.plate}</b><span class="tag ${st}">${g.trip?LABEL[st]:"À l’arrêt"}</span></div>
    <small>${driverOf(k).name} · ${Math.round(g.speed)} km/h</small>
    <small>${g.trip?`${g.trip.from} → ${g.trip.to} (${Math.round(g.p*100)} %)`:"À "+g.city}</small>
    <small>Dernière position : ${g.time.toLocaleTimeString("fr-FR")}</small></button>`;}).join("");
  document.querySelectorAll(".gcard").forEach(b=>b.onclick=()=>{if(map){const k=truckOf(+b.dataset.k);map.flyTo(ll(k),9);markers[k.id].openPopup();}});}
setInterval(()=>{trucks.forEach(k=>{const g=gps[k.id];
  if(g.trip&&g.trip.status!=="livre"){const slow=g.trip.status==="retard";g.p=Math.min(.95,g.p+(slow?.0015:.003));g.speed=(slow?30:62)+Math.random()*20;}
  else g.speed=0;
  g.time=new Date();if(markers[k.id])markers[k.id].setLatLng(ll(k));});
  renderGps();},2500);

// ============ CHAUFFEURS ============
const initials=d=>d.name.split(" ").map(w=>w[0]).join("").slice(0,2);
const avatar=d=>d.photo?`<img src="${d.photo}" alt="">`:esc(initials(d));
function readPhoto(f,cb){if(!f)return;if(f.size>2e6){toast("Photo trop lourde (2 Mo max).");return;}const r=new FileReader();r.onload=()=>cb(r.result);r.readAsDataURL(f);}
function renderDrivers(){
  $("d-list").innerHTML=drivers.map(d=>{const k=truckOf(d.truck);return `<button class="dcard ${d.id===selDrv?"on":""}" data-d="${d.id}"><span class="av">${avatar(d)}</span><span><b>${esc(d.name)}</b><br><small>${k?k.plate:"Aucun camion"}</small></span></button>`;}).join("");
  document.querySelectorAll(".dcard").forEach(b=>b.onclick=()=>{selDrv=+b.dataset.d;renderDrivers();});
  const d=drivers.find(x=>x.id===selDrv),k=truckOf(d.truck)||{id:0,plate:"—",type:"Aucun camion"},mine=trips.filter(t=>t.truck===k.id).sort((a,b)=>a.day-b.day||a.s-b.s);
  const hrs=mine.filter(t=>t.status!=="planifie").reduce((s,t)=>s+t.e-t.s,0);
  $("d-prof").innerHTML=`<div class="prof-h"><span class="av">${avatar(d)}</span><div><h2 style="margin:0">${esc(d.name)}</h2><span style="color:var(--muted)">Chauffeur depuis ${d.since} · ${esc(d.tel)}</span><br>
   <label class="photo-btn">Changer la photo<input type="file" accept="image/*" id="p-photo" hidden></label></div></div>
   <div class="stats"><div><b>${d.permis}</b><span>Permis</span></div><div><b>${d.note?String(d.note).replace(".",",")+" / 5":"Nouveau"}</b><span>Note clients</span></div>
   <div><b>${mine.length}</b><span>Trajets semaine</span></div><div><b>${hrs.toFixed(1).replace(".",",")} h</b><span>Heures conduites</span></div></div>
   <dl><dt>Camion</dt><dd>${k.plate} · ${k.type}</dd><dt>Permis valable</dt><dd>jusqu’au ${fmtD(d.exp)} ${due(left(d.exp))}</dd></dl>
   <h2>Trajets de la semaine</h2>${mine.length?`<table><thead><tr><th>Jour</th><th>Trajet</th><th>Horaire</th><th>Client</th><th>Statut</th></tr></thead><tbody>
   ${mine.map(t=>`<tr><td>${dayLbl(t.day)}</td><td>${t.from} → ${t.to}</td><td>${fmt(t.s)} – ${fmt(t.e)}</td><td>${esc(t.client)}</td><td><span class="tag ${t.status}">${LABEL[t.status]}</span></td></tr>`).join("")}</tbody></table>`:'<p class="empty">Aucun trajet : ce chauffeur n’a pas de camion.</p>'}`;
  $("p-photo").onchange=e=>readPhoto(e.target.files[0],u=>{d.photo=u;renderDrivers();});
}
$("n-truck").innerHTML='<option value="0">Aucun camion</option>'+trucks.map(k=>`<option value="${k.id}">${k.plate} · ${k.type}</option>`).join("");
$("d-add").onclick=()=>{$("d-new").style.display="block";$("n-name").focus();};
$("n-cancel").onclick=()=>{$("d-new").style.display="none";$("d-form").reset();};
$("d-form").onsubmit=e=>{e.preventDefault();
  const finish=async photo=>{const truck=+$("n-truck").value;
    if(truck){const o=drivers.find(x=>x.truck===truck);if(o)o.truck=0;}   // un camion = un chauffeur
    const d={id:Date.now(),name:$("n-name").value.trim(),tel:$("n-tel").value.trim(),permis:$("n-permis").value,exp:$("n-exp").value,note:0,since:new Date().getFullYear(),truck,photo};
    if(Tms.on){
      try{d.id=(await Tms.createDriver({name:d.name,tel:d.tel,permis:d.permis,exp:d.exp,truckId:truck})).id;}
      catch(err){toast("Refusé : "+Tms.msg(err));return;}
    }
    drivers.push(d);selDrv=d.id;$("d-new").style.display="none";$("d-form").reset();toast("Chauffeur ajouté");renderAll();};
  const f=$("n-photo").files[0]; f?readPhoto(f,finish):finish(null);};

// ============ FACTURATION ============
const ttc=i=>Math.round(i.amt*(1+settings.tva/100));
let bFilter="Tous";
function renderBilling(){
  const st=i=>i.paid?"ok":i.due<0?"bad":"wait", lb=i=>i.paid?"Payée":i.due<0?"En retard":"En attente";
  const sum=f=>invoices.filter(f).reduce((s,i)=>s+ttc(i),0);
  $("b-kpis").innerHTML=`<div class="kpi"><b>${money(sum(()=>true))}</b><span>facturé TTC</span></div><div class="kpi"><b>${money(sum(i=>i.paid))}</b><span>encaissé</span></div>
   <div class="kpi"><b>${money(sum(i=>!i.paid&&i.due>=0))}</b><span>en attente</span></div><div class="kpi"><b style="color:var(--red)">${money(sum(i=>!i.paid&&i.due<0))}</b><span>en retard</span></div>`;
  $("b-body").innerHTML=invoices.filter(i=>bFilter==="Tous"||i.type===bFilter).map(i=>`<tr><td><b>${i.n}</b></td><td>${i.type}</td><td>${esc(i.client)}</td><td>${fmtD(addD(i.date))}</td><td>${fmtD(addD(i.due))}</td><td>${money(ttc(i))}</td>
   <td><span class="tag ${st(i)}">${lb(i)}</span></td><td>${i.paid?"":`<button class="btn ghost" data-pay="${i.n}">Marquer payée</button>`}</td></tr>`).join("")||'<tr><td colspan="8" class="empty">Aucune facture de ce type.</td></tr>';
  document.querySelectorAll("[data-pay]").forEach(b=>b.onclick=async()=>{
    if(Tms.on){try{await Tms.payInvoice(b.dataset.pay);}catch(err){toast("Refusé : "+Tms.msg(err));return;}}
    invoices.find(i=>i.n===b.dataset.pay).paid=true;toast("Facture payée");renderBilling();renderDash();});
  const cl=[...new Set([...trips,...orders,...invoices].map(x=>x.client))].sort();
  $("b-client").innerHTML=cl.map(c=>`<option>${esc(c)}</option>`).join("");
}
$("b-type").innerHTML=TYPES.map(t=>`<option>${t}</option>`).join("");
$("b-filter").innerHTML=["Tous",...TYPES].map(t=>`<option>${t}</option>`).join("");
$("b-filter").onchange=e=>{bFilter=e.target.value;renderBilling();};
$("b-add").onclick=()=>{$("b-new").style.display="block";$("b-amt").focus();};
$("b-cancel").onclick=()=>{$("b-new").style.display="none";$("b-form").reset();$("b-tot").textContent="";};
$("b-amt").oninput=e=>{const v=+e.target.value;$("b-tot").textContent=v?`Total TTC (TVA ${settings.tva} %) : ${money(ttc({amt:v}))}`:"";};
$("b-form").onsubmit=async e=>{e.preventDefault();
  const type=$("b-type").value,client=$("b-client").value,amt=+$("b-amt").value,due=+$("b-due").value;
  let n="FAC-"+new Date().getFullYear()+"-"+(Math.max(...invoices.map(i=>+i.n.slice(-3)))+1);
  if(Tms.on){                                    // le serveur attribue le numéro de facture
    try{n=(await Tms.createInvoice({client,type,amt,dueDays:due})).n;}
    catch(err){toast("Refusé : "+Tms.msg(err));return;}
  }
  invoices.unshift({n,type,client,amt,date:0,due,paid:false});
  $("b-form").reset();$("b-new").style.display="none";$("b-tot").textContent="";toast("Facture créée");renderAll();};

// ============ GRAPHIQUES (Chart.js) ============
const charts={};
const G={main:"#0089C7",dark:"#00679A",light:"#8ED0EE",amber:"#C98A0B",slate:"#5B6B7A"};
if(typeof Chart!=="undefined"){Chart.defaults.font.family='"Instrument Sans",system-ui,sans-serif';Chart.defaults.color="#6B7785";}
function chart(id,type,labels,datasets,extra){
  if(typeof Chart==="undefined")return;          // pas d’internet : on saute les graphiques
  const c=charts[id];
  if(c){c.data.labels=labels;datasets.forEach((d,i)=>c.data.datasets[i].data=d.data);c.update();return;}
  charts[id]=new Chart($(id),{type,data:{labels,datasets},options:Object.assign({responsive:true,maintainAspectRatio:false,
    plugins:{legend:{display:type==="doughnut",position:"bottom"}},animation:{duration:900}},extra||{})});
}
function renderCharts(){
  // Mois : données DÉMO (à remplacer par ta base de données plus tard)
  const M=[...Array(6).keys()].map(i=>{const d=new Date();d.setMonth(d.getMonth()-5+i);return d.toLocaleDateString("fr-FR",{month:"short"});});
  chart("c-ca","line",M,[{label:"CA (k MAD)",data:[182,205,198,240,265,291],borderColor:G.dark,backgroundColor:"rgba(0,137,199,.25)",fill:true,tension:.35,pointRadius:4}],{scales:{y:{beginAtZero:true}}});
  chart("c-ontime","line",M,[{label:"%",data:[88,91,90,94,93,96],borderColor:G.main,backgroundColor:G.main,tension:.35,pointRadius:4}],{scales:{y:{min:80,max:100}}});
  // Données RÉELLES : calculées depuis trips, invoices, trucks
  const st=["planifie","route","retard","livre"];
  chart("c-status","doughnut",st.map(x=>LABEL[x]),[{data:st.map(x=>trips.filter(t=>t.status===x).length),backgroundColor:[G.light,G.dark,G.amber,G.slate],borderWidth:2}],{cutout:"62%"});
  const days=[...Array(7).keys()];
  chart("c-days","bar",days.map(i=>dayLbl(i).split(" ")[0]),[{label:"Trajets",data:days.map(i=>trips.filter(t=>t.day===i).length),backgroundColor:days.map(i=>i===TODAY?G.dark:G.light),borderRadius:4}],{scales:{y:{beginAtZero:true,ticks:{stepSize:1}}}});
  const byC={};invoices.forEach(i=>byC[i.client]=(byC[i.client]||0)+ttc(i));
  const top=Object.entries(byC).sort((a,b)=>b[1]-a[1]).slice(0,5);
  chart("c-clients","bar",top.map(x=>x[0]),[{label:"k MAD",data:top.map(x=>Math.round(x[1]/1000)),backgroundColor:G.main,borderRadius:4}],{indexAxis:"y"});
  chart("c-trucks","bar",trucks.map(k=>k.plate),[{label:"Heures",data:trucks.map(k=>+trips.filter(t=>t.truck===k.id).reduce((s,t)=>s+t.e-t.s,0).toFixed(1)),backgroundColor:[G.dark,G.main,G.light,G.slate],borderRadius:4}],{scales:{y:{beginAtZero:true}}});
}

// ============ TABLEAU DE BORD ============
function renderDash(){
  const today=trips.filter(t=>t.day===TODAY),ca=invoices.filter(i=>i.paid).reduce((s,i)=>s+ttc(i),0);
  $("d-date").textContent=new Date().toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  $("dk").innerHTML=[[today.length,"trajets aujourd’hui","▲ 12 % vs hier"],[trips.filter(t=>t.status==="route").length,"camions en route","sur "+trucks.length+" camions"],[trips.filter(t=>t.status==="retard").length,"en retard","à surveiller",1],[orders.length,"commandes à affecter",""],[money(ca),"encaissé","▲ 8 % vs mois dernier"]]
    .map(([b,t,d,bad])=>`<div class="kpi"><b>${b}</b><span>${t}</span>${d?`<small class="${bad?"dn":""}">${d}</small>`:""}</div>`).join("");
  renderCharts();
  const al=[];
  trucks.forEach(k=>{const l=left(k.service),a=left(k.ins);
    if(l<30)al.push([l<0?"bad":"retard",`Entretien ${l<0?"dépassé":"dans "+l+" j"} : ${k.plate}`]);
    if(a<30)al.push(["retard",`Assurance expire dans ${a} j : ${k.plate}`]);});
  drivers.forEach(d=>{const l=left(d.exp);if(l<60)al.push([l<0?"bad":"retard",`Permis de ${esc(d.name)} : ${l<0?"expiré":"expire dans "+l+" j"}`]);});
  invoices.filter(i=>!i.paid&&i.due<0).forEach(i=>al.push(["bad",`Facture ${i.n} en retard (${esc(i.client)})`]));
  trips.filter(t=>t.status==="retard").forEach(t=>al.push(["retard",`Retard : ${t.from} → ${t.to} (${truckOf(t.truck).plate})`]));
  $("d-alerts").innerHTML=al.length?al.map(([c,t])=>`<div class="alert"><span class="tag ${c}">${c==="bad"?"Urgent":"À suivre"}</span><span>${t}</span></div>`).join(""):'<p class="empty">Aucune alerte.</p>';
  $("d-today").innerHTML=today.sort((a,b)=>a.s-b.s).map(t=>`<tr><td>${fmt(t.s)}</td><td>${t.from} → ${t.to}</td><td>${esc(t.client)}</td><td>${truckOf(t.truck).plate} · ${esc(driverOf(truckOf(t.truck)).name)}</td><td><span class="tag ${t.status}">${LABEL[t.status]}</span></td></tr>`).join("");
}

// ============ PARAMÈTRES ============
function applySettings(){
  $("co-name").textContent=settings.co;$("l-name").textContent=settings.co;document.title=settings.co;
  $("d-hello").textContent="Bonjour "+settings.user;
  $("s-co").value=settings.co;$("s-ag").value=settings.ag;$("s-user").value=settings.user;$("s-tva").value=settings.tva;
}
$("s-form").onsubmit=async e=>{e.preventDefault();
  Object.assign(settings,{co:$("s-co").value.trim()||settings.co,ag:$("s-ag").value.trim()||settings.ag,user:$("s-user").value.trim()||settings.user,tva:+$("s-tva").value||0});
  try{localStorage.setItem("tms-settings",JSON.stringify(settings));}catch(err){}
  if(Tms.on){
    try{await Tms.saveSettings({company:settings.co,tva:settings.tva});}
    catch(err){toast("Non enregistré côté serveur : "+Tms.msg(err));applySettings();renderAll();return;}
  }
  applySettings();renderAll();toast("Paramètres enregistrés");};

// ============ CONNEXION ============
// Avec le backend (Tms.on) : vrai jeton JWT, rôles admin / dispatcher / chauffeur.
// Sans backend : compte de démonstration local, pour ouvrir le fichier seul.
const USER={email:"youssef@atlas.ma",pass:"atlas2026"};
let logged=false;try{logged=sessionStorage.getItem("tms-login")==="1";}catch(e){}
$("login").classList.toggle("hide",logged);
async function doLogin(email,pass){
  if(Tms.on){
    try{await Tms.login(email,pass);}
    catch(err){return {ok:false,msg:Tms.msg(err)};}
    try{await Tms.boot();}catch(err){return {ok:false,msg:"Données non chargées : "+Tms.msg(err)};}
    return {ok:true,msg:"Connecté (serveur)"};
  }
  if(email.toLowerCase()===USER.email&&pass===USER.pass) return {ok:true,msg:"Connecté (démo)"};
  return {ok:false,msg:"Email ou mot de passe incorrect."};
}
$("l-form").onsubmit=async e=>{
  e.preventDefault();
  const r=await doLogin($("l-email").value.trim(),$("l-pass").value);
  if(!r.ok){$("l-err").textContent=r.msg;return;}
  try{sessionStorage.setItem("tms-login","1");}catch(err){}
  $("login").classList.add("hide");$("l-err").textContent="";$("l-pass").value="";
  go("dashboard");toast(r.msg);
};
$("s-out").onclick=()=>{
  try{sessionStorage.removeItem("tms-login");}catch(e){}
  if(Tms.on){Tms.logout();location.reload();return;}
  $("login").classList.remove("hide");
};

function renderAll(){initGps();renderWeek();renderAside();renderKpis();renderOrdersPage();renderFleet();renderDrivers();renderBilling();renderGps();renderMap();renderDash();}

// ============ PHOTOS VÉHICULES ============
// Mets tes photos dans img/ : semi.jpg, porteur.jpg, frigo.jpg, fourgon.jpg
// Sans photo, un dessin s'affiche à la place.
function drawing(kind){
  const box={semi:[8,18,104,44],porteur:[30,20,82,42],frigo:[34,16,78,46],fourgon:[50,26,62,36]}[kind];
  const [x,y,w,h]=box, c=x+w+3;
  return `<svg viewBox="0 0 160 84"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${kind==="frigo"?"#D6EEF8":"#fff"}" stroke="#00679A" stroke-width="2"/>
  <path d="M${c} 32h18l14 16v14h-32z" fill="#0089C7"/><path d="M${c+5} 37h11l9 11h-20z" fill="#fff"/>
  ${kind==="frigo"?`<text x="${x+w/2}" y="${y+31}" text-anchor="middle" font-size="24" fill="#2B7FA8">❄</text>`:""}
  ${[x+14,x+34,c+18].map(cx=>`<circle cx="${cx}" cy="65" r="9" fill="#1C2B36" stroke="#fff" stroke-width="3"/>`).join("")}</svg>`;
}
function vehicle(type){
  const kind=type.split(" ")[0].toLowerCase();
  const k=["semi","porteur","frigo","fourgon"].includes(kind)?kind:"porteur";
  return `<div class="vimg">${drawing(k)}<img src="img/${k}.jpg" alt="${type}" onerror="this.remove()"></div>`;
}

// ============ PANNEAU COMMANDES (afficher / masquer) ============
function showSide(on){
  $("app").classList.toggle("noside",!on);
  $("side-btn").textContent=on?"Masquer les commandes":"Afficher les commandes";
  try{localStorage.setItem("tms-side",on?"1":"0");}catch(e){}
}
$("side-btn").onclick=()=>showSide($("app").classList.contains("noside"));
try{showSide(localStorage.getItem("tms-side")!=="0");}catch(e){}

applySettings();renderAll();
