const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{launch}=require('./browser.cjs');
const root=path.resolve(__dirname,'..'),out=path.join(__dirname,'photo-upload'),checks=[],errors=[];
fs.mkdirSync(out,{recursive:true});
const source=fs.readFileSync(path.join(root,'photo-upload.js'),'utf8');
const bundled=require('esbuild').buildSync({stdin:{contents:source,resolveDir:root},format:'iife',globalName:'Photos',bundle:true,write:false}).outputFiles[0].text;
const beforeFile=path.join(out,'source-baselines.json');const before=fs.existsSync(beforeFile)?JSON.parse(fs.readFileSync(beforeFile,'utf8')).legacy['app.js']:'';
const oldFunctions=before.slice(before.indexOf('  function readFile('),before.indexOf("  $('photo-input').addEventListener"));
const harness=`<meta charset="utf-8"><body><script>${bundled}\n${oldFunctions}\nwindow.oldCompress=typeof compressPhoto==='function'?compressPhoto:null;window.reset=()=>{document.body.innerHTML='<label><span id="label">添加照片</span><input id="input" type="file" accept="image/*" multiple></label><p id="error"></p>';window.photos=[];window.notices=[];window.upload=new Photos.PhotoUpload({input:document.getElementById('input'),label:document.getElementById('label'),error:document.getElementById('error'),getCount:()=>photos.length,onAdded:p=>photos.push(...p),notice:t=>notices.push(t)});};reset();window.WinterLetter={test:true};window.makeFile=(type='image/jpeg',name='photo.jpg')=>{const c=document.createElement('canvas');c.width=1600;c.height=1200;const x=c.getContext('2d');x.fillStyle='#bd8670';x.fillRect(0,0,c.width,c.height);x.fillStyle='#f1dfc8';x.fillRect(100,100,900,900);const bytes=Uint8Array.from(atob(c.toDataURL('image/jpeg').split(',')[1]),c=>c.charCodeAt(0));return new File([bytes],name,{type});};window.supply=(files,event='change')=>{const dt=new DataTransfer();files.forEach(file=>dt.items.add(file));document.getElementById('input').files=dt.files;if(event)document.getElementById('input').dispatchEvent(new Event(event,{bubbles:true}));};</script>`;
const delivery=path.join(root,'dist/index.html'),publicFile=delivery;
const routes={'/harness':harness,'/legacy':()=>fs.readFileSync(delivery),'/public':()=>fs.readFileSync(publicFile)};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
 const server=http.createServer((req,res)=>{const route=routes[req.url];if(!route){res.writeHead(404);res.end();return;}res.setHeader('Content-Type','text/html;charset=utf-8');res.end(typeof route==='function'?route():route);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port,browser=await launch({allowFile:true});let page,stage='harness';
 const downloads=fs.mkdtempSync(path.join(out,'downloads-'));
 try{
  await browser.browser.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads,eventsEnabled:true});
  page=await browser.newPage(origin+'/harness',390,844);
  for(const type of ['', 'image/jpg','image/pjpeg','application/octet-stream','image/*']){
   if(before)assert.match(await page.eval(`oldCompress(makeFile(${JSON.stringify(type)})).then(()=>'',e=>e.message)`),/请使用/);
   await page.eval(`reset();supply([makeFile(${JSON.stringify(type)})]);`);await page.wait('!upload.busy');
   assert.equal(await page.eval('photos.length'),1,type);assert.equal(await page.eval('document.getElementById("error").textContent'),'');
   assert.deepEqual(await page.eval('new Promise(resolve=>{const i=new Image();i.onload=()=>resolve([i.naturalWidth,i.naturalHeight]);i.src=photos[0].data;})'),[900,675]);
   checks.push({check:'Valid JPEG accepted with empty or nonstandard gallery MIME',type});
  }
  await page.eval("reset();supply([makeFile()],'input');document.getElementById('input').dispatchEvent(new Event('change'));");await page.wait('!upload.busy');assert.equal(await page.eval('photos.length'),1);
  checks.push({check:'Input-only event works; paired input and change do not duplicate a photo'});
  await page.eval("reset();upload.pending=true;supply([makeFile()],null);window.dispatchEvent(new Event('focus'));");await page.wait("upload.getStats().stage==='added'");assert.equal(await page.eval('photos.length'),1);assert.equal(await page.eval('upload.getStats().event'),'return');
  checks.push({check:'Authorized FileList recovered after picker return without input/change'});
  await page.eval("reset();upload.pending=true;window.dispatchEvent(new Event('focus'));");await page.wait("upload.getStats().stage==='no-file-returned'");assert.match(await page.eval('document.getElementById("error").textContent'),/没有收到/);
  checks.push({check:'Missing file callback produces a visible message instead of silently doing nothing'});
  await page.eval("reset();upload.pending=true;window.dispatchEvent(new Event('focus'));document.getElementById('input').dispatchEvent(new Event('cancel'));");await sleep(1800);assert.equal(await page.eval('document.getElementById("error").textContent'),'');assert.equal(await page.eval('upload.getStats().stage'),'cancelled');
  checks.push({check:'Explicit picker cancellation stays quiet'});
  await page.eval("reset();supply([new File(['broken'],'bad.jpg',{type:'image/jpeg'}),makeFile()]);");await page.wait('!upload.busy');assert.equal(await page.eval('photos.length'),1);assert.match(await page.eval('document.getElementById("error").textContent'),/不是可识别/);assert.equal(await page.eval('document.getElementById("input").disabled'),false);
  checks.push({check:'Mixed valid and invalid batch retains the valid photo and reports the error'});
  await page.eval("reset();supply([new File([new Uint8Array(16*1024*1024+1)],'large.jpg',{type:'image/jpeg'})]);");await page.wait('!upload.busy');assert.equal(await page.eval('photos.length'),0);assert.match(await page.eval('document.getElementById("error").textContent'),/16 MB/);
  checks.push({check:'Oversized file rejected and input restored'});
  await page.eval("reset();supply(Array.from({length:7},()=>makeFile()));");await page.wait('!upload.busy');assert.equal(await page.eval('photos.length'),6);assert.match(await page.eval('document.getElementById("error").textContent'),/超出/);
  checks.push({check:'Six-photo limit retains valid photos without exceeding the limit'});
  await page.eval("reset();window.NativeReader=FileReader;window.FileReader=class {readAsArrayBuffer(){throw new DOMException('Permission denied','SecurityError');}};supply([makeFile()]);");await page.wait('!upload.busy');assert.equal(await page.eval('photos.length'),0);assert.match(await page.eval('document.getElementById("error").textContent'),/未允许读取/);assert.equal(await page.eval('upload.getStats().error'),'SecurityError');await page.eval('window.FileReader=NativeReader;supply([makeFile()]);');await page.wait('!upload.busy');assert.equal(await page.eval('photos.length'),1);
  checks.push({check:'Denied file-read permission is reported; no bypass attempted; normal retry works'});
  const jpg=await page.eval("new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(makeFile());})");
  const fixture=path.join(out,'fixture.jpg');fs.writeFileSync(fixture,Buffer.from(jpg,'base64'));
  await page.eval('reset()');await page.files('#input',[fixture]);await page.wait('!upload.busy&&photos.length===1');checks.push({check:'Real Chrome file selection completes decoding and compression'});
  console.log('Photo upload event and decoding checks passed: '+checks.length);
  errors.push(...page.events.filter(e=>e.method==='Runtime.exceptionThrown'));await page.send('Page.close');page.close();page=null;
  for(const route of ['/public']){
   stage=route+' integration';console.log('Checking '+stage);
   page=await browser.newPage('about:blank',390,844);await page.send('Network.disable');await page.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
   await page.send('Network.setUserAgentOverride',{userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36'});
   await page.navigate(origin+route);await page.eval('if(!WinterLetter.getStats().paused)document.getElementById("pause-btn").click();');await page.click('#edit-btn');await page.click('#tab-photos');await page.files('#photo-input',[fixture]);await page.wait('WinterLetter.getState().photos.length===1&&WinterLetter.getStats().photoCount===1',15000);
   assert.equal(await page.eval('document.querySelectorAll(".photo-row").length'),1);assert.equal(await page.eval('WinterLetter.getStats().photoUpload.stage'),'added');
   await page.fill('.photo-detail input','煮米');await page.click('.photo-tools button');await page.wait('document.getElementById("photo-dialog").open');
   for(const [width,height] of [[390,844],[320,640],[783,829],[844,390],[1536,960]]){
    await page.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<768});await sleep(100);
    const layout=await page.eval(`(()=>{const d=document.getElementById('photo-dialog'),i=document.getElementById('full-photo'),c=document.getElementById('full-caption'),n=document.querySelector('.photo-navigation'),r=d.getBoundingClientRect(),nr=n.getBoundingClientRect(),ir=i.getBoundingClientRect(),s=getComputedStyle(c);return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,footerTop:nr.top,footerBottom:nr.bottom,imageBottom:ir.bottom,caption:s.fontSize,font:s.fontFamily,lineHeight:s.lineHeight,scroll:d.scrollHeight-d.clientHeight,buttons:[...n.querySelectorAll('button')].map(b=>b.getBoundingClientRect().height)};})()`);
    assert(layout.left>=15&&layout.right<=width-15,JSON.stringify(layout));assert(layout.top>=15&&layout.bottom<=height-15,JSON.stringify(layout));assert(layout.scroll<=1,JSON.stringify(layout));assert(layout.footerBottom<=height-15);assert(layout.footerTop>layout.imageBottom);assert(layout.buttons.every(h=>h>=44));assert.equal(layout.caption,width<768?'12px':'13px');assert(layout.font.includes('Segoe UI'));
    await page.shot(path.join(out,route.slice(1)+'-viewer-'+width+'x'+height+'.png'));
    checks.push({route,check:'Photo viewer fits with readable small caption and full navigation',width,height,layout});
   }
   await page.click('#photo-close');await page.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
   await page.files('#photo-input',[fixture]);await page.wait('WinterLetter.getState().photos.length===2');
   await page.click('.photo-tools button');await page.wait('document.getElementById("photo-dialog").open');await page.click('#photo-next');assert.equal(await page.eval('document.getElementById("photo-position").textContent'),'2 / 2');
   await page.send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowLeft',code:'ArrowLeft',windowsVirtualKeyCode:37});assert.equal(await page.eval('document.getElementById("photo-position").textContent'),'1 / 2');
   await page.click('#photo-close');checks.push({route,check:'Same photo can be selected again; caption, next and keyboard previous work'});
   await page.eval(`(()=>{const c=document.createElement('canvas');c.width=600;c.height=1600;c.getContext('2d').fillRect(0,0,600,1600);const bytes=Uint8Array.from(atob(c.toDataURL('image/png').split(',')[1]),c=>c.charCodeAt(0));const dt=new DataTransfer();dt.items.add(new File([bytes],'portrait.png',{type:''}));const input=document.getElementById('photo-input');input.files=dt.files;input.dispatchEvent(new Event('change'));})()`);
   await page.wait('WinterLetter.getState().photos.length===3');await page.fill('.photo-row:last-child .photo-detail input','这是我们一起走过的冬天愿每一片雪花都为你温柔停留');
   await page.click('.photo-row:last-child .photo-tools button');await page.wait('document.getElementById("photo-dialog").open');await page.send('Emulation.setDeviceMetricsOverride',{width:320,height:540,deviceScaleFactor:1,mobile:true});await sleep(100);
   const tall=await page.eval(`(()=>{const d=document.getElementById('photo-dialog'),r=d.getBoundingClientRect(),c=document.getElementById('full-caption').getBoundingClientRect(),n=document.querySelector('.photo-navigation').getBoundingClientRect();return{top:r.top,bottom:r.bottom,scroll:d.scrollHeight-d.clientHeight,captionHeight:c.height,footerBottom:n.bottom};})()`);
   assert(tall.captionHeight>20,JSON.stringify(tall));assert(tall.top>=15&&tall.bottom<=525&&tall.footerBottom<=525&&tall.scroll<=1,JSON.stringify(tall));
   await page.shot(path.join(out,route.slice(1)+'-long-caption-320x540.png'));await page.click('#photo-close');checks.push({route,check:'Tall portrait with a two-line caption retains its full footer on a short screen'});
   stage=route+' download';console.log('Checking '+stage);const previous=new Set(fs.readdirSync(downloads));
   await page.click('#editor-close');await page.click('#save-menu-btn');await page.click('#draft-btn');
   let exportedFile;const end=Date.now()+20000;while(Date.now()<end){const name=fs.readdirSync(downloads).find(name=>name.endsWith('.html')&&!previous.has(name));if(name){exportedFile=path.join(downloads,name);break;}await sleep(100);}
   assert(exportedFile,'Edited HTML did not download');
   errors.push(...page.events.filter(e=>e.method==='Runtime.exceptionThrown'));await page.send('Page.close');page.close();page=null;
   stage=route+' offline reopen';
   page=await browser.newPage('about:blank',390,844);await page.send('Network.disable');await page.navigate(pathToFileURL(exportedFile).href);await page.wait('WinterLetter.getStats().photoCount===3');assert.equal(await page.eval('WinterLetter.getState().photos[0].caption'),'煮米');assert.equal(await page.eval('document.querySelectorAll("#photo-dialog").length'),1);assert(await page.eval("Boolean(window.WinterGL.PhotoUpload)"));
   checks.push({route,check:'Self-contained edited HTML reopens offline with photos, caption and upload module'});
   errors.push(...page.events.filter(e=>e.method==='Runtime.exceptionThrown'));await page.send('Page.close');page.close();page=null;
  }
  assert.deepEqual(errors,[]);const result={checks,errors,realMobileDeviceTested:false,bilibiliNativePickerTested:false,engine:'Chrome; mobile viewport, touch and Android UA simulation'};fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({checks:checks.length,errors:errors.length,realMobileDeviceTested:false,bilibiliNativePickerTested:false}));
 }catch(error){console.error('Failed during '+stage);fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({error:error.stack,stage,checks,state:page?await page.eval('({error:document.getElementById("photo-error")?.textContent,stats:window.WinterLetter?.getStats?.(),harness:window.upload?.getStats?.()})').catch(String):null},null,2));throw error;}
 finally{page?.close();await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
