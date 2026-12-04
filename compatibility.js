import {loadToySDK} from './file-save.js';

const names=['getContainerState','onContainerChange','setContainerMode','navigate'];
const $=id=>document.getElementById(id);
const finite=value=>typeof value==='number'&&Number.isFinite(value)?value:null;
function snapshot(value){
  if(!value||typeof value!=='object')return null;
  const safe=value.safeArea||{},viewport=value.viewport||{};
  return {deviceType:typeof value.deviceType==='string'?value.deviceType:null,orientation:typeof value.orientation==='string'?value.orientation:null,immersive:typeof value.immersive==='boolean'?value.immersive:null,viewport:{width:finite(viewport.width),height:finite(viewport.height)},safeArea:Object.fromEntries(['top','right','bottom','left'].map(key=>[key,finite(safe[key])]))};
}
function errorInfo(error){return {type:String(error?.type||error?.name||'unknown'),code:finite(error?.code)};}
function limited(promise,ms=6500){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject({type:'timeout'}),ms);Promise.resolve(promise).then(value=>{clearTimeout(timer);resolve(value);},error=>{clearTimeout(timer);reject(error);});});}
const ua=navigator.userAgent.replace(/\b(uid|mid|access_key|token|SESSDATA|buvid|device_id)[\s/:=]+[^\s;)]+/gi,'$1/[redacted]');
const report={version:'toy-native-bar-20261203',time:new Date().toISOString(),userAgent:ua,bilibiliVersion:ua.match(/(?:BiliApp|BiliDroid)\/?([\d.]+)/i)?.[1]||null,capabilities:{},state:null,stateError:null,modeRequest:null};
let sdk,unsubscribe,checking=false,requesting=false,readable=false,pending;
function render(){
  report.metrics={innerWidth,innerHeight,devicePixelRatio,screen:{width:screen.width,height:screen.height},visualViewport:window.visualViewport?{width:visualViewport.width,height:visualViewport.height,offsetTop:visualViewport.offsetTop,offsetLeft:visualViewport.offsetLeft,scale:visualViewport.scale}:null};
  $('compat-report').value=JSON.stringify(report,null,2);
  $('compat-refresh').disabled=checking||requesting;
  $('compat-restore').disabled=checking||requesting||report.capabilities.setContainerMode!==true||!readable;
  $('compat-refresh').textContent=checking?'正在检查…':'重新检查';
  $('compat-restore').textContent=requesting?'正在请求…':'尝试恢复普通显示';
}
function status(text){$('compat-status').textContent=text;}
function accept(value){
  const state=snapshot(value);if(!state)return;
  report.state=state;report.stateError=null;readable=state.immersive!==null;
  if(pending&&state.immersive===false)pending.resolve();
  const safe=state.safeArea||{};
  document.documentElement.style.setProperty('--native-top',Math.max(0,safe.top||0)+'px');
  document.documentElement.style.setProperty('--native-bottom',Math.max(0,safe.bottom||0)+'px');
  render();
}
async function read(){
  if(report.capabilities.getContainerState!==true){readable=false;report.state=null;return;}
  try{accept(await limited(sdk.getContainerState()));}
  catch(error){report.stateError=errorInfo(error);readable=false;}
}
async function check(){
  if(checking||requesting)return;
  checking=true;status('正在读取 B站容器能力…');render();
  try{
    sdk=await loadToySDK();
    for(const name of names){
      try{report.capabilities[name]=typeof sdk[name]==='function'&&await limited(sdk.isSupport(name));}
      catch(error){report.capabilities[name]=null;report.capabilities[name+'Error']=errorInfo(error);}
    }
    // A failed listener must not prevent an independent state read.
    if(!unsubscribe&&report.capabilities.onContainerChange===true){
      try{unsubscribe=sdk.onContainerChange(accept);}
      catch(error){report.listenerError=errorInfo(error);}
    }
    await read();
    if(!readable)status('当前客户端未返回可用的 Toy 容器状态。请复制兼容信息，交给作者排查。');
    else if(report.state.immersive)status('已读取：当前处于沉浸模式。可以尝试恢复普通显示，再观察 B站互动栏。');
    else status('已读取：当前是普通显示模式。若仍无互动栏，请复制兼容信息，进一步核对客户端。');
  }catch(error){report.sdkError=errorInfo(error);status('未能连接 B站接口，请检查网络后重新检查。');}
  finally{checking=false;render();}
}
async function restore(){
  if(requesting||!readable||report.capabilities.setContainerMode!==true)return;
  if(report.state?.immersive===false){report.modeRequest={result:'already_non_immersive'};status('当前已经是普通显示模式，无须切换。若互动栏仍缺失，请复制兼容信息。');render();return;}
  requesting=true;report.modeRequest={requested:{immersive:false},result:'pending'};status('正在向 B站请求普通显示…');render();
  let timer;
  const confirmed=new Promise((resolve,reject)=>{pending={resolve};timer=setTimeout(()=>reject({type:'state_not_confirmed'}),5500);});
  // Register the rejection handler before requesting a native transition.
  const observed=confirmed.then(()=>true,error=>{throw error;});observed.catch(()=>{});
  try{
    await limited(sdk.setContainerMode({immersive:false}),5000);
    // Older clients may support reads while not sending change events.
    await read();await observed;
    report.modeRequest.result='confirmed_non_immersive';
    status('B站已确认切到普通显示。请查看手机上是否出现评论、收藏、点赞栏；此结果只确认显示模式。');
  }catch(error){report.modeRequest={requested:{immersive:false},result:'not_confirmed',error:errorInfo(error)};status('尚未确认显示模式已恢复，不能判定互动栏恢复。请复制兼容信息继续排查。');}
  finally{clearTimeout(timer);pending=null;requesting=false;render();}
}
$('compat-refresh').onclick=check;$('compat-restore').onclick=restore;
$('compat-copy').onclick=async()=>{
  render();const field=$('compat-report');
  try{await navigator.clipboard.writeText(field.value);status('兼容信息已复制，可以发给作者。');}
  catch{field.focus();field.select();field.setSelectionRange(0,field.value.length);let copied=false;try{copied=document.execCommand('copy');}catch{}status(copied?'兼容信息已复制，可以发给作者。':'已选中兼容信息，请长按文字复制。');}
};
window.addEventListener('resize',render,{passive:true});
window.addEventListener('pagehide',()=>{if(typeof unsubscribe==='function')unsubscribe();});
Object.defineProperty(window,'WinterCompatibility',{value:{getReport:()=>structuredClone(report)}});
render();check();
