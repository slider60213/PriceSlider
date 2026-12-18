'use strict';
const updateVersion='1.0.3';
// Reuse the original PWA update control icon.
const updateIcon='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" fill="none"><path d="M21 4v6h-6M3 20v-6h6M4 9a8.5 8.5 0 0 1 14-3l3 4M20 15a8.5 8.5 0 0 1-14 3l-3-4"/></svg>';
const updateText={
 check:['檢查更新','Check for updates','检查更新','更新を確認','업데이트 확인'],
 now:['立即更新','Update now','立即更新','今すぐ更新','지금 업데이트'],
 checking:['正在檢查…','Checking…','正在检查…','確認中…','확인 중…'],
 applying:['正在更新，請稍候…','Updating. Please wait…','正在更新，请稍候…','更新しています…','업데이트 중…'],
 current:['目前已是最新可用版本','You have the latest available version','目前已是最新可用版本','現在の利用可能な最新版です','현재 사용 가능한 최신 버전입니다'],
 ready:['有新版本','Update available','有新版本','新しいバージョンがあります','새 버전이 있습니다'],
 offline:['目前離線，連線後再試。','You are offline. Reconnect and retry.','目前离线，联网后再试。','オフラインです。接続後に再試行してください。','오프라인입니다. 연결 후 다시 시도하세요.'],
 failed:['暫時無法確認版本，請稍後再試。','Unable to check right now. Try again later.','暂时无法确认版本，请稍后再试。','確認できません。後でもう一度お試しください。','지금 확인할 수 없습니다. 나중에 다시 시도하세요.'],
 limited:['GitHub 暫時限制查詢次數，請稍後再試。','GitHub is limiting requests. Try again later.','GitHub 暂时限制查询次数，请稍后再试。','GitHub の回数制限です。後で再試行してください。','GitHub 요청 한도에 도달했습니다. 나중에 다시 시도하세요.'],
 none:['尚未找到附有相容 ARM64 APK 的正式版本。','No stable release with a compatible ARM64 APK was found.','尚未找到附有兼容 ARM64 APK 的正式版本。','対応する ARM64 APK を含む正式版が見つかりません。','호환 ARM64 APK가 포함된 정식 버전을 찾지 못했습니다.'],
 draft:['請先儲存或取消目前編輯，再回來更新。草稿已保留。','Save or cancel your edits before updating. Your draft is kept.','请先保存或取消当前编辑，再回来更新。草稿已保留。','編集中の内容を保存またはキャンセルしてから更新してください。下書きは保持しています。','편집 내용을 저장하거나 취소한 뒤 업데이트하세요. 초안은 유지됩니다.'],
 release:['開啟正式下載頁','Open official download page','打开正式下载页','公式ダウンロードページを開く','공식 다운로드 페이지 열기'],
 pwa1:['先儲存編輯，再到「⋯ → 檢查更新」。','Save your edits, then open “⋯ → Check for updates”.','先保存编辑，再到「⋯ → 检查更新」。','編集を保存し、「⋯ → 更新を確認」を開きます。','편집을 저장한 뒤 “⋯ → 업데이트 확인”을 여세요.'],
 pwa2:['新版就緒後點「立即更新」，本頁會更新並重新開啟。帳本和照片會保留。','When ready, tap “Update now”. This page updates and reopens, keeping your ledger and photos.','新版就绪后点「立即更新」，本页会更新并重新打开。账本和照片会保留。','準備できたら「今すぐ更新」を押します。帳簿と写真を保ったまま再表示します。','준비되면 “지금 업데이트”를 누르세요. 장부와 사진을 유지하며 다시 열립니다.'],
 pwa3:['iPhone 主畫面版若未更新，先儲存，再從 App 切換器關閉 Price Slider，重開原主畫面圖示，確認版本號。','If the iPhone Home Screen app stays on the old version, save, close Price Slider in the app switcher, then reopen its existing icon and check the version.','iPhone 主屏幕版若未更新，先保存，再从 App 切换器关闭 Price Slider，重开原主屏幕图标，确认版本号。','iPhone ホーム画面版が変わらない場合は保存後、App スイッチャーで閉じ、元のアイコンから開いて版番号を確認します。','iPhone 홈 화면 앱이 이전 버전이면 저장 후 앱 전환기에서 닫고 기존 아이콘으로 다시 열어 버전을 확인하세요.'],
 keep:['保留原 App、主畫面圖示與網站資料。','Keep the existing app, Home Screen icon and website data.','保留原 App、主屏幕图标和网站数据。','元のアプリ、ホーム画面アイコン、サイトデータを保持してください。','기존 앱, 홈 화면 아이콘, 웹사이트 데이터를 유지하세요.'],
 android1:['點「開啟正式下載頁」，在 GitHub Release 的 Assets 下載同版本 ARM64 APK。','Tap “Open official download page” and download the matching ARM64 APK from the GitHub Release Assets.','点「打开正式下载页」，在 GitHub Release 的 Assets 下载同版本 ARM64 APK。','「公式ダウンロードページを開く」を押し、GitHub Release の Assets から同じ版の ARM64 APK を取得します。','“공식 다운로드 페이지 열기”를 눌러 GitHub Release Assets에서 같은 버전의 ARM64 APK를 받으세요.'],
 android2:['開啟 APK，以原簽章覆蓋安裝。不要先解除安裝，帳本和照片會留在原 App。','Open the APK to update the existing app with the original signature. Do not uninstall first; keep your ledger and photos in the app.','打开 APK，以原签名覆盖安装。不要先卸载，账本和照片会留在原 App。','元の署名の APK で上書き更新します。先にアンインストールせず、帳簿と写真を保持してください。','원래 서명의 APK를 열어 기존 앱을 업데이트하세요. 먼저 제거하지 말고 장부와 사진을 유지하세요.'],
 android3:['若 Android 要求允許此來源安裝，依系統指示操作。完成後重開 App，確認版本號。','If Android asks to allow installs from this source, follow its instructions. Reopen the app and check the version after installing.','若 Android 要求允许此来源安装，依系统指示操作。完成后重开 App，确认版本号。','Android がこの提供元の許可を求めた場合はシステムの案内に従います。完了後に開き、版番号を確認します。','Android가 이 출처의 설치 허용을 요청하면 시스템 안내를 따르세요. 설치 후 앱을 열어 버전을 확인하세요.'],
 retry:['重試','Retry','重试','再試行','다시 시도'],
 unsupported:['此瀏覽器無法直接更新。儲存後關閉並重開原入口，再確認版本。','This browser cannot update directly. Save, close and reopen the same entry, then check the version.','此浏览器无法直接更新。保存后关闭并重开原入口，再确认版本。','このブラウザでは直接更新できません。保存後に閉じ、元の入口から開いて版番号を確認してください。','이 브라우저는 직접 업데이트할 수 없습니다. 저장 후 닫고 같은 진입점에서 다시 열어 버전을 확인하세요.']
};
const U=key=>calText(...updateText[key]);
const nativeUpdates=()=>!!window.PriceAndroid;
const updateState={offer:null,status:'',busy:false,last:0,applying:false,notified:'',timer:null};
function stableParts(v){return /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/.test(v)?v.split('.').map(Number):null}
function versionNewer(a,b=updateVersion){const x=stableParts(a),y=stableParts(b);if(!x||!y)return false;for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i];return false}
function updateDraftOpen(){
 return !!(editing||practice||document.querySelector('.dayBudget.dirty')||document.querySelector('dialog[open]:not(#modal)')||(modal.open&&!modal.querySelector('.updatePanel')));
}
function updateGuideRows(){return (nativeUpdates()?['pwa1','android1','android2','android3']:['pwa1','pwa2','pwa3','keep']).map(U)}
function updateGuideMarkup(){return '<ol class="updateSteps">'+updateGuideRows().map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>'}
function updateManual(q=''){
 const title=U('check'),rows=updateGuideRows(),words=[title,...rows].join(' ').toLocaleLowerCase();
 return !q||words.includes(q)?'<section id="updateManual"><h3>'+title+'</h3>'+updateGuideMarkup()+'</section>':'';
}
function updateStatus(){return updateState.status?U(updateState.status)+(updateState.status==='current'?' · '+updateVersion:''):updateState.offer?'':updateVersion}
function updatePanel(){
 const offer=updateState.offer;
 return '<button type="button" data-act="checkVersion"'+(updateState.busy?' disabled':'')+'>'+updateIcon+'<span>'+U('check')+'</span></button><small role="status">'+esc(updateStatus())+'</small>'+
 (offer?'<div class="updateAvailable"><strong>'+U('ready')+' · '+esc(offer.version)+'</strong>'+updateGuideMarkup()+'<button type="button" data-update="apply"'+(updateState.applying||updateState.busy?' disabled':'')+'>'+U(nativeUpdates()?'release':'now')+'</button></div>':'<details class="updateHelp"><summary>'+U('check')+' · '+updateVersion+'</summary>'+updateGuideMarkup()+'</details>');
}
function checkEntry(){if(updateState.status==='draft'&&!updateDraftOpen())updateState.status='';return '<div class="updatePanel">'+updatePanel()+'</div>'}
function renderUpdateStatus(){
 for(const panel of document.querySelectorAll('.updatePanel'))panel.innerHTML=updatePanel();
 markUpdate();
}
function markUpdate(){
 const menu=document.querySelector('#header [data-act=menu]');
 if(menu){
  menu.classList.toggle('hasUpdate',!!updateState.offer);
  if(updateState.offer){if(!Object.hasOwn(menu.dataset,'updateTitle'))menu.dataset.updateTitle=menu.getAttribute('title')||'';menu.title=U('ready')+' '+updateState.offer.version}
  else if(Object.hasOwn(menu.dataset,'updateTitle')){menu.title=menu.dataset.updateTitle;delete menu.dataset.updateTitle}
 }
}
function notifyUpdate(){
 markUpdate();const offer=updateState.offer;
 if(!offer||updateDraftOpen()||modal.open||document.hidden)return;
 const key='ps-update-notice:'+location.pathname+':'+(nativeUpdates()?'android':'pwa');
 let seen=updateState.notified;try{seen=localStorage.getItem(key)||seen}catch{}
 if(seen===offer.version)return;
 updateState.notified=offer.version;try{localStorage.setItem(key,offer.version)}catch{}
 notice(U('ready')+' '+offer.version+' · ⋯ → '+U('check'));
}
function workerVersion(worker,signal){return new Promise(resolve=>{
 if(!worker||signal?.aborted)return resolve(null);
 const channel=new MessageChannel();let done=false;
 const finish=value=>{if(done)return;done=true;clearTimeout(timer);channel.port1.close();signal?.removeEventListener('abort',abort);resolve(value)};
 const abort=()=>finish(null),timer=setTimeout(()=>finish(null),900);
 channel.port1.onmessage=e=>finish(stableParts(e.data)?e.data:null);
 signal?.addEventListener('abort',abort,{once:true});
 try{worker.postMessage({action:'version'},[channel.port2])}catch{finish(null)}
})}
async function readyWorker(reg,version,apply,signal){
 while(!signal.aborted){
  for(const worker of [reg.waiting,reg.active]){
   if(!worker||!['installed','activated'].includes(worker.state))continue;
   if(await workerVersion(worker,signal)!==version)continue;
   if(!apply)return worker;
   if(updateDraftOpen())throw Error('draft');
   if(worker===navigator.serviceWorker.controller&&worker.state==='activated')return worker;
   if(worker===reg.waiting)worker.postMessage({action:'activate',version});
  }
  await new Promise(resolve=>setTimeout(resolve,200));
 }
 throw Error('failed');
}
async function checkPwa(signal){
 if(!('serviceWorker' in navigator))throw Error('unsupported');
 const response=await fetch('./sw.js?version='+Date.now(),{cache:'no-store',redirect:'error',signal});
 if(!response.ok)throw Error('failed');
 const target=(await response.text()).match(/^const RELEASE='(\d+\.\d+\.\d+)';/m)?.[1];
 if(!stableParts(target))throw Error('failed');
 if(!versionNewer(target))return {status:'current'};
 const reg=await navigator.serviceWorker.getRegistration();if(!reg)throw Error('failed');
 // Never reload or activate from a background check.
 await reg.update();if(signal.aborted)throw Error('failed');
 await readyWorker(reg,target,false,signal);
 return {status:'ready',version:target};
}
async function checkAndroid(signal){
 const bridge=window.PriceAndroid;
 if(!bridge?.checkUpdates||!bridge?.takeUpdateResult)throw Error('unsupported');
 bridge.checkUpdates();
 while(!signal.aborted){
  const raw=bridge.takeUpdateResult();
  if(raw){const result=JSON.parse(raw);if(result.status==='ready'&&!versionNewer(result.version))return {status:'current'};return result}
  await new Promise(resolve=>setTimeout(resolve,200));
 }
 throw Error('failed');
}
async function checkVersion(_button,automatic=false){
 if(updateState.busy||updateState.applying)return;
 if(automatic&&(document.hidden||Date.now()-updateState.last<300000))return;
 updateState.last=Date.now();updateState.busy=true;updateState.status='checking';renderUpdateStatus();
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),25000);
 try{
  if(!navigator.onLine)throw Error('offline');
  const result=await Promise.race([(nativeUpdates()?checkAndroid:checkPwa)(controller.signal),new Promise((_,reject)=>controller.signal.addEventListener('abort',()=>reject(Error('failed')),{once:true}))]);
  if(result.status==='ready'&&stableParts(result.version)){
   updateState.offer={version:result.version};updateState.status='';
  }else if(result.status==='current'||result.status==='none'){
   updateState.offer=null;updateState.status=result.status;
  }else throw Error(['limited','offline','unsupported'].includes(result.status)?result.status:'failed');
 }catch(error){updateState.status=!navigator.onLine?'offline':Object.hasOwn(updateText,error.message)?error.message:'failed'}
 finally{clearTimeout(timeout);updateState.busy=false;renderUpdateStatus();notifyUpdate()}
}
async function applyUpdate(){
 if(!updateState.offer||updateState.applying||updateState.busy)return;
 if(updateDraftOpen()){updateState.status='draft';renderUpdateStatus();return}
 if(nativeUpdates()){
  window.PriceAndroid.openUpdateRelease();return;
 }
 updateState.applying=true;updateState.status='applying';renderUpdateStatus();
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
 try{
  const reg=await navigator.serviceWorker.getRegistration();if(!reg)throw Error('unsupported');
  await readyWorker(reg,updateState.offer.version,true,controller.signal);
  await load('user'); // Wait for queued ledger writes before a controlled reload.
  if(controller.signal.aborted)throw Error('failed');
  if(updateDraftOpen())throw Error('draft');
  location.reload();
 }catch(error){updateState.status=Object.hasOwn(updateText,error.message)?error.message:'failed'}
 finally{clearTimeout(timeout);updateState.applying=false;renderUpdateStatus()}
}
document.addEventListener('click',event=>{if(event.target.closest('[data-update=apply]'))applyUpdate()});
window.addEventListener('online',()=>checkVersion(null,true));
document.addEventListener('visibilitychange',()=>{if(!document.hidden){checkVersion(null,true);notifyUpdate()}});
window.addEventListener('load',()=>{
 setTimeout(()=>checkVersion(null,true),2500);
 setInterval(()=>checkVersion(null,true),1800000);
 setInterval(()=>{if(typeof data!=='undefined'&&data){markUpdate();notifyUpdate()}},1800);
 if(!nativeUpdates()&&'serviceWorker' in navigator)navigator.serviceWorker.addEventListener('controllerchange',async()=>{
  const version=await workerVersion(navigator.serviceWorker.controller);
  if(versionNewer(version)){updateState.offer={version};updateState.status='';renderUpdateStatus();notifyUpdate()}
 });
});
