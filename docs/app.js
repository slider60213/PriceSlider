'use strict';
const $=s=>document.querySelector(s),app=$('#app'),modal=$('#modal'),head=$('#header');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic=(name,z=20)=>'<svg aria-hidden="true" width="'+z+'" height="'+z+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
const button=(a,t,cl='',id='',label='')=>'<button type="button" data-act="'+a+'" data-id="'+esc(id)+'" class="'+cl+'" '+(label?'title="'+esc(label)+'" aria-label="'+esc(label)+'"':'')+'>'+t+'</button>';
const ib=(a,n,l,id='',cl='')=>button(a,ic(n,22),'icon '+cl,id,l);

const md=d=>+d.slice(5,7)+'/'+d.slice(8,10), showDay=d=>english()?md(d):+d.slice(5,7)+ui(' 月 ',' / ')+Number(d.slice(8))+ui(' 日',' '),datestr=r=>r.at.replace('T',' ');
const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
let data,db,tab=0,date=today(),filter=0,minimumStars='',term=['','',''],range=period('week'),preset='week',selected=new Set(),detail=null,unit=true,month=date.slice(0,7),timer,backup,calTarget,editing=null;
const empty=()=>({format:'price-day-1',records:[],budgets:{}});
function notice(t){if(practice)return;let el=modal.open?modal.querySelector('.dialogmsg')||modal.appendChild(document.createElement('div')):$('#toast');if(modal.open){el.className='dialogmsg';el.setAttribute('role','alert')}el.textContent=t;el.classList.add('up');clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('up'),3100)}
function openDB(){return new Promise((resolve,reject)=>{let r=indexedDB.open('price-slider-v1:'+priceScope,1);r.onupgradeneeded=()=>r.result.createObjectStore('books');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function load(k){return new Promise((ok,no)=>{let r=db.transaction('books').objectStore('books').get(k);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
// Keep the original books/user value and backup format. A separate token
// identifies wholesale restores, even if the imported book has identical data.
let bookGeneration=''
function sameBook(a,b){
 if(a===b)return true
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
 const keys=Object.keys(a),other=Object.keys(b)
 return keys.length===other.length&&keys.every((k,i)=>k===other[i]&&sameBook(a[k],b[k]))
}
const bookConflict=()=>{throw Error('book-conflict')}
function bookTransaction(change){
 if(practice)throw Error('Practice is memory-only')
 return new Promise((resolve,reject)=>{
   const tx=db.transaction('books','readwrite'),store=tx.objectStore('books')
   const token=store.get('user:replacement'),read=store.get('user')
   let result,error
   tx.oncomplete=()=>resolve(result)
   tx.onabort=()=>reject(error||tx.error)
   // Requests on this store execute in order. No await or notification
   // between reading the latest value, checking it and queueing the write.
   read.onsuccess=()=>{
     try{
       const previous=read.result,generation=token.result||''
       result=change(previous,generation)
       if(previous!==result.book)store.put(result.book,'user')
       if(generation!==result.generation)store.put(result.generation,'user:replacement')
     }catch(e){error=e;tx.abort()}
   }
 })
}
function persist(next,mode){
 const base=data,expected=bookGeneration
 return bookTransaction((current,generation)=>{
   if(!current||generation!==expected)bookConflict()
   if(mode==='append'||mode==='widget'){
     // Only rows assembled for a NEW purchase are allowed to merge.
     // Never bring back stale records, deleted items or old budgets.
     const count=next.records.length-base.records.length
     if(count<1||!sameBook(next.records.slice(count),base.records))bookConflict()
     if(pendingBudget?.size&&(!sameBook(base.budgets,current.budgets)||!sameBook(base.budgetCurrencies,current.budgetCurrencies)))bookConflict()
     const incoming=next.records.slice(0,count)
     if(mode==='widget'&&count===1&&current.records.some(r=>sameBook(r,incoming[0])))return {book:current,generation}
     const ids=new Set(current.records.map(r=>r.id)),groups=new Set(current.records.map(r=>r.receipt).filter(Boolean))
     if(incoming.some(r=>ids.has(r.id)||(r.receipt&&groups.has(r.receipt))))bookConflict()
     const book={...current,records:[...incoming,...current.records]}
     if(!validBackup(book))bookConflict()
     return {book,generation}
   }
   // Edits, deletes, budget operations and complete replacements all fail
   // closed on a stale snapshot, including a changed line in a receipt.
   if(!sameBook(current,base))bookConflict()
   return {book:next,generation:mode==='replace'?uid():generation}
 })
}
function showBookConflict(){
 const msg=teach('另一個分頁已變更帳本，本次未儲存。請先保留輸入內容，再重新載入。|Another tab changed this ledger. Not saved. Copy your input before reloading.|另一个标签页已更改账本，本次未保存。请先保留输入内容，再重新加载。|別のタブで帳簿が変更されました。保存できません。入力を控えてから再読み込みしてください。|다른 탭에서 장부가 변경되어 저장하지 못했습니다. 입력을 복사한 다음 새로고침하세요.')
 const form=modal.open&&modal.querySelector('#entry')
 if(!form){notice(msg);return}
 let warning=form.querySelector('.bookConflict')
 if(!warning){
   warning=document.createElement('div');warning.className='bookConflict';warning.setAttribute('role','alert')
   form.querySelector('.actions').before(warning)
 }
 warning.textContent=msg
}
async function commit(v,mode='change'){
 if(practice){data=v;return true}
 try{
   const saved=await persist(v,mode)
   data=saved.book;bookGeneration=saved.generation;return true
 }catch(e){
   if(e?.message==='book-conflict')showBookConflict()
   else notice(ui('儲存失敗，請檢查可用空間或瀏覽器權限','Could not save. Check storage and browser permissions.'))
   return false
 }
}
function jpeg(src,max=1100){return new Promise((ok,no)=>{let img=new Image();img.onerror=no;img.onload=()=>{try{let ratio=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio));let ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);ok(c.toDataURL('image/jpeg',.81))}catch(err){no(err)}};img.src=src})}
const accountViewKey=preferencesKey+':budget-view';
function readAccountView(){
 let saved=null;
 try{saved=JSON.parse(localStorage.getItem(accountViewKey))}catch{}
 if(saved?.preset==='custom'&&Array.isArray(saved.range)&&saved.range.length===2&&
   saved.range.every(d=>typeof d==='string'&&validDay(d))&&saved.range[0]<=saved.range[1]){
   preset='custom';range=saved.range;return
 }
 preset=['today','week','month'].includes(saved?.preset)?saved.preset:'week';
 range=period(preset)
}
function saveAccountView(){
 if(practice)return;
 try{localStorage.setItem(accountViewKey,JSON.stringify(preset==='custom'?{preset,range}:{preset}))}catch{}
}
function minimumLabel(){return teach('最低星數|Minimum rating|最低星数|最低評価|최소 평점')}
function ratingFilter(){
 const caption=i=>i===''?teach('不限|Any|不限|すべて|전체'):i+(english()&&+i===1?' star & up':teach(' 星以上| stars & up| 星以上| 以上|점 이상'));
 const options=['',0,1,2,3,4,5].map(i=>'<option value="'+i+'" '+(minimumStars===String(i)?'selected':'')+'>'+caption(i)+'</option>').join('');
 return '<label class="starFilter">'+scoreStar(true)+'<b aria-hidden="true">'+caption(minimumStars)+'</b>'+ic('ChevronDown',14)+
   '<select id="minimumStars" aria-label="'+minimumLabel()+'">'+options+'</select></label>'
}
document.addEventListener('change',e=>{
 if(e.target.id!=='minimumStars')return;
 minimumStars=e.target.value;
 const label=e.target.closest('.starFilter');
 label.querySelector('b').textContent=e.target.selectedOptions[0].textContent;
 selected.clear();update()
});

async function resetBook(){
 const {book,generation}=await bookTransaction((old,generation)=>({book:withPriceHistory(old||empty()),generation}))
 bookGeneration=generation;
 pendingBudget=null;data=book;tab=0;filter=0;term=['','',''];date=today();homeEnd=date;month=date.slice(0,7);detail=null;selected.clear();minimumStars='';readAccountView();closeBox();render()
}
function closeBox(){endPhotoJob();modal.close();modal.innerHTML='';editing=null}
function box(title,body,klass='',actions=''){modal.className=klass;modal.innerHTML='<div class="bar dlgtitle"><h2 id="dlgTitle">'+title+'</h2>'+actions+ib('close','X',ui('關閉','Close'))+'</div>'+body;modal.setAttribute('aria-labelledby','dlgTitle');if(!modal.open)modal.showModal();modal.scrollTop=0}
// Keep the parent mounted until a destructive decision has actually succeeded.
function decision(title,body,accept,onAccept,back=ui('取消','Cancel')){
 if($('#decision[open]'))return;
 const d=document.createElement('dialog');
 d.id='decision';d.setAttribute('aria-labelledby','decisionTitle');
 d.innerHTML='<div class="bar dlgtitle"><h2 id="decisionTitle">'+title+'</h2>'+ib('cancelDecision','X',ui('關閉','Close'))+'</div>'+body+
   '<div class="actions"><button type="button" autofocus class="muted">'+back+'</button>'+accept+'</div>';
 const cancel=()=>{if(!d.dataset.busy)d.close()};
 d.querySelector('[data-act=cancelDecision]').onclick=cancel;
 d.querySelector('.muted').onclick=cancel;
 d.oncancel=e=>{e.preventDefault();cancel()};
 d.onclose=()=>d.remove();
 d.querySelector('.actions button:last-child').onclick=async e=>{
   e.stopPropagation();
   if(d.dataset.busy)return;
   d.dataset.busy='1';for(const el of d.querySelectorAll('button'))el.disabled=true;
   try{await onAccept()}finally{d.close()}
 };
 document.body.append(d);d.showModal()
}
function confirmBox(t,msg,action,label,id='',cl='danger'){
 decision(t,'<p>'+msg+'</p>',button(action,label,cl,id),async()=>{
   if(action==='restore'){
     if(backup&&await commit(backup,'replace')){backup=null;await resetBook();notice(ui('已還原帳本','Backup restored'))}
   }else if((action==='delete'||action==='deleteReceipt')&&await commit({...data,records:withoutItem(id,action==='deleteReceipt')})){
     selected.clear();detail=null;closeBox();render(false);notice(ui('已刪除一筆紀錄','Entry deleted'))
   }
 })
}
function entrySnapshot(form){
 // Include every line, hidden date/time, rating, location, and photo order.
 const snapshot=()=>JSON.stringify([Array.from(form.querySelectorAll('input:not([type=file]),select,textarea'),f=>
    f.type==='checkbox'?f.checked:f.value),form.point,form.mapLink]);
 const values=snapshot(),photos=editing.photos.slice();
 return ()=>snapshot()!==values||
    photos.length!==editing.photos.length||photos.some((photo,i)=>photo!==editing.photos[i])
}
function isLocked(d){
 return !!(d.dataset.busy||d.querySelector('form[data-busy]')||
   d===modal&&d.querySelector('#entry')&&(editing?.busy||d.querySelector('#entry .save:disabled')))
}
function requestDismiss(d){
 if(!d?.open||isLocked(d)||$('#decision[open]'))return;
 const dismiss=()=>{if(d===modal)closeBox();else d.close()};
 const prefs=d.querySelector('#preferences')?.elements;
 const dirty=d.querySelector('#entry')?.hasChanges?.()||
   (prefs&&(prefs.language.value!==preferences.language||prefs.currency.value!==preferences.currency))||
   [...d.querySelectorAll('#periodForm input')].some(f=>f.value!==f.defaultValue);
 if(!dirty||practice){dismiss();return}
 decision(teach('捨棄未儲存的變更？|Discard unsaved changes?|放弃未保存的更改？|変更を破棄しますか？|변경 사항을 삭제할까요?'),'',
   button('discardDraft',teach('捨棄|Discard|放弃|破棄|버리기'),'danger'),dismiss,
   teach('繼續編輯|Keep editing|继续编辑|編集を続ける|계속 편집'))
}

function toolsMenu(){
 box(ui('我的帳本','My ledger'),'<div class="book"><img src="mark.png" alt="" width="44"><div><b>PRICE SLIDER</b><small>PWA 2.0.4 · <span id="cacheState">'+(offlineReady?ui('可離線記帳','Offline ready'):ui('尚未確認離線功能','Offline status unknown'))+'</span></small></div></div><div class="menu">'+
 lessonMenuButton()+installEntry()+button('export',ic('Download')+ui('匯出我的帳本','Export ledger'))+button('import',ic('Upload')+ui('從備份還原','Restore backup'))+
 button('help',ic('CircleHelp')+ui('操作與備份說明','Help & backups'))+'</div>'+bulletList(guideLines('web','backup'),'hint'),'ledgerMenu')}
function pageTitle(){
 const title=detail?(detail.length===1?ui('單品歷史','Price history'):ui('多商品比價','Compare prices')):[ui('商品紀錄','Items'),ui('商品比價','Compare prices'),ui('收支狀況','Budget overview')][tab];
 return '<div class="bar title'+(detail?' singleTitle':'')+'"><h1>'+title+'</h1>'+(detail?'':tab===0?sortTools('home')+button('new',ic('Plus',26),'gold addRecord','',ui('新增紀錄','New entry')):'')+'</div>';
}
function render(top=true){
 if(tab!==1&&(filter||minimumStars!=='')){filter=0;minimumStars='';selected.clear()}
 const pages=[ui('首頁','Home'),ui('比價','Compare'),ui('記帳','Budget')];head.innerHTML='<div class="headwrap"><div class="tools leftTools">'+ib('preferences','GlobePS',ui('語言與幣別','Language & currency'),'','globePS')+soundEntry()+'</div>'+ui('<button type="button" class="brand" data-act="profiles" aria-label="Price Slider 開發者連結" aria-haspopup="dialog" aria-controls="modal"><img src="mark.png" width="44" height="44" alt="" draggable="false"><span class="wordmark" aria-hidden="true"><span>Price</span><span>lider</span></span></button><nav>','<button type="button" class="brand" data-act="profiles" aria-label="Price Slider Developer links" aria-haspopup="dialog" aria-controls="modal"><img src="mark.png" width="44" height="44" alt="" draggable="false"><span class="wordmark" aria-hidden="true"><span>Price</span><span>lider</span></span></button><nav>')+tabOrder.map(i=>button('tab',ic(['House','ChartNoAxesCombined','Wallet'][i])+pages[i],tab===i?'active':'',i)).join('')+'</nav><div class="tools rightTools">'+feedbackHeader()+ib('menu','Ellipsis',ui('帳本選單','Ledger menu'))+'</div></div>';
 markUpdate();
 app.innerHTML=(tab===0&&!detail?'':pageTitle())+
 (!detail&&tab===1?'<div class="compareSearch">'+searchBox()+ratingFilter()+'</div>'+compareFilters():'')+
 '<div id="body"></div>';
 update();if(top)scrollTo(0,0)
}
function update(){let el=$('#body');el.innerHTML=detail?historyPanel():tab===0?home():tab===1?compare():account();const master=el.querySelector('#pickAll');
 if(detail){
   const title=app.querySelector('.singleTitle');
   title.querySelector('.chartDates')?.remove();
   title.append(el.querySelector('.chartDates'))
 }
 if(master)master.indeterminate=selected.size>0&&!master.checked;
 const form=el.querySelector('.dayBudget');if(form){if(tab===0)updateHomeLists();bindQuickBudget()}}
function tabs(a,items,v,c=''){return '<div class="tabs '+c+'">'+items.map(([k,n])=>button(a,n,String(v)===String(k)?'on':'',k)).join('')+'</div>'}
const blank=(s,a='',b='')=>'<div class="blank">'+ic('ShoppingBag',38)+'<p>'+s+'</p>'+(a?button(a,b,'gold'):'')+'</div>';
function thumbnail(r){let name=/雞蛋|蛋品/.test(r.name)?'Egg':/奶|乳/.test(r.name)?'Milk':/麵包|吐司/.test(r.name)?'Croissant':'Package';return r.photo?'<img class="thumb" src="'+r.photo+'" alt="">':'<span class="thumb '+name+'">'+ic(name,29)+'</span>'}
function item(r,dated=false){
 return '<div class="row" data-row="'+r.id+'">'+rowPhotos(r)+button('edit',(photoOwner(r).photo?'':thumbnail(r))+'<span class="grow"><strong>'+scoreBadge(r)+esc(r.name)+'</strong><small>'+esc([r.spec,r.shop,dated?(tab===2?datestr(r):r.at.slice(0,10).replaceAll('-','/')):r.at.slice(11)].filter(Boolean).join(' · '))+'</small></span><span class="amount">'+itemAmount(r)+'</span>','item',r.id)+ib('actions','EllipsisVertical',ui('商品操作','Item actions'),r.id,'more')+'</div>'
}
function summary(){
 const report=periodReport(data,date,homeEnd),{spent,budget:amount}=report,b=amount==null?null:{start:date,end:homeEnd,amount,spent,left:amount-spent};
 const covering=!b&&date===homeEnd?homeBudget(data,date):null;

 const balance=b?(b.left<0?'−':'')+formatCash(Math.abs(b.left),report.code):ui('設定預算','Set budget');
 return '<div class="overview"><div><small>'+(date===homeEnd?ui('當日支出','Daily spend'):ui('期間支出','Spent'))+'</small><strong>'+report.spentText+'</strong></div>'+
 button('homeBudget',ui('<span><small>可用餘額','<span><small>Available')+(b&&b.left<0?ui(' · 超支',' · Over'):'')+'</small><strong class="'+(b&&b.left<0?'bad':'')+'">'+balance+'</strong></span>'+ic('ChevronRight',18),'budgetLink')+
 (b?'<div class="limit">'+ui('<span>預算 ','<span>Budget ')+report.budgetText+ui(' · 已用 ',' · Used ')+report.spentText+'</span></div>':covering?button('openSaved',ui('查看 ','View ')+periodText(covering.start,covering.end)+ui(' 期間預算',' budget')+ic('ChevronRight',15),'linkedBudget',covering.key):'')+'</div>'
}
// Keep the item actions available to keyboard users without a second card button.
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.repeat||!(e.key==='ContextMenu'||(e.key==='F10'&&e.shiftKey)))return;
 const item=e.target.closest?.('.compareRows .candidate .item');
 if(!item)return;
 e.preventDefault();groupBox(item.dataset.id)
});
function compareRow(r){
 const checked=selected.has(key(r)),stamp=r.at.slice(0,10).replaceAll('-','/');
 const title=esc(r.name),desc=r.shop||r.place,spec=String(r.spec??'').trim();
 const subtitle=[stamp,r.at.slice(11,16)].filter(Boolean).join(' · ');
 const price=recordCash(r),original=originalCash(r);
 const caption=price!==original?original:r.qty>1?ui('單價','Unit price')+' × '+r.qty:ui('單價','Unit price');
 const check='<label class="tick"><input type="checkbox" data-pick="'+r.id+'" aria-label="'+ui('勾選 ','Select ')+esc([r.name,r.spec,subtitle].filter(Boolean).join(' '))+'" '+(checked?'checked':'')+'></label>';
 const picture=rowPhotos(r)||thumbnail(r);
 const name='<span class="grow"><strong>'+scoreBadge(r)+title+'</strong></span>';
 const time='<small class="compareTime">'+esc(subtitle)+'</small>';
 const meta=(desc?'<small class="compareStore">'+esc(desc)+'</small>':'')+
  (spec?'<span class="compareFoot">'+time+'<small class="compareSpec">'+esc(spec)+'</small></span>':time);
 const amount='<span class="amount">'+esc(price)+'</span><small class="compareUnit">'+esc(caption)+'</small>';
 return '<div class="row prior candidate'+(checked?' selected':'')+'" data-row="'+r.id+'">'+check+picture+button('single',name+amount+meta,'item',r.id)+'</div>'
}
function searchBox(){
 return '<div class="search">'+ic('Search',21)+ui('<input type="search" id="query" placeholder="搜尋商品、商店或附註" aria-label="搜尋商品、商店或附註" value="','<input type="search" id="query" placeholder="Search items, stores or notes" aria-label="Search items, stores or notes" value="')+esc(term[tab])+'"></div>'
}
function home(){
 const title=(date===today()?ui('今天 ','Today '):date.slice(0,4)!==today().slice(0,4)?date.slice(0,4)+ui(' 年 ',' / '):'')+showDay(date);
 return '<div class="columns"><section'+(iPhoneEntry?' class="phoneHome"':'')+'>'+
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
 return data.records.filter(r=>match(r,term[1])&&(minimumStars===''||(Number.isInteger(r.rating)&&r.rating>=Number(minimumStars)))&&(!filter||r.bought===(filter===1)))
}
function compareFilters(){
 return tabs('filter',[[0,ui('全部','All')],[1,ui('已購買','Bought')],[2,ui('未購買','Not bought')]],filter,'compareFilters')
}

function againLabel(){return tab===0&&!detail?ui('再買一次','Buy again'):ui('再記一筆','Add similar')}
function actions(id){let r=data.records.find(x=>x.id===id);if(!r)return;
 box(ui('商品操作','Item actions'),'<div class="book">'+(photoOwner(r).photo?rowPhotos(r):thumbnail(r))+'<div class="grow"><b>'+esc(r.name)+'</b><small>'+datestr(r)+' · '+recordCash(r,r.qty)+'</small></div></div><div class="menu">'+button('edit',ic('Pencil')+ui('編輯紀錄','Edit entry'),'',id)+button('again',ic('Copy')+againLabel(),'',id)+button('askDelete',ic('Trash2')+(r.receipt?merchantText('deleteLine'):ui('刪除紀錄','Delete entry')),'bad',id)+'</div>')}
function askDelete(id){let r=data.records.find(v=>v.id===id);confirmBox(r.receipt?merchantText('deleteLine')+'？':ui('刪除這筆紀錄？','Delete this entry?'),esc(r.name)+' · '+datestr(r)+'<br>'+esc(r.shop)+' '+recordCash(r,r.qty)+'<br><br>'+(r.bought?ui('刪除後，當日支出為 ','New daily total ')+money(ledger(data.records.filter(v=>v.id!==id),r.at.slice(0,10),r.at.slice(0,10)).spent)+ui('。','. '):ui('這筆紀錄未計入支出。','This entry does not count as spending. '))+ui('其他紀錄會保留。','Other entries will stay.'),'delete',ui('確認刪除','Delete'),id)}

