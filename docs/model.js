'use strict';
const pad=n=>String(n).padStart(2,'0');
const day=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const now=()=>{const d=new Date();return day(d)+'T'+pad(d.getHours())+':'+pad(d.getMinutes())};
const plus=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return day(d)};
const today=()=>day(new Date());
function period(p,reference=today()){
 const t=reference,m=t.slice(0,8)+'01';
 if(p==='today')return [t,t];
 if(p==='week'){const first=plus(t,-((new Date(t+'T12:00').getDay()+6)%7));return [first,plus(first,6)]}
 if(p==='month'){const d=new Date(m+'T12:00');d.setMonth(d.getMonth()+1,0);return [m,day(d)]}
 return [plus(t,p==='30'?-29:p==='1'?0:-6),t]
}
const norm=s=>s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
const key=r=>JSON.stringify([norm(r.name),norm(r.spec)]);
const match=(r,q)=>{const a=norm([r.name,r.spec,r.shop,r.place,r.note,r.fx?.code||'TWD'].join(' '));return norm(q).split(' ').every(w=>a.includes(w))};
const currencyNames={TWD:'新臺幣',USD:'美元',JPY:'日圓',EUR:'歐元',GBP:'英鎊',AUD:'澳幣',CAD:'加幣',CNY:'人民幣',HKD:'港幣',KRW:'韓元',SGD:'新加坡幣',THB:'泰銖',VND:'越南盾',MYR:'馬來西亞令吉',IDR:'印尼盾',PHP:'菲律賓披索',NZD:'紐西蘭幣',CHF:'瑞士法郎',INR:'印度盧比',MOP:'澳門幣',MXN:'墨西哥披索',DKK:'丹麥克朗',NOK:'挪威克朗',SEK:'瑞典克朗',PLN:'波蘭茲羅提',CZK:'捷克克朗',TRY:'土耳其里拉',AED:'阿聯迪拉姆',BRL:'巴西雷亞爾',ZAR:'南非幣'};
const validRate=v=>typeof v==='string'&&/^\d{1,5}(?:\.\d{1,10})?$/.test(v)&&Number(v)>0&&Number(v)<=10000;
// Original amounts are minor units. Round once on the line total, including quantity.
function twdCents(original,qty,rate){
 if(!validRate(rate)||!Number.isSafeInteger(original)||!Number.isSafeInteger(qty))return NaN;
 const parts=rate.split('.'),precision=(parts[1]||'').length;
 let cents;
 if(typeof BigInt==='function'){
   const scale=BigInt(10**precision);
   cents=Number((BigInt(parts.join(''))*BigInt(original)*BigInt(qty)+scale/BigInt(2))/scale);
 }else cents=Math.round(original*qty*Number(rate));
 return Number.isSafeInteger(cents)?cents:NaN
}
function validFx(r){
 if(r.fx===undefined)return true;
 const x=r.fx,day=r.at.slice(0,10);
 return !!x&&typeof x.code==='string'&&Object.keys(currencyNames).includes(x.code)&&x.code!=='TWD'&&
   Number.isInteger(x.original)&&x.original>=0&&x.original<1e10&&validRate(x.rate)&&
   validDay(x.date)&&x.date<=day&&x.date>=plus(day,-10)&&
   (x.source==='frankfurter'||(x.source==='manual'&&x.date===day))&&
   r.price===twdCents(x.original,1,x.rate)&&Number.isSafeInteger(twdCents(x.original,r.qty,x.rate));
}
const unitTwd=r=>r.fx?r.fx.original*Number(r.fx.rate):r.price;
const total=r=>displayValue(r,r.qty);
const sum=(rs,code=preferences.currency)=>rs.reduce((n,r)=>n+displayValue(r,r.qty,code),0);
const recent=(a,b)=>b.at.localeCompare(a.at)||b.id.localeCompare(a.id);
function groups(records){
 const g=new Map();
 for(const r of [...records].sort(recent)){const k=key(r);if(!g.has(k))g.set(k,[]);g.get(k).push(r)}
 return [...g.values()]
}
function ledger(records,from,to,q=''){
 const all=records.filter(r=>r.bought&&r.at.slice(0,10)>=from&&r.at.slice(0,10)<=to).sort(recent);
 const rows=all.filter(r=>match(r,q));return {rows,amount:sum(rows),spent:sum(all)}
}
function buckets(rows,a,b,code=preferences.currency){
 const days=Math.round((Date.parse(b)-Date.parse(a))/86400000)+1;
 const span=Math.ceil(days/(days>7?10:7)),out=[];
 for(let i=0;i<days;i+=span){const start=plus(a,i),end=plus(a,Math.min(i+span-1,days-1));out.push({start,end,value:sum(rows.filter(r=>r.at.slice(0,10)>=start&&r.at.slice(0,10)<=end),code)})}
 return out
}
function cents(s){return /^\d{1,8}(\.\d{1,2})?$/.test(s)?Math.round(Number(s)*100):NaN}
function validDay(s){return typeof s==='string'&&/^[1-9]\d{3}-\d\d-\d\d$/.test(s)&&day(new Date(s+'T12:00'))===s}
function validBackup(d){
 const validPicture=p=>text(p,5000000)&&(!p||/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(p));
 const text=(s,n)=>typeof s==='string'&&s.length<=n;
 return d?.format==='price-day-1'&&validBudgetCodes(d)&&Array.isArray(d.records)&&validReceipts(d.records)&&new Set(d.records.map(r=>r.id)).size===d.records.length&&
 d.records.every(r=>text(r.id,60)&&/^[a-z0-9-]+$/.test(r.id)&&text(r.name,80)&&r.name.trim()&&text(r.shop,80)&&text(r.spec,60)&&text(r.place,160)&&(r.point===undefined||isPoint(r.point))&&text(r.note,1000)&&typeof r.bought==='boolean'&&Number.isInteger(r.price)&&r.price>=0&&r.price<1e10&&Number.isInteger(r.qty)&&r.qty>0&&r.qty<=9999&&text(r.at,16)&&validDay(r.at.slice(0,10))&&(r.at.length===10||/T([01]\d|2[0-3]):[0-5]\d$/.test(r.at))&&validFx(r)&&validPicture(r.photo)&&(!Object.prototype.hasOwnProperty.call(r,'extraPhotos')||(Array.isArray(r.extraPhotos)&&(!r.extraPhotos.length||!!r.photo)&&r.extraPhotos.every(p=>!!p&&validPicture(p)))))&&d.budgets&&typeof d.budgets==='object'&&!Array.isArray(d.budgets)&&Object.entries(d.budgets).every(([k,v])=>k.length===21&&k[10]==='/'&&validDay(k.slice(0,10))&&validDay(k.slice(11))&&k.slice(0,10)<=k.slice(11)&&Number.isInteger(v)&&v>=0&&v<1e10)
}
// Read TIFF directories inside JPEG or HEIF. Only take the capture time and coordinates.
function metadata(buf){
 const v=new DataView(buf),len=v.byteLength,info={};
 for(let base=0;base+8<len;base++){
  const tag=v.getUint32(base);if(tag!==0x49492a00&&tag!==0x4d4d002a)continue;
  try{
   const le=tag===0x49492a00,u16=p=>v.getUint16(p,le),u32=p=>v.getUint32(p,le);
   function dir(offset){const m=new Map();if(!offset)return m;const p=base+offset,n=u16(p);if(n>1024||p+2+n*12>len)throw Error();
    for(let i=0;i<n;i++){const x=p+2+i*12;m.set(u16(x),x+8)}return m}
   const ref=(m,k)=>m.has(k)?u32(m.get(k)):0;
   const root=dir(u32(base+4)),sub=dir(ref(root,0x8769)),gp=dir(ref(root,0x8825));
   const pos=ref(sub,0x9003)||ref(sub,0x9004)||ref(root,0x132);
   if(pos){const t=String.fromCharCode(...new Uint8Array(buf,base+pos,19)).replace(/^(\d{4}):(\d\d):(\d\d) /,'$1-$2-$3T').slice(0,16);
    if(validDay(t.slice(0,10))&&/T([01]\d|2[0-3]):[0-5]\d$/.test(t))info.at=t}
   if([1,2,3,4].every(k=>gp.has(k))){
    const coord=k=>{const p=base+ref(gp,k),rat=i=>u32(p+i)/u32(p+i+4),h=String.fromCharCode(v.getUint8(gp.get(k-1)));
     return (rat(0)+rat(8)/60+rat(16)/3600)*('SW'.includes(h)?-1:1)};
    const x=coord(2),y=coord(4);if(Math.abs(x)<=90&&Math.abs(y)<=180)info.place=x.toFixed(6)+', '+y.toFixed(6)
   }
   if(info.at||info.place)return info
  }catch{}
 }
 return info
}
function measure(spec){
 const s=norm(spec).replace(/,/g,'').replace(/\s/g,'');
 const m=s.match(/^(\d+(?:\.\d+)?)(ml|毫升|cc|l|公升|升|g|克|公克|公斤|kg|入|顆|個|包|瓶|片|件|份|罐|枚)(?:[×x*](\d+)(?:入|瓶|包|盒|罐)?)?$/i);
 if(!m||+m[1]<=0||+m[3]===0)return null;
 let unit=m[2],n=Number(m[1])*Number(m[3]||1);
 if(['ml','毫升','cc','l','公升','升'].includes(unit))return ['公升',n/(['ml','毫升','cc'].includes(unit)?1000:1)];
 if(['g','克','公克','公斤','kg'].includes(unit))return ['公斤',n/(['公斤','kg'].includes(unit)?1:1000)];
 return [unit==='入'?'件':unit,n]
}
function basis(gs){
 const data=gs.map(g=>measure(g[0].spec));return data.length>0&&data.every(m=>m&&m[0]===data[0][0])?data[0][0]:null
}
// Preserve the import marker across edits, removals and backup round trips.
function withPriceHistory(book){return book}
function setBudget(book,a,b,value){
 const k=a+'/'+b,budgets={...book.budgets};
 delete budgets[k];budgets[k]=value;
 return {...book,budgets}
}
function homeBudget(book,d){
 const key=book.budgets[d+'/'+d]!==undefined?d+'/'+d:Object.keys(book.budgets).reverse().find(k=>k.slice(0,10)<=d&&d<=k.slice(11));
 if(!key)return null;
 const [start,end]=key.split('/'),amount=displayBudget(book,key),spent=ledger(book.records,start,end).spent;
 return {key,start,end,amount,spent,left:amount-spent}
}

