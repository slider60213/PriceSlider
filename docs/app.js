'use strict';
const $=s=>document.querySelector(s),app=$('#app'),modal=$('#modal'),head=$('#header');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic=(name,z=20)=>'<svg aria-hidden="true" width="'+z+'" height="'+z+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
const button=(a,t,cl='',id='',label='')=>'<button type="button" data-act="'+a+'" data-id="'+esc(id)+'" class="'+cl+'" '+(label?'title="'+esc(label)+'" aria-label="'+esc(label)+'"':'')+'>'+t+'</button>';
const ib=(a,n,l,id='',cl='')=>button(a,ic(n,22),'icon '+cl,id,l);

const md=d=>+d.slice(5,7)+'/'+d.slice(8,10), showDay=d=>english()?md(d):+d.slice(5,7)+ui(' 月 ',' / ')+Number(d.slice(8))+ui(' 日',' '),datestr=r=>r.at.replace('T',' ');
const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
let data,db,tab=0,date=today(),filter=0,term=['','',''],range=period('week'),preset='week',selected=new Set(),detail=null,unit=true,month=date.slice(0,7),timer,backup,calTarget,editing=null;
const empty=()=>({format:'price-day-1',records:[],budgets:{}});
function notice(t){let el=modal.open?modal.querySelector('.dialogmsg')||modal.appendChild(document.createElement('div')):$('#toast');if(modal.open){el.className='dialogmsg';el.setAttribute('role','alert')}el.textContent=t;el.classList.add('up');clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('up'),3100)}
function openDB(){return new Promise((resolve,reject)=>{let r=indexedDB.open('price-slider-v1:'+priceScope,1);r.onupgradeneeded=()=>r.result.createObjectStore('books');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function load(k){return new Promise((ok,no)=>{let r=db.transaction('books').objectStore('books').get(k);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
function persist(v){return new Promise((ok,no)=>{let tx=db.transaction('books','readwrite'),s=tx.objectStore('books');s.put(v,'user');tx.oncomplete=()=>ok();tx.onabort=tx.onerror=()=>no(tx.error)})}

async function commit(v){try{await persist(v);data=v;return true}catch{notice(ui('儲存失敗，請檢查可用空間','Could not save. Check free storage.'));return false}}
function jpeg(src,max=1100){return new Promise((ok,no)=>{let img=new Image();img.onerror=no;img.onload=()=>{try{let ratio=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio));let ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);ok(c.toDataURL('image/jpeg',.81))}catch(err){no(err)}};img.src=src})}
async function resetBook(){
 const old=await load('user')||empty(),book=withPriceHistory(old);
 if(old!==book)await persist(book);
 pendingBudget=null;data=book;tab=0;filter=0;term=['','',''];date=today();homeEnd=date;month=date.slice(0,7);detail=null;selected.clear();preset='week';range=period('week');closeBox();render()
}
function closeBox(){endPhotoJob();modal.close();modal.innerHTML='';editing=null}
function box(title,body,klass=''){modal.className=klass;modal.innerHTML='<div class="bar dlgtitle"><h2 id="dlgTitle">'+title+'</h2>'+ib('close','X',ui('關閉','Close'))+'</div>'+body;modal.setAttribute('aria-labelledby','dlgTitle');if(!modal.open)modal.showModal();modal.scrollTop=0}
function confirmBox(t,msg,action,label,id='',cl='danger'){box(t,'<p>'+msg+'</p><div class="actions">'+button('close',ui('取消','Cancel'),'muted')+button(action,label,cl,id)+'</div>')}
function toolsMenu(){
 box(ui('我的帳本','My ledger'),'<div class="book"><img src="mark.png" alt="" width="44"><div><b>PRICE SLIDER</b><small>PWA 0.8.5 · <span id="cacheState">'+(offlineReady?ui('可離線記帳','Offline ready'):ui('尚未確認離線功能','Offline status unknown'))+'</span></small></div></div><div class="menu">'+
 installEntry()+button('export',ic('Download')+ui('匯出我的帳本','Export ledger'))+button('import',ic('Upload')+ui('從備份還原','Restore backup'))+
 button('help',ic('CircleHelp')+ui('操作與備份說明','Help & backups'))+'</div>'+bulletList(guideLines('web','backup'),'hint'))}
function pageTitle(){
 const title=detail?(detail.length===1?ui('單品歷史','Price history'):ui('多商品比價','Compare prices')):[ui('商品紀錄','Items'),viewingCatalog?ui('歷史商品','History'):ui('商品比價','Compare prices'),ui('收支狀況','Budget overview')][tab];
 return '<div class="bar title"><h1>'+title+'</h1>'+(tab===0?sortTools('home'):catalogVisible()?orderButton():tab===1&&!detail?button('catalog',ui('查看全部','View all'),'link allEntries'):'')+(detail?button('back',ic('ArrowLeft',18)+ui('返回','Back'),'muted'):tab===2?'':catalogVisible()?ib('catalog','ArrowLeft',ui('返回','Back'),'','muted'):button('new',ic('Plus',26),'gold addRecord','',ui('新增紀錄','New entry')))+'</div>';
}
function render(top=true){
 if(tab!==1){viewingCatalog=false;if(filter){filter=0;selected.clear()}}
 const pages=[ui('首頁','Home'),ui('比價','Compare'),ui('記帳','Budget')];head.innerHTML='<div class="headwrap">'+ib('preferences','GlobePS',ui('語言與幣別','Language & currency'),'','globePS')+ui('<button type="button" class="brand" data-act="profiles" aria-label="Price Slider 開發者連結" aria-haspopup="dialog" aria-controls="modal"><img src="mark.png" width="44" height="44" alt="" draggable="false"><span class="wordmark" aria-hidden="true"><span>Price</span><span>lider</span></span></button><nav>','<button type="button" class="brand" data-act="profiles" aria-label="Price Slider Developer links" aria-haspopup="dialog" aria-controls="modal"><img src="mark.png" width="44" height="44" alt="" draggable="false"><span class="wordmark" aria-hidden="true"><span>Price</span><span>lider</span></span></button><nav>')+tabOrder.map(i=>button('tab',ic(['House','ChartNoAxesCombined','Wallet'][i])+pages[i],tab===i?'active':'',i)).join('')+'</nav><div class="tools">'+ib('menu','Ellipsis',ui('帳本選單','Ledger menu'))+'</div></div>';
 app.innerHTML=(tab===0&&!detail?'':pageTitle())+
 (!detail&&tab!==0?searchBox()+(tab===1?compareFilters():''):'')+
 '<div id="body"></div>';
 update();if(top)scrollTo(0,0)
}
function update(){let el=$('#body');el.innerHTML=detail?historyPanel():tab===0?home():tab===1?compare():account();const master=el.querySelector('#pickAll');
 if(master)master.indeterminate=selected.size>0&&!master.checked;
 const form=el.querySelector('.dayBudget');if(form){if(tab===0)updateHomeLists();bindQuickBudget()}}
function tabs(a,items,v,c=''){return '<div class="tabs '+c+'">'+items.map(([k,n])=>button(a,n,String(v)===String(k)?'on':'',k)).join('')+'</div>'}
const blank=(s,a='',b='')=>'<div class="blank">'+ic('ShoppingBag',38)+'<p>'+s+'</p>'+(a?button(a,b,'gold'):'')+'</div>';
function thumbnail(r){let name=/雞蛋|蛋品/.test(r.name)?'Egg':/奶|乳/.test(r.name)?'Milk':/麵包|吐司/.test(r.name)?'Croissant':'Package';return r.photo?'<img class="thumb" src="'+r.photo+'" alt="">':'<span class="thumb '+name+'">'+ic(name,29)+'</span>'}
function item(r,dated=false){
 return '<div class="row" data-row="'+r.id+'">'+rowPhotos(r)+button('edit',(photoOwner(r).photo?'':thumbnail(r))+'<span class="grow"><strong>'+esc(r.name)+'</strong><small>'+esc([r.spec,r.shop,dated?(tab===2?datestr(r):r.at.slice(0,10).replaceAll('-','/')):r.at.slice(11)].filter(Boolean).join(' · '))+'</small></span><span class="amount">'+itemAmount(r)+'</span>','item',r.id)+ib('actions','EllipsisVertical',ui('商品操作','Item actions'),r.id,'more')+'</div>'
}
function summary(){
 const report=periodReport(data,date,homeEnd),{spent,budget:amount}=report,b=amount==null?null:{start:date,end:homeEnd,amount,spent,left:amount-spent};
 const covering=!b&&date===homeEnd?homeBudget(data,date):null;

 const balance=b?(b.left<0?'−':'')+formatCash(Math.abs(b.left),report.code):ui('設定預算','Set budget');
 return '<div class="overview"><div><small>'+(date===homeEnd?ui('當日支出','Daily spend'):ui('期間支出','Spent'))+'</small><strong>'+report.spentText+'</strong></div>'+
 button('homeBudget',ui('<span><small>可用餘額','<span><small>Available')+(b&&b.left<0?ui(' · 超支',' · Over'):'')+'</small><strong class="'+(b&&b.left<0?'bad':'')+'">'+balance+'</strong></span>'+ic('ChevronRight',18),'budgetLink')+
 (b?'<div class="limit">'+ui('<span>預算 ','<span>Budget ')+report.budgetText+ui(' · 已用 ',' · Used ')+report.spentText+'</span></div>':covering?button('openSaved',ui('查看 ','View ')+periodText(covering.start,covering.end)+ui(' 期間預算',' budget')+ic('ChevronRight',15),'linkedBudget',covering.key):'')+'</div>'
}
function catalog(available){
 if(!available.length)return '<div class="quiet">'+(filter||term[1]?ui('沒有符合的歷史商品','No matching items'):ui('沒有其他歷史商品','No other items yet'))+'</div>';
 const cards=available.map(r=>{
  return '<div class="row prior" data-row="'+r.id+'">'+rowPhotos(r)+button('prior','<span class="grow"><strong>'+esc(r.name)+'</strong><small>'+esc([r.at.slice(0,10).replaceAll('-','/'),r.shop].filter(Boolean).join(' · '))+'</small></span><span class="amount">'+recordCash(r)+'<small>'+esc(r.spec||ui('單價','Unit price'))+'</small></span>','item',r.id)+ib('edit','Pencil',ui('編輯 ','Edit ')+r.name+' · '+r.at.slice(0,10),r.id,'quick editPrior')+'</div>'
 }).join('');
 return '<div class="rows">'+cards+'</div>'
}
function searchBox(){
 return '<div class="search">'+ic('Search',21)+ui('<input type="search" id="query" placeholder="搜尋商品、商店或附註" aria-label="搜尋商品、商店或附註" value="','<input type="search" id="query" placeholder="Search items, stores or notes" aria-label="Search items, stores or notes" value="')+esc(term[tab])+'"></div>'
}
function home(){
 const title=(date===today()?ui('今天 ','Today '):date.slice(0,4)!==today().slice(0,4)?date.slice(0,4)+ui(' 年 ',' / '):'')+showDay(date);
 return '<div class="columns"><section>'+
 '<div class="bar day homeDate">'+homeDateButton(title)+quickBudget()+'</div>'+
 summary()+pageTitle()+'<div id="periodRecords"></div>'+
 '</section><aside class="desktop"><div class="panel">'+calendar()+'</div></aside></div>'
}
function updateHomeLists(){
 const shown=data.records.filter(r=>inHome(r.at.slice(0,10)));
 $('#periodRecords').innerHTML=shown.length?orderedHome(shown):'<div class="quiet">'+
   (date===homeEnd?ui('當天還沒有紀錄','No entries for this day'):ui('這段期間沒有紀錄','No entries in this period'))+'</div>'
}
function filteredRecords(){
 return data.records.filter(r=>match(r,term[1])&&(!filter||r.bought===(filter===1)))
}
function compareFilters(){
 return tabs('filter',[[0,ui('全部','All')],[1,ui('已購買','Bought')],[2,ui('未購買','Not bought')]],filter,'compareFilters')
}

function actions(id){let r=data.records.find(x=>x.id===id);if(!r)return;
 box(ui('商品操作','Item actions'),'<div class="book">'+(photoOwner(r).photo?rowPhotos(r):thumbnail(r))+'<div class="grow"><b>'+esc(r.name)+'</b><small>'+datestr(r)+' · '+recordCash(r,r.qty)+'</small></div></div><div class="menu">'+button('edit',ic('Pencil')+ui('編輯紀錄','Edit entry'),'',id)+button('again',ic('Copy')+ui('再記一筆','Add similar'),'',id)+button('askDelete',ic('Trash2')+(r.receipt?merchantText('deleteLine'):ui('刪除紀錄','Delete entry')),'bad',id)+'</div>')}
function askDelete(id){let r=data.records.find(v=>v.id===id);confirmBox(r.receipt?merchantText('deleteLine')+'？':ui('刪除這筆紀錄？','Delete this entry?'),esc(r.name)+' · '+datestr(r)+'<br>'+esc(r.shop)+' '+recordCash(r,r.qty)+'<br><br>'+(r.bought?ui('刪除後，當日支出為 ','New daily total ')+money(ledger(data.records.filter(v=>v.id!==id),r.at.slice(0,10),r.at.slice(0,10)).spent)+ui('。','. '):ui('這筆紀錄未計入支出。','This entry does not count as spending. '))+ui('其他紀錄會保留。','Other entries will stay.'),'delete',ui('確認刪除','Delete'),id)}

function field(label,n,v,ph,attrs=''){return '<label class="field">'+label+'<input name="'+n+'" value="'+esc(v)+'" placeholder="'+esc(ph)+'" '+attrs+'></label>'}
function editor(id,copy=false){
 const chosen=data.records.find(x=>x.id===id),original=chosen&&!copy?receiptOf(chosen):[],r=original[0]||chosen,newDay=tab===0&&!inHome(today())?homeEnd:today(),a=(!copy&&r?.at)||newDay+now().slice(10);
 const val=copy?{...r,qty:1,bought:false,note:''}:r||{name:term[tab].trim().slice(0,80),price:null,spec:'',shop:'',place:'',note:'',qty:1,bought:false,photo:''};
 editing={id:copy?'':id,photos:pictures(val),busy:false};

 box((r&&!copy?ui('編輯紀錄','Edit entry'):ui('新增紀錄','New entry')),'<form id="entry" autocomplete="off">'+
 '<div class="media"><div id="preview"></div><div class="mediaControls">'+
 '<label class="stamp">'+ic('CalendarDays',18)+ui('<input aria-label="日期" type="date" name="date" min="1000-01-01" max="9999-12-31" required value="','<input aria-label="Date" type="date" name="date" min="1000-01-01" max="9999-12-31" required value="')+a.slice(0,10)+'"></label>'+entryClock24(a.slice(11))+'</div></div>'+
 '<input type="file" id="cam" hidden accept="image/*" capture="environment"><input type="file" id="album" multiple hidden accept="image/*"><div id="meta" role="status" aria-live="polite"></div>'+
 '<div class="fields">'+field(ui('商品名稱','Item name'),'product',val.name,ui('例：牧場鮮奶','e.g. Fresh milk'),'required maxlength="80"')+field(ui('規格','Size'),'spec',val.spec,ui('例：936 mL','e.g. 936 mL'),'maxlength="60"')+
 priceControl(val,!r)+
 ui('<div class="field">數量<div class="step">','<div class="field">Quantity<div class="step">')+ib('less','Minus',ui('減少數量','Decrease quantity'))+ui('<input name="qty" aria-label="數量" inputmode="numeric" maxlength="4" required value="','<input name="qty" aria-label="Quantity" inputmode="numeric" maxlength="4" required value="')+val.qty+'">'+ib('more','Plus',ui('增加數量','Increase quantity'))+'</div></div>'+
 ratePanel()+field(ui('商店','Store'),'shop',val.shop,ui('例：全聯中壢店','e.g. Market'),'maxlength="80"')+locationField(val)+'</div>'+
 field(ui('附註','Notes'),'note',val.note,ui('例：第二瓶同價','e.g. Two for one'),'maxlength="1000"')+
 '<div class="bar cost"><label><input type="checkbox" name="bought" '+(val.bought?'checked':'')+ui('> 已購買</label><strong id="cost"></strong></div>','> Bought</label><strong id="cost"></strong></div>')+
 '<div class="actions">'+(r&&!copy?ib(r.receipt?'askReceipt':'askDelete','Trash2',r.receipt?merchantText('deleteAll'):ui('刪除紀錄','Delete entry'),id,'bad'):button('close',ui('取消','Cancel'),'muted'))+'<button type="submit" class="save">'+(r&&!copy?ui('儲存變更','Save changes'):ui('儲存紀錄','Save entry'))+'</button></div></form>','entry');
 let form=$('#entry'),f=form.elements;bindClock24(form);form.querySelectorAll('#cam,#album').forEach(el=>el.onchange=e=>appendPhotos(e,form));
 bindEntryCalendar(form);preview();bindBasket(form,original,chosen);const amountForRecord=attachFx(form,val,copy);setupSuggestions(form);bindLocation(form,val);

 form.onsubmit=async e=>{e.preventDefault();if(!editing||editing.busy)return;
 const purchase=assemblePurchase(form,original,amountForRecord);if(!purchase)return;const {rec,v}=purchase;
 if(!validBackup(v))return notice(ui('請檢查日期、時間、數量和金額','Check the date, time, quantity and amount'));
 form.querySelector('.save').disabled=true;if(await commit(v)){closeBox();selected.clear();if(tab===0&&r&&!copy&&!inHome(r.at.slice(0,10))){update();notice(ui('已儲存變更','Changes saved'));return}if(tab===0){const savedDay=rec.at.slice(0,10);if(!inHome(savedDay)){date=homeEnd=savedDay;month=date.slice(0,7);syncAccount(date,homeEnd)}filter=0;term[0]=''}else if(tab===1){term[1]=v.records.find(x=>x.id===chosen?.id)?.name||rec.name;detail=null}render();notice(ui('已儲存至我的帳本','Entry saved'))}else form.querySelector('.save').disabled=false};

}
// Keep the first image in the original field for old backups and web compatibility.
function pictures(r){r=photoOwner(r);return r.photo?[r.photo,...(r.extraPhotos||[])]:[]}
function mosaic(images){
 const tiles=images.length>4?[...images.slice(0,3),images[images.length-1]]:images;
 return '<span class="mosaic tiles'+tiles.length+'">'+tiles.map((url,i)=>
   '<span class="tile"><img decoding="async" alt="" src="'+url+'">'+
   (i===3&&images.length>4?'<b>+'+(images.length-4)+'</b>':'')+'</span>').join('')+'</span>';
}
function rowPhotos(r){
 const images=pictures(r);
 return images.length?button('showPhotos',mosaic(images),'thumb rowPhotos',r.id,ui('瀏覽','View ')+r.name+ui('的 ',' photos ·  ')+images.length+ui(' 張照片','  photos')):'';
}
function preview(){
 const photos=editing.photos,frame=$('#preview'),count=photos.length;
 frame.classList.toggle('filled',!!count);
 frame.setAttribute('role','group');
 frame.setAttribute('aria-label',count?ui('商品照片預覽','Photo preview'):ui('加入商品照片','Add photos'));
 const size=count?21:30;
 frame.innerHTML=(count?button('showPhotos',mosaic(photos),'photoGrid','',ui('瀏覽 ','View  ')+count+ui(' 張照片','  photos')):'')+
    button('cam',ic('Camera',size),'photoSource','',count?ui('加拍照片','Take another photo'):ui('拍照','Camera'))+
    button('album',ic('Images',size),'photoSource','',count?ui('從相簿追加照片','Add from library'):ui('從相簿選擇','Photo library'));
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
     photoMessage(ui('正在讀取照片 ','Reading photo ')+(added+failed+1)+' / '+files.length,'busy');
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
           f.date.value=item.at.slice(0,10);f.time.value=item.at.slice(11);f.date.dispatchEvent(new Event('change'));info.push(ui('拍攝時間','capture time'))
         }
         if(!form.point&&item.place&&!place&&!f.place.value){f.place.value=item.place;info.push(ui('GPS 座標','GPS coordinates'))}
       }
       state.photos.push(image);added++;preview()
     }catch{failed++}finally{if(src)URL.revokeObjectURL(src)}
   }
   if(editing===state)photoMessage(ui('已加入 ','Added ')+added+ui(' 張，共 ',' photos, ')+state.photos.length+ui(' 張',' total')+(info.length?ui(' · 已帶入',' · Included ')+info.join(ui('和',' and ')):'')+(failed?' · '+failed+ui(' 張無法讀取，請改用 JPG 或 PNG',' unreadable. Use JPG or PNG'):''),failed?'error':'success')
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
 viewer.setAttribute('aria-label',ui('商品照片','Product photo'));
 viewer.innerHTML='<div class="viewBar">'+ib('dismiss','X',ui('關閉照片','Close photo'))+
   '<b aria-live="polite"></b>'+(state?ib('discard','Trash2',ui('移除這張照片','Remove photo')):'<span></span>')+'</div>'+
   ui('<div class="photoStage"><img alt="商品照片"></div>','<div class="photoStage"><img alt="Product photo"></div>')+
   '<div class="viewSteps">'+ib('previous','ChevronLeft',ui('上一張','Previous photo'))+ib('next','ChevronRight',ui('下一張','Next photo'))+'</div>'+
   ui('<div class="viewAsk" hidden><strong>移除這張照片？</strong>','<div class="viewAsk" hidden><strong>Remove this photo?</strong>')+button('keep',ui('取消','Cancel'),'muted')+button('confirmRemove',ui('移除','Remove'),'danger')+'</div>';
 document.body.appendChild(viewer);
 const el=s=>viewer.querySelector(s),stage=el('.photoStage'),ask=el('.viewAsk');
 let index=0,origin=null;
 function draw(){
   ask.hidden=true;
   el('img').src=photos[index];
   el('img').alt=ui('第 ','Photo  ')+(index+1)+ui(' 張商品照片',' ');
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
     photoMessage(photos.length?ui('已移除 1 張，共 ','Removed 1 photos, ')+photos.length+ui(' 張',' total'):ui('已移除全部照片','All photos removed'));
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
function candidates(){return groups(filteredRecords())}
function compare(){
 if(catalogVisible()){const all=filteredRecords().sort(recent);if(oldestFirst)all.reverse();return '<div id="historyResults">'+catalog(all)+'</div>'}let gs=candidates();const u=basis(gs),count=selected.size;
 const all=gs.length>0&&count===gs.length;
 const toggle=gs.length?'<label class="tick pickAll"><input id="pickAll" type="checkbox" '+(all?'checked':'')+ui('><span>全選</span></label>','><span>Select all</span></label>'):'';
 const clearSome=count&&!all?button('clear',ui('全不選','Deselect all'),'link'):'';
 return '<div class="bar day pickBar'+(clearSome?' partial':'')+'"><div>'+toggle+clearSome+ui('</div><b><span>候選商品 · </span>','</div><b><span>Matches · </span>')+gs.length+ui(' 款</b></div>',' items</b></div>')+
 (gs.length?'<div class="rows">'+gs.map(g=>{let r=g[0],on=selected.has(key(r)),v=candidateCash(r,u);
 return '<div data-row="'+r.id+'" class="row candidate '+(on?'selected':'')+ui('"><label class="tick"><input aria-label="勾選 ','"><label class="tick"><input aria-label="Select ')+esc(r.name+' '+r.spec)+'" type="checkbox" data-pick="'+r.id+'" '+(on?'checked':'')+'></label>'+button('single','<span class="grow"><strong>'+esc(r.name)+'</strong><small>'+esc([r.spec,originalCash(r),g.length+ui(' 筆',' entries')].filter(Boolean).join(' · '))+'</small></span><span class="amount">'+v+'<small>'+(u?unitLabel(u,'short'):ui('最近單價','Latest price'))+'</small></span>','item',r.id)+ib('group','EllipsisVertical',ui('查看商品紀錄','View entries'),r.id,'more')+'</div>'}).join('')+'</div>':blank(ui('找不到商品','No items found'),'new',ui('新增紀錄','New entry')))+
 '<div class="sticky"><button class="compare full" data-act="compare" '+(!count?'disabled':'')+'>'+ic('ChartSpline')+ui('一起比價（','Compare (')+count+ui('）</button></div>',')</button></div>')
}
function groupBox(id){let r=data.records.find(x=>x.id===id),g=groups(data.records).find(g=>key(g[0])===key(r));if(g.length===1)return actions(id);
 box(esc(r.name)+ui(' · 選擇紀錄',' · Select entry'),'<div class="rows">'+g.map(v=>button('actions','<span>'+datestr(v)+'<small>'+esc(v.shop)+'</small></span><b>'+recordCash(v)+'</b>','bar full',v.id)).join('')+'</div>')}
function showHistory(keys){detail=groups(data.records).filter(g=>keys.has(key(g[0])));if(!detail.length){detail=null;return}unit=detail.length>1;render()}
// View-only comparison state is scoped to one opened chart, not to the ledger.
function historyPanel(){return comparison.panel()}
const comparison=(()=>{
 const words={
  full:['全部日期','All dates','全部日期','全期間','전체 기간'],
  none:['此期間沒有價格紀錄','No prices in this period','此期间没有价格记录','期間内に記録がありません','기간 내 기록이 없습니다'],
  invisible:['所有品項已隱藏','All items hidden','所有商品已隐藏','全商品が非表示です','모든 상품이 숨겨졌습니다'],
  showAll:['全部顯示','Show all','全部显示','すべて表示','모두 표시'],
  show:['顯示','Show','显示','表示','표시'],
  hide:['隱藏','Hide','隐藏','非表示','숨기기'],
  legend:['商品圖例','Legend','商品图例','凡例','범례'],
  latest:['區間最新價格','Latest in range','区间最新价格','期間内の最新価格','기간 내 최신 가격']
 };
 const t=k=>words[k][languageIndex(preferences.language)];
 const palette=['#107864','#b55b0a','#3566a1','#ae4074','#785336','#0b8395','#ba4433','#7450ad','#577323','#874c81','#326c76','#946a07','#59489e'];
 const color=id=>detail.length===1?'#a6590b':palette[id]||`hsl(${(id*137.508)%360} 55% 38%)`;
 const iso=r=>r.at.slice(0,10);
 let owner,span,full,cards,order,view,limits,origin,zoom,lastTap,axisLeft=44;
 let prices,priceLimits,unitKey,tipTimer,chartCode;
 const hidden=new Set(),lit=new Set();
 const helpIcon='<svg width="15" height="15" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="10" cy="10" r="8"/><path d="M10 9v5m0-8v.2"/></svg>';
 function tipButton(id,title,body){
   return `<button type="button" class="tipButton" aria-expanded="false" aria-controls="${id}">${esc(title)}${helpIcon}</button><span role="tooltip" id="${id}" class="chartTip" hidden>${bulletList(body)}</span>`
 }
 function closeTips(){
   clearTimeout(tipTimer);
   const open=$('.tipButton[aria-expanded=true]');
   if(open){
     open.setAttribute('aria-expanded','false');
     open.removeAttribute('aria-describedby');
     open.nextElementSibling.hidden=true
   }
 }
 function displayTip(target){
   const wasOpen=target?.getAttribute('aria-expanded')==='true';
   closeTips();
   if(!target||wasOpen)return;
   const pop=target.nextElementSibling;
   target.setAttribute('aria-expanded','true');
   target.setAttribute('aria-describedby',pop.id);
   pop.hidden=false;
   const area=target.getBoundingClientRect(),sheet=target.closest('dialog');
   pop.classList.remove('above','overSheet','inFlow');
   if(sheet){
     const bounds=sheet.getBoundingClientRect();
     if(bounds.top>pop.offsetHeight+16){
       pop.style.setProperty('--tip-edge',(innerHeight-bounds.top+9)+'px');
       pop.style.setProperty('--tip-left',area.left+'px');
       pop.classList.add('overSheet')
     }else pop.classList.add('inFlow')
   }else if(area.top>pop.offsetHeight+85)pop.classList.add('above');
   else pop.classList.add('inFlow');
   tipTimer=setTimeout(closeTips,Math.max(5500,pop.querySelectorAll("li").length*1250))
 }
 function init(){
   if(owner===detail)return;
   owner=detail;hidden.clear();lit.clear();
   order=detail.map((_,i)=>i);
   const dates=detail.flat().map(iso).sort();
   full=[dates[0],dates[dates.length-1]];setDays(full)
 }
 const dayMs=86400000;
 const asDay=value=>new Date(value).toISOString().slice(0,10);
 const asClock=value=>new Date(value).toISOString().slice(11,16);
 function setDays(days){
   span=days.slice();origin=span.slice();lastTap=null;prices=priceLimits=null;
   view=[stamp(span[0]+'T00:00'),stamp(span[1]+'T00:00')+dayMs];
   limits=[Math.min(view[0],stamp(full[0]+'T00:00')),Math.max(view[1],stamp(full[1]+'T00:00')+dayMs)]
 }
 function apply(a,b){
   if(!detail||!validDay(a)||!validDay(b))return;
   setDays(a<=b?[a,b]:[b,a]);
   if(modal.open&&!modal.classList.contains('calendarDialog'))closeBox();
   update()
 }
 function dialog(){openCalendar('chart')}
 function datesButton(){
   const caption=periodText(...span);
   return `<div class="homeDate chartDates"><button type="button" class="calendarButton" data-act="chartDate" aria-haspopup="dialog" aria-controls="modal" aria-label="${ui('選擇日期','Choose dates')} ${caption}">${ic('CalendarDays',20)}<span>${caption}</span>${ic('ChevronDown',17)}</button></div>`
 }
 const axisMoney=n=>Number((n/100).toFixed(2)).toLocaleString(preferences.language,{maximumFractionDigits:2});
 const stamp=s=>Date.parse(s+'Z');
 const round=n=>Number(n.toFixed(2));
 const spanOf=pair=>pair[1]-pair[0];
 function stepFor(size){
   const target=size/5,mag=10**Math.floor(Math.log10(target));
   return Math.max(1,([1,1.5,2,2.5,3,4,5,6,8,10].find(f=>f*mag>=target)||10)*mag)
 }
 function fitPrices(series){
   let lo=Infinity,hi=-Infinity;
   for(const c of series)for(const p of c.rows){lo=Math.min(lo,p.value);hi=Math.max(hi,p.value)}
   if(!Number.isFinite(lo))return null;
   const pad=Math.max((hi-lo)*.1,hi*.025,3);
   const step=stepFor(hi+pad-Math.max(0,lo-pad));
   return [Math.max(0,Math.floor((lo-pad)/step)*step),Math.ceil((hi+pad)/step)*step]
 }
 function plot(){
   const shown=cards.filter(c=>!hidden.has(c.id)&&c.rows.length);
   if(!prices&&shown.length){
     prices=fitPrices(cards);
     priceLimits=prices.slice()
   }
   if(!shown.length&&(!prices||hidden.size===cards.length)){
     const empty=!cards.some(c=>c.rows.length);
     return `<div class="chartBlank">${empty?t('none'):t('invisible')}${button(empty?'chartReset':'chartShow',empty?t('full'):t('showAll'),'link')}</div>`
   }
   const focus=shown.filter(c=>lit.has(c.id));
   const [a,b]=span,one=a===b;
   const [start,end]=view;
   const [base,top]=prices,step=stepFor(top-base);
   const ticks=[];
   for(let i=Math.ceil(base/step);i*step<=top+1e-8&&ticks.length<10;i++)ticks.push(i*step);
   const left=zoom?zoom.axis:Math.min(108,Math.max(44,axisMoney(Math.floor(priceLimits[1]/100)*100+99).length*7.2+10)),right=332;
   axisLeft=left;
   const x=at=>round(left+(stamp(at)-start)/(end-start)*(right-left));
   const y=v=>round(174-(v-base)*151/(top-base));
   let svg=`<defs><clipPath id="priceBounds"><rect x="${left-6}" y="17" width="${right-left+12}" height="163"/></clipPath></defs>`;
   for(const v of ticks){
     const py=y(v);
     svg+=`<path d="M${left} ${py}H${right}"/><text x="${left-8}" text-anchor="end" y="${py+4}">${axisMoney(v)}</text>`
   }
   const cross=a.slice(0,4)!==b.slice(0,4),short=end-start<=dayMs*2;
   const labels=one?5:short?3:Math.min(Math.floor((end-start)/dayMs),cross?3:5);
   for(let i=0;i<labels;i++){
     const instant=start+(end-start)*i/(labels-1),d=asDay(Math.min(instant,end-1));
     const px=left+(right-left)*i/(labels-1);
     const time=instant===end&&end%dayMs===0?'24:00':asClock(instant);
     const caption=one?time:short?md(d)+' '+time:cross?d.slice(2,4)+'/'+md(d):md(d);
     const tx=short&&!one?Math.min(px,322):px;
     svg+=`<text class="timeTick" x="${tx}" text-anchor="middle" y="196">${caption}</text>`
   }
   const anchors=[],points=[];
   const plotted=cards.filter(c=>!hidden.has(c.id)&&c.path.length);
   for(const c of plotted.sort((l,r)=>Number(lit.has(l.id))-Number(lit.has(r.id)))){
     const active=lit.has(c.id),col=color(c.id);
     const path=c.path.map(p=>[x(p.r.at),y(p.value)]);
     const visible=c.rows.filter(p=>p.value>=base&&p.value<=top);
     const pts=visible.map(p=>[x(p.r.at),y(p.value)]);
     points.push(...pts);
     svg+=`<g data-line="${c.id}" clip-path="url(#priceBounds)" class="${active?'lit':focus.length?'dim':''}"><polyline stroke="${col}" points="${path.join(' ')}"/>`;
     for(const [px,py] of pts){
       if(active)svg+=`<circle cx="${px}" cy="${py}" r="10" fill="${col}" opacity=".17"/>`;
       svg+=`<circle cx="${px}" cy="${py}" r="${active?5.4:3.9}" fill="${col}" stroke="white" stroke-width="1"/>`
     }
     svg+='</g>';
     if(active&&pts.length)anchors.push({c,price:visible[0].price,x:pts[0][0],y:pts[0][1]})
   }
   const labelsLayer=callouts(anchors,points,left);
   return `<svg class="plot pricePlot" viewBox="0 0 360 ${labelsLayer.h}" role="img" aria-label="${ui('歷史價格折線圖','Price history chart')}">${svg}${labelsLayer.svg}</svg>`
 }
 // Prefer space next to the latest marker. Crowded annotations get a numbered key.
 function callouts(anchors,points,left){
   const boxes=[],extra=[];
   let stems='',text='',h=208;
   const measure=document.createElement('canvas').getContext('2d');
   measure.font='600 12px system-ui';
   for(const {c,x,y,price} of anchors.sort((l,r)=>l.y-r.y)){
     const col=color(c.id);
     const letters=Array.from(c.name);
     let name=letters.slice(0,24).join('');
     while(name.length&&measure.measureText(name+'…  '+price).width>154)name=Array.from(name).slice(0,-1).join('');
     const label=name+(name!==c.name?'…':'')+'  '+price;
     const w=Math.max(54,Math.min(178,Math.ceil(measure.measureText(label).width)+16));
     let pos;
     const offsets=[-32,10,-11,-56,34,-80,58];
     for(let pos=1;pos<152;pos+=6)offsets.push(pos-y);
     for(const dy of offsets){
       for(const dx of [8,-w-8,-w/2,356-w-x,left-x]){
         const l=Math.min(356-w,Math.max(left,x+dx)),top=y+dy;
         if(top<1||top>151||boxes.some(b=>l<b.l+b.w+3&&l+w+3>b.l&&Math.abs(b.top-top)<25))continue;
         if(points.some(([px,py])=>px>=l-5&&px<=l+w+5&&py>top-5&&py<top+27))continue;
         pos={l,top,w};break
       }
       if(pos)break
     }
     if(pos){
       boxes.push(pos);
       const {l,top}=pos;
       stems+=`<line x1="${x}" y1="${y}" x2="${Math.max(l+5,Math.min(x,l+w-5))}" y2="${top+11}" stroke="${col}" stroke-width="1.5"/>`;
       text+=`<g data-note="${c.id}"><title>${esc(c.name+' '+price)}</title><rect x="${l}" y="${top}" width="${w}" height="22" rx="6" fill="${col}"/><text x="${l+w/2}" y="${top+15}" text-anchor="middle" class="noteText">${esc(label)}</text></g>`
     }else extra.push({c,col,price,x,y})
   }
   for(const [j,{c,col,price,x,y}] of extra.entries()){
     const py=219+22*j,short=Array.from(c.name).slice(0,14).join('');
     text+=`<g data-note="${c.id}"><circle cx="${x}" cy="${y}" r="9" fill="${col}"/><text class="noteText" x="${x}" y="${y+4}" text-anchor="middle">${j+1}</text><text x="8" y="${py}" style="fill:${col};font-weight:650">${j+1}. ${esc(short)} · ${price}</text></g>`;
     h=py+10
   }
   return {svg:stems+text,h}
 }
 const eye=off=>`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M2 12Q12 -4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>${off?'<path d="M3 3L21 21" stroke="white" stroke-width="5"/><path d="M3 3L21 21"/>':''}</svg>`;
 function legendRow(id){
   const c=cards[id],p=c.rows[0],off=hidden.has(id),highlight=lit.has(id)&&!off;
   const info=[c.spec,p?.r.shop,p?(span[0]===span[1]?p.r.at.slice(11,16):periodText(iso(p.r),iso(p.r))):ui('尚無紀錄','No entries')].filter(Boolean).join(' · ');
   const grip=cards.length>1?'<span class="grip" aria-hidden="true"></span>':'';
   const label=esc(c.name+' '+c.spec);
   return `<div class="legendRow${off?' hiddenLine':''}${highlight?' bright':''}" data-series="${id}" style="--tone:${color(id)}">
    <button type="button" class="legendHit" aria-pressed="${highlight}" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown" aria-label="${label} ${p?p.price:info}">${grip}<i></i><span class="legendName"><b>${esc(c.name)}</b><small>${esc(info)}</small></span><strong>${p?p.price:'—'}</strong></button>
    <button type="button" class="lineEye" aria-label="${off?t('show'):t('hide')} ${label}">${eye(off)}</button></div>`
 }
 function readCards(u,byUnit,code){
   const mode=code+'|'+byUnit;
   if(unitKey!==mode){prices=priceLimits=null;unitKey=mode}
   cards=detail.map((g,id)=>{
     const rows=[],path=[];
     let next=null;
     for(const r of g){
       const when=stamp(r.at);
       if(iso(r)<origin[0]&&view[0]>=stamp(origin[0]+'T00:00'))break;
       if(iso(r)>origin[1]&&view[1]<=stamp(origin[1]+'T00:00')+dayMs)continue;
       const value=byUnit?displayUnitPrice(r,code)/measure(r.spec)[1]:displayUnitPrice(r,code);
       const p={r,value};
       if(when>=view[1]){next=p;continue}
       if(next){path.push(next);next=null}
       if(when<view[0]){if(path.length)path.push(p);break}
       p.price=formatCash(value,code,byUnit);rows.push(p);path.push(p)
     }
     return {id,name:g[0].name,spec:g[0].spec,rows,path}
   })
 }
 function panel(){
   init();
   const multi=detail.length>1,u=basis(detail),byUnit=unit&&!!u;
   const tag=byUnit?unitLabel(u,'price'):ui('單價','Unit price');
   // A chart always uses one currency. Keep the saved TWD series until all quotes arrive.
   let code=preferences.currency;
   for(const g of detail)for(const r of g)if(!Number.isFinite(displayUnitPrice(r)))code='TWD';
   chartCode=code;readCards(u,byUnit,chartCode);
   const records=cards.flatMap(c=>c.rows.map(p=>p.r)).sort(recent);
   const title=(multi?tag:[cards[0].name,cards[0].spec].filter(Boolean).join(' '))+quoteLabel(code);
   const switcher=u?button('unit',unit?ui('切換原價','Original price'):unitLabel(u,'compare'),'smallbutton'):'';
   const info=guideLines('zoomX','zoomY','zoomXY','pivot','pan','reset');
   if(multi&&!u)info.push(...guideLines('units'));
   let delta='';
   if(!multi&&cards[0].rows.length>1){
     const [p,prev]=cards[0].rows,diff=p.value-prev.value;
     delta=`<div class="bar read">${ui('上次價格','Previous price')}<b>${prev.price}</b></div><div class="bar read">${ui('本次價差','Change')}<b class="${diff<=0?'good':'bad'}">${diff===0?ui('持平','Unchanged'):(diff<0?ui('便宜 ','Less '):ui('貴 ','More '))+formatCash(Math.abs(diff),code,byUnit)}</b></div>`
   }
   return `<div class="chartHead">${datesButton()}${switcher}</div>
   <div class="columns chartColumns"><section class="panel chartBox"><div class="chartTitle">${tipButton('plotHelp',title,info)}</div><div id="pricePlot">${plot()}</div></section>
   <section id="readout"><div class="bar legendTitle">${tipButton('seriesHelp',t('legend'),guideLines('light','hold','hide','show'))}<small>${t('latest')}${multi?'':' · '+tag}</small></div>
   <div class="legendList">${order.map(legendRow).join('')}</div>${delta}</section></div>
   <div class="bar day"><h2>${ui('價格紀錄','Entries')}</h2><small>${ui('共 ','Total ')}${records.length}${ui(' 筆',' entries')}</small></div><div class="rows">${records.map(r=>item(r,true)).join('')}</div>`
 }
 function change(id,action){
   if(action==='all')hidden.clear();
   else if(action==='hide')hidden.add(id);
   else if(action==='show'||hidden.has(id))hidden.delete(id);
   else if(lit.has(id))lit.delete(id);else lit.add(id);
   const list=$('.legendList'),before=list.getBoundingClientRect().top;
   const focus=document.activeElement,keyboard=list.contains(focus)&&focus.matches(':focus-visible');
   const focusSelector=focus?.classList.contains('lineEye')?'.lineEye':'.legendHit';
   $('#pricePlot').innerHTML=plot();
   if(action==='all')list.innerHTML=order.map(legendRow).join('');
   else{
     const selector=`.legendRow[data-series="${id}"]`;
     $(selector).outerHTML=legendRow(id);
     if(keyboard)$(selector+' '+focusSelector).focus({preventScroll:true})
   }
   if(before<0)window.scrollBy(0,list.getBoundingClientRect().top-before)
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 // Each highlighted product contributes the same visible marker as its label.
 // Fix the center of their bounding box for the entire gesture, even if labels change.
 const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
 function focusPoint(){
   const focus=[];
   for(const c of cards){
     if(hidden.has(c.id)||!lit.has(c.id))continue;
     const p=c.rows.find(p=>p.value>=prices[0]&&p.value<=prices[1]);
     if(p)focus.push([stamp(p.r.at),p.value])
   }
   if(!focus.length)return null;
   return [0,1].map(i=>{
     const values=focus.map(p=>p[i]);
     return (Math.min(...values)+Math.max(...values))/2
   })
 }
 const gaps=([a,b])=>[Math.abs(a.clientX-b.clientX),Math.abs(a.clientY-b.clientY)];
 function axesScale(first,now){
   const motion=now.map((n,i)=>Math.abs(n-first[i]));
   return motion.map((delta,i)=>{
     // Ignore small orthogonal drift, blend in the second axis for diagonal gestures.
     const noise=Math.max(2,motion[1-i]*.22);
     const weight=clamp((delta-noise)/Math.max(3,noise),0,1);
     const ratio=(now[i]-first[i])/Math.max(26,first[i]);
     return Math.pow(Math.max(.01,1+weight*ratio),1.55)
   })
 }
 function rangeAt(pair,domain,anchor,scale,shift,minSpan){
   if(scale===1&&!shift)return pair.slice();
   const size=clamp(spanOf(pair)/scale,Math.min(minSpan,spanOf(domain)),spanOf(domain));
   const fraction=(anchor-pair[0])/spanOf(pair);
   const start=clamp(anchor-size*(fraction+shift),domain[0],domain[1]-size);
   return [start,start+size]
 }
 // A full-width domain used to clamp every horizontal drag to zero.
 // Leave room on either edge and keep at least 60% of one window in range.
 function moveTime(z,scale,shift){
   if(scale===1&&!shift)return z.time.slice();
   const size=clamp(spanOf(z.time)/scale,300000,spanOf(limits));
   const anchor=shift?z.time[0]:z.focus[0];
   const fraction=(anchor-z.time[0])/spanOf(z.time);
   const pad=size*.4;
   const lo=Math.max(limits[0]-pad,stamp('1000-01-01T00:00'));
   const hi=Math.min(limits[1]+pad,stamp('9999-12-31T00:00')+dayMs);
   if(scale<1&&size>=spanOf(limits))return limits.slice();
   const start=clamp(anchor-size*(fraction+shift),lo,hi-size);
   return [start,start+size]
 }
 function redraw(z){
   z.frame=null;
   if(!detail||!z.plotEl.isConnected)return;
   const u=basis(detail);
   readCards(u,unit&&!!u,chartCode);
   z.plotEl.innerHTML=plot();
   $('.chartDates').outerHTML=datesButton()
 }
 function beginPhase(z,touches){
   const [a,b]=touches;
   z.x=a.clientX;z.y=a.clientY;
   z.time=view.slice();z.price=prices.slice();
   z.gap=b?gaps(touches):null;
   if(!b)return;
   lastTap=null;
   const x=clamp(((a.clientX+b.clientX)/2-z.box.left-z.axis*z.px)/z.w,0,1);
   const y=clamp((z.box.top+174*z.px-(a.clientY+b.clientY)/2)/z.h,0,1);
   z.focus=focusPoint()||[view[0]+spanOf(view)*x,prices[0]+spanOf(prices)*y]
 }
 function pinchStart(e){
   const fingers=Array.from(e.touches);
   if(!detail||modal.open||!prices||!fingers.length)return;
   const plotEl=$('#pricePlot');
   if(!plotEl?.querySelector('.pricePlot')||!fingers.every(p=>plotEl.contains(p.target)))return;
   if(fingers.length>2){cancelChart();return}
   if(fingers.length===2&&e.cancelable)e.preventDefault();
   if(!zoom){
     const box=plotEl.getBoundingClientRect(),px=box.width/360,axis=axisLeft;
     zoom={plotEl,box,px,axis,w:(332-axis)*px,h:151*px,
       saved:view.slice(),savedPrice:prices.slice(),moved:false};
   }
   if(zoom.frame){cancelAnimationFrame(zoom.frame);redraw(zoom)}
   closeTips();finish(true);
   beginPhase(zoom,fingers)
 }
 function pinchMove(e){
   const z=zoom;
   if(!z||e.touches.length!==(z.gap?2:1))return;
   if(!z.plotEl.isConnected||modal.open)return cancelChart();
   let time,price;
   if(z.gap){
     const [sx,sy]=axesScale(z.gap,gaps(e.touches));
     time=moveTime(z,sx,0);
     price=rangeAt(z.price,priceLimits,z.focus[1],sy,0,5)
   }else{
     const dx=e.touches[0].clientX-z.x,dy=e.touches[0].clientY-z.y;
     if(!z.moved&&Math.hypot(dx,dy)<4)return;
     time=moveTime(z,1,dx/z.w);
     price=rangeAt(z.price,priceLimits,z.price[0],1,-dy/z.h,5)
   }
   if(e.cancelable)e.preventDefault();
   if(!z.moved){z.plotEl.style.height=z.box.height+'px';lastTap=null;z.moved=true}
   view=time.map(Math.round);
   span=[asDay(view[0]),asDay(view[1]-1)];
   prices=price;
   if(!z.frame)z.frame=requestAnimationFrame(()=>redraw(z))
 }
 function endChart(cancel){
   const z=zoom;if(!z)return;
   zoom=null;cancelAnimationFrame(z.frame);
   if(!z.moved)return;
   z.plotEl.style.height='';
   if(!z.plotEl.isConnected||!detail)return;
   if(cancel){
     view=z.saved;prices=z.savedPrice;
     span=[asDay(view[0]),asDay(view[1]-1)]
   }else if(view[0]<stamp(origin[0]+'T00:00')||view[1]>stamp(origin[1]+'T00:00')+dayMs){
     if(spanOf(view)>spanOf(z.saved)&&spanOf(prices)===spanOf(priceLimits))prices=priceLimits=null
   }
   update()
 }
 function cancelChart(){endChart(true)}
 function pinchEnd(e){
   if(!zoom)return;
   if((zoom.gap||zoom.moved)&&e.cancelable)e.preventDefault();
   if(e.touches.length===1&&zoom.gap){
     beginPhase(zoom,e.touches);return
   }
   if(!e.touches.length)endChart(false)
 }
 document.addEventListener('touchstart',pinchStart,{passive:false});
 document.addEventListener('touchmove',pinchMove,{passive:false});
 document.addEventListener('touchend',pinchEnd,{passive:false});
 document.addEventListener('touchcancel',cancelChart);
 window.addEventListener('blur',cancelChart);
 document.addEventListener('visibilitychange',cancelChart);
 let g=null,suppress=false;
 function down(e,p){
   if(g){finish(true);return}
   suppress=false;
   const row=e.target.closest('.legendRow');
   if(!row||modal.open)return;
   const list=row.parentElement;
   const id=+row.dataset.series,idx=order.indexOf(id);
   const a=g={row,id,idx,target:idx,list,x:p.clientX,y:p.clientY,py:p.clientY,dx:0,mode:'wait',pointer:e.pointerId,scroll:scrollY};
   if(order.length>1)a.timer=setTimeout(()=>{
     if(g!==a||a.mode!=='wait'||!row.isConnected||Math.abs(scrollY-a.scroll)>6)return;
     a.mode='drag';suppress=true;
     a.nodes=Array.from(list.children);
     a.rects=a.nodes.map(node=>node.getBoundingClientRect());
     a.height=a.rects[idx].height+parseFloat(getComputedStyle(list).rowGap);
     list.classList.add('sorting');row.classList.add('lift');
     drawDrag(a);
   },380)
 }
 function drawDrag(a){
   if(g!==a||a.mode!=='drag')return;
   if(!a.row.isConnected||modal.open)return finish(true);
   const edge=80,bar=$('nav')?.getBoundingClientRect();
   const floor=bar&&bar.top>innerHeight/2?bar.top:innerHeight;
   const speed=a.py<edge?-Math.min(13,(edge-a.py)/5):a.py>floor-edge?Math.min(13,(a.py-floor+edge)/5):0;
   if(speed&&Math.abs(a.py-a.y)>8)window.scrollBy(0,speed);
   const dy=a.py-a.y+scrollY-a.scroll;
   const first=a.rects[0],last=a.rects[a.rects.length-1],r=a.rects[a.idx];
   const distance=Math.max(first.top-r.top-5,Math.min(dy,last.bottom-r.bottom+5));
   const center=r.top+r.height/2+dy;
   let dest=a.idx;
   while(dest<a.rects.length-1&&center>a.rects[dest+1].top+a.rects[dest+1].height/2-a.height*.28)dest++;
   while(dest>0&&center<a.rects[dest-1].top+a.rects[dest-1].height/2+a.height*.28)dest--;
   if(dest!==a.target){
     a.target=dest;
     a.nodes.forEach((n,i)=>{
       if(i===a.idx)return;
       const shift=i>=dest&&i<a.idx?a.height:i<=dest&&i>a.idx?-a.height:0;
       n.style.transform=shift?'translateY('+shift+'px)':'';
       n.classList.toggle('swap',i===dest)
     })
   }
   a.row.style.transform=`translateY(${distance}px) scale(${reduced.matches?1:1.025})`;
   a.frame=requestAnimationFrame(()=>drawDrag(a))
 }
 function move(e,p){
   const a=g;if(!a)return;
   const dx=p.clientX-a.x,dy=p.clientY-a.y;
   if(a.mode==='wait'){
     if(Math.hypot(dx,dy)<9)return;
     clearTimeout(a.timer);
     if(Math.abs(dx)<Math.abs(dy)*1.3)return finish(true);
     a.mode='swipe';suppress=true
   }
   if(e.cancelable)e.preventDefault();
   a.py=p.clientY;a.dx=dx;
   if(a.mode==='swipe'){
     const allowed=hidden.has(a.id)?dx<0:dx>0;
     const offset=Math.sign(dx)*Math.min(74,Math.abs(dx)*(allowed ? .76 : .13));
     a.row.classList.add('sliding');
     a.row.style.transform='translateX('+offset+'px)';
     a.row.classList.toggle('armed',allowed&&Math.abs(dx)>=46)
   }
 }
 function finish(cancel=false){
   const a=g;if(!a)return;
   g=null;clearTimeout(a.timer);cancelAnimationFrame(a.frame);
   if(a.mode==='wait'||!a.row.isConnected)return;
   if(a.mode==='swipe'){
     const ok=!cancel&&(hidden.has(a.id)?a.dx<=-46:a.dx>=46);
     const old=a.row.getBoundingClientRect().left;
     if(ok)change(a.id,a.dx>0?'hide':'show');
     const row=ok?$(`.legendRow[data-series="${a.id}"]`):a.row;
     row.classList.remove('sliding','armed');row.style.transform='';
     if(!reduced.matches&&row.animate)row.animate([{transform:'translateX('+(old-row.getBoundingClientRect().left)+'px)'},{transform:'none'}],{duration:200,easing:'ease-out'});
     return
   }
   const before=a.nodes.map(n=>n.getBoundingClientRect().top);
   if(!cancel&&a.target!==a.idx){
     order.splice(a.idx,1);order.splice(a.target,0,a.id);
     const dest=a.nodes[a.target];
     a.list.insertBefore(a.row,a.target>a.idx?dest.nextSibling:dest)
   }
   a.list.classList.remove('sorting');
   for(const n of a.nodes){n.classList.remove('lift','swap');n.style.transform=''}
   const delta=a.nodes.map((n,i)=>before[i]-n.getBoundingClientRect().top);
   if(!reduced.matches)a.nodes.forEach((n,i)=>{
     if(n.animate&&(delta[i]||n===a.row))n.animate([{transform:'translateY('+delta[i]+'px) scale('+(n===a.row?1.025:1)+')'},{transform:'none'}],{duration:220,easing:'cubic-bezier(.2,.85,.3,1)'})
   })
 }
 // A normal vertical motion scrolls until long press claims the touch.
 document.addEventListener('touchstart',e=>{
   if(e.touches.length===1)down(e,e.touches[0]);else finish(true)
 },{passive:true});
 document.addEventListener('touchmove',e=>{if(g&&g.pointer==null&&e.touches.length===1)move(e,e.touches[0])},{passive:false});
 document.addEventListener('touchend',e=>{if(g&&g.pointer==null){if(g.mode!=='wait'&&e.cancelable)e.preventDefault();finish()}},{passive:false});
 document.addEventListener('touchcancel',()=>finish(true));
 document.addEventListener('pointerdown',e=>{
   if(e.pointerType==='touch'||e.button!==0)return;
   down(e,e)
 });
 document.addEventListener('pointermove',e=>{if(g?.pointer===e.pointerId)move(e,e)});
 document.addEventListener('pointerup',e=>{if(g?.pointer===e.pointerId)finish()});
 document.addEventListener('pointercancel',e=>{if(g?.pointer===e.pointerId)finish(true)});
 document.addEventListener('contextmenu',e=>{if(e.target.closest('.legendList'))e.preventDefault()});
 window.addEventListener('blur',()=>finish(true));
 document.addEventListener('visibilitychange',()=>finish(true));
 document.addEventListener('click',e=>{
   displayTip(e.target.closest('.tipButton'));
   if(suppress&&e.detail&&e.target.closest('.legendList')){suppress=false;e.preventDefault();e.stopImmediatePropagation();return}
   if(e.target.closest('#pricePlot')&&!e.target.closest('button')){
     const now=performance.now();
     if(lastTap&&now-lastTap.time<350&&Math.hypot(lastTap.x-e.clientX,lastTap.y-e.clientY)<38)apply(...origin);
     else lastTap={time:now,x:e.clientX,y:e.clientY}
     return
   }
   const row=e.target.closest('.legendRow');
   if(row){
     const id=+row.dataset.series;
     change(id,e.target.closest('.lineEye')?(hidden.has(id)?'show':'hide'):'toggle')
   }else if(e.target.closest('[data-act=chartShow]'))change(null,'all')
 },true);
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape')closeTips();
   const row=e.target.closest('.legendRow');
   if(e.key==='Escape'&&g){e.preventDefault();finish(true);return}
   if(!row||!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key))return;
   e.preventDefault();
   const id=+row.dataset.series,i=order.indexOf(id),j=i+(e.key==='ArrowUp'?-1:1);
   if(j<0||j>=order.length)return;
   order.splice(i,1);order.splice(j,0,id);
   if(j>i)row.nextElementSibling.after(row);else row.previousElementSibling.before(row);
   row.querySelector('.legendHit').focus()
 });
 return {panel,dialog,apply,tipButton,range:()=>span,all:()=>full.slice(),reset:()=>apply(...full)}
})();

