// ============ DONNÉES (à remplacer plus tard par ton API Python) ============
const TODAY = (new Date().getDay()+6)%7;   // 0 = lundi ... 6 = dimanche
const CITIES = {
  // --- Souss-Massa ---
  "Agadir":[30.4278,-9.5981],"Inezgane":[30.3553,-9.5347],"Aït Melloul":[30.3342,-9.4972],"Dcheira":[30.3833,-9.5333],
  "Taroudant":[30.4703,-8.8769],"Oulad Teima":[30.3936,-9.2097],"Biougra":[30.2147,-9.3706],"Tiznit":[29.6974,-9.7316],
  "Sidi Ifni":[29.3797,-10.1745],"Tafraout":[29.7200,-8.9700],"Taliouine":[30.5300,-7.9200],"Aït Baha":[30.0667,-9.1667],
  "Inezgane Port":[30.3500,-9.5500],"Taghazout":[30.5450,-9.7100],
  // --- Marrakech-Safi ---
  "Essaouira":[31.5085,-9.7595],"Marrakech":[31.6295,-7.9811],"Chichaoua":[31.5450,-8.7620],"Imintanoute":[31.1700,-8.8500],
  "Amizmiz":[31.2169,-8.2300],"Aït Ourir":[31.5644,-7.6626],"Tahannaout":[31.3547,-7.9511],"Safi":[32.2994,-9.2372],
  "Youssoufia":[32.2465,-8.5293],"Sidi Bennour":[32.6524,-8.4272],"El Kelaa des Sraghna":[32.0525,-7.4056],
  "Ben Guerir":[32.2403,-7.9526],"Oualidia":[32.7333,-9.0333],"Tamanar":[31.0000,-9.6700],"Sidi Rahal":[31.9167,-7.5167],
  // --- Casablanca-Settat ---
  "Casablanca":[33.5731,-7.5898],"Mohammedia":[33.6861,-7.3830],"El Jadida":[33.2316,-8.5007],"Azemmour":[33.2895,-8.3426],
  "Settat":[33.0010,-7.6166],"Berrechid":[33.2655,-7.5872],"Benslimane":[33.6138,-7.1211],"Sidi Smail":[32.8333,-8.4667],
  "El Borouj":[32.4833,-7.2000],"Bouznika":[33.7894,-7.1594],"Bnou Ahmad":[33.0500,-7.4667],
  // --- Rabat-Salé-Kénitra ---
  "Rabat":[34.0209,-6.8416],"Salé":[34.0531,-6.7985],"Témara":[33.9287,-6.9067],"Skhirat":[33.8500,-7.0300],
  "Kénitra":[34.2610,-6.5802],"Sidi Kacem":[34.2264,-5.7069],"Sidi Slimane":[34.2647,-5.9269],"Khemisset":[33.8242,-6.0658],
  "Tifelt":[33.8942,-6.3289],"Ain El Aouda":[33.8000,-6.8000],"Rommani":[33.5300,-6.6000],
  // --- Fès-Meknès ---
  "Fès":[34.0331,-5.0003],"Meknès":[33.8935,-5.5473],"Ifrane":[33.5228,-5.1106],"Azrou":[33.4342,-5.2215],
  "El Hajeb":[33.6861,-5.3711],"Sefrou":[33.8305,-4.8361],"Boulemane":[33.3638,-4.7290],"Moulay Idriss":[34.0540,-5.5230],
  "Moulay Yacoub":[34.0833,-5.1833],"Ain Taoujdate":[33.9500,-5.2167],"Tissa":[34.2833,-4.6667],
  // --- Tanger-Tétouan-Al Hoceima ---
  "Tanger":[35.7595,-5.8340],"Tétouan":[35.5785,-5.3684],"M'diq":[35.6850,-5.3250],"Fnideq":[35.8500,-5.3550],
  "Martil":[35.6167,-5.2667],"Larache":[35.1932,-6.1557],"Asilah":[35.4653,-6.0342],"Ksar El Kebir":[35.0000,-5.9000],
  "Ouezzane":[34.7956,-5.5790],"Chefchaouen":[35.1688,-5.2636],"Al Hoceima":[35.2517,-3.9372],"Bab Berred":[35.0167,-4.9167],
  // --- Oriental ---
  "Nador":[35.1681,-2.9335],"Berkane":[34.9199,-2.3190],"Oujda":[34.6867,-1.9114],"Taourirt":[34.4073,-2.8971],
  "Guercif":[34.2264,-3.3536],"Jerada":[34.3100,-2.1600],"Figuig":[32.1090,-1.2286],"Bouarfa":[32.5333,-1.9500],
  "Saïdia":[35.0833,-2.2333],"Midar":[34.9500,-3.5333],
  // --- Béni Mellal-Khénifra ---
  "Beni Mellal":[32.3373,-6.3498],"Kasba Tadla":[32.5990,-6.3490],"Fquih Ben Salah":[32.5020,-6.6880],
  "Khouribga":[32.8811,-6.9063],"Oued Zem":[32.8626,-6.5735],"Bejaad":[32.7667,-6.3833],"Azilal":[31.9633,-6.5722],
  "Demnate":[31.7311,-7.0000],"Khenifra":[32.9394,-5.6686],
  // --- Drâa-Tafilalet ---
  "Errachidia":[31.9314,-4.4245],"Midelt":[32.6852,-4.7447],"Rich":[32.2569,-4.5022],"Ouarzazate":[30.9335,-6.9370],
  "Zagora":[30.3324,-5.8372],"Tinghir":[31.5147,-5.5326],"Erfoud":[31.4350,-4.2330],"Rissani":[31.2830,-4.2670],
  "Merzouga":[31.0990,-4.0110],"Boumalne Dades":[31.3760,-5.9900],"Kelaat M'Gouna":[31.2100,-6.1500],
  "Goulmima":[31.6833,-4.9667],"Boudnib":[31.9500,-3.0333],"Agdz":[30.7000,-6.4500],
  // --- Guelmim-Oued Noun / Laâyoune / Dakhla ---
  "Guelmim":[28.9870,-10.0574],"Tan-Tan":[28.4380,-11.1000],"Sidi Ifni Sud":[29.1900,-10.2600],"Assa":[28.6094,-9.4289],
  "Laâyoune":[27.1253,-13.1625],"Boujdour":[26.1250,-14.5000],"Smara":[26.7384,-11.6719],"Dakhla":[23.6848,-15.9580],
  "Tata":[29.7500,-7.9667],"Akhfenir":[28.1000,-12.0500],
  // --- hubs hors Maroc (pour les trajets internationaux) ---
  "Algésiras":[36.1408,-5.4562],"Madrid":[40.4168,-3.7038],"Barcelone":[41.3874,2.1686],"Séville":[37.3891,-5.9845],
  "Paris":[48.8566,2.3522],"Marseille":[43.2965,5.3698],"Lyon":[45.7640,4.8357],"Bruxelles":[50.8503,4.3517],
  "Nouakchott":[18.0735,-15.9582],"Dakar":[14.7167,-17.4677],"Alger":[36.7538,3.0588],"Tunis":[36.8065,10.1815]
};
const CITY_NAMES = Object.keys(CITIES).sort((a,b)=>a.localeCompare(b,"fr"));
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
const km = (a,b) => {const A=CITIES[a],B=CITIES[b];if(!A||!B)return null;      // ville hors liste : saisie manuelle
  const r=Math.PI/180,[x1,y1]=A,[x2,y2]=B;
  const d=Math.sin((x2-x1)*r/2)**2+Math.cos(x1*r)*Math.cos(x2*r)*Math.sin((y2-y1)*r/2)**2;return 12742*Math.asin(Math.sqrt(d));};
