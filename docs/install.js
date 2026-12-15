'use strict';
const priceScope=new URL('./',location.href).pathname;
const guide=document.getElementById('installGuide');
const appleUA=()=>navigator.userAgent;
const isAppleMobile=()=>/iPad|iPod|iPhone/i.test(appleUA())||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const isStandalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches&&!!navigator.standalone;
const inApp=()=>isAppleMobile()&&(/Line\/|FBAN|FBAV|Instagram|MicroMessenger|GSA\/|CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(appleUA())||!/Safari\//i.test(appleUA()));
const firstKey='ps-install-dismiss-1:'+priceScope;
const primaryPlatform=()=>/Android/i.test(appleUA())?'android':'ios';
let installPrompt=null, guideMode=primaryPlatform(),firstRun=false,offlineReady=false;
const addIcon='<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7 12h10M12 7v10"/></svg>';
const shareIcon='<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="M8 9H5a1.5 1.5 0 0 0-1.5 1.5v10A1.5 1.5 0 0 0 5 22h14a1.5 1.5 0 0 0 1.5-1.5v-10A1.5 1.5 0 0 0 19 9h-3M12 15V2m-4 4 4-4 4 4"/></svg>';
const hand='<svg class="igHand" width="26" height="29" viewBox="0 0 30 32" aria-hidden="true"><path d="M10 16V4a2.6 2.6 0 0 1 5.2 0v7a2.4 2.4 0 0 1 4.7 0v1.5a2.3 2.3 0 0 1 4.5 0V15a2 2 0 0 1 4 0v5q0 4-4 10H12l-9-11a2.7 2.7 0 0 1 4-3.5l3 3z" fill="#fffdf6" stroke="#16483d" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/></svg>';
const iosGuide=[
 ['打開分享選單','在 Safari 點「分享」，或先點「⋯」再選「分享」。','share'],
 ['選「加入主畫面」','向下捲動，找到加號圖示。','plus'],
 ['點「加入」','若有「打開為網頁 App」，請開啟。','confirm']
];
const androidGuide=[
 ['開啟 Chrome 選單','用 Chrome 開啟本頁，點右上角的「⋮」。','more'],
 ['選「加入主畫面」','部分手機會顯示「安裝應用程式」。','plus'],
 ['確認安裝','點「安裝」或「新增」，再從主畫面開啟。','confirm']
];
function guideSteps(){
 const steps=guideMode==='ios'?iosGuide:androidGuide;
 return steps.map(([label,hint,kind],i)=>{
   const symbol=kind==='share'?shareIcon:kind==='more'?ic('EllipsisVertical',24):kind==='plus'?addIcon:guideMode==='ios'?'加入':'安裝';
   const visual='<span class="igSample '+kind+'" aria-hidden="true"><span class="igTarget">'+symbol+hand+'</span></span>';
   return '<li><span class="igIndex">'+(i+1)+'</span><div><strong>'+label+'</strong><p>'+hint+'</p></div>'+visual+'</li>'
 }).join('')
}
function installEntry(){
 return isStandalone()?'<p class="igDone">已從主畫面開啟</p>':button('installGuide',addIcon+'加入主畫面')
}
function installManual(){
 return '<details class="igManual"><summary>加入主畫面</summary><p>iPhone · Safari</p><ol>'+iosGuide.map(([title,hint])=>'<li><strong>'+title+'</strong>　'+hint+'</li>').join('')+'</ol><p>若清單沒有此選項，請在底部點「編輯動作」加入。從主畫面開啟 Price Slider 即可開始使用。</p>'+(isStandalone()?'':installEntry())+'</details>'
}
function drawGuide(){
 const ios=guideMode==='ios',external=ios&&inApp();
 const phoneLink=location.origin+new URL('./',location.href).pathname;
 const quick=external?'<div class="igExternal"><b>請先在 Safari 開啟</b><p>複製網址，貼到 Safari 網址列。</p><button type="button" data-guide="copy">複製網址</button><input aria-label="網頁網址" readonly hidden value="'+esc(phoneLink)+'"></div>':'';
 const qr='<aside class="igQR"><img src="'+pricePhoneQR(phoneLink)+'" width="146" height="146" alt="Price Slider 網址 QR Code"><strong>用手機掃描</strong><span>在手機上開啟此頁</span></aside>';
 guide.innerHTML='<div class="igTop"><img src="icon192.png" alt="" width="54" height="54"><div><span>Price Slider</span><h2 id="installHeading">加入主畫面</h2></div><button class="igClose" type="button" aria-label="關閉引導" data-guide="dismiss">'+ic('X',22)+'</button></div>'+
 '<div class="igGrid"><section><div class="igSwitch" role="group" aria-label="手機系統"><button data-guide="ios" aria-pressed="'+ios+'">iPhone / iPad</button><button data-guide="android" aria-pressed="'+!ios+'">Android</button></div>'+
 quick+'<ol class="igSteps">'+guideSteps()+'</ol>'+
 (ios?'<details class="igTip"><summary>找不到「加入主畫面」？</summary><p>捲到分享選單最底部，點「編輯動作」，再點「加入主畫面」旁的加號。</p></details>':'')+'</section>'+qr+'</div>'+
 '<div class="igFoot"><p>加入後，請從主畫面開啟再記帳。<br>瀏覽器和主畫面的帳本可能分開儲存。</p>'+
 ((!ios&&installPrompt)?'<button data-guide="prompt" class="igAccept">安裝 Price Slider</button>':'')+
 '<button data-guide="dismiss" class="'+(!ios&&installPrompt?'igLater':'igAccept')+'">'+(firstRun?'先使用網頁版':'返回帳本')+'</button></div>';
}
function openInstallGuide(auto){
 if(isStandalone()||guide.open)return;
 firstRun=auto;guideMode=primaryPlatform();drawGuide();
 guide.showModal();guide.scrollTop=0;
}
guide.addEventListener('close',()=>{try{localStorage.setItem(firstKey,'1')}catch{}});
guide.addEventListener('click',async e=>{
 const btn=e.target.closest('[data-guide]');if(!btn)return;
 const action=btn.dataset.guide;
 if(action==='dismiss'){guide.close();return}
 if(action==='copy'){
   const field=guide.querySelector('input');
   try{await navigator.clipboard.writeText(field.value);btn.textContent='已複製網址'}
   catch{field.hidden=false;field.focus();field.select();btn.textContent='請長按複製下方網址'}
   return
 }
 if(action==='prompt'&&installPrompt){
   const req=installPrompt;installPrompt=null;
   try{await req.prompt();if((await req.userChoice).outcome==='accepted'){guide.close();return}}catch{}
   drawGuide();return
 }
 if(action==='ios'||action==='android'){
   guideMode=action;drawGuide();guide.querySelector('[data-guide="'+action+'"]').focus({preventScroll:true})
 }
});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;if(guide.open&&guideMode==='android')drawGuide()});
window.addEventListener('appinstalled',()=>{installPrompt=null;if(guide.open)guide.close()});
function startPWA(){
 if('serviceWorker' in navigator && window.top===window){
   navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready).then(()=>{
     offlineReady=true;
     const el=document.getElementById('cacheState');if(el)el.textContent='可離線記帳'
   }).catch(()=>{})
 }
 let seen=false;try{seen=localStorage.getItem(firstKey)==='1'}catch{}
 if(!seen&&!isStandalone()&&window.top===window&&!modal.open)openInstallGuide(true)
}
async function getRate(code,day,refresh){
 if(!Object.hasOwn(currencyNames,code)||code==='TWD'||!validDay(day)||day>today())throw Error('Invalid input');
 const from=plus(day,-10),key='ps-rate-'+priceScope+code+day;
 let prev;
 try{const row=JSON.parse(localStorage.getItem(key));
   if(row?.code===code&&validDay(row.date)&&row.date>=from&&row.date<=day&&validRate(row.rate))prev={...row,cached:true}
 }catch{}
 if(prev&&!refresh&&(prev.date===day||day<today()))return prev;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 try{
   const url=new URL('https://api.frankfurter.dev/v2/rates');
   url.search=new URLSearchParams({base:code,quotes:'TWD',from,to:day});
   const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
   if(!response.ok)throw Error('Unavailable');
   const rows=await response.json();
   const row=rows.filter(r=>r.base===code&&r.quote==='TWD'&&validDay(r.date)&&r.date>=from&&r.date<=day&&+r.rate>0&&+r.rate<=10000).sort((a,b)=>b.date.localeCompare(a.date))[0];
   if(!row)throw Error('Missing rate');
   const rate=Number(row.rate).toFixed(10).replace(/\.?0+$/,'');
   if(!validRate(rate))throw Error('Invalid rate');
   const value={code,date:row.date,rate};
   try{localStorage.setItem(key,JSON.stringify(value))}catch{}
   return value
 }catch(e){if(prev)return prev;throw e}finally{clearTimeout(timer)}
}
