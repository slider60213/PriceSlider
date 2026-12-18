'use strict';
// Receipt QR decoding stays on this device. Camera frames are neither saved nor uploaded.
const scannerVersion='1.0.3';
const scanLabels={
 seeking:['正在掃描，請保持穩定…','Scanning. Hold steady…','正在扫描，请保持稳定…','読み取り中。動かさずにお待ちください…','스캔 중입니다. 잠시 움직이지 마세요…'],
 zoom:['切換放大倍率','Change zoom','切换放大倍数','倍率を変更','확대 전환'],
 torch:['補光','Light','补光','ライト','조명'],
 closer:['移近一點，避開反光。模糊時稍微退後，或點 1× 放大。','Move closer and avoid glare. If blurry, step back or tap 1× to zoom.','移近一点，避开反光。模糊时稍微退后，或点 1× 放大。','反射を避けて近づけます。ぼけたら少し離すか、1× を押して拡大。','반사를 피하고 가까이 대세요. 흐리면 조금 뒤로 움직이거나 1×를 누르세요.'],
 live:['即時掃描 QR Code','Live QR scan','实时扫描二维码','QR ライブ読取','QR 실시간 스캔'],
 photo:['拍攝紙本發票','Photograph paper receipt','拍摄纸质发票','紙レシートを撮影','종이 영수증 촬영'],
 frame:['一次只掃一張發票。將左右 QR Code 對準畫面，也可以分次掃描。','Scan one receipt at a time. Frame both QR codes, together or one after the other.','一次只扫一张发票。对准左右二维码，也可以分次扫描。','1 枚ずつ、左右の QR コードを一緒に、または順番に写します。','영수증 한 장의 QR 코드 두 개를 함께 또는 차례로 비추세요.'],
 starting:['正在開啟相機…','Opening camera…','正在打开相机…','カメラを起動中…','카메라 여는 중…'],
 denied:['無法使用相機。可允許相機權限後重試，或從相簿選擇；草稿已保留。','Camera unavailable. Allow camera access and retry, or choose a photo. Your draft is kept.','无法使用相机。允许相机权限后重试，或从相册选择；草稿已保留。','カメラを許可して再試行するか、写真を選んでください。下書きは保持しています。','카메라 권한을 허용하고 다시 시도하거나 사진을 선택하세요. 초안은 유지됩니다.'],
 left:['已讀到左碼，請再對準右碼以讀取商品明細。','Left code read. Scan the right code for item details.','已读到左码，请再对准右码以读取商品明细。','左側を読み取りました。明細のため右側も写してください。','왼쪽 코드를 읽었어요. 상품 내역을 위해 오른쪽도 비추세요.'],
 right:['已讀到右碼，請再對準左碼。','Right code read. Scan the left code next.','已读到右码，请再对准左码。','右側を読み取りました。左側も写してください。','오른쪽 코드를 읽었어요. 왼쪽도 비추세요.'],
 ready:['已讀取完整明細。帶入後請核對再儲存。','Item details read. Review after applying, before saving.','已读取完整明细。带入后请核对再保存。','明細を読み取りました。入力後、確認して保存してください。','내역을 읽었어요. 적용 후 확인하고 저장하세요.'],
 incomplete:['QR Code 未含完整明細。可僅帶入總額，再核對或手動補填。','The QR codes do not contain complete item details. Apply the total, then review or enter items manually.','二维码未含完整明细。可仅带入总额，再核对或手动补填。','QR コードに全明細がありません。合計のみ入力し、確認・追記できます。','QR 코드에 전체 내역이 없어요. 합계만 적용한 뒤 확인하거나 직접 입력하세요.'],
 unsupported:['這不是支援的臺灣電子發票 QR Code；不會開啟其中的連結。','This is not a supported Taiwan invoice QR code. Its link will not be opened.','这不是支持的台湾电子发票二维码；不会打开其中的链接。','対応する台湾電子発票の QR コードではありません。リンクは開きません。','지원하는 대만 전자영수증 QR 코드가 아니에요. 링크는 열지 않습니다.'],
 apply:['帶入已辨識資料','Apply scanned details','带入已识别资料','読取内容を入力','인식한 내용 적용'],
 total:['僅帶入總額','Apply total only','仅带入总额','合計のみ入力','합계만 적용'],
 restart:['重新掃描','Scan again','重新扫描','再読取','다시 스캔'],
 practice:['點「即時掃描 QR Code」帶入練習範例，不會開啟相機。','Tap “Live QR scan” for the practice sample. The camera stays off.','点“实时扫描二维码”带入练习示例，不会打开相机。','「QR ライブ読取」で練習用の見本を使います。カメラは起動しません。','“QR 실시간 스캔”을 누르면 연습 예시를 사용합니다. 카메라는 켜지지 않아요.'],
 guide:['新增紀錄 → 掃描圖示 → 即時掃描 QR Code。讀到左右碼後點「帶入已辨識資料」，核對商品與總額，再儲存。取消、切到背景或關閉掃描會停止相機並保留草稿。','New entry → Scan → Live QR scan. Read both codes, apply the scanned details, review items and total, then save. Canceling, closing or backgrounding stops the camera and keeps your draft.','新增记录 → 扫描图标 → 实时扫描二维码。读到左右码后带入资料，核对商品与总额，再保存。取消、切到后台或关闭扫描会停止相机并保留草稿。','新規記録 → 読取 → QR ライブ読取。左右を読んで内容を入力し、商品と合計を確認して保存します。キャンセルやバックグラウンド移行でカメラが止まり、下書きは残ります。','새 기록 → 스캔 → QR 실시간 스캔. 두 코드를 읽고 내용을 적용한 뒤 상품과 합계를 확인하고 저장하세요. 취소하거나 백그라운드로 이동하면 카메라가 멈추고 초안은 유지됩니다.']
};
const S=key=>calText(...scanLabels[key]);
const isInvoiceLeft=s=>typeof s==='string'&&s.length>=77&&s.length<=9000&&/^[A-Z]{2}\d{19}[\da-fA-F]{16}/.test(s);
function receiptPayload(raw){
 if(!isInvoiceLeft(raw))return null;
 const flag=raw.slice(77).split(':')[4];
 if(!/^[0123]$/.test(flag||''))return raw;
 // Join both byte segments BEFORE decoding: a multibyte character may cross the QR boundary.
 if([...raw].some(c=>c.charCodeAt(0)>255))return raw;
 try{return new TextDecoder(flag==='0'?'big5':'utf-8',{fatal:true}).decode(Uint8Array.from(raw,c=>c.charCodeAt(0)))}catch{return raw.slice(0,77)}
}
function receiptFrameCodes(canvas){
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),found=new Set();
 // Mask the first code to find another at any position, including rotated/stacked receipts.
 const image=ctx.getImageData(0,0,canvas.width,canvas.height);
 for(let pass=0;pass<3;pass++){
  const qr=jsQR(image.data,image.width,image.height,{inversionAttempts:'attemptBoth'});
  if(!qr)break;
  const raw=qr.binaryData?.length?Array.from(qr.binaryData,c=>String.fromCharCode(c)).join(''):qr.data;
  if(raw&&raw.length<=9000)found.add(raw);
  const p=qr.location,points=[p.topLeftCorner,p.topRightCorner,p.bottomLeftCorner,p.bottomRightCorner];
  const minX=Math.max(0,Math.floor(Math.min(...points.map(q=>q.x)))-3),maxX=Math.min(image.width,Math.ceil(Math.max(...points.map(q=>q.x)))+3);
  const minY=Math.max(0,Math.floor(Math.min(...points.map(q=>q.y)))-3),maxY=Math.min(image.height,Math.ceil(Math.max(...points.map(q=>q.y)))+3);
  for(let y=minY;y<maxY;y++)for(let x=minX;x<maxX;x++){const k=(y*image.width+x)*4;image.data[k]=image.data[k+1]=image.data[k+2]=image.data[k+3]=255}
 }
 return [...found];
}
function receiptCodes(canvas){
 return assembledReceipt(receiptFrameCodes(canvas));
}
async function photoReceipt(canvas){
 const engine=invoiceEngine.session();
 try{
  const codes=await engine.read(canvas.getContext('2d',{willReadFrequently:true}),true);
  if(!codes?.length)return receiptCodes(canvas);
  const raw=assembledReceipt(codes);
  if(readInvoiceQR(raw)?.items.length)return raw;
  return assembledReceipt([...new Set(codes.concat(receiptFrameCodes(canvas)))]);
 }finally{engine.close()}
}
function assembledReceipt(codes){
 const left=codes.filter(isInvoiceLeft),rights=codes.filter(s=>s.startsWith('**'));
 if(left.length!==1||rights.length>1)return null;
 const right=rights[0];
 const combined=receiptPayload(left[0]+(right?right.slice(2):''));
 return readInvoiceQR(combined)?.items.length?combined:receiptPayload(left[0]);
}
function scanManual(q=''){
 const title=S('live'),body=S('guide')+' '+S('closer')+' '+S('incomplete');
 return !q||(title+' '+body).toLocaleLowerCase().includes(q)?'<section id="scanManual"><h3>'+esc(title)+'</h3><p>'+esc(body)+'</p></section>':'';
}
function scanDialog(){
 if(!editing||editing.busy||document.querySelector('#invoiceDialog[open]'))return;
 const form=document.querySelector('#entry'),state=editing,dlg=document.createElement('dialog');
 if(!form)return;
 dlg.id='invoiceDialog';dlg.className='liveReceiptDialog';
 const warning=!!form.lines.find(l=>l.product.value||l.price.value||l.spec.value||+l.qty.value!==1);
 const warningText=teach('辨識成功會取代目前品項，儲存前請核對|Recognized items replace these rows. Review before saving.|识别成功会替换当前商品，保存前请核对|読み取れた明細で現在の商品を置き換えます|인식된 상품으로 기존 항목을 교체합니다');
 dlg.innerHTML='<div class="bar dlgtitle"><h2>'+scanWord()+'</h2><button type="button" class="icon scanClose" aria-label="'+ui('取消','Cancel')+'">'+ic('X')+'</button></div>'+bulletList([S('frame'),...(warning?[warningText]:[])],'hint')+
 '<div class="livePreview" hidden><video autoplay muted playsinline aria-label="'+S('live')+'"></video><span class="scanFrame" aria-hidden="true"></span><div class="scanTools"><button class="scanZoom" type="button" aria-label="'+S('zoom')+'">1×</button><button class="scanLight" type="button" aria-pressed="false" hidden>'+S('torch')+'</button></div></div><p class="scanStatus hint" role="status" aria-live="polite">'+(practice?S('practice'):'')+'</p>'+
 '<div class="actions scanPrimary"><button type="button" class="gold scanLive">'+ic('Camera')+S('live')+'</button><button type="button" class="mint scanApply" hidden></button></div>'+
 '<div class="actions scanSources"><button type="button" class="muted scanPhoto">'+ic('Camera')+S('photo')+'</button><button type="button" class="mint scanAlbum">'+ic('Images')+ui('從相簿選擇','Photo library')+'</button></div>';
 const video=dlg.querySelector('video'),preview=dlg.querySelector('.livePreview'),status=dlg.querySelector('.scanStatus'),live=dlg.querySelector('.scanLive'),apply=dlg.querySelector('.scanApply');
 let armed=false,stream=null,timer=null,epoch=0,left='',right='',lastCode=0,selected=null;
 const active=()=>dlg.open&&editing===state&&form.isConnected;
 const say=key=>{const text=S(key);if(status.textContent!==text)status.textContent=text};
 function stop(){epoch++;scans?.close();scans=null;canvas.width=canvas.height=1;zoomButton.disabled=false;clearTimeout(timer);timer=null;stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;preview.hidden=true;live.disabled=false;live.innerHTML=ic('Camera')+S('restart');if(armed){armed=false;try{window.PriceAndroid?.endLiveCamera?.()}catch{}}}
 function cleanup(){stop();document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',hide);if(state.cancelScan===cleanup)delete state.cancelScan}
 function dismiss(){cleanup();dlg.close();dlg.remove()}
 function reset(){left='';right='';selected=null;lastCode=0;apply.hidden=true}
 function visibility(){if(document.hidden)hide()}
 function hide(){stop();reset();say('frame')}
 function consume(codes){
  const now=Date.now();
  if(lastCode&&now-lastCode>15000){reset();say('frame')}
  if(!codes.length)return;
  const ls=codes.filter(isInvoiceLeft),rs=codes.filter(s=>s.startsWith('**'));
  if(ls.length>1||rs.length>1){reset();say('frame');return}
  if(!ls.length&&!rs.length){reset();say('unsupported');return}
  if(ls.length&&left&&ls[0]!==left)reset();
  if(ls.length)left=ls[0];
  if(rs.length)right=rs[0].slice(2);
  lastCode=now;
  const combined=left?receiptPayload(left+right):null,info=readInvoiceQR(combined);
  selected=info?combined:null;apply.hidden=!selected;
  if(info?.items.length){say('ready');apply.textContent=S('apply');stop();return}
  if(info){
   apply.textContent=S('total');
   const counts=left.slice(77).split(':');
   if(right||rs[0]==='**'){say('incomplete');stop()}
   else if(counts.length>4&&Number(counts[2])<Number(counts[3]))say('incomplete')
   else say('left')
  }
  else if(left){reset();say('unsupported')}else say('right');
 }
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
 const zoomButton=dlg.querySelector('.scanZoom'),light=dlg.querySelector('.scanLight');
 let scans=null,frames=0,started=0,zoom=1,crop=1,torch=false;
 function cameraTrack(){return stream?.getVideoTracks?.()[0]}
 function capability(track){try{return track?.getCapabilities?.()||{}}catch{return {}}}
 async function tune(track,config){
  if(!track?.applyConstraints)return false;
  try{await track.applyConstraints({advanced:[config]});return track===cameraTrack()}catch{return false}
 }
 function setFocus(){
  const track=cameraTrack(),caps=capability(track);
  if(caps.focusMode?.includes('continuous'))tune(track,{focusMode:'continuous'});
 }
 function initCamera(){
  const cap=capability(cameraTrack());
  setFocus();zoom=crop=1;torch=false;zoomButton.textContent='1×';video.style.transform='';
  light.hidden=!cap.torch;light.setAttribute('aria-pressed','false');
 }
 zoomButton.onclick=async()=>{
  const ticket=epoch,track=cameraTrack(),caps=capability(track),want=zoom===1?2:1;
  if(!stream||zoomButton.disabled)return;
  zoomButton.disabled=true;
  if(caps.zoom&&caps.zoom.max>=want&&caps.zoom.min<=want)await tune(track,{zoom:want});
  if(ticket!==epoch)return;
  zoomButton.disabled=false;
  const actual=track?.getSettings?.().zoom||1;
  crop=Math.max(1,want/actual);zoom=want;
  zoomButton.textContent=want+'×';video.style.transform='scale('+crop+')';setFocus()
 };
 light.onclick=async()=>{
  if(await tune(cameraTrack(),{torch:!torch})){
   torch=!torch;light.setAttribute('aria-pressed',String(torch))
  }
 };
 async function tick(ticket){
  if(ticket!==epoch)return;
  if(!active()||document.hidden){hide();return}
  const began=performance.now();
  if(video.readyState>=2&&video.videoWidth&&video.videoHeight){
   const engine=scans;
   // Alternate a broad view with a full-resolution central crop. Do not decode queued frames.
   const cropCenter=frames%3===1;
   const sw=Math.floor(video.videoWidth/crop*(cropCenter ? .82 : 1));
   const sh=Math.floor(video.videoHeight/crop*(cropCenter ? .64 : 1));
   const ratio=Math.min(1,(frames%3===2?1920:1280)/Math.max(sw,sh));
   const width=Math.max(1,Math.round(sw*ratio)),height=Math.max(1,Math.round(sh*ratio));
   if(canvas.width!==width)canvas.width=width;
   if(canvas.height!==height)canvas.height=height;
   try{
    ctx.drawImage(video,(video.videoWidth-sw)/2,(video.videoHeight-sh)/2,sw,sh,0,0,width,height);
    let codes=await engine.read(ctx,frames%3===2);
    if(ticket!==epoch||!active()||document.hidden)return;
    if(codes===null||(!codes.length&&frames%7===6)){
     if(codes===null&&frames%2)codes=[];
     else codes=receiptFrameCodes(canvas);
    }
    consume(codes);frames++;
    if(ticket===epoch&&!lastCode&&!codes.length&&performance.now()-started>2800&&[S('seeking'),S('frame')].includes(status.textContent))say('closer')
   }catch{if(ticket===epoch){stop();say('denied')}return}
  }
  if(ticket===epoch&&active())timer=setTimeout(()=>tick(ticket),Math.max(24,115-(performance.now()-began)));
 }
 async function start(){
  if(practice){dismiss();demoInvoice(form);return}
  stop();reset();live.disabled=true;say('starting');
  const ticket=epoch;
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('camera unavailable');
   window.PriceAndroid?.beginLiveCamera?.();armed=true;
   const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:30}}});
   if(ticket!==epoch||!active()||document.hidden){media.getTracks().forEach(t=>t.stop());return}
   stream=media;
   for(const track of media.getTracks())track.addEventListener?.('ended',()=>{if(ticket===epoch&&active()){stop();reset();say('denied')}},{once:true});
   video.srcObject=stream;preview.hidden=false;await video.play();
   if(ticket!==epoch||!active()||document.hidden){media.getTracks().forEach(t=>t.stop());return}
   scans=invoiceEngine.session();started=performance.now();frames=0;initCamera();
   say('seeking');live.disabled=false;live.innerHTML=ic('Camera')+S('restart');tick(ticket);
  }catch{if(ticket===epoch&&active()){stop();say('denied')}}
 }
 live.onclick=start;
 apply.onclick=()=>{if(selected&&active()){const payload=selected;dismiss();photoMessage(fillInvoice(form,{qr:payload}))}};
 dlg.querySelector('.scanClose').onclick=()=>dismiss();
 dlg.querySelector('.scanPhoto').onclick=()=>{dismiss();if(practice)demoInvoice(form);else choosePhotos('cam',true)};
 dlg.querySelector('.scanAlbum').onclick=()=>{dismiss();if(practice)demoInvoice(form);else choosePhotos('album',true)};
 dlg.addEventListener('cancel',e=>{e.stopPropagation();e.preventDefault();dismiss()});
 dlg.onclose=()=>{cleanup();dlg.remove()};
 document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',hide);
 state.cancelScan=cleanup;document.body.append(dlg);dlg.showModal();
}
