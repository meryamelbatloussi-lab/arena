// À charger APRÈS app.js
(()=>{
document.head.insertAdjacentHTML("beforeend",`<style>
.app.plan{grid-template-columns:210px minmax(0,1fr) var(--side,330px)}
.app.plan.noside{grid-template-columns:210px minmax(0,1fr)}
.grip{display:none;position:fixed;top:0;bottom:0;right:calc(var(--side,330px) - 7px);width:14px;cursor:col-resize;z-index:50;touch-action:none}
.grip::after{content:"";position:absolute;top:calc(50% - 30px);left:4px;width:6px;height:60px;border-radius:3px;background:var(--blue)}
.app.plan .grip{display:block}
.app.plan.noside .grip{right:0}
.vimg+b{margin-bottom:2px}.vlink{font-size:11px;color:var(--muted);margin-right:10px}
@media (max-width:1100px){.app.plan,.app.plan.noside{grid-template-columns:1fr}.app.plan .grip{display:none}}
</style>`);

// ===== 1) Tirer le panneau avec la souris =====
const app=$("app"), grip=document.createElement("div");
grip.className="grip"; grip.title="Glisser pour ouvrir ou fermer (double-clic aussi)";
app.appendChild(grip);
const setW=w=>{app.style.setProperty("--side",w+"px");try{localStorage.setItem("tms-side-w",w);}catch(e){}};
try{const w=+localStorage.getItem("tms-side-w");if(w)setW(w);}catch(e){}
grip.onpointerdown=e=>{e.preventDefault();grip.setPointerCapture(e.pointerId);};
grip.onpointermove=e=>{
  if(!grip.hasPointerCapture(e.pointerId))return;
  const w=document.documentElement.clientWidth-e.clientX;
  if(w<150){showSide(false);return;}
  showSide(true);setW(Math.round(Math.min(560,Math.max(260,w))));
};
grip.ondblclick=()=>showSide(app.classList.contains("noside"));

// ===== 2) Vraies photos des véhicules =====
// Ordre : ta photo ajoutée, puis img/xxx.jpg, puis une photo de Wikimedia Commons (internet)
const SEARCH={semi:"Scania semi-trailer truck",porteur:"Isuzu box truck",frigo:"refrigerated truck",fourgon:"Ford Transit cargo van"};
const web={};
const key=type=>{const k=type.split(" ")[0].toLowerCase();return SEARCH[k]?k:"porteur";};
const saved=k=>{try{return localStorage.getItem("tms-veh-"+k);}catch(e){return null;}};

window.vehicle=type=>{const k=key(type), src=saved(k)||`img/${k}.jpg`;
  return `<div class="vimg"><img data-k="${k}" src="${src}" alt="${type}"></div>`;};

async function fromWeb(k){
  if(!web[k]) web[k]=fetch("https://commons.wikimedia.org/w/api.php?origin=*&action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=1&prop=imageinfo&iiprop=url&iiurlwidth=500&gsrsearch="+encodeURIComponent("filetype:bitmap "+SEARCH[k]))
    .then(r=>r.json()).then(j=>Object.values(j.query.pages)[0].imageinfo[0]);
  return web[k];
}
function decorate(){
  document.querySelectorAll("#f-cards .vcard").forEach(card=>{
    const img=card.querySelector("img"), k=img.dataset.k;
    img.onerror=async()=>{img.onerror=null;
      try{const i=await fromWeb(k);img.src=i.thumburl;
        card.insertAdjacentHTML("beforeend",`<a class="vlink" href="${i.descriptionurl}" target="_blank">Source de la photo</a>`);}
      catch(e){img.alt="Photo indisponible";}};
    if(img.complete&&!img.naturalWidth)img.onerror();
    card.insertAdjacentHTML("beforeend",'<label class="photo-btn">Changer la photo<input type="file" accept="image/*" hidden></label>');
    card.querySelector("input").onchange=e=>readPhoto(e.target.files[0],u=>{
      try{localStorage.setItem("tms-veh-"+k,u);renderFleet();}catch(err){toast("Photo trop lourde pour être enregistrée.");}});
  });
}
const base=window.renderFleet;
window.renderFleet=()=>{base();decorate();};
renderFleet();
})();