function priceBack(){
 const fx=document.querySelector('#fxPanel[open]');if(fx){fx.close();return true}
 const child=document.querySelector('#entryCalendar[open]');if(child){child.close();return true}
 if(document.querySelector('#pinMap[open]')){document.querySelector('#pinMap').close();return true}
 if(photoViewer){photoViewer.dismiss();return true}
 if(modal.open){if(modal.querySelector('[aria-expanded=true]'))document.activeElement.blur();else closeBox();return true}
 if(detail){detail=null;render();return true}
 if(term[tab]){term[tab]='';selected.clear();render();return true}
 if(tab!==0){tab=0;render();return true}
 return false
}
function account(){
 const [a,b]=range,q=term[2],report=accountingReport(q),{budget,rows,remaining}=report;
 return tabs('range',accountChoices(),preset,'accountChoices')+
 '<div class="bar day">'+button('rangeEdit',ic('CalendarRange')+a.replaceAll('-','/')+(a===b?'':' – '+b.slice(a.slice(0,4)===b.slice(0,4)?5:0).replaceAll('-','/')),'link')+'</div>'+
 periodEditor(a,b)+
 '<div class="columns accountStats">'+spendingChart(report)+
 '<section>'+ui('<div class="bar read">累計支出<b>','<div class="bar read">Total spent<b>')+report.spentText+'</b></div>'+
 (budget==null?'':'<div class="bar read">'+(remaining<0?ui('超支金額','Over budget'):ui('剩餘預算','Remaining'))+'<strong class="'+(remaining<0?'bad':'good')+'">'+formatCash(Math.abs(remaining),report.code)+'</strong></div>')+
 (q?ui('<div class="bar read">搜尋小計<b>','<div class="bar read">Subtotal<b>')+sumCash(rows)+'</b></div>':'')+
 button('ledgerDays',ui('消費明細','Purchases'),'muted full cross')+'</section></div>'+
 (q?ui('<h2 class="day">符合的消費紀錄</h2><div class="rows">','<h2 class="day">Matching purchases</h2><div class="rows">')+sortTools('matches')+(rows.length?receiptRows(sortedReceipts(rows,'matches'),true):blank(ui('沒有符合的消費','No matching purchases')))+'</div>':'')
}

