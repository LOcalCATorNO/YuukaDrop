                                                                                  
const root=document.documentElement;
const motion=()=>root.dataset.motion==='on';
const scrollDialog=document.querySelector('dialog');
const wingLeft=document.querySelector('.sky-wing-left'),wingRight=document.querySelector('.sky-wing-right');
const ribbon57=document.querySelector('.sky-ribbon'),progress57=document.querySelector('.scroll-progress');
let frame=0,max57=0,lastY57=null,lastProgress57=null;
function setTransform57(node,value){if(node&&node.style.transform!==value)node.style.transform=value;}
function measure57(){max57=Math.max(0,document.documentElement.scrollHeight-window.innerHeight);queueTint();}
function tint(){
 frame=0;if(document.hidden)return;
 const y=Math.max(0,window.scrollY),enabled=motion(),visual=enabled?y:0;
 const progress=max57?Math.max(0,Math.min(1,y/max57)):0;
 if(progress!==lastProgress57){setTransform57(progress57,'scaleX('+progress.toFixed(5)+')');lastProgress57=progress;}
 if(visual===lastY57)return;lastY57=visual;
                                                                             
 const ribbon=(-52*(1-Math.exp(-visual/650))).toFixed(2);
 setTransform57(ribbon57,'translate3d(0,'+ribbon+'px,0)');
 const left=1-Math.exp(-visual/1650),right=1-Math.exp(-visual/2100);
 setTransform57(wingLeft,'translate3d('+(44*left).toFixed(2)+'px,'+(-130*left).toFixed(2)+'px,0)');
 setTransform57(wingRight,'translate3d('+(-36*right).toFixed(2)+'px,'+(-170*right).toFixed(2)+'px,0)');
}
function queueTint(){if(!frame&&!document.hidden)frame=requestAnimationFrame(tint);}
window.addEventListener('scroll',queueTint,{passive:true});
window.addEventListener('resize',measure57,{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(frame)cancelAnimationFrame(frame);frame=0;}else{lastY57=null;measure57();}});
new MutationObserver(queueTint).observe(root,{attributes:true,attributeFilter:['data-motion']});
new MutationObserver(measure57).observe(document.body,{attributes:true,attributeFilter:['data-section']});
if('ResizeObserver'in window){const layout57=new ResizeObserver(measure57);layout57.observe(document.body);const content57=document.querySelector('.content');if(content57)layout57.observe(content57);}
measure57();
const nav=document.getElementById('views');const lens=document.createElement('span');lens.className='nav-lens';lens.setAttribute('aria-hidden','true');nav.prepend(lens);let navFrame=0;
function indicator(){navFrame=0;const b=nav.querySelector('[aria-current=page]');if(!b||b.hidden||!b.offsetWidth){delete nav.dataset.indicator;return;}nav.style.setProperty('--nav-x',b.offsetLeft+'px');nav.style.setProperty('--nav-y',b.offsetTop+'px');nav.style.setProperty('--nav-w',b.offsetWidth+'px');nav.style.setProperty('--nav-h',b.offsetHeight+'px');const first=!nav.hasAttribute('data-indicator');nav.dataset.indicator='';if(window.gsap&&motion()&&!first)window.gsap.to(lens,{x:b.offsetLeft,y:b.offsetTop,width:b.offsetWidth,height:b.offsetHeight,duration:.55,ease:'back.out(1.25)',overwrite:true});else{lens.style.transform='translate('+b.offsetLeft+'px,'+b.offsetTop+'px)';lens.style.width=b.offsetWidth+'px';lens.style.height=b.offsetHeight+'px';}}
function queueNav(){if(!navFrame)navFrame=requestAnimationFrame(indicator);}
new MutationObserver(queueNav).observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-current','hidden']});
if('ResizeObserver'in window)new ResizeObserver(queueNav).observe(nav);document.fonts?.ready.then(queueNav);queueNav();queueTint();

                                                                             
function attachHover(scope=document){
 const pairs=[['.footer-social,.card-tools button','hvr-float'],['.account .icon','hvr-grow'],['#new-post,.oauth-button,#more','hvr-glow'],['#views button>.ui-icon,#sort-trigger>.ui-icon,.search-submit>.ui-icon','hvr-grow']];
 for(const [selector,cls] of pairs)for(const el of scope.querySelectorAll(selector))el.classList.add(cls);
}
attachHover();new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n instanceof Element){attachHover(n);if(n.matches('.card-tools button'))n.classList.add('hvr-float');if(n.matches('.oauth-button'))n.classList.add('hvr-glow');}}).observe(document.body,{childList:true,subtree:true});
function checkEngine(){root.dataset.motionEngine=window.gsap?'gsap':'native';queueNav();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',checkEngine,{once:true});else checkEngine();
                                                                                            
                                                                                           
const actionable='button:not(:disabled),.footer-social,.logo';
const activePress=new Map(),pressAnims=new WeakMap();
function releasePress(el){
 const prev=pressAnims.get(el);const current=getComputedStyle(el).scale;prev?.cancel();delete el.dataset.pressed;
 if(!motion()||!el.isConnected){pressAnims.delete(el);return;}
 const v=current==='none'?'1':current;
 const anim=el.animate([{scale:v},{scale:'1.045',offset:.48},{scale:'0.992',offset:.78},{scale:'1'}],{duration:460,easing:'cubic-bezier(.22,1,.36,1)'});
 pressAnims.set(el,anim);anim.finished.catch(()=>{}).finally(()=>{if(pressAnims.get(el)===anim){anim.cancel();pressAnims.delete(el);}});
}
function press(el,x,y,key){
 if(!motion()||!el.animate||el.closest('[inert]'))return;
 const prev=pressAnims.get(el),current=getComputedStyle(el).scale;prev?.cancel();
 const anim=el.animate([{scale:current==='none'?'1':current},{scale:'.94'}],{duration:150,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'});
 pressAnims.set(el,anim);el.dataset.pressed='true';activePress.set(key,el);
                                                                                  
 if(el.matches('#new-post,.account button,#views button,.card-tools button,#sort-trigger,.footer-social,.oauth-button,#more,.primary')&&!el.querySelector('.tap-light')){
  const b=el.getBoundingClientRect(),layer=document.createElement('span'),wave=document.createElement('span');
  layer.className='tap-light';layer.setAttribute('aria-hidden','true');wave.className='tap-wave';layer.append(wave);el.append(layer);
  const px=x==null?b.width/2:x-b.left,py=y==null?b.height/2:y-b.top;
  wave.style.left=px+'px';wave.style.top=py+'px';
  const size=Math.max(b.width,b.height)*2.1;wave.style.width=size+'px';wave.style.height=size+'px';
  wave.animate([{opacity:.65,transform:'translate(-50%,-50%) scale(.02)'},{opacity:.25,offset:.55},{opacity:0,transform:'translate(-50%,-50%) scale(1)'}],{duration:720,easing:'cubic-bezier(.2,.75,.2,1)'}).finished.catch(()=>{}).finally(()=>layer.remove());
 }
}
document.addEventListener('pointerdown',e=>{if(e.button!==0)return;const el=e.target instanceof Element?e.target.closest(actionable):null;if(el)press(el,e.clientX,e.clientY,e.pointerId);},{passive:true});
function finishPointer(e){const el=activePress.get(e.pointerId);if(el){activePress.delete(e.pointerId);releasePress(el);}}
window.addEventListener('pointerup',finishPointer,{passive:true});window.addEventListener('pointercancel',finishPointer,{passive:true});
document.addEventListener('keydown',e=>{if(e.repeat||!['Enter',' '].includes(e.key))return;const el=e.target instanceof Element?e.target.closest(actionable):null;if(el)press(el,null,null,'key');});
document.addEventListener('keyup',e=>{if(!['Enter',' '].includes(e.key))return;const el=activePress.get('key');if(el){activePress.delete('key');releasePress(el);}});
function clearPress(){for(const el of activePress.values()){pressAnims.get(el)?.cancel();pressAnims.delete(el);delete el.dataset.pressed;}activePress.clear();}
window.addEventListener('blur',clearPress);document.addEventListener('visibilitychange',clearPress);
new MutationObserver(()=>{if(!motion())clearPress();}).observe(root,{attributes:true,attributeFilter:['data-motion']});
const search=document.getElementById('search'),form=document.getElementById('search-form'),energy=form.querySelector('.search-energy');
let inputPulse=null,typingTimer=0;
function pulseInput(e){
 if(!motion()||e.isComposing)return;
 form.dataset.typing='true';clearTimeout(typingTimer);
 typingTimer=setTimeout(()=>{delete form.dataset.typing;},500);
 inputPulse?.cancel();
 inputPulse=energy.animate([{opacity:.9,transform:'scaleX(.22)'},{opacity:.65,transform:'scaleX(1)',offset:.58},{opacity:.32,transform:'scaleX(1)'}],{duration:490,easing:'cubic-bezier(.22,1,.36,1)'});
}
search.addEventListener('input',pulseInput);search.addEventListener('compositionend',pulseInput);
form.addEventListener('focusout',()=>{clearTimeout(typingTimer);delete form.dataset.typing;});
document.addEventListener('input',e=>{
 const field=e.target;
 if(!motion()||e.isComposing||field===search||!(field instanceof HTMLInputElement||field instanceof HTMLTextAreaElement)||!field.matches('textarea,input[type=text],input[type=url],input:not([type])'))return;
                                                                              
 window.gsap?.fromTo(field,{'--field-flash':.8},{'--field-flash':0,duration:.52,ease:'power2.out',overwrite:'auto'});
},{passive:true});
                                                                           
const feed47=document.getElementById('feed'), cards47=new WeakMap(), ns47='http://www.w3.org/2000/svg';
let active47=null, frame47=0, last47=0,pointerFrame52=0,pending52=null;
                                                                                  
const geometry52=new Map();
function resize47(s){
 const w=s.surface.clientWidth,h=s.surface.clientHeight;
 if(w<5||h<5)return;
 const radius=Math.max(0,(parseFloat(getComputedStyle(s.surface).borderTopLeftRadius)||0)-2);
 const key=w+'|'+h+'|'+radius;
 if(s.geometryKey===key)return;
 s.geometryKey=key;s.w=w;s.h=h;
 s.svg.setAttribute('viewBox','0 0 '+w+' '+h);
 s.path.setAttribute('width',String(w-4));s.path.setAttribute('height',String(h-4));
 s.path.setAttribute('rx',String(radius));
 let geometry=geometry52.get(key);
 if(!geometry){const length=s.path.getTotalLength();geometry={length,points:Array.from({length:160},(_,i)=>s.path.getPointAtLength(length*i/160))};if(geometry52.size>=48)geometry52.delete(geometry52.keys().next().value);geometry52.set(key,geometry);}
 s.length=geometry.length;s.points=geometry.points;
 s.path.setAttribute('stroke-dasharray',Math.round(s.length*.125)+' '+Math.round(s.length*.875));
}
const visible47=new IntersectionObserver(entries=>{for(const entry of entries)entry.target.toggleAttribute('data-warm47',entry.isIntersecting);},{rootMargin:'250px'});
const resizeObserver47=new ResizeObserver(entries=>{for(const e of entries){const s=cards47.get(e.target.closest('.card'));if(s)resize47(s);}});
function prepare47(card){
 if(cards47.has(card))return cards47.get(card);
 const surface=card.querySelector('.card-motion-surface');if(!surface)return null;
 const svg=document.createElementNS(ns47,'svg');svg.setAttribute('class','border-track47');svg.setAttribute('aria-hidden','true');
 const path=document.createElementNS(ns47,'rect');path.setAttribute('x','2');path.setAttribute('y','2');path.setAttribute('fill','none');path.setAttribute('stroke','#21466d');path.setAttribute('stroke-width','1.65');path.setAttribute('stroke-linecap','round');svg.append(path);surface.append(svg);
 const s={card,surface,svg,path,length:0,points:[],position:0,target:0};cards47.set(card,s);
 visible47.observe(card);resizeObserver47.observe(surface);resize47(s);return s;
}
function scan47(){for(const card of feed47.querySelectorAll('.card'))prepare47(card);}
scan47();
new MutationObserver(()=>{for(const card of feed47.querySelectorAll('.card')){const state=cards47.get(card);if(state)resize47(state);}}).observe(root,{attributes:true,attributeFilter:['data-shape']});
new MutationObserver(records=>{const added=new Set(),removed=new Set();for(const r of records){for(const n of r.removedNodes)if(n instanceof Element&&n.matches('.card'))removed.add(n);for(const n of r.addedNodes)if(n instanceof Element&&n.matches('.card'))added.add(n);}for(const n of removed){if(n.parentElement===feed47)continue;visible47.unobserve(n);const s=cards47.get(n);if(s){resizeObserver47.unobserve(s.surface);if(s===active47)clear47();cards47.delete(n);n.removeAttribute('data-warm47');s.svg.remove();}}for(const n of added)if(n.parentElement===feed47)prepare47(n);}).observe(feed47,{childList:true});
                                                                               
function orbit47(t){
 frame47=0;const s=active47;if(!s||!s.card.isConnected||!motion()){last47=0;return;}
 const dt=last47?Math.min(50,t-last47):16;last47=t;
 const d=((s.target-s.position+.5)%1+1)%1-.5;
 s.position=Math.abs(d)<.0008?s.target:(s.position+d*(1-Math.exp(-dt/65))+1)%1;
 s.path.setAttribute('stroke-dashoffset',String(-s.length*(s.position-.0625)));
 if(Math.abs(d)>=.0008)frame47=requestAnimationFrame(orbit47);else last47=0;
}
function clear47(){
 if(pointerFrame52)cancelAnimationFrame(pointerFrame52);pointerFrame52=0;pending52=null;
 if(!active47)return;
 active47.card.removeAttribute('data-pointer-tilt');
 for(const key of ['--pitch46','--yaw46','--panx46','--pany46'])active47.card.style.removeProperty(key);
 active47=null;
 if(frame47)cancelAnimationFrame(frame47);frame47=last47=0;
}
function point47(e){
 if(!motion()||e.pointerType==='touch'||scrollDialog?.open){clear47();return;}
 const card=e.target instanceof Element?e.target.closest('#feed .card'):null;
 if(card!==active47?.card){clear47();if(card){active47=prepare47(card);if(active47){if(!active47.length)resize47(active47);last47=0;}}if(active47)applyPointer52(e.clientX,e.clientY);return;}
 if(!active47)return;
                                                                           
 pending52={x:e.clientX,y:e.clientY};
 if(!pointerFrame52)pointerFrame52=requestAnimationFrame(()=>{pointerFrame52=0;const p=pending52;pending52=null;if(p&&active47)applyPointer52(p.x,p.y);});
}
function applyPointer52(clientX,clientY){
 const s=active47,card=s.card,r=card.getBoundingClientRect();
 const x=Math.max(-1,Math.min(1,2*(clientX-r.left)/Math.max(1,r.width)-1)),y=Math.max(-1,Math.min(1,2*(clientY-r.top)/Math.max(1,r.height)-1));
 const values=[['--pitch46',(-y*6).toFixed(3)+'deg'],['--yaw46',(x*7).toFixed(3)+'deg'],['--panx46',(-x*.65).toFixed(3)+'%'],['--pany46',(-y*.65).toFixed(3)+'%']];
 for(const [key,value] of values)if(card.style.getPropertyValue(key)!==value)card.style.setProperty(key,value);
                                                                                
                                                                              
 const w=s.w||r.width,h=s.h||r.height;
 const radius=Math.max(Math.abs(x),Math.abs(y));
 if(radius>.035&&s.points.length){
  const px=w*(.5+.5*x/radius),py=h*(.5+.5*y/radius);
  let nearest=0,best=Infinity;
  for(let i=0;i<s.points.length;i++){const p=s.points[i],d=(p.x-px)**2+(p.y-py)**2;if(d<best){best=d;nearest=i;}}
  s.target=nearest/s.points.length;
 }
 if(!card.hasAttribute('data-pointer-tilt')){s.position=s.target;s.path.setAttribute('stroke-dashoffset',String(-s.length*(s.position-.0625)));card.dataset.pointerTilt='';}
 if(!frame47&&s.position!==s.target)frame47=requestAnimationFrame(orbit47);
}
document.addEventListener('pointermove',point47,{passive:true,capture:true});
document.addEventListener('pointerover',point47,{passive:true,capture:true});
document.addEventListener('pointerout',e=>{if(active47&&!active47.card.contains(e.relatedTarget))clear47();},true);
window.addEventListener('blur',clear47);document.addEventListener('visibilitychange',clear47);
new MutationObserver(()=>{if(!motion())clear47();}).observe(root,{attributes:true,attributeFilter:['data-motion']});