const due = n => n<0 ? '<span class="tag bad">dépassé</span>' : n<30 ? `<span class="tag retard">dans ${n} j</span>` : "";
// délai de livraison : nombre de jours restants (négatif = dépassé)
const dlLeft = o => (o && o.deadline) ? left(o.deadline) : null;
const dlTag = o => {const n=dlLeft(o);
  if(n===null) return "";
  const cls=n<0?"bad":n<=1?"retard":"ok";
  const txt=n<0?"délai dépassé":n===0?"à livrer aujourd’hui":`reste ${n} j`;
  return `<span class="tag ${cls} dlpill">⏰ ${fmtD(new Date(o.deadline+"T00:00:00"))} · ${txt}</span>`;};
const isoDay = i => {const d=dayDate(i);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const driverOfTrip = t => (t && t.driver ? drivers.find(d=>d.id===t.driver) : null) || (t ? driverOf(truckOf(t.truck)) : {name:"Non assigné"});
function toast(m){const t=$("toast");t.textContent=m;t.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("show"),2600);}

// ---- petite fenêtre modale (rapport chauffeur, etc.) ----
function openModal(html){$("modal-body").innerHTML=html;$("modal").classList.remove("hide");}
function closeModal(){$("modal").classList.add("hide");}
$("modal-x").onclick=closeModal;
$("modal").onclick=e=>{if(e.target.id==="modal")closeModal();};
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal();});