async function saveFile(){
 const name='PriceSlider-'+today()+'.json',file=new File([JSON.stringify(data)],name,{type:'application/json'});
 if(isAppleMobile()&&navigator.canShare?.({files:[file]})){
   try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}
 }
 const url=URL.createObjectURL(file),a=document.createElement('a');
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
$('#restore').onchange=async e=>{let file=e.target.files[0];e.target.value='';if(!file)return;try{backup=JSON.parse(await file.text());if(!validBackup(backup))throw Error();confirmBox(ui('還原備份？','Restore backup?'),ui('將以備份中的 ','Replace your current ledger with ')+backup.records.length+ui(' 筆紀錄和預算取代目前的個人帳本，建議先匯出現有資料。',' entries and budgets from the backup? Export your current data first.'),'restore',ui('還原','Restore'))}catch{backup=null;notice(ui('備份格式不正確','Invalid backup'))}}
let press=null,blockUntil=0;
function stop(){clearTimeout(press?.timer);press=null}
document.addEventListener('pointerdown',e=>{stop();let row=e.target.closest('[data-row]');if(!row||e.button!==0||e.target.closest('label,.more'))return;
 let {clientX:x,clientY:y}=e;press={x,y,timer:setTimeout(()=>{blockUntil=Date.now()+650;let id=row.dataset.row;row.classList.contains('purchase')?wholeActions(id):row.classList.contains('candidate')?groupBox(id):actions(id);stop()},550)}});
