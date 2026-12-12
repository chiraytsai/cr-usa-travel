/* 美西旅遊 V1.6.1：範圍限定 cr-usa-travel，僅處理同源站內資產。 */
const VERSION='V1.6.1';
const CACHE='cr-usa-travel:offline:v161';
const ASSETS=["./","./index.html","./styles.css","./app.js","./itinerary.js","./manifest.webmanifest","./assets/app-icon.svg","./assets/images/coast.webp","./assets/images/canyon.webp","./assets/images/bend.webp","./assets/images/mojave.webp","./assets/images/hollywood.webp","./assets/images/palace.webp","./assets/images/cypress-ai.webp","./assets/images/canyon-x-ai.webp","./assets/images/studio-ai.webp"];
const SCOPE=self.registration.scope;
const urls=new Set(ASSETS.map(p=>new URL(p,SCOPE).href));
const LEGACY=new Set(['usa-travel-v14','usa-travel-v15','usa-travel-v151','usa-travel-v152']);
async function purgeOldCaches(){
 for(const k of await caches.keys()){
  if(k===CACHE)continue;
  if(!k.startsWith('cr-usa-travel:offline:')&&!LEGACY.has(k))continue;
  const cache=await caches.open(k);const keys=await cache.keys();
  if(keys.length&&keys.every(req=>req.url.startsWith(SCOPE)))await caches.delete(k);
 }
}
// addAll 是原子批次：全部下載成功才替換現有內容，失敗則保留原快取。
async function refill(){const cache=await caches.open(CACHE);await cache.addAll(ASSETS.map(p=>new Request(new URL(p,SCOPE),{cache:'reload'})));for(const req of await cache.keys())if(!urls.has(req.url))await cache.delete(req);await purgeOldCaches();}
self.addEventListener('install',event=>{event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(ASSETS.map(p=>new Request(new URL(p,SCOPE),{cache:'reload'})));})());});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{await purgeOldCaches();await self.clients.claim();})());});
self.addEventListener('message',event=>{const source=event.source;if(!source?.url||!source.url.startsWith(SCOPE))return;const type=event.data?.type;const port=event.ports?.[0];if(type==='ACTIVATE_UPDATE'){event.waitUntil(self.skipWaiting());return;}if(!port)return;if(type==='GET_VERSION'){port.postMessage({ok:true,version:VERSION});return;}if(type==='REBUILD_OFFLINE'){event.waitUntil((async()=>{try{await refill();port.postMessage({ok:true,version:VERSION});}catch{port.postMessage({ok:false,error:'重新下載失敗，原有快取保留'});}})());}});
self.addEventListener('fetch',event=>{if(event.request.method!=='GET')return;const url=new URL(event.request.url);if(url.origin!==self.location.origin||!url.href.startsWith(SCOPE))return;
 if(event.request.mode==='navigate'&&(url.pathname===new URL(SCOPE).pathname||url.pathname===new URL('./index.html',SCOPE).pathname)){event.respondWith((async()=>{const c=await caches.open(CACHE);return await c.match(new URL('./index.html',SCOPE))||fetch(event.request);})());return;}
 if(!urls.has(url.href))return;event.respondWith((async()=>{const c=await caches.open(CACHE);return await c.match(event.request)||fetch(event.request);})());});
