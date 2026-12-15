'use strict';
const $=s=>document.querySelector(s),app=$('#app'),modal=$('#modal'),head=$('#header');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic=(name,z=20)=>'<svg aria-hidden="true" width="'+z+'" height="'+z+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
const button=(a,t,cl='',id='',label='')=>'<button type="button" data-act="'+a+'" data-id="'+esc(id)+'" class="'+cl+'" '+(label?'title="'+esc(label)+'" aria-label="'+esc(label)+'"':'')+'>'+t+'</button>';
const ib=(a,n,l,id='',cl='')=>button(a,ic(n,22),'icon '+cl,id,l);
const money=(v,f=false)=>'NT$'+(v/100).toLocaleString('zh-TW',{maximumFractionDigits:2,minimumFractionDigits:f?2:0});
const md=d=>+d.slice(5,7)+'/'+d.slice(8,10), showDay=d=>+d.slice(5,7)+' 月 '+Number(d.slice(8))+' 日',datestr=r=>r.at.replace('T',' ');
const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
let data,db,tab=0,date=today(),filter=0,term=['','',''],range=period('7'),preset='7',selected=new Set(),detail=null,unit=true,month=date.slice(0,7),timer,backup,calTarget,editing=null;
const empty=()=>({format:'price-day-1',records:[],budgets:{}});
function notice(t){let el=modal.open?modal.querySelector('.dialogmsg')||modal.appendChild(document.createElement('div')):$('#toast');if(modal.open){el.className='dialogmsg';el.setAttribute('role','alert')}el.textContent=t;el.classList.add('up');clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('up'),3100)}
function openDB(){return new Promise((resolve,reject)=>{let r=indexedDB.open('price-slider-v1:'+priceScope,1);r.onupgradeneeded=()=>r.result.createObjectStore('books');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function load(k){return new Promise((ok,no)=>{let r=db.transaction('books').objectStore('books').get(k);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
function persist(v){return new Promise((ok,no)=>{let tx=db.transaction('books','readwrite'),s=tx.objectStore('books');s.put(v,'user');tx.oncomplete=()=>ok();tx.onabort=tx.onerror=()=>no(tx.error)})}

async function commit(v){try{await persist(v);data=v;return true}catch{notice('儲存失敗，請檢查可用空間');return false}}
function jpeg(src,max=1100){return new Promise((ok,no)=>{let img=new Image();img.onerror=no;img.onload=()=>{try{let ratio=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio));let ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);ok(c.toDataURL('image/jpeg',.81))}catch(err){no(err)}};img.src=src})}
async function resetBook(){
 const old=await load('user')||empty(),book=withPriceHistory(old);
 if(old!==book)await persist(book);
 pendingBudget=null;data=book;tab=0;filter=0;term=['','',''];date=today();homeEnd=date;month=date.slice(0,7);detail=null;selected.clear();preset='7';range=period('7');closeBox();render()
}
function closeBox(){endPhotoJob();modal.close();modal.innerHTML='';editing=null}
function box(title,body,klass=''){modal.className=klass;modal.innerHTML='<div class="bar dlgtitle"><h2 id="dlgTitle">'+title+'</h2>'+ib('close','X','關閉')+'</div>'+body;modal.setAttribute('aria-labelledby','dlgTitle');if(!modal.open)modal.showModal();modal.scrollTop=0}
function confirmBox(t,msg,action,label,id='',cl='danger'){box(t,'<p>'+msg+'</p><div class="actions">'+button('close','取消','muted')+button(action,label,cl,id)+'</div>')}
function toolsMenu(){
 box('我的帳本','<div class="book"><img src="mark.png" alt="" width="44"><div><b>PRICE SLIDER</b><small>PWA 0.6.1 · <span id="cacheState">'+(offlineReady?'可離線記帳':'尚未確認離線功能')+'</span></small></div></div><div class="menu">'+
 installEntry()+button('export',ic('Download')+'匯出我的帳本')+button('import',ic('Upload')+'從備份還原')+
 button('help',ic('CircleHelp')+'操作與備份說明')+'</div><p class="hint">帳本只存在目前的瀏覽器或主畫面 App。移除 App、清除網站資料或換手機前，請先匯出備份。</p>')}
function render(top=true){
 if(tab!==1)viewingCatalog=false;
 const pages=['首頁','比價','記帳'];head.innerHTML='<div class="headwrap"><button type="button" class="brand" data-act="profiles" aria-label="Price Slider 開發者連結" aria-haspopup="dialog" aria-controls="modal"><img src="mark.png" width="44" height="44" alt="" draggable="false"><span class="wordmark" aria-hidden="true"><span>Price</span><span>lider</span></span></button><nav>'+pages.map((p,i)=>button('tab',ic(['House','ChartNoAxesCombined','Wallet'][i])+p,tab===i?'active':'',i)).join('')+'</nav><div class="tools">'+ib('menu','Ellipsis','帳本選單')+'</div></div>';
 const title=detail?(detail.length===1?'單品歷史':'多商品比價'):['商品紀錄',viewingCatalog?'歷史商品':'商品比價','收支狀況'][tab];
 app.innerHTML='<div class="bar title"><h1>'+title+'</h1>'+(catalogVisible()?orderButton():'')+(detail?button('back',ic('ArrowLeft',18)+'返回','muted'):tab===2?'':(tab===0||catalogVisible())?button('new',ic('Plus',26),'gold addRecord','','新增紀錄'):button('new',ic('Plus')+'登錄','gold'))+'</div>'+
 (!detail&&tab!==0?searchBox():'')+
 '<div id="body"></div>';
 update();if(top)scrollTo(0,0)
}
function update(){let el=$('#body'),draft=el.querySelector('.dayBudget.dirty');el.innerHTML=detail?historyPanel():tab===0?home():tab===1?compare():account();const form=el.querySelector('.dayBudget');if(form){updateHomeLists();if(draft&&draft.dataset.day===homeKey())form.replaceWith(draft);else bindQuickBudget()}}
function tabs(a,items,v,c=''){return '<div class="tabs '+c+'">'+items.map(([k,n])=>button(a,n,String(v)===String(k)?'on':'',k)).join('')+'</div>'}
const blank=(s,a='',b='')=>'<div class="blank">'+ic('ShoppingBag',38)+'<p>'+s+'</p>'+(a?button(a,b,'gold'):'')+'</div>';
function thumbnail(r){let name=/雞蛋|蛋品/.test(r.name)?'Egg':/奶|乳/.test(r.name)?'Milk':/麵包|吐司/.test(r.name)?'Croissant':'Package';return r.photo?'<img class="thumb" src="'+r.photo+'" alt="">':'<span class="thumb '+name+'">'+ic(name,29)+'</span>'}
function item(r,dated=false){
 return '<div class="row" data-row="'+r.id+'">'+rowPhotos(r)+button('edit',(r.photo?'':thumbnail(r))+'<span class="grow"><strong>'+esc(r.name)+'</strong><small>'+esc([r.spec,r.shop,dated?r.at.slice(0,10).replaceAll('-','/'):r.at.slice(11)].filter(Boolean).join(' · '))+'</small></span><span class="amount">'+money(total(r))+(r.fx?'<small class="fxOriginal">'+foreign(r.fx.code,r.fx.original*r.qty)+'</small>':'')+'<small class="'+(r.bought?'good':'warn')+'">'+(r.bought?(r.fx?(r.qty>1?foreign(r.fx.code,r.fx.original)+' × '+r.qty:'已購買'):money(r.price)+' × '+r.qty):'只記價格')+'</small></span>','item',r.id)+ib('actions','EllipsisVertical','商品操作',r.id,'more')+'</div>'
}
function summary(){
 const spent=ledger(data.records,date,homeEnd).spent,amount=data.budgets[homeKey()],b=amount==null?null:{start:date,end:homeEnd,amount,spent,left:amount-spent};
 const covering=!b&&date===homeEnd?homeBudget(data,date):null;
 const when=budgetName();
 const balance=b?(b.left<0?'−':'')+money(Math.abs(b.left)):'設定預算';
 return '<div class="overview"><div><small>'+(date===homeEnd?'當日支出':'期間支出')+'</small><strong>'+money(spent)+'</strong></div>'+
 button('homeBudget','<span><small>可用餘額'+(b&&b.left<0?' · 超支':'')+'</small><strong class="'+(b&&b.left<0?'bad':'')+'">'+balance+'</strong></span>'+ic('ChevronRight',18),'budgetLink')+
 (b?'<div class="limit"><span>'+when+'</span><span>預算 '+money(b.amount)+' · 已用 '+money(b.spent)+'</span></div>':covering?button('openSaved','查看 '+periodText(covering.start,covering.end)+' 期間預算'+ic('ChevronRight',15),'linkedBudget',covering.key):'')+'</div>'
}
function catalog(available){
 if(!available.length)return '<div class="quiet">'+(filter||term[0]?'沒有符合的歷史商品':'沒有其他歷史商品')+'</div>';
 const cards=available.slice(0,5).map(g=>{
  let r=g[0];
  return '<div class="row prior" data-row="'+r.id+'">'+rowPhotos(r)+button('prior','<span class="grow"><strong>'+esc(r.name)+'</strong><small>'+esc([r.at.slice(0,10).replaceAll('-','/'),r.shop].filter(Boolean).join(' · '))+'</small></span><span class="amount">'+money(r.price)+'<small>'+esc(r.spec||'單價')+'</small></span>','item',r.id)+ib('edit','Pencil','編輯 '+r.name+' · '+r.at.slice(0,10),r.id,'quick editPrior')+'</div>'
 }).join('');
 return '<div class="rows">'+cards+'</div>'
}
function searchBox(){
 return '<div class="search">'+ic('Search',21)+'<input type="search" id="query" placeholder="搜尋商品、商店或附註" aria-label="搜尋商品、商店或附註" value="'+esc(term[tab])+'"></div>'
}
function home(){
 const title=(date===today()?'今天 ':date.slice(0,4)!==today().slice(0,4)?date.slice(0,4)+' 年 ':'')+showDay(date);
 return '<div class="columns"><section>'+
 '<div class="bar day homeDate">'+homeDateButton(title)+quickBudget()+'</div>'+
 summary()+'<div id="periodRecords"></div>'+
 '<div class="bar priorTitle"><h2>歷史商品</h2>'+button('catalog','查看全部','link')+'</div>'+
 '<div class="historyTools">'+searchBox()+tabs('filter',[[0,'全部'],[1,'已購買'],[2,'未購買']],filter)+'</div>'+
 '<div id="historyResults"></div></section><aside class="desktop"><div class="panel">'+calendar()+'</div></aside></div>'
}
// Update the lists in place so IME composition, caret and the budget draft survive typing.
function updateHomeLists(keepPosition=false){
 const tools=$('.historyTools'),before=tools.getBoundingClientRect().top;
 const rows=data.records.filter(r=>match(r,term[0])&&(!filter||r.bought===(filter===1)));
 const shown=rows.filter(r=>inHome(r.at.slice(0,10))).sort(recent);
 const seen=new Set(shown.map(key));
 const prior=groups(rows.filter(r=>!seen.has(key(r))));
 $('#periodRecords').innerHTML=shown.length?homeRows(shown):'<div class="quiet">'+
   (term[0]||filter?'沒有符合的紀錄':date===homeEnd?'當天還沒有紀錄':'這段期間沒有紀錄')+'</div>';
 $('#historyResults').innerHTML=catalog(prior);
 let subtotal=$('.homeDate>small');
 if(term[0]){
   if(!subtotal){subtotal=document.createElement('small');$('.homeDate').appendChild(subtotal)}
   subtotal.textContent='搜尋小計 '+money(sum(shown.filter(r=>r.bought)))
 }else if(subtotal)subtotal.remove();
 for(const btn of tools.querySelectorAll('[data-act=filter]')){
   const active=Number(btn.dataset.id)===filter;
   btn.classList.toggle('on',active);btn.setAttribute('aria-pressed',String(active))
 }
 if(keepPosition){
   const box=tools.getBoundingClientRect();
   if(before<innerHeight&&before+box.height>0&&(scrollY>0||box.bottom>innerHeight-78))
     window.scrollBy(0,box.top-before)
 }
}

function actions(id){let r=data.records.find(x=>x.id===id);if(!r)return;
 box('商品操作','<div class="book">'+(r.photo?rowPhotos(r):thumbnail(r))+'<div class="grow"><b>'+esc(r.name)+'</b><small>'+datestr(r)+' · '+money(total(r))+'</small></div></div><div class="menu">'+button('edit',ic('Pencil')+'編輯紀錄','',id)+button('again',ic('Copy')+'再記一筆','',id)+button('askDelete',ic('Trash2')+'刪除紀錄','bad',id)+'</div>')}
function askDelete(id){let r=data.records.find(v=>v.id===id);confirmBox('刪除這筆紀錄？',esc(r.name)+' · '+datestr(r)+'<br>'+esc(r.shop)+' '+money(total(r))+'<br><br>'+(r.bought?'刪除後，當日支出為 '+money(ledger(data.records.filter(v=>v.id!==id),r.at.slice(0,10),r.at.slice(0,10)).spent)+'。':'這筆紀錄未計入支出。')+'其他紀錄會保留。','delete','確認刪除',id)}

function field(label,n,v,ph,attrs=''){return '<label class="field">'+label+'<input name="'+n+'" value="'+esc(v)+'" placeholder="'+esc(ph)+'" '+attrs+'></label>'}
function editor(id,copy=false){
 const r=data.records.find(x=>x.id===id),newDay=tab===0&&!inHome(today())?homeEnd:today(),a=(!copy&&r?.at)||newDay+now().slice(10);
 const val=copy?{...r,qty:1,bought:false,note:''}:r||{name:term[tab].trim().slice(0,80),price:null,spec:'',shop:'',place:'',note:'',qty:1,bought:false,photo:''};
 editing={id:copy?'':id,photos:pictures(val),busy:false};

 box((r&&!copy?'編輯':'新增')+'紀錄','<form id="entry" autocomplete="off">'+
 '<div class="media"><div id="preview"></div><div class="mediaControls">'+
 '<label class="stamp">'+ic('CalendarDays',18)+'<input aria-label="日期" type="date" name="date" min="1000-01-01" max="9999-12-31" required value="'+a.slice(0,10)+'"></label><label class="stamp">'+ic('Clock3',18)+'<input aria-label="時間" type="time" name="time" value="'+a.slice(11)+'"></label></div></div>'+
 '<input type="file" id="cam" hidden accept="image/*" capture="environment"><input type="file" id="album" multiple hidden accept="image/*"><div id="meta" role="status" aria-live="polite"></div>'+
 '<div class="fields">'+field('商品名稱','product',val.name,'例：牧場鮮奶','required maxlength="80"')+field('規格','spec',val.spec,'例：936 mL','maxlength="60"')+
 priceControl(val)+
 '<div class="field">數量<div class="step">'+ib('less','Minus','減少數量')+'<input name="qty" aria-label="數量" inputmode="numeric" maxlength="4" required value="'+val.qty+'">'+ib('more','Plus','增加數量')+'</div></div>'+
 ratePanel()+field('商店','shop',val.shop,'例：全聯中壢店','maxlength="80"')+field('地點','place',val.place,'例：中壢區','maxlength="160"')+'</div>'+
 field('附註','note',val.note,'例：第二瓶同價','maxlength="1000"')+
 '<div class="bar cost"><label><input type="checkbox" name="bought" '+(val.bought?'checked':'')+'> 已購買</label><strong id="cost"></strong></div>'+
 '<div class="actions">'+(r&&!copy?ib('askDelete','Trash2','刪除紀錄',id,'bad'):button('close','取消','muted'))+'<button type="submit" class="save">'+(r&&!copy?'儲存變更':'儲存紀錄')+'</button></div></form>','entry');
 let form=$('#entry'),f=form.elements;form.querySelectorAll('.stamp').forEach(label=>{let inp=label.querySelector('input');label.onclick=e=>{if(e.target===inp&&inp.type==='time')return;if(inp.showPicker){try{inp.showPicker();e.preventDefault()}catch{inp.focus()}}else inp.focus()}});form.querySelectorAll('#cam,#album').forEach(el=>el.onchange=e=>appendPhotos(e,form));
 preview();const amountForRecord=attachFx(form,val,copy);setupSuggestions(form);

 form.onsubmit=async e=>{e.preventDefault();if(!editing||editing.busy)return;
 const price=cents(f.price.value.trim()),qty=Number(f.qty.value);if(!f.product.value.trim())return notice('請輸入商品名稱');if(!Number.isFinite(price))return notice('單價請填 0 以上的數字，最多兩位小數');if(!Number.isInteger(qty)||qty<1||qty>9999)return notice('數量請填 1 到 9999 的整數');
 const amount=amountForRecord(price,qty);if(!amount){f.rate.focus();return notice('請等待匯率查詢，或手動填入匯率')}if(amount.invalid)return notice('折合新臺幣金額過大');
 const rec={id:editing.id||uid(),at:f.date.value+(f.time.value?'T'+f.time.value.slice(0,5):''),name:f.product.value.trim(),spec:f.spec.value.trim(),qty,...amount,shop:f.shop.value.trim(),place:f.place.value.trim(),note:f.note.value.trim(),photo:editing.photos[0]||'',extraPhotos:editing.photos.slice(1),bought:f.bought.checked};
 let v={...data,records:[rec,...data.records.filter(x=>x.id!==rec.id)]};
 if(!validBackup(v))return notice('請檢查日期、時間、數量和金額');
 form.querySelector('.save').disabled=true;if(await commit(v)){closeBox();selected.clear();if(tab===0&&r&&!copy&&!inHome(r.at.slice(0,10))){update();notice('已儲存變更');return}if(tab===0){const savedDay=rec.at.slice(0,10);if(!inHome(savedDay)){date=homeEnd=savedDay;month=date.slice(0,7);syncAccount(date,homeEnd)}filter=0;term[0]=''}else if(tab===1){term[1]=rec.name;detail=null}render();notice('已儲存至我的帳本')}else form.querySelector('.save').disabled=false};

}
// Keep the first image in the original field for old backups and web compatibility.
function pictures(r){return r.photo?[r.photo,...(r.extraPhotos||[])]:[]}
function mosaic(images){
 const tiles=images.length>4?[...images.slice(0,3),images[images.length-1]]:images;
 return '<span class="mosaic tiles'+tiles.length+'">'+tiles.map((url,i)=>
   '<span class="tile"><img decoding="async" alt="" src="'+url+'">'+
   (i===3&&images.length>4?'<b>+'+(images.length-4)+'</b>':'')+'</span>').join('')+'</span>';
}
function rowPhotos(r){
 const images=pictures(r);
 return images.length?button('showPhotos',mosaic(images),'thumb rowPhotos',r.id,'瀏覽'+r.name+'的 '+images.length+' 張照片'):'';
}
function preview(){
 const photos=editing.photos,frame=$('#preview'),count=photos.length;
 frame.classList.toggle('filled',!!count);
 frame.setAttribute('role','group');
 frame.setAttribute('aria-label',count?'商品照片預覽':'加入商品照片');
 const size=count?21:30;
 frame.innerHTML=(count?button('showPhotos',mosaic(photos),'photoGrid','','瀏覽 '+count+' 張照片'):'')+
    button('cam',ic('Camera',size),'photoSource','',count?'加拍照片':'拍照')+
    button('album',ic('Images',size),'photoSource','',count?'從相簿追加照片':'從相簿選擇');
 for(const b of frame.querySelectorAll("button"))b.disabled=!!editing.busy;
 frame.setAttribute("aria-busy",String(!!editing.busy));
}
function photoMessage(text,kind=''){
 const meta=$('#meta');
 if(!meta)return;
 meta.dataset.kind=kind;
 meta.textContent=text;
}
function endPhotoJob(){if(editing)editing.busy=false}
function choosePhotos(source){
 if(editing&&!editing.busy)$('#'+source).click()
}
async function appendPhotos(event,form){
 const files=Array.from(event.target.files||[]),state=editing;
 event.target.value='';
 if(!state||state.busy||!files.length)return;
 const f=form.elements,at=f.date.value+'T'+f.time.value,place=f.place.value;
 let added=0,failed=0,info=[];
 state.busy=true;form.querySelector('.save').disabled=true;preview();
 try{
   for(const file of files){
     if(editing!==state)return;
     photoMessage('正在讀取照片 '+(added+failed+1)+' / '+files.length,'busy');
     let src;
     try{
       src=URL.createObjectURL(file);
       const image=await jpeg(src);
       if(editing!==state)return;
       if(!state.photos.length){
         let item={};
         try{item=metadata(await file.slice(0,4194304).arrayBuffer())||{}}catch{}
         if(editing!==state)return;
         if(item.at&&at===f.date.value+'T'+f.time.value){
           f.date.value=item.at.slice(0,10);f.time.value=item.at.slice(11);f.date.dispatchEvent(new Event('change'));info.push('拍攝時間')
         }
         if(item.place&&!place&&!f.place.value){f.place.value=item.place;info.push('GPS 座標')}
       }
       state.photos.push(image);added++;preview()
     }catch{failed++}finally{if(src)URL.revokeObjectURL(src)}
   }
   if(editing===state)photoMessage('已加入 '+added+' 張，共 '+state.photos.length+' 張'+(info.length?' · 已帶入'+info.join('和'):'')+(failed?' · '+failed+' 張無法讀取，請改用 JPG 或 PNG':''),failed?'error':'success')
 }finally{if(editing===state){endPhotoJob();form.querySelector('.save').disabled=false;preview();modal.scrollTop=0}}
}
let photoViewer=null;
function browsePhotos(id){
 const record=id?data.records.find(r=>r.id===id):null;
 const state=id?null:editing;
 if(photoViewer||state?.busy||(!record&&!state))return;
 const photos=state?state.photos:pictures(record);
 if(!photos.length)return;
 const viewer=document.createElement('dialog');
 photoViewer=viewer;
 viewer.className='photoViewer';
 viewer.setAttribute('aria-label','商品照片');
 viewer.innerHTML='<div class="viewBar">'+ib('dismiss','X','關閉照片')+
   '<b aria-live="polite"></b>'+(state?ib('discard','Trash2','移除這張照片'):'<span></span>')+'</div>'+
   '<div class="photoStage"><img alt="商品照片"></div>'+
   '<div class="viewSteps">'+ib('previous','ChevronLeft','上一張')+ib('next','ChevronRight','下一張')+'</div>'+
   '<div class="viewAsk" hidden><strong>移除這張照片？</strong>'+button('keep','取消','muted')+button('confirmRemove','移除','danger')+'</div>';
 document.body.appendChild(viewer);
 const el=s=>viewer.querySelector(s),stage=el('.photoStage'),ask=el('.viewAsk');
 let index=0,origin=null;
 function draw(){
   ask.hidden=true;
   el('img').src=photos[index];
   el('img').alt='第 '+(index+1)+' 張商品照片';
   el('b').textContent=(index+1)+' / '+photos.length;
   el('[data-act=previous]').disabled=index===0;
   el('[data-act=next]').disabled=index===photos.length-1;
   el('.viewSteps').hidden=photos.length===1;
 }
 function step(delta){
   if(!ask.hidden)return;
   const next=index+delta;
   if(next<0||next>=photos.length)return;
   index=next;draw();
 }
 function close(){
   viewer.close();viewer.remove();photoViewer=null;
 }
 viewer.dismiss=()=>{if(!ask.hidden)ask.hidden=true;else close()};
 viewer.oncancel=e=>{e.preventDefault();viewer.dismiss()};
 viewer.onkeydown=e=>{
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
 };
 viewer.onclick=e=>{
   e.stopPropagation();
   const action=e.target.closest('button')?.dataset.act;
   if(action==='dismiss')return viewer.dismiss();
   if(action==='previous'||action==='next')return step(action==='next'?1:-1);
   if(!state||editing!==state)return;
   if(action==='discard'){ask.hidden=false;el('[data-act=keep]').focus()}
   if(action==='keep')ask.hidden=true;
   if(action==='confirmRemove'&&!ask.hidden){
     photos.splice(index,1);preview();
     photoMessage(photos.length?'已移除 1 張，共 '+photos.length+' 張':'已移除全部照片');
     if(!photos.length)return close();
     index=Math.min(index,photos.length-1);draw();
   }
 };
 stage.onpointerdown=e=>{
   if(!e.isPrimary){origin=null;return}
   origin=[e.clientX,e.clientY];stage.setPointerCapture(e.pointerId);
 };
 stage.onpointercancel=()=>{origin=null};
 stage.onpointerup=e=>{
   if(!origin)return;
   const dx=e.clientX-origin[0],dy=e.clientY-origin[1];origin=null;
   if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.4)step(dx<0?1:-1);
 };
 draw();viewer.showModal();
}
function candidates(){return groups(data.records).filter(g=>g.some(r=>match(r,term[1])))}
function compare(){
 let gs=candidates();if(catalogVisible()&&oldestFirst)gs.reverse();const u=basis(gs),count=selected.size;
 return '<div class="bar day"><b>候選商品 · '+gs.length+' 款</b>'+(count?button('clear','清除已選 '+count+' 件','link'):'<small>點商品看歷史，勾選可比價</small>')+'</div>'+
 (gs.length?'<div class="rows">'+gs.map(g=>{let r=g[0],on=selected.has(key(r)),v=u?unitTwd(r)/measure(r.spec)[1]:unitTwd(r);
 return '<div data-row="'+r.id+'" class="row candidate '+(on?'selected':'')+'"><label class="tick"><input aria-label="勾選 '+esc(r.name+' '+r.spec)+'" type="checkbox" data-pick="'+r.id+'" '+(on?'checked':'')+'></label>'+button('single','<span class="grow"><strong>'+esc(r.name)+'</strong><small>'+esc([r.spec,r.fx?foreign(r.fx.code,r.fx.original):money(r.price),g.length+' 筆'].filter(Boolean).join(' · '))+'</small></span><span class="amount">'+money(v,!!u)+'<small>'+(u?'每'+u:'最近單價')+'</small></span>','item',r.id)+ib('group','EllipsisVertical','查看商品紀錄',r.id,'more')+'</div>'}).join('')+'</div>':blank('找不到商品','new','新增紀錄'))+
 '<div class="sticky"><button class="compare full" data-act="compare" '+(!count?'disabled':'')+'>'+ic('ChartSpline')+'一起比價（'+count+'）</button></div>'
}
function groupBox(id){let r=data.records.find(x=>x.id===id),g=groups(data.records).find(g=>key(g[0])===key(r));if(g.length===1)return actions(id);
 box(esc(r.name)+' · 選擇紀錄','<div class="rows">'+g.map(v=>button('actions','<span>'+datestr(v)+'<small>'+esc(v.shop)+'</small></span><b>'+money(v.price)+'</b>','bar full',v.id)).join('')+'</div>')}
function showHistory(keys){detail=groups(data.records).filter(g=>keys.has(key(g[0])));if(!detail.length){detail=null;return}unit=detail.length>1;render()}
const colors=['#13725b','#b96b06','#436e9f','#924e7f','#755b39','#49808c','#83443c','#675cb0'];
function historyPanel(){
 let gs=detail,u=basis(gs),multi=gs.length>1;let all=[...new Set(gs.flat().map(r=>r.at))].sort();
 let dates=all.length?all:[now()];const v=r=>unit&&u?unitTwd(r)/measure(r.spec)[1]:unitTwd(r),tag=unit&&u?'每'+u+'價格':'單價';
 const vals=gs.flat().map(v),low=Math.min(...vals),high=Math.max(...vals),gap=Math.max(100,(high-low)*.16),lo=Math.max(0,low-gap),hi=high+gap;
 const x=i=>dates.length===1?192:50+i*290/(dates.length-1),y=p=>159-(p-lo)*134/(hi-lo);
 let graph='<svg class="plot" role="img" aria-label="歷史價格折線圖" viewBox="0 0 360 197">';
 for(let i=0;i<=4;i++){let n=lo+(hi-lo)*i/4;graph+='<path d="M50 '+y(n)+'H344"/><text x="44" text-anchor="end" y="'+(y(n)+4)+'">'+Number((n/100).toFixed(1))+'</text>'}
 let labels=new Set(Array.from({length:5},(_,k)=>Math.round((dates.length-1)*k/4)));dates.forEach((d,i)=>{if(labels.has(i))graph+='<text x="'+x(i)+'" text-anchor="middle" y="182">'+md(d)+'</text>'});
 gs.forEach((g,i)=>{let col=colors[multi?i%colors.length:1];let pts=[...g].reverse().map(r=>[x(dates.indexOf(r.at)),y(v(r))]);graph+='<polyline stroke="'+col+'" points="'+pts.map(p=>p.join(',')).join(' ')+'"/>'+pts.map(([a,b])=>'<circle cx="'+a+'" cy="'+b+'" r="3.6" fill="'+col+'"/>').join('')});
 graph+='</svg>';let out='<div class="bar day"><b>'+esc(multi?tag+'（新臺幣）':gs[0][0].name+' '+gs[0][0].spec)+'</b>'+(u?button('unit',unit?'切換原價':'每'+u+'比價','smallbutton'):'<small>原始單價</small>')+'</div>';
 if(!u&&multi)out+='<p class="hint">規格單位不一致或不完整，以下顯示原始單價。</p>';
 out+='<div class="columns"><section class="panel">'+graph+'<input type="range" min="0" max="'+(dates.length-1)+'" value="'+(dates.length-1)+'" aria-label="查看歷史時間" id="slider"><div class="bar"><small>'+md(dates[0])+'</small><small>'+md(dates[dates.length-1])+'</small></div></section><section id="readout"></section></div>';
 function read(i){let t=dates[i],html='<div class="bar read"><b>'+t.replace('T',' ')+'</b><small>'+tag+'</small></div>';
 gs.forEach((g,j)=>{let rs=g.filter(r=>r.at<=t),r=rs[0],prev=rs[1],dif=prev?v(r)-v(prev):0;
 html+='<div class="series"><i style="background:'+colors[multi?j%colors.length:1]+'"></i><div class="grow"><b>'+esc(g[0].name)+'</b><small>'+esc([g[0].spec,r?.shop,r?md(r.at):'尚無紀錄'].filter(Boolean).join(' · '))+'</small></div><strong>'+(r?money(v(r),unit&&!!u):'—')+'</strong></div>';
 if(!multi&&prev)html+='<div class="bar read">上次價格<b>'+money(v(prev))+'</b></div><div class="bar read">本次價差<b class="'+(dif<=0?'good':'bad')+'">'+(dif===0?'持平':(dif<0?'便宜 ':'貴 ')+money(Math.abs(dif)))+'</b></div>'});
 $('#readout').innerHTML=html}
 queueMicrotask(()=>{let el=$('#slider');if(!el)return;read(+el.value);el.oninput=()=>read(+el.value)});
 return out+'<div class="bar day"><h2>價格紀錄</h2><small>共 '+gs.flat().length+' 筆</small></div><div class="rows">'+gs.flat().sort(recent).map(r=>item(r,true)).join('')+'</div>'
}

function priceBack(){
 if(photoViewer){photoViewer.dismiss();return true}
 if(modal.open){if(modal.querySelector('[aria-expanded=true]'))document.activeElement.blur();else closeBox();return true}
 if(detail){detail=null;render();return true}
 if(term[tab]){term[tab]='';selected.clear();render();return true}
 if(tab!==0){tab=0;render();return true}
 return false
}
function account(){
 let [a,b]=range,budget=data.budgets[range.join('/')],q=term[2],{rows,spent,amount}=ledger(data.records,a,b,q),remaining=(budget??0)-spent;
 let bs=balances(ledger(data.records,a,b).rows,a,b,budget);
 let limit=Math.max(100,...bs.map(o=>Math.abs(o.balance))),n=bs.length;
 let chart='<svg class="plot" viewBox="0 0 364 230" role="img" aria-label="期間預算餘額，零線置中">';
 for(let i=-2;i<=2;i++){let y=106-i*44;chart+='<path d="M54 '+y+'H358" class="'+(!i?'zero':'')+'"/><text x="48" y="'+(y+4)+'" text-anchor="end">'+(i*limit/200).toLocaleString('zh-TW',{notation:'compact',maximumFractionDigits:1})+'</text>'}
 bs.forEach((o,i)=>{let x=54+304*(i+.5)/n,h=Math.abs(o.balance)*88/limit;chart+='<rect x="'+(x-88/n)+'" y="'+(o.balance>=0?106-h:106)+'" width="'+176/n+'" height="'+h+'" rx="3" fill="'+(o.balance>=0?'#278068':'#bf5144')+'"><title>'+o.end+' '+money(o.balance)+'</title></rect>';if(n<=7||i%2===0)chart+='<text x="'+x+'" y="219" text-anchor="middle">'+md(o.end)+'</text>'});
 chart+='</svg>';return tabs('range',[['7','近 7 天'],['month','本月'],['custom','自訂']],preset)+
 '<div class="bar day">'+button('rangeEdit',ic('CalendarRange')+a.replaceAll('-','/')+' – '+b.slice(a.slice(0,4)===b.slice(0,4)?5:0).replaceAll('-','/'),'link')+'<small>新台幣</small></div>'+
 '<div class="columns"><section class="panel">'+(budget==null?'<div class="blank">'+ic('Wallet',36)+'<p>可在首頁為這段期間設定預算</p>'+button('goHomeRange','前往首頁','muted')+'</div>':'<b>預算餘額</b>'+chart+'<small>綠色為剩餘預算，紅色為超支金額。</small>')+'</section><section>'+
 '<div class="bar read">期間預算<b>'+(budget==null?'未設定':money(budget))+'</b></div><div class="bar read">累計支出<b>'+money(spent)+'</b></div>'+
 (budget==null?'':'<div class="bar read">'+(remaining<0?'超支金額':'剩餘預算')+'<strong class="'+(remaining<0?'bad':'good')+'">'+money(Math.abs(remaining))+'</strong></div>')+
 (q?'<div class="bar read">搜尋小計<b>'+money(amount)+'</b></div>':'')+
 button('ledgerDays','按日期查看明細','muted full cross')+'</section></div>'+
 (q?'<h2 class="day">符合的消費紀錄</h2><div class="rows">'+(rows.length?rows.map(r=>item(r,true)).join(''):blank('沒有符合的消費'))+'</div>':'')
}
function periodBox(forHome){
 const initial=forHome?[date,homeEnd]:range;
 box('選擇期間','<form id="periodForm"><div class="fields dates">'+['開始日期','結束日期'].map((s,i)=>'<label class="field">'+s+'<div class="dateField"><input type="text" name="d'+i+'" inputmode="numeric" placeholder="YYYYMMDD" value="'+initial[i].replaceAll('-','/')+'">'+ib('pickrange','CalendarDays',s,i)+'<input aria-label="'+s+'日曆" type="date" class="native" value="'+initial[i]+'"></div></label>').join('')+'</div>'+

 '<div class="actions">'+button('close','取消','muted')+'<button class="save">'+'套用期間'+'</button></div></form>');
 let form=$('#periodForm'),f=form.elements;function parse(s){let m=s.trim().match(/^(\d{4})[-/]?(\d{1,2})[-/]?(\d{1,2})$/);return m?m[1]+'-'+pad(+m[2])+'-'+pad(+m[3]):''}
 function get(){return [parse(f.d0.value),parse(f.d1.value)]}

 [...form.querySelectorAll('.native')].forEach((el,i)=>{el.onchange=()=>{if(el.value)f['d'+i].value=stampDay(el.value)};f['d'+i].oninput=()=>{el.value=parse(f['d'+i].value)}});
 form.onsubmit=async e=>{e.preventDefault();let [a,b]=get();if(!validDay(a)||!validDay(b)||b<a)return notice('請檢查起訖日期，可輸入 20261215');

 if(forHome)return applyHome(a,b);preset='custom';range=[a,b];closeBox();render()}
}
function daysBox(){let rows=ledger(data.records,...range,term[2]).rows;let days=[...new Set(rows.map(r=>r.at.slice(0,10)))];box('消費明細',days.length?'<div class="menu">'+days.map(d=>button('toHome',d+'<b>'+money(sum(rows.filter(r=>r.at.startsWith(d))))+'</b>','bar',d)).join('')+'</div>':blank('這段期間沒有消費'))}
async function saveFile(){
 const name='PriceSlider-'+today()+'.json',file=new File([JSON.stringify(data)],name,{type:'application/json'});
 if(isAppleMobile()&&navigator.canShare?.({files:[file]})){
   try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}
 }
 const url=URL.createObjectURL(file),a=document.createElement('a');
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
$('#restore').onchange=async e=>{let file=e.target.files[0];e.target.value='';if(!file)return;try{backup=JSON.parse(await file.text());if(!validBackup(backup))throw Error();confirmBox('還原備份？','將以備份中的 '+backup.records.length+' 筆紀錄和預算取代目前的個人帳本，建議先匯出現有資料。','restore','還原')}catch{backup=null;notice('備份格式不正確')}}
let press=null,blockUntil=0;
function stop(){clearTimeout(press?.timer);press=null}
document.addEventListener('pointerdown',e=>{stop();let row=e.target.closest('[data-row]');if(!row||e.button!==0||e.target.closest('label,.more'))return;
 let {clientX:x,clientY:y}=e;press={x,y,timer:setTimeout(()=>{blockUntil=Date.now()+650;let id=row.dataset.row;row.classList.contains('candidate')?groupBox(id):actions(id);stop()},550)}});
document.addEventListener('pointermove',e=>{if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)stop()});
for(let a of ['pointerup','pointercancel','scroll'])document.addEventListener(a,stop,true);
document.addEventListener('contextmenu',e=>{if(e.target.closest('[data-row]'))e.preventDefault()});
document.addEventListener('input',e=>{if(e.target.id==='query'){term[tab]=e.target.value;if(tab===0)return updateHomeLists(true);if(tab===1)selected.clear();update()}});
document.addEventListener('change',e=>{if(e.target.dataset.pick){let r=data.records.find(r=>r.id===e.target.dataset.pick),k=key(r);selected.has(k)?selected.delete(k):selected.add(k);update()}});
modal.addEventListener('cancel',()=>{endPhotoJob();editing=null});
document.addEventListener('click',async e=>{
 if(Date.now()<blockUntil&&e.target.closest('[data-row]'))return;
 let b=e.target.closest('[data-act]');if(!b)return;let {act:a,id}=b.dataset;
 switch(a){
 case 'tab':switchTab(+id);break;
 case 'menu':toolsMenu();break;
 case 'installGuide':closeBox();openInstallGuide(false);break;
 case 'profiles':profilesBox();break;
 case 'openProfile':followProfile(e,b);break;
 case 'close':closeBox();break;

 case 'help':box('操作與備份',installManual()+'<p>單價左側可選幣別。外幣按消費日期查 Frankfurter 每日參考匯率，無當日報價時取前 10 天內最近一筆。可手填實際匯率。帳本會保留原幣、匯率和換算結果，支出與比價都以新臺幣顯示。</p><p>查詢只傳送幣別和日期範圍。左右滑動或點底部分頁可切換首頁、比價和記帳。</p><p>點首頁的日曆，點一天或拖曳選取連續多日，放開即可套用。跨月可用「起訖日期」，也能拖到月份箭頭停留後繼續選取。按「已設預算」可切換到先前設定的日期。</p><p>在錢袋輸入所選日期的總預算，點勾號儲存。清空後按勾號即可移除。單日和各段期間分開保存，餘額只扣除選取範圍內已購買的金額。按餘額可查看記帳圖表。</p><p>在首頁「歷史商品」點「查看全部」，可依每款商品的最近紀錄切換「新到舊」或「舊到新」。點首頁「＋」新增紀錄。照片框左半拍照，右半選相簿。可分批追加多張，點組圖後左右滑動瀏覽。編輯時可在單張畫面移除照片，儲存後生效。右側上方選日期，下方調整時間。輸入商品名稱、規格或商店的關鍵字後，可在欄位下方左右滑動並點選符合的建議。點歷史商品可看比價，點右側鉛筆可編輯該筆紀錄。長按商品可再記一筆或刪除。比價頁單點看歷史，勾選多款後一起比價。規格可填 936 mL、1 L、500 g 或 10 入。</p><p>從 Android 或網頁版轉移時，先在原裝置匯出我的帳本，再在 App 的帳本選單選「從備份還原」。還原會取代目前的資料，請先備份。</p><p>備份含照片、地點與帳目，請存放在私人資料夾。若出現分享選單，可選「儲存到檔案」。</p>');break;
 case 'export':saveFile();break;
 case 'import':$('#restore').click();break;
 case 'restore':if(backup&&await commit(backup)){backup=null;await resetBook();notice('已還原帳本')}break;
 case 'new':editor('');break;
 case 'edit':editor(id);break;
 case 'again':editor(id,true);break;
 case 'actions':actions(id);break;
 case 'group':groupBox(id);break;
 case 'askDelete':askDelete(id);break;
 case 'delete':if(await commit({...data,records:data.records.filter(r=>r.id!==id)})){selected.clear();detail=null;closeBox();render(false);notice('已刪除一筆紀錄')}break;
 case 'cam':case 'album':choosePhotos(a);break;
 case 'showPhotos':browsePhotos(id);break;
 case 'less':case 'more':{let el=$('#entry').elements.qty;el.value=Math.min(9999,Math.max(1,(Number(el.value)||0)+(a==='less'?-1:1)));el.dispatchEvent(new Event('input',{bubbles:true}));break}
 case 'sortList':toggleOrder(b);break;
 case 'filter':filter=+id;updateHomeLists(true);break;
 case 'date':month=date.slice(0,7);dateDialog();break;
 case 'month':month=id;if(modal.open)dateDialog();else update();break;
 case 'toHome':term[0]=term[2];tab=0;filter=1;
 case 'dateSet':applyHome(id);break;
 case 'savedPeriods':savedPeriods();break;
 case 'openSaved':applyHome(...id.split('/'));break;
 case 'manualDates':periodBox(true);break;
 case 'find':term[1]=term[0];selected.clear();tab=1;render();break;
 case 'clear':selected.clear();update();break;
 case 'single':showHistory(new Set([key(data.records.find(r=>r.id===id))]));break;
 case 'compare':if(selected.size)showHistory(selected);break;
 case 'unit':unit=!unit;update();break;
 case 'back':detail=null;render();break;
 case 'range':if(id==='custom')periodBox(false);else{preset=id;range=period(id);update()}break;
 case 'rangeEdit':periodBox(false);break;
 case 'pickrange':{let el=b.nextElementSibling;try{el.showPicker()}catch{el.focus();el.click()}break}
 case 'goHomeRange':term[0]='';filter=0;applyHome(...range);$('.dayBudget input').focus();break;
 case 'homeBudget':if(data.budgets[homeKey()]==null){$('.dayBudget input').focus()}else{tab=2;term[2]='';syncAccount(date,homeEnd);render()}break;
 case 'catalog':viewingCatalog=true;selected.clear();term[1]=term[0];tab=1;detail=null;render();break;
 case 'prior':{let r=data.records.find(v=>v.id===id);if(!r)break;tab=1;selected.clear();term[1]=r.name;showHistory(new Set([key(r)]));break}
 case 'ledgerDays':daysBox();break
 }
});
(async()=>{try{db=await openDB();await resetBook();startPWA();}catch(e){console.error(e);app.innerHTML='<p>無法開啟本機帳本，請允許網站儲存資料並確認空間足夠，再重新整理。</p>'}})();


// The build fills in the two fixed profile URLs from the profile allowlist.
function profilesBox(){
 const linked='<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true"><rect width="24" height="24" rx="4" fill="#0a66c2"/><path fill="#fff" d="M4.2 9h3.3v11H4.2zM9.8 9H13v1.5h.05a3.65 3.65 0 0 1 3.3-1.79c3.43 0 4.07 2.17 4.07 5V20H17v-5.6c0-1.34-.03-3-1.84-3-1.86 0-2.13 1.44-2.13 2.9V20H9.8z"/><circle fill="white" cx="5.85" cy="5.56" r="1.96"/></svg>';
 const github='<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true" fill="#20252b"><path d="M12 .6a11.7 11.7 0 0 0-3.7 22.8c.59.1.8-.26.8-.57v-2.18c-3.26.7-3.95-1.39-3.95-1.39-.53-1.35-1.3-1.71-1.3-1.71-1.06-.73.08-.71.08-.71 1.17.08 1.79 1.2 1.79 1.2 1.05 1.8 2.75 1.28 3.42.98.1-.76.4-1.28.74-1.57-2.61-.29-5.35-1.3-5.35-5.8 0-1.29.46-2.34 1.21-3.16-.12-.3-.52-1.5.12-3.11 0 0 .99-.32 3.23 1.2a11.1 11.1 0 0 1 5.86 0c2.24-1.52 3.22-1.2 3.22-1.2.65 1.61.25 2.81.13 3.11.75.82 1.2 1.87 1.2 3.16 0 4.51-2.75 5.5-5.36 5.8.42.36.8 1.08.8 2.17v3.21c0 .32.21.68.81.57A11.7 11.7 0 0 0 12 .6Z"/></svg>';
 const arrow='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 18 18 6M7 6h11v11"/></svg>';
 const profile=(url,icon,name,handle)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer" data-act="openProfile">'+icon+'<span><strong>'+name+'</strong><small>'+handle+'</small></span>'+arrow+'</a>';
 box('開發者','<div class="profileLinks">'+profile('https://www.linkedin.com/in/yihsuan-huang-923a05310/',linked,'LinkedIn','Yi-Hsuan Huang')+profile('https://github.com/slider60213',github,'GitHub','@slider60213')+'</div>','profileDialog')
}
function followProfile(event,link){
 setTimeout(()=>{if(modal.classList.contains('profileDialog'))closeBox()},0);

}

// Catalog ordering never mutates records, comparison charts or the home preview.
let viewingCatalog=false;
const catalogVisible=()=>viewingCatalog&&tab===1&&!detail;
let oldestFirst=false;
const listPreference='price-slider.list.oldest:'+priceScope;
try{oldestFirst=localStorage.getItem(listPreference)==='1'}catch{}
function orderButton(){
 const label=oldestFirst?'舊到新':'新到舊',next=oldestFirst?'新到舊':'舊到新';
 const paths=oldestFirst?'M4 5h4M4 12h7M4 19h10M18 20V4m-4 4 4-4 4 4':'M4 5h10M4 12h7M4 19h4M18 4v16m-4-4 4 4 4-4';
 return button('sortList','<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths+'"/></svg><span>'+label+'</span>','orderButton','','依時間排序，'+label+'，點按改為'+next)
}
function toggleOrder(el){
 if(!catalogVisible())return;
 oldestFirst=!oldestFirst;
 try{localStorage.setItem(listPreference,oldestFirst?'1':'0')}catch{}
 const keyboard=el.matches(':focus-visible');
 el.outerHTML=orderButton();
 update();
 if(keyboard)$('.orderButton')?.focus({preventScroll:true})
}

// homeStart is the existing date variable. Both endpoints are inclusive local calendar days.
let homeEnd=date;
const homeKey=()=>date+'/'+homeEnd;
const inHome=d=>d>=date&&d<=homeEnd;
const countDays=(a,b)=>1+(Date.parse(b)-Date.parse(a))/86400000;
const budgetName=()=>date===homeEnd?(date===today()?'本日預算':md(date)+' 預算'):countDays(date,homeEnd)+' 天預算';
const stampDay=d=>d.replaceAll('-','/');
function periodText(a,b){
 const year=a.slice(0,4)!==today().slice(0,4)||a.slice(0,4)!==b.slice(0,4);
 const tag=d=>year?stampDay(d):md(d);
 return a===b?tag(a):tag(a)+' – '+tag(b)
}
function syncAccount(a,b){
 range=[a,b];preset=['7','month'].find(k=>period(k).join('/')===range.join('/'))||'custom'
}
function applyHome(a,b=a){
 if(!validDay(a)||!validDay(b))return;
 [date,homeEnd]=a<=b?[a,b]:[b,a];
 month=date.slice(0,7);syncAccount(date,homeEnd);
 tab=0;detail=null;if(modal.open)closeBox();render();
}
function homeDateButton(title){
 let label,caption;
 if(date===homeEnd){
   label=title;
   const tight=date===today()?'今天 '+md(date):date.slice(0,4)===today().slice(0,4)?showDay(date).replaceAll(' ',''):stampDay(date);
   caption='<span class="wideDate">'+title.replaceAll(' 月 ','月').replace(' 日','日').replace(' 年 ','年')+'</span><span class="tightDate">'+tight+'</span>'
 }else{
   label=stampDay(date)+' 至 '+stampDay(homeEnd)+'，共 '+countDays(date,homeEnd)+' 天';
   caption=periodText(date,homeEnd).length>16?'<span class="twoDates">'+stampDay(date)+'<br>'+stampDay(homeEnd)+'</span>':'<span class="datePair">'+periodText(date,homeEnd)+'</span>'
 }
 return '<button type="button" class="calendarButton" data-act="date" aria-haspopup="dialog" aria-controls="modal" aria-label="選擇日期，'+label+'">'+ic('CalendarDays',21)+caption+ic('ChevronDown',17)+'</button>'
}
function homeRows(shown){
 if(date===homeEnd)return '<div class="rows">'+shown.map(r=>item(r)).join('')+'</div>';
 const perDay=new Map();
 for(const r of shown){const d=r.at.slice(0,10);if(!perDay.has(d))perDay.set(d,[]);perDay.get(d).push(r)}
 return Array.from(perDay,([d,rows])=>'<div class="bar dayGroup"><b>'+periodText(d,d)+'</b><small>'+money(sum(rows.filter(r=>r.bought)))+'</small></div><div class="rows">'+rows.map(r=>item(r)).join('')+'</div>').join('')
}
function savedPeriods(){
 const rows=Object.entries(data.budgets).reverse().map(([k,v])=>button('openSaved','<span>'+periodText(...k.split('/'))+'</span><b>'+money(v)+'</b>','bar',k));
 box('已設預算','<div class="menu savedBudgets">'+rows.join('')+'</div>')
}
function rangeCaption(a,b){
 return periodText(a,b)+(a===b?'　單日':'　共 '+countDays(a,b)+' 天')
}
function calendarContent(m,a,b){
 const first=m+'-01',offset=new Date(first+'T12:00').getDay();
 const prev=plus(first,-1).slice(0,7),next=plus(first,32).slice(0,7);
 const spent=new Set(data.records.filter(r=>r.bought).map(r=>r.at.slice(0,10)));
 let days='';
 for(let i=0;i<42;i++){
   const d=plus(first,i-offset);
   if(!validDay(d)){days+='<i></i>';continue}
   days+=button('dateSet',Number(d.slice(-2)),dayStyle(d,a,b)+(d.slice(0,7)!==m?' adjacent':'')+(spent.has(d)?' spent':'')+(d===today()?' today':''),d,d)
 }
 return '<div class="bar">'+(m==='1000-01'?'<i></i>':ib('month','ChevronLeft','上個月',prev))+'<b>'+m.slice(0,4)+' 年 '+Number(m.slice(5))+' 月</b>'+(m==='9999-12'?'<i></i>':ib('month','ChevronRight','下個月',next))+'</div><div class="grid7">'+[...'日一二三四五六'].map(w=>'<span>'+w+'</span>').join('')+days+'</div>'
}
function dayStyle(d,a,b){
 return d<a||d>b?'':a===b?'chosen':d===a?'chosen fromDay':d===b?'chosen toDay':'between'
}
function calendar(){
 return '<div class="calendar rangePicker"><div class="selectionLine" role="status">'+rangeCaption(date,homeEnd)+'</div><div class="monthPane">'+calendarContent(month,date,homeEnd)+'</div>'+
 '<div class="bar calnote">'+button('dateSet','回到今天','link',today())+
 (Object.keys(data.budgets).length?button('savedPeriods','已設預算','link'):'')+
 button('manualDates',ic('CalendarRange',17)+'起訖日期','link')+'</div>'+
 '<small class="calHint">點選單日，拖曳選多日<span>圓點代表有消費</span></small></div>'
}
function dateDialog(){box('選擇日期',calendar(),'calendarDialog')}
function attachRangePicker(){
 let drag=null;
 const cell=e=>e.target.closest('.rangePicker .grid7 [data-act=dateSet]');
 const hit=e=>document.elementFromPoint(e.clientX,e.clientY);
 function paint(g){
   const [a,b]=[g.anchor,g.end].sort();
   const line=g.picker.querySelector('.selectionLine');
   line.textContent=rangeCaption(a,b);
   g.picker.querySelectorAll('.grid7 button').forEach(el=>{
     const d=el.dataset.id;
     el.classList.remove('chosen','fromDay','toDay','between');
     const style=dayStyle(d,a,b);if(style)el.classList.add(...style.split(' '))
   });
 }
 function track(e){
   const g=drag;if(!g||e.pointerId!==g.id)return;
   const el=hit(e),inside=el&&g.picker.contains(el);
   const arrow=inside&&el.closest('[data-act=month]');
   if(!arrow||g.arrow!==arrow){
     clearTimeout(g.timer);g.arrow=null;
     if(arrow){
       g.arrow=arrow;
       g.timer=setTimeout(()=>{
         if(drag!==g||!g.picker.isConnected)return;
         const m=arrow.dataset.id;
         g.picker.querySelector('.monthPane').innerHTML=calendarContent(m,...[g.anchor,g.end].sort());
         g.arrow=null
       },480)
     }
   }
   const target=inside&&el.closest('.grid7 [data-act=dateSet]');
   if(target&&g.end!==target.dataset.id){
     g.end=target.dataset.id;paint(g)
   }
 }
 function finish(e,abort){
   const g=drag;if(!g||(e.pointerId!=null&&e.pointerId!==g.id))return;
   if(!abort)track(e);
   clearTimeout(g.timer);drag=null;
   if(!g.picker.isConnected)return;
   if(g.picker.hasPointerCapture(g.id))g.picker.releasePointerCapture(g.id);
   g.picker.classList.remove('dragging');
   if(abort||!g.picker.contains(hit(e))){
     g.picker.querySelector('.monthPane').innerHTML=calendarContent(month,date,homeEnd);
     g.picker.querySelector('.selectionLine').textContent=rangeCaption(date,homeEnd);return
   }
   applyHome(g.anchor,g.end)
 }
 document.addEventListener('contextmenu',e=>{if(cell(e))e.preventDefault()});
 document.addEventListener('pointerdown',e=>{
   const el=cell(e);if(!el||e.button!==0||e.isPrimary===false||drag)return;
   e.preventDefault();
   const picker=el.closest('.rangePicker');
   if(e.isTrusted)picker.setPointerCapture(e.pointerId);
   picker.classList.add('dragging');
   drag={id:e.pointerId,picker,anchor:el.dataset.id,end:el.dataset.id};
   paint(drag)
 });
 document.addEventListener('pointermove',track);
 document.addEventListener('pointerup',e=>finish(e,false));
 document.addEventListener('pointercancel',e=>finish(e,true));
 document.addEventListener('lostpointercapture',e=>{if(e.target===drag?.picker)finish(e,true)});
 window.addEventListener('blur',e=>finish(e,true));
}
attachRangePicker();

function quickBudget(){
 const key=homeKey(),amount=data.budgets[key],name=budgetName();
 const bag='<svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75"><path d="M9 6 6.8 2.8 10 3.6 12 2l2 1.6 3.2-.8L15 6M8 7h8M9 7c-2 1.8-6 6.1-6 10 0 3.2 2.6 4.7 5.5 4.7h7c2.9 0 5.5-1.5 5.5-4.7 0-3.9-4-8.2-6-10"/><path d="M14 12h-3a1.4 1.4 0 0 0 0 2.8h2a1.4 1.4 0 0 1 0 2.8h-3M12 10.6v1.3m0 5.8V19"/></svg>';
 return '<form class="dayBudget" autocomplete="off"><label>'+bag+'<span><small>'+name+'</small><input aria-label="'+name+'（新臺幣）" enterkeyhint="done" inputmode="decimal" name="dayAmount" maxlength="11" placeholder="本日預算" value="'+(amount==null?'':amount/100)+'"></span></label>'+
 '<button type="submit" aria-label="儲存'+name+'" title="儲存'+name+'">'+ic('Check',20)+'</button></form>';
}
function bindQuickBudget(){
 const form=$('.dayBudget');
 if(!form)return;form.dataset.day=homeKey();
 const field=form.elements.dayAmount,d=date,end=homeEnd,key=homeKey(),initial=data.budgets[key],title=budgetName();
 field.placeholder=title;
 function mark(){form.classList.toggle('hasValue',!!field.value);form.classList.toggle('dirty',field.value!==field.defaultValue)}
 mark();
 field.oninput=mark;
 field.onfocus=()=>{field.select()};
 field.onkeydown=e=>{
   if(e.key==='Escape'){e.preventDefault();field.value=field.defaultValue;mark();field.blur()}
 };
 form.onsubmit=async e=>{
   e.preventDefault();if(form.dataset.busy)return;
   const value=field.value.trim(),p=cents(value);
   if(!value&&initial===undefined){field.blur();return}
   if(value&&!Number.isFinite(p)){field.focus();notice('請填入新臺幣金額，最多兩位小數');return}
   const next=value?setBudget(data,d,end,p):{...data,budgets:{...data.budgets}};
   if(!value)delete next.budgets[key];
   form.dataset.busy='1';field.readOnly=true;
   if(await commit(next)){
     if(form.isConnected&&homeKey()===key&&tab===0){
        syncAccount(d,end);field.blur();field.defaultValue=field.value=value?String(p/100):'';mark();update();
        notice(value?title+'已儲存 '+money(p):'已清除'+title)
     }
   }
   delete form.dataset.busy;field.readOnly=false
 }
}

function foreign(code,cents){
 return code+' '+(cents/100).toLocaleString('zh-TW',{maximumFractionDigits:2});
}
function priceControl(val){
 const code=val.fx?.code||'TWD',raw=val.fx?.original??val.price;
 return '<div class="field"><label for="rawPrice">單價</label><div class="priceControl"><label class="currencySelect"><span>'+code+'</span>'+ic('ChevronDown',14)+
 '<select aria-label="幣別" name="currency">'+Object.entries(currencyNames).map(([k,v])=>'<option value="'+k+'" '+(k===code?'selected':'')+'>'+k+' · '+v+'</option>').join('')+
 '</select></label><input id="rawPrice" name="price" inputmode="decimal" placeholder="例：79" maxlength="11" required value="'+(raw===null?'':raw/100)+'"></div></div>'
}
function ratePanel(){
 return '<div id="fxPanel" hidden><div class="fxInputs"><label for="fxRate"></label><input id="fxRate" name="rate" inputmode="decimal" autocomplete="off" maxlength="16" placeholder="輸入匯率"><b>TWD</b>'+
 ib('refreshFx','RotateCcw','重新查詢歷史匯率')+'</div><div class="fxInfo"><small role="status"></small><strong></strong></div></div>'
}
function attachFx(form,val,copy){
 const f=form.elements,code=f.currency,day=f.date,rate=f.rate,panel=form.querySelector('#fxPanel');
 const info=panel.querySelector('small'),converted=panel.querySelector('strong'),badge=form.querySelector('.currencySelect span');
 const state={key:'',token:'',date:'',source:'',timer:0};
 const currentKey=()=>code.value+'|'+day.value;
 function calculate(){
   const p=cents(f.price.value.trim()),q=Number(f.qty.value);
   const value=code.value==='TWD'?p*q:twdCents(p,q,rate.value.trim());
   const valid=Number.isSafeInteger(value)&&q>0&&q<10000;
   converted.textContent=valid?money(value):'';
   form.querySelector('#cost').textContent=f.bought.checked?'支出 '+(valid?money(value):'—'):'只記價格';
 }
 function label(text,warn=false){
   info.textContent=text;info.classList.toggle('fxWarning',warn);calculate()
 }
 function setRate(x,tag){
   rate.value=x.rate;state.date=x.date;state.source=x.source;
   label((x.source==='manual'?'手動匯率':(x.date!==day.value?'採用 '+x.date.replaceAll('-','/'):'當日匯率'))+(tag?' · '+tag:''),x.date!==day.value);
 }
 function refresh(force=false){
   const key=currentKey();
   if(!force&&state.key===key)return calculate();
   const keep=force&&state.key===key&&validRate(rate.value.trim())&&!!state.source;
   clearTimeout(state.timer);state.key=key;state.token=uid();
   const token=state.token,cc=code.value,d=day.value;
   panel.hidden=cc==='TWD';badge.textContent=cc;
   if(!keep){rate.value='';state.date='';state.source=''}
   if(panel.hidden)return calculate();
   panel.querySelector('label').textContent='1 '+cc+' =';
   if(!validDay(d))return label('請選擇有效日期',true);
   if(!force&&!copy&&val.fx&&val.fx.code===cc&&val.at.slice(0,10)===d)return setRate(val.fx,'已儲存');
   if(d>today()||d<'1948-01-01')return label('日期無報價，請輸入匯率',true);
   label('查詢歷史匯率中…');
   const active=()=>form.isConnected&&token===state.token&&key===currentKey();
   function failed(){
     if(active())label(keep?'查詢失敗，保留原匯率':'查無匯率，請手填或重試',true)
   }
   function begin(){
     if(!active())return;
     getRate(cc,d,!!force).then(x=>{
       if(!active())return;
       if(x.code!==cc||!validRate(x.rate)||!validDay(x.date)||x.date>d||x.date<plus(d,-10))return failed();
       setRate({...x,source:'frankfurter'},x.cached?'快取':'Frankfurter')
     }).catch(failed)

   }
   state.timer=setTimeout(begin,force?0:300);
 }
 function change(e){
   if(e.target===rate){
     clearTimeout(state.timer);state.token='';state.source='manual';state.date=day.value;
     const ok=validRate(rate.value.trim());label(ok?'手動匯率':'請填正數，最多 10 位小數',!ok);
   }else refresh()
 }
 form.addEventListener('input',change);
 day.addEventListener('change',()=>refresh());
 code.addEventListener('change',()=>refresh());
 panel.querySelector('button').onclick=()=>refresh(true);
 refresh();
 return (raw,qty)=>{
    if(code.value==='TWD')return {price:raw};
    if(currentKey()!==state.key){refresh();return null}
    const x={original:raw,rate:rate.value.trim(),code:code.value,date:state.date,source:state.source};
    const price=twdCents(raw,1,x.rate);
    if(!validRate(x.rate)||!x.source||!validDay(x.date)||x.date>day.value)return null;
    if(!Number.isSafeInteger(price)||price>=1e10||!Number.isSafeInteger(twdCents(raw,qty,x.rate)))return {invalid:true};
    return {price,fx:x}
 }
}

// Put choices in the layout, after the entire two-column row.
function setupSuggestions(form) {
 const f=form.elements;
 const list=document.createElement('div');
 list.className='entryChoices';
 list.id='entryChoices';
 list.setAttribute('role','listbox');
 list.hidden=true;
 let active=null, current=-1;
 const fields=[f.product,f.spec,f.shop];
 const specs=()=>data.records.filter(r=>norm(r.name)===norm(f.product.value)).map(r=>r.spec);
 function fillSpec(){
   const values=[...new Set(specs())];
   if(!f.spec.value && values.length===1)f.spec.value=values[0];
 }
 f.product.onchange=fillSpec;
 function hide(){
   if(active){
     active.setAttribute('aria-expanded','false');
     active.removeAttribute('aria-activedescendant');
   }
   active=null;
   current=-1;
   list.hidden=true;
   list.textContent='';
 }
 function choose(choice){
   const input=active;
   if(!input || !choice)return;
   input.value=choice.textContent;
   hide();
   input.focus({preventScroll:true});
   input.dispatchEvent(new Event('change',{bubbles:true}));
 }
 function fit(){
   if(!active || !modal.open || !form.isConnected)return;
   const frame=modal.getBoundingClientRect();
   const field=active.closest('.field').getBoundingClientRect();
   const bottom=Math.min(frame.bottom,window.visualViewport?visualViewport.offsetTop+visualViewport.height:innerHeight);
   const top=Math.max(frame.top,window.visualViewport?visualViewport.offsetTop:0);
   const overflow=list.getBoundingClientRect().bottom-bottom+8;
   if(field.top<top+6)modal.scrollTop+=field.top-top-6;
   else if(overflow>0)modal.scrollTop+=Math.min(overflow,field.top-top-6);
 }
 function show(input){
   const query=norm(input.value);
   if(!query || document.activeElement!==input){hide();return}
   const words=query.split(' ');
   const source=input===f.spec?specs():data.records.map(r=>input===f.product?r.name:r.shop);
   const matches=new Map();
   for(const value of source){
     if(!value)continue;
     const key=norm(value);
     if(key && key!==query && !matches.has(key) && words.every(w=>key.includes(w)))matches.set(key,value);
   }
   hide();
   if(!matches.size)return;
   active=input;
   const peer=input===f.shop?f.place:f.spec;
   peer.closest('.field').after(list);
   list.setAttribute('aria-label',input.closest('.field').textContent+'建議');
   const ordered=Array.from(matches).sort(([a],[b])=>Number(b.startsWith(query))-Number(a.startsWith(query)));
   for(const [,value] of ordered.slice(0,5)){
     const choice=document.createElement('button');
     choice.type='button';
     choice.tabIndex=-1;
     choice.id='entryChoice'+list.childElementCount;
     choice.setAttribute('role','option');
     choice.textContent=value;
     list.appendChild(choice);
   }
   list.hidden=false;
   list.scrollLeft=0;
   input.setAttribute('aria-expanded','true');
   requestAnimationFrame(fit);
 }
 for(const input of fields){
   input.setAttribute('autocomplete','off');
   input.setAttribute('role','combobox');
   input.setAttribute('aria-expanded','false');
   input.setAttribute('aria-controls',list.id);
   input.setAttribute('aria-autocomplete','list');
   input.addEventListener('input',()=>show(input));
   input.addEventListener('blur',()=>{if(input===active)hide()});
   input.addEventListener('keydown',e=>{
     if(input!==active || e.isComposing || e.keyCode===229)return;
     if(e.key==='Escape'){e.preventDefault();hide();return}
     if(e.key==='Enter' && current>=0){e.preventDefault();choose(list.children[current]);return}
     if(!['ArrowUp','ArrowDown'].includes(e.key))return;
     e.preventDefault();
     const count=list.childElementCount;
     current=e.key==='ArrowDown'?(current+1)%count:current<=0?count-1:current-1;
     for(const opt of list.children)opt.setAttribute('aria-selected',String(opt===list.children[current]));
     input.setAttribute('aria-activedescendant',list.children[current].id);
     list.children[current].scrollIntoView({block:'nearest',inline:'nearest'});
   });
 }
 // Keep the IME and input focus while touching or swiping the choices.
 list.addEventListener('pointerdown',e=>e.preventDefault());
 list.addEventListener('mousedown',e=>e.preventDefault());
 list.addEventListener('click',e=>choose(e.target.closest('button')));
 if(typeof ResizeObserver!=='undefined'){
   const observer=new ResizeObserver(()=>{if(active)requestAnimationFrame(fit)});
   observer.observe(modal);
   const detach=new MutationObserver(()=>{
     if(!form.isConnected || !modal.open){observer.disconnect();detach.disconnect()}
   });
   detach.observe(modal,{childList:true,attributes:true,attributeFilter:['open']});
 }
}

// Buttons and horizontal gestures use the same page transition.
let pendingBudget=null;
function switchTab(next){
 if(!Number.isInteger(next)||next<0||next>2)return;
 if(tab===0)pendingBudget=app.querySelector('.dayBudget.dirty:not([data-busy])');
 viewingCatalog=false;tab=next;detail=null;render();
 if(next===0&&pendingBudget){
   const fresh=app.querySelector('.dayBudget');
   if(fresh&&fresh.dataset.day===pendingBudget.dataset.day&&fresh.elements.dayAmount.value===pendingBudget.elements.dayAmount.defaultValue)fresh.replaceWith(pendingBudget);
   pendingBudget=null
 }
}

function attachTabSwipe(){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let gesture=null,animation=null,ignoreClick=false;
 const excluded='dialog,nav,input,textarea,select,label,[contenteditable],.rangePicker,.dayBudget,.search,.entryChoices,.photoStage,.rowPhotos,.stamp,.dateField';
 const blocked=()=>modal.open||photoViewer||!!document.querySelector('dialog[open]');
 function settle(offset){
   app.style.transform='';
   if(!offset||reduced.matches||!app.animate)return;
   animation=app.animate([{transform:'translateX('+offset+'px)'},{transform:'translateX(0)'}],{duration:180,easing:'cubic-bezier(.2,.78,.25,1)'})
 }
 function cancel(){
   if(!gesture)return;
   const g=gesture;gesture=null;
   if(g.locked){ignoreClick=true;settle(g.shift)}
 }
 function begin(e){
   ignoreClick=false;
   if(gesture){cancel();return}
   if(e.button!==0||!e.isPrimary||blocked()||e.target.closest(excluded)||!e.target.closest('#app,#header,body'))return;
   if(animation)animation.cancel();
   gesture={id:e.pointerId,x:e.clientX,y:e.clientY,from:tab,locked:false,shift:0,scroll:scrollY};
 }
 function move(e){
   const g=gesture;if(!g||e.pointerId!==g.id)return;
   if(blocked()||g.from!==tab||Math.abs(scrollY-g.scroll)>8)return cancel();
   const dx=e.clientX-g.x,dy=e.clientY-g.y;
   if(!g.locked){
     if(Math.max(Math.abs(dx),Math.abs(dy))<11)return;
     if(Math.abs(dx)<1.45*Math.abs(dy)){gesture=null;return}
     g.locked=true;stop();
     if(e.isTrusted&&e.buttons&&app.isConnected)app.setPointerCapture(g.id)
   }
   if(reduced.matches)return;
   const edge=(dx>0&&g.from===0)||(dx<0&&g.from===2);
   g.shift=Math.sign(dx)*Math.min(64,Math.abs(dx)*.45)*(edge ? .22 : 1);
   app.style.transform='translate3d('+g.shift+'px,0,0)'
 }
 function end(e){
   const g=gesture;if(!g||e.pointerId!==g.id)return;
   if(!g.locked)move(e);
   if(!gesture)return;
   gesture=null;
   if(!g.locked)return;
   ignoreClick=true;
   const dx=e.clientX-g.x,dy=e.clientY-g.y;
   const dest=g.from+(dx<0?1:-1),limit=Math.min(84,Math.max(44,innerWidth*.15));
   if(blocked()||g.from!==tab||Math.abs(scrollY-g.scroll)>8||dest<0||dest>2||Math.abs(dx)<limit||Math.abs(dx)<1.5*Math.abs(dy)){
     settle(g.shift);return
   }
   app.style.transform='';
   switchTab(dest);
   settle(Math.sign(-dx)*Math.min(innerWidth*.26,110))
 }
 document.addEventListener('pointerdown',begin);
 document.addEventListener('pointermove',move);
 document.addEventListener('pointerup',end);
 document.addEventListener('pointercancel',e=>{if(gesture?.id===e.pointerId)cancel()});
 document.addEventListener('lostpointercapture',e=>{if(e.target===app&&gesture?.id===e.pointerId)cancel()});
 // A swipe starting on a row must not also open its editor on release.
 document.addEventListener('click',e=>{
   if(!ignoreClick||e.detail===0)return;
   ignoreClick=false;e.preventDefault();e.stopImmediatePropagation()
 },true);
 window.addEventListener('blur',cancel);
 document.addEventListener('visibilitychange',cancel)
}
attachTabSwipe();