document.addEventListener('pointermove',e=>{if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)stop()});
for(let a of ['pointerup','pointercancel','scroll'])document.addEventListener(a,stop,true);
document.addEventListener('contextmenu',e=>{if(e.target.closest('[data-row]'))e.preventDefault()});
document.addEventListener('input',e=>{if(e.target.id==='query'){term[tab]=e.target.value;if(tab===1)selected.clear();update()}});
document.addEventListener('change',e=>{if(e.target.id==='pickAll'){
 const keyboard=e.target.matches(':focus-visible');
 selected.clear();
 if(e.target.checked)for(const group of candidates())selected.add(key(group[0]));
 update();
 if(keyboard)$('#pickAll')?.focus({preventScroll:true});
 return
}if(e.target.dataset.pick){let r=data.records.find(r=>r.id===e.target.dataset.pick),k=key(r);selected.has(k)?selected.delete(k):selected.add(k);update()}});
modal.addEventListener('cancel',()=>{endPhotoJob();editing=null});
document.addEventListener('click',async e=>{
 if(Date.now()<blockUntil&&e.target.closest('[data-row]'))return;
 let b=e.target.closest('[data-act]');if(!b)return;let {act:a,id}=b.dataset;
 switch(a){
 case 'tab':switchTab(+id);break;
 case 'preferences':preferencesBox();break;
 case 'menu':toolsMenu();break;
 case 'installGuide':closeBox();openInstallGuide(false);break;
 case 'profiles':profilesBox();break;
 case 'openProfile':followProfile(e,b);break;
 case 'close':closeBox();break;

 case 'help':showUsage();break;

 case 'export':saveFile();break;
 case 'import':$('#restore').click();break;
 case 'restore':if(backup&&await commit(backup)){backup=null;await resetBook();notice(ui('已還原帳本','Backup restored'))}break;
 case 'new':editor('');break;
 case 'receiptOpen':{const card=b.closest('.purchase'),panel=card.querySelector('.purchaseDetails');panel.hidden=!panel.hidden;b.setAttribute('aria-expanded',String(!panel.hidden));break}
case 'receiptActions':wholeActions(id);break;
case 'askReceipt':askReceipt(id);break;
case 'edit':editor(id);break;
 case 'again':editor(id,true);break;
 case 'actions':actions(id);break;
 case 'group':groupBox(id);break;
 case 'askDelete':askDelete(id);break;
 case 'deleteReceipt':case 'delete':if(await commit({...data,records:withoutItem(id,a==='deleteReceipt')})){selected.clear();detail=null;closeBox();render(false);notice(ui('已刪除一筆紀錄','Entry deleted'))}break;
 case 'cam':case 'album':choosePhotos(a);break;
 case 'showPhotos':browsePhotos(id);break;
 case 'less':case 'more':{let el=b.closest('.step').querySelector('input');el.value=Math.min(9999,Math.max(1,(Number(el.value)||0)+(a==='less'?-1:1)));el.dispatchEvent(new Event('input',{bubbles:true}));break}
 case 'sortList':toggleOrder(b);break;
 case 'filter':filter=+id;selected.clear();$('.compareFilters').outerHTML=compareFilters();update();break;
 case 'date':month=date.slice(0,7);dateDialog();break;
 case 'chartDate':comparison.dialog();break;
 case 'chartReset':comparison.reset();break;
 case 'month':month=id;if(modal.open)dateDialog();else update();break;
 case 'toHome':tab=0;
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
 
 case 'homeBudget':if(data.budgets[homeKey()]==null){$('.dayBudget input').focus()}else{tab=2;term[2]='';syncAccount(date,homeEnd);render()}break;
 case 'catalog':viewingCatalog=!viewingCatalog;render();break;
 case 'prior':{let r=data.records.find(v=>v.id===id);if(!r)break;tab=1;selected.clear();showHistory(new Set([key(r)]));break}
 case 'listKey':case 'listDir':changeSorting(b);break;case 'chartPage':turnChartPage(b);break;case 'spendGroup':showSpending(id);break;case 'ledgerDays':daysBox();break
 }
});
(async()=>{try{db=await openDB();await resetBook();readSharedShop();startPWA();}catch(e){console.error(e);app.innerHTML=ui('<p>無法開啟本機帳本，請允許網站儲存資料並確認空間足夠，再重新整理。</p>','<p>Cannot open ledger. Check site storage permissions and space, then reload.</p>')}})();


// The build fills in the two fixed profile URLs from the profile allowlist.
function profilesBox(){
 const linked='<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true"><rect width="24" height="24" rx="4" fill="#0a66c2"/><path fill="#fff" d="M4.2 9h3.3v11H4.2zM9.8 9H13v1.5h.05a3.65 3.65 0 0 1 3.3-1.79c3.43 0 4.07 2.17 4.07 5V20H17v-5.6c0-1.34-.03-3-1.84-3-1.86 0-2.13 1.44-2.13 2.9V20H9.8z"/><circle fill="white" cx="5.85" cy="5.56" r="1.96"/></svg>';
 const github='<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true" fill="#20252b"><path d="M12 .6a11.7 11.7 0 0 0-3.7 22.8c.59.1.8-.26.8-.57v-2.18c-3.26.7-3.95-1.39-3.95-1.39-.53-1.35-1.3-1.71-1.3-1.71-1.06-.73.08-.71.08-.71 1.17.08 1.79 1.2 1.79 1.2 1.05 1.8 2.75 1.28 3.42.98.1-.76.4-1.28.74-1.57-2.61-.29-5.35-1.3-5.35-5.8 0-1.29.46-2.34 1.21-3.16-.12-.3-.52-1.5.12-3.11 0 0 .99-.32 3.23 1.2a11.1 11.1 0 0 1 5.86 0c2.24-1.52 3.22-1.2 3.22-1.2.65 1.61.25 2.81.13 3.11.75.82 1.2 1.87 1.2 3.16 0 4.51-2.75 5.5-5.36 5.8.42.36.8 1.08.8 2.17v3.21c0 .32.21.68.81.57A11.7 11.7 0 0 0 12 .6Z"/></svg>';
 const arrow='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 18 18 6M7 6h11v11"/></svg>';
 const profile=(url,icon,name,handle)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer" data-act="openProfile">'+icon+'<span><strong>'+name+'</strong><small>'+handle+'</small></span>'+arrow+'</a>';
 box(ui('開發者','Developer'),'<div class="profileLinks">'+profile('https://www.linkedin.com/in/yihsuan-huang-923a05310/',linked,'LinkedIn','Yi-Hsuan Huang')+profile('https://github.com/slider60213',github,'GitHub','@slider60213')+'</div>','profileDialog')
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
 const label=oldestFirst?ui('舊到新','Oldest'):ui('新到舊','Newest'),next=oldestFirst?ui('新到舊','Newest'):ui('舊到新','Oldest');
 const paths=oldestFirst?'M4 5h4M4 12h7M4 19h10M18 20V4m-4 4 4-4 4 4':'M4 5h10M4 12h7M4 19h4M18 4v16m-4-4 4 4 4-4';
 return button('sortList','<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths+'"/></svg><span>'+label+'</span>','orderButton','',ui('依時間排序，','Sort by date, ')+label+ui('，點按改為','. Switch to ')+next)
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
const budgetName=()=>date===homeEnd?(date===today()?ui('本日預算','Budget'):md(date)+ui(' 預算',' Budget')):countDays(date,homeEnd)+ui(' 天預算',' day budget');
const stampDay=d=>d.replaceAll('-','/');
function periodText(a,b){
 const year=a.slice(0,4)!==today().slice(0,4)||a.slice(0,4)!==b.slice(0,4);
 const tag=d=>year?stampDay(d):md(d);
 return a===b?tag(a):tag(a)+' – '+tag(b)
}
function syncAccount(a,b){
 range=[a,b];preset=['today','week','month'].find(k=>period(k).join('/')===range.join('/'))||'custom'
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
   const tight=date===today()?ui('今天 ','Today ')+md(date):date.slice(0,4)===today().slice(0,4)?showDay(date).replaceAll(' ',''):stampDay(date);
   caption='<span class="wideDate">'+(english()?title.replaceAll(' / ','/'):title.replaceAll(ui(' 月 ',' / '),ui('月','/')).replace(ui(' 日',' '),ui('日','')).replace(ui(' 年 ',' / '),ui('年','/')))+'</span><span class="tightDate">'+tight+'</span>'
 }else{
   label=stampDay(date)+ui(' 至 ',' to ')+stampDay(homeEnd)+ui('，共 ',',  ')+countDays(date,homeEnd)+ui(' 天',' days');
   caption=periodText(date,homeEnd).length>16?'<span class="twoDates">'+stampDay(date)+'<br>'+stampDay(homeEnd)+'</span>':'<span class="datePair">'+periodText(date,homeEnd)+'</span>'
 }
 return ui('<button type="button" class="calendarButton" data-act="date" aria-haspopup="dialog" aria-controls="modal" aria-label="選擇日期，','<button type="button" class="calendarButton" data-act="date" aria-haspopup="dialog" aria-controls="modal" aria-label="Select dates, ')+label+'">'+ic('CalendarDays',21)+caption+ic('ChevronDown',17)+'</button>'
}
function homeRows(shown){
 if(date===homeEnd)return '<div class="rows">'+receiptRows(shown)+'</div>';
 const perDay=new Map();
 for(const r of shown){const d=r.at.slice(0,10);if(!perDay.has(d))perDay.set(d,[]);perDay.get(d).push(r)}
 return Array.from(perDay,([d,rows])=>'<div class="bar dayGroup"><b>'+periodText(d,d)+'</b><small>'+sumCash(rows.filter(r=>r.bought))+'</small></div><div class="rows">'+receiptRows(rows)+'</div>').join('')
}
function savedPeriods(){
 const rows=Object.entries(data.budgets).reverse().map(([k,v])=>button('openSaved','<span>'+periodText(...k.split('/'))+'</span><b>'+budgetCash(data,k)+'</b>','bar',k));
 box(ui('已設預算','Saved budgets'),'<div class="menu savedBudgets">'+rows.join('')+'</div>')
}
function rangeCaption(a,b){
 return periodText(a,b)+(a===b?ui('　單日',' · One day'):ui('　共 ',' · Total ')+countDays(a,b)+ui(' 天',' days'))
}
function calendarContent(m,a,b,kind){
 const first=m+'-01',offset=new Date(first+'T12:00').getDay();
 const prev=plus(first,-1).slice(0,7),next=plus(first,32).slice(0,7);
 const budgetRanges=calendarBudgets(kind,first,offset);const spent=new Set((detail?detail.flat():data.records.filter(r=>r.bought)).map(r=>r.at.slice(0,10)));
 let days='';
 for(let i=0;i<42;i++){
   const d=plus(first,i-offset);
   if(!validDay(d)){days+='<i></i>';continue}
   const planned=budgetRanges.some(([lo,hi])=>lo<=d&&d<=hi);days+=button('dateSet',Number(d.slice(-2)),dayStyle(d,a,b)+(planned?' budgeted':'')+(d.slice(0,7)!==m?' adjacent':'')+(spent.has(d)?' spent':'')+(d===today()?' today':''),d,[d,planned&&guideLines('budgetMark')[0],spent.has(d)&&kind!=='entry'&&guideLines(kind==='chart'?'priceDot':'spentDot')[0]].filter(Boolean).join(' · '))
 }
 return '<div class="bar">'+(m==='1000-01'?'<i></i>':ib('month','ChevronLeft',ui('上個月','Previous month'),prev))+monthHeading(m)+(m==='9999-12'?'<i></i>':ib('month','ChevronRight',ui('下個月','Next month'),next))+'</div><div class="grid7">'+[...ui('日一二三四五六','SMTWTFS')].map(w=>'<span>'+w+'</span>').join('')+days+'</div>'
}
function dayStyle(d,a,b){
 return d<a||d>b?'':a===b?'chosen':d===a?'chosen fromDay':d===b?'chosen toDay':'between'
}
// Calendars commit each completed selection while keeping the dialog open.
const calText=(...values)=>values[languageIndex(preferences.language)];
function monthHeading(m){
 const y=m.slice(0,4),n=Number(m.slice(5));
 const year=button('years',y+calText(' 年','',' 年','年','년'),'yearButton',y);
 const label=english()?new Date(m+'-01T12:00').toLocaleString('en',{month:'long'})+' '+year:
   year+' '+n+calText(' 月','',' 月','月','월');
 return '<b class="monthHeading">'+label+'</b>'
}
// Range endpoints are inclusive. A zero budget still marks the date.
function calendarBudgets(kind,first,offset){
 if(kind!=='home'&&kind!=='account')return [];
 const lo=plus(first,-offset),hi=plus(first,41-offset);
 return Object.keys(data.budgets).map(k=>k.split('/')).filter(([a,b])=>a<=hi&&b>=lo)
}
function calendarHelp(kind){
 if(kind==='entry')return guideLines('day','year');
 return kind==='chart'?guideLines('day','drag','year','priceDot'):guideLines('day','drag','year','spentDot','budgetMark')
}
function calendar(kind='home',values=[date,homeEnd],m=month){
 const [a,b]=values;
 const all=kind==='chart'?button('chartReset',calText('全部日期','All dates','全部日期','全期間','전체 기간'),'link'):button('dateSet',ui('回到今天','Today'),'link',today());
 const budgets=(kind==='home'||kind==='account')&&Object.keys(data.budgets).length?button('savedPeriods',budgetBag(),'savedBag','',ui('已設預算','Saved budgets')):'';
 const manual=button('manualDates',ic('CalendarRange',17)+(kind==='entry'?ui('日期','Date'):ui('起訖日期','Date range')),'link');
 return '<div class="calendar rangePicker" data-kind="'+kind+'" data-month="'+m+'" data-a="'+a+'" data-b="'+b+'"><div class="selectionLine" role="status">'+rangeCaption(a,b)+'</div><div class="manualPane"></div><div class="monthPane">'+calendarContent(m,a,b,kind)+'</div><div class="bar calnote">'+all+budgets+manual+'</div></div>'
}
function dateDialog(){openCalendar('home')}
function periodBox(forHome){openCalendar(forHome?'home':'account')}
function openCalendar(kind,field){
 const entry=kind==='entry',day=entry&&validDay(field.value)?field.value:today();
 const pair=entry?[day,day]:kind==='chart'?comparison.range():kind==='account'?range:[date,homeEnd];
 const title=comparison.tipButton('calendarHelp',ui('選擇日期','Choose dates'),calendarHelp(kind));
 const body=calendar(kind,pair,pair[kind==='chart'?1:0].slice(0,7));
 if(!entry){box(title,body,'calendarDialog');return}
 // A second dialog preserves unsaved text, photo previews and exchange-rate fields.
 const dlg=document.createElement('dialog');
 dlg.id='entryCalendar';dlg.className='calendarDialog';dlg.setAttribute('aria-labelledby','entryDateTitle');
 dlg.innerHTML='<div class="bar dlgtitle"><h2 id="entryDateTitle">'+title+'</h2>'+ib('dismissDate','X',ui('關閉','Close'))+'</div>'+body;
 dlg.dayInput=field;
 document.body.appendChild(dlg);
 dlg.onclose=()=>dlg.remove();
 dlg.showModal()
}
function bindEntryCalendar(form){
 const input=form.elements.date,label=input.closest('.stamp');
 input.setAttribute('aria-haspopup','dialog');
 label.onclick=e=>{e.preventDefault();openCalendar('entry',input)};
 input.onkeydown=e=>{if(['Enter',' ','ArrowDown'].includes(e.key)){e.preventDefault();openCalendar('entry',input)}}
}
function drawMonth(p,m){
 const state=p.dataset;
 state.month=m;
 p.querySelector('.monthPane').innerHTML=calendarContent(m,state.a,state.b,state.kind)
}
function chooseDates(p,a,b=a,show=a){
 if(!validDay(a)||!validDay(b))return;
 const kind=p.dataset.kind;
 if(kind==='entry'){a=b;show=b}
 if(a>b)[a,b]=[b,a];
 if(kind==='chart')comparison.apply(a,b);
 else if(kind==='entry'){
   const input=p.closest('dialog').dayInput;
   if(input.value!==a){
     input.value=a;
     for(const type of ['input','change'])input.dispatchEvent(new Event(type,{bubbles:true}))
   }
 }else if(kind==='account'){
   syncAccount(a,b);update()
 }else{
   if(!p.closest('dialog'))return applyHome(a,b);
   date=a;homeEnd=b;month=a.slice(0,7);syncAccount(a,b);update()
 }
 p.dataset.a=a;p.dataset.b=b;
 p.querySelector('.selectionLine').textContent=rangeCaption(a,b);
 p.querySelector('.manualPane').replaceChildren();
 drawMonth(p,show.slice(0,7));
 const dlg=p.closest('dialog');if(dlg)dlg.scrollTop=0
}
function showYears(p,start){
 const y=+p.dataset.month.slice(0,4);
 const first=Math.max(1000,Math.min(9988,start||Math.floor(y/12)*12));
 const title=first+' – '+(first+11);
 const prev=first===1000?'<i></i>':ib('yearPage','ChevronLeft',String(first-1),first-12);
 const next=first===9988?'<i></i>':ib('yearPage','ChevronRight',String(first+12),first+12);
 const grid=Array.from({length:12},(_,i)=>button('yearPick',String(first+i),first+i===y?'chosen':'',first+i)).join('');
 p.querySelector('.monthPane').innerHTML='<div class="bar yearBar">'+prev+button('backMonth',title,'yearButton')+next+'</div><div class="yearsGrid">'+grid+'</div>'
}
function manualCalendar(p){
 const pane=p.querySelector('.manualPane');
 if(pane.firstChild){pane.replaceChildren();return}
 drawMonth(p,p.dataset.month);
 const single=p.dataset.kind==='entry';
 const labels=single?[ui('日期','Date')]:[ui('開始日期','Start date'),ui('結束日期','End date')];
 pane.innerHTML='<form id="periodForm"><div class="manualFields">'+labels.map((label,i)=>'<label>'+label+'<input name="d'+i+'" type="text" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="YYYYMMDD" value="'+stampDay(i?p.dataset.b:p.dataset.a)+'"></label>').join('')+'</div><div class="dateError" role="alert"></div><div class="dateActions">'+button('manualDates',ui('取消','Cancel'),'muted')+'<button type="submit" class="save">'+(single?calText('套用','Apply','应用','適用','적용'):ui('套用期間','Apply'))+'</button></div></form>';
 const form=pane.firstChild,f=form.elements;
 const parse=v=>{
   const parts=v.trim().match(/^(\d{4})[-/]?(\d{1,2})[-/]?(\d{1,2})$/);
   return parts?parts[1]+'-'+pad(+parts[2])+'-'+pad(+parts[3]):''
 };
 form.onsubmit=e=>{
   e.preventDefault();
   const a=parse(f.d0.value),b=single?a:parse(f.d1.value);
   if(!validDay(a)||!validDay(b)||a>b){
     form.querySelector('.dateError').textContent=ui('請檢查起訖日期，可輸入 20261215','Check your dates. Example 20261215');return
   }
   chooseDates(p,a,b)
 };
 f.d0.focus();f.d0.select()
}
function calendarActions(){
 let outside=null;
 const backdrop=e=>{
   const dlg=e.target.closest('dialog.calendarDialog[open]');
   if(!dlg||dlg!==e.target)return null;
   const r=dlg.getBoundingClientRect();
   return (e.clientX<r.left||e.clientX>=r.right||e.clientY<r.top||e.clientY>=r.bottom)?dlg:null
 };
 const dismiss=dlg=>{if(dlg===modal)closeBox();else dlg.close()};
 document.addEventListener('pointerdown',e=>{outside=backdrop(e)},true);
 document.addEventListener('pointercancel',()=>outside=null,true);
 document.addEventListener('click',e=>{
   const dlg=outside;outside=null;
   if(dlg&&dlg===backdrop(e)){e.stopImmediatePropagation();dismiss(dlg);return}
   const b=e.target.closest('[data-act]');
   if(!b)return;
   const {act,id}=b.dataset;
   if(act==='dismissDate'){e.stopImmediatePropagation();dismiss(b.closest('dialog'));return}
   const p=b.closest('.rangePicker');
   if(!p)return;
   switch(act){
     case 'month':drawMonth(p,id);break;
     case 'years':showYears(p);break;
     case 'yearPage':showYears(p,+id);break;
     case 'yearPick':drawMonth(p,id+p.dataset.month.slice(4));break;
     case 'backMonth':drawMonth(p,p.dataset.month);break;
     case 'dateSet':chooseDates(p,id);break;
     case 'manualDates':manualCalendar(p);break;
     case 'chartReset':{const pair=comparison.all();chooseDates(p,...pair,pair[1]);break}
     case 'savedPeriods':{
       const pane=p.querySelector('.manualPane');
       if(pane.querySelector('.savedBudgets'))pane.replaceChildren();
       else pane.innerHTML='<div class="menu savedBudgets">'+Object.entries(data.budgets).reverse().map(([k,v])=>button('calBudget','<span>'+periodText(...k.split('/'))+'</span><b>'+budgetCash(data,k)+'</b>','bar',k)).join('')+'</div>';
       break
     }
     case 'calBudget':chooseDates(p,...id.split('/'));break;
     default:return
   }
   e.stopImmediatePropagation()
 },true)
}
bindBudgetRemoval();
calendarActions();

// Keep the calendar and scroll position intact while confirming a deletion.
function askBudgetRemoval(row){
 const key=row.dataset.id;
 if(!Object.hasOwn(data.budgets,key)||document.querySelector('#removeBudget'))return;
 const dlg=document.createElement('dialog');
 dlg.id='removeBudget';
 dlg.setAttribute('aria-labelledby','removeBudgetTitle');
 dlg.setAttribute('aria-describedby','removeBudgetInfo');
 const title=calText('刪除這筆預算？','Delete this budget?','删除这笔预算？','この予算を削除しますか？','이 예산을 삭제할까요?');
 dlg.innerHTML='<h2 id="removeBudgetTitle">'+title+'</h2><div id="removeBudgetInfo" class="bar"><span>'+
   esc(periodText(...key.split('/')))+'</span><b>'+esc(budgetCash(data,key))+'</b></div><div class="actions">'+
   '<button type="button" class="muted" autofocus>'+ui('取消','Cancel')+'</button>'+
   '<button type="button" class="danger">'+ui('確認刪除','Delete')+'</button></div>';
 document.body.append(dlg);
 dlg.onclose=()=>dlg.remove();
 dlg.oncancel=e=>{if(dlg.dataset.busy)e.preventDefault()};
 dlg.querySelector('.muted').onclick=()=>dlg.close();
 dlg.querySelector('.danger').onclick=async()=>{
   if(dlg.dataset.busy)return;
   dlg.dataset.busy='1';
   for(const btn of dlg.querySelectorAll('button'))btn.disabled=true;
   const [a,b]=key.split('/');
   if(!await commit(changeBudget(data,a,b,null))){
     delete dlg.dataset.busy;
     for(const btn of dlg.querySelectorAll('button'))btn.disabled=false;
     dlg.close();return
   }
   for(const k of pendingBudget?.keys()||[])if(k.split('|')[1]===key)pendingBudget.delete(k);
   const picker=row.closest('.rangePicker'),list=row.closest('.savedBudgets');
   dlg.close();
   row.remove();
   if(picker){
     drawMonth(picker,picker.dataset.month);
     if(!list.childElementCount){
       list.remove();
       picker.querySelector('.savedBag')?.remove()
     }
   }else if(!list.childElementCount)closeBox();
   update()
 };
 dlg.showModal()
}
function bindBudgetRemoval(){
 const selector='.savedBudgets [data-act="calBudget"],.savedBudgets [data-act="openSaved"]';
 let hold=null,held=null;
 function stopHold(){clearTimeout(hold?.timer);hold=null}
 document.addEventListener('pointerdown',e=>{
   stopHold();held=null;
   const row=e.target.closest(selector);
   if(!row||e.button!==0||!e.isPrimary)return;
   const timer=setTimeout(()=>{
     hold=null;
     if(!row.isConnected)return;
     held=row;
     askBudgetRemoval(row)
   },550);
   hold={timer,id:e.pointerId,x:e.clientX,y:e.clientY}
 },true);
 document.addEventListener('pointermove',e=>{
   if(hold&&hold.id===e.pointerId&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>10)stopHold()
 },true);
 for(const event of ['pointercancel','pointerup','scroll'])document.addEventListener(event,stopHold,true);
 window.addEventListener('blur',stopHold);
 document.addEventListener('visibilitychange',stopHold);
 document.addEventListener('contextmenu',e=>{if(e.target.closest(selector))e.preventDefault()});
 document.addEventListener('keydown',e=>{
   const row=e.target.closest(selector);
   if(row&&e.key==='Delete'){e.preventDefault();stopHold();askBudgetRemoval(row)}
 });
 // Registered before calendarActions so a long press never selects a date.
 document.addEventListener('click',e=>{
   if(held&&held.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();held=null}
 },true)
}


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
         g.picker.dataset.month=m;g.picker.querySelector('.monthPane').innerHTML=calendarContent(m,...[g.anchor,g.end].sort(),g.picker.dataset.kind);
         g.arrow=null
       },480)
     }
   }
   const target=inside&&el.closest('.grid7 [data-act=dateSet]');
   if(target&&g.end!==target.dataset.id){
     g.end=target.dataset.id;if(g.picker.dataset.kind==='entry')g.anchor=g.end;paint(g)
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
     drawMonth(g.picker,g.picker.dataset.month);
     g.picker.querySelector('.selectionLine').textContent=rangeCaption(g.picker.dataset.a,g.picker.dataset.b);return
   }
   chooseDates(g.picker,g.anchor,g.end,g.end)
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
 const key=homeKey(),amount=displayBudget(data,key),code=preferences.currency,name=budgetName();
 const bag=budgetBag();
 return '<form class="dayBudget" autocomplete="off"><label>'+bag+'<span><small><b>'+code+'</b></small><input aria-label="'+name+' ('+code+')" enterkeyhint="done" inputmode="decimal" name="dayAmount" maxlength="11" placeholder="—" value="'+(Number.isFinite(amount)?amount/100:'')+'"></span></label>'+
 ui('<button type="submit" aria-label="儲存','<button type="submit" aria-label="Save')+name+ui('" title="儲存','" title="Save')+name+'">'+ic('Check',20)+'</button></form>';
}
function bindQuickBudget(){
 const form=$('.dayBudget');
 if(!form)return;
 const account=form.classList.contains('periodBudget');
 const [d,end]=account?range:[date,homeEnd],key=d+'/'+end;
 const field=form.elements.dayAmount,initial=data.budgets[key],title=account?periodBudgetName():budgetName();
 form.dataset.day=key;
 const code=form.dataset.code||preferences.currency;
 const missing=Number.isNaN(displayBudget(data,key,code));
 const emptyHint=account?field.placeholder:'—';
 const fallback=missing?String(initial/100):emptyHint;
 const draftKey=[account?'account':'home',key,code].join('|');
 const draft=pendingBudget?.get(draftKey);
 if(draft&&draft.initial===initial&&draft.currency===budgetCode(data,key))field.value=draft.value;
 field.maxLength=14;
 function mark(){
   const editingRate=account&&missing&&document.activeElement===field;
   field.placeholder=editingRate?'—':fallback;
   const value=field.value||field.placeholder;
   form.querySelector('small b').textContent=missing&&!editingRate&&!field.value?budgetCode(data,key):code;
   form.classList.toggle('longBudget',value.length>6);
   form.style.setProperty('--amount-width',(Math.max(2,value.length)+.4)+'ch');
   form.classList.toggle('hasValue',!!field.value);const changed=field.value!==field.defaultValue;
   form.classList.toggle('dirty',changed);
   if(changed){
     if(!pendingBudget)pendingBudget=new Map();
     pendingBudget.set(draftKey,{initial,currency:budgetCode(data,key),value:field.value})
   }else pendingBudget?.delete(draftKey)
 }
 mark();
 field.oninput=mark;
 field.onfocus=()=>{mark();field.select()};field.onblur=mark;
 field.onkeydown=e=>{
   if(e.key==='Escape'){e.preventDefault();field.value=field.defaultValue;mark();field.blur()}
 };
 form.onsubmit=async e=>{
   e.preventDefault();if(form.dataset.busy)return;
   const value=field.value.trim(),p=cents(value);
   if((!value&&initial===undefined)||field.value===field.defaultValue){field.value=field.defaultValue;mark();field.blur();return}
   if(value&&!Number.isFinite(p)){field.focus();notice(guideLines('validAmount')[0]);return}
   const next=changeBudget(data,d,end,value?p:null,code);
   form.dataset.busy='1';field.readOnly=true;
   if(await commit(next)){
     pendingBudget?.delete(draftKey);
     if(form.isConnected&&((!account&&homeKey()===key&&tab===0)||(account&&range.join('/')===key&&tab===2))){
        if(!account)syncAccount(d,end);field.blur();field.defaultValue=field.value=value?String(p/100):'';mark();update();
        notice(value?title+ui('已儲存 ','Saved ')+formatCash(p,code):ui('已清除','Cleared')+title)
     }else if(app.querySelector('.dayBudget')?.dataset.day===key)update();
   }
   delete form.dataset.busy;field.readOnly=false
 }
}