// ============ NAVIGATION ============
function go(p){
  document.querySelectorAll(".page").forEach(e=>e.classList.toggle("on",e.id==="p-"+p));
  document.querySelectorAll("nav a").forEach(a=>a.classList.toggle("on",a.dataset.page===p));
  $("app").classList.toggle("plan",p==="planning");
  if(p==="dashboard")renderDash();
  if(p==="gps"){initMap();setTimeout(()=>{if(map){map.invalidateSize();renderMap();}},60);}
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
  // les commandes les plus urgentes d'abord (délai le plus proche)
  const list=[...orders].sort((a,b)=>(a.deadline||"9999-12-31").localeCompare(b.deadline||"9999-12-31"));
  $("orders").innerHTML = list.length ? list.map(o=>`<div class="order"><div class="oh"><b>${esc(o.from)} → ${esc(o.to)}</b>${dlTag(o)}</div>
    <span>${esc(o.client)} · ${esc(o.load)} · ${o.dur} h</span>
    <div class="act"><select id="sel-${o.id}" data-tr="${o.id}" title="Camion">${trucks.map(k=>`<option value="${k.id}">${k.plate}</option>`).join("")}</select>
    <select id="drv-${o.id}" title="Chauffeur">${drivers.map(d=>`<option value="${d.id}">${esc(d.name)}${d.note?" · "+String(d.note).replace(".",","):""}</option>`).join("")||'<option value="0">Aucun chauffeur</option>'}</select>
    <button class="btn ghost mini" data-drvrep="${o.id}" title="Rapport du chauffeur (accidents, problèmes)">👤</button></div>
    <div class="act"><select id="day-${o.id}">${days.map(i=>`<option value="${i}">${dayLbl(i)}</option>`).join("")}</select>
    <button class="btn" data-as="${o.id}">Affecter</button></div></div>`).join("") : '<p class="empty">Tout est affecté.</p>';
  document.querySelectorAll("[data-as]").forEach(b=>b.onclick=()=>assign(+b.dataset.as));
  // le chauffeur suit le camion choisi (on peut ensuite en choisir un autre)
  document.querySelectorAll("[data-tr]").forEach(sel=>sel.onchange=()=>{
    const oid=+sel.dataset.tr, k=trucks.find(x=>x.id===+sel.value), own=k?drivers.find(d=>d.truck===k.id):null;
    if(own&&$("drv-"+oid)) $("drv-"+oid).value=own.id;});
  document.querySelectorAll("[data-drvrep]").forEach(b=>b.onclick=()=>{
    const sel=$("drv-"+b.dataset.drvrep);
    if(!sel||!+sel.value){toast("Aucun chauffeur à afficher.");return;}
    openDriverReport(+sel.value);});
  const x=trips.find(t=>t.id===selTrip);
  if(!x){$("detail").innerHTML='<p class="empty">Clique sur un trajet du planning.</p>';return;}
  const k=truckOf(x.truck);
  $("detail").innerHTML=`<dl><dt>Trajet</dt><dd>${x.from} → ${x.to}</dd><dt>Client</dt><dd>${x.client}</dd><dt>Chargement</dt><dd>${x.load}</dd>
    <dt>Quand</dt><dd>${dayLbl(x.day)}, ${fmt(x.s)} – ${fmt(x.e)}</dd><dt>Camion</dt><dd>${k.plate}<br>${esc(driverOfTrip(x).name)}
    <button class="link" data-reptrip="${x.id}">voir le rapport</button></dd>
    <dt>Statut</dt><dd><span class="tag ${x.status}">${LABEL[x.status]}</span></dd></dl>
    <div class="btns"><button class="btn" data-st="route">Démarrer</button><button class="btn ghost" data-st="livre">Livré</button><button class="btn warn" data-st="retard">Retard</button></div>`;
  document.querySelectorAll("[data-reptrip]").forEach(b=>b.onclick=()=>{
    const t=trips.find(v=>v.id===+b.dataset.reptrip), d=driverOfTrip(t);
    if(d&&d.id) openDriverReport(d.id); else toast("Aucun chauffeur sur ce trajet.");});
  document.querySelectorAll("[data-st]").forEach(b=>b.onclick=async()=>{
    if(Tms.on){try{await Tms.setTripStatus(x.id,b.dataset.st);}catch(err){toast("Refusé : "+Tms.msg(err));return;}}
    x.status=b.dataset.st;toast("Statut : "+LABEL[x.status]);renderAll();});
}
async function assign(id){
  const o=orders.find(x=>x.id===id),k=+$("sel-"+id).value ,day=+$("day-"+id).value;
  const drvSel=$("drv-"+id), driver=drvSel?+drvSel.value:0;
  // le délai de livraison ne doit pas être dépassé par le jour planifié
  if(o.deadline && isoDay(day)>o.deadline){
    toast(`Délai dépassé : livraison prévue avant le ${fmtD(new Date(o.deadline+"T00:00:00"))}.`);
    return;
  }
  if(Tms.on){                                   // le serveur décide du créneau libre (et dit non si c'est plein)
    try{
      const r=await Tms.assignOrder(id,k,day,driver||null);
      const t={id:r.trip_id,truck:k,driver:r.driver_id||driver||0,day,from:o.from,to:o.to,s:r.s,e:r.e,
               status:"planifie",client:o.client,load:o.load};
      trips.push(t);orders=orders.filter(x=>x.id!==id);selTrip=t.id;toast("Commande affectée");renderAll();
    }catch(err){toast("Refusé : "+Tms.msg(err));}
    return;
  }
  const s=Math.max(6.5,...trips.filter(t=>t.truck===k&&t.day===day).map(t=>t.e+.5));
  if(s+o.dur>22){toast("Pas de créneau libre ce jour-là pour ce camion.");return;}
  const t={id:Date.now(),truck:k,driver:driver||0,day,from:o.from,to:o.to,s,e:s+o.dur,status:"planifie",client:o.client,load:o.load};
  trips.push(t);orders=orders.filter(x=>x.id!==id);selTrip=t.id;toast("Commande affectée");renderAll();
}
function renderKpis(){
  $("k-all").textContent=trips.length;$("k-route").textContent=trips.filter(t=>t.status==="route").length;
  $("k-late").textContent=trips.filter(t=>t.status==="retard").length;$("k-wait").textContent=orders.length;
}

