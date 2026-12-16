'use strict';
const prefix='ps-mobile:'+self.registration.scope+':';
const CACHE=prefix+'086-1';
const files=['index.html','style.css','install.css','model.js','app.js','install.js','icons.js','mark.png','icon192.png','icon512.png','manifest.webmanifest','qr.js','jsQR.js'];
const path=name=>new URL(name,self.registration.scope).href;
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await Promise.all(files.map(async name=>{
   const url=path(name);
   const res=await fetch(url,{cache:'reload',credentials:'same-origin'});
   const type=res.headers.get('content-type')||'';
   if(!res.ok||res.redirected||(name.endsWith('.js')&&!type.includes('javascript'))||(name!=='index.html'&&type.includes('text/html')))throw Error(name);
   if(name==='index.html'&&!(await res.clone().text()).includes('id="installGuide"'))throw Error('Invalid shell');
   await cache.put(url,res)
 }));
 await self.skipWaiting()
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==CACHE)await caches.delete(key);
 await self.clients.claim()
})()));
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||url.search)return;
 const key=url.href===path('./')?path('index.html'):url.href;
 const ocr=['tesseract.min.js','worker.min.js','tesseract-core-lstm.wasm.js','chi_tra.traineddata.gz','eng.traineddata.gz'].some(name=>path('ocr/'+name)===key);
 if(!ocr&&!files.some(name=>path(name)===key))return;
 event.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   // Only cache same-origin recognition assets on demand.
   if(ocr){
     const saved=await cache.match(key);
     if(saved)return saved;
     const asset=await fetch(req);
     if(asset.ok&&!asset.redirected&&!asset.headers.get('content-type')?.includes('text/html')){
       try{await cache.put(key,asset.clone())}catch{}
     }
     return asset;
   }
   try{
     const res=await fetch(req);
     if(res.status<500)return res;
     return await cache.match(key)||res
   }catch{
     return await cache.match(key)||Response.error()
   }
 })())
});