function budgetBag(){return '<svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75"><path d="M9 6 6.8 2.8 10 3.6 12 2l2 1.6 3.2-.8L15 6M8 7h8M9 7c-2 1.8-6 6.1-6 10 0 3.2 2.6 4.7 5.5 4.7h7c2.9 0 5.5-1.5 5.5-4.7 0-3.9-4-8.2-6-10"/><path d="M14 12h-3a1.4 1.4 0 0 0 0 2.8h2a1.4 1.4 0 0 1 0 2.8h-3M12 10.6v1.3m0 5.8V19"/></svg>'}

function foreign(code,cents){
 return code+' '+(cents/100).toLocaleString(preferences.language,{maximumFractionDigits:2});
}
function priceControl(val,fresh=false){
 const code=fresh?preferences.currency:(val.fx?.code||'TWD'),raw=val.fx?.original??val.price;
 return '<div class="field">'+priceHeading()+'<div class="priceControl"><label class="currencySelect"><span>'+code+'</span>'+ic('ChevronDown',14)+
 ui('<select aria-label="幣別" name="currency">','<select aria-label="Currency" name="currency">')+Object.entries(currencyNames).map(([k,v])=>'<option value="'+k+'" '+(k===code?'selected':'')+'>'+k+' · '+esc(currencyName(k,v))+'</option>').join('')+
 ui('</select></label><input id="rawPrice" aria-labelledby="unitPriceText" name="price" inputmode="decimal" placeholder="例：79" maxlength="11" required value="','</select></label><input id="rawPrice" aria-labelledby="unitPriceText" name="price" inputmode="decimal" placeholder="e.g. 79" maxlength="11" required value="')+(raw===null?'':raw/100)+'"></div></div>'
}
function priceHeading(){
 return '<button type="button" id="unitPriceHint" aria-haspopup="dialog" aria-controls="fxPanel"><span id="unitPriceText">'+ui('單價','Unit price')+'</span>'+ic('Info',14)+'<small id="shortRate"></small></button>'
}
function ratePanel(){
 return '<dialog id="fxPanel" aria-labelledby="rateTitle"><div class="bar dlgtitle"><h2 id="rateTitle">'+ui('單價','Unit price')+'</h2><button type="button" class="icon closeRate" aria-label="'+ui('關閉','Close')+'">'+ic('X',21)+'</button></div>'+
 '<div class="fxInputs"><label for="fxRate"></label><input id="fxRate" name="rate" inputmode="decimal" autocomplete="off" maxlength="16" placeholder="'+ui('輸入匯率','Exchange rate')+'"><b>TWD</b>'+
 ib('refreshFx','RotateCcw',ui('重新查詢歷史匯率','Refresh historical rate'))+'</div>'+
 '<div class="fxInfo"><small role="status"></small><strong></strong></div><div class="rateGuide"></div></dialog>'
}
function bindRateDialog(form,panel){
 const opener=form.querySelector('#unitPriceHint'),rate=form.elements.rate;
 opener.onclick=()=>{if(!panel.open)panel.showModal()};
 panel.querySelector('.closeRate').onclick=()=>panel.close();
 panel.addEventListener('click',event=>{
   if(event.target!==panel)return;
   const b=panel.getBoundingClientRect();
   if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)panel.close()
 });
 rate.addEventListener('keydown',event=>{
   if(event.key==='Enter'){event.preventDefault();if(validRate(rate.value.trim()))panel.close()}
 });
 return (cc,warn=false)=>{
   const local=cc==='TWD',short=form.querySelector('#shortRate'),raw=rate.value.trim();
   short.textContent=local?'':validRate(raw)?'× '+Number(raw).toLocaleString(preferences.language,{maximumSignificantDigits:6,useGrouping:false}):warn?guideLines('enterFx')[0]:'…';
   short.classList.toggle('fxWarning',warn&&!validRate(raw));
   panel.querySelector('.fxInputs').hidden=panel.querySelector('.fxInfo').hidden=local;
   panel.querySelector('.rateGuide').innerHTML=bulletList(guideLines(...(local?['changeCode','baseCode']:['fxSource','fxDate','fxType','fxRefresh'])))
 }
}

function entryClock24(value){
 const hours=calText('小時（24 小時制）','Hour (24-hour)','小时（24 小时制）','時（24時間制）','시 (24시간)');
 const minutes=calText('分鐘','Minute','分钟','分','분');
 const part=(id,count,label)=>{
   let options='<option value="">--</option>';
   for(let i=0;i<count;i++){
     const v=String(i).padStart(2,'0');
     options+='<option value="'+v+'">'+v+'</option>'
   }
   return '<select id="'+id+'" aria-label="'+label+'">'+options+'</select>'
 };
 return '<div class="stamp entryClock" dir="ltr">'+ic('Clock3',18)+
  '<input type="hidden" name="time" value="'+esc(value.slice(0,5))+'">'+part('clockHour',24,hours)+
  '<span aria-hidden="true">:</span>'+part('clockMinute',60,minutes)+'</div>'
}
function bindClock24(form){
 const time=form.elements.time,h=form.querySelector('#clockHour'),m=form.querySelector('#clockMinute');
 const sync=()=>{
   h.value=time.value.slice(0,2);m.value=time.value.slice(3,5)
 };
 const write=e=>{
   // Clearing either part keeps date-only records possible.
   time.value=e.target.value?(h.value||'00')+':'+(m.value||'00'):'';
   time.dispatchEvent(new Event('change',{bubbles:true}))
 };
 h.onchange=m.onchange=write;
 time.addEventListener('change',sync);
 // Camera and gallery both set date and time before dispatching the date change.
 form.elements.date.addEventListener('change',sync);
 sync()
}

