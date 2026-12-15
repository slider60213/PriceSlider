'use strict';
const pad=n=>String(n).padStart(2,'0');
const day=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const now=()=>{const d=new Date();return day(d)+'T'+pad(d.getHours())+':'+pad(d.getMinutes())};
const plus=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return day(d)};
const today=()=>day(new Date());
function period(p){
 const t=today(), m=t.slice(0,8)+'01';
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
const total=r=>r.fx?twdCents(r.fx.original,r.qty,r.fx.rate):r.price*r.qty;
const sum=rs=>rs.reduce((n,r)=>n+total(r),0);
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
function buckets(rows,a,b){
 const days=Math.round((Date.parse(b)-Date.parse(a))/86400000)+1;
 const span=Math.ceil(days/(days>7?10:7)),out=[];
 for(let i=0;i<days;i+=span){const start=plus(a,i),end=plus(a,Math.min(i+span-1,days-1));out.push({start,end,value:sum(rows.filter(r=>r.at.slice(0,10)>=start&&r.at.slice(0,10)<=end))})}
 return out
}
function cents(s){return /^\d{1,8}(\.\d{1,2})?$/.test(s)?Math.round(Number(s)*100):NaN}
function validDay(s){return typeof s==='string'&&/^[1-9]\d{3}-\d\d-\d\d$/.test(s)&&day(new Date(s+'T12:00'))===s}
function validBackup(d){
 const validPicture=p=>text(p,5000000)&&(!p||/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(p));
 const text=(s,n)=>typeof s==='string'&&s.length<=n;
 return d?.format==='price-day-1'&&Array.isArray(d.records)&&new Set(d.records.map(r=>r.id)).size===d.records.length&&
 d.records.every(r=>text(r.id,60)&&/^[a-z0-9-]+$/.test(r.id)&&text(r.name,80)&&r.name.trim()&&text(r.shop,80)&&text(r.spec,60)&&text(r.place,160)&&text(r.note,1000)&&typeof r.bought==='boolean'&&Number.isInteger(r.price)&&r.price>=0&&r.price<1e10&&Number.isInteger(r.qty)&&r.qty>0&&r.qty<=9999&&text(r.at,16)&&validDay(r.at.slice(0,10))&&(r.at.length===10||/T([01]\d|2[0-3]):[0-5]\d$/.test(r.at))&&validFx(r)&&validPicture(r.photo)&&(!Object.prototype.hasOwnProperty.call(r,'extraPhotos')||(Array.isArray(r.extraPhotos)&&(!r.extraPhotos.length||!!r.photo)&&r.extraPhotos.every(p=>!!p&&validPicture(p)))))&&d.budgets&&typeof d.budgets==='object'&&!Array.isArray(d.budgets)&&Object.entries(d.budgets).every(([k,v])=>k.length===21&&k[10]==='/'&&validDay(k.slice(0,10))&&validDay(k.slice(11))&&k.slice(0,10)<=k.slice(11)&&Number.isInteger(v)&&v>=0&&v<1e10)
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
 const [start,end]=key.split('/'),amount=book.budgets[key],spent=ledger(book.records,start,end).spent;
 return {key,start,end,amount,spent,left:amount-spent}
}

function balances(rs,from,to,budget){let left=budget??0;return buckets(rs,from,to).map(b=>({...b,balance:left-=b.value}))}


