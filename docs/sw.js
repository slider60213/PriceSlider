'use strict';
const prefix='ps-mobile:'+self.registration.scope+':';
const RELEASE='2.0.4';
const CACHE=prefix+'release-'+RELEASE;
self.addEventListener('message',event=>{
 if(event.data?.action==='version')event.ports[0]?.postMessage(RELEASE);
 if(event.data?.action==='activate'&&event.data.version===RELEASE)event.waitUntil((async()=>{
   // Enforce this in the waiting worker: 1.0.8 and 1.0.9 pages already
   // send activation requests and cannot be patched from the new page.
   const sender=event.source,port=event.ports[0]
   try{
     if(!sender?.id||sender.type!=='window'||!sender.url.startsWith(self.registration.scope))throw Error('client')
     const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true})
     if(windows.some(client=>client.id!==sender.id&&client.url.startsWith(self.registration.scope))){
       port?.postMessage('otherTabs');return
     }
     await self.skipWaiting()
     port?.postMessage('activating')
   }catch{port?.postMessage('failed')}
 })())
});
const swipeHashes={
  "PriceSlider-Coin-Spin.wav": "2f4563b78026fb9055c09651f64d88799e3eca4060ad33606257c95b7829c34b",
  "Truchas_Slider_A_Swipe_Left.wav": "905a81a0f7e308c29aaada6a8e63374c02c3d446cf6eec575d671ffee24ef80a",
  "Truchas_Slider_A_Swipe_Right.wav": "3c8f1a0eccee7258c35c51be44ff4b5536e43a75789bd2c208ee4608662cfafe"
};
const files=[...Object.keys(swipeHashes),'index.html','style.css','updates.css','scanner.css','install.css','model.js','app.js','feedback.js','updates.js','scanner.js','install.js','icons.js','mark.png','icon192.png','icon512.png','manifest.webmanifest','qr.js','jsQR.js','receipt-engine.js','zxing-reader.js','zxing_reader.wasm'];
const path=name=>new URL(name,self.registration.scope).href;
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await Promise.all(files.map(async name=>{
   const url=path(name);
   const res=await fetch(url,{cache:'reload',credentials:'same-origin'});
   const type=res.headers.get('content-type')||'';
   if(!res.ok||res.redirected||(name.endsWith('.js')&&!type.includes('javascript'))||(name!=='index.html'&&type.includes('text/html')))throw Error(name);
   if(name==='index.html'&&!(await res.clone().text()).includes('id="installGuide"'))throw Error('Invalid shell');
   if(name==='app.js'&&!(await res.clone().text()).includes("const pwaRelease='"+RELEASE+"'"))throw Error('Release incomplete');
   if(name==='updates.js'&&!(await res.clone().text()).includes("const updateVersion='"+RELEASE+"'"))throw Error('Update module incomplete');
   if(name==='scanner.js'&&!(await res.clone().text()).includes("const scannerVersion='"+RELEASE+"'"))throw Error('Scanner module incomplete');
   if(name==='zxing_reader.wasm'&&(await res.clone().arrayBuffer()).byteLength!==958792)throw Error('Reader incomplete');
   if(swipeHashes[name]){
     const digest=await crypto.subtle.digest('SHA-256',await res.clone().arrayBuffer());
     const hex=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
     if(hex!==swipeHashes[name])throw Error('Swipe audio mismatch');
   }
   await cache.put(url,res)
 }));
 // Retain already downloaded dictionaries only when their bytes match this build.
 const modelHashes={
  "tesseract.min.js": "9cec85064f44a9c860cc1a706723564c2c42f29036af7834e4f8a3aaff24ed4d",
  "worker.min.js": "d016bf3385fbf17661285540175ffaefbac124f980d76b0bfd85b267125e6012",
  "tesseract-core-lstm.wasm.js": "2b7d29aefe91c8fb8c6ab3e68e4d1a95cfdf21a7ac0a13ac8b1c5d48f4cb73b6",
  "chi_tra.traineddata.gz": "11fe2610dab05d8a880d02f193ce70203f4c4bbe061b987d5529a2c038a22743",
  "eng.traineddata.gz": "45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91"
};
 const current=cache
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==CACHE){
   const prior=await caches.open(key)
   for(const [name,expected] of Object.entries(modelHashes)){
     try{
       const url=path('ocr/'+name),response=await prior.match(url)
       if(!response||await current.match(url))continue
       const body=await response.arrayBuffer(),digest=await crypto.subtle.digest('SHA-256',body)
       if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')===expected)await current.put(url,new Response(body,{headers:{'Content-Type':response.headers.get('Content-Type')||'application/octet-stream'}}))
     }catch{/* Missing OCR data is optional. The QR reader stays offline-capable. */}
   }

 }
 // 0.8.6 has no update control. Subsequent versions wait for consent or all windows to close.
 // Never bypass the activation guard when old caches are missing.
 if(!self.registration.active)await self.skipWaiting()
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
   // Only serve the app shell from the activated release. Ledger and photos are in IndexedDB.
   return await cache.match(key)||fetch(req)
 })())
});