function attachFx(form,val,copy){
 const f=form.elements,code=f.currency,day=f.date,rate=f.rate,panel=form.querySelector('#fxPanel');
 const info=panel.querySelector('small'),converted=panel.querySelector('strong'),badge=form.querySelector('.currencySelect span');
 const state={key:'',token:'',date:'',source:'',timer:0};
 const showRate=bindRateDialog(form,panel);
 const currentKey=()=>code.value+'|'+day.value;
 function calculate(){
   const p=cents(f.price.value.trim()),q=Number(f.qty.value);
   const value=code.value==='TWD'?p*q:twdCents(p,q,rate.value.trim());
   const valid=Number.isSafeInteger(value)&&q>0&&q<10000;
   converted.textContent=valid?formatCash(value,'TWD'):'';
   if(form.recalc)form.recalc();else form.querySelector('#cost').textContent=f.bought.checked?ui('支出 ','Cost ')+(Number.isSafeInteger(p*q)?formatCash(p*q,code.value):'—'):ui('只記價格','Price only');
 }
 function label(text,warn=false){
   showRate(code.value,warn);info.textContent=text;info.classList.toggle('fxWarning',warn);calculate()
 }
 function setRate(x,tag){
   rate.value=x.rate;state.date=x.date;state.source=x.source;
   label((x.source==='manual'?ui('手動匯率','Manual rate'):(x.date!==day.value?ui('採用 ','Rate from ')+x.date.replaceAll('-','/'):ui('當日匯率','Daily rate')))+(tag?' · '+tag:''),x.date!==day.value);
 }
 function refresh(force=false){
   const key=currentKey();
   if(!force&&state.key===key)return calculate();
   const keep=force&&state.key===key&&validRate(rate.value.trim())&&!!state.source;
   clearTimeout(state.timer);state.key=key;state.token=uid();
   const token=state.token,cc=code.value,d=day.value;
   badge.textContent=cc;
   if(!keep){rate.value='';state.date='';state.source=''}
   if(cc==='TWD'){showRate(cc);return calculate()}
   panel.querySelector('label').textContent='1 '+cc+' =';
   if(!validDay(d))return label(ui('請選擇有效日期','Choose a valid date'),true);
   if(!force&&!copy&&val.fx&&val.fx.code===cc&&val.at.slice(0,10)===d)return setRate(val.fx,ui('已儲存','Saved'));
   if(d>today()||d<'1948-01-01')return label(ui('日期無報價，請輸入匯率','No quote. Enter rate.'),true);
   label(ui('查詢歷史匯率中…','Looking up rate…'));
   const active=()=>form.isConnected&&token===state.token&&key===currentKey();
   function failed(){
     if(active())label(keep?ui('查詢失敗，保留原匯率','Lookup failed. Keeping saved rate.'):ui('查無匯率，請手填或重試','No rate found. Enter it or retry.'),true)
   }
   function begin(){
     if(!active())return;
     getRate(cc,d,!!force).then(x=>{
       if(!active())return;
       if(x.code!==cc||!validRate(x.rate)||!validDay(x.date)||x.date>d||x.date<plus(d,-10))return failed();
       setRate({...x,source:'frankfurter'},x.cached?ui('快取','Cached'):'Frankfurter')
     }).catch(failed)

   }
   state.timer=setTimeout(begin,force?0:300);
 }
 function change(e){
   if(e.target===rate){
     clearTimeout(state.timer);state.token='';state.source='manual';state.date=day.value;
     const ok=validRate(rate.value.trim());label(ok?ui('手動匯率','Manual rate'):ui('請填正數，最多 10 位小數','Use a positive rate with up to 10 decimals'),!ok);
   }else refresh()
 }
 form.addEventListener('input',change);
 day.addEventListener('change',()=>refresh());
 code.addEventListener('change',()=>refresh());
 panel.querySelector('[data-act=refreshFx]').onclick=()=>refresh(true);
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
function setupSuggestions(form,line=null,suffix='') {
 const f=line||form.elements;
 const list=document.createElement('div');
 list.className='entryChoices';
 list.id='entryChoices'+suffix;
 list.setAttribute('role','listbox');
 list.hidden=true;
 let active=null, current=-1;
 const fields=[f.product,f.spec,f.shop].filter(Boolean);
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
   const peer=input===f.shop?f.place:f.qty;
   peer.closest('.field').after(list);
   list.setAttribute('aria-label',(input.getAttribute('aria-label')||input.closest('.field').textContent)+ui('建議',' suggestions'));
   const ordered=Array.from(matches).sort(([a],[b])=>Number(b.startsWith(query))-Number(a.startsWith(query)));
   for(const [,value] of ordered.slice(0,5)){
     const choice=document.createElement('button');
     choice.type='button';
     choice.tabIndex=-1;
     choice.id='entryChoice'+suffix+'-'+list.childElementCount;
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
   if(line)line.detach=()=>{observer.disconnect();detach.disconnect()};detach.observe(modal,{childList:true,attributes:true,attributeFilter:['open']});
 }
}

// Buttons and horizontal gestures use the same page transition.
// Buttons and horizontal gestures use the same page transition.
const tabOrder=[2,0,1];
let pendingBudget=null;
function switchTab(next){
 if(!tabOrder.includes(next))return;
 viewingCatalog=false;tab=next;detail=null;render()
}

function attachTabSwipe(){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let gesture=null,animation=null,ignoreClick=false;
 const excluded='#pricePlot,.legendList,dialog,nav,input,textarea,select,label,[contenteditable],.rangePicker,.dayBudget,.search,.entryChoices,.photoStage,.rowPhotos,.stamp,.dateField';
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
   if(!(e.target instanceof Element)||e.button!==0||!e.isPrimary||blocked()||e.target.closest(excluded))return;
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
   const edge=(dx>0&&g.from===tabOrder[0])||(dx<0&&g.from===tabOrder[tabOrder.length-1]);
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
   const dest=tabOrder[tabOrder.indexOf(g.from)+(dx<0?1:-1)],limit=Math.min(84,Math.max(44,innerWidth*.15));
   if(blocked()||g.from!==tab||Math.abs(scrollY-g.scroll)>8||dest===undefined||Math.abs(dx)<limit||Math.abs(dx)<1.5*Math.abs(dy)){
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



// Keep typing, active chart gestures and the open calendar intact during a background refresh.
let interacting=false;
document.addEventListener('pointerdown',()=>{interacting=true},true);
for(const ev of ['pointerup','pointercancel'])document.addEventListener(ev,()=>{interacting=false},true);
function scheduleDisplayUpdate(){
 if(quoteRefresh)return;
 function refresh(){
   if(interacting||modal.open||app.querySelector('.dayBudget:focus-within, .dayBudget[data-busy], .rangePicker.dragging, .legendRow.dragging')){
     quoteRefresh=setTimeout(refresh,350);return
   }
   quoteRefresh=0;
   if(data&&app.querySelector('#body')){
     if(tab===0&&app.querySelector('#query:focus')){updateHomeLists();app.querySelector('.overview').outerHTML=summary()}
     else update()
   }
 }
 quoteRefresh=setTimeout(refresh,140)
}
function refreshQuotes(){
 if(!data||navigator.onLine===false||!displayQuotes.size)return;
 for(const row of displayQuotes.values())if(row.failed||!row.rate)row.checked=0;
 scheduleDisplayUpdate()
}
window.addEventListener('online',refreshQuotes);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshQuotes()});
function itemAmount(r){
 const code=sourceCode(r),value=displayValue(r,r.qty),converted=Number.isFinite(value)&&code!==preferences.currency;
 const price=converted?money(value):originalCash(r,r.qty);
 const orig=converted?'<small class="fxOriginal">'+originalCash(r,r.qty)+'</small>':'';
 const detail=!r.bought?ui('只記價格','Price only'):r.qty===1?ui('已購買','Bought'):recordCash(r)+' × '+r.qty;
 return price+orig+'<small class="'+(r.bought?'good':'warn')+'">'+detail+'</small>'
}
function candidateCash(r,u){
 const v=displayUnitPrice(r),scale=u?measure(r.spec)[1]:1;
 return Number.isFinite(v)?money(v/scale,!!u):formatCash(originalUnit(r)/scale,sourceCode(r),!!u)
}
function quoteLabel(code){
 return code==='TWD'?ui('（新臺幣）',' (TWD)'):' ('+code+')'
}

// A receipt groups ordinary price records. Only its first item owns the photo payload.
function receiptIndex(){
 if(receiptIndex.rows!==data.records){
   const map=new Map();
   for(const r of data.records)if(r.receipt){
     if(!map.has(r.receipt))map.set(r.receipt,[]);
     map.get(r.receipt).push(r)
   }
   receiptIndex.rows=data.records;receiptIndex.map=map
 }
 return receiptIndex.map
}
function receiptOf(r){return r?.receipt?receiptIndex().get(r.receipt)||[r]:[r]}
function photoOwner(r){return r.receipt&&!r.photo?receiptOf(r)[0]:r}
function receiptTitle(rs){return rs.length+' '+merchantText('itemCount')}
function receiptRows(rows,dated=false){
 const seen=new Set();
 return rows.map(r=>{
   if(!r.receipt)return item(r,dated);
   if(seen.has(r.receipt))return '';
   seen.add(r.receipt);
   const rs=receiptOf(r),first=rs[0];
   const title=first.shop||first.name,loc=first.place;
   const time=dated?datestr(first):first.at.slice(11);
   const sub=rs.map(v=>button('edit','<span class="grow"><strong>'+esc(v.name)+'</strong><small>'+esc([v.spec,recordCash(v)+' × '+v.qty].filter(Boolean).join(' · '))+'</small></span><b>'+recordCash(v,v.qty)+'</b>','purchaseDetail',v.id)).join('');
   return '<div class="row purchase" data-row="'+first.id+'"><div class="purchaseTop">'+
    (rowPhotos(first)||thumbnail(first))+
    '<button type="button" class="purchaseToggle" data-act="receiptOpen" aria-expanded="false">'+
    '<strong>'+esc(title)+'</strong><b>'+sumCash(rs)+'</b>'+
    (loc?'<span class="purchasePlace">'+ic('PinPS',16)+esc(loc).replace(/(\d+(?:-\d+)?\s*號)/g,'<span class="streetNo">$1</span>')+'</span>':'')+
    '<span class="purchaseMeta"><span class="lineCount">'+receiptTitle(rs)+ic('ChevronDown',16)+'</span>'+esc(time)+
    (!first.bought?'<span class="warn">'+ui('只記價格','Price only')+'</span>':'')+'</span></button>'+
    ib('receiptActions','EllipsisVertical',ui('商品操作','Item actions'),first.id,'more')+'</div>'+
    '<div class="purchaseDetails" hidden>'+sub+'</div></div>'
 }).join('')
}
function wholeActions(id){
 const r=data.records.find(x=>x.id===id);if(!r)return;
 const rows=receiptOf(r);
 box(ui('商品操作','Item actions'),'<div class="book">'+(rowPhotos(r)||thumbnail(r))+'<div class="grow"><b>'+esc(r.shop||r.name)+'</b><small>'+receiptTitle(rows)+' · '+sumCash(rows)+'</small></div></div><div class="menu">'+
 button('edit',ic('Pencil')+merchantText('basketEdit'),'',id)+button('askReceipt',ic('Trash2')+merchantText('deleteAll'),'bad',id)+'</div>')
}
function askReceipt(id){
 const r=data.records.find(x=>x.id===id);if(!r)return;
 const rows=receiptOf(r);
 confirmBox(merchantText('deleteAll')+'？',esc(r.shop||r.name)+' · '+receiptTitle(rows)+' · '+sumCash(rows)+'<br>'+esc(rows.map(v=>v.name).join('、')),'deleteReceipt',ui('確認刪除','Delete'),id)
}
function withoutItem(id,whole){
 const r=data.records.find(v=>v.id===id);
 if(!r)return data.records;
 const rows=receiptOf(r);
 if(whole&&r.receipt)return data.records.filter(v=>v.receipt!==r.receipt);
 const next=rows.filter(v=>v.id!==id);
 return data.records.filter(v=>v.id!==id).map(v=>{
   if(v!==next[0])return v;
   const keep={...v,photo:rows[0].photo,extraPhotos:rows[0].extraPhotos||[]};
   if(next.length===1)delete keep.receipt;
   return keep
 })
}

function bindBasket(form,original,chosen){
 const f=form.elements,fields=form.querySelector('.fields');
 const wrap=document.createElement('div'),base=document.createElement('section');
 wrap.className='lineItems';base.className='lineItem';
 const head=document.createElement('div'),rows=document.createElement('div');
 head.className='lineHeading';rows.className='lineRows';
 const controls=[...fields.children].slice(0,4);
 const [name,spec,price,qty]=controls;
 const labels=[ui('商品名稱','Item name'),ui('規格','Size'),ui('單價','Unit price'),ui('數量','Quantity')];
 const hint=price.querySelector('#unitPriceHint'),currency=price.querySelector('.currencySelect');
 const exchange=document.createElement('div');exchange.className='purchaseCurrency';
 const rate=hint.querySelector('#shortRate');
 exchange.append(currency,rate);
 rate.onclick=()=>hint.click();
 form.querySelector('.cost').insertBefore(exchange,form.querySelector('#cost'));
 head.innerHTML='<button type="button" class="lineAdd" aria-label="'+merchantText('lineAdd')+'">'+ic('Plus',20)+'</button><span>'+labels[0]+'</span><span>'+labels[1]+'</span>';
 const qtyLabel=document.createElement('span');qtyLabel.textContent=english()?'Qty':labels[3];
 if(english())hint.querySelector('span').textContent='Price';
 head.append(hint,qtyLabel);
 base.innerHTML='<button type="button" class="lineRemove">'+ic('Minus',18)+'</button>';
 const keys=['product','spec','price','qty'];
 const examples=[['鮮奶','Milk','鲜奶','牛乳','우유'][languageIndex(preferences.language)],'1 L','79','1'];
 controls.forEach((cell,i)=>{
   const input=f[keys[i]];
   input.placeholder=examples[i];cell.replaceChildren(input);
   cell.className='field lineCell';
   base.append(cell)
 });
 fields.prepend(wrap);wrap.append(head,rows);rows.append(base);
 const template=base.cloneNode(true),lines=[];
 let serial=0;
 form.lines=lines;
 function recalc(){
   const cc=f.currency.value;
   const sum=lines.reduce((a,l)=>a+cents(l.price.value.trim())*Number(l.qty.value),0);
   const valid=lines.every(l=>l.price.value.trim()&&Number.isInteger(+l.qty.value)&&+l.qty.value>0&&+l.qty.value<=9999)&&Number.isSafeInteger(sum);
   form.querySelector('#cost').textContent=f.bought.checked?ui('支出 ','Cost ')+(valid?formatCash(sum,cc):'—'):ui('只記價格','Price only')
 }
 form.recalc=recalc;
 function sync(){
   for(const [i,line] of lines.entries()){
     line.el.querySelector('.lineRemove').hidden=lines.length===1;
     line.el.querySelector('.lineRemove').setAttribute('aria-label',merchantText('lineLess')+' '+(i+1));
     keys.forEach((k,j)=>line[k].setAttribute('aria-label',labels[j]+' '+(i+1)));
   }
   wrap.classList.toggle('single',lines.length===1);
   recalc()
 }
 function add(at,r){
   const first=lines.length===0,el=first?base:template.cloneNode(true);
   const suffix=first?'':'_'+(++serial);
   const line={el,id:r?.id||''};
   for(const key of keys){
     line[key]=el.querySelector('[name="'+key+'"]');line[key].name=key+suffix;
     line[key].removeAttribute('aria-labelledby');
     line[key].addEventListener('focus',()=>{
       if(key==='qty')line.qty.select()
     });
   }
   line.product.id='lineProduct'+suffix;line.price.id='rawPrice'+suffix;
   if(!first){
     line.price.value=r?originalUnit(r)/100:'';
     line.product.value=r?.name||'';line.spec.value=r?.spec||'';line.qty.value=r?.qty||1;
     lines[at-1].el.after(el);
     setupSuggestions(form,line,suffix);
   }
   lines.splice(at,0,line);
   el.querySelector('.lineRemove').onclick=()=>{
     if(lines.length<2)return;
     let i=lines.indexOf(line);
     if(i===0){
       const second=lines[1];line.id=second.id;
       for(const key of ['product','spec','price','qty'])line[key].value=second[key].value;
       i=1
     }
     const removed=lines.splice(i,1)[0];removed.detach?.();removed.el.remove();sync()
   };
   return line
 }
 head.querySelector('.lineAdd').onclick=()=>{
   const created=add(lines.length);sync();
   created.product.focus({preventScroll:true});created.el.scrollIntoView({block:'nearest'})
 };
 add(0,original[0]);
 for(const r of original.slice(1))add(lines.length,r);
 sync();
 const target=chosen&&lines.find(l=>l.id===chosen.id);
 if(target&&target!==lines[0])requestAnimationFrame(()=>target.el.scrollIntoView({block:'center'}));
 return lines
}
function assemblePurchase(form,original,amountForRecord){
 const f=form.elements,lines=form.lines;
 const receipt=lines.length>1?(original[0]?.receipt||uid()):null;
 const shared={at:f.date.value+(f.time.value?'T'+f.time.value.slice(0,5):''),shop:f.shop.value.trim(),place:f.place.value.trim()||(form.point?pointText(form.point):''),...(form.point?{point:form.point}:{}),note:f.note.value.trim(),bought:f.bought.checked,...(receipt?{receipt}:{})};
 const list=[];
 for(const line of lines){
   const price=cents(line.price.value.trim()),qty=Number(line.qty.value);
   function invalid(field,msg){field.focus();notice(msg);return null}
   if(!line.product.value.trim())return invalid(line.product,ui('請輸入商品名稱','Enter an item name'));
   if(!Number.isFinite(price))return invalid(line.price,ui('單價請填 0 以上的數字，最多兩位小數','Enter a price of 0 or more with up to two decimals'));
   if(!Number.isInteger(qty)||qty<1||qty>9999)return invalid(line.qty,ui('數量請填 1 到 9999 的整數','Enter a whole quantity from 1 to 9999 '));
   const amount=amountForRecord(price,qty);
   if(!amount){form.querySelector('#unitPriceHint').click();return invalid(f.rate,ui('請等待匯率查詢，或手動填入匯率','Wait for the exchange rate or enter one manually'))}
   if(amount.invalid)return invalid(line.price,ui('折合新臺幣金額過大','Converted amount is too large'));
   list.push({...shared,id:line.id||uid(),name:line.product.value.trim(),spec:line.spec.value.trim(),qty,...amount,photo:list.length?'':editing.photos[0]||'',extraPhotos:list.length?[]:editing.photos.slice(1)})
 }
 const ids=new Set(original.map(r=>r.id));
 return {rec:list[0],v:{...data,records:[...list,...data.records.filter(x=>!ids.has(x.id))]}}
}

function periodBudgetName(){return ui('期間預算','Period budget')}
function periodEditor(a,b){
 const key=a+'/'+b;
 const code=preferences.currency,amount=displayBudget(data,key,code);
 const value=Number.isFinite(amount)?amount/100:'';
 const name=periodBudgetName(),save=ui('儲存','Save')+' '+name;
 return '<div class="periodRow"><label for="periodAmount">'+name+'</label>'+
   '<form class="dayBudget periodBudget" data-code="'+code+'" autocomplete="off">'+
   '<label><small><b>'+code+'</b></small><input id="periodAmount" name="dayAmount" aria-label="'+name+' ('+code+')" inputmode="decimal" enterkeyhint="done" maxlength="14" value="'+value+'" placeholder="'+ui('未設定','Not set')+'">'+ic('Pencil',17)+'</label>'+
   '<button type="submit" aria-label="'+save+'" title="'+save+'">'+ic('Check',20)+'</button></form></div>'
}

function accountChoices(){
 return [['today',calText('本日','Today','本日','今日','오늘')],
         ['week',calText('本週','Week','本周','今週','이번 주')],
         ['month',ui('本月','Month')],['custom',ui('自訂','Custom')]]
}

// Sort the displayed purchases, never the underlying item lines.
function sortState(scope){
 const cache=sortState.cache??=new Map();
 if(!cache.has(scope)){
   let flags='';
   try{flags=localStorage.getItem('price-slider.sort.'+scope)||''}catch{}
   cache.set(scope,{price:flags[0]==='p',asc:flags[1]==='a'})
 }
 return cache.get(scope)
}
function sortTools(scope){
 const {price,asc}=sortState(scope);
 const byTime=calText('時間','Time','时间','日時','시간');
 const byCost=scope==='home'?calText('價格','Price','价格','価格','가격'):calText('金額','Amount','金额','金額','금액');
 const direction=asc?calText('正序','Ascending','升序','昇順','오름차순'):calText('倒序','Descending','降序','降順','내림차순');
 const key=price?byCost:byTime;
 const arrow='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+(asc?'M4 6h3M4 12h6M4 18h9M18 20V4m-4 4 4-4 4 4':'M4 6h9M4 12h6M4 18h3M18 4v16m-4-4 4 4 4-4')+'"/></svg>';
 return '<span class="sortTools">'+button('listKey',key+ic('ChevronDown',14),'sortKey',scope,key+' → '+(price?byTime:byCost))+
   button('listDir',arrow,'sortDir',scope,key+' · '+direction)+'</span>'
}
function changeSorting(el){
 const scope=el.dataset.id,state=sortState(scope),action=el.dataset.act;
 if(action==='listKey')state.price=!state.price;else state.asc=!state.asc;
 try{localStorage.setItem('price-slider.sort.'+scope,(state.price?'p':'t')+(state.asc?'a':'d'))}catch{}
 const keyboard=el.matches(':focus-visible');
 if(scope==='home'){el.closest('.sortTools').outerHTML=sortTools(scope);updateHomeLists()}
 else if(scope==='days')daysBox();
 else if(scope==='group')showSpending(modal.dataset.group);
 else update();
 if(keyboard)document.querySelector('[data-act="'+action+'"][data-id="'+scope+'"]')?.focus({preventScroll:true})
}
function orderedGroups(groups,scope){
 const {price,asc}=sortState(scope),sign=asc?1:-1;
 if(price){
   for(const g of groups)g.total=sum(g.rows);
   // Never compare amounts expressed in different currencies.
   if(groups.some(g=>!Number.isFinite(g.total)))for(const g of groups)g.total=sum(g.rows,'TWD')
 }
 return groups.sort((a,b)=>sign*((price?a.total-b.total:0)||a.at.localeCompare(b.at)||a.id.localeCompare(b.id)))
}
function purchaseGroups(rows){
 const seen=new Set(),groups=[];
 for(const r of rows){
   if(r.receipt&&seen.has(r.receipt))continue;
   if(r.receipt)seen.add(r.receipt);
   const lines=receiptOf(r),{at,id}=lines[0];
   groups.push({at,id,rows:lines})
 }
 return groups
}
function sortedReceipts(rows,scope){
 return orderedGroups(purchaseGroups(rows),scope).map(g=>g.rows[0])
}
function orderedHome(rows){
 if(sortState('home').price)return '<div class="rows">'+receiptRows(sortedReceipts(rows,'home'),date!==homeEnd)+'</div>';
 return homeRows(rows.sort(sortState('home').asc?(a,b)=>recent(b,a):recent))
}
// Project each dated purchase onto the same period budget, once per receipt.
function spendingGroups(report){
 const purchases=purchaseGroups(report.all).sort((a,b)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id));
 let running=0;
 purchases.forEach(g=>{
   const value=sum(g.rows,report.code);
   g.value=value;
   g.covered=report.budget==null?value:Math.max(0,Math.min(value,report.budget-running));
   g.over=value-g.covered;
   running+=value
 });
 return purchases
}
// Hue identifies the budget status. Fine dividers identify separate receipts.
const paidFill='var(--pine)',overFill='var(--red)';
// The period limit is shared. The stack and its vertical offset reset each day.
function accountingReport(query=''){
 const cut=today();
 const book=range[1]>cut?{...data,records:data.records.filter(r=>r.at.slice(0,10)<=cut)}:data;
 return periodReport(book,...range,query)
}
function spendingDays(report){
 const days=new Map();
 let positive=report.budget??0,negative=0;
 const groups=spendingGroups(report);
 for(const g of groups){
   const date=g.at.slice(0,10);
   if(!days.has(date))days.set(date,{date,items:[],covered:0,over:0});
   const day=days.get(date);
   day.items.push(g);
   day.covered+=g.covered;day.over+=g.over;
   positive=Math.max(positive,day.covered);
   negative=Math.max(negative,day.over)
 }
 return {days,positive,negative}
}
// Only materialize the visible week, even for a multi-year date range.
let chartWindow={key:'',page:0};
function chartPaging(days){
 const [a,b]=range,key=a+'/'+b,length=countDays(a,b),pages=Math.ceil(length/7);
 if(chartWindow.key!==key){
   const now=today(),anchor=a<=now&&now<=b?now:[...days.keys()].at(-1)||a;
   chartWindow={key,page:Math.floor((countDays(a,anchor)-1)/7)}
 }
 const page=chartWindow.page,start=plus(a,page*7),n=Math.min(7,length-page*7);
 return {page,pages,start,n}
}
function turnChartPage(button){
 const page=Number(button.dataset.id),panel=button.closest('.spendPanel');
 if(!panel||!Number.isInteger(page)||page<0||page>=Math.ceil(countDays(...range)/7))return;
 const focus=button.matches(':focus-visible'),dir=page-chartWindow.page;
 chartWindow.page=page;
 panel.outerHTML=spendingChart(accountingReport());
 if(focus)($('[data-act=chartPage][data-id="'+(page+dir)+'"]')||$('[data-act=chartPage]'))?.focus({preventScroll:true})
}
function chartControls(page,pages,start,n){
 if(pages===1)return '';
 const prev=calText('前 7 天','Previous 7 days','前 7 天','前の7日間','이전 7일');
 const next=calText('後 7 天','Next 7 days','后 7 天','次の7日間','다음 7일');
 const last=plus(start,n-1);
 const caption=range[0].slice(0,4)!==range[1].slice(0,4)?periodText(start,last):md(start)+(n>1?' – '+md(last):'');
 const nav=(dir,label,icon)=>page+dir>=0&&page+dir<pages?ib('chartPage',icon,label,page+dir):'<span class="pageSpace"></span>';
 return '<div class="chartPages">'+nav(-1,prev,'ChevronLeft')+'<small>'+caption+'</small>'+nav(1,next,'ChevronRight')+'</div>'
}
function spendingChart(report){
 const {budget,spent,code}=report;
 if((budget==null&&!spent)||!Number.isFinite(spent)||(budget!=null&&!Number.isFinite(budget)))return '';
 const {days,positive,negative}=spendingDays(report);
 const {start,n,page,pages}=chartPaging(days);
 const title=calText('預算與支出','Budget & spending','预算与支出','予算と支出','예산 및 지출');
 const desc=periodText(...range)+' · '+title+' · '+report.spentText;
 let svg='<svg class="plot spendingPlot" viewBox="0 0 364 230" role="group" aria-label="'+esc(desc)+'">';
 // One linear money scale across the entire period. Never reserve space for absent debt.
 const extent=positive+negative||100,scale=176/extent,zero=194-negative*scale;
 const ticks=new Intl.NumberFormat(preferences.language,{notation:'compact',maximumFractionDigits:2});
 function tick(value){
   const y=zero-value*scale,text=ticks.format(value/100);
   svg+='<path d="M54 '+y+'H358" class="'+(value?'grid':'zero')+'"/><text class="tickValue" x="48" y="'+(y+4)+'" text-anchor="end"'+(text.length>7?' textLength="47" lengthAdjust="spacingAndGlyphs"':'')+'>'+esc(text)+'</text>'
 }
 function marks(amount,dir){
   if(amount*scale<15)return;
   const count=Math.min(amount,Math.max(1,Math.round(4*amount/extent)));
   for(let i=1;i<=count;i++)tick(dir*Math.round(i*amount/count))
 }
 marks(negative,-1);tick(0);marks(positive||(!negative?extent:0),1);
 const w=176/(pages>1?7:n),edge='#042733';
 let remaining=budget;
 if(remaining!=null)for(const day of days.values()){
   if(day.date>=start)break;
   remaining-=day.covered
 }
 for(let i=0;i<n;i++){
   const date=plus(start,i),day=days.get(date)||{items:[],covered:0,over:0};
   const total=day.covered+day.over,center=54+304*(i+.5)/n,x=center-w/2;
   const y0=zero-day.covered*scale;
   svg+='<g class="balanceColumn" data-end="'+date+'">';
   if(remaining>0)svg+='<rect class="budgetLimit" data-cents="'+remaining+'" x="'+x+'" y="'+(zero-remaining*scale)+'" width="'+w+'" height="'+remaining*scale+'" fill="none" stroke="'+edge+'" stroke-width="1.6" stroke-dasharray="6 4"/>';
   const segment=(pos,amount,fill,cl)=>amount>0?'<rect class="'+cl+'" data-cents="'+amount+'" x="'+x+'" width="'+w+'" y="'+pos+'" height="'+amount*scale+'" fill="'+fill+'"/>':'';
   let dividers='',used=0,over=0,previous=0;
   for(const g of day.items){
     const y=y0+(used+over)*scale;
     svg+=segment(y0+used*scale,g.covered,paidFill,'inBudget')+segment(zero+over*scale,g.over,overFill,'excess');
     const divider=Math.min(1.6,Math.min(previous,g.value)*scale*.45);
     if(divider>0)dividers+='<line class="receiptDivider" x1="'+x+'" x2="'+(x+w)+'" y1="'+y+'" y2="'+y+'" stroke="white" stroke-width="'+divider+'"/>';
     used+=g.covered;over+=g.over;previous=g.value
   }
   svg+=dividers;
   if(total>0)svg+='<rect class="spentEdge" x="'+x+'" y="'+y0+'" width="'+w+'" height="'+(total*scale)+'" fill="none" stroke="'+edge+'" stroke-width="1.4"/>';
   if(day.covered&&day.over)svg+='<line x1="'+x+'" x2="'+(x+w)+'" y1="'+zero+'" y2="'+zero+'" stroke="#526e64" stroke-width="1.4"/>';
   svg+='<text class="tickDate" x="'+center+'" y="219" text-anchor="middle">'+md(date)+'</text>';
   if(day.items.length){
     const label=periodText(date,date)+' · '+formatCash(total,code);
     svg+='<rect class="bandHit" data-act="spendGroup" data-id="'+date+'" tabindex="0" role="button" aria-label="'+esc(label)+'" x="'+(54+304*i/n)+'" y="14" width="'+304/n+'" height="208" fill="transparent"><title>'+esc(label)+'</title></rect>'
   }
   svg+='</g>';
   if(remaining!=null)remaining-=day.covered
 }
 return '<section class="panel spendPanel"><div class="bar chartHeading"><b>'+title+'</b>'+chartControls(page,pages,start,n)+'</div>'+svg+'</svg></section>'
}