function balances(rs,from,to,budget,code=preferences.currency){let left=budget??0;return buckets(rs,from,to,code).map(b=>({...b,balance:left-=b.value}))}



// Records retain their original amounts and locked TWD conversion. Display is a projection.
function formatCash(value,code,fixed=false){
 if(!Number.isFinite(value))return '—';
 const prefix=({TWD:'NT$',USD:'US$',JPY:'JP¥',CNY:'CN¥',HKD:'HK$',KRW:'₩',EUR:'€',GBP:'£',CAD:'CA$',AUD:'AU$',SGD:'S$',NZD:'NZ$'})[code]||code+' ';
 return (value<0?'−':'')+prefix+(Math.abs(value)/100).toLocaleString(preferences.language,{maximumFractionDigits:2,minimumFractionDigits:fixed?2:0})
}
const money=(v,f=false)=>formatCash(v,preferences.currency,f);
const sourceCode=r=>r.fx?.code||'TWD';
const originalUnit=r=>r.fx?.original??r.price;
const originalCash=(r,count=1)=>formatCash(originalUnit(r)*count,sourceCode(r));
function validBudgetCodes(book){
 const codes=book.budgetCurrencies;
 return codes===undefined||!!(codes&&typeof codes==='object'&&!Array.isArray(codes)&&book.budgets&&
   Object.entries(codes).every(([k,c])=>Object.prototype.hasOwnProperty.call(book.budgets,k)&&typeof c==='string'&&Object.prototype.hasOwnProperty.call(currencyNames,c)))
}
const budgetCode=(book,k)=>book.budgetCurrencies?.[k]||'TWD';
function changeBudget(book,a,b,value,code){
 const key=a+'/'+b, budgetCurrencies={...book.budgetCurrencies};
 if(value===null){
   const budgets={...book.budgets};delete budgets[key];delete budgetCurrencies[key];
   return {...book,budgets,budgetCurrencies}
 }
 budgetCurrencies[key]=code;
 return {...setBudget(book,a,b,value),budgetCurrencies}
}
// Quotes are TWD per unit. Keep the last good quote per currency and transaction day.
const displayQuotes=new Map(), quoteQueue=new Map();
let readingQuote=false, quoteRefresh=0;
function acceptedQuote(x,code,d){
 return !!x&&x.code===code&&validRate(x.rate)&&validDay(x.date)&&x.date<=d&&x.date>=plus(d,-10)
}
function quoteFor(code,day){
 if(code==='TWD')return '1';
 const d=day>today()?today():day;
 if(d<'1948-01-01'||!validDay(d))return null;
 const key=preferencesKey+':quote:'+code+':'+d;
 let row=displayQuotes.get(key);
 if(!row){
   let prev;
   try{
     prev=JSON.parse(localStorage.getItem(key));
     if(!prev&&typeof priceScope!=='undefined')prev=JSON.parse(localStorage.getItem('ps-rate-'+priceScope+code+d));
     if(!prev&&window.PriceDisplayRates?.cached)prev=JSON.parse(window.PriceDisplayRates.cached(code,d))
   }catch{}
   row={key,code,d,rate:null,checked:0};
   if(acceptedQuote(prev,code,d)){row.rate=prev.rate;row.checked=Number(prev.checked)||0}
   displayQuotes.set(key,row)
 }
 if(!row.rate&&typeof data!=='undefined'&&!row.scanned){
   row.scanned=true;
   const saved=data.records.find(r=>r.fx?.code===code&&r.fx.source==='frankfurter'&&r.at.slice(0,10)===d);
   if(saved)row.rate=saved.fx.rate
 }
 const ttl=row.failed?60000:d<plus(today(),-1)?86400000:3600000;
 if(!row.busy&&Date.now()-row.checked>=ttl&&navigator.onLine!==false){
   quoteQueue.set(key,row);queueMicrotask(drainQuotes)
 }
 return row.rate
}
async function drainQuotes(){
 if(readingQuote||!quoteQueue.size||navigator.onLine===false)return;
 const [key,row]=quoteQueue.entries().next().value;
 quoteQueue.delete(key);
 readingQuote=row.busy=true;
 try{
   const x=await lookupDisplayQuote(row.code,row.d);
   if(!acceptedQuote(x,row.code,row.d))throw Error('Missing quote');
   if(row.rate!==x.rate){row.rate=x.rate;scheduleDisplayUpdate()}
   row.failed=false;
   try{localStorage.setItem(key,JSON.stringify({code:row.code,date:x.date,rate:x.rate,checked:Date.now()}))}catch{}
 }catch{row.failed=true}
 finally{row.checked=Date.now();readingQuote=row.busy=false;if(quoteQueue.size)setTimeout(drainQuotes,60)}
}
// Integer rounding once per transaction, including quantity and cross currency.
function convertedCents(amount,fromRate,toRate){
 if(!Number.isSafeInteger(amount)||!validRate(fromRate)||!validRate(toRate))return NaN;
 if(typeof BigInt!=='function')return Math.round(amount*Number(fromRate)/Number(toRate));
 const scaled=s=>{const [a,b='']=s.split('.');return BigInt(a+b.padEnd(10,'0'))};
 const divisor=scaled(toRate);
 const v=Number((BigInt(amount)*scaled(fromRate)+divisor/BigInt(2))/divisor);
 return Number.isSafeInteger(v)?v:NaN
}
function displayValue(r,qty=1,target=preferences.currency){
 const amount=originalUnit(r)*qty;
 if(!amount||sourceCode(r)===target)return amount;
 return convertedCents(amount,r.fx?.rate||'1',quoteFor(target,r.at.slice(0,10)))
}
function displayUnitPrice(r,target=preferences.currency){
 if(!originalUnit(r)||sourceCode(r)===target)return originalUnit(r);
 const rate=quoteFor(target,r.at.slice(0,10));
 return rate?unitTwd(r)/Number(rate):NaN
}
function recordCash(r,qty=1){
 const v=displayValue(r,qty);
 return Number.isFinite(v)?money(v):originalCash(r,qty)
}
function displayBudget(book,k,target=preferences.currency){
 const amount=book.budgets[k],code=budgetCode(book,k);
 if(!amount||code===target)return amount;
 const d=k.slice(0,10);
 return convertedCents(amount,quoteFor(code,d),quoteFor(target,d))
}
function budgetCash(book,k){
 const v=displayBudget(book,k);
 return Number.isFinite(v)?money(v):formatCash(book.budgets[k],budgetCode(book,k))
}
function sumCash(rows){
 const v=sum(rows);
 if(Number.isFinite(v))return money(v);
 const code=rows.length&&rows.every(r=>sourceCode(r)===sourceCode(rows[0]))?sourceCode(rows[0]):'TWD';
 return formatCash(rows.reduce((s,r)=>s+displayValue(r,r.qty,code),0),code)
}

// Use one reporting unit for the budget, balance and graph, even offline.
function periodReport(book,a,b,q=''){
 const key=a+'/'+b,preferred=preferences.currency;
 const all=book.records.filter(r=>r.bought&&r.at.slice(0,10)>=a&&r.at.slice(0,10)<=b).sort(recent);
 const rows=all.filter(r=>match(r,q));
 let code=preferred,budget=displayBudget(book,key),spent=sum(all);
 if(budget!=null&&(!Number.isFinite(budget)||!Number.isFinite(spent))){
   const native=budgetCode(book,key),prior=sum(all,native);
   if(Number.isFinite(prior)){code=native;spent=prior;budget=book.budgets[key]}
 }
 return {code,budget,spent,all,rows,remaining:(budget??0)-spent,
   spentText:Number.isFinite(spent)?formatCash(spent,code):sumCash(all),
   budgetText:Number.isFinite(budget)?formatCash(budget,code):budgetCash(book,key)}
}

// Reject cross-store or inconsistent grouped imports before any existing data is replaced.
function validReceipts(rows){
 const seen=new Map();
 for(const row of rows){
   if(!row||typeof row!=='object')return false;
   if(row.receipt===undefined)continue;
   if(typeof row.receipt!=='string'||!/^[a-z0-9-]{1,60}$/.test(row.receipt))return false;
   const common=JSON.stringify([row.at,row.shop,row.place,row.point,row.bought,row.note,row.fx?.code,row.fx?.rate,row.fx?.date,row.fx?.source]);
   const head=seen.get(row.receipt);
   if(!head)seen.set(row.receipt,{common,n:1});
   else {
     if(row.photo||head.common!==common)return false;
     head.n++
   }
 }
 return [...seen.values()].every(o=>o.n>1)
}

function lookupDisplayQuote(code,d){return getRate(code,d,true)}

