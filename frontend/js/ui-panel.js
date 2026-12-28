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

// ===== 2) Photos des véhicules : photos studio du catalogue des types =====
// (plus de photo prise sur internet : la carte du véhicule utilise la photo de son type,
//  et le bouton « Modifier » de la carte permet de changer la photo.)
window.vehicle = type => {
  const t = fleetTypeOf(type);
  return `<div class="vimg"><img src="${t.img}" alt="${esc(type)}" loading="lazy" onerror="this.remove()"></div>`;
};
})();
