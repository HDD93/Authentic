const V='authentic-v47';
const OCR='authentic-ocr-1';
const SHELL=['./','index.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('authentic-')&&x!==V&&x!==OCR).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url),font=/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if(e.request.method!=='GET'||(u.origin!==location.origin&&!font))return;
  /* moteur de lecture d'images : téléchargé à la première utilisation puis gardé */
  if(u.origin===location.origin&&u.pathname.includes('/ocr/')){e.respondWith(caches.open(OCR).then(c=>c.match(e.request).then(h=>h||fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r}))));return}
  const net=()=>fetch(e.request,font?undefined:{cache:'no-cache'}).then(r=>{if(r.ok||r.type==='opaque'){const copy=r.clone();caches.open(V).then(c=>c.put(e.request,copy))}return r});
  /* polices : cache d'abord ; app : réseau d'abord, cache hors connexion */
  e.respondWith(font?caches.match(e.request).then(h=>h||net()):net().catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