// ============ COMMANDES ============
function renderOrdersPage(){
  const rows=[...orders.map(o=>({id:o.id,client:o.client,from:o.from,to:o.to,day:"—",load:o.load,truck:"Non affecté",st:"À affecter",c:"wait",dl:o.deadline||""})),
    ...trips.map(t=>({id:t.id,client:t.client,from:t.from,to:t.to,day:dayLbl(t.day),load:t.load,truck:truckOf(t.truck).plate,st:LABEL[t.status],c:t.status,dl:""}))];
  const late=orders.filter(o=>dlLeft(o)!==null&&dlLeft(o)<0).length;
  $("o-count").textContent=rows.length+" commandes cette semaine"+(late?` · ${late} hors délai`:"");
  $("o-body").innerHTML=rows.map(r=>`<tr><td>CMD-${String(r.id).slice(-4)}</td><td>${esc(r.client)}</td><td>${esc(r.from)} → ${esc(r.to)}</td><td>${r.day}</td><td>${esc(r.load)}</td><td>${r.truck}</td>
    <td>${r.dl?dlTag({deadline:r.dl}):"—"}</td><td><span class="tag ${r.c}">${r.st}</span></td></tr>`).join("");
}
// villes : liste complète (suggestions) et saisie libre pour le reste du monde
$("city-list").innerHTML=CITY_NAMES.map(c=>`<option value="${esc(c)}"></option>`).join("");
$("f-from").value="Agadir";$("f-to").value="Marrakech";$("f-delai").value=addD(2);
function suggestDur(){
  const k=km($("f-from").value.trim(),$("f-to").value.trim());
  if(k!==null){$("f-dur").value=Math.max(1.5,Math.round(k*1.3/60*2)/2);
    $("f-hint").textContent=`Distance estimée : ${Math.round(k*1.3)} km — durée proposée automatiquement.`;}
  else{$("f-dur").value="";$("f-hint").textContent="Ville hors liste : saisissez la durée estimée à la main.";}
}
$("f-from").oninput=suggestDur;$("f-to").oninput=suggestDur;suggestDur();
$("o-form").onsubmit=async e=>{e.preventDefault();
  const from=$("f-from").value.trim(),to=$("f-to").value.trim();
  const client=$("f-client").value.trim(),load=$("f-load").value.trim(),deadline=$("f-delai").value||null;
  if(!client||!from||!to||!load){toast("Client, villes et chargement sont obligatoires.");return;}
  if(from===to){toast("Départ et arrivée identiques.");return;}
  let dur=+$("f-dur").value;
  if(!dur){const k=km(from,to);if(k!==null)dur=Math.max(1.5,Math.round(k*1.3/60*2)/2);}
  if(!dur){toast("Indiquez la durée estimée en heures.");return;}
  const o={id:Date.now(),client,from,to,load,dur,deadline};
  if(Tms.on){
    try{o.id=await Tms.createOrder(o);}
    catch(err){toast("Refusé : "+Tms.msg(err));return;}
  }
  orders.push(o);
  $("f-client").value="";$("f-load").value="";
  toast("Commande créée ("+dur+" h"+(deadline?" · à livrer avant le "+fmtD(new Date(deadline+"T00:00:00")):"")+")");
  renderAll();};

