const READ_TIMEOUT=15000;
const MAX_BYTES=16*1024*1024;

function failure(message,name='PhotoError'){
  const error=new Error(message);error.name=name;return error;
}

function read(file,method){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    const finish=(error,value)=>{clearTimeout(timer);reader.onload=reader.onerror=reader.onabort=null;error?reject(error):resolve(value);};
    const timer=setTimeout(()=>{finish(failure('读取照片超时，请重新选择一张本机照片','TimeoutError'));try{reader.abort();}catch{}},READ_TIMEOUT);
    reader.onload=()=>finish(null,reader.result);
    reader.onerror=()=>finish(reader.error||failure('无法读取所选照片，请重新选择'));
    reader.onabort=()=>finish(failure('照片读取已中断，请重新选择','AbortError'));
    try{reader[method](file);}catch(error){finish(error);}
  });
}

function formatOf(buffer){
  const bytes=new Uint8Array(buffer),text=String.fromCharCode(...bytes);
  if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
  if(bytes[0]===137&&text.slice(1,4)==='PNG'&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10)return 'image/png';
  if(text.startsWith('RIFF')&&text.slice(8,12)==='WEBP')return 'image/webp';
  if(/^GIF8[79]a/.test(text))return 'image/gif';
  if(text.startsWith('BM'))return 'image/bmp';
  if(text.slice(4,8)==='ftyp'){
    if(/avif|avis/.test(text.slice(8)))return 'image/avif';
    if(/heic|heix|hevc|hevx|mif1|msf1/.test(text.slice(8)))return 'image/heic';
  }
  throw failure('这不是可识别的照片，请使用 JPG、PNG 或 WebP');
}

function decode(data,type){
  return new Promise((resolve,reject)=>{
    const image=new Image();
    const finish=(error)=>{clearTimeout(timer);image.onload=image.onerror=null;error?reject(error):resolve(image);};
    const timer=setTimeout(()=>finish(failure('照片解码超时，请换一张照片再试','TimeoutError')),READ_TIMEOUT);
    image.onload=()=>finish(image.naturalWidth&&image.naturalHeight?null:failure('照片尺寸无效，请换一张照片'));
    image.onerror=()=>finish(failure(type==='image/heic'?'当前浏览器无法读取 HEIC 照片，请转成 JPG 后添加':'无法解码这张照片，请换一张 JPG 或 PNG'));
    image.src=data;
  });
}

async function compressPhoto(file,onStage){
  if(!file.size)throw failure('没有读到照片内容，请重新选择一张本机照片');
  if(file.size>MAX_BYTES)throw failure('单张照片需小于 16 MB');
  onStage('reading');
  // Gallery providers can return an empty or nonstandard MIME type. Validate
  // the actual image signature, then normalize its data URL before decoding.
  const type=formatOf(await read(file.slice(0,48),'readAsArrayBuffer'));
  const raw=await read(file,'readAsDataURL');
  if(typeof raw!=='string'||!/^data:[^,]*;base64,/.test(raw))throw failure('没有读到有效照片，请重新选择');
  const data=raw.replace(/^data:[^,]*,/,`data:${type};base64,`);
  onStage('decoding');
  const image=await decode(data,type);
  const scale=Math.min(1,900/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const context=canvas.getContext('2d');
  if(!context)throw failure('暂时无法处理照片，请刷新页面后重试');
  context.fillStyle='#f2eee8';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
  const result=canvas.toDataURL('image/jpeg',.82);
  if(!result.startsWith('data:image/jpeg;base64,'))throw failure('照片处理失败，请换一张照片再试');
  return {data:result,caption:''};
}

export class PhotoUpload {
  constructor({input,label,error,getCount,onAdded,notice}){
    Object.assign(this,{input,label,error,getCount,onAdded,notice});
    this.busy=false;this.pending=false;this.stats={stage:'idle',event:null,added:0,error:null};
    input.addEventListener('click',()=>{
      if(this.busy)return;
      clearTimeout(this.returnTimer);this.pending=true;
      this.stats={stage:'selecting',event:'click',added:0,error:null};
      error.textContent='';input.removeAttribute('aria-invalid');
    });
    for(const name of ['input','change'])input.addEventListener(name,()=>this.receive(name));
    input.addEventListener('cancel',()=>{
      if(this.busy)return;
      this.pending=false;clearTimeout(this.returnTimer);this.stats.stage='cancelled';
    });
    const returned=()=>{
      if(!this.pending||this.busy||document.visibilityState==='hidden')return;
      clearTimeout(this.returnTimer);
      // Some embedded browsers populate FileList after focus has returned.
      // Only read files already supplied by the authorized native picker.
      this.returnTimer=setTimeout(()=>{
        if(!this.pending||this.busy)return;
        if(input.files?.length)this.receive('return');else this.noFile();
      },1600);
    };
    window.addEventListener('focus',returned);
    document.addEventListener('visibilitychange',returned);
    window.addEventListener('pointerdown',returned,{passive:true});
  }

  noFile(){
    this.pending=false;this.stats.stage='no-file-returned';this.stats.error='NoFileReturned';
    this.error.textContent='没有收到所选照片，请重新选择。若仍无响应，请在电脑浏览器中添加。';
    this.input.setAttribute('aria-invalid','true');
  }

  async receive(event){
    if(this.busy)return;
    let files;
    try{files=Array.from(this.input.files||[]);}catch(error){this.pending=false;this.report(error);return;}
    if(!files.length){if(event==='change')this.noFile();return;}
    this.pending=false;clearTimeout(this.returnTimer);
    const remaining=Math.max(0,6-this.getCount());
    if(!remaining){this.notice('最多保留 6 张照片');this.input.value='';return;}
    this.busy=true;this.input.disabled=true;this.input.setAttribute('aria-busy','true');
    this.label.textContent='正在添加';this.error.textContent='';this.input.removeAttribute('aria-invalid');
    this.stats={stage:'reading',event,added:0,error:null};
    const photos=[],errors=[];
    try{
      for(const file of files.slice(0,remaining)){
        try{photos.push(await compressPhoto(file,stage=>{this.stats.stage=stage;}));}
        catch(error){
          errors.push(this.message(error));this.stats.error=error.name||'PhotoError';
          if(['SecurityError','NotAllowedError'].includes(error.name))break;
        }
      }
      if(files.length>remaining)errors.push('最多保留 6 张照片，超出的没有添加');
      if(photos.length){this.onAdded(photos);this.notice(`已添加 ${photos.length} 张照片`);}
      this.stats.added=photos.length;this.stats.stage=errors.length?'rejected':'added';
      this.error.textContent=[...new Set(errors)].join('。');
      if(errors.length)this.input.setAttribute('aria-invalid','true');
    }catch(error){this.report(error);}
    finally{
      this.input.value='';this.input.disabled=false;this.input.removeAttribute('aria-busy');
      this.label.textContent='添加照片';this.busy=false;
    }
  }

  message(error){
    if(['SecurityError','NotAllowedError'].includes(error?.name))return '当前环境未允许读取照片，请检查相册权限，或在电脑浏览器中添加';
    if(error?.name==='NotReadableError')return '所选照片暂时无法读取，请先下载到本机相册，再重新选择';
    return error?.message||'照片添加失败，请重新选择';
  }

  report(error){
    this.stats.stage='rejected';this.stats.error=error?.name||'PhotoError';
    this.error.textContent=this.message(error);this.input.setAttribute('aria-invalid','true');
  }

  getStats(){return {...this.stats,busy:this.busy};}
}
