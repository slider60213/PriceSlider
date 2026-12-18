'use strict';
// Receipt QR decoding stays on this device. Camera frames are neither saved nor uploaded.
const scannerVersion='1.0.5';
const scanLabels={
 frame:['整張直式發票或兩個 QR Code 對準框內','Fit the whole receipt or both QR codes in the frame','将整张竖版发票或两个二维码对准框内','レシート全体か両方の QR コードを枠内に入れます','영수증 전체 또는 QR 코드 두 개를 맞추세요'],
 starting:['正在開啟相機…','Opening camera…','正在打开相机…','カメラを起動中…','카메라 여는 중…'],
 denied:['無法開啟相機。可從相簿選取發票。','Camera unavailable. Choose a receipt from Photos.','无法打开相机。可从相册选择发票。','カメラが使えません。アルバムから選択できます。','카메라를 사용할 수 없어요. 앨범에서 선택하세요.'],
 left:['已讀左碼，請對準右碼以補齊明細','Left code read. Frame the right code for items.','已读左码，请对准右码补齐明细','左側を読み取りました。明細用に右側も写します','왼쪽을 읽었어요. 내역을 위해 오른쪽도 비추세요.'],
 right:['已讀右碼，請對準左碼','Right code read. Frame the left code.','已读右码，请对准左码','右側を読み取りました。左側も写します','오른쪽을 읽었어요. 왼쪽도 비추세요.'],
 paper:['正在讀取發票文字，請保持穩定…','Reading the receipt. Hold steady…','正在读取发票文字，请保持稳定…','レシートの文字を読み取り中です…','영수증 글자를 읽는 중이에요. 잠시 멈춰 주세요…'],
 unsupported:['請對準一張發票，或從相簿選取','Frame one receipt or select one from Photos','请对准一张发票，或从相册选择','レシートを1枚写すか、アルバムから選びます','영수증 한 장을 비추거나 앨범에서 선택하세요'],
 closer:['請拍清楚店名、日期和總計，避開反光','Keep the store, date and total clear. Avoid glare.','请拍清店名、日期和总计，避开反光','店名、日付、合計が反射せず写るようにします','반사를 피하고 상호, 날짜와 합계를 비추세요'],
 practice:['練習範例','Practice receipt','练习示例','練習用の見本','연습 예시'],
 guide:['點新增紀錄的掃描圖示，相機會自動開啟。對準一張發票，或點框下方的相簿圖示選照片。掃到後自動帶入，核對後儲存。','Tap Scan in a new entry to start the camera. Frame one receipt or tap the album icon below it. Fields fill automatically. Review and save.','在新增记录点扫描图标自动打开相机。对准一张发票，或点框下方的相册图标选照片。自动填入后核对并保存。','新規記録の読取アイコンでカメラが起動します。1枚写すか枠下のアルバムから選び、自動入力を確認して保存します。','새 기록에서 스캔 아이콘으로 카메라를 엽니다. 영수증 한 장을 비추거나 아래 앨범에서 선택하고 자동 입력을 확인한 후 저장하세요.'],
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
function paperImage(source,crop=1){
 const w=source.videoWidth||source.width,h=source.videoHeight||source.height
 const scale=Math.min(2400/Math.max(w,h),Math.sqrt(3900000/(w*h)),Math.max(1,Math.min(2,940/Math.min(w,h))))
 const canvas=document.createElement('canvas')
 canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 ctx.imageSmoothingQuality='high'
 ctx.drawImage(source,(w-w/crop)/2,(h-h/crop)/2,w/crop,h/crop,0,0,canvas.width,canvas.height)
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
  }else receiptText(canvas,job).then(resolve,()=>resolve(''))
 }).finally(cancel)
 return {result,cancel}
}
// Only fill fields still unchanged since the QR was read. A fast editor may
// already have started a different receipt, saved, or corrected the time.
function completeReceipt(form,state,qr,job){
 const f=form.elements,keys=['shop','place','time']
 const initial=keys.map(key=>f[key].value)
 const stop=()=>{job.cancel();if(state.extraReceipt===stop)delete state.extraReceipt}
 state.extraReceipt=stop
 job.result.then(text=>{
  if(!text||editing!==state||!form.isConnected||state.extraReceipt!==stop||!form.closest('dialog[open]'))return
  const x=receiptFields({qr,text})
  if(!x||f.date.value!==x.day||!f.note.value.includes(x.number))return
  keys.forEach((key,i)=>{
   if(!x[key]||initial[i]!==f[key].value||(key!=='time'&&initial[i].trim())||(key==='place'&&form.point))return
   form.scannedFields[key]=f[key].value=x[key];f[key].dispatchEvent(new Event('change',{bubbles:true}))
  })
 }).finally(stop)
}
function scanManual(q=''){
 const title=scanWord(),body=S('guide')+' '+S('gestures')+' '+S('missing')
 return !q||(title+' '+body).toLocaleLowerCase().includes(q)?'<section id="scanManual"><h3>'+esc(title)+'</h3><p>'+esc(body)+'</p></section>':''
}
function scanDialog(){
 if(!editing||editing.busy||document.querySelector('#invoiceDialog[open]'))return
 const form=document.querySelector('#entry'),state=editing,dlg=document.createElement('dialog')
 if(!form)return
 state.extraReceipt?.()
 dlg.id='invoiceDialog';dlg.className='liveReceiptDialog'
 const warning=form.lines.some(l=>l.product.value||l.price.value||l.spec.value||+l.qty.value!==1)
 const album=ui('從相簿選擇','Photo library')
 const replace=teach('掃描結果會取代目前品項|Scanned items replace current rows|扫描结果会替换当前商品|読取結果で明細を置き換えます|스캔 결과가 기존 상품을 대체합니다')
 dlg.innerHTML='<div class="bar dlgtitle"><h2>'+scanWord()+'</h2><button type="button" class="icon scanClose" aria-label="'+ui('取消','Cancel')+'">'+ic('X')+'</button></div>'+
  '<div class="livePreview"><video autoplay muted playsinline aria-label="'+S('frame')+'"></video><span class="scanFrame" aria-hidden="true"></span><span class="lensInfo" hidden></span>'+(practice?'<div class="sampleReceipt"><b>PRICE SLIDER</b>AB-12345678<br>2026/12/16 09:22<hr>NT$35 + NT$45<hr><b>NT$80</b></div>':'')+'</div>'+
  '<p class="scanStatus" role="status" aria-live="polite">'+S(practice?'practice':'starting')+'</p>'+
  (warning?'<small class="replaceHint">'+esc(replace)+'</small>':'')+
  '<button type="button" class="scanAlbum" aria-label="'+esc(album)+'" title="'+esc(album)+'">'+ic('Images',26)+'</button>'
 const video=dlg.querySelector('video'),preview=dlg.querySelector('.livePreview'),status=dlg.querySelector('.scanStatus'),lens=dlg.querySelector('.lensInfo')
 let armed=false,stream=null,timer=null,epoch=0,left='',right='',lastCode=0,partial=null,leftTextJob=null,reading=null,readAfter=0,held,press
 const active=()=>dlg.open&&editing===state&&form.isConnected&&!document.hidden
 function say(key){if(status.textContent!==S(key))status.textContent=S(key)}
 function clearPartial(){clearTimeout(partial);partial=null}
 function reset(){left='';right='';lastCode=0;clearPartial();leftTextJob?.cancel();leftTextJob=null}
 function stop(){
  epoch++;clearTimeout(timer);clearTimeout(held);press=null;reset()
  scans?.close();scans=null;reading?.cancel();reading=null;canvas.width=canvas.height=1
  stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null
  if(armed){armed=false;try{window.PriceAndroid?.endLiveCamera?.()}catch{}}
 }
 function cleanup(){
  stop();document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',dismiss)
  if(state.cancelScan===cleanup)delete state.cancelScan
 }
 function dismiss(){cleanup();dlg.close();dlg.remove()}
 function visibility(){if(document.hidden)dismiss()}
 function finish(raw,job){
  if(!active()){job?.cancel();return}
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
  if(!job)try{job=paperJob(paperImage(video,crop))}catch{}
  finish({qr},job)
 }
 function consume(codes){
  const now=Date.now()
  if(lastCode&&now-lastCode>15000){reset();say('frame')}
  if(!codes.length)return
  const ls=codes.filter(isInvoiceLeft),rs=codes.filter(s=>s.startsWith('**'))
  reading?.cancel();reading=null;readAfter=performance.now()+1800
  if(ls.length>1||rs.length>1||(!ls.length&&!rs.length)){reset();say('unsupported');return}
  if(ls.length&&left&&ls[0]!==left)reset()
  if(ls.length)left=ls[0]
  if(rs.length)right=rs[0].slice(2)
  lastCode=now
  const combined=left?receiptPayload(left+right):null,info=readInvoiceQR(combined)
  if(!info){if(left){reset();say('unsupported')}else say('right');return}
  if(info.items.length||right||rs[0]==='**'){finishQR(combined);return}
  // A valid left code is sufficient for the total. Allow a short interval
  // for split item details, without ever making the user press Apply.
  say('left')
  if(!partial){
   try{leftTextJob=paperJob(paperImage(video,crop))}catch{}
   partial=setTimeout(()=>{if(active()&&left)finishQR(receiptPayload(left))},2600)
  }
 }
 function tryPaper(ticket){
  if(reading||left||right||performance.now()<readAfter)return
  readAfter=performance.now()+2600
  let job
  try{job=paperJob(paperImage(video,crop))}catch{return}
  reading=job;say('paper')
  job.result.then(text=>{
   if(ticket!==epoch||reading!==job||!active()||left||right)return
   reading=null
   const parsed=readSlip(text)
   if(parsed?.total&&(parsed.day||parsed.number)&&!/https?:\/\//i.test(text.trim().slice(0,10))){
    finish({text});return
   }
   readAfter=performance.now()+1450;say('closer')
  })
 }
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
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
 preview.oncontextmenu=e=>e.preventDefault()
 preview.onpointerdown=e=>{
  clearTimeout(held);press=null
  if(!e.isPrimary||e.button!==0||!stream)return
  press=e;held=setTimeout(()=>{press=null;adjust(true)},550)
 }
 preview.onpointercancel=preview.onpointerleave=()=>{clearTimeout(held);press=null}
 preview.onpointermove=e=>{if(press&&Math.hypot(press.clientX-e.clientX,press.clientY-e.clientY)>10)preview.onpointercancel()}
 preview.onpointerup=e=>{clearTimeout(held);if(press?.pointerId===e.pointerId)adjust(false);press=null}
 async function tick(ticket){
  if(ticket!==epoch)return;
  if(!active()){dismiss();return}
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
   for(const track of media.getTracks())track.addEventListener?.('ended',()=>{if(ticket===epoch&&active()){stop();say('denied')}},{once:true});
   video.srcObject=stream;preview.hidden=false;await video.play();
   if(ticket!==epoch||!active()||document.hidden){media.getTracks().forEach(t=>t.stop());return}
   scans=invoiceEngine.session();readAfter=performance.now()+1100;setFocus()
   say('frame');tick(ticket)
  }catch{if(ticket===epoch&&active()){stop();say('denied')}}
 }
 dlg.querySelector('.scanClose').onclick=dismiss
 dlg.querySelector('.scanAlbum').onclick=()=>{dismiss();if(practice)demoInvoice(form);else choosePhotos('album',true)}
 dlg.addEventListener('cancel',e=>{e.stopPropagation();e.preventDefault();dismiss()})
 dlg.onclose=()=>{cleanup();dlg.remove()}
 document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',dismiss)
 state.cancelScan=cleanup;document.body.append(dlg);dlg.showModal()
 if(!practice)start()
}