// ============ FLOTTE ============
function renderFleet(){
  $("f-cards").innerHTML=trucks.map(k=>`<div class="vcard">${vehicle(k.type)}<b>${esc(k.type)}</b><span>${esc(k.plate)}</span>
    <small>${fleetTypeOf(k.type).tonnage} t de charge utile</small></div>`).join("");
  const typesBox=$("f-types");            // les types sont désormais les cartes de la flotte
  if(typesBox){
    typesBox.innerHTML=TYPES_FLOTTE.map(t=>`<div class="vcard tcard"><div class="vimg"><img src="${t.img}" alt="${esc(t.name)}" loading="lazy"></div>
      <b>${esc(t.name)}</b><span><b>${t.tonnage} t</b>${t.volume?` · ${t.volume} m³`:""}</span><small>${esc(t.desc)}</small>
      <button class="btn ghost mini" data-ntype="${t.id}">Ajouter ce type</button></div>`).join("");
    document.querySelectorAll("[data-ntype]").forEach(b=>b.onclick=()=>{
      if(typeof window.newVehicleOfType==="function")window.newVehicleOfType(b.dataset.ntype);
      else toast("Utilisez « + Nouveau véhicule » et choisissez le type.");});
  }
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
function initMap(){
  const box=$("map-type");                    // boutons Plan / Satellite (indépendants de Leaflet)
  if(box&&!box.dataset.wired){box.dataset.wired="1";
    box.querySelectorAll("button").forEach(b=>b.onclick=()=>{
      box.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));
      addBase(b.dataset.type);});}
  if(map)return;
  if(typeof L==="undefined"){                 // pas d'internet : Leaflet absent
    $("map").innerHTML='<p class="empty">Carte indisponible : Leaflet n\'a pas pu être chargé (connexion internet requise).</p>';
    return;}
  map=L.map("map").setView([31.3,-8.8],7);
  addBase("plan");
  layer=L.layerGroup().addTo(map);}

/* Fonds de carte LIBRES, sans clé d'API et sans filigrane.
   Esri (ArcGIS Online) d'abord, puis OpenStreetMap / OSM-France, puis CARTO en dernier recours.
   Chaque fond essaie le suivant après 5 tuiles en erreur : la carte reste lisible même si un
   fournisseur tombe. */
const TILES={
  plan:[
    {u:"https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
     a:"© Esri, HERE, Garmin, OpenStreetMap"},
    {u:"https://a.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",a:"© OpenStreetMap · HOT"},
    {u:"https://tile.openstreetmap.org/{z}/{x}/{y}.png",a:"© OpenStreetMap"},
    {u:"https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",sub:"abcd",a:"© OpenStreetMap · © CARTO"}],
  sat:[
    {u:"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
     a:"© Esri, Maxar, Earthstar Geographics"},
    {u:"https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
     a:"© Esri, HERE, Garmin, OpenStreetMap"}]};