function daysBox(){purchaseDetails('days',...range,term[2])}
function showSpending(date){
 if(!validDay(date)||date<range[0]||date>range[1])return;
 purchaseDetails('group',date,date,'');
 modal.dataset.group=date
}
function purchaseDetails(scope,first,end,query){
 const report=accountingReport(query);
 const selected=new Set(report.rows.filter(r=>r.at.slice(0,10)>=first&&r.at.slice(0,10)<=end).map(r=>r.id));
 const groups=spendingGroups(report).filter(g=>g.rows.some(r=>selected.has(r.id)));
 const records=orderedGroups(groups,scope).flatMap(g=>g.rows);
 const many=first!==end;
 const markup=sortState(scope).price?'<div class="rows">'+receiptRows(records,many)+'</div>':homeRows(records,many);
 const summary=scope==='group'?'<div class="bar spendPeriod"><b>'+periodText(first,end)+'</b><b>'+sumCash(records)+'</b></div>':'';
 box(ui('消費明細','Purchases'),records.length?summary+markup:blank(ui('這段期間沒有消費','No purchases during this period')),'dailyDetails');
 if(!records.length)return;
 modal.querySelector('.dlgtitle h2').insertAdjacentHTML('afterend',sortTools(scope));
 const index=new Map(groups.map(g=>[g.id,g]));
 for(const card of modal.querySelectorAll('.row[data-row]')){
   const g=index.get(card.dataset.row);
   if(!g||!Number.isFinite(g.value)||!Number.isFinite(g.over))continue;
   const split=g.value?100*g.covered/g.value:100;
   const swatch=g.over&&g.covered?'linear-gradient(to bottom,'+paidFill+' '+split+'%,'+overFill+' '+split+'%)':g.over?overFill:paidFill;
   card.style.setProperty('--receipt-color',swatch);
   if(g.over){
     const extra=document.createElement('small');
     extra.className='bad';
     extra.textContent=ui('超支金額','Over budget')+' '+formatCash(g.over,report.code);
     card.querySelector('.amount,.purchaseToggle>b').append(extra)
   }
 }
}
document.addEventListener('keydown',e=>{
 if(e.target.matches?.('.bandHit')&&['Enter',' '].includes(e.key)){e.preventDefault();showSpending(e.target.dataset.id)}
})

// Separate coordinates let the user edit the label without losing a pin.
function parsePoint(s){
 if(!/^\s*[+-]?\d{1,2}(?:\.\d+)?\s*[,，]\s*[+-]?\d{1,3}(?:\.\d+)?\s*$/.test(s))return null;
 const p=s.split(/[,，]/).map(Number);return isPoint(p)?p:null
}
const pointText=p=>p.map(n=>n.toFixed(6)).join(', ');
function locationField(val){
 return '<div class="field placeField"><label for="placeName">'+ui('地點','Location')+'</label><div><input id="placeName" name="place" maxlength="160" placeholder="'+ui('例：中壢區','e.g. Taipei')+'" value="'+esc(val.place)+'">'+
 '<button type="button" id="mapButton" class="pale" aria-haspopup="dialog" aria-label="'+ui('從地圖選擇地點','Choose on map')+'">'+ic('MapPS',21)+'</button></div></div>'+
 '<div class="pinInfo" hidden><button type="button" class="pinEdit">'+ic('PinPS',17)+'<span></span></button><button class="pinClear" type="button" aria-label="'+ui('移除座標','Remove pin')+'">'+ic('X',17)+'</button></div>'
}
function bindLocation(form,val){
 const input=form.elements.place,summary=form.querySelector('.pinInfo'),open=form.querySelector('#mapButton');
 form.point=isPoint(val.point)?val.point:null;
 const hint=input.placeholder;
 if(form.point&&pointText(form.point)===input.value)input.value='';
 function sync(){
  summary.hidden=!form.point;
  input.placeholder=form.point?ui('補充地名','Place name'):hint;
  summary.querySelector('span').textContent=form.point?pointText(form.point):'';
  open.classList.toggle('pinned',!!form.point);
 }
 function setPoint(p,store){
  if(store?.restore){form.elements.shop.value=store.shop;input.value=store.place}
  else if(store?.shop||store?.place){
   if(store.shop)form.elements.shop.value=store.shop;
   input.value=store.place||''
  }
  if(!store?.restore&&parsePoint(input.value))input.value='';
  form.point=p;
  sync();
 }
 input.addEventListener('input',()=>{
  if(form.point){const typed=parsePoint(input.value);if(typed)form.point=typed;sync()}
 });
 summary.querySelector('.pinClear').onclick=()=>setPoint(null);
 open.onclick=summary.querySelector('.pinEdit').onclick=()=>pickPoint(parsePoint(input.value)||form.point,setPoint,{shop:form.elements.shop.value,place:input.value,original:form.point,restore:true});
 sync()
}
const mapLimit=85.05112878;
const mapClamp=(n,a,b)=>Math.min(b,Math.max(a,n));
function projectPoint([lat,lng],z){
 const size=256*2**z;
 return [(lng/360+.5)*size,(1-Math.asinh(Math.tan(mapClamp(lat,-mapLimit,mapLimit)*Math.PI/180))/Math.PI)*size/2]
}
function unprojectPoint(x,y,z){
 const size=256*2**z;
 return [Math.atan(Math.sinh(Math.PI*(1-2*mapClamp(y/size,0,1))))*180/Math.PI,((x/size%1+1)%1-.5)*360]
}
function pickPoint(initial,accept,context){
 const dlg=document.createElement('dialog');
 dlg.id='pinMap';dlg.setAttribute('aria-labelledby','pinHeading');
 const control=(key,icon,label)=>'<button type="button" data-map="'+key+'" title="'+label+'" aria-label="'+label+'">'+ic(icon,22)+'</button>';
 dlg.innerHTML='<div class="bar dlgtitle"><h2 id="pinHeading">'+ui('選擇地點','Choose location')+'</h2>'+control('close','X',ui('關閉','Close'))+'</div>'+
 placeWidgets()+
 '<div class="mapFrame"><div class="mapSurface" tabindex="0" role="region" aria-label="'+ui('地圖，方向鍵移動，正負鍵縮放','Map. Use arrows to pan and plus or minus to zoom')+'"></div>'+
 '<div class="poiMarkers"></div><div class="crosshair">'+ic('PinPS',38)+'</div><div class="mapControls">'+control('locate','LocatePS',ui('定位','My location'))+control('in','Plus',ui('放大','Zoom in'))+control('out','Minus',ui('縮小','Zoom out'))+'</div>'+
 '<a class="mapCredit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>'+
 '<button type="button" class="tileRetry" hidden>'+ui('地圖載入失敗，點此重試','Map unavailable. Tap to retry.')+'</button></div>'+
 '<div class="mapSource">OpenFreeMap · © OpenMapTiles · © OpenStreetMap</div>'+
 '<div class="storeNotice" role="status"></div><input class="storeQuery" type="search" autocomplete="off" placeholder="'+esc(merchantText('nearby'))+'" hidden><div class="storeList" hidden></div>'+
 '<div class="pinValue">'+ic('PinPS',18)+'<output></output></div><small role="status"></small>'+
 '<div class="actions"><button type="button" data-map="cancel" class="muted">'+ui('取消','Cancel')+'</button><button type="button" class="save" data-map="apply">'+ui('使用此地點','Use location')+'</button></div>';
 document.body.appendChild(dlg);dlg.showModal();
 const surface=dlg.querySelector('.mapSurface'),output=dlg.querySelector('output'),status=dlg.querySelector('small[role=status]'),retry=dlg.querySelector('.tileRetry');
 const action=k=>dlg.querySelector('[data-map="'+k+'"]');
 // Zoom out to show the island if no location has been supplied.
 let zoom=initial?16:7,center=initial||[23.75,120.95],ticket=0,frame=0,resize;
 const tiles=new Map(),pointers=new Map();
 function paint(){
  frame=0;
  if(!dlg.open)return;
  const [px,py]=projectPoint(center,zoom),w=surface.clientWidth,h=surface.clientHeight,limit=2**zoom;
  const left=px-w/2,top=py-h/2,visible=new Set();
  for(let j=Math.max(0,Math.floor(top/256));j<Math.min(limit,Math.ceil((top+h)/256));j++)
   for(let i=Math.floor(left/256);i<Math.ceil((left+w)/256);i++){
    const key=zoom+'/'+i+'/'+j;visible.add(key);
    let img=tiles.get(key);
    if(!img){
     img=new Image();tiles.set(key,img);img.alt='';img.draggable=false;img.referrerPolicy='origin';
     img.onerror=()=>{if(tiles.get(key)===img){img.dataset.failed='1';retry.hidden=false}};
     img.src='https://tile.openstreetmap.org/'+zoom+'/'+((i%limit+limit)%limit)+'/'+j+'.png';
     surface.appendChild(img)
    }
    img.style.transform='translate('+Math.round(i*256-left)+'px,'+Math.round(j*256-top)+'px)'
   }
  for(const [key,img] of tiles)if(!visible.has(key)){img.remove();tiles.delete(key)}
  retry.hidden=![...tiles.values()].some(img=>img.dataset.failed);
  output.value=pointText(center);shops.paint();
  action('out').disabled=zoom<=2;action('in').disabled=zoom>=19
 }
 function draw(){if(!frame)frame=requestAnimationFrame(paint)}
 function move(p,z=zoom,keep=false){
  ticket++;status.textContent='';
  center=p;zoom=mapClamp(z,2,19);shops.refresh(center,zoom,keep);draw()
 }
 function pan(dx,dy){
  const [x,y]=projectPoint(center,zoom);move(unprojectPoint(x+dx,y+dy,zoom))
 }
 let origin=null;
 function start(tap){
  const [a,b]=pointers.values();
  if(!a){origin=null;return}
  origin={tap:tap&&!b,start:a,xy:projectPoint(center,zoom),zoom,distance:b?Math.hypot(a.x-b.x,a.y-b.y):0}
 }
 surface.onpointerdown=e=>{
  if(e.button!==0)return;
  surface.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});start(true)
 };
 surface.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const [a,b]=pointers.values();
  if(b&&origin.distance){
   const ratio=Math.hypot(a.x-b.x,a.y-b.y)/origin.distance;
   move(center,origin.zoom+Math.round(Math.log2(Math.max(.01,ratio))));return
  }
  const dx=origin.start.x-a.x,dy=origin.start.y-a.y;
  if(origin.tap&&Math.hypot(dx,dy)<5)return;
  origin.tap=false;move(unprojectPoint(origin.xy[0]+dx,origin.xy[1]+dy,zoom))
 };
 surface.onpointercancel=surface.onpointerup=e=>{
  if(!pointers.delete(e.pointerId))return;
  if(e.type==='pointerup'&&origin.tap){
   const b=surface.getBoundingClientRect(),[x,y]=projectPoint(center,zoom);move(unprojectPoint(x+e.clientX-b.left-b.width/2,y+e.clientY-b.top-b.height/2,zoom),Math.max(16,zoom))
  }
  start(false)
 };
 surface.onkeydown=e=>{
  const d={ArrowLeft:[-48,0],ArrowRight:[48,0],ArrowUp:[0,-48],ArrowDown:[0,48]}[e.key];
  if(d){pan(...d);e.preventDefault()}
  if(['+','=','-'].includes(e.key))move(center,zoom+(e.key==='-'?-1:1))
 };
 surface.onwheel=e=>{e.preventDefault();move(center,zoom-Math.sign(e.deltaY))};
 retry.onclick=()=>{for(const [k,img] of tiles)if(img.dataset.failed){img.remove();tiles.delete(k)}paint()};
 action('locate').onclick=()=>{
  const id=++ticket;
  const fail=()=>{if(dlg.open&&id===ticket)status.textContent=ui('無法定位，可拖曳地圖或手動輸入地點。','Location unavailable. Drag the map or type a place.')};
  status.textContent=ui('定位中…','Locating…');
  try{navigator.geolocation.getCurrentPosition(({coords})=>{
   if(dlg.open&&id===ticket)move([coords.latitude,coords.longitude],17)
  },fail,{enableHighAccuracy:true,timeout:10000,maximumAge:60000})}catch{fail()}
 };
 action('in').onclick=()=>move(center,zoom+1);
 action('out').onclick=()=>move(center,zoom-1);
 action('cancel').onclick=action('close').onclick=()=>dlg.close();
 action('apply').onclick=()=>{
  if(action('apply').disabled)return;
  const store=shops.selected();
  dlg.committed=true;
  accept(store?store.point:center.map(x=>Number(x.toFixed(6))),store);dlg.close()
 };
 dlg.onclose=()=>{resize?.disconnect();cancelAnimationFrame(frame);tiles.clear();dlg.remove()};
 let previewed=false;
 dlg.invalidateLocation=()=>{ticket++;status.textContent=""};
 const shops=merchantControls(dlg,center,move,context,p=>{
  dlg.classList.toggle('linkOnly',!!p&&!p.point);
  if(p){accept(p.point,p);previewed=true}
  else if(previewed){accept(context.original,context);previewed=false}
 });shops.refresh(center,zoom);
 if(typeof ResizeObserver==='function'){resize=new ResizeObserver(draw);resize.observe(surface)}
 paint()
}

// Read only named point features from the POI layer of a vector tile.
// Use slices into a bounded buffer so the other layers need not be decoded.
function poiTile(bytes,col,row,z){
 const utf8=new TextDecoder();
 function read(buf){
   let i=0;
   function n(){
     let v=0;
     for(let shift=0;i<buf.length&&shift<70;shift+=7){
       const b=buf[i++];v+=(b&127)*2**shift;if(b<128)return v
     }
     throw Error('Invalid vector tile')
   }
   function each(fn){
     while(i<buf.length){
       const field=n(),type=field&7,id=field>>3;
       if(type===0)fn(id,n());
       else if(type===2){
         const size=n(),end=i+size;
         if(end>buf.length)throw Error('Invalid tile length');
         fn(id,buf.subarray(i,end));i=end
       }else if(type===1||type===5)i+=type===1?8:4;
       else throw Error('Invalid field')
     }
   }
   return {n,each,more:()=>i<buf.length}
 }
 const results=[],lang=preferences.language.split('-')[0];
 read(bytes).each((id,layer)=>{
   if(id!==3)return;
   let extent=4096,name='';
   const features=[],keys=[],values=[];
   // The layer name can appear after its features.
   read(layer).each((k,v)=>{if(k===1)name=utf8.decode(v)});
   if(name!=='poi')return;
   read(layer).each((k,v)=>{
     if(k===2)features.push(v);
     if(k===3)keys.push(utf8.decode(v));
     if(k===4){
       let text='';
       read(v).each((t,s)=>{if(t===1)text=utf8.decode(s)});
       values.push(text)
     }
     if(k===5)extent=v
   });
   const signed=v=>(v>>>1)^-(v&1);
   for(const f of features){
     let type=0,point;
     const tags=Object.create(null);
     read(f).each((k,v)=>{
       if(k===2){
         const r=read(v);
         while(r.more()){const key=keys[r.n()],value=values[r.n()];if(key&&value)tags[key]=value}
       }
       if(k===3)type=v;
       if(k===4){
         const r=read(v);
         if((r.n()&7)===1)point=unprojectPoint((col+signed(r.n())/extent)*256,(row+signed(r.n())/extent)*256,z)
       }
     });
     const shop=tags['name:'+lang]||tags.name||tags['name:en'];
     if(type!==1||!shop||!isPoint(point))continue;
     if(/^(bus|railway|park|cemetery|place_of_worship|college|school|university|parking|police|town_hall|station|post_box|toilets|gate|entrance|subway|information|monument|attraction|memorial|platform|library|playground|office|art_gallery|atm|bicycle_rental|telephone|waste_basket|brownfield|shelter|drinking_water|garden|fire_station|picnic_site|motorcycle_parking|pitch|athletics|running|post)$/.test(tags.class))continue;
     results.push({shop:shop.trim().slice(0,80),point,kind:tags.subclass||tags.class})
   }
 });
 return results
}
const shopTiles=new Map();
let shopSource;
async function mapFetch(url){
 const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),12000);
 try{
   const res=await fetch(url,{signal:ctl.signal,credentials:'omit',referrerPolicy:'origin',redirect:'error'});
   if(!res.ok)throw Error('Map unavailable');
   const bytes=new Uint8Array(await res.arrayBuffer());
   if(bytes.length>12000000)throw Error('Large tile');
   return bytes
 }finally{clearTimeout(timeout)}
}
async function loadShops([x,y]){
 const origin='https://tiles.openfreemap.org/planet';
 if(!shopSource)shopSource=mapFetch(origin).then(bytes=>{
   const template=JSON.parse(new TextDecoder().decode(bytes)).tiles[0];
   if(!/^https:\/\/tiles\.openfreemap\.org\/planet\/[a-zA-Z0-9_-]+\/\{z\}\/\{x\}\/\{y\}\.pbf$/.test(template))throw Error('Unexpected map source');
   return template
 }).catch(e=>{shopSource=null;throw e});
 const template=await shopSource;
 const url=template.replace('{z}',14).replace('{x}',x).replace('{y}',y);
 if(!shopTiles.has(url)){
   if(shopTiles.size>=12)shopTiles.delete(shopTiles.keys().next().value);
   shopTiles.set(url,mapFetch(url).then(bytes=>poiTile(bytes,x,y,14)).catch(e=>{shopTiles.delete(url);throw e}))
 }
 return shopTiles.get(url)
}
function nearbyTiles(center){
 const [x,y]=projectPoint(center,14),edge=20/Math.max(.25,Math.cos(center[0]*Math.PI/180));
 const out=[];
 for(let i=Math.floor((x-edge)/256);i<=Math.floor((x+edge)/256);i++)
 for(let j=Math.floor((y-edge)/256);j<=Math.floor((y+edge)/256);j++)if(j>=0&&j<16384)out.push([(i+16384)%16384,j]);
 return out
}
function proximity(a,b){
 return 111195*Math.hypot(a[0]-b[0],((a[1]-b[1]+540)%360-180)*Math.cos(a[0]*Math.PI/180))
}