const psTips={"day":["點日期選單日","Tap a day to select it","点日期选单日","日付をタップして選択","날짜를 탭해 선택"],"drag":["拖曳選多日","Drag across dates","拖动选多日","ドラッグで期間を選択","드래그해 기간 선택"],"year":["點年份切換年份","Tap the year to change it","点年份切换年份","年をタップして変更","연도를 탭해 변경"],"priceDot":["圓點表示當天有價格紀錄","Dots mark price records","圆点表示当天有价格记录","点は価格記録のある日","점은 가격 기록이 있는 날"],"spentDot":["圓點表示當天有消費","Dots mark spending","圆点表示当天有消费","点は支出のある日","점은 지출이 있는 날"],"zoomX":["雙指橫向縮放日期","Pinch horizontally for dates","双指横向缩放日期","横にピンチで日付を拡大縮小","두 손가락으로 가로 조절 시 날짜 확대·축소"],"zoomY":["雙指縱向縮放價格","Pinch vertically for prices","双指纵向缩放价格","縦にピンチで価格を拡大縮小","두 손가락으로 세로 조절 시 가격 확대·축소"],"zoomXY":["斜向縮放兩軸","Pinch diagonally for both axes","斜向缩放两轴","斜めにピンチで両軸を拡大縮小","대각선으로 두 축 조절"],"pivot":["以高亮點為縮放中心","Zoom around highlighted points","以高亮点为缩放中心","強調した点を中心に拡大縮小","강조한 점을 중심으로 확대"],"pan":["單指拖曳平移","Drag with one finger to pan","单指拖动平移","1本指でドラッグして移動","한 손가락으로 이동"],"reset":["點兩下重設","Double-tap to reset","双击重置","ダブルタップでリセット","두 번 탭해 초기화"],"units":["規格不一或缺漏時顯示原始單價","Missing or mixed units show original prices","规格不一或缺失时显示原始单价","単位が異なる場合や不明な場合は元の単価を表示","단위가 다르거나 없으면 원래 단가 표시"],"light":["點選高亮，可複選","Tap to highlight one or more items","点选高亮，可多选","タップで強調、複数選択可","탭하여 강조, 여러 항목 선택 가능"],"hold":["長按後拖曳排序","Hold and drag to reorder","长按后拖动排序","長押ししてドラッグで並べ替え","길게 눌러 드래그로 순서 변경"],"hide":["右滑隱藏","Swipe right to hide","右滑隐藏","右スワイプで非表示","오른쪽으로 밀어 숨기기"],"show":["左滑恢復","Swipe left to show","左滑恢复","左スワイプで再表示","왼쪽으로 밀어 다시 표시"],"currency":["切換語言會帶入建議幣別","Language sets the suggested currency","切换语言会带入建议币种","言語に応じて通貨を自動選択","언어에 따라 추천 통화 선택"],"override":["可單獨切換幣別","Change currency independently","可单独切换币种","通貨は個別に変更可能","통화만 따로 변경 가능"],"twd":["預算、支出與比價跟著切換","Budgets, spending and prices use this currency","预算、支出与比价同步切换","予算・支出・価格に反映","예산·지출·가격에 적용"],"history":["已預載價跡的歷史標價","Past prices are preloaded","已预载历史标价","過去の価格を読み込み済み","이전 가격 불러오기 완료"],"local":["紀錄、預算與照片僅存於此裝置","Entries, budgets and photos stay on this device","记录、预算和照片仅存于此设备","記録・予算・写真はこの端末にのみ保存","기록·예산·사진은 이 기기에만 저장"],"web":["帳本僅存於此瀏覽器或主畫面 App","Ledger stays in this browser or Home Screen app","账本仅存于此浏览器或主屏幕应用","帳簿はブラウザまたはホーム画面のアプリにのみ保存","장부는 이 브라우저나 홈 화면 앱에만 저장"],"backup":["換機、移除 App 或清除資料前先備份","Back up before switching phones, uninstalling or clearing data","换机、卸载应用或清除数据前先备份","機種変更・削除・データ消去の前にバックアップ","기기 변경·앱 삭제·데이터 삭제 전 백업"],"mapTap":["點地圖選地點","Tap the map to pick a place","点地图选地点","地図をタップして場所を選択","지도를 탭해 장소 선택"],"mapDrag":["拖曳地圖對準圖釘","Drag the map under the pin","拖动地图对准图钉","地図を動かしてピンに合わせる","지도를 움직여 핀에 맞추기"],"shareEnd":["捲到分享選單底部","Scroll to the bottom of Share","滚动到分享菜单底部","共有メニューの下までスクロール","공유 메뉴 끝까지 스크롤"],"actions":["點「編輯動作」","Tap Edit Actions","点“编辑操作”","「アクションを編集」をタップ","‘동작 편집’ 선택"],"addHome":["點「加入主畫面」旁的 ＋","Tap + next to Add to Home Screen","点“添加到主屏幕”旁的 ＋","「ホーム画面に追加」横の＋をタップ","‘홈 화면에 추가’ 옆 ＋ 탭"],"launch":["加入後從主畫面開啟再記帳","Open from the Home Screen before logging expenses","添加后从主屏幕打开再记账","追加後はホーム画面から起動して記録","추가 후 홈 화면에서 열어 기록"],"separate":["瀏覽器與主畫面的帳本可能分開儲存","Browser and Home Screen ledgers may be separate","浏览器和主屏幕的账本可能分开保存","ブラウザとホーム画面の帳簿は別々に保存される場合があります","브라우저와 홈 화면 장부는 따로 저장될 수 있음"],"validAmount":["請輸入金額，最多兩位小數","Enter an amount with up to two decimals","请输入金额，最多两位小数","金額は小数点以下2桁まで","금액은 소수점 둘째 자리까지 입력하세요"],"enterFx":["填匯率","Set rate","填汇率","レート","환율 입력"],"baseCode":["新臺幣不需換算","No conversion needed for TWD","新台币无需换算","台湾ドルは換算不要","대만 달러는 환산 불필요"],"fxRefresh":["點重整重新查詢匯率","Tap refresh to look up the rate again","点刷新重新查询汇率","更新ボタンでレートを再取得","새로고침으로 환율 다시 조회"],"fxEdit":["點「單價」可手動修改匯率","Tap Unit price to edit the rate","点「单价」可手动修改汇率","単価をタップしてレートを編集","단가를 눌러 환율 수정"],"nearby":["搜尋附近商家","Find nearby stores","搜索附近商家","周辺のお店を検索","주변 매장 검색"],"useShop":["使用此商家","Use store","使用此商家","この店を選択","매장 선택"],"zoomShop":["點地圖或定位，查看附近商家","Tap the map or locate yourself to see stores","点地图或定位，查看附近商家","地図か現在地をタップして周辺のお店を表示","지도나 현재 위치를 눌러 주변 매장 보기"],"loadingShop":["查詢商家中…","Finding stores…","正在查询商家…","検索中…","매장 검색 중…"],"noShop":["附近無商家資料，可移動圖釘","No stores found. Move the pin.","附近无商家信息，可移动图钉","店舗情報なし。ピンを移動してください","매장 정보 없음. 핀을 옮겨 보세요"],"noMap":["商家暫時無法載入，可用座標","Stores unavailable. You can use the pin.","商家暂时无法加载，可使用坐标","店舗を取得できません。ピンで選択できます","매장 로드 실패. 핀 사용 가능"],"shareBack":["分享商家至 Price Slider，或貼上連結","Share to Price Slider or paste a link","分享至 Price Slider 或粘贴链接","共有またはリンクを貼り付け","공유하거나 링크 붙여넣기"],"pasteMap":["貼上地圖連結","Paste map link","粘贴地图链接","リンクを貼る","지도 링크 붙여넣기"],"pasteBack":["貼上含店名的商家分享連結","Paste a map link with the store name","粘贴含店名的分享链接","店名付きの共有リンクを貼り付け","매장명이 포함된 링크 붙여넣기"],"missingPlace":["無法辨識店名，請改用附近商家","No store name found. Choose a nearby store.","无法识别店名，请选择附近商家","店名がありません。周辺のお店を選択","매장명 없음. 주변 매장을 선택하세요"],"chooseShop":["點編號或店名，再點「使用此商家」","Tap a pin or name, then Use store","点编号或店名，再点「使用此商家」","番号か店名をタップし、この店を選択","번호 또는 이름을 누른 뒤 매장 선택"],"changeCode":["在商品清單上方點「幣別」旁的代碼，整筆共用","Choose the currency above the items for the whole purchase","在商品清单上方选择整笔共用的币种","商品一覧の上で購入全体の通貨を選択","상품 목록 위에서 결제 통화를 선택하세요"],"fxSource":["依消費日查詢 Frankfurter 匯率","Look up the purchase date on Frankfurter","按消费日查询 Frankfurter 汇率","購入日のレートを Frankfurter で取得","Frankfurter에서 구매일 환율 조회"],"fxDate":["當日無報價時取前 10 天內最近匯率","If unavailable, use the latest rate in the prior 10 days","当日无报价时使用前 10 天内最近汇率","当日分がなければ過去10日間の最新値を使用","당일 환율이 없으면 이전 10일 중 최신 값 사용"],"fxType":["可直接輸入實際匯率","Enter the actual rate above","可直接输入实际汇率","実際のレートを直接入力","실제 환율 직접 입력"],"linkWait":["正在讀取商家…","Looking up store…","正在读取商家…","店舗を検索中…","매장 확인 중…"],"linkFail":["短連結讀取失敗，請檢查網路後重貼","Check your connection and paste the link again.","短链接读取失败，请检查网络后重新粘贴","接続を確認して再度貼り付けてください","연결 확인 후 다시 붙여넣으세요"],"longURL":["請貼上瀏覽器網址列的完整地圖網址","Paste the full Maps URL from your browser.","请粘贴浏览器地址栏的完整地图网址","ブラウザの完全な地図URLを貼り付けてください","브라우저에서 전체 지도 URL을 복사해 주세요"],"lineAdd":["新增品項","Add item","添加商品","商品を追加","품목 추가"],"lineLess":["移除此品項","Remove item","移除此项","この商品を削除","이 품목 삭제"],"itemCount":["項","items","项","品","개 품목"],"deleteAll":["刪除整筆購買紀錄","Delete entire purchase","删除整笔购买记录","購入記録全体を削除","구매 내역 전체 삭제"],"deleteLine":["只刪除此品項","Delete this item only","只删除这项商品","この商品のみ削除","이 품목만 삭제"],"basketEdit":["編輯整筆紀錄","Edit purchase","编辑整笔记录","購入内容を編集","구매 내역 수정"],"pasteLink":["貼上地圖連結","Paste a map link","粘贴地图链接","地図リンクを貼り付け","지도 링크 붙여넣기"],"budgetMark":["金色短線表示當天有預算","Gold bar marks a budgeted day","金色短线表示当天有预算","金色の線は予算のある日","금색 선은 예산이 있는 날"]},psTranslations={"月":["月","月","월"],"日":["日","日","일"],"儲存失敗，請檢查可用空間或瀏覽器權限":["保存失败，请检查可用空间或浏览器权限","保存できません。空き容量と権限を確認してください","저장할 수 없습니다. 저장 공간과 권한을 확인하세요."],"關閉":["关闭","閉じる","닫기"],"取消":["取消","キャンセル","취소"],"我的帳本":["我的账本","マイ家計簿","내 가계부"],"比價記帳本":["比价记账本","価格比較と家計簿","가격 비교 가계부"],"匯出我的帳本":["导出我的账本","家計簿を書き出す","가계부 내보내기"],"從備份還原":["从备份恢复","バックアップから復元","백업에서 복원"],"操作與備份說明":["操作与备份说明","使い方とバックアップ","사용법 및 백업"],"價跡的歷史標價已預載。新增的紀錄、預算與照片只存在此裝置。移除":["价迹的历史标价已预装。新增的记录、预算与照片只存在此设备。移除","過去の価格を収録しています。記録、予算、写真はこの端末だけに保存されます。","과거 가격이 포함되어 있습니다. 기록, 예산, 사진은 이 기기에만 저장됩니다. "],"、清除資料或換手機前，請先匯出備份。":["、清除数据或换手机前，请先导出备份。"," の削除、データ消去、機種変更の前にバックアップしてください。"," 삭제, 데이터 삭제 또는 기기 변경 전에 백업하세요."],"首頁":["首页","ホーム","홈"],"比價":["比价","比較","비교"],"記帳":["记账","家計簿","가계부"],"開發者連結":["开发者链接","開発者リンク","개발자 링크"],"帳本選單":["账本菜单","家計簿メニュー","가계부 메뉴"],"單品歷史":["单品历史","価格履歴","가격 이력"],"多商品比價":["多商品比价","複数商品の比較","여러 상품 비교"],"商品紀錄":["商品记录","商品記録","상품 기록"],"歷史商品":["历史商品","商品履歴","상품 내역"],"商品比價":["商品比价","価格比較","가격 비교"],"收支狀況":["收支状况","収支状況","수지 현황"],"返回":["返回","戻る","뒤로"],"新增紀錄":["新增记录","記録を追加","기록 추가"],"登錄":["登录","追加","추가"],"已購買":["已购买","購入済み","구매 완료"],"只記價格":["只记价格","価格のみ","가격만 기록"],"商品操作":["商品操作","商品メニュー","상품 메뉴"],"設定預算":["设置预算","予算設定","예산 설정"],"當日支出":["当日支出","当日の支出","당일 지출"],"期間支出":["期间支出","期間の支出","기간 지출"],"可用餘額":["可用余额","残高","잔액"],"超支":["超支","超過","초과"],"預算":["预算","予算","예산"],"已用":["已用","支出","사용"],"查看":["查看","表示","보기"],"期間預算":["期间预算","の予算","기간 예산"],"沒有符合的歷史商品":["没有符合的历史商品","該当する商品はありません","일치하는 상품이 없습니다"],"沒有其他歷史商品":["没有其他历史商品","ほかの商品履歴はありません","다른 상품 내역이 없습니다"],"單價":["单价","単価","단가"],"編輯":["编辑","編集","편집"],"搜尋商品、商店或附註":["搜索商品、商店或备注","商品、店舗、メモを検索","상품, 매장, 메모 검색"],"今天":["今天","今日","오늘"],"年":["年","年","년"],"查看全部":["查看全部","すべて表示","전체 보기"],"全部":["全部","すべて","전체"],"未購買":["未购买","未購入","미구매"],"沒有符合的紀錄":["没有符合的记录","該当する記録はありません","일치하는 기록이 없습니다"],"當天還沒有紀錄":["当天还没有记录","この日の記録はありません","이날의 기록이 없습니다"],"這段期間沒有紀錄":["这段期间没有记录","この期間の記録はありません","이 기간의 기록이 없습니다"],"搜尋小計":["搜索小计","検索結果の小計","검색 소계"],"編輯紀錄":["编辑记录","記録を編集","기록 편집"],"再記一筆":["再记一笔","複製して追加","복사해 추가"],"刪除紀錄":["删除记录","記録を削除","기록 삭제"],"刪除這筆紀錄？":["删除这笔记录？","この記録を削除しますか？","이 기록을 삭제할까요?"],"刪除後，當日支出為":["删除後，当日支出为","削除後の当日の支出は","삭제 후 당일 지출은"],"。":["。","。",". "],"這筆紀錄未計入支出。":["这笔记录未计入支出。","この記録は支出に含まれていません。","이 기록은 지출에 포함되지 않습니다. "],"其他紀錄會保留。":["其他记录会保留。","ほかの記録は残ります。","다른 기록은 유지됩니다."],"確認刪除":["确认删除","削除する","삭제"],"新增":["新增","追加","추가"],"紀錄":["记录","記録","기록"],"日期":["日期","日付","날짜"],"時間":["时间","時刻","시간"],"商品名稱":["商品名称","商品名","상품명"],"例：牧場鮮奶":["例：牧场鲜奶","例：牛乳","예시：우유"],"規格":["规格","規格","규격"],"例：":["例：","例：","예: "],"數量":["数量","数量","수량"],"減少數量":["减少数量","数量を減らす","수량 줄이기"],"增加數量":["增加数量","数量を増やす","수량 늘리기"],"商店":["商店","店舗","매장"],"例：全聯中壢店":["例：全联中坜店","例：駅前店","예시：서울점"],"地點":["地点","場所","장소"],"例：中壢區":["例：中坜区","例：新宿区","예시：강남구"],"附註":["备注","メモ","메모"],"例：第二瓶同價":["例：第二瓶同价","例：２本目も同額","예시：두 번째도 같은 가격"],"儲存變更":["保存变更","変更を保存","변경 저장"],"儲存紀錄":["保存记录","記録を保存","기록 저장"],"請輸入商品名稱":["请输入商品名称","商品名を入力してください","상품명을 입력하세요"],"單價請填":["单价请填","単価は","단가는"],"以上的數字，最多兩位小數":["以上的数字，最多两位小数","以上で小数第２位まで入力してください","이상, 소수점 두 자리까지 입력하세요"],"數量請填":["数量请填","数量は","수량은"],"到":["到","から","~"],"的整數":["的整数","までの整数です","사이의 정수로 입력하세요"],"請等待匯率查詢，或手動填入匯率":["请等待汇率查询，或手动填入汇率","レート取得を待つか手入力してください","환율 조회를 기다리거나 직접 입력하세요"],"折合新臺幣金額過大":["折合新台币金额过大","台湾ドル換算額が大きすぎます","대만 달러 환산액이 너무 큽니다"],"請檢查日期、時間、數量和金額":["请检查日期、时间、数量和金额","日付、時刻、数量、金額を確認してください","날짜, 시간, 수량, 금액을 확인하세요"],"已儲存變更":["已保存变更","変更を保存しました","변경 사항을 저장했습니다"],"已儲存至我的帳本":["已保存至我的账本","保存しました","기록을 저장했습니다"],"瀏覽":["浏览","表示 ","보기 "],"的":["的","の"," 사진 "],"張照片":["张照片","枚の写真","장"],"商品照片預覽":["商品照片预览","商品写真のプレビュー","상품 사진 미리보기"],"加入商品照片":["加入商品照片","写真を追加","사진 추가"],"加拍照片":["加拍照片","追加で撮影","추가 촬영"],"拍照":["拍照","撮影","촬영"],"從相簿追加照片":["从相册追加照片","アルバムから追加","앨범에서 추가"],"從相簿選擇":["从相册选择","アルバムから選択","앨범에서 선택"],"無法開啟相機或相簿，請再試一次":["无法开启相机或相册，请再试一次","カメラまたはアルバムを開けません","카메라 또는 앨범을 열 수 없습니다"],"手機沒有回傳照片，請重新選取":["手机没有回传照片，请重新选取","写真を選び直してください","사진을 다시 선택하세요"],"無法存取照片，請重新選取":["无法存取照片，请重新选取","写真を読み込めません。選び直してください","사진에 접근할 수 없습니다. 다시 선택하세요"],"照片太大，請換一張較小的圖片":["照片太大，请换一张较小的图片","小さい画像を選んでください","더 작은 사진을 선택하세요"],"照片無法讀取，請改選":["照片无法读取，请改选","読み込めません。別の形式を選択してください","사진을 읽을 수 없습니다. 다음 형식을 사용하세요"],"或":["或","または","또는"],"等待照片逾時，請再試一次":["等待照片逾时，请再试一次","時間切れです。再試行してください","시간이 초과되었습니다. 다시 시도하세요"],"未收到照片，請重新開啟":["未收到照片，请重新开启","写真がありません。","사진을 받지 못했습니다."],"再試":["再试","を再起動してください","을 다시 여세요"],"已加入":["已加入","追加","추가"],"張，共":["张，共","枚、計","장, 총"],"張":["张","枚","장"],"已帶入":["已带入","取得済み ","가져온 정보 "],"和":["和","と"," 및 "],"張未加入":["张未加入","枚を追加できません","장 추가 실패"],"已取消，未新增照片":["已取消，未新增照片","キャンセルしました","사진 추가 취소됨"],"正在讀取照片…":["正在读取照片…","写真を読み込み中…","사진 읽는 중…"],"拍攝時間":["拍摄时间","撮影日時","촬영 시간"],"座標":["座标","座標","좌표"],"讀取照片":["读取照片","読み込み中","사진 읽는 중"],"等待拍照結果…":["等待拍照结果…","撮影待ち…","촬영 대기 중…"],"等待選取照片…":["等待选取照片…","写真の選択待ち…","사진 선택 대기 중…"],"正在讀取照片":["正在读取照片","写真を読み込み中","사진 읽는 중"],"共":["共","計","총"],"已帶入拍攝時間":["已带入拍摄时间","撮影日時を取得しました","촬영 시간을 가져왔습니다"],"張無法讀取，請改用":["张无法读取，请改用","枚を読み込めません。対応形式","장 읽기 실패. 지원 형식"],"商品照片":["商品照片","商品写真","상품 사진"],"關閉照片":["关闭照片","写真を閉じる","사진 닫기"],"移除這張照片":["移除这张照片","この写真を削除","이 사진 삭제"],"上一張":["上一张","前の写真","이전 사진"],"下一張":["下一张","次の写真","다음 사진"],"移除這張照片？":["移除这张照片？","この写真を削除しますか？","이 사진을 삭제할까요?"],"移除":["移除","削除","삭제"],"第":["第","商品写真","상품 사진"],"張商品照片":["张商品照片","枚目","번째"],"已移除":["已移除","削除","삭제"],"已移除全部照片":["已移除全部照片","すべての写真を削除しました","사진을 모두 삭제했습니다"],"全選":["全选","すべて選択","전체 선택"],"全不選":["全不选","すべて解除","전체 해제"],"候選商品":["候选商品","候補商品","후보 상품"],"款":["款","点","개"],"清除已選":["清除已选","選択解除","선택 해제"],"件":["件","点","개"],"點商品看歷史，勾選可比價":["点商品看历史，勾选可比价","タップで履歴、選択して比較","탭하면 이력, 선택하면 비교"],"勾選":["勾选","選択","선택"],"筆":["笔","件","건"],"每":["每","単位別 ","단위별 "],"最近單價":["最近单价","最新単価","최근 단가"],"查看商品紀錄":["查看商品记录","商品記録を見る","상품 기록 보기"],"找不到商品":["找不到商品","商品が見つかりません","상품이 없습니다"],"一起比價（":["一起比价（","比較する（","비교하기 ("],"）":["）","）",")"],"選擇紀錄":["选择记录","記録を選択","기록 선택"],"價格":["价格","価格","가격"],"歷史價格折線圖":["历史价格折线图","価格推移グラフ","가격 추이 그래프"],"（新臺幣）":["（新台币）","（台湾ドル）"," (TWD)"],"切換原價":["切换原价","元の単価","원래 단가"],"原始單價":["原始单价","元の単価","원래 단가"],"規格單位不一致或不完整，以下顯示原始單價。":["规格单位不一致或不完整，以下显示原始单价。","規格が異なるか未入力のため、元の単価を表示します。","규격이 다르거나 입력되지 않아 원래 단가를 표시합니다."],"查看歷史時間":["查看历史时间","履歴の日時","이력 시간 보기"],"尚無紀錄":["尚无记录","記録なし","기록 없음"],"上次價格":["上次价格","前回価格","이전 가격"],"本次價差":["本次价差","前回との差額","가격 차이"],"持平":["持平","変化なし","변동 없음"],"便宜":["便宜","値下がり","저렴"],"貴":["贵","値上がり","비쌈"],"價格紀錄":["价格记录","価格記録","가격 기록"],"期間預算餘額，零線置中":["期间预算余额，零线置中","期間の予算残高。中央がゼロ","기간 예산 잔액, 중앙은 영점"],"近":["近","過去","최근"],"天":["天","日","일"],"本月":["本月","今月","이번 달"],"自訂":["自订","期間指定","직접 설정"],"新台幣":["新台币","台湾ドル","대만 달러"],"可在首頁為這段期間設定預算":["可在首页为这段期间设置预算","ホームでこの期間の予算を設定できます","홈에서 이 기간의 예산을 설정하세요"],"前往首頁":["前往首页","ホームへ","홈으로"],"預算餘額":["预算余额","予算残高","예산 잔액"],"綠色為剩餘預算，紅色為超支金額。":["绿色为剩余预算，红色为超支金额。","緑は残高、赤は予算超過額です。","녹색은 잔액, 빨간색은 초과액입니다."],"未設定":["未设置","未設定","미설정"],"累計支出":["累计支出","支出合計","누적 지출"],"超支金額":["超支金额","超過額","초과 금액"],"剩餘預算":["剩余预算","残り予算","남은 예산"],"按日期查看明細":["按日期查看明细","日別の明細を見る","날짜별 내역 보기"],"符合的消費紀錄":["符合的消费记录","該当する購入記録","일치하는 구매 기록"],"沒有符合的消費":["没有符合的消费","該当する購入はありません","일치하는 구매 내역이 없습니다"],"選擇期間":["选择期间","期間を選択","기간 선택"],"開始日期":["开始日期","開始日","시작일"],"結束日期":["结束日期","終了日","종료일"],"日曆":["日历","カレンダー"," 달력"],"套用期間":["套用期间","適用","기간 적용"],"請檢查起訖日期，可輸入":["请检查起讫日期，可输入","開始日と終了日を確認してください。入力例","시작일과 종료일을 확인하세요. 입력 예시"],"消費明細":["消费明细","支出明細","지출 내역"],"這段期間沒有消費":["这段期间没有消费","この期間の支出はありません","이 기간의 지출이 없습니다"],"無法匯出，請稍後再試。":["无法导出，请稍後再试。","書き出せません。再試行してください。","내보낼 수 없습니다. 다시 시도하세요."],"還原備份？":["恢复备份？","バックアップを復元しますか？","백업을 복원할까요?"],"將以備份中的":["将以备份中的","バックアップの","백업 파일의"],"筆紀錄和預算取代目前的個人帳本，建議先匯出現有資料。":["笔记录和预算取代目前的个人账本，建议先导出现有数据。","件の記録と予算で現在の家計簿を置き換えます。先に書き出してください。","건과 예산으로 현재 가계부를 교체합니다. 먼저 내보내세요."],"還原":["恢复","復元","복원"],"備份格式不正確":["备份格式不正确","バックアップの形式が正しくありません","백업 형식이 올바르지 않습니다"],"操作與備份":["操作与备份","使い方とバックアップ","사용법 및 백업"],"已還原帳本":["已恢复账本","家計簿を復元しました","가계부를 복원했습니다"],"已刪除一筆紀錄":["已删除一笔记录","記録を削除しました","기록을 삭제했습니다"],"無法開啟本機帳本，請確認裝置有足夠空間並更新":["无法开启本机账本，请确认设备有足够空间并更新","家計簿を開けません。空き容量を確認し、","가계부를 열 수 없습니다. 저장 공간을 확인하고"],"後重開。":["後重开。","を更新して再起動してください。","을 업데이트한 후 다시 여세요."],"開發者":["开发者","開発者","개발자"],"無法開啟連結，請稍後再試。":["无法开启链接，请稍後再试。","リンクを開けません","링크를 열 수 없습니다"],"舊到新":["旧到新","古い順","오래된순"],"新到舊":["新到旧","新しい順","최신순"],"依時間排序，":["依时间排序，","並び順 ","정렬 순서 "],"，點按改為":["，点按改为","、タップで変更 ",", 탭하여 변경 "],"本日預算":["本日预算","今日の予算","오늘 예산"],"天預算":["天预算","日間予算","일 예산"],"至":["至","から","~"],"，共":["，共","、計 ",", 총 "],"選擇日期，":["选择日期，","日付を選択、","날짜 선택, "],"已設預算":["已设预算","設定済み予算","설정한 예산"],"　單日":["　单日","　当日","　하루"],"　共":["　共","　計","　총"],"上個月":["上个月","前月","이전 달"],"下個月":["下个月","翌月","다음 달"],"日一二三四五六":["日一二三四五六","日月火水木金土","일월화수목금토"],"回到今天":["回到今天","今日","오늘"],"起訖日期":["起讫日期","期間指定","날짜 범위"],"點選單日，拖曳選多日":["点击单日，拖动选多日","タップで１日、ドラッグで複数日","탭해서 하루, 드래그해서 여러 날 선택"],"圓點代表有消費":["圆点代表有消费","点は購入日","점은 구매일"],"選擇日期":["选择日期","日付を選択","날짜 선택"],"儲存":["保存","保存","저장"],"請填入新臺幣金額，最多兩位小數":["请填入新台币金额，最多两位小数","台湾ドルで小数第２位まで入力してください","대만 달러로 소수점 두 자리까지 입력하세요"],"已儲存":["已保存","保存しました","저장됨"],"已清除":["已清除","解除しました","삭제됨"],"幣別":["币种","通貨","통화"],"輸入匯率":["输入汇率","レートを入力","환율 입력"],"重新查詢歷史匯率":["重新查询历史汇率","レートを再取得","환율 다시 조회"],"支出":["支出","支出","지출"],"手動匯率":["手动汇率","手動レート","직접 입력 환율"],"採用":["采用","適用日","적용일"],"當日匯率":["当日汇率","当日レート","당일 환율"],"請選擇有效日期":["请选择有效日期","有効な日付を選択してください","유효한 날짜를 선택하세요"],"日期無報價，請輸入匯率":["日期无报价，请输入汇率","レートがありません。手入力してください","환율이 없습니다. 직접 입력하세요"],"查詢歷史匯率中…":["查询历史汇率中…","レートを取得中…","환율 조회 중…"],"查詢失敗，保留原匯率":["查询失败，保留原汇率","取得失敗。元のレートを保持します","조회 실패. 기존 환율을 유지합니다"],"查無匯率，請手填或重試":["查无汇率，请手填或重试","取得できません。再試行または手入力してください","조회 실패. 다시 시도하거나 직접 입력하세요"],"快取":["缓存","保存済み","캐시"],"請填正數，最多":["请填正数，最多","正の数で小数点以下","양수를 입력하세요. 소수점 이하"],"位小數":["位小数","桁まで","자리까지"],"建議":["建议","の候補"," 추천"],"儲存失敗，請檢查可用空間":["保存失败，请检查可用空间","保存できません。空き容量を確認してください","저장할 수 없습니다. 저장 공간을 확인하세요"],"可離線記帳":["可离线记账","オフライン対応","오프라인 사용 가능"],"尚未確認離線功能":["尚未确认离线功能","オフライン機能を確認中","오프라인 기능 확인 중"],"帳本只存在目前的瀏覽器或主畫面":["账本只存在目前的浏览器或主屏幕","家計簿はこのブラウザまたはホーム画面の","가계부는 현재 브라우저 또는 홈 화면의"],"。移除":["。移除","にのみ保存されます。","에만 저장됩니다."],"、清除網站資料或換手機前，請先匯出備份。":["、清除网站数据或换手机前，请先导出备份。","の削除、サイトデータ消去、機種変更の前にバックアップしてください。","삭제, 사이트 데이터 삭제, 기기 변경 전에 백업하세요."],"無法開啟本機帳本，請允許網站儲存資料並確認空間足夠，再重新整理。":["无法开启本机账本，请允许网站保存数据并确认空间足够，再重新整理。","家計簿を開けません。保存権限と空き容量を確認し、再読み込みしてください。","가계부를 열 수 없습니다. 저장 권한과 공간을 확인한 후 새로고침하세요."],"打開分享選單":["打开分享菜单","共有メニューを開く","공유 메뉴 열기"],"在":["在","",""],"點「分享」，或先點「":["点「分享」，或先点「","で「共有」をタップするか、「","에서 공유를 탭하거나 ‘"],"」再選「分享」。":["」再选「分享」。","」から「共有」を選びます。","’에서 공유를 선택하세요."],"選「加入主畫面」":["选「添加到主屏幕」","「ホーム画面に追加」を選択","홈 화면에 추가 선택"],"向下捲動，找到加號圖示。":["向下卷动，找到加号图示。","下にスクロールしてプラス記号を探します。","아래로 스크롤하여 더하기 아이콘을 찾으세요."],"點「加入」":["点「加入」","「追加」をタップ","추가 탭"],"若有「打開為網頁":["若有「打开为网页","「","웹"],"」，請開啟。":["」，请开启。","として開く」があればオンにします。","으로 열기가 있으면 켜세요."],"開啟":["打开","で開く","에서 열기"],"選單":["菜单","メニューを開く","메뉴 열기"],"用":["用","",""],"開啟本頁，點右上角的「":["开启本页，点右上角的「","でこのページを開き、右上の「","에서 이 페이지를 열고 오른쪽 위의 ‘"],"」。":["」。","」をタップします。","’를 탭하세요."],"部分手機會顯示「安裝應用程式」。":["部分手机会显示「安装应用程式」。","機種によっては「アプリをインストール」と表示されます。","일부 기기에서는 앱 설치로 표시됩니다."],"確認安裝":["确认安装","インストールを確定","설치 확인"],"點「安裝」或「新增」，再從主畫面開啟。":["点「安装」或「新增」，再从主屏幕开启。","「インストール」か「追加」をタップし、ホーム画面から開きます。","설치 또는 추가를 탭한 후 홈 화면에서 여세요."],"加入":["加入","追加","추가"],"安裝":["安装","インストール","설치"],"已從主畫面開啟":["已从主屏幕开启","ホーム画面から起動中","홈 화면에서 실행 중"],"加入主畫面":["添加到主屏幕","ホーム画面に追加","홈 화면에 추가"],"　":["　","　","　"],"若清單沒有此選項，請在底部點「編輯動作」加入。從主畫面開啟":["若清单没有此选项，请在底部点「编辑动作」加入。从主屏幕开启","項目がなければ「アクションを編集」で追加します。ホーム画面の","항목이 없으면 동작 편집에서 추가하세요. 홈 화면에서"],"即可開始使用。":["即可开始使用。","を開いてください。","를 여세요."],"請先在":["请先在","",""],"複製網址，貼到":["复制网址，贴到","リンクをコピーし、","링크를 복사하여"],"網址列。":["网址列。","のアドレス欄に貼り付けてください。","주소창에 붙여넣으세요."],"複製網址":["复制网址","リンクをコピー","링크 복사"],"網頁網址":["网页网址","サイトのアドレス","웹 주소"],"網址":["网址","リンク","링크"],"用手機掃描":["用手机扫描","スマホでスキャン","휴대폰으로 스캔"],"在手機上開啟此頁":["在手机上开启此页","スマホでこのページを開く","휴대폰에서 이 페이지 열기"],"關閉引導":["关闭引导","ガイドを閉じる","안내 닫기"],"手機系統":["手机系统","端末の種類","휴대폰 종류"],"找不到「加入主畫面」？":["找不到「添加到主屏幕」？","「ホーム画面に追加」がない場合","홈 화면에 추가가 없나요?"],"捲到分享選單最底部，點「編輯動作」，再點「加入主畫面」旁的加號。":["卷到分享菜单最底部，点「编辑动作」，再点「添加到主屏幕」旁的加号。","共有メニューの一番下で「アクションを編集」をタップし、「ホーム画面に追加」の横のプラスをタップします。","공유 메뉴 하단에서 동작 편집을 탭하고 홈 화면에 추가 옆의 더하기를 탭하세요."],"加入後，請從主畫面開啟再記帳。":["加入後，请从主屏幕开启再记账。","追加後はホーム画面から起動して記録してください。","추가한 후 홈 화면에서 열어 기록하세요."],"瀏覽器和主畫面的帳本可能分開儲存。":["浏览器和主屏幕的账本可能分开保存。","ブラウザとは別に保存される場合があります。","브라우저와 홈 화면의 기록은 별도로 저장될 수 있습니다."],"先使用網頁版":["先使用网页版","ウェブ版を使う","웹 버전 사용"],"返回帳本":["返回账本","家計簿に戻る","가계부로 돌아가기"],"已複製網址":["已复制网址","コピーしました","링크 복사됨"],"請長按複製下方網址":["请长按复制下方网址","下のリンクを長押ししてコピー","아래 링크를 길게 눌러 복사"],"從地圖選擇地點":["从地图选择地点","地図から選択","지도에서 선택"],"移除座標":["移除座标","ピンを削除","핀 삭제"],"補充地名":["补充地名","場所の名前","장소 이름"],"選擇地點":["选择地点","場所を選択","장소 선택"],"點選地圖或拖曳，讓圖釘對準地點。":["点击地图或拖动，让图钉对准地点。","地図をタップまたはドラッグしてピンを合わせます。","지도를 탭하거나 드래그해서 핀 위치를 맞추세요."],"地圖，方向鍵移動，正負鍵縮放":["地图，方向键移动，正负键缩放","地図。矢印で移動、プラスとマイナスで拡大縮小","지도. 방향키로 이동, 더하기와 빼기로 확대 및 축소"],"定位":["定位","現在地","내 위치"],"放大":["放大","拡大","확대"],"縮小":["缩小","縮小","축소"],"地圖載入失敗，點此重試":["地图加载失败，点此重试","読み込めません。タップで再試行","지도 로드 실패. 탭해서 재시도"],"使用此地點":["使用此地点","ここに決定","이 위치 사용"],"無法定位，可拖曳地圖或手動輸入地點。":["无法定位，可拖动地图或手动输入地点。","現在地を取得できません。地図を動かすか手入力してください。","위치를 찾을 수 없습니다. 지도를 움직이거나 직접 입력하세요."],"定位中…":["定位中…","現在地を取得中…","위치 확인 중…"],"語言與幣別":["语言与币种","言語と通貨","언어 및 통화"],"顯示語言":["显示语言","表示言語","표시 언어"],"預設輸入幣別":["默认输入币种","新規記録の通貨","새 기록의 기본 통화"],"儲存設定":["保存设置","設定を保存","설정 저장"],"無法儲存設定，請確認儲存權限":["无法保存设置，请确认保存权限","設定を保存できません。権限を確認してください","설정을 저장할 수 없습니다. 저장 권한을 확인하세요."],"已儲存設定":["已保存设置","設定を保存しました","설정을 저장했습니다"],"切換語言會帶入建議幣別，也可以自行更改。":["切换语言会带入建议币种，也可以自行更改。","言語に合わせて通貨が変わります。個別に変更できます。","언어를 바꾸면 추천 통화가 적용됩니다. 통화는 따로 바꿀 수 있습니다."],"僅套用於新紀錄，預算、支出與比價以新臺幣結算。":["仅套用於新记录，预算、支出与比价以新台币结算。","新規記録に適用します。予算、支出、比較は台湾ドル表示です。","새 기록에만 적용됩니다. 예산, 지출, 가격 비교는 대만 달러 기준입니다."],"，請先匯出備份。":["，请先导出备份。","の前にバックアップしてください。"," 전에 내보내세요."],"請先在 Safari 開啟":["请先在 Safari 打开","先にSafariで開く","먼저 Safari에서 열기"],"若有「打開為網頁 App」，請開啟。":["如果看到“作为网页 App 打开”，请开启。","「Webアプリとして開く」があればオンにします。","‘웹 앱으로 열기’가 보이면 켜세요."],"開啟 Chrome 選單":["打开 Chrome 菜单","Chrome メニューを開く","Chrome 메뉴 열기"]},psHelp=[[["語言與幣別","Language & currency","语言与币种","言語と通貨","언어 및 통화"],["切換語言會帶入建議幣別","Language sets the suggested currency","切换语言会带入建议币种","言語に応じて通貨を自動選択","언어에 따라 추천 통화 선택"],["可單獨切換幣別","Change currency independently","可单独切换币种","通貨は個別に変更可能","통화만 따로 변경 가능"],["預算、支出與比價跟著切換","Budgets, spending and prices use this currency","预算、支出与比价同步切换","予算・支出・価格に反映","예산·지출·가격에 적용"],["點「儲存設定」套用","Tap Save to apply","点“保存设置”应用","保存で設定を適用","저장으로 적용"]],[["新增與編輯","Add & edit","新增与编辑","追加と編集","추가 및 편집"],["點「＋」新增紀錄","Tap + to add an entry","点“＋”新增记录","＋で記録を追加","＋로 기록 추가"],["每列一項，按＋新增、按−移除，數量直接輸入","One item per row. Use + or − and type the quantity.","每行一项，按＋新增、按−移除，直接输入数量","1行に1品。＋で追加、−で削除し、数量を入力","한 줄에 한 품목씩 ＋로 추가, −로 삭제하고 수량 입력"],["勾選「已購買」才計入支出","Only bought items count as spending","勾选“已购买”才计入支出","購入済みのみ支出に算入","구매한 항목만 지출에 포함"],["輸入關鍵字後左右滑動查看建議","Type a keyword and swipe through suggestions","输入关键词后左右滑动查看建议","入力後にスワイプして候補を確認","검색어 입력 후 좌우로 밀어 추천 확인"],["點鉛筆編輯","Tap the pencil to edit","点铅笔编辑","鉛筆で編集","연필로 수정"],["長按商品複製或刪除","Hold an item to copy or delete","长按商品复制或删除","長押しでコピー・削除","길게 눌러 복사 또는 삭제"]],[["照片與地點","Photos & location","照片与地点","写真と場所","사진 및 장소"],["左側拍照，右側選相簿","Camera on the left, gallery on the right","左侧拍照，右侧选相册","左はカメラ、右はアルバム","왼쪽은 카메라, 오른쪽은 앨범"],["點組圖後左右滑動看單張","Tap a collage and swipe through photos","点组图后左右滑动看单张","写真をタップしてスワイプで切り替え","모음을 탭하고 좌우로 사진 보기"],["移除照片後按「儲存紀錄」","Save the entry after removing photos","移除照片后保存记录","写真を削除したら記録を保存","사진 삭제 후 기록 저장"],["照片可帶入拍攝時間與座標","Photos can supply time and coordinates","照片可带入拍摄时间和坐标","写真から撮影日時と座標を取得可能","사진에서 촬영 시간과 좌표 가져오기"],["日期和時間可分開修改","Edit the date and time separately","日期和时间可分开修改","日付と時刻は別々に変更可能","날짜와 시간은 따로 수정 가능"],["輸入地名或點地圖選點","Type a place or pick it on the map","输入地名或点地图选点","地名を入力するか地図で選択","장소를 입력하거나 지도에서 선택"],["點「定位」才會要求位置權限","Only Locate requests location access","点“定位”才会请求位置权限","現在地を押した時だけ位置情報を要求","현재 위치 선택 시에만 권한 요청"],["點地圖或定位，查看附近商家","Tap the map or locate yourself to see stores","点地图或定位，查看附近商家","地図か現在地をタップして周辺のお店を表示","지도나 현재 위치를 눌러 주변 매장 보기"],["點編號或店名，再點「使用此商家」","Tap a pin or name, then Use store","点编号或店名，再点「使用此商家」","番号か店名をタップし、この店を選択","번호 또는 이름을 누른 뒤 매장 선택"],["貼上含店名的商家分享連結","Paste a map link with the store name","粘贴含店名的分享链接","店名付きの共有リンクを貼り付け","매장명이 포함된 링크 붙여넣기"]],[["日期與預算","Dates & budgets","日期与预算","日付と予算","날짜 및 예산"],["首頁向右滑到記帳，向左滑到比價","On Home, swipe right for Budget or left for Compare","首页向右滑到记账，向左滑到比价","ホームで右にスワイプして家計簿、左で価格比較","홈에서 오른쪽으로 밀면 가계부, 왼쪽으로 밀면 가격 비교"],["點日期選單日","Tap a day to select it","点日期选单日","日付をタップして選択","날짜를 탭해 선택"],["拖曳選多日","Drag across dates","拖动选多日","ドラッグで期間を選択","드래그해 기간 선택"],["點年份切換年份","Tap the year to change it","点年份切换年份","年をタップして変更","연도를 탭해 변경"],["點「起訖日期」手動輸入","Enter dates under Date range","点“起止日期”手动输入","日付範囲から手入力","기간에서 날짜 직접 입력"],["拖到月份箭頭稍停可跨月","Pause on a month arrow to drag across months","拖到月份箭头稍停可跨月","月の矢印で一時停止して別の月へ","월 화살표에 잠시 멈춰 다른 달로 이동"],["點 × 或日曆外側關閉","Tap × or outside to close","点 × 或日历外侧关闭","× またはカレンダー外で閉じる","× 또는 달력 바깥을 탭해 닫기"],["點首頁錢袋或記帳的「期間預算」，輸入金額後按 ✓","Enter an amount in the Home money bag or Budget field, then tap ✓","点首页钱袋或记账的「期间预算」，输入金额后按 ✓","ホームの袋か家計簿の期間予算に金額を入力し、✓ で保存","홈의 돈주머니나 가계부의 기간 예산에 금액을 입력하고 ✓로 저장"],["選好日期後點左邊的錢袋，輸入預算後按 ✓","Select dates, tap the bag on the left, enter a budget and tap ✓","选好日期后点左边的钱袋，输入预算后按 ✓","期間を選び、左の袋を押して予算を入力し ✓ で保存","날짜 선택 후 왼쪽 돈주머니에서 예산 입력 후 ✓"],["清空金額後按 ✓ 移除預算","Clear the amount and tap ✓ to remove","清空金额后按 ✓ 移除预算","金額を消して ✓ で予算を削除","금액을 지우고 ✓로 예산 삭제"],["單日和多日預算分開儲存","Daily and range budgets are separate","单日和多日预算分开保存","単日と期間の予算は別に保存","하루 예산과 기간 예산은 따로 저장"],["點日曆下方的錢袋查看已設預算","Tap the bag in the calendar to see saved budgets","点日历下方的钱袋查看已设预算","カレンダー下の袋で設定済みの予算を確認","달력 아래 돈주머니를 눌러 설정한 예산 보기"],["長按清單中的預算，確認後刪除","Hold a saved budget and confirm to delete it","长按列表中的预算，确认后删除","保存済みの予算を長押しして削除を確認","저장한 예산을 길게 누른 후 삭제 확인"],["一日一柱，點長條看當天消費，超過 7 天用箭頭翻頁","Tap a bar for that day’s purchases. Use the arrows for longer periods.","一天一柱，点按查看当天消费，超过 7 天用箭头翻页","棒をタップして当日の支出を確認。7日を超える期間は矢印で移動","막대를 누르면 당일 지출이 표시됩니다. 7일이 넘으면 화살표로 이동하세요."],["虛線框表示可用預算，綠色表示實支，白線分隔每筆消費","Dashed outlines show available funds. Green shows spending. White lines separate purchases.","虚线框表示可用预算，绿色表示实支，白线分隔每笔消费","破線枠は利用可能な予算、緑は支出、白線は会計ごとの区切り","점선은 사용 가능한 예산, 녹색은 지출을 표시하며 흰 선은 결제 건을 구분합니다"],["零線下方的紅色代表超支金額","Red below zero shows overspending","零线下方的红色代表超支金额","ゼロ線より下の赤は予算超過額","0선 아래의 빨간색은 초과 지출액"],["金色短線表示當天有預算","Gold bar marks a budgeted day","金色短线表示当天有预算","金色の線は予算のある日","금색 선은 예산이 있는 날"],["本週從週一到週日","The week runs from Monday to Sunday","本周从周一到周日","今週は月曜から日曜まで","이번 주는 월요일부터 일요일까지"],["點餘額查看收支圖","Tap the balance to see the chart","点余额查看收支图","残高をタップしてグラフを表示","잔액을 탭해 차트 보기"]],[["搜尋與比價","Search & compare","搜索与比价","検索と比較","검색 및 가격 비교"],["在「比價」搜尋商品或篩選購買狀態","Search or filter by purchase status in Compare","在「比价」搜索商品或筛选购买状态","価格比較で検索・購入状況の絞り込み","가격 비교에서 검색하거나 구매 여부로 필터링"],["點「新到舊」或「舊到新」切換排序","Tap Newest or Oldest to reverse the order","点“新到旧”或“旧到新”切换排序","新しい順と古い順を切り替え","최신순과 오래된순 전환"],["點鉛筆編輯該筆紀錄","Tap the pencil to edit an entry","点铅笔编辑该条记录","鉛筆で記録を編集","연필로 기록 수정"],["同名、同規格的紀錄會一起勾選","Matching names and sizes are selected together","同名、同规格的记录会一起勾选","商品名と規格が同じ記録は一緒に選択","이름과 규격이 같으면 함께 선택"],["點商品查看價格走勢","Tap an item for its price history","点商品查看价格走势","商品をタップして価格推移を表示","상품을 탭해 가격 추이 보기"],["勾選商品後點「一起比價」","Select items and tap Compare","勾选商品后点“一起比价”","商品を選んで比較をタップ","상품 선택 후 비교 탭"],["再點一次「全選」取消全選","Tap Select all again to clear","再点一次“全选”取消全选","全選択を再度タップして解除","전체 선택을 다시 탭해 해제"],["填寫規格以換算單價，例如 936 mL","Enter a size such as 936 mL for unit pricing","填写规格换算单价，例如 936 mL","単価換算には 936 mL などの規格を入力","단가 환산 시 936 mL 등 규격 입력"],["點圖表或圖例標題看提示","Tap the chart or legend title for tips","点图表或图例标题查看提示","グラフや凡例の見出しでヒントを表示","차트나 범례 제목을 탭해 도움말 보기"]],[["比價圖","Price chart","比价图","価格グラフ","가격 차트"],["雙指橫向縮放日期","Pinch horizontally for dates","双指横向缩放日期","横にピンチで日付を拡大縮小","두 손가락으로 가로 조절 시 날짜 확대·축소"],["雙指縱向縮放價格","Pinch vertically for prices","双指纵向缩放价格","縦にピンチで価格を拡大縮小","두 손가락으로 세로 조절 시 가격 확대·축소"],["斜向縮放兩軸","Pinch diagonally for both axes","斜向缩放两轴","斜めにピンチで両軸を拡大縮小","대각선으로 두 축 조절"],["以高亮點為縮放中心","Zoom around highlighted points","以高亮点为缩放中心","強調した点を中心に拡大縮小","강조한 점을 중심으로 확대"],["單指拖曳平移","Drag with one finger to pan","单指拖动平移","1本指でドラッグして移動","한 손가락으로 이동"],["點兩下重設","Double-tap to reset","双击重置","ダブルタップでリセット","두 번 탭해 초기화"],["規格不一或缺漏時顯示原始單價","Missing or mixed units show original prices","规格不一或缺失时显示原始单价","単位が異なる場合や不明な場合は元の単価を表示","단위가 다르거나 없으면 원래 단가 표시"]],[["商品圖例","Legend","商品图例","凡例","범례"],["點選高亮，可複選","Tap to highlight one or more items","点选高亮，可多选","タップで強調、複数選択可","탭하여 강조, 여러 항목 선택 가능"],["長按後拖曳排序","Hold and drag to reorder","长按后拖动排序","長押ししてドラッグで並べ替え","길게 눌러 드래그로 순서 변경"],["右滑隱藏","Swipe right to hide","右滑隐藏","右スワイプで非表示","오른쪽으로 밀어 숨기기"],["左滑恢復","Swipe left to show","左滑恢复","左スワイプで再表示","왼쪽으로 밀어 다시 표시"]],[["外幣與匯率","Exchange rates","外币与汇率","外貨と為替レート","외화 및 환율"],["在商品清單上方點「幣別」旁的代碼，整筆共用","Choose the currency above the items for the whole purchase","在商品清单上方选择整笔共用的币种","商品一覧の上で購入全体の通貨を選択","상품 목록 위에서 결제 통화를 선택하세요"],["點「單價」可手動修改匯率","Tap Unit price to edit the rate","点「单价」可手动修改汇率","単価をタップしてレートを編集","단가를 눌러 환율 수정"],["點重整重新查詢匯率","Tap refresh to look up the rate again","点刷新重新查询汇率","更新ボタンでレートを再取得","새로고침으로 환율 다시 조회"],["依消費日查詢 Frankfurter 匯率","Look up the purchase date on Frankfurter","按消费日查询 Frankfurter 汇率","購入日のレートを Frankfurter で取得","Frankfurter에서 구매일 환율 조회"],["當日無報價時取前 10 天內最近匯率","If unavailable, use the latest rate in the prior 10 days","当日无报价时使用前 10 天内最近汇率","当日分がなければ過去10日間の最新値を使用","당일 환율이 없으면 이전 10일 중 최신 값 사용"],["僅傳送幣別與日期範圍","Only currency and date range are sent","仅发送币种和日期范围","送信するのは通貨と期間のみ","통화와 기간만 전송"],["保留原幣金額、匯率與換算結果","Original amount, rate and conversion are saved","保留原币金额、汇率和换算结果","元の金額・レート・換算結果を保存","원래 금액·환율·환산 결과 저장"],["離線時沿用快取或顯示原幣","Offline, use cached rates or original amounts","离线时使用缓存或显示原币","オフライン時は保存レートまたは元の通貨で表示","오프라인에서는 저장 환율 또는 원래 통화로 표시"],["期間預算依首日匯率換算","Budget conversion uses the start date","期间预算按首日汇率换算","予算には初日のレートを使用","예산에는 첫날 환율 적용"],["未來日期暫用今日匯率","Future dates use today’s rate for now","未来日期暂用今日汇率","未来の日付には当日のレートを仮適用","미래 날짜에는 오늘 환율 임시 적용"]],[["備份與還原","Backup & restore","备份与恢复","バックアップと復元","백업 및 복원"],["換機、移除 App 或清除資料前先備份","Back up before switching phones, uninstalling or clearing data","换机、卸载应用或清除数据前先备份","機種変更・削除・データ消去の前にバックアップ","기기 변경·앱 삭제·데이터 삭제 전 백업"],["點「⋯」選「匯出我的帳本」","Open ⋯ and select Export ledger","点“⋯”选择“导出我的账本”","⋯ から帳簿を書き出す","⋯에서 장부 내보내기 선택"],["備份含照片、地點與帳目","Backups contain photos, places and entries","备份含照片、地点和账目","バックアップには写真・場所・記録を含む","백업에 사진·장소·기록 포함"],["備份請存放在私人資料夾","Store backups in a private folder","备份请存放在私人文件夹","非公開フォルダに保存","개인 폴더에 보관"],["點「⋯」選「從備份還原」","Open ⋯ and select Restore backup","点“⋯”选择“从备份还原”","⋯ からバックアップを復元","⋯에서 백업 복원 선택"],["還原會取代目前帳本，請先備份","Back up first. Restoring replaces this ledger.","还原会替换当前账本，请先备份","復元で上書きされるため先にバックアップ","복원 시 기존 장부를 덮어쓰므로 먼저 백업"]]];
// Preferences are scoped like the ledger, but do not travel with exported financial records.
const preferencesKey='price-slider.defaults.v1:'+(typeof location==='undefined'?'':new URL('./',location.href).pathname);
const languageOptions=[
 ['zh-Hant-TW','繁體中文','TWD'],['en','English','USD'],['zh-Hans','简体中文','CNY'],['ja','日本語','JPY'],['ko','한국어','KRW']
];
const languageIndex=language=>Math.max(0,languageOptions.findIndex(row=>row[0]===language));
function readPreferences(){
 let stored;
 try{stored=JSON.parse(localStorage.getItem(preferencesKey))}catch{}
 const [language,,fallback]=languageOptions[languageIndex(stored?.language)];
 return {language,currency:Object.keys(currencyNames).includes(stored?.currency)?stored.currency:fallback};
}
let preferences=readPreferences();
const english=()=>preferences.language==='en';
function translate(language,zh,en){
 const index=languageIndex(language);
 if(index===0)return zh;
 if(index===1)return en;
 const exact=psTranslations[zh];
 if(Array.isArray(exact))return exact[index-2];
 return zh.replace(/[\u3400-\u9fff\uff00-\uffef\u3000-\u303f…]+/g,key=>psTranslations[key]?.[index-2]??key)
}
const ui=(zh,en)=>translate(preferences.language,zh,en);
const monthLabel=m=>new Date(m+'-01T12:00').toLocaleString('en-US',{month:'long',year:'numeric'});
const displayUnit=u=>({
 '公斤':['公斤','kg','公斤','kg','kg'],'公升':['公升','L','升','L','L'],'件':['件','item','件','点','개'],
 '顆':['顆','piece','颗','個','개'],'個':['個','piece','个','個','개'],'包':['包','pack','包','袋','팩'],
 '瓶':['瓶','bottle','瓶','本','병'],'片':['片','slice','片','枚','장'],'份':['份','portion','份','食','인분'],
 '罐':['罐','can','罐','缶','캔'],'枚':['枚','piece','枚','枚','개']
}[u]?.[languageIndex(preferences.language)]||u);
const isPoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
function unitLabel(u,kind){
 const name=displayUnit(u);
 switch(preferences.language){
  case 'ja':return name+'あたり'+(kind==='compare'?'で比較':'');
  case 'ko':return name+'당'+(kind==='compare'?' 비교':kind==='price'?' 가격':'');
  case 'en':return 'Per '+name;
  default:return '每'+name+(kind==='compare'?ui('比價','Compare'):kind==='price'?ui('價格','Price'):'');
 }
}
const currencyFormatters=new Map();
function currencyName(k,v,lang=preferences.language){
 if(lang==='zh-Hant-TW')return v;
 try{
  if(!currencyFormatters.has(lang))currencyFormatters.set(lang,new Intl.DisplayNames([lang],{type:'currency'}));
  return currencyFormatters.get(lang).of(k)
 }catch{return k}
}
function setPageLanguage(){
 document.documentElement.lang=preferences.language;
 document.title=ui('PRICE SLIDER · 比價記帳本','Price Slider · Price tracker');
}
if(typeof document!=='undefined' && document.documentElement)setPageLanguage();
if(typeof icons!=='undefined')Object.assign(icons,{
 GlobePS:'<circle cx="12" cy="12" r="9.3"/><ellipse cx="12" cy="12" rx="4.15" ry="9.3"/><path d="M3 12h18"/>',
 MapPS:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>',
 LocatePS:'<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3"/>',
 PinPS:'<path fill="currentColor" d="M12 22C10 19 4 13 4 9a8 8 0 1 1 16 0c0 4-6 10-8 13Z"/><circle cx="12" cy="9" r="3" fill="#fff" stroke="none"/>'
});
function guideLines(...keys){return keys.map(key=>psTips[key][languageIndex(preferences.language)])}
function bulletList(items,classes=''){
 return '<ul class="briefTips '+classes+'">'+items.map(item=>'<li>'+esc(item)+'</li>').join('')+'</ul>'
}
function preferencesBox(){
 const draft=app.querySelector('.dayBudget.dirty');
 box(ui('語言與幣別','Language & currency'),
 '<form id="preferences"><label class="field"><span id="languageCaption"></span>'+
 '<select name="language">'+languageOptions.map(([id,label])=>'<option lang="'+id+'" value="'+id+'">'+label+'</option>').join('')+'</select></label>'+
 '<label class="field"><span id="currencyCaption"></span><select name="currency"></select></label>'+
 '<div class="hint" id="currencyHint"></div>'+
 '<div class="actions">'+button('close',ui('取消','Cancel'),'muted')+'<button type="submit" class="save"></button></div></form>','prefsDialog');
 const form=$('#preferences'),f=form.elements;
 function previewLanguage(currency){
  const lang=f.language.value,t=(zh,en)=>translate(lang,zh,en);
  form.lang=lang;
  $('#dlgTitle').textContent=t('語言與幣別','Language & currency');
  $('#languageCaption').textContent=t('顯示語言','Language');
  $('#currencyCaption').textContent=['預設與顯示幣別','Default and display currency','默认与显示币种','既定の通貨と表示通貨','기본 및 표시 통화'][languageIndex(lang)];
  f.currency.replaceChildren(...Object.entries(currencyNames).map(([k,v])=>new Option(k+' · '+currencyName(k,v,lang),k)));
  f.currency.value=currency;
  $('#currencyHint').innerHTML=bulletList(['currency','override','twd'].map(k=>psTips[k][languageIndex(lang)]));
  form.querySelector('.muted').textContent=t('取消','Cancel');
  form.querySelector('.save').textContent=t('儲存設定','Save');
  const close=modal.querySelector('.dlgtitle button');
  close.title=t('關閉','Close'); close.setAttribute('aria-label',close.title);
 }
 f.language.value=preferences.language;previewLanguage(preferences.currency);
 f.language.onchange=()=>previewLanguage(languageOptions[languageIndex(f.language.value)][2]);
 form.onsubmit=e=>{
  e.preventDefault();
  const next={language:f.language.value,currency:f.currency.value};
  try{localStorage.setItem(preferencesKey,JSON.stringify(next))}catch{return notice(ui('無法儲存設定，請確認儲存權限','Allow storage to save settings.'))}
  const changed=preferences.currency!==next.currency;if(changed){pendingBudget=null;quoteQueue.clear()}preferences=next;setPageLanguage();closeBox();render(false);
  if(draft&&!changed){
   const budget=app.querySelector('.dayBudget');
   if(budget&&budget.dataset.day===draft.dataset.day){
    budget.elements.dayAmount.value=draft.elements.dayAmount.value;
    budget.elements.dayAmount.dispatchEvent(new Event('input',{bubbles:true}));
   }
  }
  notice(ui('已儲存設定','Settings saved'));
 };
}
function showUsage(){
 const i=languageIndex(preferences.language);
 const list=psHelp.map(([title,...items])=>'<section><h3>'+esc(title[i])+'</h3><ul>'+items.map(row=>'<li>'+esc(row[i])+'</li>').join('')+'</ul></section>').join('');
 box(ui('操作與備份說明','Help & backups'),'<div class="usageList">'+list+'</div>'+(typeof installManual==='function'?installManual():''),'usageDialog')
}