let baseKind="plan",baseLayer=null;
function addBase(kind){
  baseKind=kind||baseKind;
  setBaseLayer(0);
}
function setBaseLayer(i){
  if(!map)return;
  if(baseLayer){map.removeLayer(baseLayer);baseLayer=null;}
  const n=TILES[baseKind], c=n[Math.min(i,n.length-1)];
  baseLayer=L.tileLayer(c.u,{maxZoom:19,attribution:c.a,subdomains:c.sub||"abc"}).addTo(map);
  let err=0;
  baseLayer.on("tileerror",()=>{                       // ce fournisseur ne répond pas
    if(++err<5)return;err=0;
    if(i<n.length-1)setBaseLayer(i+1);                 // on passe au suivant
  });
}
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
  const d=drivers.find(x=>x.id===selDrv);
  if(!d){$("d-prof").innerHTML='<p class="empty">Aucun chauffeur : ajoutez-en un avec le bouton ci-dessus.</p>';return;}
  const k=truckOf(d.truck)||{id:0,plate:"—",type:"Aucun camion"},mine=trips.filter(t=>t.driver?t.driver===d.id:t.truck===k.id).sort((a,b)=>a.day-b.day||a.s-b.s);
  const hrs=mine.filter(t=>t.status!=="planifie").reduce((s,t)=>s+t.e-t.s,0);
  const plates=k.plate!=="—"?k.plate:null;
  const inc=(typeof window.tmsProblems==="function"?window.tmsProblems():[]).filter(p=>plates&&p.plate===plates);
  const acc=inc.filter(p=>p.type==="Accident");
  $("d-prof").innerHTML=`<div class="prof-h"><span class="av">${avatar(d)}</span><div><h2 style="margin:0">${esc(d.name)}</h2><span style="color:var(--muted)">Chauffeur depuis ${d.since} · ${esc(d.tel)}</span><br>
   <label class="photo-btn">Changer la photo<input type="file" accept="image/*" id="p-photo" hidden></label></div></div>
   <div class="btns" style="margin-bottom:12px">
     <button class="btn" data-edit="${d.id}">✏️ Modifier</button>
     <button class="btn ghost" data-rep="${d.id}">👤 Rapport complet</button>
     <button class="btn warn" data-del="${d.id}">🗑 Supprimer</button></div>
   <div class="stats"><div><b>${d.permis}</b><span>Permis</span></div><div><b>${d.note?String(d.note).replace(".",",")+" / 5":"Nouveau"}</b><span>Note clients</span></div>
   <div><b>${mine.length}</b><span>Trajets</span></div><div><b>${hrs.toFixed(1).replace(".",",")} h</b><span>Heures conduites</span></div>
   <div><b style="color:${acc.length?"var(--red)":"inherit"}">${acc.length}</b><span>Accidents</span></div>
   <div><b style="color:${inc.length-acc.length?"var(--amber)":"inherit"}">${inc.length-acc.length}</b><span>Autres problèmes</span></div></div>
   <dl><dt>Camion</dt><dd>${k.plate} · ${k.type}</dd><dt>Permis valable</dt><dd>jusqu’au ${fmtD(new Date(d.exp+"T00:00:00"))} ${due(left(d.exp))}</dd></dl>
   <h2>Incidents &amp; antécédents</h2>${inc.length?`<table><thead><tr><th>Date</th><th>Type</th><th>Détail</th></tr></thead><tbody>
   ${inc.map(p=>`<tr><td>${esc(p.date)}</td><td><span class="tag ${p.type==="Accident"?"bad":"retard"}">${esc(p.type)}</span></td><td>${esc(p.text)}</td></tr>`).join("")}</tbody></table>`
   :'<p class="empty">Aucun incident signalé : aucun accident, aucun problème.</p>'}
   <h2>Trajets de la semaine</h2>${mine.length?`<table><thead><tr><th>Jour</th><th>Trajet</th><th>Horaire</th><th>Client</th><th>Statut</th></tr></thead><tbody>
   ${mine.map(t=>`<tr><td>${dayLbl(t.day)}</td><td>${t.from} → ${t.to}</td><td>${fmt(t.s)} – ${fmt(t.e)}</td><td>${esc(t.client)}</td><td><span class="tag ${t.status}">${LABEL[t.status]}</span></td></tr>`).join("")}</tbody></table>`:'<p class="empty">Aucun trajet cette semaine.</p>'}`;
  $("p-photo").onchange=e=>readPhoto(e.target.files[0],u=>{d.photo=u;renderDrivers();});
  document.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>editDriver(+b.dataset.edit));
  document.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>removeDriver(+b.dataset.del));
  document.querySelectorAll("[data-rep]").forEach(b=>b.onclick=()=>openDriverReport(+b.dataset.rep));
}

// ---------- rapport détaillé d'un chauffeur (trajets + accidents + problèmes) ----------
function reportHtml(d,r){
  const st=r.stats||{},kAnd=truckOf(d.truck);
  const inc=r.incidents||[],tr=r.trips||[];
  const badge=t=>`<span class="tag ${t==="Accident"?"bad":"retard"}">${esc(t)}</span>`;
  return `<h2 style="margin-bottom:4px">Rapport chauffeur : ${esc(d.name)}</h2>
  <p class="sub">${esc(d.tel||"")} · permis ${esc(d.permis||"—")} valable jusqu’au ${d.exp?fmtD(new Date(String(d.exp).slice(0,10)+"T00:00:00")):"—"}${kAnd?" · camion "+kAnd.plate:""}</p>
  <div class="stats"><div><b>${st.trips||0}</b><span>trajets au total</span></div><div><b>${String(st.hours||0).replace(".",",")} h</b><span>heures de conduite</span></div>
  <div><b style="color:${(st.accidents||0)?"var(--red)":"inherit"}">${st.accidents||0}</b><span>accidents</span></div>
  <div><b style="color:${(st.incidents||0)?"var(--amber)":"inherit"}">${st.incidents||0}</b><span>problèmes signalés</span></div>
  <div><b>${st.open||0}</b><span>non résolus</span></div></div>
  ${(st.accidents||0)>0?'<p style="color:var(--red);font-weight:600">⚠️ Ce chauffeur a déjà eu au moins un accident : à vérifier avant de l’affecter.</p>':'<p style="color:var(--green)">Aucun accident enregistré.</p>'}
  <h2>Historique des incidents</h2>${inc.length?`<table><thead><tr><th>Date</th><th>Type</th><th>Camion</th><th>Détail</th><th>État</th></tr></thead><tbody>
    ${inc.map(i=>`<tr><td>${esc(String(i.date).slice(0,16))}</td><td>${badge(i.type)}</td><td>${esc(i.plate||"—")}</td><td>${esc(i.text)}</td><td>${i.resolved?'<span class="tag ok">résolu</span>':'<span class="tag wait">ouvert</span>'}</td></tr>`).join("")}</tbody></table>`:'<p class="empty">Aucun incident : ni accident, ni panne signalée.</p>'}
  <h2>Derniers trajets</h2>${tr.length?`<table><thead><tr><th>Date</th><th>Trajet</th><th>Client</th><th>Statut</th></tr></thead><tbody>
    ${tr.slice(0,20).map(t=>`<tr><td>${esc(String(t.day).slice(0,10))}</td><td>${esc(t.origin||t.from)} → ${esc(t.dest||t.to)}</td><td>${esc(t.client||"")}</td><td>${esc(LABEL[t.status]||t.status)}</td></tr>`).join("")}</tbody></table>`:'<p class="empty">Aucun trajet enregistré.</p>'}`;
}
async function openDriverReport(id){
  const d=drivers.find(x=>x.id===id);
  if(!d){toast("Chauffeur introuvable.");return;}
  if(Tms.on){
    try{openModal(reportHtml(d,await Tms.driverReport(id)));return;}
    catch(err){toast("Rapport indisponible : "+Tms.msg(err));return;}
  }
  const k=truckOf(d.truck),mine=trips.filter(t=>t.driver?t.driver===d.id:(k&&t.truck===k.id));
  const inc=(typeof window.tmsProblems==="function"?window.tmsProblems():[]).filter(p=>k&&p.plate===k.plate);
  openModal(reportHtml(d,{stats:{trips:mine.length,hours:mine.reduce((s,t)=>s+t.e-t.s,0).toFixed(1),
    accidents:inc.filter(p=>p.type==="Accident").length,incidents:inc.length,open:inc.length},
    incidents:inc.map(p=>({date:p.date,type:p.type,plate:p.plate,text:p.text,resolved:0})),
    trips:mine.map(t=>({day:isoDay(t.day),origin:t.from,dest:t.to,client:t.client,status:t.status}))}));
}