const merchantText=k=>guideLines(k)[0];
let currentMapRequest=0,linkCallback=null;
function mapLinkReady(id,result){
 if(linkCallback&&id===currentMapRequest)linkCallback(result)
}
function mapUrl(text){return String(text).slice(0,5000).match(/https:\/\/[^\s<>"，。]+/i)}
function splitMapName(value){
 const full=value.trim().replace(/^台灣(?=\d{3})/,'');
 const match=full.match(/^((?:[0-9]{3,6}\s*)?(?:台灣|臺灣)?[\u3400-\u9fff]{2,4}[縣市].{0,75}?(?:路|街|道|巷|弄|段|里|村|區|鄉|鎮|市)[^號]{0,25}?[0-9０-９]+(?:[-之][0-9０-９]+)?號(?:之\d+)?(?:\s*\d+樓)?)\s*[,，·]?\s*(.*)$/);
 if(match)return [match[2].trim(),match[1].trim()];
 const parts=full.split(/\s*·\s*|\s*(?: - Google Maps| - Google 地圖)\s*/);
 if(parts.length>1)return [parts[0].trim(),parts.slice(1).join(' ').trim()];
 const rev=full.match(/^(.+?)[,，\s]+((?:\d{3,6}\s*)?[\u3400-\u9fff]{2,4}[縣市].+號.*)$/);
 return rev?[rev[1],rev[2]]:[full,'']
}
function parseMapPlace(raw,label=''){
 const text=String(raw).slice(0,5000),hit=mapUrl(text);
 if(!hit)return null;
 let u;
 try{u=new URL(hit[0])}catch{return null}
 if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
 const apple=u.hostname==='maps.apple.com';
 if(!apple&&!/^(?:(?:www|maps)\.google\.(?:com|com\.tw|co\.jp|com\.hk)|maps\.app\.goo\.gl|goo\.gl)$/.test(u.hostname))return null;
 const get=k=>u.searchParams.get(k)||'';
 let name=get('name'),address=get('address'),point=parsePoint(get('coordinate')||get('ll')||get('sll'));
 const q=get('q')||get('query');
 if(parsePoint(q))point=parsePoint(q);else if(q&&!name&&q!==address)name=q;
 if(apple&&!name&&get('daddr')&&!get('saddr')){
   const target=get('daddr');if(parsePoint(target))point=parsePoint(target);else address=target
 }
 let path;
 try{path=decodeURIComponent(u.pathname.replace(/\+/g,' '))}catch{return null}
 const slug=path.match(/\/place\/([^/]+)/)?.[1];
 if(!name&&slug&&!parsePoint(slug))name=slug;
 if(/^(?:place_id:|0x[0-9a-f]+:0x|loc:|cid:)/i.test(name))name='';
 const xy=(path+u.search).match(/!3d(-?[\d.]+)!4d(-?[\d.]+)/);
 if(xy)point=parsePoint(xy[1]+','+xy[2]);
 if(!point&&slug)point=parsePoint(slug);
 const lines=text.slice(0,hit.index).trim().split(/\r?\n/).filter(Boolean);
 const good=v=>v&&!/https?:|google maps|google 地圖|apple maps|^maps$|^https?$/i.test(v);
 const [shop,where]=splitMapName(name);
 name=shop;address=address||where;
 if(!name){
   const [title,detail]=splitMapName([label,lines[0]].find(good)||'');
   name=title;address=address||detail
 }
 if(!address&&lines.length>1&&good(lines[1]))address=lines[1];
 return (name||point||address)?{shop:name.slice(0,80),place:address.slice(0,160),point}:null
}
function merchantControls(dlg,initial,move,context,preview){
 const find=s=>dlg.querySelector(s),frame=find('.mapFrame'),list=find('.storeList'),markers=find('.poiMarkers');
 const search=find('.storeQuery'),feedback=find('.storeNotice'),apply=find('[data-map=apply]');
 const android=!!window.PriceMaps;
 let active=null,items=[],center=initial,level=0,timer,seq=0;
 const provider=find('.externalMap'),pasteBox=find('.placeLink');
 const apple=!android&&(/iP(ad|od|hone)/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 provider.title=apple?'Apple Maps':'Google Maps';
 provider.setAttribute('aria-label',provider.title);
 provider.innerHTML=apple?ic('MapPS',24):'<img width="30" height="30" alt="" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAIFUlEQVR42u2cfUwTZxzHbwONJs51JlPEueE2M99AXlpfUOEAN9+mtneg02UTN3VuiZOJZhpUQAF1mU4zo5tTIRtwbScWp1GkTMxenPtjg7hs2RIy1CXyKkUpYkV9dg+lWqAtd+3zHHfl+SXfYNI2Xj7fu9/v+zx3LUWRIkWKFClSMi1VikUV9FFDbPCGunReuSNTa8uDU2sreIEu2lBrga/xMsH3ws/AzxKCXlRQSk1IB3BXoEVqVGrtZTrbup7e1RZCyPYGPrV+RecZDlApYrulNT7bCqDisqzldJZ1BSHdrYJT67QjN9RWowQPFZZ2EzjgOysu21pNjODr2U314ajPeIfGbWl0Cb+LEfCKyLaG98+z3t7jAQ6N2VQPYrOsvRrwWK3p/SrV4DrroZ7fVCcSvtPVkAFU/t9yMPR6h57bWAuid9wWDf+xCS0Wv21JED7M6rjgQ2nSb3kN369NkAJ++DaLz/D90gQp4AtJPP3SBAsdrro6e+bfce9fAjgTD2r4TuuFCkUP5roEdXF9ggZcmz3j7trkAhnETW/UYlIk/IZ4dQqE76wdy/fJJvGIVLLSWk9Ifbza0t0AqK8SN4NX1lf5bMC0zFtSwbfPAyW1Ih50niv4Dv3w+lKfTIjc3iwZfKeFWp4yWs9sNe0JvkMVcxcAb4YzjsQjVJoj2fJPRXzruSjEAKiqV2nw5iqTYPhjNzf0Gfxpx7fXqzn2G/n3foHwnbXx7SMySTyuFX0oH6j1LC+mfbIxaZRie78nweHsKfHM2tEC4rOsV3ml0Dtb6O7/N1w08ZExg+/VlSjhzzpwoRO+XVEcs1vGBqibvTXA03Cennn7Bp3TqhV6HDA2dpjlI/zYT68ANbe0uwE3ZAm/MSFK6wt8ZxOch3PY1qafvImA8DN8fCz2Fj69+xrQFCR3ge9QpFEbJcPhq9mPwoDOlbNNu6bE+vLHDcW+HheMj6IjZ04jmPL1OpfwO6+CnXI0oBKVAVCNTFgJqmMTOxemHdvpFn6HOOZX2W26IYWfGGq17X8mDNXxwUdS+AHdLCjxHD7qGT68AvSsjQLUE4pbfAlRw/yIh7aiQciTBkxIvcGfeaC0V/iP5oBeN15O7ScZEXzQlv8UAOUU8n0X+1XgHn7M3t/51rJEsAFqve4N+Ww7x6szUBhg3TcctJsDL+I6TnezgN5TDdQFb4mA39GGNvuVAdackaC9LBAakIHrOF21obicBj7xfCAKfueqeI8i939c6VbKi3b4vO5/H5AslQFx2bfB1Nw0L+DDKMoe8QsDmpZNfAS/8wqgcR0n3MJwNmD6lwe9gt/ZgoyKN6BRFwbunRkomQFwH8kBf8bBk17Dl6EB4lfBjsTTBb5EMyBm3y984kn00QAmV9FD+M6hYT3h87pXFoDtzhPcG4r95B+gLlzuE3z7apg9qFgDOuKmC/h2BViwzYBdN4Amf7Xv8KEMTLqcWlCyN4nHnXAkIXpX7aopeRvRwIctyMDK5/sFQrcimlaO6xV+ZxuqRgo/A6imHs+0oIIPpTHqYhW1GQfjZo/E40kIh7EmNy0fJXyoSYWLRijmbpjbxNNbKyoL0Pp6XO8U0e/yieUhUgM45roMb0e6vx/cdlwlGj6KeWA6O2abRs/cRX328zohxxsyyeITj+B29JmYHVL+vSFVJU+XJBgW2jDAh2uAdbIzwNUjKUISj3AFWDqMKKXC3YLnX4PvaTEPsCz7djbAAd8+gJOCKDmW85aEZe1YhPB7piT+bzlvisn+t+Pflo7XzIEg5WQ0Nvi8Kii5lqMNNS2ZZBOVeBBq/6lQnPBBpJ5Jka0BMI7WzYmst50Y3CfwT58JwQqf7/2tE4xJQyg5l80wcEtfwP+tZDhW+LLb//GQQFTt5oBmKeFfOz8UxBkWYj77WZtsh2/3gqtYqeA3lw4COuMc7Gd/FMceppRUfFK5ihv+XT7xrCmKwQ9fz1gmGpOGKcoAuILFbUCmSY2/79tvwL9HKbHgIya44HOnx0oDn2N/ppRacEsAx0C+fDYIaPSMFAbcn1zITqSUXKhbUdV5FYjVL5Lk7Jf1lzHEtaKAYhTwb5YOBguNc6WBr2cq6XI60C8MgGsDX1NRm3kAWHmClgp+a0QR8wLlTwWf9/HFgDTTFIkSDwsiOUZH+WPdMz+Z4g38Y9+Nlww+v+LdS/lzwed+xMAvOztaQvjMBcrfyz4PAiuFwP+zZBiI1mulMuDfcJNWRfWHErI+qDEPAXON86WCfyfCuHgC1Z/K01C2mgcCnLcUez7lxrJUfyxXQ1mCW4rd93m+oPpzdR/Kn5+aJGXiueI3iy0UQxn3LcVu8Js13OLRFCn7UL58bkSNdG0HGpD4GiHvVOFcYnQUxz6QaJNtGyHuouBXPyWAf4aQ9lBqjjmH7+YKc132j5X0eSviV6M8qP+wnP1G3UxCWEBFGtg5GAzIImTFzAOOzUO4yfYXZUwKIFRF1NT8eUP5gVmH4HmeB5GFbBgh6s1VYGC1CFJPDiHpWyq66MNqt366MWkwoejLQNbrxnv7Ha9IjkkmBJEs0JijfvVFCqVVBLcoGP5qrTgDtPMIObRXgYjv+jJ/EGKoDTAuDhVxh2sZIYZlccb8KGC/p1FWPynpZ4lopQADsgkpTAV3MnvP/tqXCCmsw5g9TaJnX7Yhjl3t/jd8mK2EEOYKLVjwjLuVcZgxaQwhJE0aKnUxfC8RMlKtjA1MTE8DEmlCRsqrwMCk8uBr4I5nFKf7kBAhRYoUKVJKq/8BpFfc1Vh4Nk0AAAAASUVORK5CYII=">';
 provider.onclick=()=>{
   const q=search.value.trim()||context.shop||(parsePoint(context.place)?'':context.place);
   const loc=level>=14?center.map(x=>x.toFixed(5)).join(','):'';
   const url=apple?'https://maps.apple.com/'+(q?'?q='+encodeURIComponent(q):'?q='+encodeURIComponent(loc||merchantText('nearby')))+(loc?'&ll='+loc:''):
    q?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q):
    loc?'https://www.google.com/maps/@?api=1&map_action=map&center='+loc+'&zoom=18':'https://www.google.com/maps/';
   if(android)window.PriceMaps.open(url);else window.open(url,'_blank','noopener,noreferrer');
   feedback.textContent=merchantText(android?'shareBack':'pasteBack')
 };
 const message=find('.linkStatus');
 let deadline,importing=false;
 function resetLink(){
   ++currentMapRequest;linkCallback=null;clearTimeout(deadline);
   apply.disabled=false;message.replaceChildren();message.hidden=true;
   preview(null)
 }
 function showLink(text,address=''){
   message.hidden=false;message.textContent=text;
   if(address){const small=document.createElement('small');small.textContent=address;message.appendChild(small)}
 }
 function importMap(text,title=''){
   resetLink();dlg.invalidateLocation();active=null;
   apply.textContent=ui('使用此地點','Use location');
   if(!text.trim()){draw();return}
   apply.disabled=true;
   const url=mapUrl(text)?.[0]||'';
   const short=/^https:\/\/(?:maps\.app\.goo\.gl\/|goo\.gl\/maps\/|maps\.apple\/p\/)[a-zA-Z0-9_-]{3,160}(?:\?[^\s]*)?$/.test(url)&&url.length<=2000;
   function complete(dest){
     clearTimeout(deadline);linkCallback=null;
     const p=parseMapPlace(dest?text.replace(url,()=>dest):text,title);
     if(!p){
       showLink(merchantText(!short?'missingPlace':android?'linkFail':'longURL'));return
     }
     pasteBox.blur();pasteBox.value='';
     importing=true;
     choose(p);
     importing=false;
     preview(p);apply.disabled=false;
     showLink(p.shop||p.place||pointText(p.point),p.shop?p.place:'');
     dlg.scrollTop=0
   }
   if(!short||!android||typeof window.PriceMaps.expand!=='function'){complete('');return}
   pasteBox.blur();showLink(merchantText('linkWait'));
   linkCallback=complete;
   const id=currentMapRequest;
   deadline=setTimeout(()=>mapLinkReady(id,''),21000);
   try{window.PriceMaps.expand(url,id)}catch{mapLinkReady(id,'')}
 }
 pasteBox.oninput=()=>importMap(pasteBox.value);
 pasteBox.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();importMap(pasteBox.value)}};
 function choose(p){
   if(!importing){resetLink();pasteBox.value=''}
   move(p.point||center,p.point?Math.max(17,level):level,true);
   active=p;feedback.textContent='';apply.textContent=p.shop?merchantText('useShop'):ui('使用此地點','Use location');
   draw();find('.pinValue output').textContent=p.shop||p.place||pointText(p.point);
 }
 function draw(){
   markers.replaceChildren();list.replaceChildren();
   const query=norm(search.value);
   const shown=items.filter(p=>norm(p.shop).includes(query)).slice(0,45);
   if(query&&items.length&&!active)feedback.textContent=shown.length?'':merchantText('noShop');
   if(active?.shop&&!shown.some(p=>p.shop===active.shop&&p.point&&active.point&&proximity(p.point,active.point)<3))shown.unshift(active);
   const [cx,cy]=projectPoint(center,level),w=frame.clientWidth,h=frame.clientHeight,used=[];
   for(const [i,p] of shown.entries()){
     const on=active===p||!!(active&&p.shop===active.shop&&p.point&&active.point&&proximity(p.point,active.point)<3);
     const btn=document.createElement('button');btn.type='button';btn.className='storeChoice';
     btn.setAttribute('aria-pressed',String(on));
     btn.innerHTML='<b>'+(on?'✓':i+1)+'</b><span>'+esc(p.shop)+'</span><small>'+(p.point?Math.round(proximity(p.point,center))+' m':'')+'</small>';
     btn.onclick=()=>choose(p);list.appendChild(btn);
     if(i>8||!p.point||on)continue;
     const [px,py]=projectPoint(p.point,level),x=w/2+px-cx,y=h/2+py-cy;
     if(x<18||y<18||x>w-64||y>h-28||used.some(a=>Math.hypot(x-a.x,y-a.y)<34))continue;
     used.push({x,y});
     const b=document.createElement('button');b.type='button';b.className='storePin';b.textContent=i+1;b.setAttribute('aria-label',p.shop);
     b.style.left=x+'px';b.style.top=y+'px';b.onclick=()=>choose(p);markers.appendChild(b)
   }
   if(active?.shop)find('.pinValue output').textContent=active.shop;
   list.hidden=!shown.length
 }
 search.oninput=()=>{resetLink();pasteBox.value='';feedback.textContent='';active=null;apply.textContent=ui('使用此地點','Use location');find('.pinValue output').textContent=pointText(center);draw()};
 function refresh(p,z,keep=false){
   center=p;level=z;
   clearTimeout(timer);const id=++seq;
   if(!keep){resetLink();pasteBox.value='';active=null;apply.textContent=ui('使用此地點','Use location');feedback.textContent=''}
   if(!keep||!items.length){list.hidden=true;items=[]}
   markers.replaceChildren();
   search.hidden=z<15;
   if(z<15){if(!active)feedback.textContent=merchantText('zoomShop');if(active)draw();return}
   timer=setTimeout(async()=>{
     if(!active)feedback.textContent=merchantText('loadingShop');
     const tiles=await Promise.allSettled(nearbyTiles(p).map(loadShops));
     if(!dlg.open||id!==seq)return;
     const locations=new Map();
     for(const t of tiles)if(t.status==='fulfilled')for(const store of t.value){
       const dist=proximity(store.point,p);
       if(dist<180)locations.set(store.shop+pointText(store.point),{...store,dist})
     }
     items=[...locations.values()].sort((a,b)=>a.dist-b.dist);
     if(!active)feedback.textContent=items.length?'':merchantText(tiles.every(r=>r.status==='rejected')?'noMap':'noShop');
     draw()
   },300)
 }
 dlg.receiveShop=importMap;
 dlg.addEventListener('close',()=>{clearTimeout(timer);seq++;if(!dlg.committed)resetLink();else{++currentMapRequest;linkCallback=null;clearTimeout(deadline)}});
 return {refresh,selected:()=>active,paint:()=>{if(active?.shop)find('.pinValue output').textContent=active.shop}}
}
function placeWidgets(){
 const label=esc(merchantText('pasteLink'));
 return '<div class="storeTools"><button type="button" class="externalMap"></button>'+
 '<input type="text" inputmode="url" aria-label="'+label+'" autocapitalize="off" autocomplete="off" spellcheck="false" class="placeLink" maxlength="5000" placeholder="'+label+'"></div><div class="linkStatus" role="status" hidden></div>'
}
function readSharedShop(){
 if(!window.PriceMaps||!data)return;
 const raw=window.PriceMaps.take();
 if(!raw)return;
 const [text,title]=JSON.parse(raw);
 if(!document.querySelector('#entry'))editor();
 if(document.querySelector('#fxPanel[open]'))document.querySelector('#fxPanel').close();
 const opened=document.querySelector('#pinMap[open]');
 if(!opened)document.querySelector('#mapButton').click();
 document.querySelector('#pinMap[open]')?.receiveShop(text,title)
}
