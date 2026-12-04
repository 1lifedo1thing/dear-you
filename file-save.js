// Bilibili's public Toy SDK documents a native album API for the App:
// https://www.bilibili.com/toy/publish/sdk#api-saveimage
// It accepts at most 5 MiB of base64 text, including the data URL prefix.
const SDK_URL='https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js';
const ALBUM_LIMIT=5*1024*1024;
let sdkLoading;
export function inBiliApp(){return /BiliApp|BiliDroid|bili-universal|mobi_app\/(?:android|iphone|ipad)/i.test(navigator.userAgent);}
function onMobileDevice(){return navigator.userAgentData?.mobile===true||/Android|iPhone|iPad|iPod|HarmonyOS|OpenHarmony|Windows Phone|BiliDroid/i.test(navigator.userAgent)||(/Macintosh|MacIntel/i.test(navigator.userAgent+' '+navigator.platform)&&navigator.maxTouchPoints>1);}
function timeout(promise,ms,message){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(message)),ms);Promise.resolve(promise).then(value=>{clearTimeout(timer);resolve(value);},error=>{clearTimeout(timer);reject(error);});});}
export async function loadToySDK(){
  if(typeof window.toy?.isSupport==='function'&&typeof window.toy.saveImageToAlbum==='function')return window.toy;
  if(!sdkLoading){sdkLoading=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src=SDK_URL;script.async=true;
    script.onload=()=>typeof window.toy?.saveImageToAlbum==='function'?resolve(window.toy):reject(Error('B站接口未就绪，请重试'));
    script.onerror=()=>{script.remove();reject(Error('B站接口加载失败，请检查网络后重试'));};
    document.head.append(script);
  }).catch(error=>{sdkLoading=null;throw error;});}
  return timeout(sdkLoading,10000,'B站接口加载超时，请重试');
}
function toBlob(canvas,type,quality){return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('图片生成失败，请重试')),type,quality));}
function dataURL(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('图片读取失败，请重试'));reader.readAsDataURL(blob);});}
async function albumImage(canvas){
  const png=await toBlob(canvas,'image/png');
  if(Math.ceil(png.size/3)*4+32<=ALBUM_LIMIT)return {data:await dataURL(png),type:'image/png'};
  // Keep the original pixel dimensions; use the highest fitting JPEG quality.
  for(const quality of [.98,.95,.92,.89,.86,.82,.76]){
    const blob=await toBlob(canvas,'image/jpeg',quality);
    if(Math.ceil(blob.size/3)*4+32<=ALBUM_LIMIT)return {data:await dataURL(blob),type:'image/jpeg',quality};
  }
  throw Error('图片超过B站相册接口的大小限制，请在系统浏览器中保存原图');
}
export class FileSave {
  constructor(){this.last=null;const label=document.querySelector('#png-btn span');if(label)label.textContent=this.imageLabel();}
  imageLabel(){return inBiliApp()?'相册':'PNG';}
  htmlSaveNotice(){
    if(!onMobileDevice())return null;
    this.last={kind:'file',format:'html',channel:'desktop-required',confirmed:false};
    return '保存 HTML 文件请使用电脑浏览器，手机可直接保存图片。';
  }
  download(blob,name){
    const url=URL.createObjectURL(blob),anchor=document.createElement('a');
    anchor.href=url;anchor.download=name;document.body.append(anchor);
    try{anchor.click();}finally{anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
    this.last={kind:'file',channel:'browser-download',confirmed:false,bytes:blob.size};
    return {message:inBiliApp()?'已请求下载；若未出现下载提示，可在系统浏览器中保存':'已发起文件下载'};
  }
  async image(canvas,name){
    this.last={kind:'image',stage:'preparing'};
    if(inBiliApp()){
      try{
        const toy=await loadToySDK();
        const supported=await timeout(toy.isSupport('saveImageToAlbum'),10000,'无法确认B站相册保存能力，请重试');
        if(!supported){const error=Error('当前B站页面未开放相册保存，请在正式页面或系统浏览器中重试');error.type='unsupported';throw error;}
        const image=await albumImage(canvas);
        if(image.data.length>ALBUM_LIMIT)throw Error('图片超过B站相册接口的大小限制');
        this.last={kind:'image',channel:'bilibili-album',stage:'saving',width:canvas.width,height:canvas.height,mime:image.type,base64Length:image.data.length};
        await timeout(toy.saveImageToAlbum({base64Data:image.data,hintMsg:'用于保存你制作的圣诞图片'}),60000,'尚未收到相册保存结果，请查看系统相册后重试');
        this.last={...this.last,stage:'saved',confirmed:true};
        return {message:'图片已保存到相册'};
      }catch(error){this.last={...this.last,stage:'failed',confirmed:false,errorType:error.type||'unknown'};throw error;}
    }
    const result=this.download(await toBlob(canvas,'image/png'),name);
    return {message:result.message.replace('文件','图片')};
  }
  errorMessage(error){
    if(error?.type==='permission_denied'||error?.saveReason==='permission_denied')return '未获得相册权限，请允许访问相册后重试';
    if(error?.type==='user_cancelled'||error?.saveReason==='user_cancelled'||error?.name==='AbortError')return '已取消保存';
    return error?.message||'保存失败，请重试';
  }
  getStats(){return this.last?{...this.last}:null;}
}