// ---------- ajouter / modifier un chauffeur ----------
let editDrvId=0;
function fillTruckSelect(){
  $("n-truck").innerHTML='<option value="0">Aucun camion</option>'+trucks.map(k=>`<option value="${k.id}">${k.plate} · ${k.type}</option>`).join("");
}
fillTruckSelect();
function openDriverForm(d){
  editDrvId=d?d.id:0;
  $("d-title").textContent=d?"Modifier le chauffeur":"Nouveau chauffeur";
  $("d-save").textContent=d?"Enregistrer les modifications":"Enregistrer";
  if(d){
    $("n-name").value=d.name||"";$("n-tel").value=d.tel||"";$("n-permis").value=d.permis||"C";
    $("n-exp").value=String(d.exp||"").slice(0,10);$("n-truck").value=String(d.truck||0);
  }else{$("d-form").reset();$("n-exp").value=addD(365);$("n-truck").value="0";}
  $("d-new").style.display="block";
  $("n-name").focus();
}
function editDriver(id){const d=drivers.find(x=>x.id===id);if(d)openDriverForm(d);}
function removeDriver(id){
  const d=drivers.find(x=>x.id===id);if(!d)return;
  if(!confirm(`Supprimer définitivement le chauffeur ${d.name} ?\n(ses trajets et incidents sont conservés)`))return;
  const drop=()=>{const i=drivers.findIndex(x=>x.id===id);if(i>=0)drivers.splice(i,1);
    selDrv=drivers[0]?drivers[0].id:0;toast("Chauffeur supprimé");renderAll();};
  if(Tms.on){Tms.deleteDriver(id).then(drop).catch(err=>toast("Refusé : "+Tms.msg(err)));return;}
  drop();
}
$("d-add").onclick=()=>openDriverForm(null);
$("n-cancel").onclick=()=>{$("d-new").style.display="none";$("d-form").reset();editDrvId=0;};
$("d-form").onsubmit=e=>{e.preventDefault();
  const truck=+$("n-truck").value, name=$("n-name").value.trim(), tel=$("n-tel").value.trim();
  const permis=$("n-permis").value, exp=$("n-exp").value;
  if(!name||!tel||!exp){toast("Nom, téléphone et date de permis sont obligatoires.");return;}
  const finish=async photo=>{
    if(editDrvId){                               // --- modification ---
      const d=drivers.find(x=>x.id===editDrvId);
      const payload={name,tel,permis,exp,truck_id:truck||null};
      if(Tms.on){
        try{await Tms.updateDriver(editDrvId,payload);}
        catch(err){toast("Refusé : "+Tms.msg(err));return;}
      }
      if(truck){drivers.forEach(x=>{if(x.id!==editDrvId&&x.truck===truck)x.truck=0;});}   // 1 camion = 1 chauffeur
      Object.assign(d,{name,tel,permis,exp,truck:truck||0});
      if(photo)d.photo=photo;
      $("d-new").style.display="none";$("d-form").reset();editDrvId=0;toast("Chauffeur modifié");renderAll();
      return;
    }
    if(truck){const o=drivers.find(x=>x.truck===truck);if(o)o.truck=0;}   // un camion = un chauffeur
    const d={id:Date.now(),name,tel,permis,exp,note:0,since:new Date().getFullYear(),truck,photo};
    if(Tms.on){
      try{d.id=(await Tms.createDriver({name,tel,permis,exp,truckId:truck})).id;}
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
let monthStats=null;                          // CA + ponctualité réels (GET /api/stats/monthly)
const months6=()=>[...Array(6).keys()].map(i=>{const d=new Date();d.setMonth(d.getMonth()-5+i);return d.toLocaleDateString("fr-FR",{month:"short"});});
function drawMonthly(){
  const M=months6();
  // valeurs réelles si le serveur les a fournies, sinon repli sur les données locales
  const ca=monthStats?monthStats.map(x=>Math.round(x.ca/1000)):[182,205,198,240,265,291];
  const ot=monthStats?monthStats.map(x=>x.ontime):[88,91,90,94,93,96];
  const otData=ot.map(v=>v===null||v===undefined?null:v);
  chart("c-ca","line",M,[{label:"CA (k MAD)",data:ca,borderColor:G.dark,backgroundColor:"rgba(0,137,199,.25)",fill:true,tension:.35,pointRadius:4}],{scales:{y:{beginAtZero:true}}});
  chart("c-ontime","line",M,[{label:"%",data:otData,borderColor:G.main,backgroundColor:G.main,tension:.35,pointRadius:4}],{scales:{y:{min:80,max:100}}});
}
function renderCharts(){
  drawMonthly();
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
  orders.forEach(o=>{const l=dlLeft(o);
    if(l!==null&&l<=1)al.push([l<0?"bad":"retard",`Commande ${esc(o.client)} (${esc(o.from)} → ${esc(o.to)}) : ${l<0?"délai dépassé":"à livrer dans "+l+" j"}`]);});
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
// statistiques mensuelles réelles (CA, ponctualité) — une fois la session prête
if(window.Tms&&Tms.on&&Tms.statsMonthly){
  Tms.statsMonthly().then(r=>{if(Array.isArray(r)&&r.length){monthStats=r;try{drawMonthly();}catch(e){}}});
}

// catalogue des types de la flotte : photo réelle + tonnage
const TYPES_FLOTTE=[
 {id:"fourgon",ess:2,name:"Fourgon",tonnage:3.5,volume:20,vit:80,img:"img/type-fourgon.jpg",desc:"Livraisons urbaines, colis et palettes (hayon)"},
 {id:"porteur",ess:2,name:"Porteur",tonnage:12,volume:42,vit:70,img:"img/type-porteur.jpg",desc:"Caisse fermée 2 essieux, tournées régionales"},
 {id:"semi",ess:5,name:"Semi-remorque",tonnage:24,volume:90,vit:62,img:"img/type-semi.jpg",desc:"Tautliner bâché, longue distance"},
 {id:"frigo",ess:5,name:"Frigorifique",tonnage:8,volume:40,vit:62,img:"img/type-frigo.jpg",desc:"Caisse isotherme 8 t, produits frais et congelés"},
 {id:"plateau",ess:4,name:"Plateau",tonnage:20,volume:0,vit:60,img:"img/type-plateau.jpg",desc:"Chargement à plat, engins et matériaux longs"},
 {id:"citerne",ess:5,name:"Citerne",tonnage:30,volume:32,vit:56,img:"img/type-citerne.jpg",desc:"Liquides et carburants, citerne inox"},
 {id:"benne",ess:4,name:"Benne",tonnage:26,volume:18,vit:52,img:"img/type-benne.jpg",desc:"Vrac, chantier, sable et gravats"},
 {id:"porte-engin",ess:6,name:"Porte-engin",tonnage:35,volume:0,vit:48,img:"img/type-porte-engin.jpg",desc:"Semi surbaissée pour engins de chantier"}];
const TYPE_ALIAS={semi:"semi",porteur:"porteur",frigo:"frigo",fourgon:"fourgon",plateau:"plateau",citerne:"citerne",benne:"benne",porte:"porte-engin"};
function fleetTypeOf(type){
  const w=String(type||"").trim().split(" ")[0].toLowerCase();
  const id=TYPE_ALIAS[w]||TYPE_ALIAS[String(type||"").toLowerCase()]||"porteur";
  return TYPES_FLOTTE.find(t=>t.id===id)||TYPES_FLOTTE[1];
}
function vehicle(type){
  const t=fleetTypeOf(type);
  return `<div class="vimg"><img src="${t.img}" alt="${esc(type)}" loading="lazy" onerror="this.remove()"></div>`;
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
