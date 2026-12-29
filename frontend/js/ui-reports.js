// ===================== RAPPORTS ET ALERTES =====================
(()=>{
const addPage=(id,label,html)=>{
  document.querySelector('nav a[data-page="facturation"]').insertAdjacentHTML("afterend",`<a data-page="${id}">${label}</a>`);
  document.querySelector("main").insertAdjacentHTML("beforeend",`<div class="page" id="p-${id}">${html}</div>`);
  document.querySelector(`nav a[data-page="${id}"]`).onclick=()=>{go(id);renderRep();renderAl();};};
addPage("alertes",'Alertes <span id="al-n" class="tag bad"></span>',`
<div class="head"><div><h1>Alertes</h1><p>Entretien, documents, retards, factures et problèmes signalés</p></div></div>
<div class="box"><h2>Signaler un problème</h2>
<p class="sub">Sur un camion, sur un chauffeur, ou sur les deux — choisissez « Aucun » dans l'autre liste.</p>
<form class="form" id="al-form">
<label>Camion (facultatif)<select id="al-truck"></select></label>
<label>Chauffeur (facultatif)<select id="al-driver"></select></label>
<label>Type<select id="al-type"><option>Panne</option><option>Accident</option><option>Retard</option><option>Marchandise abîmée</option><option>Autre</option></select></label>
<label>Description<input id="al-text" required placeholder="Que se passe-t-il ?"></label>
<button class="btn" type="submit">Ajouter l’alerte</button></form></div>
<div class="box" id="al-list"></div>`);
addPage("rapports","Rapports",`
<div class="head"><div><h1>Rapports</h1><p>Un rapport par commande, à télécharger ou imprimer en PDF</p></div><button class="btn" id="rp-all">Télécharger toutes les commandes</button></div>
<div class="box"><table><thead><tr><th>Réf.</th><th>Client</th><th>Trajet</th><th>Statut</th><th></th></tr></thead><tbody id="rp-body"></tbody></table></div>
<div class="box" id="rp-view" style="display:none"><div id="rp-doc"></div><div class="btns" style="margin-top:12px"><button class="btn" id="rp-dl">Télécharger</button><button class="btn ghost" id="rp-print">Imprimer / PDF</button></div></div>`);

// ---------- Alertes ----------
let pb=[];try{pb=JSON.parse(localStorage.getItem("tms-problems")||"[]");}catch(e){}
const savePb=()=>{try{localStorage.setItem("tms-problems",JSON.stringify(pb));}catch(e){}};
window.tmsProblems=()=>pb;                          // utilisé par le rapport chauffeur
const alerts=()=>{const al=[];
  // chaque alerte porte sa catégorie (pour le camembert) et son camion (pour « Top camions »)
  pb.forEach(p=>{
    // qui est concerné : le camion, le chauffeur, ou les deux
    const qui=[p.plate?`camion ${esc(p.plate)}`:null, p.driver?`chauffeur ${esc(p.driver)}`:null].filter(Boolean).join(" · ")||"sans camion";
    al.push({u:p.type==="Panne"||p.type==="Accident",cat:"Incidents",plate:p.plate,
      t:`${p.type} : ${qui}, ${esc(p.text)} (${p.date})`,id:p.id});});
  trucks.forEach(k=>{const s=left(k.service),a=left(k.ins);
    if(s<30)al.push({u:s<0,cat:"Entretien",plate:k.plate,t:`Entretien ${s<0?"dépassé":"dans "+s+" j"} : ${k.plate}`});
    if(a<30)al.push({u:a<0,cat:"Assurance",plate:k.plate,t:`Assurance ${a<0?"expirée":"expire dans "+a+" j"} : ${k.plate}`});});
  drivers.forEach(d=>{const l=left(d.exp);if(l<60)al.push({u:l<0,cat:"Permis",plate:null,t:`Permis de ${esc(d.name)} : ${l<0?"expiré":"expire dans "+l+" j"}`});});
  invoices.filter(i=>!i.paid&&i.due<0).forEach(i=>al.push({u:true,cat:"Factures",plate:null,t:`Facture ${i.n} en retard (${esc(i.client)})`}));
  orders.forEach(o=>{const l=dlLeft(o);
    if(l!==null&&l<=1)al.push({u:l<0,cat:"Commandes",plate:null,t:`Commande ${esc(o.client)} (${esc(o.from)} → ${esc(o.to)}) : ${l<0?"délai dépassé":"à livrer dans "+l+" j"}`});});
  trips.filter(t=>t.status==="retard").forEach(t=>al.push({u:false,cat:"Retards",plate:truckOf(t.truck).plate,t:`Retard : ${t.from} → ${t.to} (${truckOf(t.truck).plate})`}));
  return al.sort((a,b)=>b.u-a.u);};
window.tmsAlertsData=alerts;                       // utilisé par le tableau de bord des alertes
function renderAl(){
  const al=alerts();$("al-n").textContent=al.length||"";
  const sel=$("al-truck").value;
  $("al-truck").innerHTML='<option value="0">Aucun camion</option>'+
    trucks.map(k=>`<option value="${k.id}">${esc(k.plate)}${k.type?" · "+esc(k.type):""}</option>`).join("");
  if(sel && [...$("al-truck").options].some(o=>o.value===sel)) $("al-truck").value=sel;
  if($("al-driver")){
    const cur=$("al-driver").value;
    const lab=d=>{ if(!d.truck) return esc(d.name);
      const k=trucks.find(t=>t.id===d.truck);
      return esc(d.name)+(k?" · "+esc(k.plate):" · autre camion"); };
    $("al-driver").innerHTML='<option value="0">Aucun chauffeur</option>'+
      [...drivers].sort((a,b)=>String(a.name).localeCompare(String(b.name))).map(d=>`<option value="${d.id}">${lab(d)}</option>`).join("");
    if(cur && [...$("al-driver").options].some(o=>o.value===cur)) $("al-driver").value=cur;
  }
  $("al-list").innerHTML=al.map(a=>`<div class="alert"><span class="tag ${a.u?"bad":"retard"}">${a.u?"Urgent":"À suivre"}</span><span style="flex:1">${a.t}</span>${a.id?`<button class="btn ghost" data-ok="${a.id}">Résolu</button>`:""}</div>`).join("")||'<p class="empty">Aucune alerte.</p>';
  if (typeof window.tmsAlertsDash === "function") window.tmsAlertsDash();   // tableau de bord
  // choisir un camion propose son chauffeur (on peut ensuite mettre « Aucun chauffeur »)
  $("al-truck").onchange=()=>{const k=trucks.find(t=>t.id===(+$("al-truck").value||0));
    const own=k?drivers.find(d=>d.truck===k.id):null;
    $("al-driver").value=own?String(own.id):"0";};
  document.querySelectorAll("[data-ok]").forEach(b=>b.onclick=async()=>{
    if(Tms.on&&/^\d+$/.test(b.dataset.ok)){
      try{await Tms.resolveIncident(+b.dataset.ok);}catch(err){toast("Refusé : "+Tms.msg(err));return;}
    }
    pb=pb.filter(p=>String(p.id)!==String(b.dataset.ok));savePb();renderAl();});}
$("al-form").onsubmit=async e=>{e.preventDefault();
  const type=$("al-type").value,text=$("al-text").value.trim();
  const truckId=+$("al-truck").value||0;                 // 0 = alerte sans camion
  let driverId=$("al-driver")?+$("al-driver").value:0;   // 0 = alerte sans chauffeur
  const k=trucks.find(t=>t.id===truckId);
  if(!truckId && !driverId){toast("Choisissez un camion, un chauffeur, ou les deux.");return;}
  let id=Date.now();
  if(Tms.on){
    try{const r=await Tms.createIncident({truckId:truckId||0,type,text,driverId:driverId||null});
      id=r.id;if(!driverId&&r.driver_id)driverId=r.driver_id;}          // chauffeur du camion par défaut
    catch(err){toast("Refusé : "+Tms.msg(err));return;}
  }else if(!driverId&&k){const own=drivers.find(d=>d.truck===k.id);driverId=own?own.id:0;}
  const drv=drivers.find(d=>d.id===driverId);
  pb.push({id,plate:k?k.plate:null,driver:drv?drv.name:null,type,text,driver_id:driverId||null,
           date:new Date().toLocaleString("fr-FR")});
  savePb();$("al-text").value="";renderAl();
  toast(truckId&&driverId?"Alerte ajoutée (camion + chauffeur)":truckId?"Alerte ajoutée (camion)":"Alerte ajoutée (chauffeur)");};

// Appelée par api.js avec les incidents non résolus du serveur.
window.loadProblems=inc=>{
  pb=inc.map(i=>({id:i.id,plate:i.plate,driver:i.driver||null,driver_id:i.driver_id||null,
                  type:i.type,text:i.text,date:i.date}));
  savePb();if(typeof renderAl==="function")renderAl();};

// ---------- Rapports ----------
const all=()=>[...orders.map(o=>({...o,st:"À affecter"})),...trips.map(t=>({...t,st:LABEL[t.status]}))];
const ref=c=>"CMD-"+String(c.id).slice(-4);
const report=c=>{const k=c.truck?truckOf(c.truck):null;
  const rows=[["Client",esc(c.client)],["Trajet",`${c.from} → ${c.to}`],["Distance estimée",Math.round(km(c.from,c.to)*1.3)+" km"],["Chargement",esc(c.load)],
    ["Date",c.day===undefined?"Non planifiée":dayDate(c.day).toLocaleDateString("fr-FR")],["Horaire",c.s===undefined?"—":`${fmt(c.s)} – ${fmt(c.e)}`],
    ["Camion",k?`${k.plate} (${k.type})`:"Non affecté"],["Chauffeur",k?esc(driverOf(k).name):"—"],["Statut",c.st]];
  return `<h2>${esc(settings.co)} : rapport de commande ${ref(c)}</h2><p>Édité le ${new Date().toLocaleString("fr-FR")}</p><table>${rows.map(([a,b])=>`<tr><th align="left">${a}</th><td>${b}</td></tr>`).join("")}</table>`;};
const page=body=>`<!DOCTYPE html><html lang="fr"><meta charset="UTF-8"><title>Rapport</title><style>body{font-family:Arial,sans-serif;color:#1C2B36;margin:32px}h2{color:#00679A;margin-top:28px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #DEE3E8;padding:8px;text-align:left}th{width:35%;background:#EEF8FD}</style><body>${body}</body></html>`;
const download=(name,body)=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([page(body)],{type:"text/html"}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
let cur=null;
function renderRep(){
  $("rp-body").innerHTML=all().map(c=>`<tr><td><b>${ref(c)}</b></td><td>${esc(c.client)}</td><td>${c.from} → ${c.to}</td><td>${c.st}</td><td><button class="btn ghost" data-rp="${c.id}">Générer</button></td></tr>`).join("");
  document.querySelectorAll("[data-rp]").forEach(b=>b.onclick=()=>{cur=all().find(c=>c.id===+b.dataset.rp);
    $("rp-doc").innerHTML=report(cur);$("rp-view").style.display="block";$("rp-view").scrollIntoView({behavior:"smooth"});});}
$("rp-dl").onclick=()=>download(`rapport-${ref(cur)}.html`,report(cur));
$("rp-all").onclick=()=>download("rapport-commandes.html",all().map(report).join(""));
$("rp-print").onclick=()=>{const f=document.createElement("iframe");f.style.cssText="position:fixed;width:0;height:0;border:0";
  f.onload=()=>{f.contentWindow.focus();f.contentWindow.print();setTimeout(()=>f.remove(),60000);};f.srcdoc=page(report(cur));document.body.appendChild(f);};
const baseDash=renderDash;
renderDash=()=>{baseDash();renderAl();renderRep();};
renderAl();renderRep();
})();