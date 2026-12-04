import {inBiliApp,loadToySDK} from './file-save.js';

// Embedded App browsers can keep a layout viewport taller than the part that
// is actually visible. Measure the fixed-position origin and compensate only
// the controls; the scene's camera and composition are left to the renderer.
export class ViewportLayout {
  constructor(){
    this.native=null;
    this.probe=document.createElement('div');
    this.probe.setAttribute('aria-hidden','true');
    this.probe.style.cssText='position:fixed;bottom:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;padding-bottom:env(safe-area-inset-bottom,0px)';
    document.body.append(this.probe);
    this.schedule=()=>{if(!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=0;this.update();});};
    for(const name of ['resize','orientationchange','pageshow'])window.addEventListener(name,this.schedule,{passive:true});
    for(const name of ['resize','scroll'])window.visualViewport?.addEventListener(name,this.schedule,{passive:true});
    document.fonts?.ready.then(this.schedule);
    this.update();
    if(inBiliApp())this.connectNative();
  }
  async connectNative(){
    try{
      const sdk=await loadToySDK();
      if(typeof sdk.onContainerChange==='function')this.unsubscribe=sdk.onContainerChange(state=>{this.native=state;this.schedule();});
      if(typeof sdk.getContainerState==='function'){this.native=await sdk.getContainerState();this.schedule();}
    }catch{/* Standard visual viewport and CSS fallbacks remain available. */}
  }
  update(){
    const vv=window.visualViewport,width=window.innerWidth,height=window.innerHeight;
    let top=Number(vv?.offsetTop)||0,visible=Number(vv?.height)||height;
    let bottom=Math.min(height,top+visible);
    const native=this.native,nearWidth=native?.viewport&&Math.abs(native.viewport.width-width)<Math.max(32,width*.12);
    if(nearWidth&&native.viewport.height>0&&Math.abs((vv?.scale||1)-1)<.05){bottom=Math.min(bottom,native.viewport.height);visible=Math.max(1,bottom-top);}
    const mobile=matchMedia('(max-width:767px)').matches;
    const safe=Math.max(parseFloat(getComputedStyle(this.probe).paddingBottom)||0,nearWidth?Number(native.safeArea?.bottom)||0:0);
    const gap=Math.max(mobile?18:24,safe);
    const origin=this.probe.getBoundingClientRect().bottom;
    const offset=gap+Math.max(0,origin-bottom);
    const root=document.documentElement.style;
    root.setProperty('--ui-dock-bottom',offset+'px');
    root.setProperty('--ui-visible-height',Math.max(1,Math.min(visible,bottom-top))+'px');
    root.setProperty('--ui-visible-top',top+'px');
    root.setProperty('--ui-safe-top',Math.max(0,nearWidth?Number(native.safeArea?.top)||0:0)+'px');
    this.stats={height,visibleHeight:visible,visibleBottom:bottom,dockBottom:offset,native:!!nearWidth};
  }
  getStats(){return {...this.stats};}
}
