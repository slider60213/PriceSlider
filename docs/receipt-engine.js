'use strict';
// Work locally. The reader's WebAssembly binary is always loaded beside the app.
const invoiceEngine=(()=>{
 let ready;
 async function load(){
  if(typeof ZXingWASM==='undefined')importScripts('zxing-reader.js');
  const asset=new URL('zxing_reader.wasm',self.location.href);
  const res=await fetch(asset,{credentials:'same-origin',redirect:'error'});
  if(!res.ok)throw Error('No local reader');
  const wasmBinary=new Uint8Array(await res.arrayBuffer());
  if(wasmBinary.byteLength!==958792)throw Error('Incomplete local reader');
  await ZXingWASM.prepareZXingModule({overrides:{wasmBinary,locateFile:()=>asset.href},fireImmediately:true});
 }
 async function decode(image,denoise=false){
  await (ready??=load());
  const matches=await ZXingWASM.readBarcodes(image,{formats:['QRCode'],tryHarder:true,tryRotate:true,tryInvert:true,tryDownscale:true,tryDenoise:denoise,maxNumberOfSymbols:5,returnErrors:false});
  return [...new Set(matches.filter(m=>m.isValid&&m.bytes.length&&m.bytes.length<=9000).map(m=>String.fromCharCode(...m.bytes)))];
 }
 if(typeof document==='undefined'){
  self.onmessage=async e=>{
   try{
    const {data,width,height,denoise}=e.data;
    self.postMessage({codes:await decode(new ImageData(data,width,height),denoise)});
   }catch{self.postMessage({error:true})}
  };
  return;
 }
 // Read one frame at a time. Drop the worker on close so it retains no receipt image.
 function session(){
  let worker=null,rejectFrame=null,closed=false,local=false;
  function release(){
   const reject=rejectFrame;rejectFrame=null;
   worker?.terminate();worker=null;reject?.(Error('closed'));
  }
  async function read(ctx,denoise=false){
   if(closed)return [];
   const pixels=()=>ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height);
   if(!local)try{
    worker??=new Worker('receipt-engine.js');
    const {data,width,height}=pixels();
    return await new Promise((ok,no)=>{
     const timeout=setTimeout(()=>rejectFrame?.(Error('slow reader')),3500);
     rejectFrame=err=>{clearTimeout(timeout);no(err)};
     worker.onerror=e=>{e.preventDefault();rejectFrame?.(Error('no worker'))};
     worker.onmessage=e=>{
      clearTimeout(timeout);rejectFrame=null;
      if(e.data.error)no(Error('no module'));else ok(e.data.codes);
     };
     try{worker.postMessage({data,width,height,denoise},[data.buffer])}catch(e){rejectFrame(e)}
    });
   }catch{local=true;release()}
   if(closed)return [];
   try{return await decode(pixels(),denoise)}catch{return null}
  }
  return {read,close(){closed=true;release()},get local(){return local}};
 }
 return {session,decode};
})();