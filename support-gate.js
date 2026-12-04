import {loadToySDK} from './file-save.js';

const labels={follow:'关注作者',like:'点赞视频',coin:'投币支持',favorite:'收藏视频'};
const statusMessages={
  unauthorized:'请先登录 B站，登录后回来重试。',
  not_logged_in:'请先登录 B站，登录后回来重试。',
  denied:'尚未授权读取互动状态，请点击验证并在 B站提示中允许。',
  user_denied:'你取消了授权，允许读取互动状态后才能验证。',
  user_cancelled:'已取消登录，可以再试一次。',
  unsupported:'当前环境不支持验证，请在 B站 App 内打开并更新客户端。',
  toy_context_unavailable:'请从正式发布的 B站 Toy 页面打开，预览环境无法验证。',
  author_mismatch:'这条视频与当前 Toy 作者不匹配，请联系作者检查绑定。',
  video_not_found:'绑定的视频暂时找不到，请稍后重试。',
  video_invisible:'绑定的视频暂时无法访问，请稍后重试。',
  unavailable:'B站暂未返回互动状态，请稍后重试。',
  timeout:'连接 B站超时，请检查网络后重试。'
};
function timed(promise){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject({type:'timeout'}),15000);Promise.resolve(promise).then(value=>{clearTimeout(timer);resolve(value);},error=>{clearTimeout(timer);reject(error);});});}
function statusError(status){return Object.assign(Error(statusMessages[status]||'验证暂未完成，请重试。'),{type:status});}

