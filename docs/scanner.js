'use strict';
// Receipt QR decoding stays on this device. Camera frames are neither saved nor uploaded.
const scannerVersion='1.0.21';
const scanLabels={
 snap:['拍攝商品照片','Take a product photo','拍摄商品照片','商品を撮影','상품 사진 촬영'],
 captured:['商品照已加入，請核對後儲存','Photo added. Review and save.','商品照已添加，请核对后保存','写真を追加しました。確認して保存してください','사진이 추가됐어요. 확인 후 저장하세요'],
 shotFailed:['未能加入照片，請重試','Could not add photo. Try again.','未能添加照片，请重试','写真を追加できません。再試行してください','사진 추가 실패. 다시 시도하세요'],
 noModel:['離線且未載入文字辨識模型，請連網後重試或手填','OCR data unavailable offline. Reconnect or fill manually.','离线且未加载文字识别模型，请联网重试或手填','文字認識データ未取得。接続するか手入力してください','오프라인 문자 인식 데이터가 없어요. 연결하거나 직접 입력하세요'],
 widgetChanged:['小工具草稿已變更，照片保留在此','Widget draft changed. Photo kept here.','小工具草稿已变更，照片保留在此','ウィジェットが変更されたため写真をここに保持します','위젯 초안이 바뀌어 사진을 여기에 남겼어요'],
 readingTime:['正在辨識開立時間…','Reading issue time…','正在识别开票时间…','発行時刻を読み取り中…','발급 시각을 읽는 중…'],
 checkTime:['時間待確認，請核對發票後填寫','Check the receipt and enter the time','时间待确认，请核对发票后填写','レシートを確認して時刻を入力してください','영수증을 확인하고 시간을 입력하세요'],
 frame:['快門拍商品，掃發票請拍入票頭與雙碼','Tap the shutter for a photo or frame the receipt heading, time and QR codes','快门拍商品，扫发票请拍入票头和双码','商品はシャッターで撮影。レシートは店名、時刻とQRコードを写します','셔터로 상품을 찍거나 상호, 시각 및 QR 코드 두 개를 비추세요'],
 starting:['正在開啟相機…','Opening camera…','正在打开相机…','カメラを起動中…','카메라 여는 중…'],
 denied:['無法開啟相機。可從相簿選取發票。','Camera unavailable. Choose a receipt from Photos.','无法打开相机。可从相册选择发票。','カメラが使えません。アルバムから選択できます。','카메라를 사용할 수 없어요. 앨범에서 선택하세요.'],
 left:['已讀左碼，請對準右碼以補齊明細','Left code read. Frame the right code for items.','已读左码，请对准右码补齐明细','左側を読み取りました。明細用に右側も写します','왼쪽을 읽었어요. 내역을 위해 오른쪽도 비추세요.'],
 right:['已讀右碼，請對準左碼','Right code read. Frame the left code.','已读右码，请对准左码','右側を読み取りました。左側も写します','오른쪽을 읽었어요. 왼쪽도 비추세요.'],
 paper:['正在讀取發票文字，請保持穩定…','Reading the receipt. Hold steady…','正在读取发票文字，请保持稳定…','レシートの文字を読み取り中です…','영수증 글자를 읽는 중이에요. 잠시 멈춰 주세요…'],
 unsupported:['未讀到發票 QR Code，仍可按快門拍照','No receipt QR code. You can still take a photo.','未读到发票二维码，仍可按快门拍照','レシートのQRコードがありません。撮影できます','영수증 QR 코드가 없어도 촬영할 수 있어요'],
 closer:['請拍清楚店名、日期和總計，避開反光','Keep the store, date and total clear. Avoid glare.','请拍清店名、日期和总计，避开反光','店名、日付、合計が反射せず写るようにします','반사를 피하고 상호, 날짜와 합계를 비추세요'],
 practice:['練習範例','Practice receipt','练习示例','練習用の見本','연습 예시'],
 guide:['在新增紀錄點左邊的相機。按快門拍商品照，或對準發票雙 QR Code 自動帶入。拍到票頭和時間才能補讀。右邊相簿可加照片，相機內的相簿可辨識發票。核對後才按儲存。','In a new entry, open the left camera. Press the shutter for a photo or frame both receipt QR codes, heading and time. Photos on the right adds photos. Photos inside the camera reads receipts. Review and save.','新增记录点左边相机。快门拍商品，扫发票请拍入票头和双码自动填写。右边相册可添加照片，相机内相册可识别发票。核对后保存。','新規記録の左のカメラを開き、シャッターで商品を撮影するか、店名と時刻、QRコード2個を写します。右の写真で商品画像を追加、カメラ内の写真でレシートを読取。確認して保存します。','새 기록에서 왼쪽 카메라를 열어 셔터로 상품을 찍거나 상호와 시각, QR 코드 두 개를 비추세요. 오른쪽 앨범은 사진 추가, 카메라 안의 앨범은 영수증 인식용입니다. 확인 후 저장하세요.'],
 gestures:['輕點掃描框可切換 1× 和 2×，支援補光的手機可長按開關補光。','Tap the frame for 1× or 2×. Hold to toggle the light on supported phones.','轻点扫描框切换 1× 和 2×，长按可开关补光（需设备支持）。','枠をタップして1×と2×を切り替え、対応端末では長押しでライトを切り替えます。','프레임을 탭해 1×와 2×를 전환하고 지원 기기에서는 길게 눌러 조명을 제어하세요.'],
 missing:['QR Code 通常沒有店名、地址和時間。請將這些文字一起拍入。只讀到總額時可手動補品項。','Include the printed store, address and time. QR codes usually omit them. If only the total is available, add items manually.','二维码通常没有店名、地址和时间，请一并拍入。只有总额时可手动补商品。','店名、住所、時刻はQRコードに通常含まれないため、一緒に写します。合計のみの場合は明細を追加できます。','QR 코드에 보통 없는 상호, 주소, 시간도 함께 비추세요. 합계만 있으면 상품을 직접 추가하세요.']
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
// Preserve the entire paper. The QR reader may use a tighter crop than OCR.
function paperImage(source){
 const w=source.videoWidth||source.width,h=source.videoHeight||source.height
 const scale=Math.min(2400/Math.max(w,h),Math.sqrt(3900000/(w*h)),Math.max(1,Math.min(2,940/Math.min(w,h))))
 const canvas=document.createElement('canvas')
 canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 ctx.imageSmoothingQuality='high'
 ctx.drawImage(source,0,0,w,h,0,0,canvas.width,canvas.height)
 // Stretch faded thermal ink without turning paper texture into dark speckles.
 const frame=ctx.getImageData(0,0,canvas.width,canvas.height),p=frame.data,bins=new Uint32Array(256)
 for(let i=0;i<p.length;i+=4)bins[p[i]=(p[i]+2*p[i+1]+p[i+2])>>2]++
 let lo=0,hi=255,n=0
 while(lo<254&&(n+=bins[lo])<p.length*.004)lo++
 n=0
 while(hi>0&&(n+=bins[hi])<p.length*.018)hi--
 if(hi-lo<35){hi=255;lo=0}
 for(let i=0;i<p.length;i+=4)p[i]=p[i+1]=p[i+2]=(p[i]-lo)*255/(hi-lo)
 ctx.putImageData(frame,0,0)
 return canvas
}
function paperJob(canvas){
 const job={cancelled:false},api=window.PriceAndroid,id=uid()
 let deadline,poll,complete
 const cancel=()=>{
  if(job.cancelled)return
  job.cancelled=true;clearTimeout(deadline);clearTimeout(poll)
  try{job.worker?.terminate();if(job.native)api.receiptCancel(id)}catch{}
  canvas.width=canvas.height=1
  complete('')
 }
 const result=new Promise(resolve=>{
  complete=resolve
  deadline=setTimeout(cancel,api?30000:35000)
  if(api){
   try{
    job.native=api.receiptStart?.(id,canvas.toDataURL('image/jpeg',.95).split(',')[1])
    if(!job.native)return resolve('')
    const awaitText=()=>{
     try{
      const text=api.receiptText(id)
      if(text==null)poll=setTimeout(awaitText,110);else resolve(text)
     }catch{resolve('')}
    }
    awaitText()
   }catch{resolve('')}
  }else receiptText(canvas,job).then(resolve,()=>{job.missing=!navigator.onLine;resolve('')})
 }).finally(cancel)
 return {result,cancel,offline:()=>!!job.missing}
}
function receiptTimeStatus(form,pending){
 let hint=form.querySelector('.receiptTimeHint')
 if(!hint){
  hint=document.createElement('div')
  hint.className='receiptTimeHint'
  hint.setAttribute('role','status')
  form.querySelector('#meta').before(hint)
 }
 hint.hidden=!!form.elements.time.value
 hint.textContent=hint.hidden?'':S(pending?'readingTime':'checkTime')
}
// Only fill fields still unchanged since the QR was read. A fast editor may
// already have started a different receipt, saved, or corrected the time.
function completeReceipt(form,state,qr,job){
 const f=form.elements,keys=['shop','place','time']
 const initial=keys.map(key=>f[key].value)
 const stop=()=>{
  job.cancel()
  if(state.extraReceipt===stop){
   delete state.extraReceipt
   if(form.isConnected){
    receiptTimeStatus(form,false)
    if(job.offline?.()&&editing===state&&!f.time.value)form.querySelector('.receiptTimeHint').textContent=S('checkTime')+' · '+S('noModel')
   }
  }
 }
 receiptTimeStatus(form,!form.manualTime)
 state.extraReceipt=stop
 job.result.then(text=>{
  if(!text||editing!==state||!form.isConnected||state.extraReceipt!==stop||!form.closest('dialog[open]'))return
  const x=receiptFields({qr,text})
  if(!x||f.date.value!==x.day||!f.note.value.includes(x.number))return
  keys.forEach((key,i)=>{
   if(!x[key]||(key==='time'&&form.manualTime)||initial[i]!==f[key].value||(key!=='time'&&initial[i].trim())||(key==='place'&&form.point))return
   form.scannedFields[key]=f[key].value=x[key];f[key].dispatchEvent(new Event('change',{bubbles:true}))
  })
 }).finally(stop)
}
function scanManual(q=''){
 const title=scanWord(),body=S('guide')+' '+S('gestures')+' '+S('missing')
 return !q||(title+' '+body).toLocaleLowerCase().includes(q)?'<section id="scanManual"><h3>'+esc(title)+'</h3><p>'+esc(body)+'</p></section>':''
}
function scanDialog(widgetKey=null){
 if(!editing||editing.busy||document.querySelector('#invoiceDialog[open]'))return
 const form=document.querySelector('#entry'),state=editing,dlg=document.createElement('dialog')
 if(!form)return
 state.extraReceipt?.()
 dlg.id='invoiceDialog';dlg.className='liveReceiptDialog'
 const album=ui('從相簿選擇','Photo library')
 dlg.innerHTML='<div class="bar dlgtitle"><h2>'+scanWord()+'</h2><button type="button" class="icon scanClose" aria-label="'+ui('取消','Cancel')+'">'+ic('X')+'</button></div>'+
  '<div class="livePreview"><video autoplay muted playsinline aria-label="'+S('frame')+'"></video><span class="scanFrame" aria-hidden="true"></span><span class="lensInfo" hidden></span>'+(practice?'<div class="sampleReceipt"><b>PRICE SLIDER</b>PS-00000001<br>'+today().replace(/-/g,'/')+' 09:22<hr>NT$35 + NT$45<hr><b>NT$80</b></div>':'')+'</div>'+
  '<p class="scanStatus" role="status" aria-live="polite" data-guide="'+esc(S(practice?'practice':'frame'))+'"><span>'+S(practice?'practice':'starting')+'</span></p>'+
  '<div class="captureActions"><button type="button" class="scanAlbum" aria-label="'+esc(album)+'" title="'+esc(album)+'">'+ic('Images',26)+'</button>'+
  '<button type="button" class="shutter" disabled aria-label="'+esc(S('snap'))+'" title="'+esc(S('snap'))+'">'+ic('Camera',25)+'</button></div>'
 const shutter=dlg.querySelector('.shutter')
 let pressing=false,unsupported=false
 shutter.onpointerdown=()=>{pressing=true}
 shutter.onpointerup=shutter.onpointerleave=shutter.onpointercancel=()=>{pressing=false}
 const video=dlg.querySelector('video'),liveFrame=dlg.querySelector('.livePreview'),status=dlg.querySelector('.scanStatus span'),lens=dlg.querySelector('.lensInfo')
 video.controls=false;video.muted=true;video.defaultMuted=true;video.playsInline=true
 let boot,armed=false,stream=null,timer=null,epoch=0,left='',right='',lastCode=0,partial=null,leftTextJob=null,reading=null,readAfter=0,held,press
 const active=()=>dlg.open&&editing===state&&form.isConnected&&!document.hidden
 function say(key){if(status.textContent!==S(key))status.textContent=S(key)}
 function clearPartial(){clearTimeout(partial);partial=null}
 function reset(){left='';right='';lastCode=0;clearPartial();leftTextJob?.cancel();leftTextJob=null}
 function stop(){
  epoch++;shutter.disabled=true;clearTimeout(boot);video.removeAttribute('data-ready')
  whole.width=whole.height=1
  clearTimeout(timer);clearTimeout(held);press=null;reset()
  scans?.close();scans=null;reading?.cancel();reading=null;canvas.width=canvas.height=1
  stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null
  if(armed){armed=false;try{window.PriceAndroid?.endLiveCamera?.()}catch{}}
 }
 function cleanup(){
  stop();document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',dismiss)
  if(state.cancelScan===cleanup)delete state.cancelScan
 }
 function releaseWidget(image='',home=false){
  if(!widgetKey)return false
  const key=widgetKey;widgetKey=null
  try{return !!window.QuickLedger?.endCamera(key,image,home)}catch{return false}
 }
 function cancelWidget(){
  if(!widgetKey)return
  releaseWidget('',true)
  if(editing===state&&modal.open)closeBox()
 }
 function dismiss(){cleanup();dlg.close();dlg.remove();cancelWidget()}
 function shoot(){
  if(shutter.disabled||!active()||!video.hasAttribute('data-ready'))return
  // Commit the user's shutter choice synchronously, before any pending QR result.
  const shot=document.createElement('canvas')
  try{
   const w=video.videoWidth,h=video.videoHeight,ratio=Math.min(1,1100/Math.max(w/crop,h/crop))
   shot.width=Math.max(1,Math.round(w/crop*ratio));shot.height=Math.max(1,Math.round(h/crop*ratio))
   const ctx=shot.getContext('2d')
   ctx.drawImage(video,(w-w/crop)/2,(h-h/crop)/2,w/crop,h/crop,0,0,shot.width,shot.height)
   const jpeg=shot.toDataURL('image/jpeg',.81)
   if(!jpeg.startsWith('data:image/jpeg;base64,/9j/'))throw Error()
   const widget=!!widgetKey
   if(widget&&releaseWidget(jpeg,true)){dismiss();closeBox();return}
   dismiss()
   state.photos.push(jpeg);preview()
   photoMessage(S(widget?'widgetChanged':'captured'))
  }catch{say('shotFailed')}
  finally{shot.width=shot.height=1}
 }
 shutter.onclick=shoot
 function visibility(){if(document.hidden)dismiss()}
 function finish(raw,job){
  if(!active()||pressing){job?.cancel();return}
  releaseWidget()
  dismiss()
  const previous=form.scannedFields
  const result=fillInvoice(form,raw)
  photoMessage(result)
  if(job){
   if(previous===form.scannedFields)job.cancel()
   else completeReceipt(form,state,raw.qr,job)
  }
 }
 function finishQR(qr){
  if(!active()||!qr)return
  let job=leftTextJob;leftTextJob=null
  if(!job)try{job=paperJob(paperImage(whole))}catch{}
  finish({qr},job)
 }
 function consume(codes){
  const now=Date.now()
  if(lastCode&&now-lastCode>15000){reset();say('frame')}
  if(!codes.length||pressing)return
  const ls=codes.filter(isInvoiceLeft),rs=codes.filter(s=>s.startsWith('**'))
  reading?.cancel();reading=null;readAfter=performance.now()+1800
  if(ls.length>1||rs.length>1||(!ls.length&&!rs.length)){reset();unsupported=true;say('unsupported');return}
  if(ls.length&&left&&ls[0]!==left)reset()
  if(ls.length)left=ls[0]
  if(rs.length)right=rs[0].slice(2)
  lastCode=now
  const combined=left?receiptPayload(left+right):null,info=readInvoiceQR(combined)
  if(!info){if(left){reset();unsupported=true;say('unsupported')}else say('right');return}
  if(info.items.length||right||rs[0]==='**'){finishQR(combined);return}
  // A valid left code is sufficient for the total. Allow a short interval
  // for split item details, without ever making the user press Apply.
  say('left')
  if(!partial){
   try{leftTextJob=paperJob(paperImage(whole))}catch{}
   partial=setTimeout(()=>{if(active()&&left)finishQR(receiptPayload(left))},2600)
  }
 }
 function tryPaper(ticket){
  if(unsupported||pressing||reading||left||right||performance.now()<readAfter)return
  readAfter=performance.now()+2600
  let job
  try{job=paperJob(paperImage(whole))}catch{return}
  reading=job
  job.result.then(text=>{
   if(ticket!==epoch||reading!==job||!active()||left||right)return
   reading=null
   const parsed=readSlip(text)
   if(!pressing&&!unsupported&&parsed?.total&&parsed.day&&parsed.number&&!/https?:\/\//i.test(text.trim().slice(0,10))){
    finish({text});return
   }
   readAfter=performance.now()+4500;if(job.offline())say('noModel');else say('frame')
  })
 }
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
 // Decode and OCR the same camera exposure. Keep the whole paper even at software 2×.
 const whole=document.createElement('canvas'),capture=whole.getContext('2d',{willReadFrequently:true})
 let scans=null,frames=0,zoom=1,crop=1,torch=false,busy=false
 function cameraTrack(){return stream?.getVideoTracks?.()[0]}
 function capability(track){try{return track?.getCapabilities?.()||{}}catch{return {}}}
 async function tune(track,config){
  if(!track?.applyConstraints)return false
  try{await track.applyConstraints({advanced:[config]});return track===cameraTrack()}catch{return false}
 }
 function setFocus(){
  const track=cameraTrack(),caps=capability(track)
  if(caps.focusMode?.includes('continuous'))tune(track,{focusMode:'continuous'})
 }
 async function adjust(light){
  if(!stream||busy)return
  const track=cameraTrack(),caps=capability(track)
  busy=true
  try{
   if(light){
    if(caps.torch&&await tune(track,{torch:!torch}))torch=!torch
   }else{
    const want=zoom===1?2:1
    if(caps.zoom&&caps.zoom.max>=want&&caps.zoom.min<=want)await tune(track,{zoom:want})
    if(!active())return
    const actual=track?.getSettings?.().zoom||1
    crop=Math.max(1,want/actual);zoom=want;video.style.transform='scale('+crop+')';setFocus()
   }
   lens.hidden=zoom===1&&!torch;lens.textContent=(torch?'☀ ':'')+zoom+'×'
  }finally{busy=false}
 }
 liveFrame.oncontextmenu=e=>e.preventDefault()
 liveFrame.onpointerdown=e=>{
  clearTimeout(held);press=null
  if(!e.isPrimary||e.button!==0||!stream)return
  press=e;held=setTimeout(()=>{press=null;adjust(true)},550)
 }
 liveFrame.onpointercancel=liveFrame.onpointerleave=()=>{clearTimeout(held);press=null}
 liveFrame.onpointermove=e=>{if(press&&Math.hypot(press.clientX-e.clientX,press.clientY-e.clientY)>10)liveFrame.onpointercancel()}
 liveFrame.onpointerup=e=>{clearTimeout(held);if(press?.pointerId===e.pointerId)adjust(false);press=null}
 async function tick(ticket){
  if(ticket!==epoch)return;
  if(!active()){dismiss();return}
  const began=performance.now();
  if(video.readyState>=2&&video.videoWidth&&video.videoHeight){
   const engine=scans;
   const w=video.videoWidth,h=video.videoHeight,fit=Math.min(1,2400/Math.max(w,h),Math.sqrt(3900000/(w*h)))
   if(whole.width!==Math.round(w*fit))whole.width=Math.round(w*fit)
   if(whole.height!==Math.round(h*fit))whole.height=Math.round(h*fit)
   // Alternate a broad view with a full-resolution central crop. Do not decode queued frames.
   const cropCenter=frames%3===1;
   const sw=Math.floor(whole.width/crop*(cropCenter ? .82 : 1));
   const sh=Math.floor(whole.height/crop*(cropCenter ? .64 : 1));
   const ratio=Math.min(1,(frames%3===2?1920:1280)/Math.max(sw,sh));
   const width=Math.max(1,Math.round(sw*ratio)),height=Math.max(1,Math.round(sh*ratio));
   if(canvas.width!==width)canvas.width=width;
   if(canvas.height!==height)canvas.height=height;
   try{
    capture.drawImage(video,0,0,w,h,0,0,whole.width,whole.height)
    if(!video.hasAttribute('data-ready')){
     clearTimeout(boot);video.setAttribute('data-ready','');shutter.disabled=false;say('frame')
    }
    ctx.drawImage(whole,(whole.width-sw)/2,(whole.height-sh)/2,sw,sh,0,0,width,height);
    let codes=await engine.read(ctx,frames%3===2);
    if(ticket!==epoch||!active()||document.hidden)return;
    if(codes===null||(!codes.length&&frames%7===6)){
     if(codes===null&&frames%2)codes=[];
     else codes=receiptFrameCodes(canvas);
    }
    consume(codes);frames++
    if(ticket===epoch&&active()&&!codes.length)tryPaper(ticket)
   }catch{if(ticket===epoch){stop();say('denied')}return}
  }
  if(ticket===epoch&&active())timer=setTimeout(()=>tick(ticket),Math.max(24,115-(performance.now()-began)));
 }
 async function start(){
  say('starting')
  const ticket=epoch;
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('camera unavailable');
   window.PriceAndroid?.beginLiveCamera?.();armed=true;
   const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},resizeMode:{ideal:'none'},width:{ideal:1920},height:{ideal:1920},frameRate:{ideal:30}}});
   if(ticket!==epoch||!active()||document.hidden){media.getTracks().forEach(t=>t.stop());return}
   stream=media;
   boot=setTimeout(()=>{if(ticket===epoch&&active()){stop();say('denied')}},12000)
   for(const track of media.getTracks())track.addEventListener?.('ended',()=>{if(ticket===epoch&&active()){stop();say('denied')}},{once:true});
   video.srcObject=stream;liveFrame.hidden=false;await video.play();
   if(ticket!==epoch||!active()||document.hidden){media.getTracks().forEach(t=>t.stop());return}
   scans=invoiceEngine.session();readAfter=performance.now()+1100;setFocus()
   tick(ticket)
  }catch{if(ticket===epoch&&active()){stop();say('denied')}}
 }
 dlg.querySelector('.scanClose').onclick=dismiss
 dlg.querySelector('.scanAlbum').onclick=()=>{releaseWidget();dismiss();if(practice)demoInvoice(form);else choosePhotos('album',true)}
 dlg.addEventListener('cancel',e=>{e.stopPropagation();e.preventDefault();dismiss()})
 dlg.onclose=()=>{cleanup();dlg.remove();cancelWidget()}
 document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',dismiss)
 state.cancelScan=cleanup;document.body.append(dlg);dlg.showModal()
 if(!practice)start()
}
