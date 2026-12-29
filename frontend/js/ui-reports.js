// ===================== RAPPORTS ET ALERTES =====================
(()=>{
const addPage=(id,label,html)=>{
  document.querySelector('nav a[data-page="facturation"]').insertAdjacentHTML("afterend",`<a data-page="${id}">${label}</a>`);
  document.querySelector("main").insertAdjacentHTML("beforeend",`<div class="page" id="p-${id}">${html}</div>`);
  document.querySelector(`nav a[data-page="${id}"]`).onclick=()=>{go(id);renderRep();renderAl();};};
addPage("alertes",'Alertes <span id="al-n" class="tag bad"></span>',`
<div class="head"><div><h1>Alertes</h1><p>Entretien, documents, retards, factures et problèmes signalés</p></div></div>
<div class="box"><h2>Signaler un problème</h2><form class="form" id="al-form">
<label>Camion<select id="al-truck"></select></label>
<label>Chauffeur<select id="al-driver"></select></label>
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
  pb.forEach(p=>al.push({u:p.type==="Panne"||p.type==="Accident",cat:"Incidents",plate:p.plate,
    t:`${p.type} : ${esc(p.plate)}, ${esc(p.text)} (${p.date})`,id:p.id}));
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
  const sel=$("al-truck").value;$("al-truck").innerHTML=trucks.map(k=>`<option>${esc(k.plate)}</option>`).join("");if(sel)$("al-truck").value=sel;
  if($("al-driver")){
    const cur=$("al-driver").value;
    $("al-driver").innerHTML='<option value="0">Chauffeur du camion</option>'+drivers.map(d=>`<option value="${d.id}">${esc(d.name)}</option>`).join("");
    if(cur)$("al-driver").value=cur;
  }
  $("al-list").innerHTML=al.map(a=>`<div class="alert"><span class="tag ${a.u?"bad":"retard"}">${a.u?"Urgent":"À suivre"}</span><span style="flex:1">${a.t}</span>${a.id?`<button class="btn ghost" data-ok="${a.id}">Résolu</button>`:""}</div>`).join("")||'<p class="empty">Aucune alerte.</p>';
  if (typeof window.tmsAlertsDash === "function") window.tmsAlertsDash();   // tableau de bord
  document.querySelectorAll("[data-ok]").forEach(b=>b.onclick=async()=>{
    if(Tms.on&&/^\d+$/.test(b.dataset.ok)){
      try{await Tms.resolveIncident(+b.dataset.ok);}catch(err){toast("Refusé : "+Tms.msg(err));return;}
    }
    pb=pb.filter(p=>String(p.id)!==String(b.dataset.ok));savePb();renderAl();});}
$("al-form").onsubmit=async e=>{e.preventDefault();
  const plate=$("al-truck").value,type=$("al-type").value,text=$("al-text").value.trim();
  const driverId=$("al-driver")?+$("al-driver").value:0;
  const k=trucks.find(t=>t.plate===plate);
  let id=Date.now(),driver=driverId;
  if(Tms.on){
    try{const r=await Tms.createIncident({truckId:k?k.id:0,type,text,driverId:driverId||null});id=r.id;driver=r.driver_id||driverId;}
    catch(err){toast("Refusé : "+Tms.msg(err));return;}
  }else if(!driver&&k){const own=drivers.find(d=>d.truck===k.id);driver=own?own.id:0;}
  pb.push({id,plate,type,text,driver,date:new Date().toLocaleString("fr-FR")});
  savePb();$("al-text").value="";renderAl();toast("Alerte ajoutée");};

// Appelée par api.js avec les incidents non résolus du serveur.
window.loadProblems=inc=>{
  pb=inc.map(i=>({id:i.id,plate:i.plate,type:i.type,text:i.text,date:i.date}));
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