function field(label,n,v,ph,attrs=''){return '<label class="field"><span class="entryCaption">'+label+'</span><input name="'+n+'" value="'+esc(v)+'" placeholder="'+esc(ph)+'" '+attrs+'></label>'}
// The viewport can shrink or be panned by a software keyboard independently
// of layout height. Only the details scroll. Keep both dialog actions reachable.
function fitEntryViewport(){
 const pane=modal.querySelector('#entry .entryScroll')
 if(!modal.open||!pane)return
 const v=window.visualViewport
 const h=v?.height||innerHeight,top=v?.offsetTop||0
 modal.style.setProperty('--entryH',h+'px')
 modal.style.setProperty('--entryBottom',Math.max(0,innerHeight-h-top)+'px')
 modal.classList.toggle('shortEntry',h<450)
 const el=document.activeElement
 if(pane.contains(el)&&el.matches('input,select')){
   const field=el.getBoundingClientRect(),box=pane.getBoundingClientRect()
   if(field.top<box.top+4)pane.scrollTop+=field.top-box.top-4
   else if(field.bottom>box.bottom-4)pane.scrollTop+=field.bottom-box.bottom+4
 }
}
for(const target of [window,window.visualViewport])target?.addEventListener('resize',fitEntryViewport)
window.visualViewport?.addEventListener('scroll',fitEntryViewport)
function editor(id,copy=false){
 const chosen=data.records.find(x=>x.id===id);
 if(copy&&!chosen)return;
 const source=chosen?receiptOf(chosen):[],r=source[0];
 // New rows intentionally carry only editable line values. The editor allocates IDs at save time.
 const original=copy?[]:source;
 const lines=copy?source.map(({name,spec,qty,price,fx,rating})=>({name,spec,qty,price,fx,rating})):source;
 const stamp=now(),a=copy?stamp:r?.at||(tab===0&&!inHome(stamp.slice(0,10))?homeEnd+stamp.slice(10):stamp);
 const val=r||{name:term[tab].trim().slice(0,80),price:null,spec:'',shop:'',place:'',note:'',qty:1,bought:true,photo:''};
 editing={id:copy?'':id,copy,photos:pictures(val),busy:false};

 box((r&&!copy?ui('編輯紀錄','Edit entry'):ui('新增紀錄','New entry')),'<form id="entry" autocomplete="off"><div class="entryScroll">'+
 '<div class="media"><div id="preview"></div><div class="mediaControls">'+
 '<input type="hidden" name="date" value="'+esc(a.slice(0,10))+'"><button type="button" class="stamp entryDate" aria-haspopup="dialog">'+ic('CalendarDays',18)+'<span></span></button>'+entryClock24(a.slice(11))+'</div></div>'+
 '<input type="file" id="cam" hidden accept="image/*" capture="environment"><input type="file" id="album" multiple hidden accept="image/*"><div id="meta" role="status" aria-live="polite"></div>'+
 '<div class="fields">'+field(ui('商品名稱','Item name'),'product',val.name,ui('例：牧場鮮奶','e.g. Fresh milk'),'required maxlength="80"')+field(ui('規格','Size'),'spec',val.spec,ui('例：936 mL','e.g. 936 mL'),'maxlength="60"')+
 priceControl(val,!r)+
 ui('<div class="field">數量<div class="step">','<div class="field">Quantity<div class="step">')+ib('less','Minus',ui('減少數量','Decrease quantity'))+ui('<input name="qty" aria-label="數量" inputmode="numeric" maxlength="4" required value="','<input name="qty" aria-label="Quantity" inputmode="numeric" maxlength="4" required value="')+val.qty+'">'+ib('more','Plus',ui('增加數量','Increase quantity'))+'</div></div>'+
 ratePanel()+field(ui('商店','Store'),'shop',val.shop,ui('例：全聯中壢店','e.g. Market'),'maxlength="80"')+locationField(val)+'</div>'+
 field(ui('附註','Notes'),'note',val.note,ui('例：第二瓶同價','e.g. Two for one'),'maxlength="1000"')+
 '<div class="bar cost"><label class="boughtTick"><input type="checkbox" name="bought" '+(val.bought?'checked':'')+ui('> 已購買</label><strong id="cost"></strong></div>','> Bought</label><strong id="cost"></strong></div>')+
 '</div><div class="actions">'+(r&&!copy?ib(r.receipt?'askReceipt':'askDelete','Trash2',r.receipt?merchantText('deleteAll'):ui('刪除紀錄','Delete entry'),id,'bad'):button('close',ui('取消','Cancel'),'muted'))+'<button type="submit" class="save">'+(r&&!copy?ui('儲存變更','Save changes'):ui('儲存紀錄','Save entry'))+'</button></div></form>','entry');
 let form=$('#entry'),f=form.elements;fitEntryViewport();
 // A copied invoice reference is text, not a purchase identity for the new date.
 form.memoNumbers=(copy||r?.invoiceNoteOnly===true)?receiptLegacyNumbers(val.note):[];
 form.manualTime=!!(r&&f.time.value);bindClock24(form);bindEntryCalendar(form);preview();bindBasket(form,lines,copy?null:chosen);const amountForRecord=attachFx(form,val,copy);setupSuggestions(form);bindLocation(form,val);form.hasChanges=entrySnapshot(form);

 form.onsubmit=async e=>{e.preventDefault();if(!editing||editing.busy)return;
 const purchase=assemblePurchase(form,original,amountForRecord);if(!purchase)return;const {rec,v}=purchase;
 if(!validBackup(v))return notice(ui('請檢查日期、時間、數量和金額','Check the date, time, quantity and amount'));
 form.querySelector('.save').disabled=true;if(await commit(v,original.length?'change':'append')){closeBox();selected.clear();if(tab===0&&r&&!copy&&!inHome(r.at.slice(0,10))){update();notice(ui('已儲存變更','Changes saved'));return}if(tab===0){const savedDay=rec.at.slice(0,10);if(!inHome(savedDay)){date=homeEnd=savedDay;month=date.slice(0,7)}filter=0;term[0]=''}else if(tab===1){term[1]=v.records.find(x=>x.id===chosen?.id)?.name||rec.name;detail=null}render();notice(ui('已儲存至我的帳本','Entry saved'))}else form.querySelector('.save').disabled=false};
 $('#cam').onchange=$('#album').onchange=e=>appendPhotos(e,form);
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
function editThumbnails(photos){
 const view=ui('瀏覽','View')
 const remove=teach('移除第 % 張照片|Remove photo %|移除第 % 张照片|% 枚目の写真を削除|사진 % 삭제')
 return '<div class="editTiles'+(photos.length===1?' single':'')+'">'+photos.map((url,i)=>
   '<div class="editTile">'+button('viewThumb','<img alt="" src="'+esc(url)+'">','viewThumb',String(i),view+' '+(i+1))+
    button('dropPhoto','<span>'+ic('X',16)+'</span>','dropPhoto',String(i),remove.replace('%',String(i+1)))+'</div>').join('')+'</div>'
}
function sortablePhotos(strip,state){
 if(!strip||state.photos.length<2||state.busy)return;
 const tiles=[...strip.querySelectorAll('.editTile')];
 const hint=teach('長按拖曳調整順序|Hold and drag to reorder|长按拖动调整顺序|長押しして並べ替え|길게 눌러 순서 변경');
 for(const btn of strip.querySelectorAll('.viewThumb')){
  btn.setAttribute('aria-label',btn.getAttribute('aria-label')+' · '+hint);
  btn.setAttribute('aria-keyshortcuts','Alt+ArrowLeft Alt+ArrowRight')
 }
 let hold=null,blockUntil=0;
 function apply(from,to){
  if(state!==editing||state.busy||to===from||!strip.isConnected)return;
  const x=strip.scrollLeft;
  const [img]=state.photos.splice(from,1);
  state.photos.splice(to,0,img);
  preview();
  const next=document.querySelector('#preview .editTiles');
  if(next){next.scrollLeft=x;next.querySelectorAll('.viewThumb')[to]?.focus({preventScroll:true})}
 }
 function finish(commit){
  const h=hold;if(!h)return;
  hold=null;clearTimeout(h.timer);cancelAnimationFrame(h.raf);
  if(!h.ready)return;
  strip.classList.remove('reorder');
  for(const el of tiles){el.classList.remove('held','destination');el.style.transform=''}
  blockUntil=performance.now()+480;
  if(commit&&h.index!==h.to)apply(h.index,h.to);
  else if(strip.isConnected&&state===editing&&!state.busy){
   // Rebuild the original snap points before the browser restores the viewport.
   preview();
   const original=document.querySelector('#preview .editTiles');
   if(original)original.scrollLeft=h.scroll
  }
 }
 function place(){
  const h=hold;
  if(!h||!h.ready)return;
  if(!strip.isConnected||editing!==state||state.busy){finish(false);return}
  const rect=strip.getBoundingClientRect(),x=h.x;
  const diff=x<rect.left+25?-5:x>rect.right-25?5:0;
  if(diff)strip.scrollLeft+=diff;
  const advance=x-h.x0+strip.scrollLeft-h.scroll;
  const step=tiles[1].offsetLeft-tiles[0].offsetLeft;
  h.to=Math.max(0,Math.min(tiles.length-1,h.index+Math.round(advance/step)));
  h.tile.style.transform='translateX('+advance+'px) scale(.96)';
  tiles.forEach((el,i)=>{
   if(i===h.index)return;
   const by=i>h.index&&i<=h.to?-1:i<h.index&&i>=h.to?1:0;
   el.style.transform='translateX('+by*step+'px)'
  });
  if(diff)h.raf=requestAnimationFrame(place)
 }
 function begin(target,x,y,id,touch){
  if(hold){finish(false);return}
  const btn=target.closest('.viewThumb');
  if(!btn||state!==editing||state.busy)return;
  blockUntil=0;
  const tile=btn.closest('.editTile'),index=tiles.indexOf(tile);
  const h=hold={index,to:index,tile,id,x,x0:x,y,touch,scroll:strip.scrollLeft};
  h.timer=setTimeout(()=>{
   if(!strip.isConnected||state!==editing||state.busy||Math.abs(strip.scrollLeft-h.scroll)>3){finish(false);return}
   h.ready=true;strip.classList.add('reorder');tile.classList.add('held');
   if(!touch)try{btn.setPointerCapture(id)}catch{finish(false);return}
  },410)
 }
 function move(e,x,y){
  if(!hold)return;
  if(!hold.ready){
   if(Math.hypot(x-hold.x0,y-hold.y)>8)finish(false);
   return
  }
  if(e.cancelable)e.preventDefault();
  hold.x=x;cancelAnimationFrame(hold.raf);place()
 }
 strip.addEventListener('touchstart',e=>{
  if(e.touches.length!==1){finish(false);return}
  const t=e.touches[0];begin(e.target,t.clientX,t.clientY,t.identifier,true)
 },{passive:true});
 strip.addEventListener('touchmove',e=>{
  if(!hold?.touch)return;
  const t=e.touches[0];
  if(e.touches.length!==1||t.identifier!==hold.id){finish(false);return}
  move(e,t.clientX,t.clientY)
 },{passive:false});
 strip.addEventListener('touchend',e=>{
  if(!hold?.touch)return;
  if(hold.ready&&e.cancelable)e.preventDefault();
  finish(true)
 },{passive:false});
 strip.ontouchcancel=()=>finish(false);
 strip.onpointerdown=e=>{if(e.pointerType!=='touch'&&e.button===0)begin(e.target,e.clientX,e.clientY,e.pointerId,false)};
 strip.onpointermove=e=>{if(hold&&!hold.touch&&e.pointerId===hold.id)move(e,e.clientX,e.clientY)};
 strip.onpointerleave=()=>{if(hold&&!hold.touch&&!hold.ready)finish(false)};
 strip.onpointerup=e=>{if(hold&&!hold.touch&&e.pointerId===hold.id)finish(true)};
 strip.onlostpointercapture=strip.onpointercancel=e=>{if(hold&&!hold.touch&&e.pointerId===hold.id)finish(false)};
 strip.ondragstart=strip.oncontextmenu=e=>e.preventDefault();
 strip.addEventListener('click',e=>{if(performance.now()<blockUntil&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation()}},true);
 strip.onkeydown=e=>{
  if(e.key==='Escape'&&hold){e.preventDefault();finish(false);return}
  if(!e.altKey||!['ArrowLeft','ArrowRight'].includes(e.key)||!e.target.closest('.viewThumb'))return;
  const i=tiles.indexOf(e.target.closest('.editTile'));
  e.preventDefault();apply(i,Math.max(0,Math.min(tiles.length-1,i+(e.key==='ArrowLeft'?-1:1))))
 }
}
function removeDraftPhoto(index){
 if(!(editing?.id||editing?.copy)||editing.busy||!Number.isInteger(index)||index<0||index>=editing.photos.length)return
 const strip=$('#preview .editTiles'),x=strip?.scrollLeft||0
 editing.photos.splice(index,1)
 preview()
 const next=$('#preview .editTiles')
 if(next)next.scrollLeft=x
 photoMessage(teach('照片已從草稿移除，儲存後生效|Photo removed from draft. Save to apply.|照片已从草稿移除，保存后生效|写真を下書きから削除。保存すると反映されます|초안에서 사진을 삭제했어요. 저장하면 반영돼요'))
}
function preview(){
 const photos=editing.photos,frame=$('#preview'),count=photos.length;
 frame.classList.toggle('filled',!!count);
 frame.setAttribute('role','group');
 frame.setAttribute('aria-label',count?ui('商品照片預覽','Photo preview'):ui('加入商品照片','Add photos'));
 const size=count?21:26;
 const canScan=!editing.id&&(!practice||practice.id===5);
 frame.innerHTML=(count&&(editing.id||editing.copy)?editThumbnails(photos):count?button('showPhotos',mosaic(photos),'photoGrid','',ui('瀏覽 ','View  ')+count+ui(' 張照片','  photos')):'')+
    button('cam',canScan?cameraMark(size):ic('Camera',size),'photoSource'+(canScan?' scanBtn':''),'',canScan?scanWord():ui('拍照','Camera'))+
    button('album',ic('Images',size),'photoSource','',count?ui('從相簿追加照片','Add from library'):ui('從相簿選擇','Photo library'));
 for(const b of frame.querySelectorAll("button"))b.disabled=!!editing.busy;
 frame.setAttribute("aria-busy",String(!!editing.busy));
 sortablePhotos(frame.querySelector('.editTiles'),editing);
}
function photoMessage(text,kind=''){
 const meta=$('#meta');
 if(!meta)return;
 meta.dataset.kind=kind;
 meta.textContent=text;
}
function endPhotoJob(){editing?.extraReceipt?.();if(editing){editing.cancelScan?.();editing.busy=false}}
function choosePhotos(source,scanning=false){editing?.extraReceipt?.();
 if(scanning)return scanWebPhoto(source)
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
 }finally{if(editing===state){endPhotoJob();form.querySelector('.save').disabled=false;preview();form.querySelector('.entryScroll').scrollTop=0}}
}
let photoViewer=null;
function browsePhotos(id,startIndex=0){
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
 let index=Math.max(0,Math.min(startIndex,photos.length-1)),origin=null;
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
 const records=orderedItems(filteredRecords(),'compare');
 const gs=groups(records),count=selected.size;
 const all=gs.length>0&&count===gs.length;
 const hint='<span class="matchCount">'+gs.length+(english()&&gs.length===1?' item':teach(' 款| items| 款| 件|개'))+'</span>';
 const toggle=gs.length?'<label class="tick pickAll"><input id="pickAll" type="checkbox" '+(all?'checked':'')+'><span>'+ui('全選','Select all')+'</span>'+hint+'</label>':hint;
 const clearSome=count&&!all?button('clear',ui('全不選','Deselect all'),'link'):'';
 return '<div class="bar day pickBar'+(clearSome?' partial':'')+'"><div class="pickActions">'+toggle+clearSome+'</div>'+sortTools('compare')+'</div>'+
 (records.length?'<div class="rows compareRows">'+records.map(compareRow).join('')+'</div>':blank(ui('找不到商品','No items found')))+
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
 function endChart(cancel){if(practice?.chart&&zoom?.moved){const delta=spanOf(view)-spanOf(zoom.saved);if(({spread:delta>=0,right:delta!==0,pinch:delta<=0,twice:true})[practice.step.motion])cancel=true}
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
   if(practice&&practice.step.motion!=='sort')return;if(order.length>1)a.timer=setTimeout(()=>{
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
 function finish(cancel=false){if(practice&&g?.mode==='swipe'&&!['left','right'].includes(practice.step.motion))cancel=true;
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
     if(practice?.chart&&practice.step.motion!=='twice')return;if(lastTap&&now-lastTap.time<350&&Math.hypot(lastTap.x-e.clientX,lastTap.y-e.clientY)<38){apply(...origin);if(practice)practice.reset=true;}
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
 return {panel,dialog,apply,tipButton,axesScale,rangeAt,closeTips,saveChart(){const values=[owner,span,full,order,view,limits,origin,prices,priceLimits,unitKey],h=[...hidden],l=[...lit];return ()=>{finish(true);cancelChart();lastTap=null;[owner,span,full,order,view,limits,origin,prices,priceLimits,unitKey]=values;hidden.clear();lit.clear();h.forEach(x=>hidden.add(x));l.forEach(x=>lit.add(x))}},viewport:()=>({start:view[0],width:view[1]-view[0],busy:!!zoom}),range:()=>span,all:()=>full.slice(),reset:()=>apply(...full)}
})();

function priceBack(){
 const decisionDialog=$('#decision[open],#removeBudget[open]');
 if(decisionDialog){decisionDialog.querySelector('.muted').click();return true}
 const scan=$('#invoiceDialog[open]');if(practice){endPractice();return true}if(scan){scan.querySelector('.scanClose').click();return true}
 const fx=document.querySelector('#fxPanel[open]');if(fx){fx.close();return true}
 const child=document.querySelector('#entryCalendar[open],#entryTime[open]');if(child){child.close();return true}
 if(document.querySelector('#pinMap[open]')){document.querySelector('#pinMap').close();return true}
 if(photoViewer){photoViewer.dismiss();return true}
 if(modal.open){if(modal.querySelector('.savedBag[aria-expanded=true]'))resetRangeTools(modal.querySelector('.rangePicker'));else if(modal.querySelector('[aria-expanded=true]'))document.activeElement.blur();else requestDismiss(modal);return true}
 if(detail){detail=null;render();return true}
 if(term[tab]){term[tab]='';selected.clear();render();return true}
 if(tab!==0){switchTab(0);return true}
 return false
}
function account(){
 const [date,homeEnd]=range,report=accountingReport(),{budget,remaining}=report;
 const title=(date===today()?ui('今天 ','Today '):date.slice(0,4)!==today().slice(0,4)?date.slice(0,4)+ui(' 年 ',' / '):'')+showDay(date);
 const controls=rangeDateButton(title,date,homeEnd,'rangeEdit')+quickBudget(date+'/'+homeEnd,true);
 const over=remaining<0;
 const balance=budget==null?'':'<div><span>'+(over?ui('超支金額','Over budget'):ui('剩餘預算','Remaining'))+'</span><strong class="'+(over?'bad':'good')+'">'+formatCash(Math.abs(remaining),report.code)+'</strong></div>';
 const totals='<div class="accountTotals"><div><span>'+ui('累計支出','Total spent')+'</span><strong>'+report.spentText+'</strong></div>'+balance+'</div>';
 return tabs('range',accountChoices(),preset,'accountChoices')+'<div class="bar day homeDate">'+controls+'</div>'+
 '<div class="columns accountStats">'+spendingChart(report)+'<section>'+totals+button('ledgerDays',ui('消費明細','Purchases'),'muted full cross')+'</section></div>'
}

async function saveFile(){
 let saved
 try{saved=practice?data:await load('user')}catch{return notice(ui('無法匯出，請稍後再試。','Export failed. Try again.'))}
 const name='PriceSlider-'+today()+'.json',file=new File([JSON.stringify(saved)],name,{type:'application/json'});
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
 let {clientX:x,clientY:y}=e;press={x,y,timer:setTimeout(()=>{blockUntil=Date.now()+650;let id=row.dataset.row;row.classList.contains('purchase')&&!row.querySelector('.purchaseSummary')?wholeActions(id):row.classList.contains('candidate')?groupBox(id):actions(id);stop()},550)}});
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
// File pickers also emit a bubbling cancel event; keep the open entry draft.
modal.addEventListener('cancel',event=>{
 if(event.target!==modal)return;
 event.preventDefault();requestDismiss(modal)
});
document.addEventListener('click',async e=>{
 if(Date.now()<blockUntil&&e.target.closest('[data-row]'))return;
 let b=e.target.closest('[data-act]');if(!b)return;let {act:a,id}=b.dataset;
 switch(a){
 case 'tab':switchTab(+id);break;
 case 'preferences':preferencesBox();break;
 case 'menu':toolsMenu();break;
 case 'feedback':openFeedback();break;
 case 'clickSound':toggleClickSound();break;
 case 'logoUpdate':await applyUpdate(true);break;
 case 'installGuide':closeBox();openInstallGuide(false);break;case 'learn':lessonMenu();break;case 'manual':lessonManual();break;case 'exercise':startPractice(+id);break;
 case 'profiles':profilesBox();break;
 case 'openProfile':followProfile(e,b);break;
 case 'close':requestDismiss(modal);break;

 case 'help':showUsage();modal.querySelector('.dlgtitle').insertAdjacentHTML('afterend',manualButton());break;

 case 'export':saveFile();break;
 case 'import':$('#restore').click();break;
 
 case 'new':editor('');break;
 case 'receiptOpen':{const card=b.closest('.purchase'),panel=card.querySelector('.purchaseDetails');panel.hidden=!panel.hidden;b.setAttribute('aria-expanded',String(!panel.hidden));break}
case 'receiptActions':wholeActions(id);break;
case 'askReceipt':askReceipt(id);break;
case 'edit':editor(id);break;
 case 'again':editor(id,true);break;
 case 'actions':actions(id);break;
 case 'group':groupBox(id);break;
 case 'askDelete':askDelete(id);break;
 
 case 'cam':if(!editing?.id)scanDialog();else choosePhotos('cam');break;case 'album':choosePhotos(a);break;
 case 'showPhotos':browsePhotos(id);break;
 case 'viewThumb':browsePhotos('',+id);break;
 case 'dropPhoto':e.preventDefault();e.stopPropagation();removeDraftPhoto(+id);break;
 case 'less':case 'more':{let el=b.closest('.step').querySelector('input');el.value=Math.min(9999,Math.max(1,(Number(el.value)||0)+(a==='less'?-1:1)));el.dispatchEvent(new Event('input',{bubbles:true}));break}
 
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
 case 'range':if(id==='custom')periodBox(false);else{preset=id;range=period(id);saveAccountView();update()}break;
 case 'rangeEdit':periodBox(false);break;
 case 'pickrange':{let el=b.nextElementSibling;try{el.showPicker()}catch{el.focus();el.click()}break}

 case 'homeBudget':if(data.budgets[homeKey()]==null){$('.dayBudget input').focus()}else{tab=2;term[2]='';syncAccount(date,homeEnd);render()}break;

 case 'prior':{let r=data.records.find(v=>v.id===id);if(!r)break;tab=1;selected.clear();showHistory(new Set([key(r)]));break}
 case 'chartPage':turnChartPage(b);break;case 'spendGroup':showSpending(id,b.dataset.purchase);break;case 'ledgerDays':daysBox();break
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


let oldestFirst=false;
const listPreference='price-slider.list.oldest:'+priceScope;
try{oldestFirst=localStorage.getItem(listPreference)==='1'}catch{}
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
 month=date.slice(0,7);
 tab=0;detail=null;if(modal.open)closeBox();render();
}
function homeDateButton(title){return rangeDateButton(title,date,homeEnd,'date')}
function rangeDateButton(title,date,homeEnd,action){
 let label,caption;
 if(date===homeEnd){
   label=title;
   const tight=date===today()?ui('今天 ','Today ')+md(date):date.slice(0,4)===today().slice(0,4)?showDay(date).replaceAll(' ',''):stampDay(date);
   caption='<span class="wideDate">'+(english()?title.replaceAll(' / ','/'):title.replaceAll(ui(' 月 ',' / '),ui('月','/')).replace(ui(' 日',' '),ui('日','')).replace(ui(' 年 ',' / '),ui('年','/')))+'</span><span class="tightDate">'+tight+'</span>'
 }else{
   label=stampDay(date)+ui(' 至 ',' to ')+stampDay(homeEnd)+ui('，共 ',',  ')+countDays(date,homeEnd)+ui(' 天',' days');
   caption=periodText(date,homeEnd).length>16?'<span class="twoDates">'+stampDay(date)+'<br>'+stampDay(homeEnd)+'</span>':'<span class="datePair">'+periodText(date,homeEnd)+'</span>'
 }
 return ui('<button type="button" class="calendarButton" data-act="'+action+'" aria-haspopup="dialog" aria-controls="modal" aria-label="選擇日期，','<button type="button" class="calendarButton" data-act="'+action+'" aria-haspopup="dialog" aria-controls="modal" aria-label="Select dates, ')+label+'">'+ic('CalendarDays',21)+caption+ic('ChevronDown',17)+'</button>'
}
function homeRows(shown,groupByDay=date!==homeEnd,homeList=false){
 if(!groupByDay)return '<div class="rows">'+receiptRows(shown,false,homeList)+'</div>';
 const perDay=new Map();
 for(const r of shown){const d=r.at.slice(0,10);if(!perDay.has(d))perDay.set(d,[]);perDay.get(d).push(r)}
 return Array.from(perDay,([d,rows])=>'<div class="bar dayGroup"><b>'+periodText(d,d)+'</b><small>'+sumCash(rows.filter(r=>r.bought))+'</small></div><div class="rows">'+receiptRows(rows,false,homeList)+'</div>').join('')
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
 return kind==='chart'?guideLines('day','drag','year','priceDot'):[...guideLines('day','drag','year','spentDot','budgetMark'),budgetTip(),bagTip()]
}
function calendar(kind='home',values=[date,homeEnd],m=month){
 const [a,b]=values;
 const all=kind==='chart'?button('chartReset',calText('全部日期','All dates','全部日期','全期間','전체 기간'),'link'):button('dateSet',ui('回到今天','Today'),'link',today());
 const budgets=(kind==='home'||kind==='account')?button('savedPeriods',budgetBag(),'savedBag'+(Object.hasOwn(data.budgets,a+'/'+b)?' budgetSet':''),'',bagLabel(a,b)).replace('<button ','<button aria-expanded="false" '):'';
 const manual=button('manualDates',ic('CalendarRange',17)+(kind==='entry'?ui('日期','Date'):ui('起訖日期','Date range')),'link');
 return '<div class="calendar rangePicker" data-kind="'+kind+'" data-month="'+m+'" data-a="'+a+'" data-b="'+b+'"><div class="rangeSummary">'+budgets+'<div class="selectionLine" role="status">'+rangeCaption(a,b)+'</div></div><div class="manualPane"></div><div class="monthPane">'+calendarContent(m,a,b,kind)+'</div><div class="bar calnote">'+all+manual+'</div></div>'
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
 dlg.id='entryCalendar';dlg.oncancel=e=>{e.preventDefault();requestDismiss(dlg)};dlg.className='calendarDialog';dlg.setAttribute('aria-labelledby','entryDateTitle');
 dlg.innerHTML='<div class="bar dlgtitle"><h2 id="entryDateTitle">'+title+'</h2>'+ib('dismissDate','X',ui('關閉','Close'))+'</div>'+body;
 dlg.insertAdjacentHTML('beforeend','<div class="actions"><button type="button" class="muted dateCancel">'+ui('取消','Cancel')+'</button><button type="button" class="save dateDone">'+teach('完成|Done|完成|完了|완료')+'</button></div>');
 dlg.querySelector('.dateCancel').onclick=()=>dlg.close();
 dlg.applyDay=()=>{
  const day=dlg.querySelector('.rangePicker').dataset.a;
  if(!dlg.open||!field.isConnected||!validDay(day))return;
  if(day!==field.value){
   field.value=day;
   for(const type of ['input','change'])field.dispatchEvent(new Event(type,{bubbles:true}))
  }
  dlg.close()
 };
 dlg.querySelector('.dateDone').onclick=()=>dlg.applyDay();
 document.body.appendChild(dlg);
 dlg.onclose=()=>dlg.remove();
 dlg.showModal()
}
function bindEntryCalendar(form){
 const input=form.elements.date,trigger=form.querySelector('.entryDate');
 const reflect=()=>{
  const value=input.value.replaceAll('-','/');
  trigger.querySelector('span').textContent=value;
  trigger.setAttribute('aria-label',ui('日期','Date')+' '+value);
 };
 input.addEventListener('change',reflect);input.addEventListener('input',reflect);reflect();
 trigger.onclick=()=>{if(!document.querySelector('#entryCalendar[open],#entryTime[open]'))openCalendar('entry',input)};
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
   // Keep calendar edits local until the user confirms.
 }else if(kind==='account'){
   syncAccount(a,b);saveAccountView();update()
 }else{
   if(!p.closest('dialog'))return applyHome(a,b);
   date=a;homeEnd=b;month=a.slice(0,7);update()
 }
 p.dataset.a=a;p.dataset.b=b;paintRangeBag(p,a,b);
 p.querySelector('.selectionLine').textContent=rangeCaption(a,b);
 resetRangeTools(p);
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
 if(pane.querySelector('#periodForm')){resetRangeTools(p);return}resetRangeTools(p);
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
   chooseDates(p,a,b);if(single)p.closest('dialog').applyDay()
 };
 f.d0.focus();f.d0.select()
}
// Native modal hit testing sends the backdrop to the top dialog itself.
// Wait for its click so the same tap can never activate the layer below.
function bindBackdropTap(){
 const controls={
   modal:':scope > .dlgtitle > [data-act="close"]',
   entryCalendar:'.dlgtitle [data-act="dismissDate"]',
   entryTime:'.stopTime',fxPanel:'.closeRate',pinMap:'[data-map="close"]',
   decision:'[data-act=cancelDecision]',removeBudget:'.muted',
   invoiceDialog:'.scanClose',installGuide:'.igClose[data-guide="dismiss"]'
 };
 function outside(e){
   const viewer=e.target.closest?.('.photoViewer[open]');
   const ask=viewer?.querySelector('.viewAsk:not([hidden])');
   if(ask&&!ask.contains(e.target))return viewer;
   const d=e.target;
   if(!(d instanceof HTMLDialogElement)||!d.open)return null;
   const r=d.getBoundingClientRect();
   return e.clientX<r.left||e.clientX>=r.right||e.clientY<r.top||e.clientY>=r.bottom?d:null
 }
 function closeControl(d){
   if(d===photoViewer)return d.querySelector('.viewAsk:not([hidden]) [data-act=keep]');
   const selector=controls[d.id];
   if(!selector||isLocked(d))return null;
   // In a guided step only the highlighted × is actionable. Otherwise use Exit.
   if(practice){
     const target=$(practice.step.selector);
     if(!target||target!==d.querySelector(selector)||practice.step.observe)
       return practice.layer.querySelector('.coachExit')
   }
   const x=d.querySelector(selector);
   return x&&!x.disabled&&x.getClientRects().length?x:null
 }
 let tap=null;
 const reset=()=>{tap=null};
 const moved=e=>Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>8;
 window.addEventListener('pointerdown',e=>{
   reset();
   if(!e.isTrusted||!e.isPrimary||e.button!==0)return;
   const dialog=outside(e),button=dialog&&closeControl(dialog);
   if(button)tap={dialog,button,id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now()}
 },true);
 document.addEventListener('pointermove',e=>{
   if(tap&&(e.pointerId!==tap.id||moved(e)||outside(e)!==tap.dialog))reset()
 },true);
 document.addEventListener('pointerup',e=>{
   if(!tap)return;
   if(e.pointerId!==tap.id||moved(e)||outside(e)!==tap.dialog||performance.now()-tap.time>600)reset();
   else tap.released=true
 },true);
 for(const name of ['pointercancel','contextmenu','wheel','scroll','dragstart','visibilitychange'])
   document.addEventListener(name,reset,true);
 window.addEventListener('blur',reset);
 window.addEventListener('click',e=>{
   const hit=outside(e),t=tap;
   reset();
   if(!hit)return;
   e.preventDefault();e.stopImmediatePropagation();
   if(t?.released&&e.isTrusted&&e.detail>0&&hit===t.dialog&&performance.now()-t.time<1000&&
      closeControl(hit)===t.button)t.button.click()
 },true)
}
bindBackdropTap();

function calendarActions(){
 const dismiss=requestDismiss;
 document.addEventListener('click',e=>{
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
     case 'savedPeriods':
       if(!p.closest('dialog')){openCalendar('home');rangeTools(modal.querySelector('.rangePicker'));break}
       if(p.querySelector('.rangeBudget'))resetRangeTools(p);else rangeTools(p);
       break;
     case 'calBudget':chooseDates(p,...id.split('/'));rangeTools(p);break;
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
     if(picker.dataset.a+'/'+picker.dataset.b===key)rangeTools(picker,false,ui('已清除','Cleared')+periodBudgetName());
     else if(!list.childElementCount)list.closest('.savedGroup')?.remove();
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
   line.textContent=rangeCaption(a,b);paintRangeBag(g.picker,a,b);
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
     drawMonth(g.picker,g.picker.dataset.month);paintRangeBag(g.picker,g.picker.dataset.a,g.picker.dataset.b);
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

function quickBudget(key=homeKey(),account=false){
 const amount=displayBudget(data,key),code=preferences.currency,name=account?periodBudgetName():budgetName();
 const bag=budgetBag();
 return '<form class="dayBudget'+(account?' periodBudget':'')+(Object.hasOwn(data.budgets,key)?'':' noBudget')+'" autocomplete="off"><label>'+bag+'<span><small><b>'+code+'</b></small><input '+(account?'id="periodAmount" ':'')+'aria-label="'+name+' ('+code+')" enterkeyhint="done" inputmode="decimal" name="dayAmount" maxlength="11" placeholder="—" value="'+(Number.isFinite(amount)?amount/100:'')+'"></span></label>'+
 ui('<button type="submit" aria-label="儲存','<button type="submit" aria-label="Save')+name+ui('" title="儲存','" title="Save')+name+'">'+ic('Check',20)+'</button></form>';
}
function bindQuickBudget(form=$('#app .dayBudget'),picker=null){
 if(!form)return;
 const account=form.classList.contains('periodBudget');
 const [d,end]=picker?[picker.dataset.a,picker.dataset.b]:account?range:[date,homeEnd],key=d+'/'+end;
 const field=form.elements.dayAmount,initial=data.budgets[key],title=account?periodBudgetName():budgetName();
 form.dataset.day=key;
 const code=form.dataset.code||preferences.currency;
 const missing=Number.isNaN(displayBudget(data,key,code));
 const emptyHint=account?field.placeholder:'—';
 const fallback=missing?String(initial/100):emptyHint;
 const draftKey=[picker?'calendar':account?'account':'home',key,code].join('|');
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
   if(value&&!Number.isFinite(p)){
     field.focus();if(picker)picker.querySelector('.rangeReply').textContent=guideLines('validAmount')[0];else notice(guideLines('validAmount')[0]);return
   }
   const next=changeBudget(data,d,end,value?p:null,code);
   form.dataset.busy='1';field.readOnly=true;
   if(await commit(next)){
     pendingBudget?.delete(draftKey);
     if(picker){
       for(const k of pendingBudget?.keys()||[])if(k.split('|')[1]===key)pendingBudget.delete(k);
       if(form.isConnected&&picker.dataset.a+'/'+picker.dataset.b===key){
         field.blur();
         drawMonth(picker,picker.dataset.month);
         rangeTools(picker,false,value?ui('已儲存 ','Saved ')+formatCash(p,code):ui('已清除','Cleared')+title);
       }
       update();queueLesson()
     }else if(form.isConnected&&((!account&&homeKey()===key&&tab===0)||(account&&range.join('/')===key&&tab===2))){
        field.blur();field.defaultValue=field.value=value?String(p/100):'';mark();update();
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

// Restrict these gestures and the picker to iPhone, including Home Screen mode.
const iPhoneEntry=!window.PriceAndroid&&!/Android|iPad|iPod/i.test(navigator.userAgent)&&
  (/\biPhone\b/i.test(navigator.userAgent)||navigator.platform==='iPhone');

function entryTimeDialog(form,labels,title,opener){
 if(document.querySelector('#entryTime[open],#entryCalendar[open]'))return;
 const field=form.elements.time;
 const num=v=>String(v).padStart(2,'0');
 // Stay in a local draft until Done. Date-only records stay date-only on cancel.
 const values=(field.value||now().slice(11,16)).split(':').map(Number);
 const sheet=document.createElement('dialog');
 sheet.id='entryTime';sheet.className='phoneTime';sheet.setAttribute('aria-labelledby','clockTitle');
 sheet.innerHTML='<div class="bar dlgtitle"><h2 id="clockTitle">'+ic('Clock3',21)+esc(title)+'</h2>'+
  '<button type="button" class="icon stopTime" aria-label="'+ui('關閉','Close')+'">'+ic('X',21)+'</button></div>'+
  '<div class="timeBody" dir="ltr"></div><div class="actions">'+
  '<button type="button" class="muted clearTime">'+teach('清除時間|Clear time|清除时间|時刻を消去|시간 지우기')+'</button>'+
  '<button type="button" class="save setTime">'+teach('完成|Done|完成|完了|완료')+'</button></div>';
 const body=sheet.querySelector('.timeBody');
 const stop=sheet.querySelector('.stopTime');
 function finish(clear){
   if(form.isConnected&&sheet.open){
    form.manualTime=true;
    field.value=clear?'':values.map(num).join(':');
    field.dispatchEvent(new Event('change',{bubbles:true}))
   }
   sheet.close()
 }
 stop.onclick=()=>sheet.close();
 sheet.querySelector('.clearTime').onclick=()=>finish(true);
 sheet.querySelector('.setTime').onclick=()=>finish(false);
 sheet.onclose=()=>{sheet.remove();if(opener.isConnected&&!document.querySelector('#entryTime[open],#entryCalendar[open]'))opener.focus({preventScroll:true})};
 document.body.append(sheet);
 entryDial(body,values,labels,num);
 sheet.showModal();
 body.startPicker?.()
}

function entryDial(body,values,labels,num){
 const partButton=i=>'<button type="button" class="dialPart" data-part="'+i+'"></button>';
 const ticks=Array.from({length:60},(_,i)=>'<path transform="rotate('+(6*i)+' 140 140)" d="M140 4v'+(i%5?3:7)+'"/>').join('');
 body.innerHTML='<div class="dialReadout">'+partButton(0)+'<span>:</span>'+partButton(1)+'</div>'+
 '<div class="clockFace" role="group"><svg aria-hidden="true" viewBox="0 0 280 280">'+ticks+
 '<line class="timeHand" x1="140" y1="140" x2="140" y2="33"/><circle class="dialPin" cx="140" cy="140" r="5"/>'+
 '<circle class="dialTip" cx="140" cy="33" r="5"/></svg>'+
 Array.from({length:24},(_,i)=>'<button type="button" data-position="'+i+'"></button>').join('')+'</div>';
 const face=body.querySelector('.clockFace'),hand=face.querySelector('.timeHand'),tip=face.querySelector('.dialTip');
 const parts=[...body.querySelectorAll('[data-part]')],marks=[...face.querySelectorAll('[data-position]')];
 let active=0;
 const index=i=>active?5*i:i;
 function redraw(){
   const angle=values[active]*(active?6:30);
   const y=active?values[1]%5?60:33:values[0]===0||values[0]>12?74:29;
   hand.setAttribute('y2',y);tip.setAttribute('cy',y);
   for(const el of [hand,tip])el.setAttribute('transform','rotate('+angle+' 140 140)');
   face.setAttribute('aria-label',labels[active]);
   for(const [i,btn] of parts.entries()){
     btn.textContent=num(values[i]);btn.setAttribute('aria-pressed',String(active===i));
     btn.setAttribute('aria-label',labels[i]+' '+num(values[i]))
   }
   for(const [i,btn] of marks.entries()){
     btn.hidden=!!active&&i>=12;if(btn.hidden)continue;
     const inner=!active&&(i===0||i>12);
     const radius=active?38:inner?23.8:39.7,a=i*Math.PI/6;
     btn.classList.toggle('innerHour',inner);
     btn.style.left=(50+radius*Math.sin(a))+'%';
     btn.style.top=(50-radius*Math.cos(a))+'%';
     btn.textContent=num(index(i));btn.setAttribute('aria-pressed',String(index(i)===values[active]))
   }
 }
 for(const [i,btn] of parts.entries()){
   btn.onclick=()=>{active=i;redraw()};
   btn.onkeydown=e=>{
     if(!['ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(e.key))return;
     e.preventDefault();active=i;
     const count=i?60:24;
     values[i]=(values[i]+count+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1))%count;
     redraw()
   }
 }
 for(const [i,btn] of marks.entries())btn.onclick=()=>{values[active]=index(i);active=1;redraw()};
 // Tap a numeral for a 5-minute step, or drag the hand for single minutes.
 let drag=null;
 function adjust(e){
   const r=face.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
   if(Math.hypot(x,y)<r.width*.14)return false;
   const n=active?60:12,step=Math.round(Math.atan2(x,-y)*n/(2*Math.PI));
   const tick=(step+n)%n;
   values[active]=active?tick:Math.hypot(x,y)<r.width*.318?(tick?tick+12:0):(tick||12);
   redraw();return true
 }
 face.onpointerdown=e=>{
   if(drag||e.button!==0||!e.isPrimary)return;
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,was:values.slice(),moved:false};
   if(!e.target.closest('button'))face.setPointerCapture(e.pointerId)
 };
 face.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
   if(!drag.moved)face.setPointerCapture(e.pointerId);
   drag.moved=true;adjust(e)
 };
 face.onpointerup=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   if(drag.moved||!e.target.closest('button')){
     if(adjust(e)||drag.moved){active=1;redraw()}
   }
   drag=null
 };
 face.onpointercancel=face.onlostpointercapture=e=>{
   if(e.type==='lostpointercapture'&&e.target!==face)return;
   if(!drag||drag.id!==e.pointerId)return;
   [values[0],values[1]]=drag.was;drag=null;redraw()
 };
 redraw();
 body.startPicker=()=>parts[0].focus({preventScroll:true})
}

function entryClock24(value){
 return '<input type="hidden" name="time" value="'+esc(value.slice(0,5))+'">'+
  '<button type="button" class="stamp entryClock" dir="ltr" aria-haspopup="dialog">'+ic('Clock3',18)+'<span></span></button>'
}
function bindClock24(form){
 const time=form.elements.time,opener=form.querySelector('.entryClock');
 const labels=[calText('小時（24 小時制）','Hour (24-hour)','小时（24 小时制）','時（24時間制）','시 (24시간)'),calText('分鐘','Minute','分钟','分','분')];
 const title=teach('選擇時間|Choose time|选择时间|時刻を選択|시간 선택');
 function sync(){
  const text=time.value.slice(0,5)||'--:--';
  opener.querySelector('span').textContent=text;
  opener.setAttribute('aria-label',title+' '+text)
 }
 opener.onclick=()=>entryTimeDialog(form,labels,title,opener);
 time.addEventListener('change',()=>{sync();if(form.scannedFields)receiptTimeStatus(form,false)});
 form.elements.date.addEventListener('change',sync);sync()
}

function attachFx(form,val,copy){
 const f=form.elements,code=f.currency,day=f.date,rate=f.rate,panel=form.querySelector('#fxPanel');
 const info=panel.querySelector('small'),converted=panel.querySelector('strong'),badge=form.querySelector('.currencySelect span');
 const state={key:'',token:'',date:'',source:'',timer:0};
 const showRate=bindRateDialog(form,panel);
 const initialDay=day.value;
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
   if(!force&&copy&&val.fx?.code===cc&&validRate(val.fx.rate)&&d===initialDay)
     return setRate({rate:val.fx.rate,date:d,source:'manual'},'');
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
   const pane=form.querySelector('.entryScroll'),frame=pane.getBoundingClientRect();
   const field=active.closest('.field').getBoundingClientRect();
   const bottom=Math.min(frame.bottom,window.visualViewport?visualViewport.offsetTop+visualViewport.height:innerHeight);
   const top=Math.max(frame.top,window.visualViewport?visualViewport.offsetTop:0);
   const overflow=list.getBoundingClientRect().bottom-bottom+8;
   if(field.top<top+6)pane.scrollTop+=field.top-top-6;
   else if(overflow>0)pane.scrollTop+=Math.min(overflow,field.top-top-6);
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
const tabOrder=[2,0,1];
let pendingBudget=null;
function switchTab(next){
 if(!tabOrder.includes(next))return;
 // Resolve the local day on entry without changing Budget's selected period.
 if(next===0){
   date=homeEnd=today();
   month=date.slice(0,7)
 }
 if(next===2&&preset!=='custom')range=period(preset);
 tab=next;detail=null;render()
}

function attachTabSwipe(){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let gesture=null,animation=null,ignoreClick=false;
 const excluded='#spendViewport,#pricePlot,.legendList,dialog,nav,input,textarea,select:not([data-order]),label:not(.sortDir):not(.sortKey),[contenteditable],.rangePicker,.dayBudget,.search,.entryChoices,.photoStage,.rowPhotos,.stamp,.dateField';
 const blocked=()=>(!!practice&&!practice.step?.slide)||modal.open||photoViewer||!!document.querySelector('dialog[open]');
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
   if(!(e.target instanceof Element)||e.button!==0||!e.isPrimary||blocked())return;
   const rowPhoto=tab===0&&!detail&&e.target.closest('#periodRecords .rowPhotos');
   if(!practice?.step?.slide&&!rowPhoto&&e.target.closest(excluded))return;
   const days=tab===0&&!detail;
   if(days&&!practice&&!e.target.closest('#periodRecords')&&
      e.target.closest('button,a,input,select,label,[role=button],[data-act],.sortTools'))return;
   if(animation)animation.cancel();
   gesture={id:e.pointerId,x:e.clientX,y:e.clientY,from:tab,days,locked:false,shift:0,scroll:scrollY};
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
   if(blocked()||g.from!==tab||g.days&&detail||Math.abs(scrollY-g.scroll)>8||dest===undefined||Math.abs(dx)<limit||Math.abs(dx)<1.5*Math.abs(dy)){
     settle(g.shift);return
   }
   app.style.transform='';
   if(practice&&((dx>0)!==(practice.step.motion==='right'))){settle(g.shift);retryExercise();return}
   // Use the physical direction for both date changes and tab switches.
   const finishSwipe=(changed,offset)=>{
     if(changed&&e.isTrusted&&clickEnabled)playSwipeSound(dx<0?'left':'right');
     settle(Math.sign(-dx)*offset)
   };
   if(g.days){
     // Use local calendar days. Keep manually selected dates and ranges until a swipe.
     const last=today(),first=plus(last,-7),forward=dx<0;
     const edge=forward?homeEnd:date;
     if(forward?edge<last:edge>first){
       const next=edge<first?first:edge>last?last:plus(edge,forward?1:-1);
       applyHome(next);
       return finishSwipe(tab===0&&date===next&&homeEnd===next&&edge!==next,Math.min(innerWidth*.22,88))
     }
     // At an outward edge the same gesture continues through the normal tab path.
   }
   switchTab(dest);
   finishSwipe(tab===dest&&tab!==g.from,Math.min(innerWidth*.26,110))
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
function receiptRows(rows,dated=false,homeList=false){
 const seen=new Set();
 return rows.map(r=>{
   if(!r.receipt)return homeList?purchaseCard([r],dated,true):item(r,dated);
   if(seen.has(r.receipt))return '';
   seen.add(r.receipt);
   return purchaseCard(receiptOf(r),dated,homeList)
 }).join('')
}
function purchaseCard(rs,dated,homeList){
   const first=rs[0],single=homeList&&rs.length===1,expanded=single||rs.some(v=>v.rating!=null);
   const title=first.shop||first.name,loc=homeList?'':first.place;
   const time=dated?datestr(first):first.at.slice(11);
   const count=single?(english()?'1 item':receiptTitle(rs)):receiptTitle(rs)+ic('ChevronDown',16);
   const headButton=single?'<button type="button" class="purchaseSummary" data-act="edit" data-id="'+first.id+'">':
    '<button type="button" class="purchaseToggle" data-act="receiptOpen" aria-expanded="'+expanded+'">';
   const orig=single&&sourceCode(first)!==preferences.currency&&Number.isFinite(displayValue(first,first.qty))?
    '<small class="fxOriginal">'+originalCash(first,first.qty)+'</small>':'';
   const sub=rs.map(v=>button('edit','<span class="grow"><strong>'+scoreBadge(v)+esc(v.name)+'</strong><small>'+esc([v.spec,recordCash(v)+' × '+v.qty].filter(Boolean).join(' · '))+'</small></span><b>'+recordCash(v,v.qty)+'</b>','purchaseDetail',v.id)).join('');
   return '<div class="row purchase" data-row="'+first.id+'"><div class="purchaseTop">'+
    (rowPhotos(photoOwner(first))||thumbnail(first))+headButton+
    '<strong>'+esc(title)+'</strong><b>'+sumCash(rs)+orig+'<small class="'+(first.bought?'good':'warn')+'">'+(first.bought?ui('已購買','Bought'):ui('只記價格','Price only'))+'</small></b>'+
    (loc?'<span class="purchasePlace">'+ic('PinPS',16)+esc(loc).replace(/(\d+(?:-\d+)?\s*號)/g,'<span class="streetNo">$1</span>')+'</span>':'')+
    '<span class="purchaseMeta"><span class="lineCount">'+count+'</span>'+esc(time)+'</span></button>'+
    ib(single?'actions':'receiptActions','EllipsisVertical',ui('商品操作','Item actions'),first.id,'more')+'</div>'+
    '<div class="purchaseDetails"'+(expanded?'':' hidden')+'>'+sub+'</div></div>'
}
function wholeActions(id){
 const r=data.records.find(x=>x.id===id);if(!r)return;
 const rows=receiptOf(r);
 box(ui('商品操作','Item actions'),'<div class="book">'+(rowPhotos(r)||thumbnail(r))+'<div class="grow"><b>'+esc(r.shop||r.name)+'</b><small>'+receiptTitle(rows)+' · '+sumCash(rows)+'</small></div></div><div class="menu">'+
 button('edit',ic('Pencil')+merchantText('basketEdit'),'',id)+button('again',ic('Copy')+againLabel(),'',id)+button('askReceipt',ic('Trash2')+merchantText('deleteAll'),'bad',id)+'</div>')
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
 exchange.insertAdjacentHTML('afterbegin','<b>'+ui('幣別','Currency')+'</b>');wrap.append(exchange);
 head.innerHTML='<button type="button" class="lineAdd gold" aria-label="'+merchantText('lineAdd')+'">'+ic('Plus',20)+'</button><span>'+labels[0]+'</span><span>'+labels[1]+'</span>';
 const qtyLabel=document.createElement('span');qtyLabel.textContent=english()?'Qty':labels[3];
 if(english())hint.querySelector('span').textContent='Price';
 head.append(hint,qtyLabel);
 const addButton=head.querySelector('.lineAdd');
 exchange.prepend(addButton);
 exchange.append(form.querySelector('.boughtTick'));
 rate.setAttribute('role','button');
 rate.tabIndex=0;
 rate.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();hint.click()}};
 head.firstElementChild.classList.add('lineName');
 const scoreLabel=document.createElement('span');
 scoreLabel.className='scoreLabel';
 scoreLabel.setAttribute('role','img');
 scoreLabel.setAttribute('aria-label',scoreTitle());
 scoreLabel.innerHTML=scoreStar(true);
 head.firstElementChild.after(scoreLabel);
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
     line.el.querySelector('.scoreField select').setAttribute('aria-label',scoreTitle()+' '+(i+1));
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
   scoreField(line,r?.rating);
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
       const second=lines[1];line.id=second.id;line.setRating(second.rating);
       for(const key of ['product','spec','price','qty'])line[key].value=second[key].value;
       i=1
     }
     const removed=lines.splice(i,1)[0];removed.detach?.();removed.el.remove();sync()
   };
   return line
 }
 addButton.onclick=()=>{
   const created=add(lines.length);sync();
   created.product.focus({preventScroll:true});created.el.scrollIntoView({block:'nearest'})
 };
 form.replaceInvoiceLines=items=>{while(lines.length>1){const removed=lines.pop();removed.detach?.();removed.el.remove()}items.forEach((x,i)=>{const l=i?add(i):lines[0];l.product.value=x.name;l.qty.value=x.qty;l.price.value=String(x.price/100);l.spec.value=''});sync()};add(0,original[0]);
 for(const r of original.slice(1))add(lines.length,r);
 sync();
 const target=chosen&&lines.find(l=>l.id===chosen.id);
 if(target&&target!==lines[0])requestAnimationFrame(()=>target.el.scrollIntoView({block:'center'}));
 return lines
}
function receiptLegacyNumbers(note){
 const source=String(note||'').normalize('NFKC').toUpperCase()
 const pattern=/(?:^|[^A-Z0-9])([A-Z]{2})[\s\-–—]?(\d{8})(?![A-Z0-9])/g
 let m,ids=[]
 while((m=pattern.exec(source)))ids.push(m[1]+m[2])
 return ids
}
function assemblePurchase(form,original,amountForRecord){
 const f=form.elements,lines=form.lines;
 const receipt=lines.length>1?(original[0]?.receipt||uid()):null;
 const shared={at:f.date.value+(f.time.value?'T'+f.time.value.slice(0,5):''),shop:f.shop.value.trim(),place:f.place.value.trim()||(form.point?pointText(form.point):''),...(form.point?{point:form.point}:{}),...(form.mapLink?{mapLink:form.mapLink}:{}),note:f.note.value.trim(),bought:f.bought.checked,...(receipt?{receipt}:{})};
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
   list.push({...shared,...(line.rating==null?{}:{rating:line.rating}),id:line.id||uid(),name:line.product.value.trim(),spec:line.spec.value.trim(),qty,...amount,photo:list.length?'':editing.photos[0]||'',extraPhotos:list.length?[]:editing.photos.slice(1)})
 }
 const refs=receiptLegacyNumbers(shared.note);
 if(!form.invoiceKey&&refs.length&&refs.every(n=>form.memoNumbers?.includes(n)))for(const row of list)row.invoiceNoteOnly=true;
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
         ['month',ui('本月','Month')]]
}

function scoreTitle(){return teach('評分|Rating|评分|評価|평점')}
function scoreStar(rated){return '<svg width="13" height="13" viewBox="0 0 20 20" aria-hidden="true" fill="'+(rated?'currentColor':'none')+'" stroke="currentColor" stroke-linejoin="round" stroke-width="1.5"><path d="M10 1.8l2.5 5.3 5.8.7-4.3 4 .99 5.9L10 15l-5 2.7 1-5.9-4.3-4 5.8-.7Z"/></svg>'}
function scoreBadge(r){
 const rated=Number.isInteger(r.rating)
 const label=rated?scoreTitle()+' '+r.rating+' / 5':teach('未評分|Unrated|未评分|未評価|평점 없음')
 return '<span class="scoreBadge'+(rated?' rated':'')+'" role="img" aria-label="'+label+'" title="'+label+'">'+scoreStar(rated)+(rated?r.rating:'–')+'</span>'
}
function scoreField(line,value){
 const row=document.createElement('label')
 row.className='lineCell scoreField'
 const unrated=teach('未評分|Unrated|未评分|未評価|평점 없음')
 row.innerHTML='<span aria-hidden="true"><b></b>'+ic('ChevronDown',14)+'</span><select></select>'
 const select=row.querySelector('select'),display=row.querySelector('b')
 select.add(new Option(unrated,''))
 for(let i=0;i<=5;i++)select.add(new Option(String(i),String(i)))
 line.spec.closest('.lineCell').before(row)
 line.setRating=x=>{
   line.rating=x
   select.value=x==null?'':String(x)
   display.textContent=x==null?'–':String(x)
   row.classList.toggle('rated',x!=null)
 }
 select.onchange=()=>line.setRating(select.value===''?undefined:Number(select.value))
 line.setRating(value)
}
function ratingManual(q){
 const title=teach('商品評分與排序|Item ratings and sorting|商品评分与排序|商品の評価と並べ替え|상품 평점 및 정렬')
 const rows=[
 [scoreTitle(),teach('在商品名稱與規格之間點星星下方的選單，選 0 到 5 分。選「未評分」可清除，0 分會保留。|Open the menu under the star between the item name and size. Choose 0–5 or Unrated to clear it. Zero is a rating.|在商品名称与规格之间点星星下方的菜单，选 0 到 5 分。选「未评分」可清除，0 分会保留。|商品名と規格の間にある星の下で評価を選びます。0～5 を選択し、解除するには「未評価」を選びます。0 点も記録されます。|상품명과 규격 사이의 별 아래에서 0~5점을 선택하세요. 지우려면 ‘평점 없음’을 선택하세요. 0점도 저장됩니다.')],
 [minimumLabel(),teach('在比價搜尋欄旁選最低星數，會同時套用關鍵字及購買狀態。選 0 星以上會排除未評分，選不限可清除。|Choose a minimum rating beside Search. Keywords and purchase status still apply. Select 0 stars & up to omit unrated items, or Any to reset.|在比价搜索栏旁选择最低星数，同时套用关键词及购买状态。0 星以上排除未评分，选择不限可清除。|検索欄の横で最低評価を選びます。キーワードと購入状態も適用されます。0 以上では未評価を除き、すべてで解除します。|검색창 옆에서 최소 평점을 선택하세요. 검색어와 구매 상태도 적용됩니다. 0점 이상은 미평가를 제외하며 전체는 필터를 해제합니다.')],
 [teach('清單排序|Sort lists|列表排序|並べ替え|목록 정렬'),teach('在首頁、消費明細或比價清單右上選時間、金額或評分，點箭頭選遞增或遞減。按評分排序時逐項顯示，未評分一律排最後。|Select time, amount or rating above the list, then choose ascending or descending. Rating shows each item separately, with unrated items last.|在首页、消费明细和比价列表右上选择时间、金额或评分，点箭头选择递增或递减。评分排序逐项显示，未评分排最后。|日時・金額・評価と昇順・降順を選択。評価順では商品ごとに表示し、未評価は最後です。|시간, 금액, 평점과 정렬 방향을 고르세요. 평점순은 상품별로 정렬하며 미평가가 마지막이에요.')]
 ]
 return (title+rows.flat().join('')).toLocaleLowerCase().includes(q)?'<section><h3>'+title+'</h3><ol>'+rows.map(([head,body])=>'<li><strong>'+head+'</strong><div>'+body+'</div></li>').join('')+'</ol></section>':''
}
// Sorting is presentation-only. Rating order deliberately exposes individual
// lines of a receipt so a score is never attributed to a different product.
function sortState(scope){
 const cache=sortState.cache??=new Map()
 if(!cache.has(scope)){
   let flags=''
   try{flags=localStorage.getItem('price-slider.sort.'+scope)||''}catch{}
   cache.set(scope,{field:['p','r'].includes(flags[0])?flags[0]:'t',
    asc:flags?flags[1]==='a':scope==='compare'&&oldestFirst})
 }
 return cache.get(scope)
}
function sortTools(scope){
 const {field,asc}=sortState(scope)
 const names={t:calText('時間','Time','时间','日時','시간'),p:calText('金額','Amount','金额','金額','금액'),r:scoreTitle()}
 const directions={a:calText('遞增','Ascending','递增','昇順','오름차순'),d:calText('遞減','Descending','递减','降順','내림차순')}
 const dir=asc?'a':'d'
 const arrow='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+(asc?'M4 6h3M4 12h6M4 18h9M18 20V4m-4 4 4-4 4 4':'M4 6h9M4 12h6M4 18h3M18 4v16m-4-4 4 4 4-4')+'"/></svg>'
 function control(type,label,text,opts,value){
   return '<label class="'+type+'" title="'+opts[value]+'"><span aria-hidden="true">'+text+'</span><select data-order="'+scope+'" aria-label="'+label+'">'+Object.entries(opts).map(([k,v])=>'<option value="'+k+'" '+(k===value?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'
 }
 return '<span class="sortTools">'+control('sortKey',teach('排序依據|Sort by|排序依据|並べ替え|정렬 기준'),names[field]+ic('ChevronDown',14),names,field)+control('sortDir',teach('排序方向|Sort direction|排序方向|並び順|정렬 방향'),arrow,directions,dir)+'</span>'
}
document.addEventListener('change',event=>{
 const el=event.target
 if(!el.matches('select[data-order]'))return
 const scope=el.dataset.order,state=sortState(scope),dir=el.closest('.sortDir')!=null
 if(dir)state.asc=el.value==='a'
 else state.field=el.value
 try{localStorage.setItem('price-slider.sort.'+scope,state.field+(state.asc?'a':'d'))}catch{}
 const keyboard=el.matches(':focus-visible')
 if(scope==='home'){el.closest('.sortTools').outerHTML=sortTools(scope);updateHomeLists()}
 else if(scope==='days')daysBox()
 else if(scope==='group')showSpending(modal.dataset.group,modal.dataset.purchase)
 else update()
 if(keyboard)document.querySelector((dir?'.sortDir':'.sortKey')+' select[data-order="'+scope+'"]')?.focus({preventScroll:true})
})
function orderedItems(rows,scope){
 const {field,asc}=sortState(scope),sign=asc?1:-1
 const items=rows.slice()
 if(field==='r')return items.sort((a,b)=>{
   if(a.rating==null||b.rating==null)return Number(a.rating==null)-Number(b.rating==null)
   return sign*(a.rating-b.rating)
 })
 if(field==='p'){
   const code=items.every(r=>Number.isFinite(displayValue(r)))?preferences.currency:'TWD'
   return items.sort((a,b)=>sign*(displayValue(a,1,code)-displayValue(b,1,code)))
 }
 return items.sort(asc?(a,b)=>recent(b,a):recent)
}
function ratingRows(rows,scope,dated){
 return '<div class="rows ratedRows">'+orderedItems(rows,scope).map(r=>scope==='home'?purchaseCard([r],dated,true):item(r,dated)).join('')+'</div>'
}
function orderedGroups(groups,scope){
 const {field,asc}=sortState(scope),price=field==='p',sign=asc?1:-1;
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
 if(sortState('home').field==='r')return ratingRows(rows,'home',date!==homeEnd)
 if(sortState('home').field==='p')return '<div class="rows">'+receiptRows(sortedReceipts(rows,'home'),date!==homeEnd,true)+'</div>';
 return homeRows(rows.sort(sortState('home').asc?(a,b)=>recent(b,a):recent),date!==homeEnd,true)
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
// Monetary values stay in integer cents. Fit both sides of zero on the same grid.
function spendingScale(positive,negative){
 if(!positive&&!negative)positive=100;
 const span=positive+negative;
 const unit=10**Math.floor(Math.log10(Math.max(1,span/5)));
 for(const factor of [1,2,2.5,5,10,20]){
   const step=unit*factor;
   if(!Number.isInteger(step)||(span>=500&&step%100))continue;
   const above=Math.ceil(positive/step),below=Math.ceil(negative/step);
   if(above+below>5)continue;
   return {step,above,below,scale:176/((above+below||1)*step)}
 }
}
function spendingModel(report){
 const {days,positive,negative}=spendingDays(report);
 const {start,n,page,pages}=chartPaging(days);
 const title=calText('預算與支出','Budget & spending','预算与支出','予算と支出','예산 및 지출');
 const desc=periodText(...range)+' · '+title+' · '+report.spentText;
 const {step,above,below}=spendingScale(positive,negative);
 const fullX=[0,n],fullY=[-below*step,above*step];
 let budget=report.budget;
 if(budget!=null)for(const day of days.values()){
   if(day.date>=start)break;
   budget-=day.covered
 }
 return {days,start,n,page,pages,title,desc,budget,code:report.code,step,fullX,fullY,x:fullX,y:fullY}
}
function spendingChart(report){
 const {budget,spent}=report;
 if((budget==null&&!spent)||!Number.isFinite(spent)||(budget!=null&&!Number.isFinite(budget)))return '';
 const model=spendingModel(report),{title,start,n,page,pages}=model;
 const {graphic,tip}=spendingGraphic(model);
 const help=[calText('點色塊，只看該筆消費。','Tap a segment for one purchase.','点色块，只看该笔消费。','色の区画をタップして1件を表示。','색상 구간을 누르면 한 건만 보여요.'),calText('點橫軸日期，查看當天全部消費。','Tap a date below the bars for the whole day.','点横轴日期，查看当天全部消费。','横軸の日付をタップしてその日の全件を表示。','가로축의 날짜를 누르면 하루 전체를 보여요.'),...guideLines('zoomX'),calText('雙指縱向縮放金額','Pinch vertically for amounts','双指纵向缩放金额','縦にピンチで金額を拡大縮小','두 손가락으로 세로 조절 시 금액 확대·축소'),...guideLines('zoomXY','pan','reset')];
 return '<section class="panel spendPanel"><div class="bar chartHeading">'+comparison.tipButton('spendingHelp',title,help)+chartControls(page,pages,start,n)+'</div><div id="spendViewport">'+graphic+'</div><div class="smallAmounts">'+tip+'</div></section>'
}
const spendArea={left:54,right:358,top:18,bottom:194}
function spendingGraphic(model){
 const {budget,code,desc,start,n,pages,days,x:[left,right],y:[low,high]}=model;
 const stride=304/(right-left),scale=176/(high-low),zero=194+low*scale;
 const step=model.y===model.fullY?model.step:Math.min(model.step,spendingScale(high-low,0).step);
 let svg='<svg class="plot spendingPlot" viewBox="0 0 364 230" role="group" aria-label="'+esc(desc)+'"><defs><clipPath id="spendBounds"><rect x="53" y="17" width="306" height="178"/></clipPath></defs>';
 const amounts=new Intl.NumberFormat(preferences.language,{maximumFractionDigits:2});
 const compact=new Intl.NumberFormat(preferences.language,{notation:'compact',maximumFractionDigits:2});
 const useCompact=compact.format(low/100)!==compact.format((low+step)/100)&&compact.format(high/100)!==compact.format((high-step)/100);
 for(let i=Math.ceil(low/step);i<=Math.floor(high/step);i++){
   const value=i*step||0,y=zero-value*scale,full=amounts.format(value/100);
   const text=full.length>7&&useCompact?compact.format(value/100):full;
   svg+='<path d="M54 '+y+'H358" class="'+(value?'grid':'zero')+'"/><text class="tickValue" x="48" y="'+(y+4)+'" text-anchor="end"'+(text.length>7?' textLength="47" lengthAdjust="spacingAndGlyphs"':'')+'>'+esc(text)+'</text>'
 }
 const w=Math.min(282,Math.min(176,244/(pages>1?7:n))*n/(right-left)),edge='#3a675b';
 const small=new Map();
 let lastLabel=-Infinity;
 let remaining=budget;
 for(let i=0;i<n;i++){
   const date=plus(start,i),day=days.get(date)||{items:[],covered:0,over:0};
   const total=day.covered+day.over,center=54+stride*(i+.5-left),x=center-w/2;
   const startX=Math.max(54,center-stride/2),endX=Math.min(358,center+stride/2);
   if(startX>=endX){if(remaining!=null)remaining-=day.covered;continue}
   const labelLeft=Math.max(spendArea.left,x),labelRight=Math.min(spendArea.right,x+w),labelWidth=labelRight-labelLeft;
   const y0=zero-day.covered*scale;
   svg+='<g class="balanceColumn" data-end="'+date+'"><g clip-path="url(#spendBounds)">';
   if(remaining>0)svg+='<rect class="budgetLimit" data-cents="'+remaining+'" x="'+x+'" y="'+(zero-remaining*scale)+'" width="'+w+'" height="'+remaining*scale+'" fill="none" stroke="'+edge+'" stroke-width="1.6" stroke-dasharray="6 4"/>';
   function segment(pos,amount,fill,cl,g){
     if(!(amount>0))return '';
     const full=amount*scale,text=amounts.format(amount/100);
     const top=Math.max(pos,spendArea.top),h=Math.min(spendArea.bottom,pos+full)-top;
     if(h<=0||labelWidth<=0)return '';
     const ink=cl==='excess'?'var(--over-ink)':'var(--paid-ink)';
     const name=g.rows[0].shop||g.rows[0].name;
     const label=md(date)+' · '+g.at.slice(11,16)+' · '+name+' · '+formatCash(g.value,code);
     const action=' data-act="spendGroup" data-part="'+cl+'" data-id="'+date+'" data-purchase="'+esc(g.id)+'" aria-label="'+esc(label)+'"';
     let block='<rect class="'+cl+' purchaseHit"'+action+' tabindex="0" role="button" data-cents="'+amount+'" x="'+x+'" width="'+w+'" y="'+pos+'" height="'+full+'" fill="'+fill+'"/>';
     // Allow room for the receipt dividers and the outline. Never distort a bar to fit the text.
     const em=text.replace(/[.,\s]/g,'').length*.65+(text.match(/[.,\s]/g)||[]).length*.35;
     const horizontal=Math.min(15,(labelWidth-5)/em,(h-3)/1.1);
     const vertical=Math.min(15,(h-5)/em,(labelWidth-3)/1.1);
     const rotate=horizontal<12&&vertical>horizontal;
     const size=Math.floor(rotate?vertical:horizontal);
     if(size<11){
       if(!small.has(date))small.set(date,[]);
       small.get(date).push({text,fill,ink,action});
       return block
     }
     const transform='translate('+((labelLeft+labelRight)/2)+' '+(top+h/2)+')'+(rotate?' rotate(-90)':'');
     return block+'<text class="spendAmount" aria-hidden="true" text-anchor="middle" dy=".35em" transform="'+transform+'" style="fill:'+ink+';font-size:'+size+'px;font-weight:700;font-variant-numeric:tabular-nums;pointer-events:none">'+esc(text)+'</text>'
   }
   let dividers='',used=0,over=0,previous=0;
   for(const g of day.items){
     const y=y0+(used+over)*scale;
     svg+=segment(y0+used*scale,g.covered,'var(--mint)','inBudget',g)+segment(zero+over*scale,g.over,'var(--over-tint)','excess',g);
     const divider=Math.min(1.6,Math.min(previous,g.value)*scale*.45);
     if(divider>0)dividers+='<line class="receiptDivider" x1="'+x+'" x2="'+(x+w)+'" y1="'+y+'" y2="'+y+'" stroke="white" stroke-width="'+divider+'"/>';
     used+=g.covered;over+=g.over;previous=g.value
   }
   svg+=dividers;
   if(total>0)svg+='<rect class="spentEdge'+(day.covered?'':' debtEdge')+'" x="'+x+'" y="'+y0+'" width="'+w+'" height="'+(total*scale)+'" fill="none" stroke="'+edge+'" stroke-width="1.4"/>';
   if(day.covered&&day.over)svg+='<line x1="'+x+'" x2="'+(x+w)+'" y1="'+zero+'" y2="'+zero+'" stroke="#526e64" stroke-width="1.4"/>';
   svg+='</g>';
   const dateX=Math.min(338,Math.max(74,center));
   if((center>=54&&center<=358||labelWidth>36)&&dateX-lastLabel>=38){
     lastLabel=dateX;
     const label=periodText(date,date)+' · '+formatCash(total,code);
     // Only the horizontal axis opens the whole day. Keep chart whitespace for gestures.
     const axisLeft=Math.max(54,dateX-Math.min(28,stride/2)),axisRight=Math.min(358,dateX+Math.min(28,stride/2));
     svg+='<text class="tickDate" aria-hidden="true" x="'+dateX+'" y="219" text-anchor="middle">'+md(date)+'</text>'+
       '<rect class="bandHit dateHit" data-act="spendGroup" data-id="'+date+'" tabindex="0" role="button" aria-label="'+esc(label)+'" x="'+axisLeft+'" y="195" width="'+(axisRight-axisLeft)+'" height="35" fill="transparent"><title>'+esc(label)+'</title></rect>'
   }
   svg+='</g>';
   if(remaining!=null)remaining-=day.covered
 }
 let tip='';
 if(small.size){
   const lines=[];
   for(const [date,values] of small){
     const chips=values.map(({fill,text,ink,action})=>'<button type="button" class="link purchaseChip"'+action+'><span style="background:'+fill+';color:'+ink+'">'+esc(text)+'</span></button>').join('');
     lines.push('<div class="spendChipRow"><button type="button" class="link" data-act="spendGroup" data-id="'+date+'">'+md(date)+'</button>'+chips+'</div>')
   }
   const caption=calText('較小色塊的金額','Amounts for small segments','较小色块的金额','小さい区分の金額','작은 구간 금액');
   const many=[...small.values()].reduce((n,v)=>n+v.length,0)>4;
   tip=many?'<details><summary>'+caption+'</summary>'+lines.join('')+'</details>':'<div style="display:flex;gap:0 14px;flex-wrap:wrap;justify-content:center" aria-label="'+caption+'">'+lines.join('')+'</div>';
 }
 return {graphic:svg+'</svg>',tip}
}

function daysBox(){purchaseDetails('days',...range,'')}
function showSpending(date,purchase){
 if(!validDay(date)||date<range[0]||date>range[1])return;
 if(purchase===undefined)delete modal.dataset.purchase;
 else modal.dataset.purchase=purchase;
 modal.dataset.group=date;
 purchaseDetails('group',date,date,'',purchase)
}
function purchaseDetails(scope,first,end,query,purchase){
 const report=accountingReport(query);
 const selected=new Set(report.rows.filter(r=>r.at.slice(0,10)>=first&&r.at.slice(0,10)<=end).map(r=>r.id));
 // Keep the complete budget allocation, then filter by the original purchase ID.
 const groups=spendingGroups(report).filter(g=>(purchase===undefined||g.id===purchase)&&g.rows.some(r=>selected.has(r.id)));
 const field=sortState(scope).field;
 const byScore=field==='r'&&purchase===undefined;
 const records=byScore?report.rows.filter(r=>selected.has(r.id)):orderedGroups(groups,scope).flatMap(g=>g.rows);
 const many=first!==end;
 const markup=byScore?ratingRows(records,scope,many):field==='p'?'<div class="rows">'+receiptRows(records,many)+'</div>':homeRows(records,many);
 const summary=scope==='group'?'<div class="bar spendPeriod"><b>'+periodText(first,end)+'</b><b>'+sumCash(records)+'</b></div>':'';
 box(ui('消費明細','Purchases'),records.length?summary+markup:blank(ui('這段期間沒有消費','No purchases during this period')),'dailyDetails');
 if(!records.length)return;
 if(purchase===undefined)modal.querySelector('.dlgtitle h2').insertAdjacentHTML('afterend',sortTools(scope));
 // Never repeat one receipt's excess on each individual item.
 const index=new Map()
 for(const g of groups){
   if(!byScore||g.rows.length===1){index.set(g.id,g);continue}
   let available=g.covered
   for(const row of g.rows){
     const value=sum([row],report.code),covered=Math.min(available,value)
     index.set(row.id,{value,covered,over:value-covered});available-=covered
   }
 }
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
 if(e.target.matches?.('.spendingPlot [data-act=spendGroup]')&&['Enter',' '].includes(e.key)){e.preventDefault();if(!e.repeat)showSpending(e.target.dataset.id,e.target.dataset.purchase)}
})

// Separate coordinates let the user edit the label without losing a pin.
function parsePoint(s){
 if(!/^\s*[+-]?\d{1,2}(?:\.\d+)?\s*[,，]\s*[+-]?\d{1,3}(?:\.\d+)?\s*$/.test(s))return null;
 const p=s.split(/[,，]/).map(Number);return isPoint(p)?p:null
}
const pointText=p=>p.map(n=>n.toFixed(6)).join(', ');
function locationField(val){
 return '<div class="field placeField"><label class="entryCaption" for="placeName">'+ui('地點','Location')+'</label><div><input id="placeName" name="place" maxlength="160" placeholder="'+ui('例：中壢區','e.g. Taipei')+'" value="'+esc(val.place)+'">'+
 '<button type="button" id="mapButton" class="pale" aria-label="'+teach('開啟地圖|Open Maps|打开地图|地図を開く|지도 열기')+'">'+ic('MapPS',21)+'</button></div></div>'+
 '<div class="pinInfo" hidden><div class="savedPoint">'+ic('PinPS',17)+'<span></span></div><button class="pinClear" type="button" aria-label="'+ui('移除座標','Remove pin')+'">'+ic('X',17)+'</button></div>'
}
// A saved pin always wins. A camera, search bias or route is not a store pin.
function shortMapLink(url){
 return url.length<=2000&&/^https:\/\/(?:maps\.app\.goo\.gl\/|goo\.gl\/maps\/|maps\.apple\/p\/)[a-zA-Z0-9_-]{3,160}(?:\?[^\s]*)?$/.test(url)
}
function trustedPlaceLink(value){
 if(typeof value!=='string'||value.length>5000)return '';
 const link=mapUrl(value)?.[0]||'';
 if(!link||/https?:\/\//i.test(value.slice(value.indexOf(link)+link.length)))return '';
 if(shortMapLink(link))return link;
 try{
  const u=new URL(link);
  if(u.username||u.password||u.port||u.protocol!=='https:')return '';
  if(u.hostname==='maps.apple.com')return link;
  if(!/^(?:(?:www|maps)\.)?google\.(?:com|com\.tw|co\.jp|com\.hk)$/.test(u.hostname))return '';
  if(/^\/maps(?:\/|$)/.test(u.pathname)||u.hostname.startsWith('maps.')&&u.pathname==='/')return link
 }catch{}
 return ''
}
function mapTarget(u,path){
 const apple=u.hostname==='maps.apple.com',params=u.searchParams,get=k=>params.get(k)||'';
 if(/\/(?:dir|directions|preview\/directions)(?:\/|$)/i.test(path)||get('origin')||get('saddr')||get('map_action')||get('layer')==='c')return null;
 const points=[],add=p=>{if(p)points.push(p)};
 const q=get('q');
 if(apple){
  add(parsePoint(get('coordinate')));
  add(parsePoint(get('daddr')));
  if(q&&!get('address')&&!get('daddr')&&!get('coordinate'))add(parsePoint(get('ll')))
 }else{
  // Read explicit place payloads only, never arbitrary URL parameters or /@lat,lng.
  const blocks=[path.split('/data=').slice(1).join('/data='),...params.getAll('data')];
  for(const block of blocks){
   const pairs=[...block.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)(?=!|\/|$)/g)];
   if(pairs.length!==(block.match(/!3d/g)||[]).length)return null;
   for(const pair of pairs){
    const p=parsePoint(pair[1]+','+pair[2]);if(!p)return null;add(p)
   }
  }
  if(!get('query_place_id')&&!get('place_id')&&!get('cid')&&!get('ftid')){
   add(parsePoint(path.match(/\/(?:place|search)\/([^/]+)/)?.[1]||''))
  }
 }
 if(!get('query_place_id')&&!get('place_id')&&!get('cid')&&!get('ftid')){
  for(const key of ['q','query']){
   if(params.getAll(key).length>1)return null;
   const v=get(key).trim(),loc=v.match(/^loc:\s*(.+?)(?:\s*\([^()]*\))?$/i);
   add(parsePoint(loc?loc[1]:v))
  }
 }
 const first=points[0];
 return first&&points.every(p=>p[0]===first[0]&&p[1]===first[1])?first:null
}
function savedPlacePoint(text){
 return parsePoint(text)||parseMapPlace(text)?.point||null
}
// Rebuild an official Maps destination. Never navigate the app WebView to a stored string.
function officialGoogle(raw){
 if(!raw||raw.length>2600||/[\\\u0000-\u0020]/.test(raw))return '';
 try{
  const u=new URL(raw);
  if(u.protocol!=='https:'||u.username||u.password||u.port)return '';
  if(shortMapLink(raw)&&/^(maps\.app\.goo\.gl|goo\.gl)$/.test(u.hostname))return u.origin+u.pathname;
  if(!/^(?:(?:www|maps)\.)?google\.(?:com|com\.tw|co\.jp|com\.hk)$/.test(u.hostname))return '';
  const path=u.pathname==='/'?'/maps':u.pathname;
  if(!/^\/maps(?:\/(?:place|search)(?:\/[^?#]*)?|\/?)$/.test(path)||/%(?:0a|0d|5c)|https?(?::|%3a)/i.test(path))return '';
  const safe=new URL('https://www.google.com'+path);
  for(const key of ['api','query','query_place_id','q','place_id','cid','ftid','data','hl']){
   if(u.searchParams.getAll(key).length>1)return '';
   const v=u.searchParams.get(key);
   if(v&&!/https?:|[\u0000-\u001f\\]/i.test(v))safe.searchParams.set(key,v)
  }
  const payload=/^\/maps\/place\/[^/@]/.test(path)||['cid','place_id','ftid','query_place_id'].some(k=>safe.searchParams.has(k));
  return payload&&safe.href.length<3000?safe.href:''
 }catch{return ''}
}
function recordMapUrl({shop,place,link,point}){
 const apple=!window.PriceMaps&&(/iP(ad|od|hone)/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const original=officialGoogle(link);
 const parsed=link&&parseMapPlace(link);
 const clean=v=>v&&!mapUrl(v)&&!parsePoint(v)?v.trim():'';
 const name=clean(shop)||clean(parsed?.shop),address=clean(place)||clean(parsed?.place);
 const key=[name,address!==name?address:''].filter(Boolean).join(' ');
 const coords=point?.join(',');
 const query=encodeURIComponent;
 if(apple){
  if(coords)return 'https://maps.apple.com/?ll='+coords+'&q='+query(name||address||coords);
  if(original&&!address&&!name)return original;
  if(key)return 'https://maps.apple.com/?q='+query(key);
  if(link&&shortMapLink(link)&&link.startsWith('https://maps.apple/p/'))return link.split('?')[0];
  return 'https://maps.apple.com/'
 }
 if(original&&(!point||parsed?.point&&parsed.point.every((x,i)=>x===point[i])))return original;
 if(!coords&&!key)return 'https://www.google.com/maps/';
 return 'https://www.google.com/maps/search/?api=1&query='+query(coords||key)
}
function bindLocation(form,val){
 const input=form.elements.place,summary=form.querySelector('.pinInfo'),open=form.querySelector('#mapButton');
 const shopField=form.elements.shop.closest('.field');
 shopField.classList.add('shopField');
 const container=shopField.parentElement;
 const lines=container.querySelector('.lineItems');
 for(const el of [shopField,input.closest('.placeField'),summary])container.insertBefore(el,lines);
 const context=()=>{
  const shop=form.elements.shop.value,place=input.value;
  const link=trustedPlaceLink(place)||form.mapLink||trustedPlaceLink(shop);
  const point=form.point||parsePoint(place)||savedPlacePoint(link);
  return {shop,place,link,point}
 };
 input.addEventListener('blur',()=>{input.scrollLeft=0});
 form.point=isPoint(val.point)?val.point:null;
 form.mapLink=trustedPlaceLink(val.mapLink);
 const hint=input.placeholder;
 if(form.point&&pointText(form.point)===input.value)input.value='';
 function sync(){
  summary.hidden=!form.point;
  input.placeholder=form.point?ui('補充地名','Place name'):hint;
  summary.querySelector('span').textContent=form.point?pointText(form.point):'';
 }
 function setPoint(p,store){
  const shop=form.elements.shop;
  if(store){
   const same=!store.shop||shop.value.trim()===store.shop;
   if(store.shop)shop.value=store.shop;
   if(store.place)input.value=store.place;
   else if(!same&&form.point&&p)input.value='';
   form.mapLink=store.mapLink||'';
   if(!p&&same&&!store.place)p=form.point
  }
  if(p&&parsePoint(input.value))input.value='';
  form.point=p;sync()
 }
 input.addEventListener('input',()=>{
  const typed=savedPlacePoint(input.value);
  if(!form.point||typed)form.mapLink='';
  if(form.point&&typed)form.point=typed;
  sync()
 });
 form.elements.shop.addEventListener('input',()=>{if(!form.point)form.mapLink=''});
 summary.querySelector('.pinClear').onclick=()=>{
  form.mapLink='';
  if(savedPlacePoint(input.value))input.value='';
  setPoint(null)
 };
 // Android share is independent of the editor's external map shortcut.
 form.importSharedPlace=()=>{const info=context();pickPoint(info.point,setPoint,info)};
 // Handle complete pasted Maps links before the address field's 160-character limit.
 input.addEventListener('paste',event=>{
  const text=event.clipboardData?.getData('text/plain')?.trim();
  const url=trustedPlaceLink(text);
  if(!url||text.length>5000)return;
  const item=parseMapPlace(text);
  if(!item&&url.length>160)return;
  event.preventDefault();
  const shop=form.elements.shop;
  if(!shop.value.trim()&&item?.shop)shop.value=item.shop;
  form.mapLink=url;
  form.point=item?.point||null;
  input.value=item?.place||(url.length<=160?url:item?.shop||pointText(form.point));
  input.scrollLeft=0;
  sync()
 });
 open.onclick=()=>{
  const url=recordMapUrl(context());
  if(window.PriceMaps)window.PriceMaps.open(url);else window.open(url,'_blank','noopener,noreferrer')
 };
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
 placeWidgets()+'<div class="mapOrigin" hidden><b></b><span></span><div class="mapLookup"></div></div>'+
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
 let zoom=initial?17:7,center=initial||[23.75,120.95],ticket=0,frame=0,resize;
 const tiles=new Map(),pointers=new Map();
 const source=dlg.querySelector('.mapOrigin'),pin=dlg.querySelector('.crosshair')
 const place=context.place.trim(),named=place&&!mapUrl(place)&&!parsePoint(place)?place:''
 const unresolved=!initial
 let waiting=unresolved
 const setOrigin=()=>{
   const linked=dlg.classList.contains('linkOnly')
   source.querySelector('.mapLookup').hidden=!waiting
   source.hidden=linked||!(waiting&&(place||context.shop.trim()||context.link)||initial&&center===initial)
   pin.hidden=waiting
   dlg.querySelector('.pinValue').hidden=waiting
   if(source.hidden)return
   source.querySelector('b').textContent=waiting?
     teach('尚未標記位置|No saved pin|尚未标记位置|未設定の場所|저장된 핀 없음'):
     teach('已選地點|Selected location|已选地点|選択した場所|선택한 위치')
   source.querySelector('span').textContent=[mapUrl(context.shop)?'':context.shop,named].filter(Boolean).join(' · ')
 }
 dlg.waitingForPin=()=>waiting
 setOrigin()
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
  if(p!==center)waiting=false
  center=p;zoom=mapClamp(z,2,19);shops.refresh(center,zoom,keep);setOrigin();draw()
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
  if(waiting&&!store)return
  dlg.committed=true;
  const chosen=store?store.point:center===initial?initial:center.map(x=>Number(x.toFixed(6)))
  accept(chosen,store);dlg.close()
 };
 dlg.onclose=()=>{resize?.disconnect();cancelAnimationFrame(frame);tiles.clear();dlg.remove()};
 // Keep all previews in the dialog until the user actually applies the selection.
 dlg.invalidateLocation=()=>{ticket++;status.textContent=""};
 const shops=merchantControls(dlg,center,move,context,p=>{
  dlg.classList.toggle('linkOnly',!!p&&!p.point);
  setOrigin()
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
 const postal=postalPlace(value);if(postal)return postal;
 const full=value.trim().replace(/^台灣(?=\d{3})/,'');
 const match=full.match(/^((?:[0-9]{3,6}\s*)?(?:台灣|臺灣)?[\u3400-\u9fff]{2,4}[縣市].{0,75}?(?:路|街|道|巷|弄|段|里|村|區|鄉|鎮|市)[^號]{0,25}?[0-9０-９]+(?:[-之][0-9０-９]+)?號(?:之\d+)?(?:\s*\d+樓)?)\s*[,，·]?\s*(.*)$/);
 if(match)return [match[2].trim(),match[1].trim()];
 const parts=full.split(/\s*·\s*|\s*(?: - Google Maps| - Google 地圖)\s*/);
 if(parts.length>1)return [parts[0].trim(),parts.slice(1).join(' ').trim()];
 const rev=full.match(/^(.+?)[,，\s]+((?:\d{3,6}\s*)?[\u3400-\u9fff]{2,4}[縣市].+號.*)$/);
 return rev?[rev[1],rev[2]]:[full,'']
}
function parseMapPlace(raw,label=''){
 const text=String(raw).slice(0,5000),link=trustedPlaceLink(text);
 if(!link)return null;
 const u=new URL(link),short=shortMapLink(link),hit=mapUrl(text);
 const get=k=>short?'':u.searchParams.get(k)||'';
 let path;
 try{path=decodeURIComponent(u.pathname.replace(/\+/g,' '))}catch{return null}
 const point=short?null:mapTarget(u,path);
 const q=get('q')||get('query');
 let name=get('name'),address=get('address');
 if(q&&!parsePoint(q)&&!name&&q!==address)name=q;
 if(u.hostname==='maps.apple.com'&&!name&&get('daddr')&&!get('saddr')&&!parsePoint(get('daddr')))address=get('daddr');
 const slug=path.match(/\/place\/([^/]+)/)?.[1];
 if(!name&&slug&&!parsePoint(slug))name=slug;
 if(/^(?:place_id:|0x[0-9a-f]+:0x|loc:|cid:)/i.test(name))name='';
 const lines=text.slice(0,hit.index).trim().split(/\r?\n/).filter(Boolean);
 const good=v=>v&&!/https?:|google maps|google 地圖|apple maps|^maps$|^https?$/i.test(v);
 const [shop,where]=splitMapName(name);
 name=shop;address=address||where;
 if(!name){
   const [title,detail]=splitMapName([label,lines[0]].find(good)||'');
   name=title;address=address||detail
 }
 if(!address){
   for(const v of [label,...lines,slug,q]){
     if(!v)continue;
     const us=postalPlace(v);
     if(us&&us[1]){address=us[1];if(!name&&us[0])name=us[0];break}
   }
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
   const address=mapUrl(context.place)||parsePoint(context.place)?'':context.place.trim();
   const q=search.value.trim()||(dlg.waitingForPin()?queryLabel:'')||(!mapUrl(context.shop)&&context.shop.trim())||address;
   const loc=level>=14?center.map(x=>x.toFixed(5)).join(','):'';
   const url=apple?'https://maps.apple.com/'+(q?'?q='+encodeURIComponent(q):'?q='+encodeURIComponent(loc||merchantText('nearby')))+(loc?'&ll='+loc:''):
    q?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q):
    loc?'https://www.google.com/maps/@?api=1&map_action=map&center='+loc+'&zoom=18':'https://www.google.com/maps/';
   if(android)window.PriceMaps.open(url);else window.open(url,'_blank','noopener,noreferrer');
   feedback.textContent=merchantText(android?'shareBack':'pasteBack')
 };
 // Text-only records never trigger a remote lookup on open. Use the existing
 // provider, or let the user explicitly resolve a previously saved short link.
 const lookup=find('.mapLookup');
 function lookupButton(label,click){
   const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=click;lookup.appendChild(b)
 }
 const linked=context.link&&parseMapPlace(context.link);
 const queryLabel=(!mapUrl(context.place)&&context.place.trim())||(!mapUrl(context.shop)&&context.shop.trim())||linked?.place||linked?.shop;
 if(queryLabel)lookupButton(teach('搜尋商家|Search maps|搜索商家|地図で検索|지도에서 검색'),()=>provider.click());
 if(context.link){
  if(android&&shortMapLink(context.link)&&typeof window.PriceMaps.expand==='function'){
   lookupButton(teach('讀取原連結|Resolve saved link|读取原链接|保存リンクを確認|저장된 링크 확인'),()=>importMap(context.link))
  }else if(!android){
   lookupButton(teach('開啟原連結|Open saved link|打开原链接|元のリンクを開く|원래 링크 열기'),()=>window.open(context.link,'_blank','noopener,noreferrer'))
  }else if(!queryLabel){
   lookupButton(teach('查看原連結|Show saved link|查看原链接|リンクを表示|링크 보기'),()=>{pasteBox.value=context.link;pasteBox.focus();pasteBox.select()})
  }
 }
 const message=find('.linkStatus');
 let deadline,importing=false;
 function resetLink(){
   ++currentMapRequest;linkCallback=null;clearTimeout(deadline);
   apply.disabled=dlg.waitingForPin();message.replaceChildren();message.hidden=true;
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
   const short=shortMapLink(url);
   function complete(dest){
     if(!dlg.open)return;
     clearTimeout(deadline);linkCallback=null;
     const p=parseMapPlace(dest?text.replace(url,()=>dest):text,title);
     if(!p){
       showLink(merchantText(!short?'missingPlace':android?'linkFail':'longURL'));return
     }
     p.mapLink=trustedPlaceLink(text);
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
     if(x<18||y<18||x>w-64||y>h-28||Math.hypot(x-w/2,y-h/2+16)<32||used.some(a=>Math.hypot(x-a.x,y-a.y)<34))continue;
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
   search.hidden=z<15;dlg.classList.toggle('mapDetail',z>=15);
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
function readSharedShop(){if(practice)return;
 if(!window.PriceMaps||!data)return;
 const raw=window.PriceMaps.take();
 if(!raw)return;
 const [text,title]=JSON.parse(raw);
 if(!document.querySelector('#entry'))editor();
 if(document.querySelector('#fxPanel[open]'))document.querySelector('#fxPanel').close();
 const opened=document.querySelector('#pinMap[open]');
 if(!opened)document.querySelector('#entry')?.importSharedPlace?.();
 document.querySelector('#pinMap[open]')?.receiveShop(text,title)
}

;// Interactive practice and searchable help use the same steps.
let practice=null
const teach=s=>s.split('|')[languageIndex(preferences.language)]
const tutorialName=()=>teach('使用教學|Tutorials|使用教学|使い方|사용 방법')
const referenceName=()=>teach('搜尋教學步驟|Search instructions|搜索教学步骤|手順を検索|사용법 검색')
const lessonMenuButton=()=>button('learn',ic('BookOpen')+tutorialName())
const manualButton=()=>button('manual',ic('Search')+referenceName(),'full guideSearch')
const drillBack=()=>button('learn',ic('ArrowLeft')+tutorialName(),'guideBack')
const noWrite=()=>teach('練習不會改動你的帳本|Practice leaves your ledger unchanged|练习不会改动你的账本|練習は帳簿に保存されません|연습은 장부에 저장되지 않아요')
const stepCount=(i,n)=>teach('第 '+i+' 步，共 '+n+' 步|Step '+i+' of '+n+'|第 '+i+' 步，共 '+n+' 步|手順 '+i+' / '+n+'|'+i+' / '+n+' 단계')
function lessons(){
 const step=(selector,title,text,done,opt={})=>({selector,title:teach(title),text:teach(text),done,...opt})
 const see={observe:true},close='#modal .dlgtitle [data-act=close]'
 const topic=(icon,title,steps)=>({icon,title:teach(title),steps})
 const first=new Date(today().slice(0,7)+'-01T12:00').getDay()
 const a=9+(7-first)%7,b=a+2
 const day=n=>today().slice(0,8)+String(n).padStart(2,'0')
 const cell=n=>'#modal .grid7 [data-id="'+day(n)+'"]'
 const hit='.legendRow[data-series="0"] .legendHit'
 const price='#pricePlot'
 return [
 topic('MoveHorizontal','觸控練習|Touch basics|触控练习|タッチ操作|터치 연습',[
 step('#app','滑到昨天|Swipe to yesterday|滑到昨天|昨日に移動|어제로 이동','在首頁**往右滑**，查看昨天。|Swipe **right** on Home to see yesterday.|在首页**向右滑**，查看昨天。|ホームで**右にスワイプ**して昨日を表示します。|홈에서 **오른쪽으로 밀어** 어제를 확인하세요.',()=>tab===0&&date===plus(today(),-1),{slide:true,motion:'right'}),
 step('#app','滑回今天|Swipe to today|滑回今天|今日に戻る|오늘로 돌아가기','**往左滑**一天，回到今天。|Swipe **left** one day to return to today.|**向左滑**一天，回到今天。|**左にスワイプ**して今日に戻ります。|**왼쪽으로 밀어** 오늘로 돌아오세요.',()=>tab===0&&date===today(),{slide:true,motion:'left'}),
 step('#app','滑到比價|Swipe to Compare|滑到比价|比較に移動|가격 비교로 이동','在今天再**往左滑**，開啟比價。|On today, swipe **left** again to open Compare.|在今天再**向左滑**，打开比价。|今日からさらに**左にスワイプ**して比較を開きます。|오늘에서 한 번 더 **왼쪽으로 밀어** 가격 비교를 여세요.',()=>tab===1,{slide:true,motion:'left'}),
 step('#app','滑回首頁|Swipe home|滑回首页|ホームに戻る|홈으로 이동','從比價**往右滑**，回首頁看今天。|Swipe **right** from Compare to see today on Home.|从比价**向右滑**，回首页看今天。|比較で**右にスワイプ**してホームで今日を表示します。|가격 비교에서 **오른쪽으로 밀어** 홈에서 오늘을 확인하세요.',()=>tab===0,{slide:true,motion:'right'}),
 step('.calendarButton','選擇日期|Choose dates|选择日期|日付を選択|날짜 선택','點一下**日曆圖示**，打開日曆。|Tap the **calendar icon** to open the calendar.|点一下**日期**，打开日历。|**日付**をタップしてカレンダーを開きます。|**날짜**를 눌러 달력을 엽니다.',()=>!!$('#modal .rangePicker')),
 step(cell(a),'拖選多天|Drag across dates|拖选多天|期間を選択|여러 날짜 선택','按住 **A 日**，滑到 **B 日**再放開，選取三天。|Press **A**, slide to **B**, then lift to select three days.|按住 **A 日**，滑到 **B 日**再放开，选取三天。|**A 日**から **B 日**まで指を滑らせて離します。|**A일**부터 **B일**까지 끌고 손을 떼어 3일을 선택합니다.'.replaceAll('A',a).replaceAll('B',b),()=>date===day(a)&&homeEnd===day(b)&&!$('#modal .dragging'),{to:cell(b),motion:'dates'}),
 step('#modal .savedBag','區間預算|Range budget|区间预算|期間の予算|기간 예산 설정','點日期左邊的**灰色錢袋**，設定這三天的預算。|Tap the **gray bag** left of the dates to budget for three days.|点日期左边的**灰色钱袋**，设置三天预算。|日付の左の**灰色の袋**で3日間の予算を設定します。|날짜 왼쪽 **회색 돈주머니**를 눌러 3일 예산을 정해요.',()=>!!$('#modal .rangeBudget')),
 step('#modal .rangeBudget','儲存區間預算|Save the budget|保存区间预算|予算を保存|예산 저장','輸入 **180**，再按亮起的 **✓**。|Enter **180**, then tap **✓**.|输入 **180**，再点 **✓**。|**180** と入力し **✓** をタップ。|**180**을 입력하고 **✓**를 누르세요.',()=>data.budgets[day(a)+'/'+day(b)]===18000&&!!$('#modal .currentRange'),{form:'.rangeBudget',amount:180}),
 step('#modal .savedBudgets .currentRange','長按預算|Hold a budget|长按预算|予算を長押し|예산 길게 누르기','按住**預算**不動，看到刪除詢問再放開。|Hold the **budget** still until the delete question appears.|按住**预算**不动，看到删除询问再放开。|**予算**を長押しし、削除の確認が出たら離します。|삭제 확인이 뜰 때까지 **예산**을 길게 누릅니다.',()=>!!$('#removeBudget[open]'),{motion:'hold'}),
 step('#removeBudget .muted','保留預算|Keep the budget|保留预算|予算を残す|예산 유지','點**取消**，保留這筆預算。|Tap **Cancel** to keep the budget.|点**取消**，保留这笔预算。|**キャンセル**をタップして予算を残します。|**취소**를 눌러 예산을 유지합니다.',()=>!$('#removeBudget[open]')&&data.budgets[day(a)+'/'+day(b)]===18000),
 step(close,'關閉日曆|Close the calendar|关闭日历|カレンダーを閉じる|달력 닫기','點日曆的 **×**，查看選好的三天。|Tap **×** on the calendar to see the three days.|点日历的 **×**，查看选好的三天。|カレンダーの **×** を押して3日間を表示します。|달력의 **×**를 눌러 선택한 3일을 봅니다.',()=>!modal.open),
 step('.calendarButton','日期區間|Date range|日期区间|選択期間|날짜 범위','日期已改為 **A 日到 B 日**。|The dates now run from **A to B**.|日期已改为 **A 日到 B 日**。|期間は **A 日から B 日**です。|**A일부터 B일까지** 선택됐습니다.'.replaceAll('A',a).replaceAll('B',b),null,see)
 ]),
 topic('ReceiptText','新增商品紀錄|Add a purchase|新增商品记录|購入を記録|구매 기록',[
 step('[data-act=new].addRecord','新增紀錄|New entry|新增记录|新規記録|새 기록','點**＋**，打開新增紀錄。|Tap **＋** to open a new entry.|点**＋**，打开新增记录。|**＋** で新規記録を開きます。|**＋**로 새 기록을 엽니다.',()=>!!$('#entry')),
 step('#entry [name=product]','商品名稱|Item name|商品名称|商品名|상품명','輸入商品名稱，例如**茶**，再按確認。|Enter a name like **Tea** and confirm.|输入商品名称，例如**茶**，再按确认。|**お茶**などの商品名を入力して確認します。|**차** 등 상품명을 입력하고 확인하세요.',null,{input:v=>!!v.trim()}),
 step('#entry [name=price]','單價|Unit price|单价|単価|단가','輸入 **35**，再按確認，設定單價。|Enter **35** and confirm the price.|输入 **35**，再按确认，设置单价。|単価に **35** と入力して確認します。|단가에 **35**를 입력하고 확인하세요.',null,{input:v=>cents(v.trim())===3500}),
 step('#entry .boughtTick','已購買|Bought|已购买|購入済み|구매 완료','新紀錄已勾選**已購買**，儲存後會計入支出。只記價格時可取消勾選。|New entries start with **Bought** checked. Uncheck it to save a price without spending.|新记录已勾选**已购买**，保存后计入支出。只记价格时可取消勾选。|新規記録は**購入済み**です。価格だけを記録するときはチェックを外します。|새 기록은 **구매 완료**가 선택됩니다. 가격만 저장하려면 선택을 해제하세요.',null,see),
 step('#entry .save','儲存紀錄|Save entry|保存记录|記録を保存|기록 저장','點**儲存紀錄**，把商品放到練習首頁。|Tap **Save entry** to see it on the practice home screen.|点**保存记录**，把商品放到练习首页。|**保存**をタップして練習用のホームに追加します。|**저장**을 눌러 연습 홈에 추가하세요.',()=>!modal.open&&data.records.length===1&&data.records[0].bought&&data.records[0].price===3500&&!!$('#periodRecords .purchaseTop b'),{form:'#entry'}),
 step('#periodRecords .purchaseTop b','核對支出|Check the amount|核对支出|支出を確認|지출 확인','這筆商品顯示 **NT$35**，已列入支出。|The **NT$35** purchase now counts as spending.|这笔商品显示 **NT$35**，已列入支出。|**NT$35** が支出に加わりました。|**NT$35**가 지출에 포함됐습니다.',null,see)
 ]),
 topic('Wallet','記帳與預算|Budget & spending|记账与预算|家計簿と予算|가계부와 예산',[
 step('nav [data-id="2"]','記帳|Budget|记账|家計簿|가계부','點**記帳**，查看練習帳本的支出。|Tap **Budget** to view practice expenses.|点**记账**，查看练习账本的支出。|**家計簿**を押して練習用の支出を見ます。|**가계부**를 눌러 연습 지출을 봅니다.',()=>tab===2),
 step('[data-act=range][data-id=today]','本日|Today|本日|今日|오늘','點**本日**，只看今天的消費。|Tap **Today** to see only today’s purchases.|点**本日**，只看今天的消费。|**今日**を押して今日の支出だけを見ます。|**오늘**을 눌러 오늘 지출만 봅니다.',()=>preset==='today'&&range[0]===range[1]),
 step('.periodBudget','期間預算|Period budget|期间预算|期間予算|기간 예산','點金額輸入 **60**，再點亮起的 **✓**。|Enter **60** in Period budget and tap **✓** to save.|在期间预算输入 **60**，点 **✓** 保存。|期間予算に **60** と入力し **✓** で保存します。|기간 예산에 **60**을 입력하고 **✓**로 저장하세요.',()=>data.budgets[date+'/'+date]===6000&&!!$('.spendingPlot .excess'),{form:'.periodBudget',amount:60}),
 step('.spendingPlot .inBudget','預算內支出|Within budget|预算内支出|予算内の支出|예산 내 지출','兩段**綠色**各代表一筆消費，合計用完 NT$60。|Two **green** segments use all NT$60 of the budget.|两段**绿色**各代表一笔消费，合计用完 NT$60。|**緑の2区分**で予算 NT$60 を使い切りました。|**초록색 두 칸**이 예산 NT$60을 다 썼습니다.',null,{...see,to:'.spendingPlot .inBudget ~ .inBudget'}),
 step('.spendingPlot .excess','單筆消費|Single purchase|单笔消费|1件の支出|개별 지출','點 **紅色色塊**，只查看該筆消費。|Tap the **red segment** to see just that purchase.|点**红色色块**，只查看该笔消费。|**赤い区画**を押してその1件だけを確認します。|**빨간 구간**을 눌러 해당 지출 한 건만 확인하세요.',()=>!!$('#modal.dailyDetails[data-purchase] .row .bad')&&modal.querySelectorAll('.row[data-row]').length===1),
 step('#modal .row .bad','超支金額|Over budget|超支金额|予算超過|초과 금액','這筆 NT$45 的消費中，有 **NT$20** 超出預算。|This NT$45 purchase exceeded the budget by **NT$20**.|这笔 NT$45 的消费中，有 **NT$20** 超出预算。|NT$45 の支出のうち **NT$20** が予算超過です。|NT$45 중 **NT$20**가 예산을 넘었어요.',null,see),
 step(close,'關閉單筆明細|Close purchase|关闭单笔明细|1件の明細を閉じる|개별 내역 닫기','點 **×**，回到長條圖。|Tap **×** to return to the chart.|点 **×**，回到柱状图。|**×** でグラフに戻ります。|**×**를 눌러 차트로 돌아가세요.',()=>!modal.open),
 step('.spendingPlot .dateHit','橫軸日期|Date on the axis|横轴日期|横軸の日付|가로축 날짜','點長條下方的**日期**，查看整天的消費。|Tap the **date** below the bar to see all purchases that day.|点柱形下方的**日期**，查看整天的消费。|棒の下の**日付**を押してその日の全件を確認します。|막대 아래 **날짜**를 눌러 하루 전체 지출을 확인하세요.',()=>!!$('#modal.dailyDetails[open]:not([data-purchase])')&&modal.querySelectorAll('.row[data-row]').length===2),
 step('#modal .spendPeriod','當日消費|Daily purchases|当日消费|その日の支出|하루 지출','確認兩筆消費合計 **NT$80**。|Check that the two purchases total **NT$80**.|确认两笔消费合计 **NT$80**。|2件の合計が **NT$80** か確認します。|두 건의 합계가 **NT$80**인지 확인하세요.',null,see),
 step(close,'關閉當日明細|Close daily purchases|关闭当日明细|当日の明細を閉じる|하루 내역 닫기','點 **×** 回到記帳。|Tap **×** to return to Budget.|点 **×** 回到记账。|**×** で家計簿に戻ります。|**×**를 눌러 가계부로 돌아가세요.',()=>!modal.open)
 ]),
 topic('ChartNoAxesCombined','商品比價與圖例|Compare & organize|商品比价与图例|価格比較と凡例|가격 비교와 범례',[
 step('nav [data-id="1"]','比價|Compare|比价|比較|비교','點**比價**，查看商品。|Tap **Compare** to see products.|点**比价**，查看商品。|**比較**で商品を表示します。|**비교**를 눌러 상품을 봅니다.',()=>tab===1),
 step('label.pickAll','全選|Select all|全选|すべて選択|전체 선택','點**全選**，勾選兩樣商品。|Tap **Select all** to check both items.|点**全选**，勾选两样商品。|**すべて選択**で2品を選びます。|**전체 선택**으로 두 상품을 고릅니다.',()=>selected.size===2),
 step('[data-act=compare]','一起比價|Compare prices|一起比价|まとめて比較|함께 비교','點**一起比價**，打開比價圖。|Tap **Compare (2)** to open the chart.|点**一起比价**，打开比价图。|**比較**でグラフを開きます。|**함께 비교**로 차트를 엽니다.',()=>detail?.length===2&&!!$(hit)),
 step(hit,'商品圖例|Product legend|商品图例|商品の凡例|상품 범례','點一下**第一個商品**，在圖上標出價格。|Tap the **first item** to label its price.|点一下**第一个商品**，在图上标出价格。|**最初の商品**を押して価格を表示します。|**첫 상품**을 눌러 가격을 표시합니다.',()=>!!$('.legendRow.bright')&&!!$('#pricePlot [data-note]')),
 step('#pricePlot [data-note] rect, #pricePlot [data-note] circle','價格標籤|Price label|价格标签|価格ラベル|가격 표시','標籤顯示**商品名稱和價格**，也可以再點其他商品。|The label shows **name and price**. Other items can also be highlighted.|标签显示**商品名称和价格**，也可以再点其他商品。|**商品名と価格**が表示されます。複数選べます。|**상품명과 가격**이 표시됩니다. 여러 개를 고를 수 있어요.',null,see),
 step(hit,'右滑隱藏|Swipe to hide|右滑隐藏|右にスワイプして隠す|오른쪽으로 밀어 숨기기','把商品**往右滑**到變灰，隱藏價格。|Swipe the item **right** to hide it. It turns gray.|把商品**往右滑**到变灰，隐藏价格。|商品を**右にスワイプ**して非表示にします。|상품을 **오른쪽**으로 밀어 숨깁니다.',()=>!!$('.legendRow.hiddenLine'),{motion:'right'}),
 step(hit,'左滑恢復|Swipe to restore|左滑恢复|左にスワイプして戻す|왼쪽으로 밀어 복원','在灰色商品**往左滑**，恢復顯示。|Swipe the gray item **left** to show it again.|在灰色商品**往左滑**，恢复显示。|灰色の商品を**左にスワイプ**して戻します。|회색 상품을 **왼쪽**으로 밀어 다시 표시합니다.',()=>!$('.legendRow.hiddenLine')&&!!$('#pricePlot [data-note]'),{motion:'left'}),
 step(hit,'長按排序|Hold to reorder|长按排序|長押しで並べ替え|길게 눌러 순서 변경','**按住第一項**，浮起後拖到第二項再放開。|**Hold the first item** until it lifts, drag to the second, then release.|**按住第一项**，浮起后拖到第二项再放开。|**先頭を長押し**し、浮いたら2番目まで動かして離します。|**첫 항목을 길게 누르고** 떠오르면 둘째로 끌어 놓습니다.',()=>$('.legendRow')?.dataset.series==='1',{motion:'sort',to:'.legendRow[data-series="1"] .legendHit'}),
 step('.legendRow[data-series="0"] .legendHit','圖例順序|Legend order|图例顺序|凡例の順番|범례 순서','商品已移到**第二項**。|The first item is now **second**.|原本第一项已移到**第二项**。|先頭の商品が**2番目**になりました。|첫 항목이 **둘째**로 이동했습니다.',null,see)
 ]),
 topic('ChartSpline','圖表縮放與平移|Zoom & pan|图表缩放与平移|グラフの拡大と移動|차트 확대와 이동',[
 step(price,'雙指放大|Pinch out|双指放大|ピンチアウト|두 손가락 확대','兩指放在圖中，**往左右分開**再放開，拉大時間間隔。|Place two fingers on the chart and **spread sideways** to zoom in.|两指放在图中，**往左右分开**再放开，拉大时间间隔。|グラフ上で**2本の指を左右に開き**時間軸を拡大します。|차트에서 **두 손가락을 좌우로 벌려** 시간축을 확대합니다.',p=>!p.now.busy&&p.now.width<p.full.width*.93,{motion:'spread'}),
 step(price,'單指平移|Pan with one finger|单指平移|1本指で移動|한 손가락 이동','一指**左右拖動**，移到另一段時間。|**Drag sideways** with one finger to shift the dates.|一指**左右拖动**，移到另一段时间。|**1本指で左右にドラッグ**して期間を移動します。|**한 손가락으로 좌우로 끌어** 기간을 이동합니다.',p=>!p.now.busy&&p.now.width===p.base.width&&Math.abs(p.now.start-p.base.start)>p.base.width*.02,{motion:'right'}),
 step(price,'雙指縮小|Pinch in|双指缩小|ピンチイン|두 손가락 축소','兩指分開放在圖上，**向中間靠攏**，看到更多日期。|Place two fingers apart and **pinch inward** to see more dates.|两指分开放在图上，**向中间靠拢**，看到更多日期。|グラフ上で**2本の指を閉じ**期間を広げます。|**두 손가락을 모아** 더 넓은 기간을 봅니다.',p=>!p.now.busy&&p.now.width>p.base.width*1.02,{motion:'pinch'}),
 step(price,'點兩下重設|Double tap to reset|点两下重置|ダブルタップで戻す|두 번 눌러 초기화','在同一處**快速點兩下**，恢復原本的大小。|**Double tap** one spot to reset the chart.|在同一处**快点两下**，回到原来的比例。|同じ場所を**素早く2回タップ**して戻します。|같은 곳을 **빠르게 두 번 눌러** 초기화합니다.',p=>p.reset&&p.now.width===p.full.width&&p.now.start===p.full.start,{motion:'twice'}),
 step(price,'完整期間|Full range|完整期间|全期間|전체 기간','圖表已恢復顯示**全部日期**。|The chart shows **all dates** again.|图表已恢复显示**全部日期**。|**全期間**が再び表示されました。|**모든 날짜**가 다시 보입니다.',null,see)
 ]),
 topic('Camera','發票掃描|Scan receipts|发票扫描|レシート読取|영수증 스캔',[
 step('.addRecord','新增一筆|Start an entry|新增一笔|記録を追加|기록 추가','點首頁的 **＋**。練習使用範例發票。|Tap **+** on Home. We’ll use a sample receipt.|点首页的 **＋**，使用示例发票。|ホームの **＋** で見本を使います。|홈의 **＋**를 눌러 예시로 연습하세요.',()=>!!$('#entry .scanBtn')),
 step('#entry .scanBtn','開啟相機|Open camera|打开相机|カメラを開く|카메라 열기','點左邊有掃描框的**相機**。|Tap the **camera** with framing corners on the left.|点左侧带扫描框的**相机**。|左の枠付き**カメラ**を押します。|왼쪽의 스캔 프레임이 있는 **카메라**를 누르세요.',()=>!!$('#invoiceDialog[open]')),
 step('#invoiceDialog .livePreview','發票要拍哪裡|Frame the receipt|拍摄范围|撮影範囲|촬영 범위','拍清楚票頭、時間和**兩個 QR Code**。拍商品可直接按快門。|Frame the heading, time and **both QR codes**. Use the shutter for products.|拍清票头、时间和**两个二维码**。拍商品直接按快门。|店名と時刻、**QRコード2個**を写します。商品はシャッターで撮影。|상호, 시각과 **QR 두 개**를 비추세요. 상품은 셔터로 촬영하세요.',null,see),
 step('#invoiceDialog .scanAlbum','從相簿選取|Choose a photo|从相册选择|アルバムから選択|앨범에서 선택','點框下的**相簿圖示**，練習自動帶入範例。|Tap the **album icon** under the frame to fill the sample.|点框下的**相册图标**，自动填入示例。|枠下の**アルバムアイコン**を押し、見本を入力します。|프레임 아래 **앨범 아이콘**을 눌러 예시를 자동 입력하세요.',()=>!$('#invoiceDialog[open]')&&$('#entry')?.lines.length===2),
 step('#entry .lineRows','核對品項|Review items|核对商品|品目を確認|항목 확인','核對**品名、單價和數量**。只讀到總額時，可自行補品項。|Check **items, prices and quantities**. Add missing items if only a total appears.|核对**品名、单价和数量**，可手动补全。|**品名・単価・数量**を確認し、不足分は手入力できます。|**품명, 단가, 수량**을 확인하고 누락된 항목은 입력하세요.',null,see),
 step('#entry #cost','確認總額|Check the total|确认总额|合計を確認|합계 확인','兩項合計應為 **NT$80**。|The two items should total **NT$80**.|两项合计应为 **NT$80**。|合計は **NT$80** です。|두 항목의 합계는 **NT$80**입니다.',null,see),
 step('#entry .save','發票入帳|Save receipt|发票入账|レシートを保存|영수증 저장','點**儲存紀錄**，把這兩項存成一筆消費。|Tap **Save** to record one purchase.|点**保存记录**，记为一笔消费。|**保存**で1件の支出にします。|**저장**을 눌러 한 건으로 기록하세요.',()=>!modal.open&&data.records.length===2,{form:'#entry'}),
 step('#periodRecords .row','查看發票紀錄|Review purchase|查看发票记录|購入記録を見る|구매 기록 확인','首頁顯示**一筆消費**。單品直接顯示明細，多項可點項目數展開。|Home shows **one purchase**. A single item stays open. For multiple items, tap the count to expand.|首页显示**一笔消费**。单品直接显示明细，多项可点项数展开。|ホームに**1件の支出**が表示されます。1品なら常に明細が開き、複数のときは点数をタップして開きます。|홈에 **한 건**으로 표시돼요. 상품이 하나면 항상 펼쳐지고 여러 개면 개수를 눌러 펼칠 수 있어요.',null,see)
 ])]
}
const richStep=text=>esc(text).replace(/\*\*(.*?)\*\*/g,'<b>$1</b>')
function lessonMenu(){
 const all=lessons(),cards=[0,1,5,2,3,4].map(i=>{const l=all[i];return button('exercise',ic(l.icon,24)+'<strong>'+l.title+'</strong>'+ic('ChevronRight'),'guideChoice',String(i))}).join('')
 box(tutorialName(),'<div class="practiceSafe">'+ic('Check')+noWrite()+'</div><div class="menu">'+cards+installEntry()+'</div>'+manualButton(), 'usageDialog practiceMenu')
}
function homeEntryManual(q){
 const items=[
  [ui('選擇日期','Choose dates'),teach('點日期，切換月份並選一天，再按「完成」。取消會保留原日期。|Tap the date, choose a month and day, then tap Done. Cancel keeps the original date.|点日期，切换月份并选择一天，再按「完成」。取消会保留原日期。|日付をタップし、月と日を選んで「完了」を押します。キャンセルすると元の日付を保持します。|날짜를 누르고 월과 일을 선택한 다음 완료를 누르세요. 취소하면 원래 날짜가 유지됩니다.')],
  [teach('選擇時間|Choose time|选择时间|時刻を選択|시간 선택'),teach('點時間，在鐘面選小時和分鐘。拖曳指針可選到每一分鐘，按「完成」套用。|Tap the time and choose hours and minutes on the dial. Drag the hand for individual minutes, then tap Done.|点时间，在钟面选择小时和分钟。拖动指针可选择每一分钟，按「完成」应用。|時刻をタップして文字盤で時と分を選びます。針をドラッグして1分単位で合わせ、「完了」を押します。|시간을 누르고 시계에서 시와 분을 고르세요. 바늘을 끌어 분 단위로 맞춘 후 완료를 누르세요.')],
  [ui('選擇地點','Choose location'),teach('可輸入地址或貼上地圖連結。點地圖圖示直接開啟 Google 或 Apple 地圖。只有店名或地址時，請核對搜尋結果。|Enter an address or paste a map link. Tap the map icon to open Google or Apple Maps directly. Check results when searching by name or address.|可输入地址或粘贴地图链接。点地图图标直接打开 Google 或 Apple 地图。只有店名或地址时，请核对搜索结果。|住所を入力するか地図のリンクを貼り付けます。地図アイコンで Google マップまたは Apple マップを直接開きます。店名や住所の検索結果を確認してください。|주소를 입력하거나 지도 링크를 붙여넣으세요. 지도 아이콘을 누르면 Google 또는 Apple 지도가 바로 열립니다. 상호나 주소로 검색할 때는 결과를 확인하세요.')],
  [teach('照片排序|Reorder photos|照片排序|写真の並べ替え|사진 순서'),teach('編輯時長按照片後左右拖曳，點照片可預覽，點右上角 × 移除。儲存後才生效。|Hold a photo and drag it sideways to reorder. Tap to preview or use × to remove. Save to apply.|编辑时长按照片后左右拖动，点照片可预览，点右上角 × 移除。保存后才生效。|写真を長押しして左右にドラッグ。タップでプレビュー、右上の × で削除し、保存して反映します。|사진을 길게 눌러 옆으로 끌어 순서를 바꾸세요. 눌러서 미리 보거나 ×로 삭제하고 저장하세요.')],
  [feedbackLabel(),teach('點右上角「⋯」左邊的對話框圖示查看進度。點表格上方「＋ 新增意見反饋」即可填寫。|Tap the speech bubble beside ⋯ to view progress. Tap “＋ 新增意見反饋” at the top of the sheet to send feedback.|点右上角「⋯」左边的对话框图标查看进度。点表格上方「＋ 新增意見反饋」即可填写。|右上の「⋯」の左にある吹き出しで進捗を確認できます。表の上部の「＋ 新增意見反饋」から送信できます。|오른쪽 위 ⋯ 왼쪽의 말풍선을 눌러 진행 상황을 확인하세요. 표 위의 ‘＋ 新增意見反饋’를 누르면 의견을 보낼 수 있습니다.')],
  [teach('音效|Sound|音效|効果音|효과음'),teach('左上角喇叭可開關輕點、滑動換日或切換模式，以及更新金幣的音效。|Use the top-left speaker to turn sounds on or off for taps, swipes between days or modes, and the update coin.|左上角喇叭可开关轻点、滑动切换日期或模式，以及更新金币的音效。|左上のスピーカーで、タップ、スワイプでの日付やモードの切り替え、更新コインの効果音をオン・オフできます。|왼쪽 위 스피커로 탭, 날짜나 모드를 바꾸는 스와이프, 업데이트 동전의 효과음을 켜거나 끄세요.')],
  [teach('切換日期|Change day|切换日期|日付の切り替え|날짜 전환'),teach('首頁右滑看前一天，左滑看下一天。到七天前再右滑進入記帳，到今天再左滑進入比價。點「首頁」或從記帳、比價滑回首頁，都會顯示今天。其他日期可用日曆選擇。|On Home, swipe right for the previous day or left for the next. Swipe right again at seven days ago for Budget, or left again at today for Compare. Tap Home or swipe back from Budget or Compare to see today. Use the calendar for other dates.|首页右滑看前一天，左滑看下一天。到七天前再右滑进入记账，到今天再左滑进入比价。点「首页」或从记账、比价滑回首页，都会显示今天。其他日期可用日历选择。|ホームで右にスワイプすると前日、左で翌日です。7日前からさらに右で家計簿、今日からさらに左で比較に移動します。ホームをタップするか、家計簿や比較からスワイプで戻ると今日が表示されます。他の日付はカレンダーで選べます。|홈에서 오른쪽으로 밀면 전날, 왼쪽으로 밀면 다음 날입니다. 7일 전에서 한 번 더 오른쪽으로 밀면 가계부, 오늘에서 한 번 더 왼쪽으로 밀면 가격 비교가 열립니다. 홈을 누르거나 가계부 또는 가격 비교에서 밀어 홈으로 돌아오면 오늘이 표시됩니다. 다른 날짜는 달력에서 선택하세요.')],
  [ui('再買一次','Buy again'),teach('在首頁長按商品或點「⋮」，選「再買一次」。系統會用現在的日期與時間複製整筆內容，儲存後才會新增一筆獨立紀錄。|On Home, hold an item or tap ⋮ and choose Buy again. The entire entry is copied with the current date and time. Save to create a separate entry.|在首页长按商品或点「⋮」，选「再买一次」。系统会用当前日期和时间复制整笔内容，保存后才会新增一笔独立记录。|ホームで商品を長押しするか「⋮」をタップし、「もう一度買う」を選びます。購入内容を現在の日時で複製し、保存すると別の記録になります。|홈에서 상품을 길게 누르거나 ⋮를 누른 후 ‘다시 구매’를 선택하세요. 전체 내역이 현재 날짜와 시간으로 복사되며 저장하면 별도 기록이 생깁니다.')]
 ];
 return items.filter(pair=>pair.join(' ').toLocaleLowerCase().includes(q)).map(([title,text])=>'<section><strong>'+esc(title)+'</strong><p>'+esc(text)+'</p></section>').join('')
}

function lessonManual(){
 const all=lessons()
 box(referenceName(),drillBack()+'<input type="search" id="guideFind" aria-label="'+referenceName()+'" placeholder="'+referenceName()+'"><div id="guideList"></div>','usageDialog')
 const field=$('#guideFind')
 field.oninput=()=>{
   const q=field.value.trim().toLocaleLowerCase()
   $('#guideList').innerHTML=all.map((l,j)=>{
     const rows=l.steps.map((s,i)=>(l.title+' '+s.title+' '+s.text).toLocaleLowerCase().includes(q)?'<li value="'+(i+1)+'"><strong>'+s.title+'</strong><div>'+richStep(s.text)+'</div></li>':'').join('')
     return rows?'<section>'+button('exercise',ic(l.icon)+l.title+ic('ChevronRight'),'guideChoice',String(j))+'<ol>'+rows+'</ol></section>':''
   }).join('')+homeEntryManual(q)+updateManual(q)+scanManual(q)+ratingManual(q)||'<p>'+teach('找不到步驟|No steps found|找不到步骤|見つかりません|검색 결과 없음')+'</p>'
 }
 field.oninput()
}
function startPractice(id){
 if(practice||!data)return
 const lesson=lessons()[id]
 if(!lesson)return
 const saved={data,tab,date,homeEnd,month,filter,minimumStars,term,range,preset,selected,detail,unit,pendingBudget,preferences,scrollY,chart:comparison.saveChart()}
 closeBox()
 const layer=document.createElement('div')
 layer.className='coachLayer'
 document.body.classList.add('learning')
 practice={id,saved,lesson,layer,index:-1}
 data=empty();pendingBudget=null;date=homeEnd=today();month=date.slice(0,7);term=['','',''];filter=0;minimumStars='';selected=new Set();detail=null;unit=true;tab=0;range=period('week');preset='week'
 preferences={...preferences,currency:'TWD'}
 if(id===0)data=changeBudget(data,date,date,6000,'TWD')
 if(id>=2&&id<=4){
   const tea=teach('綠茶|Green tea|绿茶|緑茶|녹차'),black=teach('紅茶|Black tea|红茶|紅茶|홍차')
   const sample=(id,name,price,at)=>({id:'practice-'+id,name,price,at,shop:'',spec:'',place:'',note:'',qty:1,bought:true,photo:''})
   data.records=[sample('a',tea,3500,date+'T09:00'),sample('b',black,4500,date+'T10:00')]
   if(id===4){
     const earlier=new Date(date+'T12:00');earlier.setDate(earlier.getDate()-6)
     const past=earlier.getFullYear()+'-'+String(earlier.getMonth()+1).padStart(2,'0')+'-'+String(earlier.getDate()).padStart(2,'0')
     data.records.push(sample('c',tea,4200,past+'T09:00'),sample('d',black,3700,past+'T10:00'))
     tab=1;detail=groups(data.records);practice.chart=true
   }
 }
 render()
 if(practice.chart)practice.full=comparison.viewport()
 nextExercise()
}
function endPractice(completed=false){
 const p=practice;if(!p)return
 clearTimeout(p.retry);cancelAnimationFrame(p.tick)
 p.layer.remove()
 $('#invoiceDialog[open]')?.close()
 $('#removeBudget[open]')?.close()
 closeBox()
 document.body.classList.remove('learning','trainingSwipe')
 document.body.style.removeProperty('--coach-room')
 document.body.style.removeProperty('--coach-y')
 p.saved.chart()
 ;({data,tab,date,homeEnd,month,filter,minimumStars,term,range,preset,selected,detail,unit,pendingBudget,preferences}=p.saved)
 practice=null
 render(false);scrollTo(0,p.saved.scrollY)
 lessonMenu()
 if(completed){
   const btn=$('[data-act=exercise][data-id="'+p.id+'"]')
   btn.classList.add('practiced')
   btn.lastElementChild.outerHTML=ic('Check')
   btn.querySelector('strong').insertAdjacentHTML('beforeend','<small>'+teach('練習完成|Completed|练习完成|練習完了|연습 완료')+'</small>')
   btn.scrollIntoView({block:'nearest'})
 }
 readSharedShop()
}
const coachFinger='<i class="finger" aria-hidden="true"><svg width="44" height="54" viewBox="0 0 44 54"><path fill="#fff5d6" stroke="#08483d" stroke-width="2.5" stroke-linejoin="round" d="M14 47C11 40 1 34 2 28Q4 23 12 29L15 32V6a4 4 0 0 1 8 0V21a3.6 3.6 0 0 1 7 0V24a3.5 3.5 0 0 1 7 0V27c2-3 6-2 6 3 0 8-3 12-5 17Z"/><path d="M16 47H37V52H16Z" fill="#ffcc58" stroke="#08483d" stroke-width="2"/></svg></i>'
function nextExercise(){
 const p=practice;if(!p)return
 const n=p.lesson.steps.length
 clearTimeout(p.retry)
 if(++p.index===n){endPractice(true);return}
 const s=p.step=p.lesson.steps[p.index]
 if(p.chart)p.base=comparison.viewport()
 p.reset=false;p.layer.classList.remove('holding','canAdvance')
 const action=s.input?ui('確認','Confirm'):s.observe?(p.index===n-1?teach('完成|Finish|完成|完了|완료'):teach('下一步|Next|下一步|次へ|다음')):''
 document.body.classList.toggle('trainingSwipe',!!s.slide)
 const mode=s.motion||(s.observe?'look':'tap')
 const pair=['pinch','spread'].includes(mode)
 const path=['right','left','sort','dates'].includes(mode)
 const gesture=s.observe?'':(pair?'<i class="rail start"></i><i class="rail end"></i>':path?'<i class="rail"></i>':'')+coachFinger+(pair?coachFinger:'')
 p.layer.innerHTML='<div class="coachFocus '+mode+(s.slide?' fullSwipe':'')+(pair?' pair':'')+(path?' path':'')+'">'+gesture+'</div><section class="coach" role="region" aria-live="polite"><div><small>'+p.lesson.title+' · '+stepCount(p.index+1,n)+'</small><h3>'+s.title+'</h3></div><button type="button" class="coachExit" aria-label="'+teach('結束練習|Exit practice|结束练习|練習を終了|연습 종료')+'">'+teach('結束練習|Exit|结束练习|終了|나가기')+'</button><div class="coachLine"><p>'+richStep(s.text)+'</p>'+(action?'<button type="button" class="coachNext">'+action+'</button>':'')+'</div></section>'
 const dlg=$('#removeBudget[open]')||$('#invoiceDialog[open]')||(modal.open?modal:null)
 ;(dlg||document.body).append(p.layer)
 p.layer.querySelector('.coachExit').onclick=()=>endPractice()
 const next=p.layer.querySelector('.coachNext')
 if(next)next.onclick=confirmExercise
 if(s.input||s.amount)p.layer.querySelector('.coachFocus').classList.add('typeHere')
 positionLesson(true)
 if(s.motion||p.id===3||p.id===0){
   const until=performance.now()+320
   const follow=()=>{if(practice===p&&p.step===s&&performance.now()<until){positionLesson(false);requestAnimationFrame(follow)}}
   requestAnimationFrame(follow)
 }
 queueLesson()
}
function confirmExercise(){
 const s=practice.step
 if(s.input){
   const el=$(s.selector)
   if(!el||!s.input(el.value)){retryExercise(el);return}
   el.dispatchEvent(new Event('change',{bubbles:true}));el.blur()
 }else if(!s.observe)return
 nextExercise()
}
function retryExercise(el){
 const p=practice
 if(!p)return
 const line=p.layer.querySelector('.coachLine')
 line.classList.add('repeat');line.setAttribute('role','alert')
 if(el){el.focus();el.select()}
 clearTimeout(p.retry)
 p.retry=setTimeout(()=>line.classList.remove('repeat'),1250)
}
function queueLesson(){
 const p=practice
 if(!p||p.tick)return
 p.tick=requestAnimationFrame(()=>{
   p.tick=0
   if(p!==practice)return
   if(p.chart)p.now=comparison.viewport()
   if(p.step.done?.(p)){nextExercise();return}

   positionLesson(false)
 })
}
function positionLesson(center){
 const p=practice;if(!p)return
 const s=p.step,el=$(s.selector)
 if(!el)return
 const dlg=el.closest('dialog[open]'),v=window.visualViewport
 const top=v?.offsetTop||0,h=v?.height||innerHeight,w=v?.width||innerWidth
 const card=p.layer.querySelector('.coach'),ring=p.layer.querySelector('.coachFocus')
 const ch=card.offsetHeight,room=Math.max(80,h-ch-32)
 const setBody=(k,v)=>{if(document.body.style.getPropertyValue(k)!==v)document.body.style.setProperty(k,v)}
 setBody('--coach-room',room+'px')
 setBody('--coach-y',(top+h)+'px')
 if(s.slide){
   const cw=Math.min(w,document.documentElement.clientWidth)
   const region=(tab===0?$('#periodRecords'):app)?.getBoundingClientRect()
   const center=region?.width?region.left+region.width/2:cw/2
   const navTop=$('nav')?.getBoundingClientRect().top
   const floor=navTop>top+ch?Math.min(top+h,navTop):top+h
   const empty=$('#periodRecords .quiet')?.getBoundingClientRect()
   const dates=$('.homeDate')?.getBoundingClientRect()
   const comparisonTop=$('.pickBar')?.getBoundingClientRect().bottom
   const space=empty&&floor-empty.bottom>ch+130
   const cardY=space?empty.bottom+4:dates&&floor-dates.bottom>ch+120?dates.bottom+8:top+10
   const start=Math.max(cardY+ch+32,Math.min(empty?.bottom||0,floor-70))
   const railY=comparisonTop?comparisonTop+24:Math.min(floor-24,(start+floor)/2)
   const mid=railY-top
   const cx=Math.max(card.offsetWidth/2,Math.min(cw-card.offsetWidth/2,center))
   Object.assign(card.style,{left:(cx-card.offsetWidth/2)+'px',top:cardY+'px'})
   Object.assign(ring.style,{left:'0px',top:top+'px',width:cw+'px',height:h+'px'})
   ring.classList.toggle('dayGuideUp',floor-top-mid<75)
   ring.style.setProperty('--wide',Math.min((region?.width||cw)*.31,200)+'px')
   ring.style.setProperty('--swipe-x',center+'px')
   ring.style.setProperty('--mid',mid+'px')
   return
 }
 const confirmed=s.input&&s.input(el.value)
 p.layer.classList.toggle('canAdvance',!!confirmed||!!s.observe)
 const budget=s.amount?el.querySelector('input'):null
 const paid=budget&&cents(budget.value.trim())===s.amount*100
 const icon=el.matches('.calendarButton,.savedBag,nav button,.addRecord,.scanBtn,[data-act=menu],#sampleCamera,#samplePlus')&&el.querySelector('svg')
 const aim=budget?(paid?el.querySelector('button'):budget):icon||el
 const rect=()=>{
   const r=aim.getBoundingClientRect(),z=(s.to&&$(s.to)?.getBoundingClientRect())||r
   return {left:Math.min(r.left,z.left),top:Math.min(r.top,z.top),bottom:Math.max(r.bottom,z.bottom),right:Math.max(r.right,z.right)}
 }
 let r=rect()
 const nav=$('nav'),nr=nav.getBoundingClientRect()
 const navFixed=getComputedStyle(nav).position==='fixed'&&nr.top>top+h*.5
 const bottom=navFixed&&!el.closest('nav')?Math.min(nr.top,top+h):top+h
 const panel=el.closest('nav,.spendPanel,.chartBox,.row,.periodRow,.accountChoices,.legendRow,.sticky,.title')||el
 if(dlg){
   const viewport=el.closest('.entryScroll')||dlg,dr=viewport.getBoundingClientRect()
   if(center||r.top<dr.top+5||r.bottom>dr.bottom-5){
     viewport.scrollTop+=(r.top+r.bottom-dr.top-dr.bottom)/2
     r=rect()
   }
 }else if(!el.closest('nav,.sticky')&&(center||r.top<top+6||r.bottom>bottom-6)){
   const pr=panel.getBoundingClientRect()
   const offset=Math.min(r.top,pr.top)-(top+ch+24)
   scrollBy(0,Math.min(offset,r.top-top-8))
   r=rect()
   if(r.bottom>bottom-8){scrollBy(0,r.bottom-bottom+10);r=rect()}
 }
 const pr=(dlg||panel).getBoundingClientRect()
 const above=Math.min(r.top,pr.top)-ch-15,below=Math.max(r.bottom,pr.bottom)+15
 let y=above>=top+6?above:below+ch<top+h-5?below:r.top-ch-14
 if(!dlg&&y<top+4&&r.bottom+ch+16>top+h&& !el.closest('nav,.sticky')){
   scrollBy(0,r.top-top-ch-24)
   r=rect();y=r.top-ch-14
 }
 card.style.top=Math.max(top+5,Math.min(top+h-ch-5,y))+'px'
 card.style.left=Math.max(6,Math.min(w-card.offsetWidth-6,(r.left+r.right-card.offsetWidth)/2))+'px'
 const width=r.right-r.left,height=r.bottom-r.top
 const goal=aim.getBoundingClientRect()
 ring.classList.toggle('iconAim',!!icon||!!paid||el.matches('.boughtTick,.pickAll'))
 const tick=el.matches('.boughtTick,.pickAll')&&el.querySelector('input')?.getBoundingClientRect()
 ring.style.setProperty('--spot',el.matches('.purchaseHit')?'22%':el.matches('.dateHit')?'13%':tick?(tick.left+tick.width/2-r.left+1)+'px':'50%')
 ring.style.setProperty('--dest',s.motion==='dates'?Math.abs($(s.to).getBoundingClientRect().left-goal.left)/2+'px':s.motion==='sort'?Math.abs($(s.to).getBoundingClientRect().top-goal.top)/2+'px':'0px')
 ring.classList.toggle('aimUp',r.bottom>top+h-64||y>=r.bottom&&y-r.bottom<52)
 ring.classList.toggle('aimSide',!!icon&&r.left<70&&r.right+80<w)
 Object.assign(ring.style,{left:r.left-4+'px',top:r.top-4+'px',width:width+8+'px',height:height+8+'px'})
 ring.style.setProperty('--wide',Math.min(width*.3,100)+'px')
 ring.style.setProperty('--high',Math.max(0,height*.27)+'px')
 ring.style.setProperty('--aim',r.right>w-43?'55%':'82%')
 ring.classList.toggle('upward',r.bottom>top+h-50||y>r.bottom&&y-r.bottom<46)
}
function practiceGate(e){
 const p=practice;if(!p)return
 const s=p.step,t=e.target
 const stop=()=>{if(e.cancelable)e.preventDefault();e.stopImmediatePropagation()}
 if(e.type==='cancel'||e.key==='Escape'){stop();endPractice();return}
 if(p.layer.contains(t))return
 if(t instanceof HTMLDialogElement&&['pointerdown','touchstart'].includes(e.type)){
   const r=t.getBoundingClientRect(),pt=e.touches?.[0]||e;
   if(pt.clientX<r.left||pt.clientX>=r.right||pt.clientY<r.top||pt.clientY>=r.bottom)return
 }
 if(e.type==='submit'){
   if(!s.form||!t.matches(s.form)){stop();return}
   if(s.amount&&cents(t.querySelector('input').value.trim())!==s.amount*100){stop();retryExercise(t.querySelector('input'));return}
 }else if(['pointerdown','click','touchstart','keydown','beforeinput','contextmenu'].includes(e.type)){
   const target=$(s.selector)
   const allowed=s.slide||target&&(target.contains(t)||s.accept&&t.closest(s.accept))
   if(!allowed||s.observe||e.type==='contextmenu'||e.key==='Tab'||e.altKey||e.key==='Delete'&&!t.matches('input')){
     stop();return
   }
   if(e.key==='Enter'&&s.input&&!e.isComposing){stop();confirmExercise();return}
   if(e.type==='click'&&s.motion&&!p.chart){stop();return}
   if(e.type==='click'&&s.accept&&e.detail){
     const r=target.getBoundingClientRect()
     if(e.clientX<r.left-6||e.clientX>r.right+6||e.clientY<r.top-6||e.clientY>r.bottom+6){stop();return}
   }
   if(e.type==='pointerdown'&&s.motion==='hold'){
     p.layer.classList.add('holding');setTimeout(queueLesson,590)
   }
 }
 if(e.type==='pointerup'||e.type==='pointercancel')p.layer.classList.remove('holding')
 if(e.type!=='beforeinput')queueLesson()
}
for(const type of ['pointerdown','pointerup','pointercancel','touchstart','touchend','keydown','beforeinput','click','contextmenu','change','input','submit','cancel'])window.addEventListener(type,practiceGate,{capture:true,passive:false})
window.addEventListener('scroll',queueLesson,true)
for(const target of [window,window.visualViewport])target?.addEventListener('resize',()=>{if(practice)requestAnimationFrame(()=>positionLesson(true))})
window.visualViewport?.addEventListener('scroll',queueLesson)

// US street names can contain ordinals, apartment numbers and postal codes. Preserve the address as shared.
function postalPlace(input){
 const s=input.trim().replace(/\s*[-–]\s*Google (?:Maps|地圖|地图)$/i,'').replace(/\s*·\s*★.*$/,'').trim()
 if(!s||s.length>600)return null
 const street=/\b(?:St(?:reet)?|Ave(?:nue)?|Blvd|Boulevard|Rd|Road|Way|Drive|Dr|Lane|Ln|Pl(?:ace)?|Pkwy|Parkway|Hwy|Highway|Ct|Court|Plaza|Square|Terrace|Broadway|Embarcadero|Mall|Cir|Circle|Alley|Trail|Rte|Route)\.?(?=$|[,，\s])/i
 const region=/\b[A-Z]{2}\s+\d{5}(?:-\d{4})?|(?:USA|United States|美國|美国|California|加利福尼亞|加州)\s*$/i
 const clean=x=>x.replace(/^[,，·\s]+|[\s,，·]+$/g,'').replace(/\s+[-–]$/,'').trim()
 const tail=s.match(/^(\d{1,6}\s+.+?[,，]\s*.+?(?:\b[A-Z]{2}\s+\d{5}(?:-\d{4})?(?:\s*[,，]?\s*(?:USA|United States|美國|美国))?))[,，·\s]+(.+)$/i)
 if(tail&&street.test(tail[1])&&!/^(?:US|USA|United States|美國|美国)$/i.test(tail[2]))return [clean(tail[2]),clean(tail[1])]
 for(const part of s.matchAll(/(?:^|[\s,，·])(\d{1,6}(?:-\d+)?[a-z]?\s+(?=[^,，·]*[a-z]))/gi)){
    const pos=part.index+part[0].length-part[1].length
    const where=s.slice(pos),first=where.split(/[,，·]/)[0]
    if(!street.test(first)&&!(region.test(where)&&/[,，]/.test(where)))continue
    return [clean(s.slice(0,pos)),clean(where)]
 }
 const reversed=s.match(/^(.+?)[,，·\s]+((?:美國|美国|USA|United States)\s*(?:\d{5}\s*)?(?:加州|加利福尼亞州|CA|California|舊金山|旧金山|San Francisco).*)$/i)
 if(reversed)return [clean(reversed[1]),clean(reversed[2])]
 return null
}

;// Invoice inputs are untrusted. Return plain fields only, never navigation or HTML.
function invoiceDay(y,m,d){
 y=+y;if(y<200)y+=1911
 const s=y+'-'+String(+m).padStart(2,'0')+'-'+String(+d).padStart(2,'0')
 return y>=1980&&validDay(s)?s:''
}
function invoiceMoney(value){
 const s=String(value).trim().replace(/,/g,'')
 if(!/^\d{1,8}(\.\d{1,2})?$/.test(s))return null
 const n=Math.round(+s*100)
 return Number.isSafeInteger(n)&&n>0&&n<1e10?n:null
}
function reviewedInvoice(info,lines,expected){
 const complete=lines.length&&lines.length===expected&&lines.length<=120&&lines.every(x=>x.name&&x.name.length<=80&&!/[\u0000-\u001f\ufffd]/.test(x.name)&&x.price>0&&Number.isInteger(x.qty)&&x.qty>=1&&x.qty<=9999)&&lines.reduce((n,x)=>n+x.price*x.qty,0)===info.total
 info.items=complete?lines:[]
 return info
}
function readInvoiceQR(qr){
 if(typeof qr!=='string'||qr.length<77||qr.length>9000||!/^[A-Z]{2}\d{19}[\da-fA-F]{16}/.test(qr))return null
 const day=invoiceDay(qr.slice(10,13),qr.slice(13,15),qr.slice(15,17)),total=parseInt(qr.slice(29,37),16)*100
 if(!day||total<=0||total>=1e10)return null
 const info={number:qr.slice(0,2)+'-'+qr.slice(2,10),day,total,tw:true}
 const a=qr.slice(77).split(':'),lines=[]
 if(a[0]===''&&+a[2]===+a[3]&&+a[3]<=120){
   for(let i=0;i<+a[3];i++){
     const k=5+i*3
     let name=(a[k]||'').trim()
     if(a[4]==='2'){
       try{const raw=Uint8Array.from(atob(name),c=>c.charCodeAt(0))
         try{name=new TextDecoder('utf-8',{fatal:true}).decode(raw)}catch{name=new TextDecoder('big5',{fatal:true}).decode(raw)}
       }catch{name=''}
     }
     lines.push({name,qty:Number(a[k+1]),price:invoiceMoney(a[k+2])})
   }
 }
 return reviewedInvoice(info,lines,+a[3])
}
// Keep dates and clocks on separate token boundaries. Removing every space from
// "115/12/16 09:22" makes both patterns fail, or misreads the day as the hour.
function receiptHeader(text){
 const rows=text.split(/\r?\n/).map(s=>s.trim().replace(/[\t ]+/g,' ')).filter(Boolean)
 const info={number:'',day:'',time:'',shop:'',place:'',total:null,tw:false}
 let shopRank=0,timeRank=0,dateRank=0,station='',namedStation='',footer=false
 const parking=/停車場|場站|站名|進場|入場/.test(rows.join('').replace(/\s/g,''))
 const otherEvent=/進場|入場|出場|離場|進站|出站|入庫|出庫|進車|離開|駛入|駛出|停車(?:時|起|迄|日期)|起始|開始|結束|繳費期限|截止|到期|有效|兌獎|期限|列印|開獎|營業|服務時間|客服|開店|打烊|取貨|HOURS|ENTRY|EXIT/i
 for(const [i,row] of rows.entries()){
   const s=row.replace(/\s/g,'')
   // Taiwan's two-month billing period (115年11-12月) is not the issue date.
   const period=/(?:20\d\d|1\d\d|\d\d)年\d{1,2}月?[-~–—至/]\d{1,2}(?:月|$)/.test(s)
   const prev=(rows[i-1]||'').replace(/\s/g,'')
   const issue=/開立|發票日期|交易時間|交易日期/.test(s)
   const ignored=period||otherEvent.test(s)||(!issue&&((parking&&footer)||(otherEvent.test(prev)&&!/\d/.test(prev))))
   if(/隨機碼|總計|合計|應付|站名|場站名|進場|入場|出場/.test(s))footer=true
   const dateToken=row.replace(/(\d{2,4}\s*[年./-]\s*\d{1,2}\s*[月./-]\s*\d\d)(?=[012]\d\s*:\s*\d\d)/,'$1 ')
   const date=dateToken.match(/(?:^|\D)(20\d\d|1\d{2}|\d{2})\s*[年./-]\s*(\d{1,2})\s*[月./-]\s*(\d{1,2})(?!\d)/)||
    s.match(/(?:^|\D)(20\d\d|1\d{2}|\d{2})[年./-](\d{1,2})[月./-](\d{2})(?=([01]\d|2[0-3]):[0-5]\d)/)
   const validDay=date&&!ignored&&invoiceDay(...date.slice(1,4))
   const priority=issue?6:date?4:0
   if(validDay&&priority>dateRank){
     if(info.day&&validDay!==info.day){info.time='';timeRank=0}
     info.day=validDay;dateRank=priority
   }
   const clock=(date?dateToken.slice(date.index+date[0].length):row).match(/(?:^|[^\d:])(?:(上午|下午|AM|PM)\s*)?([01]?\d|2[0-3])\s*[:時]\s*([0-5]\d)(?!\d)(?:\s*:\s*[0-5]\d)?\s*(AM|PM)?/i)
   if(clock&&!ignored&&(!date||validDay===info.day)&&!/\d{1,2}:\d\d(?::\d\d)?[-~至]\d/.test(s)){
     const rank=issue?6:date?4:/交易|開立|時間|TIME/i.test(s)?3:2
     const half=(clock[1]||clock[4]||'').toUpperCase()
     if(rank>timeRank&&(!half||(+clock[2]>=1&&+clock[2]<=12))){
       const hour=half?(+clock[2]%12+(/PM|下午/.test(half)?12:0)):+clock[2]
       info.time=String(hour).padStart(2,'0')+':'+clock[3];timeRank=rank
     }
   }
   const serial=s.match(/(?:^|[^A-Z0-9])([A-Z]{2})[-–—]?(\d{8})(?!\d)/i)
   if(serial&&!info.number&&!/統編|訂單|電話|TEL|會員|載具|交易序號/i.test(s))info.number=serial[1].toUpperCase()+'-'+serial[2]
   if(serial||(date&&date[1].length===3)||/NT\$|新臺幣|統一發票|TWD/i.test(s))info.tw=true
   if(!info.place&&!/買方|顧客|收件|送貨|配送|公司登記/.test(s)){
     const printed=s.match(/^(?:停車場站名|場站名稱|場站名|場站|站名|站點名稱|站點|站別)[:：]?(.{2,40})$/)?.[1]
     // A standalone station printed on a parking receipt can identify a site.
     // Do not convert a merchant, station code or plate into an address.
     if(parking&&i>0&&/^[一-龥]{2,18}站$/.test(s)&&!/加油站|網站|客服|站名|進站|出站|服務站|轉運站|上一站|下一站/.test(s))namedStation=s
     const stop=printed?.replace(/(?:車號|車牌|統編|電話|進場|入場|出場|編號|站號|地址)[:：]?.*$/,'')
     if(stop&&/^[\u4e00-\u9fffA-Za-z0-9()·.-]{2,32}$/.test(stop)&&/[\u4e00-\u9fff]{2}/.test(stop)&&!/\d{4}|不詳|未知|未提供|不明|無資料|^名稱|金額|總計|發票/.test(stop))station=stop
     const address=s.replace(/(?:電話|TEL|統編|統一編號|賣方|網址)[:.]?.*$/i,'')
     const viaLabel=address.match(/^(?:門市|商店|分店|營業|店家|店舖|店鋪|賣方)?(?:地址|地點)[:：]?(.{4,100})$/)
     const taiwan=address.match(/(?:[\u4e00-\u9fff]{2,3}[縣市][\u4e00-\u9fff]{1,4}[鄉鎮市區]|[\u4e00-\u9fff]{1,3}[縣市區鄉鎮])[\u4e00-\u9fff0-9]{1,20}(?:路|街|大道|巷|里|段)[\u4e00-\u9fff0-9-]{0,18}\d+(?:之\d+)?號(?:之\d+|\d+樓)?/)
     const addr=viaLabel?.[1]||taiwan?.[0]||row.match(/^(?:address|location)\s*:\s*(.{5,120})$/i)?.[1]
     if(addr&&!/[<>]|https?:|@/i.test(addr)&&!/^[-\d]+$/.test(addr))info.place=addr
   }
   const shopLine=(/[\u4e00-\u9fff]/.test(row)?s:row).replace(/(?:電話|TEL[:.]|統編|統一編號|店號[:]|地址[:]).*$/i,'').trim()
   const label=shopLine.match(/^(?:商店名稱|商店名|商店|店家名稱|店名|門市名稱|分店名稱|賣方名稱|店家|門市|商家|賣方|STORE|MERCHANT|SHOP)\s*:\s*(.+)$/i)
   const shop=(label?.[1]||shopLine).trim()
   const rank=label?4:i<4&&/^[一-龥a-zA-Z0-9()·.-]{2,36}停車場$/.test(shop)?3:i<6&&/^(?:7[- ]?ELEVEN|全聯|全家|萊爾富|統一超商|家樂福|好市多|麥當勞|星巴克|OK超商|全聯福利中心|FAMILY ?MART|COSTCO|STARBUCKS|CARREFOUR)$/i.test(shop)?3:i<10&&/(?:分店|門市|[一-龥]店)$/.test(shop)?3:i<8&&/(商行|有限公司|餐館|超市|股份公司|企業社|工作室|福利中心|超商|超市|藥局|餐廳|咖啡|百貨|麵館|食品行|市場|加油站|小吃|書局|早餐|茶坊|生鮮|餐飲)$/.test(shop)?2:0
   if(rank>shopRank&&shop.length>=2&&shop.length<=80&&!/\d{5}|發票|交易|地址|合計|時間|收據|[<>$@]|https?:/i.test(shop)&&/[a-z一-龥]/i.test(shop)){info.shop=shop;shopRank=rank}
 }
 if(!info.place)info.place=station||namedStation
 return {info,rows}
}
// A QR remains authoritative. Never attach a conflicting receipt's details.
function receiptFields(raw){
 const qr=readInvoiceQR(raw?.qr),paper=readSlip(raw?.text)
 if(!qr)return paper
 if(paper&&(!paper.number||qr.number===paper.number)&&(!paper.day||qr.day===paper.day)&&(!paper.total||qr.total===paper.total||(paper.number===qr.number&&paper.day===qr.day))){
   for(const key of ['shop','place','time'])if(paper[key])qr[key]=paper[key]
   if(!qr.items.length&&paper.total===qr.total&&paper.items.length)qr.items=paper.items
 }
 return qr
}
function annotateInvoice(input,number){
 const title=teach('發票號碼|Invoice number|发票号码|発票番号|영수증 번호')
 const previous=input.dataset.invoiceLabel
 const value=previous?input.value.split(' · ').filter(part=>part!==previous).join(' · '):input.value
 delete input.dataset.invoiceLabel
 if(!number){input.value=value;return}
 const label=title+' '+number
 const next=value.includes(number)?value.split(' · ').map(v=>v.trim()===number?label:v).join(' · '):[value,label].filter(Boolean).join(' · ')
 if(next.length<=1000){input.value=next;if(next!==value)input.dataset.invoiceLabel=label}
}
// The optional second pass is a crop of the same image. Never count its
// items a second time or let it replace the main scan's fiscal identifiers.
function readSlip(raw){
 if(!raw||typeof raw!=='string')return null
 const [page,top]=raw.slice(0,20000).split('\x1e',2)
 const full=parseSlipPage(page)
 if(!top)return full
 const header=parseSlipPage(top)
 if(!full)return header
 if(header&&(!header.number||!full.number||header.number===full.number)&&
    (!header.day||!full.day||header.day===full.day)){
   for(const k of ['shop','day','time'])if(!full[k]&&header[k])full[k]=header[k]
 }
 return full
}
function parseSlipPage(raw){
 if(!raw||typeof raw!=='string')return null
 const text=raw.slice(0,16000).normalize('NFKC').replace(/[\u200b\f]/g,'')
 const {info,rows}=receiptHeader(text)
 const lines=[];let rank=0
 for(const [i,row] of rows.entries()){
   const s=row.replace(/[ \t]/g,'')
   if(/小計|未稅|稅額|找零|統一編號|統編|買方|賣方|發票號|現金|SUBTOTAL|CASH|CHANGE|TAX|折扣/i.test(s)&&!/^(?:總計|合計|總金額|實付|應付|TOTAL)/i.test(s))continue
   const marker=s.match(/應付(?:金額)?|實付(?:金額)?|總金額|總計|合計(?:金額|額)?|總額|總價|應收|共計|含稅金額|GRANDTOTAL|AMOUNTDUE|TOTAL|金額/i)
   if(marker){
     const part=s.slice(marker.index+marker[0].length)
     const candidate=(/\d/.test(part)?part:(rows[i+1]||'').replace(/\s/g,'')).replace(/(?:付款|現金|找零|信用卡|件數|稅額|統編|VISA|MASTER|CASH).*$/i,'').replace(/[,.]\-$/,'')
     const last=candidate.match(/(?:^|[^\d.])(\d[\d,]*(?:\.\d{1,2})?)(?:元|圓|TWD|NTD|[＊*T])?$/i)
     const n=last?invoiceMoney(last[1]):null
     const priority=marker[0]==='金額'?1:/應付|實付|GRANDTOTAL|AMOUNTDUE/i.test(marker[0])?3:2
     if(n&&priority>=rank&&!/[-−]/.test(candidate)){info.total=n;rank=priority}
     continue
   }
   const item=row.match(/^(.{1,60}?)\s+(\d{1,4})\s*[xX×*@]\s*\$?([\d,]+(?:\.\d{1,2})?)(?:\s+\$?([\d,]+(?:\.\d{1,2})?))?\s*$/)
   const single=row.match(/^([^\d$#].{0,53}?)\s+\$?(\d[\d,]*(?:\.\d{1,2})?)\s*[T*]?$/)||row.match(/^([一-龥]{2,30})\$?(\d{1,6})[T*]?$/)
   if(s===info.shop||s===info.place||/門市|店名|商店|地址|地點|站名|場站|站點|統編|交易|時間|號碼|電話|隨機碼|發票|收據|[縣市].*[路街段]|\d:\d/i.test(s))continue
   if(item&&(!item[4]||invoiceMoney(item[4])===invoiceMoney(item[3])*+item[2]))lines.push({name:item[1].trim(),qty:+item[2],price:invoiceMoney(item[3])})
   else if(single&&!/發票|地址|日期|電話|TEL|CARD|台幣|收據|公司|門市|件數/i.test(single[1]))lines.push({name:single[1].trim(),qty:1,price:invoiceMoney(single[2])})
 }
 return info.total||info.day||info.number||info.shop||info.place||info.time?reviewedInvoice(info,lines,lines.length):null
}
const scanWord=()=>teach('拍照與掃描發票|Camera & receipt scanner|拍照与扫描发票|撮影とレシート読取|촬영 및 영수증 스캔')

function cameraMark(size){
 return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="M1.5 6V3Q1.5 1.5 3 1.5H6 M18 1.5H21Q22.5 1.5 22.5 3V6 M22.5 18V21Q22.5 22.5 21 22.5H18 M6 22.5H3Q1.5 22.5 1.5 21V18 M5 10Q5 8.5 6.5 8.5H8.5L10 6.5H14L15.5 8.5H17.5Q19 8.5 19 10V16Q19 17.5 17.5 17.5H6.5Q5 17.5 5 16Z M14.5 12.8A2.5 2.5 0 1 1 9.5 12.8A2.5 2.5 0 1 1 14.5 12.8Z"/></svg>'
}
function fillInvoice(form,raw){
 const x=receiptFields(raw)
 if(!x)return teach('未讀到發票，請重拍或手動填寫|No receipt detected. Retake or enter manually.|未读到发票，请重拍或手动填写|再撮影するか手入力してください|다시 촬영하거나 직접 입력하세요')
 const f=form.elements
 // Keep user-entered rows when a camera opened for a photo finds a receipt.
 const snapshot=()=>JSON.stringify(form.lines.map(l=>[l.product.value,l.price.value,l.spec.value,l.qty.value,l.rating]))
 const manual=form.scannedRows!==snapshot()&&form.lines.some(l=>l.rating!=null||l.product.value||l.price.value||l.spec.value||+l.qty.value!==1)
 const preserveAmount=manual&&form.lines.some(l=>l.price.value||+l.qty.value!==1)
 // Retries replace only previously filled store/address/time values.
 const previous=form.scannedFields||{}
 for(const key of ['shop','place']){
   if(previous[key]&&f[key].value===previous[key]&&!(key==='place'&&form.point))f[key].value=''
 }
 form.scannedFields={}
 if(x.day)f.date.value=x.day
 // A new entry defaults to now. Never use that as evidence of a purchase.
 if(!form.manualTime)form.scannedFields.time=f.time.value=x.time||''
 receiptTimeStatus(form,false)
 if(x.tw&&!preserveAmount)f.currency.value='TWD'
 if(x.shop&&!f.shop.value.trim())form.scannedFields.shop=f.shop.value=x.shop
 if(x.place&&!form.point&&!f.place.value.trim())form.scannedFields.place=f.place.value=x.place

 annotateInvoice(f.note,x.number)
 if(x.total){
   const lines=x.items.length?x.items:[{name:x.shop||teach('發票消費|Receipt|发票消费|レシート|영수증'),qty:1,price:x.total}]
   if(!manual){
     form.replaceInvoiceLines(lines)
     form.scannedRows=snapshot()
   }else if(!preserveAmount&&form.lines.length===1&&lines.length===1){
     const l=form.lines[0]
     if(!l.product.value)l.product.value=lines[0].name
     l.price.value=String(lines[0].price/100);l.qty.value=lines[0].qty
   }
 }
 for(const el of [f.date,f.time,f.currency,f.bought])el.dispatchEvent(new Event('change',{bubbles:true}))
 form.recalc()
 if(!x.total)return teach('未辨識出總額，請手動輸入|Total not recognized. Enter manually.|未识别出总额，请手动输入|合計を手入力してください|합계를 직접 입력하세요')
 if(manual)return teach('已保留手填品項，請核對發票總額|Typed items kept. Check receipt total|已保留手填商品，请核对发票总额|入力済み商品を保持しました。合計を確認|입력한 상품 유지. 영수증 합계 확인')+' '+formatCash(x.total,x.tw?'TWD':f.currency.value)
 const duplicate=x.number&&data.records.some(r=>!r.invoiceNoteOnly&&r.note?.includes(x.number))
 return (duplicate?teach('此發票可能已登錄|Possible duplicate|此发票可能已登记|登録済みの可能性があります|중복 가능성 있음'):x.items.length?teach('已帶入明細|Items filled|已带入明细|明細を入力しました|항목 입력됨'):teach('已帶入總額|Total filled|已带入总额|合計を入力しました|합계 입력됨'))+' · '+formatCash(x.total,f.currency.value)+' · '+teach('請核對後儲存|Review before saving|请核对后保存|確認して保存|확인 후 저장')
}

// Only the home and ledger calendars own a budget. Use the exact, inclusive date pair.
function rangeTools(p,focus=true,status=''){
 const {a,b}=p.dataset, key=a+'/'+b, pane=p.querySelector('.manualPane')
 const bag=p.querySelector('.savedBag')
 if(!bag)return
 paintRangeBag(p,a,b)
 bag.setAttribute('aria-expanded','true')
 const entries=Object.keys(data.budgets).reverse()
 const list=entries.map(k=>button('calBudget','<span>'+periodText(...k.split('/'))+'</span><b>'+budgetCash(data,k)+'</b>','bar'+(k===key?' currentRange':''),k)).join('')
 const title=ui('已設預算','Saved budgets')
 pane.innerHTML=periodEditor(a,b).replaceAll('periodAmount','rangeAmount').replace('dayBudget periodBudget','dayBudget periodBudget rangeBudget')+
  '<div class="rangeReply" role="status"></div>'+(list?'<section class="savedGroup"><b>'+title+'</b><div class="menu savedBudgets">'+list+'</div></section>':'')
 const form=pane.querySelector('.rangeBudget'), field=form.elements.dayAmount
 const reply=pane.querySelector('.rangeReply')
 reply.textContent=status
 field.addEventListener('input',()=>reply.textContent='')
 bindQuickBudget(form,p)
 if(focus&&!practice){field.focus({preventScroll:true});field.select()}
}
function resetRangeTools(p){
 p.querySelector('.savedBag')?.setAttribute('aria-expanded','false')
 p.querySelector('.manualPane').replaceChildren()
}
function budgetTip(){
 return teach('點日期左邊的錢袋，輸入預算後按 ✓|Tap the bag to the left of the dates, enter a budget and tap ✓|点日期左侧的钱袋，输入预算后按 ✓|日付左の袋を押し、予算を入力して ✓ で保存|날짜 왼쪽 돈주머니를 누르고 예산 입력 후 ✓')
}

function bagLabel(a,b){
 const key=a+'/'+b
 return periodBudgetName()+' · '+periodText(a,b)+' · '+(Object.hasOwn(data.budgets,key)?budgetCash(data,key):ui('未設定','Not set'))
}
function paintRangeBag(p,a,b){
 const bag=p.querySelector('.savedBag')
 if(!bag)return
 bag.classList.toggle('budgetSet',Object.hasOwn(data.budgets,a+'/'+b))
 bag.setAttribute('aria-label',bagLabel(a,b))
}

function bagTip(){
 return teach('灰色表示尚未設定，金色表示已設預算|Gray means no budget yet. Gold means a budget is set.|灰色表示尚未设置，金色表示已设预算|灰色は予算未設定、金色は設定済み|회색은 예산 미설정, 금색은 설정 완료')
}

// No native calls, photos, preferences or ledger writes during either exercise.
function demoInvoice(form){
 if(practice?.id!==5)return
 const day=today(),key=String(+day.slice(0,4)-1911).padStart(3,'0')+day.slice(5).replace('-','')
 const a=teach('綠茶|Green tea|绿茶|緑茶|녹차'),b=teach('紅茶|Black tea|红茶|紅茶|홍차')
 const qr='PS00000001'+key+'12340000004C000000500000000012345678abcdefghijklmnopqrstuv==:**********:2:2:1:'+a+':1:35:'+b+':1:45'
 photoMessage(fillInvoice(form,{qr,text:'PS-00000001\n'+day+' 09:22:00'}))
}


// Web receipts. Images stay in this page and the same-origin OCR worker.
function scanWebPhoto(source){
 const state=editing,form=$('#entry')
 if(!state||state.busy||!form)return
 const picker=document.createElement('input')
 picker.type='file';picker.accept='image/*'
 if(source==='cam')picker.setAttribute('capture','environment')
 picker.onchange=()=>{if(picker.files[0]&&editing===state)importWebReceipt(picker.files[0],form,state)}
 picker.click()
}
let recognitionScript
async function receiptText(canvas,job){
 if(!navigator.onLine&&window.caches){
   const files=['tesseract.min.js','worker.min.js','tesseract-core-lstm.wasm.js','chi_tra.traineddata.gz','eng.traineddata.gz']
   const ready=await Promise.all(files.map(file=>caches.match(new URL('ocr/'+file,location.href).href)))
   if(ready.some(r=>!r)){job.missing=true;return ''}
 }
 if(!recognitionScript)recognitionScript=new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   script.src='ocr/tesseract.min.js';script.onload=resolve
   script.onerror=()=>{recognitionScript=null;script.remove();reject(Error('OCR offline'))}
   document.head.append(script)
 })
 await recognitionScript
 if(job.cancelled)return ''
 const url=file=>new URL('ocr/'+file,location.href).href
 const worker=await Tesseract.createWorker(['chi_tra','eng'],1,{
   workerPath:url('worker.min.js'),workerBlobURL:false,corePath:url('tesseract-core-lstm.wasm.js'),
   langPath:url(''),cacheMethod:'none',errorHandler:()=>{}
 })
 if(job.cancelled){await worker.terminate();return ''}
 job.worker=worker
 await worker.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'})
 // A user may close the editor while the browser encodes the image. Pass
 // ready bytes to Tesseract so its delayed canvas callback cannot outlive the worker.
 async function recognize(image){
   if(job.cancelled)return ''
   const blob=await new Promise(ok=>image.toBlob(ok,'image/png'))
   if(job.cancelled||!blob)return ''
   const bytes=await blob.arrayBuffer()
   if(job.cancelled)return ''
   return (await worker.recognize(bytes)).data.text
 }
 const page=(await recognize(canvas)).replace(/\x1e/g,'').slice(0,16000)
 const fields=parseSlipPage(page)
 if(!job.cancelled&&(!fields?.shop||!fields?.time)&&/停車|車場|進場|入場|站名|電子發票|證明聯/.test(page.replace(/\s/g,''))){
   // Isolate the heading from QR patterns and small print, keeping the original page.
   const top=document.createElement('canvas')
   try{
     top.width=canvas.width;top.height=Math.round(canvas.height*.4)
     top.getContext('2d').drawImage(canvas,0,0)
     const header=await recognize(top)
     return page+'\x1e'+header.slice(0,4000)
   }catch{}finally{top.width=top.height=1}
 }
 return page
}
async function importWebReceipt(file,form,state){
 if(editing!==state||state.busy||!form.isConnected)return
 const job={cancelled:false},src=URL.createObjectURL(file)
 state.cancelScan=()=>{job.cancelled=true;job.cancelOCR?.()}
 state.busy=true;form.querySelector('.save').disabled=true;preview()
 const active=()=>editing===state&&form.isConnected&&!job.cancelled
 try{
   photoMessage(teach('正在辨識發票…|Reading receipt…|正在识别发票…|読み取り中…|영수증 인식 중…'),'busy')
   const img=new Image()
   await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=src})
   if(!active())return
   const canvas=document.createElement('canvas'),ratio=Math.min(1,2600/Math.max(img.width,img.height),Math.sqrt(5000000/(img.width*img.height)))
   canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio))
   const context=canvas.getContext('2d',{willReadFrequently:true})
   context.fillStyle='white';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(img,0,0,canvas.width,canvas.height)
   const qr=await photoReceipt(canvas)
   if(!active())return
   let text='',ocrMissing=false
   try{
     photoMessage(teach('辨識文字中，首次需連網下載語言檔…|Reading text. First use needs an internet connection…|首次识别需联网下载语言包…|初回はオンラインで辞書を取得します…|첫 사용 시 인터넷 연결이 필요해요…'),'busy')
     const ocr=paperJob(paperImage(canvas))
     job.cancelOCR=ocr.cancel
     text=await ocr.result;ocrMissing=ocr.offline()
   }catch(e){if(!qr)throw e}
   if(!active())return
   const image=await jpeg(src)
   if(!active())return
   state.photos.push(image)
   const result=fillInvoice(form,{qr,text})
   photoMessage(result+(ocrMissing?' · '+S('noModel'):''))
 }catch{
   if(active())photoMessage(teach('無法辨識，請確認連線後重拍或手動輸入|Check your connection and retake, or enter manually.|无法识别，请检查网络后重拍或手动输入|接続を確認し再撮影または手入力してください|연결 확인 후 다시 촬영하거나 직접 입력하세요'),'error')
 }finally{
   URL.revokeObjectURL(src);state.cancelScan?.();delete state.cancelScan
   if(editing===state){state.busy=false;form.querySelector('.save').disabled=false;preview();form.querySelector('.entryScroll').scrollTop=0}
 }
}



// Play on a completed button activation only. Do not synthesize a second click for pointer events.
let clickEnabled=true
const soundKey='price-slider-click:'+new URL('./',location.href).pathname
try{clickEnabled=localStorage.getItem(soundKey)!=='off'}catch{}
function soundLabel(){
 return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4 5 9H2v6h3l6 5Z"/><path d="'+(clickEnabled?'M15 8q4 4 0 8M18 5q7 7 0 14':'M16 9l6 6m0-6-6 6')+'"/></svg>'
}
function soundName(){
 return clickEnabled?calText('音效 · 開','Sound · On','音效 · 开','効果音 · オン','효과음 · 켬'):calText('音效 · 關','Sound · Off','音效 · 关','効果音 · オフ','효과음 · 끔')
}
function soundEntry(){
 const name=esc(soundName())
 return '<button type="button" class="icon soundButton" title="'+name+'" aria-label="'+name+'" data-act="clickSound" aria-pressed="'+clickEnabled+'">'+soundLabel()+'</button>'
}
function toggleClickSound(){
 clickEnabled=!clickEnabled
 if(!clickEnabled)stopCoinSpin()
 try{localStorage.setItem(soundKey,clickEnabled?'on':'off')}catch{}
 const b=head.querySelector('[data-act=clickSound]')
 if(b){b.innerHTML=soundLabel();b.setAttribute('aria-pressed',String(clickEnabled));b.title=soundName();b.setAttribute('aria-label',soundName())}
 if(clickEnabled){playButtonSound();requestAnimationFrame(syncCoinSound)}
}
// One sound per completed tap, including non-interactive content and blank space.
function bindTapSound(){
 let tap=null,lastPointer=-Infinity;
 const toggle=t=>!!t?.closest?.('[data-act=clickSound]');
 const reset=()=>{tap=null};
 const opts={capture:true,passive:true};
 window.addEventListener('pointerdown',e=>{
   if(!e.isTrusted)return;
   if(!clickEnabled||!e.isPrimary||e.button!==0||toggle(e.target)||tap){reset();return}
   tap={id:e.pointerId,x:e.clientX,y:e.clientY,slop:e.pointerType==='mouse'?4:9,time:performance.now(),plot:!!e.target.closest?.('#spendViewport,#pricePlot')};
 },opts);
 function moved(e){
   if(!tap||e.pointerId!==tap.id)return;
   if(Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>=(tap.plot?4:tap.slop))reset()
 }
 window.addEventListener('pointermove',moved,opts);
 window.addEventListener('pointerup',e=>{
   if(!e.isTrusted)return;
   lastPointer=performance.now();moved(e);
   const play=tap&&tap.id===e.pointerId&&lastPointer-tap.time<600&&!toggle(e.target);
   reset();if(play&&clickEnabled)playButtonSound()
 },opts);
 for(const type of ['pointercancel','contextmenu','dragstart','pagehide'])window.addEventListener(type,reset,opts);
 window.addEventListener('blur',reset);
 document.addEventListener('visibilitychange',reset);
 window.addEventListener('click',e=>{
   if(!e.isTrusted||!clickEnabled||toggle(e.target)||performance.now()-lastPointer<350)return;
   if(!e.detail||!window.PointerEvent)playButtonSound()
 },opts);
}
bindTapSound();
// Truchas Slider Web App, assets/slide-click-phone-v122.js.
// Share its renderer and playback. Price Slider controls button targeting and mute.
const {playButtonSound,playSwipeSound,playCoinSpin,stopCoinSpin}=(()=>{
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return {playButtonSound(){},playSwipeSound(){},playCoinSpin(){},stopCoinSpin(){}};
  const tapSlop = {mouse:5,touch:12,pen:8};
  const duration = .095, volume = .55 * .5 ** 1.25;
  const active = new Map(), voices = new Set();
  let context, output, sample;
  function render(rate) {
    const out = new Float32Array(Math.ceil(duration * rate));
    const smooth = x => .5 - .5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)));
    let peak = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / rate, base = 208 + 185.3974416326507, df = 156, k = .025;
      const integral = (base + df) * t - df * k * (1 - Math.exp(-t / k));
      const env = smooth(t / .005) * smooth((out.length - 1 - i) / (rate * .026));
      out[i] = env * Math.exp(-t / .025) * Math.sin(2 * Math.PI * integral);
      peak = Math.max(peak, Math.abs(out[i]));
    }
    const scale = .72 / Math.max(peak, Number.EPSILON);
    for (let i = 0; i < out.length; i++) out[i] *= scale;
    return out;
  }
  // The swipe and update coin WAV files are bundled locally. Keep their native
  // rate and levels; the synthetic tap's gain applies only to the tap voice.
  const clips={
    left:'Truchas_Slider_A_Swipe_Left.wav',
    right:'Truchas_Slider_A_Swipe_Right.wav',
    coin:'PriceSlider-Coin-Spin.wav'
  };
  const samples=new Map();
  let coinPCM=null;
  function loadClip(direction){
    if(!samples.has(direction)){
      const ready=fetch(clips[direction],{credentials:'same-origin',redirect:'error'}).then(async res=>{
        if(!res.ok)throw Error('Unavailable audio clip');
        const bytes=await res.arrayBuffer(),header=new DataView(bytes);
        const frames=direction==='coin'?48000:5040;
        if(bytes.byteLength!==44+frames*2||header.getUint32(0)!==0x52494646||header.getUint32(8)!==0x57415645||
           header.getUint16(20,true)!==1||header.getUint16(22,true)!==1||header.getUint32(24,true)!==48000||
           header.getUint16(34,true)!==16||header.getUint32(36)!==0x64617461||header.getUint32(40,true)!==frames*2)
          throw Error('Unexpected clip format');
        const pcm=new Float32Array(frames);
        for(let i=0;i<pcm.length;i++)pcm[i]=header.getInt16(44+i*2,true)/32768;
        if(direction==='coin')coinPCM=pcm;
        return {pcm};
      }).catch(()=>{samples.delete(direction);return null});
      samples.set(direction,ready);
    }
    return samples.get(direction);
  }
  for(const direction of Object.keys(clips))loadClip(direction);
  function audioContext(){
    if(!context||context.state==='closed'){
      context=new Audio();
      output=context.createGain();
      output.gain.value=volume;
      output.connect(context.destination);
      context.addEventListener('statechange',()=>{
        if(context.state==='running')requestAnimationFrame(syncCoinSound);
        else stopCoinSpin()
      })
    }
    return context
  }
  // Touchend matters on iOS. Resume only from a trusted gesture, never from an animation.
  function readyForCoin(e){
    if(!e.isTrusted||!clickEnabled||document.hidden||!document.querySelector('.updateMark')||
       e.target?.closest?.('[data-act="clickSound"],[data-act="logoUpdate"]')||coinMotionReduced())return;
    try{
      const ctx=audioContext();
      if(ctx.state!=='running')ctx.resume().then(()=>requestAnimationFrame(syncCoinSound)).catch(()=>{});
      else if(!coinRun?.sounded)requestAnimationFrame(syncCoinSound)
    }catch{}
  }
  for(const type of ['touchend','pointerup','click','keydown'])
    window.addEventListener(type,readyForCoin,{capture:true,passive:true});
  async function play(direction){
    if(!clickEnabled)return;
    const started=performance.now(),swiping=direction==='left'||direction==='right';
    try {
      audioContext();
      if (context.state !== "running") await context.resume();
      if (context.state !== "running" || !clickEnabled) return;
      let sound;
      if(swiping){
        const clip=await loadClip(direction);
        if(!clip||!clickEnabled||document.hidden||performance.now()-started>450)return;
        if(!clip.buffer){
          clip.buffer=context.createBuffer(1,clip.pcm.length,48000);
          clip.buffer.getChannelData(0).set(clip.pcm);
        }
        sound=clip.buffer;
      }else{
        if (!sample) {
          const pcm = render(context.sampleRate);
          sample = context.createBuffer(1,pcm.length,context.sampleRate);
          sample.getChannelData(0).set(pcm);
        }
        sound=sample;
      }
      if (voices.size >= 4) {
        const oldest = voices.values().next().value;
        voices.delete(oldest);
        oldest.stop();
      }
      const voice = context.createBufferSource();
      voice.buffer = sound;
      voice.connect(swiping?context.destination:output);
      voices.add(voice);
      voice.onended = () => { voices.delete(voice); voice.disconnect(); };
      voice.start();
    } catch {}
  }
  // Reuse the original 48 kHz mono PCM, independent of the device output rate.
  let spinning=null,ring=null;
  function stopCoinSpin(){
    const v=spinning;if(!v)return;
    spinning=null;
    try{v.stop();v.disconnect()}catch{}
  }
  function playCoinSpin(offset,finished){
    if(spinning||!clickEnabled||document.hidden||context?.state!=='running'||reduce.matches)return;
    try{
      if(!coinPCM){loadClip('coin');return}
      if(!ring){
        ring=context.createBuffer(1,coinPCM.length,48000);
        ring.getChannelData(0).set(coinPCM);
      }
      const v=context.createBufferSource();
      // The coin has its own envelope. Do not attenuate it a second time through the tap gain.
      v.buffer=ring;v.connect(context.destination);
      v.onended=()=>{
        v.disconnect();
        if(spinning!==v)return;
        spinning=null;
        if(context.state==='running'&&!document.hidden)finished()
      };
      // Preserve the attack on the first animation frame. Late gestures still join in phase.
      v.start(0,offset<.06?0:offset);spinning=v
    }catch{}
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCoinSpin()});
  window.addEventListener('pagehide',stopCoinSpin);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  reduce.addEventListener?.('change',()=>{if(reduce.matches)stopCoinSpin()});
  new MutationObserver(()=>{if(spinning&&(!document.querySelector('.updateMark.coinLanded')||document.querySelector('dialog[open]')))stopCoinSpin()})
    .observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
  return {playButtonSound:()=>play(),playSwipeSound:direction=>play(direction),playCoinSpin,stopCoinSpin};
})();

const pwaRelease='2.0.4'

// Keep the date filter and budget independent of the inspection window.
function bindSpendingGestures(){
 const points=new Map(),models=new WeakMap();
 let active=null,pending=null,ignore=null;
 const size=a=>a[1]-a[0];
 function cancelTap(){
   if(pending)clearTimeout(pending.timer);
   pending=null
 }
 // Keep the date, receipt and budget side, never a screen rectangle. Panning
 // rebuilds the SVG and may reveal only part of the selected receipt.
 function paintSelection(m){
   const el=m.el,choice=m.selected
   el.querySelector('.segmentSelection')?.remove()
   el.querySelector('.purchaseHit[aria-current]')?.removeAttribute('aria-current')
   if(!choice)return
   const target=Array.from(el.querySelectorAll('.purchaseHit')).find(node=>
     node.dataset.id===choice.id&&node.dataset.purchase===choice.purchase&&node.dataset.part===choice.part)
   if(!target)return
   const rect=target.getBBox()
   const x=Math.max(rect.x,spendArea.left),y=Math.max(rect.y,spendArea.top)
   const width=Math.min(rect.x+rect.width,spendArea.right)-x
   const height=Math.min(rect.y+rect.height,spendArea.bottom)-y
   const short=Math.min(width,height)
   if(!(short>0))return
   // SVG strokes straddle their path. Leave the receipt divider and edge
   // visible, scaling both gap and ink down for extremely small fragments.
   const stroke=Math.min(1.5,short*.23),inset=Math.min(.85,short*.1)+stroke/2
   const frame=document.createElementNS('http://www.w3.org/2000/svg','rect')
   const attrs={class:'segmentSelection',x:x+inset,y:y+inset,width:width-2*inset,height:height-2*inset,
     rx:0,ry:0,fill:'none','stroke-width':stroke,'stroke-linejoin':'miter','pointer-events':'none','aria-hidden':'true'}
   for(const [key,value] of Object.entries(attrs))frame.setAttribute(key,value)
   target.setAttribute('aria-current','true')
   target.parentNode.append(frame)
 }
 function selectPart(el,hit){
   const m=model(el),d=hit?.dataset
   m.selected=d?.part?{id:d.id,purchase:d.purchase,part:d.part}:null
   paintSelection(m)
 }
 document.addEventListener('focusin',e=>{
   const hit=e.target.closest?.('.spendingPlot [data-act=spendGroup]')
   if(hit&&!active&&!practice)selectPart(hit.closest('#spendViewport'),hit)
 })
 function draw(m){
   m.frame=0;
   if(!m.el.isConnected)return;
   const {graphic,tip}=spendingGraphic(m);
   m.el.innerHTML=graphic;
   m.el.nextElementSibling.innerHTML=tip;paintSelection(m)
 }
 function schedule(m){
   if(!m.frame)m.frame=requestAnimationFrame(()=>draw(m))
 }
 function model(el){
   let m=models.get(el);
   if(!m){
     m=spendingModel(accountingReport());
     m.el=el;models.set(el,m)
   }
   return m
 }
 function phase(){
   const {m,box}=active,[a,b]=points.values();
   const clamp=x=>Math.min(1,Math.max(0,x));
   const x=clamp((((a.x+(b||a).x)/2-box.left)*364/box.width-54)/304);
   const y=clamp((194-((a.y+(b||a).y)/2-box.top)*230/box.height)/176);
   Object.assign(active,{a,x:m.x,y:m.y,focus:[m.x[0]+x*size(m.x),m.y[0]+y*size(m.y)],gap:b?[Math.abs(a.x-b.x),Math.abs(a.y-b.y)]:null})
 }
 function grab(){
   active.moved=true;
   cancelTap();comparison.closeTips();
   for(const id of points.keys())if(active.m.el.hasPointerCapture(id)===false){
     try{active.m.el.setPointerCapture(id)}catch{}
   }
 }
 function cancel(){
   cancelTap();
   if(active){
     const {m,saved}=active;
     [m.x,m.y]=saved;
     if(active.moved)schedule(m)
   }
   active=null;points.clear()
 }
 document.addEventListener('pointerdown',e=>{
   const el=e.target.closest('#spendViewport');
   ignore=null;
   if(!el||modal.open||practice||e.button!==0){cancel();return}
   if(active&&active.m.el!==el)cancel();
   if(points.size>=2){cancel();return}
   const m=model(el);
   if(!active)active={m,box:el.getBoundingClientRect(),saved:[m.x,m.y],moved:false};
   points.set(e.pointerId,{x:e.clientX,y:e.clientY});
   phase();
   if(points.size===2)grab()
 });
 document.addEventListener('pointermove',e=>{
   const z=active;
   if(!z||!points.has(e.pointerId))return;
   const {m,box,x,y,focus,gap}=z;
   if(!m.el.isConnected||modal.open)return cancel();
   points.set(e.pointerId,{x:e.clientX,y:e.clientY});
   const [a,b]=points.values();
   let dx=0,dy=0,sx=1,sy=1;
   if(b){
     [sx,sy]=comparison.axesScale(gap,[Math.abs(a.x-b.x),Math.abs(a.y-b.y)])
   }else{
     if(!z.moved&&Math.hypot(a.x-z.a.x,a.y-z.a.y)<4)return;
     dx=(a.x-z.a.x)*364/(304*box.width);
     dy=(z.a.y-a.y)*230/(176*box.height)
   }
   if(!z.moved)grab();
   const pad=.4*size(x);
   m.x=dx?comparison.rangeAt(x,[-pad,m.n+pad],focus[0],1,dx,.65)
         :comparison.rangeAt(x,m.fullX,focus[0],sx,0,.65);
   m.y=comparison.rangeAt(y,m.fullY,focus[1],sy,dy,5);
   schedule(m)
 });
 document.addEventListener('pointerup',e=>{
   if(!active||!points.delete(e.pointerId))return;
   if(points.size){phase();return}
   if(active.moved)ignore=active.m.el;
   active=null
 });
 document.addEventListener('pointercancel',e=>{if(points.has(e.pointerId))cancel()});
 window.addEventListener('blur',cancel);
 document.addEventListener('visibilitychange',cancel);
 // Wait for a possible second tap before opening the purchases sheet.
 document.addEventListener('click',e=>{
   const el=e.target.closest('#spendViewport');
   if(practice)return;
   const hit=e.target.closest('[data-act=spendGroup]');
   if(!el){
     if(hit?.closest('.smallAmounts'))selectPart(hit.closest('.spendPanel').querySelector('#spendViewport'),hit)
     return
   }
   if(!e.detail){selectPart(el,hit);return}
   e.preventDefault();e.stopImmediatePropagation();
   if(ignore===el){ignore=null;return}
   const now=performance.now(),x=e.clientX,y=e.clientY;
   const twice=pending?.el===el&&!(pending.hit?.dataset.part&&hit?.dataset.part&&pending.hit!==hit)&&now-pending.time<350&&Math.hypot(x-pending.x,y-pending.y)<38;
   cancelTap();comparison.closeTips();
   if(twice){
     const m=model(el);
     m.selected=null;m.x=m.fullX;m.y=m.fullY;schedule(m);return
   }
   selectPart(el,hit)
   const id=hit?.dataset.id,purchase=hit?.dataset.purchase;
   pending={el,hit,x,y,time:now,timer:setTimeout(()=>{
     pending=null;
     if(id&&el.contains(hit)&&el.isConnected&&!modal.open&&tab===2)showSpending(id,purchase)
   },350)}
 },true)
}
bindSpendingGestures();

