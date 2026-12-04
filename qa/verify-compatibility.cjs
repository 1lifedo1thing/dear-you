const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),http=require('http'),{launch}=require('./browser.cjs');
const root=path.resolve(__dirname,'..'),out=path.join(__dirname,'compatibility');fs.mkdirSync(out,{recursive:true});
const checks=[];
(async()=>{
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html;charset=utf-8');res.end(fs.readFileSync(path.join(root,'dist/compat.html')));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await launch();let p;
 try{
  p=await b.newPage('about:blank',390,844);await p.send('Network.disable');
  await p.send('Network.setUserAgentOverride',{userAgent:'Mozilla/5.0 (Linux; Android 14; QA Phone) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36 BiliDroid/8.40.0 uid/123 token/secret'});
  await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`window.__mode='unsupported';window.__immersive=true;window.__calls=[];window.__state=()=>({deviceType:'phone',viewport:{width:390,height:744},safeArea:{top:34,bottom:50,left:0,right:0},orientation:'portrait',immersive:__immersive});window.toy={isSupport:async name=>__mode!=='unsupported'&&(__mode!=='no_listener'||name!=='onContainerChange'),saveImageToAlbum:async()=>({}),getUserProfile:async()=>{throw Error('Must not request account data')},getContainerState:async()=>{__calls.push('read');if(__mode==='read_error')throw {type:'unsupported'};return __state();},onContainerChange:cb=>{__calls.push('listen');window.__notify=cb;return()=>{};},navigate:async()=>{},setContainerMode:async req=>{__calls.push(req);if(__mode!=='silent'){__immersive=false;if(__mode!=='no_listener')queueMicrotask(()=>__notify?.(__state()));}}};`});
  await p.send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port});await p.wait('window.WinterCompatibility&&document.getElementById("compat-refresh").disabled===false');
  assert.equal(await p.eval('document.getElementById("compat-restore").disabled'),true);assert.deepEqual(await p.eval('__calls'),[]);checks.push('unsupported client does not call native mode or account APIs');
  const report=await p.eval('WinterCompatibility.getReport()');assert.equal(report.bilibiliVersion,'8.40.0');assert(!report.userAgent.includes('secret'));assert(!report.userAgent.includes('uid/123'));checks.push('device report includes version and redacts identifiers');
  const refresh=async mode=>{await p.eval(`__mode=${JSON.stringify(mode)}`);await p.click('#compat-refresh');await p.wait('document.getElementById("compat-refresh").disabled===false');};
  await refresh('normal');assert.equal(await p.eval('WinterCompatibility.getReport().state.immersive'),true);checks.push('reads actual container and safe area');
  await p.click('#compat-restore');await p.wait('WinterCompatibility.getReport().modeRequest?.result==="confirmed_non_immersive"');
  assert.deepEqual(await p.eval('__calls.find(x=>typeof x==="object")'),{immersive:false});assert((await p.eval('document.getElementById("compat-status").textContent')).includes('只确认显示模式'));checks.push('confirmation comes from observed state; native bar visibility is not claimed');
  const count=await p.eval('__calls.filter(x=>typeof x==="object").length');await p.click('#compat-restore');assert.equal(await p.eval('WinterCompatibility.getReport().modeRequest.result'),'already_non_immersive');assert.equal(await p.eval('__calls.filter(x=>typeof x==="object").length'),count);checks.push('already-normal state is not toggled unnecessarily');
  await p.eval('__immersive=true');await refresh('silent');await p.click('#compat-restore');await p.wait('WinterCompatibility.getReport().modeRequest?.result==="not_confirmed"',12000);checks.push('resolved native Promise without state change is not reported as restoration');
  await p.eval('__immersive=true');await refresh('no_listener');await p.click('#compat-restore');await p.wait('WinterCompatibility.getReport().modeRequest?.result==="confirmed_non_immersive"');checks.push('supports old clients with state reads and no listener');
  await refresh('read_error');assert.equal(await p.eval('document.getElementById("compat-restore").disabled'),true);checks.push('failed native state read disables mode request');
  await p.shot(path.join(out,'phone-diagnostic.png'));
  const errors=p.events.filter(e=>e.method==='Runtime.exceptionThrown');assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({checks,errors,hostCallbacksMocked:true,nativeInteractionBarTested:false},null,2));console.log(JSON.stringify({checks:checks.length,errors:0,hostCallbacksMocked:true,nativeInteractionBarTested:false}));
 }finally{p?.close();await b.close();server.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
