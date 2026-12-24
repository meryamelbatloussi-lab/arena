// ===== Photos (dessins) des chauffeurs =====
// Rejouable : appelée au démarrage, et rejouée par api.js après le chargement
// des données du serveur (les chauffeurs sont alors remplacés).
function decorateDriverPhotos(){
  const MODELS=[["#C98E67","#2B211C",1],["#B87B55","#111111",0],["#D6A078","#6B6B6B",1],["#A96F4B","#1E1712",0]];
  MODELS.forEach(([skin,hair,beard],i)=>{
    const d=drivers[i]; if(!d||d.photo)return;
    d.photo="data:image/svg+xml,"+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${i%2?"#D9F0FB":"#D9F0FB"}"/>
    <path d="M15 100c2-26 18-32 35-32s33 6 35 32z" fill="${i%2?"#00679A":"#009BDD"}"/><rect x="42" y="55" width="16" height="18" fill="${skin}"/>
    <ellipse cx="50" cy="42" rx="21" ry="24" fill="${skin}"/><path d="M28 40c-3-34 47-34 44 0-4-14-10-16-22-16s-18 2-22 16z" fill="${hair}"/>
    ${beard?`<path d="M31 48c2 28 36 28 38 0-6 12-10 8-19 8s-13 4-19-8z" fill="${hair}"/>`:""}
    <circle cx="42" cy="42" r="2.5"/><circle cx="58" cy="42" r="2.5"/><path d="M43 58q7 5 14 0" fill="none" stroke="#fff" stroke-width="2.5"/></svg>`);
  });
  renderDrivers();
  // photos réelles si internet est disponible
  [32,45,52,22].forEach((n,i)=>{
    const d=drivers[i],url=`https://randomuser.me/api/portraits/men/${n}.jpg`,t=new Image();
    t.onload=()=>{if(d&&d.photo&&d.photo.startsWith("data:image/svg")){d.photo=url;renderDrivers();}};
    t.src=url;
  });
}
window.decorateDriverPhotos=decorateDriverPhotos;
decorateDriverPhotos();
