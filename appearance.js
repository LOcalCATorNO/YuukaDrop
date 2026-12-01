const storageName='yuuka-appearance-v3';
const defaults={shape:'rounded',theme:'night',density:'comfortable',motion:'full',fit:'cover',details:'show',submitter:'show',sort:'recent'};
const allowed={shape:['rounded','square'],theme:['lagoon','night'],density:['comfortable','compact','large'],motion:['full','auto','reduced'],fit:['cover','contain'],details:['show','hide'],submitter:['show','hide'],sort:['recent','popular','oldest']};
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let settings={...defaults};
try{const saved=JSON.parse(localStorage.getItem(storageName));for(const k of Object.keys(defaults))if(allowed[k].includes(saved?.[k]))settings[k]=saved[k];}catch{}
const root=document.documentElement;
function update(){root.dataset.shape=settings.shape;root.dataset.theme=settings.theme;root.dataset.motion=settings.motion==='full'||(settings.motion==='auto'&&!reducedMotion.matches)?'on':'off';root.dataset.compact=String(settings.density==='compact');for(const k of ['density','fit','details','submitter','sort'])root.dataset[k]=settings[k];try{localStorage.setItem(storageName,JSON.stringify(settings));}catch{}}
update();reducedMotion.addEventListener('change',update);
export function bindAppearance(form,onChange){
 const sync=()=>{for(const k of Object.keys(defaults))form.elements[k].value=settings[k];};sync();
 form.addEventListener('change',()=>{const previous={...settings};for(const k of Object.keys(defaults)){const val=form.elements[k].value;if(allowed[k].includes(val))settings[k]=val;}update();onChange?.(settings,previous);});
 form.querySelector('.settings-reset').onclick=()=>{const previous={...settings};settings={...defaults};sync();update();onChange?.(settings,previous);};
}
let observer;
export function reveal(elements){
 if(!('IntersectionObserver' in window))return;
 observer??=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;entry.target.classList.remove('reveal-pending');const el=entry.target;el.classList.add('arrived');observer.unobserve(el);const clean=e=>{if(e.target===el&&['rise38','rise39','reveal41','reveal42','reveal43'].includes(e.animationName)){el.removeEventListener('animationend',clean);setTimeout(()=>el.classList.remove('arrived'),300);}};el.addEventListener('animationend',clean);}}, {threshold:.08});
 for(const [i,el] of Array.from(elements).entries()){el.style.setProperty('--enter-delay',Math.min(i%4,3)*80+'ms');if(root.dataset.motion==='on')el.classList.add('reveal-pending');observer.observe(el);}
}
export function forgetReveals(elements){for(const el of elements)observer?.unobserve(el);}
const header=document.querySelector('.header');let queued=false;
function scrollState(){header.classList.toggle('scrolled',window.scrollY>24);queued=false;}
window.addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(scrollState);}},{passive:true});scrollState();
