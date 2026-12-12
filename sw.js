/* 站內離線資產；不代理匯率、天氣、Google Maps 等外部請求。 */
const CACHE='usa-travel-v151';
const ASSETS=["./","./index.html","./styles.css","./app.js","./itinerary.js","./manifest.webmanifest","./assets/app-icon.svg","./assets/images/coast.webp","./assets/images/canyon.webp","./assets/images/bend.webp","./assets/images/mojave.webp","./assets/images/hollywood.webp","./assets/images/palace.webp","./assets/images/cypress-ai.webp","./assets/images/canyon-x-ai.webp","./assets/images/studio-ai.webp"];
const urls=new Set(ASSETS.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener('install',event=>{event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(ASSETS.map(p=>new Request(new URL(p,self.registration.scope),{cache:'reload'})));})());});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('usa-travel-v')&&k!==CACHE)await caches.delete(k);await self.clients.claim();})());});
self.addEventListener('fetch',event=>{if(event.request.method!=='GET')return;const url=new URL(event.request.url);if(url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
 if(event.request.mode==='navigate'&&(url.pathname===new URL(self.registration.scope).pathname||url.pathname===new URL('./index.html',self.registration.scope).pathname)){event.respondWith((async()=>{const c=await caches.open(CACHE);return await c.match(new URL('./index.html',self.registration.scope))||fetch(event.request);})());return;}
 if(!urls.has(url.href))return;event.respondWith((async()=>{const c=await caches.open(CACHE);return await c.match(event.request)||fetch(event.request);})());});