// Platform-only, read-only verification. No passwords, browser cookies or
// persistent unlock flags are collected; visitors perform actions on B站.
export class SupportGate {
  constructor(config,onUnlock){
    this.config=config;this.onUnlock=onUnlock;this.root=document.getElementById('support-gate');
    this.enabled=config?.enabled===true;this.unlocked=!this.enabled;
    this.actions={follow:null,like:null,coin:null,favorite:null};
    if(!this.enabled){document.documentElement.removeAttribute('data-support-required');return;}
    this.root.hidden=false;document.documentElement.setAttribute('data-support-required','');
    this.inert=[];
    for(const element of document.body.children){if(element===this.root||['SCRIPT','STYLE','NOSCRIPT'].includes(element.tagName))continue;this.inert.push([element,element.inert]);element.inert=true;}
    this.button=this.root.querySelector('#support-verify');this.message=this.root.querySelector('#support-status');
    this.button.onclick=()=>{if(this.busy)return;if(this.canEnter)this.enter();else if(!this.sdk)this.connect();else if(!this.profile)this.login();else this.verify();};
    this.root.querySelector('#support-login-link').href='https://passport.bilibili.com/login?gourl='+encodeURIComponent('https://www.bilibili.com/toy/ODVlZ13grtV5rQkb/index.html');
    for(const button of this.root.querySelectorAll('[data-support-action]'))button.onclick=()=>this.navigate(button.dataset.supportAction);
    this.resume=()=>{if(this.profile&&this.hasVerified&&!this.unlocked&&!document.hidden&&!this.busy)this.verify();};
    window.addEventListener('focus',this.resume);
    document.addEventListener('visibilitychange',this.resume);
    this.render();this.connect();
  }
  setBusy(value,message){this.busy=value;if(message){this.message.textContent=message;delete this.message.dataset.error;}this.render();}
  async connect(){
    this.setBusy(true,'正在连接 B站…');
    try{
      this.sdk=await loadToySDK();
      for(const method of ['getUserProfile','getAuthorRelation','getVideoUserActions','navigate'])if(typeof this.sdk[method]!=='function')throw statusError('unsupported');
      this.message.textContent='登录后，完成四连即可开启这封来信。';
    }catch(error){this.sdk=null;this.showError(error);}
    finally{this.setBusy(false);}
  }
  async login(){
    this.setBusy(true,'正在读取 B站登录信息…');
    try{
      const profile=await timed(this.sdk.getUserProfile());
      if(typeof profile?.nickname!=='string'||!profile.nickname)throw statusError('not_logged_in');
      this.profile=profile;
      this.root.querySelector('#support-nickname').textContent=profile.nickname;
      this.root.querySelector('#support-account-note').textContent='使用当前登录的 B站账号';
      const avatar=this.root.querySelector('#support-avatar');
      if(typeof profile.avatar==='string'&&/^https:\/\//.test(profile.avatar)){avatar.src=profile.avatar;avatar.hidden=false;}
      this.root.querySelector('#support-login-link').hidden=true;
      this.message.textContent='完成关注、点赞、投币和收藏后，点击下方验证。';
    }catch(error){this.showError(error);}
    finally{this.setBusy(false);}
  }
  async verify(){
    this.canEnter=false;this.owner=false;this.actions={follow:null,like:null,coin:null,favorite:null};
    this.setBusy(true,'正在核验四连状态…');
    try{
      // Both reads are authoritative and scoped by B站 to the current Toy author.
      const results=await Promise.allSettled([
        timed(this.sdk.getAuthorRelation()),
        timed(this.sdk.getVideoUserActions({videos:[{bvid:this.config.bvid}]}))
      ]);
      this.hasVerified=true;
      const relation=results[0].status==='fulfilled'?results[0].value:null;
      if(relation?.status==='ok'&&relation.data){this.actions.follow=relation.data.isFollowing===true;this.owner=relation.data.isAuthor===true;}
      const response=results[1].status==='fulfilled'?results[1].value:null;
      const video=response?.items?.find(item=>item.bvid===this.config.bvid);
      if(video?.status==='ok'){this.actions.like=video.liked===true;this.actions.coin=Number(video.coinCount)>0;this.actions.favorite=video.favorited===true;}
      this.canEnter=this.owner||Object.values(this.actions).every(value=>value===true);
      if(this.canEnter){this.message.textContent=this.owner?'已确认作者身份，可以直接预览。':'四连已完成，谢谢你的支持。';}
      else{
        const failure=results.find(item=>item.status==='rejected');
        const status=relation?.status!=='ok'?relation?.status:video?.status!=='ok'?video?.status:response?.status!=='ok'?response?.status:null;
        if(failure)throw failure.reason;
        if(status)throw statusError(status);
        if(!video)throw statusError('unavailable');
        const missing=Object.keys(labels).filter(key=>this.actions[key]!==true).map(key=>labels[key]);
        this.message.textContent='还差'+missing.join('、')+'，完成后回来验证。';
      }
    }catch(error){this.showError(error);}
    finally{this.setBusy(false);}
  }
  showError(error){
    // Some host versions wrap an unauthorized profile response in http_error.
    const type=error?.code===-101||/unauthorized|not[ _-]?logged[ _-]?in/i.test(error?.message||'')?'not_logged_in':error?.type||error?.status;
    this.message.textContent=statusMessages[type]||'暂时无法连接 B站，请检查网络后重试。';
    this.message.dataset.error='true';
    if(type==='not_logged_in'||type==='unauthorized'){
      this.profile=null;this.canEnter=false;this.actions={follow:null,like:null,coin:null,favorite:null};
      this.root.querySelector('#support-login-link').hidden=false;
      this.root.querySelector('#support-nickname').textContent='登录 B站账号';
      this.root.querySelector('#support-avatar').hidden=true;
    }
    this.render();
  }
  render(){
    if(!this.enabled)return;
    const count=Object.values(this.actions).filter(value=>value===true).length;
    this.root.querySelector('#support-count').textContent=count+'/4';
    this.root.querySelector('#support-count').setAttribute('aria-label','已完成 '+count+' 项，共 4 项');
    for(const button of this.root.querySelectorAll('[data-support-action]')){
      const key=button.dataset.supportAction,done=this.actions[key]===true;
      button.textContent=done?'已完成':{follow:'去关注',like:'去点赞',coin:'去投币',favorite:'去收藏'}[key];
      button.dataset.done=String(done);button.disabled=this.busy||done||!this.sdk;
    }
    this.button.disabled=this.busy;
    this.button.setAttribute('aria-busy',String(!!this.busy));
    this.button.textContent=this.busy?'请稍候…':this.canEnter?(this.owner?'进入作者预览':'开启冬日来信'):!this.sdk?'重新连接 B站':!this.profile?'登录并继续':'验证四连';
  }
  navigate(action){
    if(!this.sdk||this.busy)return;
    const request=action==='follow'?{type:'space',id:String(this.config.authorMid)}:{type:'video',id:this.config.bvid};
    // Call synchronously within the click handler, preserving the user gesture.
    try{Promise.resolve(this.sdk.navigate(request)).catch(error=>{this.showError(error);});}
    catch(error){this.showError(error);}
  }
  enter(){
    if(!this.canEnter||this.busy)return;
    this.unlocked=true;this.root.hidden=true;document.documentElement.removeAttribute('data-support-required');
    for(const [element,inert]of this.inert)element.inert=inert;
    window.removeEventListener('focus',this.resume);document.removeEventListener('visibilitychange',this.resume);
    this.onUnlock?.();
    document.getElementById('preview-btn')?.focus({preventScroll:true});
  }
  getStats(){return {enabled:this.enabled,unlocked:this.unlocked,busy:!!this.busy,loggedIn:!!this.profile,actions:{...this.actions},owner:!!this.owner};}
}
