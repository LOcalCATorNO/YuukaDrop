import { bindAppearance, reveal, forgetReveals } from './appearance.js?v=drop76';
import { supabaseUrl, supabasePublishableKey, youtubeApiKey } from './config.js?v=drop60';

const get = id => document.getElementById(id);
const dialog = get('dialog');
const modalBody = get('dialog-body');
const labels = {clip:'Видео',game:'Игры',meme:'Творчество (архив)',fanart:'Творчество',idea:'Идеи',cut:'Нарезки'};
const publicSections = {feed:{category:'clip',title:'Видео',description:'Видео, которые предложили для стрима.'},fanart:{category:'fanart',title:'Творчество',description:'Арты и творчество сообщества YuukaSan_.'},game:{category:'game',title:'Игры',description:'Игры, предложенные для стрима.'},idea:{category:'idea',title:'Идеи',description:'Идеи для будущих эфиров.'},cut:{category:'cut',title:'Нарезки',description:'Авторские нарезки сообщества. YouTube и Shorts.'}};
const categories = {clip:'Видео на стрим',game:'Предложить игру',fanart:'Творчество',idea:'Идея для стрима',cut:'Отправить нарезку'};
const states = {pending:'На проверке',published:'В ленте',rejected:'Отклонено'};
const roles = {developer:'Разработчик',streamer:'Повелитель',senior_moderator:'Старший модератор',moderator:'Модератор'};
const staffManager=()=>['developer','streamer'].includes(role);
let queueState='pending';
const pageSize = 18;
const customDomain60=/^(www\.)?yuukadrop\.me$/i.test(location.hostname);
const rootUrl = new URL(customDomain60?'/':'./', location.href).href;
const defaultBoard = {id:'07a1303c-8764-4327-97af-59a9f3d29748',title:'Общая предложка',description:'Клипы, мемы и идеи для ближайшего эфира.',open:true};
const exampleVideos = [
  ['MmB9b5njVbA','Official Minecraft Trailer','Minecraft',60],
  ['aqz-KE-bpKQ','Big Buck Bunny','Blender Foundation',635],
  ['dQw4w9WgXcQ','Never Gonna Give You Up','Rick Astley',213],
  ['L_jWHffIx5E','All Star','Smash Mouth',237],
  ['jNQXAC9IVRw','Me at the zoo','jawed',19],
  ['fJ9rUzIMcZQ','Bohemian Rhapsody','Queen Official',359],
  ['9bZkp7q19f0','Gangnam Style','PSY',252],
  ['kJQP7kiw5Fk','Despacito','Luis Fonsi',282]
].map(([id,title,author_name,duration]) => ({
  title,author_name,duration,demo:true,category:'clip',url:'https://www.youtube.com/watch?v='+id,
  image:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg'
}));
const dates = new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short'});
const oauthError = new URLSearchParams(location.hash.slice(1)).has('error');
let db, user, role, selected, toastTimer;
const sectionNames=new Set(['feed','fanart','game','idea','cut','saved','mine','admin','queue']);
const publicRoute=next=>['feed','fanart','game','idea','cut'].includes(next);
function routeSection(){const next=new URL(location.href).searchParams.get('section');return sectionNames.has(next)?next:'feed';}
function writeSection(next,mode='push'){const url=new URL(location.href);url.pathname=new URL(rootUrl).pathname;url.searchParams.delete('post');url.searchParams.delete('p');url.searchParams.delete('u');if(next==='feed')url.searchParams.delete('section');else url.searchParams.set('section',next);if(url.href!==location.href)history[mode==='replace'?'replaceState':'pushState'](null,'',url);}
let boards = [], posts = [], view = publicRoute(routeSection())?routeSection():'feed', filter = 'all', search = '', legacy = false;
let request = 0, boardRequest = 0;

const currentBoard = () => boards.find(board => board.id === selected);
const canManage = () => !legacy && ['streamer','senior_moderator','developer'].includes(role);
const displayName = () => user?.user_metadata?.preferred_username || user?.user_metadata?.name || 'Зритель';

function element(tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}
function icon(name) {
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace,'svg');
  const use = document.createElementNS(namespace,'use');
  use.setAttribute('href','#icon-'+name);
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('class','ui-icon');
  svg.append(use);
  return svg;
}
function httpUrl(value) {
  try {
    const url = new URL(value);
    return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password ? url.href : '';
  } catch { return ''; }
}
const isVideo80=category=>category==='clip'||category==='cut';
function youtubeVideo(raw) {
  if (!httpUrl(raw)) return null;
  const url = new URL(raw);
  const parts = url.pathname.split('/').filter(Boolean);
  let id;
  if (url.hostname === 'youtu.be') id = parts[0];
  else if (['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname)) {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else if (['shorts','live','embed'].includes(parts[0])) id = parts[1];
  }
  return /^[A-Za-z0-9_-]{11}$/.test(id || '') ? {
    id,url:'https://www.youtube.com/watch?v='+id,
    image:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg'
  } : null;
}
const videoTitles=new Map();
const cardPosts=new WeakMap();
function rememberVideoTitle(id,value){
  const title=Array.from(String(value||'').trim()).slice(0,100).join('');
  if(title)videoTitles.set(id,title);
  return title;
}
const youtubeEdge67=(kind,ids)=>supabaseUrl.replace(/\/$/,'')+'/functions/v1/youtube-metadata?'+new URLSearchParams({kind,ids:ids.join(',')});
let youtubeEdgeRetry67=0;
async function youtubeFetch67(kind,ids,part,signal){
  if(Date.now()>=youtubeEdgeRetry67){
    try{
      const response=await fetch(youtubeEdge67(kind,ids),{signal:signal?AbortSignal.any([signal,AbortSignal.timeout(9000)]):AbortSignal.timeout(9000)});
      if(response.ok)return response;
      const body=await response.json().catch(()=>({}));console.warn('YouTube server:',response.status,body.reason||body.error||'request failed');
      youtubeEdgeRetry67=Date.now()+60000;
    }catch(error){if(signal?.aborted)throw error;youtubeEdgeRetry67=Date.now()+60000;}
  }
  if(!youtubeApiKey)throw Error('YouTube server unavailable');
  const endpoint=new URL('https://www.googleapis.com/youtube/v3/'+kind);
  endpoint.search=new URLSearchParams({part,id:ids.join(','),key:youtubeApiKey});
  return fetch(endpoint,{signal:signal?AbortSignal.any([signal,AbortSignal.timeout(8000)]):AbortSignal.timeout(8000)});
}
async function youtubeTitle(video, signal) {
  if(videoTitles.has(video.id))return videoTitles.get(video.id);
  {
    try{
      const response=await youtubeFetch67('videos',[video.id],'snippet',signal);
      if(response.ok){const result=await response.json();const title=rememberVideoTitle(video.id,result.items?.[0]?.snippet?.title);if(title)return title;}
    }catch{}
  }
  if(signal?.aborted)return '';
  try {
    const endpoint = new URL('https://www.youtube.com/oembed');
    endpoint.search = new URLSearchParams({url:video.url,format:'json'});
    const response = await fetch(endpoint,{signal});
    if (response.ok) return rememberVideoTitle(video.id,(await response.json()).title);
  } catch {}
  return '';
}
function status(text) {
 const node=get('status');if(node.dataset.message===text)return;
 node.dataset.message=text;node.replaceChildren();
 if(!text)return;
 if(/^(Загружаю|Подключаю)/.test(text)){
 const dots=element('span','','dot-flashing');dots.setAttribute('aria-hidden','true');
 const wrap=element('span','','loading-dots');wrap.append(dots);node.append(wrap);
 }
 node.append(document.createTextNode(text));
}
function toast(text) {
  const node=get('toast');
  const confirmed=/^(Ссылка скопирована|Спасибо! Материал отправлен|Профиль сохранён|Добавлено в закреплённые|Откреплено)/.test(text);node.replaceChildren(icon(confirmed?'check55':'inbox'),element('span',text));node.classList.toggle('toast-success55',confirmed);if(confirmed)success55(node.querySelector('.ui-icon'));
  node.classList.remove('toast-out');
  if(document.documentElement.dataset.motion==='on')node.animate?.([{opacity:0,transform:'translateY(12px) scale(.97)'},{opacity:1,transform:'none'}],{duration:280,easing:'cubic-bezier(.2,.8,.2,1)'});
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{node.classList.add('toast-out');toastTimer=setTimeout(()=>{node.replaceChildren();node.classList.remove('toast-out');},180);},3600);
}
let disposeAttachment=null;
function releaseAttachment(){disposeAttachment?.();disposeAttachment=null;}
dialog.addEventListener('close',()=>{if(!dialog.open)releaseAttachment();});
let modalEpoch=0,modalClosing=null;
function openModal(title, template) {
  ++modalEpoch;modalClosing?.cancel();modalClosing=null;dialog.classList.remove('motion-closing');
  releaseAttachment();
  dialog.classList.remove('profile-dialog','material-dialog');
  const heading = element('h2',title);
  heading.id = 'dialog-title';
  modalBody.replaceChildren(heading);
  if (template) modalBody.append(get(template).content.cloneNode(true));
  if (!dialog.open) dialog.showModal();
  const form = modalBody.querySelector('form');

  if(form){form.noValidate=true;form.querySelector('input:not([type=hidden]):not([type=file]):not([type=radio]):not([type=range])')?.focus({preventScroll:true});}
  return form;
}
function protectDialog(form, busy) {
  form.dataset.busy = String(busy);
  get('close').disabled = busy;
  for (const control of form.elements) control.disabled = busy;
}
let ownProfile=null,profileReady=false;
const profileFields='user_id,display_name,username,bio,avatar_path,banner_path';
const imagekitEndpoint54='https://ik.imagekit.io/axmese6p6/';
const isImagekit54=path=>typeof path==='string'&&/^[0-9a-f-]{36}\/(?:(?:avatar|banner)-)?[0-9a-f-]{36}\.ik\.(jpg|png|webp|gif)$/.test(path);
function profileImage(path){return isImagekit54(path)?imagekitEndpoint54+'yuukadrop/profile-media/'+path:path&&db?httpUrl(db.storage.from('profile-media').getPublicUrl(path).data.publicUrl):'';}
async function uploadMedia54(bucket,path,file){
 const form=new FormData();form.append('bucket',bucket);form.append('path',path);form.append('file',file);
 const r=await db.functions.invoke('imagekit-media?action=upload',{body:form});
 if(r.error||r.data?.path!==path)throw Error('Не удалось загрузить изображение в ImageKit. Проверь размер файла или повтори позже.');
 return path;
}
async function removeMedia54(bucket,paths){
 const external=paths.filter(isImagekit54),local=paths.filter(p=>!isImagekit54(p));
 const results=await Promise.all([external.length?db.functions.invoke('imagekit-media?action=delete',{body:{paths:external}}):{},local.length?db.storage.from(bucket).remove(local):{}]);
 return {error:results.find(r=>r.error)?.error||null};
}
async function signedCovers54(paths){
 const external=[...new Set(paths.filter(isImagekit54))],local=[...new Set(paths.filter(p=>!isImagekit54(p)))];
 const batches=[];for(let i=0;i<external.length;i+=100)batches.push(external.slice(i,i+100));
 const [old,...fresh]=await Promise.all([local.length?db.storage.from('covers').createSignedUrls(local,1800):{},...batches.map(paths=>db.functions.invoke('imagekit-media?action=sign',{body:{paths}}).catch(()=>({})))]);
 return {data:[...(old.data||[]),...fresh.flatMap(r=>r.data?.data||[])]};
}
function googleAvatar(){return httpUrl(user?.user_metadata?.avatar_url||user?.user_metadata?.picture);}
function profileName(){return ownProfile?.display_name||displayName();}
function updateProfile() {
  const avatar = get('avatar');
  const fallback = get('avatar-text');
  const url = profileImage(ownProfile?.avatar_path)||googleAvatar();
  avatar.hidden = !url;
  fallback.hidden = Boolean(url);
  fallback.textContent = user ? (Array.from(profileName())[0]||'Я') : 'Войти';
  avatar.onerror=()=>{avatar.hidden=true;fallback.hidden=false;};
  if (url) avatar.src = url;
  else avatar.removeAttribute('src');
  get('profile').setAttribute('aria-label',user ? 'Профиль' : 'Войти');
}
let turnstile69Loader;
function loadTurnstile69(){
  if(window.turnstile)return Promise.resolve(window.turnstile);
  if(!turnstile69Loader)turnstile69Loader=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async=true;
    const timeout=setTimeout(()=>{script.remove();reject(Error('Turnstile timeout'));},12000);
    script.onload=()=>{clearTimeout(timeout);window.turnstile?resolve(window.turnstile):reject(Error('Turnstile unavailable'));};
    script.onerror=()=>{clearTimeout(timeout);script.remove();reject(Error('Turnstile unavailable'));};
    document.head.append(script);
  }).catch(error=>{turnstile69Loader=null;throw error;});
  return turnstile69Loader;
}
                                                                         
const emailPreview77 = true;                             
function emailAuth77(intent='none', initial='signin') {
  let address='', nextSend=0, seq=0, cleanup=()=>{};
  const validAddress=()=>address.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) && !address.endsWith('.invalid');
  const fail=(e)=>{
    const code=e?.code;
    if(code==='over_email_send_rate_limit'||code==='over_request_rate_limit'||e?.status===429)return 'Слишком много попыток. Попробуй немного позже.';
    if(code==='otp_expired')return 'Код неверный или устарел. Запроси новый.';
    if(code==='captcha_failed')return 'Не удалось пройти проверку безопасности. Повтори попытку.';
    if(code==='email_exists'||code==='user_already_exists')return 'Не удалось создать аккаунт. Попробуй войти или восстановить пароль.';
    if(code==='weak_password')return 'Пароль не соответствует требованиям безопасности.';
    if(code==='email_not_confirmed')return 'Почта ещё не подтверждена. Запроси код подтверждения.';
    return 'Не удалось выполнить действие. Проверь данные и попробуй снова.';
  };
  const ret=()=>sessionStorage.setItem('yuuka-return',JSON.stringify({intent,board:selected}));
  function stage(title,desc,submitText,handler,{captcha=false,back=true}={}){
    cleanup();const generation=++seq;
    openModal(title);
    const form=element('form','','auth77');form.setAttribute('aria-label',title);
    const intro=element('p',desc,'auth77-intro');
    const fields=element('div','','auth77-fields');
    const status=element('p','','auth77-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const submit=element('button',submitText,'auth77-submit primary');submit.type='submit';
    const links=element('div','','auth77-links');
    let busy=false, token='', widget=null, disposed=false, timer;
    const actions=[];
    const alive=()=>generation===seq&&form.isConnected&&dialog.open&&!disposed;
    const remove=()=>{disposed=true;clearInterval(timer);observer.disconnect();dialog.removeEventListener('close',closed);if(widget!==null){try{window.turnstile?.remove(widget);}catch{}widget=null;}};
    const closed=()=>{if(!dialog.open||!form.isConnected)remove();};
    const observer=new MutationObserver(()=>{if(!form.isConnected)remove();});
    cleanup=remove;
    const sync=()=>{submit.disabled=busy||(captcha&&!token);for(const a of actions)a.button.disabled=busy||!!a.disabled?.();};
    function field(label,type,autocomplete,value='',name=''){
      const wrap=element('label',label,'auth77-label'),input=element('input');input.type=type;input.autocomplete=autocomplete;input.value=value;input.name=name||autocomplete;input.required=true;
      if(type==='email'){input.maxLength=254;input.spellcheck=false;input.autocapitalize='none';}
      if(type==='password'){input.maxLength=128;}
      wrap.append(input);fields.append(wrap);return input;
    }
    function action(text,fn,disabled){const button=element('button',text,'auth77-link');button.type='button';button.onclick=()=>{if(!busy&&alive())fn();};links.append(button);actions.push({button,disabled});sync();return button;}
    if(back)action('Другие способы входа',()=>{cleanup();++seq;login(intent);});
    form.append(intro,fields);
    let capHost, capStatus;
    if(captcha){capHost=element('div','','auth77-captcha');capStatus=element('p','Проверка безопасности…','auth77-hint');form.append(capHost,capStatus);}
    form.append(status,submit,links);modalBody.append(form);
    observer.observe(modalBody,{childList:true});dialog.addEventListener('close',closed);
    const reset=()=>{token='';if(widget!==null)try{window.turnstile?.reset(widget);}catch{}sync();};
    if(captcha)loadTurnstile69().then(api=>{if(!alive())return;widget=api.render(capHost,{sitekey:'0x4AAAAAAGbXtq2cEJ-iWC0z',theme:document.documentElement.dataset.theme==='night'?'dark':'light',size:'flexible',language:'ru',callback:t=>{if(!alive())return;token=t;capStatus.textContent='';sync();},'expired-callback':()=>{token='';capStatus.textContent='Проверка обновляется…';sync();},'error-callback':()=>{token='';capStatus.textContent='Проверка недоступна. Открой окно заново.';sync();}});}).catch(()=>{if(alive())capStatus.textContent='Не удалось загрузить проверку безопасности.';});
    form.addEventListener('submit',async e=>{e.preventDefault();if(!alive()||busy||(captcha&&!token)||!form.reportValidity())return;busy=true;status.textContent='';submit.textContent='Подожди…';sync();try{await handler(token,()=>alive(),msg=>{status.textContent=msg;});}catch(e){if(alive())status.textContent=fail(e);}finally{busy=false;if(alive()){submit.textContent=submitText;if(captcha)reset();else sync();}}});
    sync();return {field,action,status,submit,form,tick(fn){timer=setInterval(()=>{if(alive()){fn();sync();}},500);}};
  }
  function signin(){
    const s=stage('Вход / регистрация','Войди по почте или старому логину ЮкаДроп.','Войти',async token=>{const identifier=email.value.trim().toLowerCase();address=identifier.includes('@')?identifier:'';const target=address?(validAddress()?address:''):(/^[a-z0-9_]{3,24}$/.test(identifier)?identifier+'@accounts.yuukadrop.invalid':'');if(!target)throw Error('email');ret();const {error}=await db.auth.signInWithPassword({email:target,password:pass.value,options:{captchaToken:token}});if(error){sessionStorage.removeItem('yuuka-return');throw error;}},{captcha:true});
    const email=s.field('Почта или логин','text','username',address),pass=s.field('Пароль','password','current-password');email.maxLength=254;email.spellcheck=false;email.autocapitalize='none';
    s.action('Нет аккаунта? Зарегистрироваться',()=>{address=email.value.includes('@')?email.value.trim():'';signup();});s.action('Забыли пароль?',()=>{address=email.value.includes('@')?email.value.trim():'';send('recovery',false);});
  }
  function signup(){
    const s=stage('Регистрация','Создай аккаунт, чтобы отправлять материалы и общаться.','Получить код',async(token,alive)=>{address=email.value.trim().toLowerCase();if(!validAddress())throw Error('email');if(pass.value!==again.value){again.setCustomValidity('Пароли не совпадают');again.reportValidity();return;}const nick=name.value.trim();if(!nick||nick.length>24)throw Error('nick');ret();const {data,error}=await db.auth.signUp({email:address,password:pass.value,options:{captchaToken:token,data:{name:nick},emailRedirectTo:rootUrl}});if(error){sessionStorage.removeItem('yuuka-return');throw error;}if(data?.session){sessionStorage.removeItem('yuuka-return');await db.auth.signOut({scope:'local'});if(alive())s.status.textContent='Подтверждение почты отключено на сервере. Обратись к администратору.';return;}nextSend=Date.now()+60000;pass.value=again.value='';if(alive())code('signup');},{captcha:true});
    const name=s.field('Ник','text','nickname');name.minLength=2;name.maxLength=24;
    const email=s.field('Электронная почта','email','email',address),pass=s.field('Пароль','password','new-password'),again=s.field('Повтори пароль','password','new-password');pass.minLength=again.minLength=8;again.addEventListener('input',()=>again.setCustomValidity(''));pass.addEventListener('input',()=>again.setCustomValidity(''));s.action('Уже есть аккаунт? Войти',signin);
  }
  function send(kind,resend){
    const recovery=kind==='recovery';
    const s=stage(recovery?'Восстановление пароля':'Подтверждение почты',recovery?'Укажи адрес аккаунта. Если он существует, мы отправим код.':'Запроси новый код подтверждения.','Отправить код',async(token,alive,msg)=>{address=email.value.trim().toLowerCase();if(!validAddress())throw Error('email');if(Date.now()<nextSend){msg('Повторная отправка пока недоступна.');return;}const result=recovery?await db.auth.resetPasswordForEmail(address,{captchaToken:token,redirectTo:rootUrl}):await db.auth.resend({type:'signup',email:address,options:{captchaToken:token,emailRedirectTo:rootUrl}});if(result.error)throw result.error;nextSend=Date.now()+60000;if(alive())code(kind);},{captcha:true});
    const email=s.field('Электронная почта','email','email',address);if(resend&&validAddress())email.readOnly=true;s.action('Назад ко входу',signin);
  }
  function code(kind){
    const recovery=kind==='recovery';
    const s=stage(recovery?'Код восстановления':'Подтверждение почты',(recovery?'Если аккаунт существует, код придёт на ':'Если адрес доступен для регистрации, код придёт на ')+address+'. Проверь папку «Спам». Если уже входил через Google или Twitch, используй тот же способ входа или восстановление пароля.','Подтвердить',async(token,alive)=>{const entered=otp.value.trim();if(!/^\d{6}$/.test(entered))throw Error('code');if(!recovery)ret();else sessionStorage.removeItem('yuuka-return');const {data,error}=await db.auth.verifyOtp({email:address,token:entered,type:recovery?'recovery':'email'});if(error){sessionStorage.removeItem('yuuka-return');throw error;}if(!data?.session)throw Error('session');if(recovery){const uid=data.session.user.id;setTimeout(()=>{if(user?.id===uid)changePassword(uid);},0);}else if(alive()){dialog.close();toast('Почта подтверждена');}});
    const otp=s.field('Код из письма','text','one-time-code');otp.inputMode='numeric';otp.pattern='[0-9]{6}';otp.maxLength=6;otp.classList.add('auth77-code');otp.addEventListener('input',()=>{otp.value=otp.value.replace(/\D/g,'').slice(0,6);});
    const resend=s.action('Отправить повторно',()=>send(kind,true),()=>Date.now()<nextSend);const count=()=>{const left=Math.max(0,Math.ceil((nextSend-Date.now())/1000));resend.textContent=left?'Повторить через '+left+' с':'Отправить повторно';};count();s.tick(count);otp.focus();
  }
  function changePassword(uid){
    const s=stage('Новый пароль','Установи новый пароль для аккаунта.','Сохранить пароль',async(token,alive,msg)=>{if(user?.id!==uid)throw Error('session');if(pass.value!==again.value){again.setCustomValidity('Пароли не совпадают');again.reportValidity();return;}const {error}=await db.auth.updateUser({password:pass.value});if(error)throw error;pass.value=again.value='';if(alive())dialog.close();toast('Пароль обновлён');},{back:false});
    const pass=s.field('Новый пароль','password','new-password'),again=s.field('Повтори пароль','password','new-password');pass.minLength=again.minLength=8;again.addEventListener('input',()=>again.setCustomValidity(''));pass.addEventListener('input',()=>again.setCustomValidity(''));
  }
  initial==='signup'?signup():signin();
}

function login(intent = 'none') {
  openModal('Вход в предложку');
  modalBody.append(element('p','Выбери удобный способ входа, чтобы отправлять материалы и сохранять их.'));
  const options=element('div','','oauth-options'),errorLine=element('p','','error');
  errorLine.setAttribute('role','alert');
  const buttons=[];
  for(const [provider,name] of [['google','Google'],['twitch','Twitch']]){
    const button=element('button','','oauth-button oauth-'+provider);
    button.type='button';button.dataset.provider=provider;
    const mark=provider==='twitch'?icon('twitch'):element('span','G','google-mark');
    button.append(mark,element('span','Продолжить через '+name),icon('arrow'));
    buttons.push(button);options.append(button);
    button.onclick=async()=>{
      buttons.forEach(b=>b.disabled=true);errorLine.textContent='';
      try{
        sessionStorage.setItem('yuuka-return',JSON.stringify({intent,board:selected}));
        const {error}=await db.auth.signInWithOAuth({provider,options:{redirectTo:rootUrl}});
        if(error)throw error;
      }catch{buttons.forEach(b=>b.disabled=false);sessionStorage.removeItem('yuuka-return');errorLine.textContent='Не удалось открыть вход через '+name+'. Попробуй позже.';}
    };
  }
  const form=element('form','','password-login65');
  const loginField=element('input'),password=element('input'),submit=element('button','Войти','primary');
  loginField.name='username';loginField.type='text';loginField.autocomplete='username';loginField.autocapitalize='none';loginField.spellcheck=false;loginField.required=true;loginField.maxLength=24;loginField.placeholder='Логин';
  password.name='password';password.type='password';password.autocomplete='current-password';password.required=true;password.maxLength=128;password.placeholder='Пароль';
  submit.type='submit';submit.disabled=false;
  for(const [caption,field] of [['Логин',loginField],['Пароль',password]]){const label=element('label',caption);label.append(field);form.append(label);}
  const captchaHost=element('div');
  const captchaStatus=element('p','Проверка безопасности…','muted');
  captchaHost.style.margin='12px 0';captchaHost.setAttribute('aria-label','Проверка безопасности');
  form.append(captchaStatus,captchaHost,submit);
  let captchaToken='',widget=null,captchaGeneration=0;
  function clearCaptcha(){++captchaGeneration;captchaToken='';if(widget!==null){window.turnstile?.remove(widget);widget=null;}captchaHost.replaceChildren();}
  function resetCaptcha(){captchaToken='';submit.disabled=true;if(widget!==null)window.turnstile?.reset(widget);}
  async function mountCaptcha(){
    clearCaptcha();const generation=captchaGeneration;submit.disabled=true;captchaStatus.textContent='Проверка безопасности…';
    try{const api=await loadTurnstile69();if(generation!==captchaGeneration||!form.isConnected||!dialog.open)return;
      widget=api.render(captchaHost,{sitekey:'0x4AAAAAAGbXtq2cEJ-iWC0z',theme:'auto',size:'flexible',language:'ru',
        callback:token=>{if(generation!==captchaGeneration)return;captchaToken=token;captchaStatus.textContent='Проверка пройдена';submit.disabled=back.disabled;},
        'expired-callback':()=>{captchaToken='';submit.disabled=true;captchaStatus.textContent='Проверка обновляется…';},
        'error-callback':()=>{captchaToken='';submit.disabled=true;captchaStatus.textContent='Проверка недоступна. Попробуй вернуться и открыть вход снова.';}
      });
    }catch{if(generation===captchaGeneration)captchaStatus.textContent='Не удалось загрузить проверку. Попробуй открыть вход снова.';}
  }
  dialog.addEventListener('close',clearCaptcha,{once:true});
  const passwordOption=element('button','','oauth-button oauth-password');
  passwordOption.type='button';
  passwordOption.append(icon('login66'),element('span','Войти по логину и паролю'),icon('arrow'));
  if(emailPreview77){
    const button=element('button','','oauth-button oauth-password');button.type='button';
    button.append(icon('login66'),element('span','Вход / регистрация'),icon('arrow'));
    button.onclick=()=>emailAuth77(intent,'signin');options.append(button);buttons.push(button);
  }else{options.append(passwordOption);buttons.push(passwordOption);}
  const back=element('button','','oauth-button oauth-password auth-back66');
  back.type='button';back.append(icon('arrow'),element('span','Другие способы входа'));
  const intro=modalBody.firstElementChild;
  const showMethods=()=>{clearCaptcha();password.value='';errorLine.textContent='';modalBody.replaceChildren(intro,options,errorLine);passwordOption.focus();};
  passwordOption.onclick=()=>{errorLine.textContent='';modalBody.replaceChildren(form,back,errorLine);loginField.focus();mountCaptcha();};
  back.onclick=showMethods;
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(submit.disabled||!captchaToken)return;
    const name=loginField.value.trim().toLowerCase();
    if(!/^[a-z0-9_]{3,24}$/.test(name)){errorLine.textContent='Проверь логин и пароль.';return;}
    submit.disabled=true;back.disabled=true;buttons.forEach(b=>b.disabled=true);errorLine.textContent='';submit.textContent='Входим…';
    try{
      sessionStorage.setItem('yuuka-return',JSON.stringify({intent,board:selected}));
      const {error}=await db.auth.signInWithPassword({email:name+'@accounts.yuukadrop.invalid',password:password.value,options:{captchaToken}});
      if(error)throw error;
      password.value='';
    }catch{sessionStorage.removeItem('yuuka-return');errorLine.textContent='Не удалось войти. Проверь логин и пароль.';back.disabled=false;buttons.forEach(b=>b.disabled=false);submit.textContent='Войти';resetCaptcha();}
  });
  modalBody.append(options,errorLine);
}
function profileVisual(p,fallbackAvatar=''){
  const wrap=element('div','','profile-visual');
  const banner=element('div','','profile-banner');
  const bg=profileImage(p.banner_path);
  if(bg){const img=coverImage(bg);img.loading='eager';img.onerror=()=>img.remove();banner.append(img);}
  const avatar=element('div','','profile-large-avatar');
  const letter=element('span',Array.from(p.display_name||'Я')[0]||'Я');
  avatar.append(letter);
  const src=profileImage(p.avatar_path)||httpUrl(fallbackAvatar);
  if(src){const img=coverImage(src);img.loading='eager';img.onerror=()=>img.remove();avatar.append(img);}
  wrap.append(banner,avatar);return wrap;
}
function profileNick59(value){const s=String(value||'').trim().replace(/^@/,'').normalize('NFC').toLowerCase();return /^[a-zа-яё0-9_]{3,24}$/u.test(s)?s:'';}
function routeProfile59(){const url=new URL(location.href);let nick=url.searchParams.get('u');if(!nick&&customDomain60){try{nick=decodeURIComponent(url.pathname.match(/^\/u\/([^/]+)\/?$/)?.[1]||'');}catch{}}return profileNick59(nick);}
function profileUrl59(nick){const url=new URL(rootUrl);if(customDomain60)url.pathname='/u/'+encodeURIComponent(nick);else url.searchParams.set('u',nick);return url.href;}
let profileRequest59=0;
async function openProfileNick59(nick){const token=++profileRequest59;const epoch=modalEpoch;try{const r=await db.from('profiles').select(profileFields).eq('username',nick).maybeSingle();if(token!==profileRequest59||epoch!==modalEpoch)return;if(r.error||!r.data){toast('Пользователь не найден');return;}if(routeProfile59()===nick&&customDomain60)history.replaceState(null,'',profileUrl59(nick));showProfileCard(r.data,{own:r.data.user_id===user?.id,fallbackAvatar:r.data.user_id===user?.id?googleAvatar():''});}catch{if(token===profileRequest59)toast('Не удалось открыть профиль');}}
dialog.addEventListener('close',()=>{const url=new URL(location.href);if(routeProfile59()){url.searchParams.delete('u');url.pathname=new URL(rootUrl).pathname;history.replaceState(null,'',url);}});
const relations60=new Map();
async function loadRelations60(){const uid=user?.id;if(!uid)return;const r=await db.from('user_relations60').select('target_id,kind').eq('user_id',uid);if(r.error||uid!==user?.id)return;relations60.clear();for(const row of r.data||[]){if(!relations60.has(row.target_id))relations60.set(row.target_id,new Set());relations60.get(row.target_id).add(row.kind);}}
function blockedGate60(){const ids=[...relations60].filter(([,k])=>k.has('block')).map(([id])=>id).filter(id=>/^[0-9a-f-]{36}$/.test(id));return ids.length?'or(author_id.is.null,author_id.not.in.('+ids.join(',')+'))':'';}
async function changeRelation60(uid,kind,enabled){const actor=user?.id;if(!actor)return false;const r=await db.rpc('set_relation60',{target_user:uid,relation_kind:kind,enabled});if(r.error||user?.id!==actor){toast('Не удалось изменить настройку');return false;}await loadRelations60();if(kind==='block'){popularCache=null;loadPosts();get('material-page').querySelector('.comments-section')?.dispatchEvent(new Event('yuuka:comments'));}return true;}
function relationButtons60(uid,actions){const follow=element('button','','profile-copy59'),block=element('button','','profile-copy59');follow.type=block.type='button';const sync=()=>{const kinds=relations60.get(uid);const blocked=kinds?.has('block');follow.textContent=kinds?.has('follow')?'Отписаться':'Подписаться';follow.disabled=!!blocked;block.textContent=blocked?'Разблокировать':'Скрыть пользователя';};sync();for(const [button,kind] of [[follow,'follow'],[block,'block']])button.onclick=async()=>{follow.disabled=block.disabled=true;const enabled=!relations60.get(uid)?.has(kind);await changeRelation60(uid,kind,enabled);block.disabled=false;sync();};actions.append(follow,block);}
async function manageRelations60(){openModal('Подписки и чёрный список');dialog.classList.add('profile-dialog');const panel=element('div','','profile-post-list59');modalBody.append(panel);async function render(){await loadRelations60();if(!panel.isConnected)return;panel.replaceChildren();const ids=[...relations60.keys()];if(!ids.length){panel.append(element('p','Список пока пуст','muted'));return;}const r=await db.from('profiles').select('user_id,display_name,username').in('user_id',ids);if(!panel.isConnected)return;const names=new Map((r.data||[]).map(x=>[x.user_id,x]));for(const [id,kinds] of relations60){const row=element('div','','profile-post59');const p=names.get(id);row.append(element('strong',p?.display_name||'Пользователь'));for(const kind of kinds){const b=element('button',kind==='block'?'Разблокировать':'Отписаться','profile-copy59');b.onclick=async()=>{b.disabled=true;await changeRelation60(id,kind,false);render();};row.append(b);}panel.append(row);}}render();}
function editPending60(post){if(!user||post.author_id!==user.id||post.status!=='pending')return;openModal('Редактирование материала');const form=element('form','','post-compose58'),title=element('input'),body=element('textarea'),url=element('input'),note=element('p','','error'),send=element('button','Сохранить','primary');title.value=post.title;title.maxLength=100;title.required=true;body.value=post.body||'';body.maxLength=2000;body.rows=5;url.value=post.url||'';url.maxLength=500;url.type='url';send.type='submit';for(const [name,node] of [['Заголовок',title],['Описание',body],['Ссылка',url]]){const label=element('label',name);label.append(node);form.append(label);}form.append(element('p','Изображения сохранятся. Материал останется на проверке.','muted'),note,send);modalBody.append(form);form.onsubmit=async e=>{e.preventDefault();if(!title.value.trim())return;const raw=url.value.trim();let link=raw?httpUrl(raw):'';if(isVideo80(post.category))link=youtubeVideo(raw)?.url||'';if(post.category==='game')link=steamGame(raw)?.url||'';if((raw&&!link)||(isVideo80(post.category)&&!link)){note.textContent='Проверь ссылку.';return;}const values={target_id:post.id,new_title:title.value.trim(),new_body:body.value.trim(),new_url:link};protectDialog(form,true);try{const r=await db.rpc('edit_pending60',values);if(r.error){note.textContent=r.error.code==='23505'?'Такой материал уже есть.':'Не удалось сохранить: возможно, модерация уже завершена.';return;}dialog.close();if(materialOpen)closeMaterial(false);loadPosts();toast('Материал обновлён');}finally{protectDialog(form,false);}};}
function publicProfileDetails59(p,own,info,card){
 const uid=p.user_id||(own?user?.id:null);if(!uid||!db)return;
 const actions=element('div','','profile-actions59');
 if(user&&uid!==user.id)relationButtons60(uid,actions);else if(own&&user){const manage=element('button','Подписки и чёрный список','profile-copy59');manage.type='button';manage.onclick=manageRelations60;actions.append(manage);}
 if(p.username){const copy=element('button','','profile-copy59');copy.type='button';copy.append(icon('link'),element('span','Ссылка на профиль'));copy.onclick=async()=>{const url=profileUrl59(p.username);try{await navigator.clipboard.writeText(url);toast('Ссылка скопирована');}catch{let input=actions.querySelector('input');if(!input){input=element('input');input.readOnly=true;actions.append(input);}input.value=url;input.select();}};actions.append(copy);}
 const metrics=element('div','','profile-metrics59');metrics.hidden=true;info.append(metrics,actions);
 db.rpc('profile_summary59',{target_user:uid}).then(r=>{const data=r.data?.[0];if(!card.isConnected||r.error||!data)return;
 if(!own&&roles[data.staff_role])info.insertBefore(element('span',roles[data.staff_role],'admin-role'),metrics);
 const items=[[Number(data.published_count)||0,'Публикации'],[Number(data.received_likes)||0,'Лайки']];
 if(data.joined_on){const date=new Date(data.joined_on+'T00:00:00Z');if(!Number.isNaN(date.getTime()))items.push([new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(date),'На сайте с']);}
 for(const [value,label] of items){const tile=element('div','','profile-metric59');tile.append(element('strong',String(value)),element('small',label));metrics.append(tile);}metrics.hidden=false;
 }).catch(()=>{});
 const section=element('section','','profile-posts59'),toggle=element('button','Публикации пользователя','profile-post-toggle59'),list=element('div','','profile-post-list59');toggle.type='button';toggle.setAttribute('aria-expanded','false');list.hidden=true;section.append(toggle,list);card.append(section);
 let offset=0,loaded=false,busy=false;
 const more=element('button','Показать ещё','profile-more59');more.type='button';
 async function load(){if(busy)return;busy=true;more.remove();const loading=element('p','Загрузка…','muted');list.append(loading);try{const {data,error}=await db.from('posts').select('id,short_code,title,category,created_at,likes_count').eq('author_id',uid).eq('status','published').eq('is_demo',false).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+11);if(!card.isConnected)return;if(error)throw Error();loaded=true;if(!data?.length&&offset===0)list.append(element('p','Пока нет публикаций','muted'));for(const post of data||[]){const link=element('a','','profile-post59');link.href=shareUrl53(post);link.append(element('span',post.title),element('small',(labels[post.category]||'Публикация')+' · '+dates.format(new Date(post.created_at))));list.append(link);}offset+=(data||[]).length;if(data?.length===12)list.append(more);}catch{if(card.isConnected){list.append(element('p','Не удалось загрузить публикации','muted'),more);}}finally{loading.remove();busy=false;}}
 more.onclick=load;toggle.onclick=()=>{list.hidden=!list.hidden;toggle.setAttribute('aria-expanded',String(!list.hidden));if(!list.hidden&&!loaded)load();};
}
function showProfileCard(p,{own=false,fallbackAvatar=''}={}){
  openModal(own?'Мой профиль':'Профиль');
  dialog.classList.add('profile-dialog');
  const card=element('div','','profile-card');
  card.append(profileVisual(p,fallbackAvatar));
  const info=element('div','','profile-info');
  info.append(element('h3',p.display_name||'Зритель'));
  if(p.username)info.append(element('p','@'+p.username,'profile-handle'));
  if(own)info.append(element('span',roles[role]||'Зритель','admin-role'));
  if(p.bio)info.append(element('p',p.bio,'profile-bio'));
  card.append(info);modalBody.append(card);
  publicProfileDetails59(p,own,info,card);
  if(!own)return;
  const edit=element('button','Редактировать профиль','primary');
  edit.onclick=editProfile;
  if(!profileReady){edit.disabled=true;modalBody.append(element('p','Для настройки профиля требуется обновление базы.','muted'));}
  modalBody.append(edit);
  const details=document.createElement('details');details.className='profile-account';
  const summary=element('summary','Аккаунт');details.append(summary,element('code',user.id,'account-id'));
  const copy=element('button','Скопировать UUID');copy.onclick=async()=>{try{await navigator.clipboard.writeText(user.id);toast('UUID скопирован');}catch{toast('Скопируй UUID вручную');}};
  const out=element('button','Выйти','profile-signout');out.onclick=async()=>{out.disabled=true;const {error}=await db.auth.signOut();if(error){out.disabled=false;toast('Не удалось выйти');return;}dialog.close();};
  details.append(copy,out);
  const identityBox=element('div','','identity-box');
  const linked=user.identities?.some(i=>i.provider==='twitch');
  if(linked)identityBox.append(element('span','Twitch подключён','identity-status'));
  else{
    const twitch=element('button','','oauth-button oauth-twitch');twitch.type='button';twitch.append(icon('twitch'),element('span','Привязать Twitch'));
    twitch.onclick=async()=>{twitch.disabled=true;try{const {error}=await db.auth.linkIdentity({provider:'twitch',options:{redirectTo:rootUrl}});if(error)throw error;}catch{twitch.disabled=false;toast('Не удалось привязать Twitch. Проверь настройки входа или попробуй позже.');}};
    identityBox.append(twitch,element('p','Привязка сохраняет существующий профиль.','muted'));
  }
  details.append(identityBox);modalBody.append(details);
}
function profile(){
  if(!db)return;
  if(!user){login();return;}
  showProfileCard(ownProfile||{display_name:displayName()},{own:true,fallbackAvatar:googleAvatar()});
}
async function openAuthor(post){
  if(!post.author_id)return;
  if(user?.id===post.author_id){profile();return;}
  const {data}=await db.from('profiles').select(profileFields).eq('user_id',post.author_id).maybeSingle();
  showProfileCard(data||{display_name:post.author_name},{fallbackAvatar:post.author_avatar});
}

                                                                         
let usernameGate81=null;
function cancelUsername81(){if(usernameGate81)usernameGate81.finish(false);}
function requireUsername81(uid){
  if(!uid||user?.id!==uid)return Promise.resolve(false);
  if(ownProfile?.username)return Promise.resolve(true);
  cancelUsername81();
  return new Promise(resolve=>{
    const gate={finish:null};usernameGate81=gate;
    openModal('Выбери юзернейм');
    const form=element('form','','auth77 username81');
    form.append(element('p','Это твой уникальный @username в ЮкаДроп. По нему тебя смогут найти и упоминать.','auth77-intro'));
    const label=element('label','Юзернейм','auth77-label'),input=element('input');
    input.type='text';input.name='username';input.autocomplete='username';input.autocapitalize='none';input.spellcheck=false;input.required=true;input.minLength=4;input.maxLength=24;input.placeholder='Например, yuukafan';label.append(input);
    const note=element('p','От 4 до 24 букв, цифр или _. Без пробелов.','muted');
    const error=element('p','','error');error.setAttribute('role','alert');
    const submit=element('button','Продолжить','primary auth77-submit');submit.type='submit';
    const logout=element('button','Выйти из аккаунта','auth77-link');logout.type='button';
    form.append(label,note,error,submit,logout);modalBody.append(form);get('close').disabled=true;
    let busy=false,done=false;
    function prevent(e){if(!done)e.preventDefault();}
    function reopen(){if(!done&&user?.id===uid&&!dialog.open){dialog.showModal();input.focus();}}
    dialog.addEventListener('cancel',prevent);dialog.addEventListener('close',reopen);
    gate.finish=(ok)=>{if(done)return;done=true;dialog.removeEventListener('cancel',prevent);dialog.removeEventListener('close',reopen);if(usernameGate81===gate)usernameGate81=null;get('close').disabled=false;if(ok&&dialog.open&&form.isConnected)dialog.close();resolve(ok);};
    input.addEventListener('input',()=>{error.textContent='';input.removeAttribute('aria-invalid');});
    const setBusy=b=>{busy=b;input.disabled=submit.disabled=logout.disabled=b;submit.textContent=b?'Сохраняем…':'Продолжить';};
    logout.onclick=async()=>{if(busy)return;setBusy(true);try{const r=await db.auth.signOut({scope:'local'});if(r.error)throw r.error;gate.finish(false);if(form.isConnected&&dialog.open)dialog.close();}catch{if(!done){setBusy(false);error.textContent='Не удалось выйти. Попробуй ещё раз.';}}};
    form.onsubmit=async e=>{
      e.preventDefault();if(busy||done||user?.id!==uid)return;
      const nick=input.value.trim().replace(/^@/,'').normalize('NFC').toLowerCase();input.value=nick;
      if(!/^[a-zа-яё0-9_]{4,24}$/u.test(nick)){error.textContent='От 4 до 24 букв, цифр или _. Без пробелов.';input.setAttribute('aria-invalid','true');input.focus();return;}
      setBusy(true);error.textContent='';
      try{
        if(!profileReady)await loadOwnProfile(uid);
        if(!profileReady)throw Error('Не удалось загрузить профиль. Попробуй ещё раз.');
        if(done||user?.id!==uid)return;
        if(ownProfile?.username){gate.finish(true);return;}
        const name=Array.from(String(displayName()||'Зритель').trim()||'Зритель').slice(0,50).join('');
        const result=ownProfile?.user_id?await db.from('profiles').update({username:nick}).eq('user_id',uid).select(profileFields).single():await db.from('profiles').insert({user_id:uid,display_name:name,username:nick}).select(profileFields).single();
        if(done||user?.id!==uid)return;
        if(result.error){if(result.error.code==='23505')throw Error('Этот юзернейм уже занят. Выбери другой.');throw Error('Не удалось сохранить юзернейм. Попробуй ещё раз.');}
        if(!result.data?.username)throw Error('Профиль не сохранился. Попробуй ещё раз.');
        ownProfile=result.data;profileReady=true;updateProfile();gate.finish(true);toast('Юзернейм сохранён');
      }catch(e){if(!done){error.textContent=e.message;input.setAttribute('aria-invalid','true');}}
      finally{if(!done){setBusy(false);input.focus();}}
    };
    input.focus();
  });
}

async function loadOwnProfile(id){
  const {data,error}=await db.from('profiles').select(profileFields).eq('user_id',id).maybeSingle();
  if(user?.id!==id)return;
  profileReady=!error;ownProfile=data||null;updateProfile();
}
function bindProfileCrop(form,media,draw,errorLine){
  const editor=form.querySelector('.crop-editor'),canvas=editor.querySelector('canvas'),ctx=canvas.getContext('2d');
  const slider=editor.querySelector('.crop-zoom'),percent=editor.querySelector('.crop-percent'),apply=editor.querySelector('.crop-apply'),original=editor.querySelector('.crop-original');
  let state=null,seq=0,drag=null;
  function close(){seq++;if(state?.url)URL.revokeObjectURL(state.url);state=null;drag=null;editor.hidden=true;apply.disabled=false;original.disabled=false;}
  function render(){
    if(!state?.image)return;
    const {image}=state, w=canvas.width,h=canvas.height;
    const fit=state.kind==='banner'?Math.min:Math.max;
    const base=fit(w/image.naturalWidth,h/image.naturalHeight),scale=base*state.zoom;
    const iw=image.naturalWidth*scale,ih=image.naturalHeight*scale;
    const limitX=Math.max(0,(iw-w)/2),limitY=Math.max(0,(ih-h)/2);
    state.x=Math.max(-limitX,Math.min(limitX,state.x));state.y=Math.max(-limitY,Math.min(limitY,state.y));
    ctx.clearRect(0,0,w,h);ctx.imageSmoothingQuality='high';
    if(state.kind==='banner'&&state.backdrop)ctx.drawImage(state.backdrop,0,0);
    ctx.drawImage(image,(w-iw)/2+state.x,(h-ih)/2+state.y,iw,ih);
    slider.value=String(state.zoom);percent.value=Math.round(state.zoom*100)+'%';
  }
  function zoom(value){if(!state?.image)return;const next=Math.max(state.kind==='banner'?.5:1,Math.min(4,Number(value)));const ratio=next/state.zoom;state.x*=ratio;state.y*=ratio;state.zoom=next;render();}
  async function open(kind,file){
    if(!form.isConnected)return;
    close();const token=seq;const url=URL.createObjectURL(file),image=new Image();
    state={kind,file,url,image:null,zoom:1,x:0,y:0};
    editor.hidden=false;editor.dataset.kind=kind;editor.querySelector('.crop-title').textContent=kind==='avatar'?'Кадрирование аватара':'Кадрирование обложки';
    canvas.width=kind==='avatar'?512:1200;canvas.height=kind==='avatar'?512:300;
    slider.min=kind==='banner'?'0.5':'1';
    ctx.clearRect(0,0,canvas.width,canvas.height);slider.value='1';percent.value='100%';
    apply.disabled=true;original.hidden=!(kind==='banner'||file.type==='image/gif'||file.type==='image/webp');original.disabled=true;
    editor.querySelector('.crop-note').textContent=kind==='banner'?'100% — изображение целиком. Уменьшай или приближай ползунком. Без кадрирования сохраняется оригинал.':original.hidden?'Перетащи изображение мышью или пальцем.':'Кадрирование сохраняет статичный кадр. Без кадрирования анимация сохранится.';
    try{image.src=url;await image.decode();if(seq!==token||!state)return;if(image.naturalWidth*image.naturalHeight>32000000||image.naturalWidth>10000||image.naturalHeight>10000)throw Error('too large');state.image=image;if(kind==='banner'){const backdrop=document.createElement('canvas');backdrop.width=canvas.width;backdrop.height=canvas.height;const b=backdrop.getContext('2d');const scale=Math.max(backdrop.width/image.naturalWidth,backdrop.height/image.naturalHeight)*1.15;const bw=image.naturalWidth*scale,bh=image.naturalHeight*scale;b.fillStyle='#a9c5e1';b.fillRect(0,0,backdrop.width,backdrop.height);b.filter='blur(28px)';b.drawImage(image,(backdrop.width-bw)/2,(backdrop.height-bh)/2,bw,bh);state.backdrop=backdrop;}render();apply.disabled=false;original.disabled=false;editor.scrollIntoView({block:'nearest',behavior:document.documentElement.dataset.motion==='on'?'smooth':'instant'});}
    catch{if(seq===token){close();errorLine.textContent='Не удалось прочитать картинку или она превышает 32 Мп.';}}
  }
  slider.oninput=()=>zoom(slider.value);
  editor.querySelector('.crop-minus').onclick=()=>zoom((state?.zoom||1)-.1);
  editor.querySelector('.crop-plus').onclick=()=>zoom((state?.zoom||1)+.1);
  editor.querySelector('.crop-reset').onclick=()=>{if(state){state.x=state.y=0;state.zoom=1;render();}};
  editor.querySelector('.crop-cancel').onclick=close;
  canvas.addEventListener('pointerdown',e=>{if(!state?.image)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId||!state)return;const bounds=canvas.getBoundingClientRect();state.x+=(e.clientX-drag.x)*canvas.width/bounds.width;state.y+=(e.clientY-drag.y)*canvas.height/bounds.height;drag.x=e.clientX;drag.y=e.clientY;render();});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>{drag=null;});
  canvas.addEventListener('wheel',e=>{if(!state?.image)return;e.preventDefault();zoom(state.zoom*Math.exp(-e.deltaY*.0015));},{passive:false});
  canvas.addEventListener('keydown',e=>{if(!state?.image)return;const step=e.shiftKey?25:8;const dirs={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]};if(!dirs[e.key])return;e.preventDefault();state.x+=dirs[e.key][0];state.y+=dirs[e.key][1];render();});
  function commit(file){const {kind,file:source}=state;media[kind].file=file;media[kind].source=source;close();draw(kind);}
  original.onclick=()=>{if(state?.image)commit(state.file);};
  apply.onclick=()=>{if(!state?.image)return;const token=seq;apply.disabled=true;original.disabled=true;canvas.toBlob(blob=>{if(seq!==token||!state)return;if(!blob){apply.disabled=false;original.disabled=false;errorLine.textContent='Не удалось сохранить кадр.';return;}const ext=blob.type==='image/webp'?'webp':'png';commit(new File([blob],'crop.'+ext,{type:blob.type}));},'image/webp',.92);};
  return {open,close,active:()=>!editor.hidden};
}
function editProfile(){
  if(!user||!profileReady)return;
  const id=user.id,old=ownProfile||{};
  const form=openModal('Редактирование профиля','profile-form');
  dialog.classList.add('profile-dialog');
  const fields=form.elements, errorLine=form.querySelector('.error');
  fields.display_name.value=old.display_name||displayName();
  fields.username.value=old.username||'';
  const normalizeNick=value=>value.trim().replace(/^@/,'').normalize('NFC').toLowerCase();
  function nickError(message){const node=form.querySelector('#nick-error');node.textContent=message;node.hidden=!message;fields.username.setAttribute('aria-invalid',String(!!message));}
  fields.username.addEventListener('input',()=>nickError(''));
  fields.username.addEventListener('blur',()=>{fields.username.value=normalizeNick(fields.username.value);});
  fields.bio.value=old.bio||'';
  const media={avatar:{path:old.avatar_path||null,file:null,preview:null},banner:{path:old.banner_path||null,file:null,preview:null}};
  const letter=form.querySelector('.profile-avatar-letter');
  const crop=bindProfileCrop(form,media,draw,errorLine);
  function draw(kind){
    const item=media[kind],img=form.querySelector('[data-preview='+kind+']');
    if(item.preview)URL.revokeObjectURL(item.preview);
    item.preview=item.file?URL.createObjectURL(item.file):null;
    const src=item.preview||profileImage(item.path)||(kind==='avatar'?googleAvatar():'');
    img.hidden=!src;if(src)img.src=src;else img.removeAttribute('src');
    if(kind==='avatar')letter.textContent=Array.from(fields.display_name.value.trim()||'Я')[0];
    form.querySelector('[data-crop-media='+kind+']').hidden=!(item.file||item.path);
  }
  function bioCount(){form.querySelector('.bio-count').textContent=fields.bio.value.length+' / 300';}
  fields.bio.addEventListener('input',bioCount);fields.display_name.addEventListener('input',()=>{letter.textContent=Array.from(fields.display_name.value.trim()||'Я')[0];});bioCount();
  for(const kind of ['avatar','banner']){
    draw(kind);
    fields[kind].addEventListener('change',()=>{
      const file=fields[kind].files[0];if(!file)return;
      if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)||file.size>5242880){errorLine.textContent='Выбери JPG, PNG, WebP или GIF до 5 МБ.';fields[kind].value='';return;}
      errorLine.textContent='';fields[kind].value='';crop.open(kind,file);
    });
    form.querySelector('[data-reset-media='+kind+']').onclick=()=>{crop.close();media[kind].path=null;media[kind].file=null;media[kind].source=null;fields[kind].value='';draw(kind);};
    form.querySelector('[data-crop-media='+kind+']').onclick=async()=>{try{const source=media[kind].source||media[kind].file;if(source){crop.open(kind,source);return;}const response=await fetch(profileImage(media[kind].path));if(!response.ok)throw Error();const blob=await response.blob();crop.open(kind,new File([blob],'image',{type:blob.type}));}catch{errorLine.textContent='Не удалось открыть изображение. Загрузи его заново.';}};
  }
  const cleanup=()=>{crop.close();for(const item of Object.values(media))if(item.preview){URL.revokeObjectURL(item.preview);item.preview=null;}};
  dialog.addEventListener('close',cleanup,{once:true});
  form.onsubmit=async event=>{
    event.preventDefault();if(form.dataset.busy==='true'||user?.id!==id)return;
    if(crop.active()){errorLine.textContent='Сначала примени кадрирование или нажми отмену.';return;}
    const name=fields.display_name.value.trim(),username=normalizeNick(fields.username.value),bio=fields.bio.value.trim();
    fields.username.value=username;errorLine.textContent='';nickError('');
    if(!name){errorLine.textContent='Укажи имя.';fields.display_name.focus();return;}
    if(!username||(!/^[a-zа-яё0-9_]{4,24}$/u.test(username)&&username!==old.username)){nickError('От 4 до 24 букв, цифр или _. Без пробелов.');fields.username.focus();return;}
    protectDialog(form,true);errorLine.textContent='';
    const uploaded=[];
    try{
      const row={display_name:name,username,bio,avatar_path:media.avatar.path,banner_path:media.banner.path};
      for(const kind of ['avatar','banner']){
        const file=media[kind].file;if(!file)continue;
        const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'}[file.type];
        const path=id+'/'+kind+'-'+crypto.randomUUID()+'.ik.'+ext;
        await uploadMedia54('profile-media',path,file);
        uploaded.push(path);row[kind+'_path']=path;
      }
      const result=old.user_id?await db.from('profiles').update(row).eq('user_id',id).select(profileFields).single():await db.from('profiles').insert({...row,user_id:id}).select(profileFields).single();
      if(result.error){if(result.error.code==='23505'){nickError('Этот ник уже занят.');throw Error('Выбери другой ник.');}throw Error(result.error.code==='23514'?'База отклонила данные. Проверь SQL для русских ников.':'Не удалось сохранить профиль.');}
      const obsolete=['avatar','banner'].map(kind=>old[kind+'_path']).filter(path=>path&&path!==row.avatar_path&&path!==row.banner_path);
      if(obsolete.length)await removeMedia54('profile-media',obsolete);
      ownProfile=result.data;updateProfile();cleanup();profile();toast('Профиль сохранён');loadPosts();
    }catch(error){if(uploaded.length)await removeMedia54('profile-media',uploaded);errorLine.textContent=error.message;}
    finally{protectDialog(form,false);}
  };
}
function updateNavigation() {
  for (const button of get('views').querySelectorAll('button')) {
    if (button.dataset.view === view) button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
  get('views').querySelector('[data-view=queue]').hidden = !role;
  get('notices').hidden=!user;
  get('views').querySelector('[data-view=admin]').hidden = !role;
  get('queue-states').hidden = view!=='queue'||!role;
  syncHome();
  get('toolbar').hidden = view==='admin';
  get('new-board').hidden = !canManage();
  get('board-management').hidden = true;
}
function syncHome(){document.body.dataset.section=view;}
function renderSectionHeading() {
  const section = publicSections[view];
  const heading = get('board-name');
  const title = section?.title || (view === 'saved' ? 'Закреплённые' : view === 'mine' ? 'Мои посты' : view==='admin'?'Админ-панель':'Модерация');
  if (heading.textContent !== title && document.documentElement.dataset.motion === 'on') {
    heading.animate?.([{opacity:.2,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:310,easing:'cubic-bezier(.2,.8,.2,1)'});
  }
  heading.textContent = title;
  get('board-description').textContent = section?.description || (view === 'saved' ? 'Твоя личная подборка материалов.' : view === 'mine' ? 'Статус твоих материалов.' : view==='admin'?'Управление ЮкаДропом · '+(roles[role]||''):'Управление материалами выбранной предложки.');
  get('search').placeholder = view==='feed'?'Поиск видео':section ? 'Поиск: '+section.title.toLowerCase() : 'Поиск';
}
function renderBoards() {
  const board = currentBoard();
  get('boards').replaceChildren(...boards.map(item => {
    const button = element('button','','board-option');
    button.append(element('span',item.title),element('small',item.open ? 'Принимает посты' : 'Приём закрыт'));
    if (item.id === selected) button.setAttribute('aria-current','true');
    button.onclick = () => {
      if (selected === item.id) return;
      chooseBoard(item.id);
      get('boards').querySelector('[aria-current]')?.focus({preventScroll:true});
    };
    return button;
  }));
  renderSectionHeading();
  get('new-post').disabled = !board?.open;
  const newPost = get('new-post');
  if (board && !board.open) newPost.textContent = 'Приём закрыт';
  else newPost.replaceChildren(icon('plus'),element('span','Отправить'));
  const toggle = get('toggle-board');
  toggle.hidden = true;
  toggle.textContent = board?.open ? 'Закрыть приём' : 'Открыть приём';
}
async function loadBoards(preferred) {
  const key = ++boardRequest;
  const {data,error} = await db.from('boards').select('*').order('created_at').order('id');
  if (key !== boardRequest) return;
  legacy = error?.code === 'PGRST205';
  get('board-error').textContent = legacy && role ? 'Для отдельных предложек нужно обновить базу.' : '';
  if (legacy) boards = [defaultBoard];
  else if (error) {
    get('board-error').textContent = 'Не удалось загрузить список предложек.';
    return;
  } else boards = data;
  const candidates = [preferred,selected,new URL(location.href).searchParams.get('board')];
  selected = candidates.find(id => boards.some(board => board.id === id)) ?? boards[0]?.id;
  renderBoards();
  updateNavigation();
}
function chooseBoard(id) {
  closeMaterial(false);
  selected = id;
  const url = new URL(location.href);
  if(id===defaultBoard.id)url.searchParams.delete('board');else url.searchParams.set('board',id);
  history.replaceState(null,'',url);
  renderBoards();
  loadPosts();
}
function selectView(next,routeMode='push'){return selectViewNow(next,routeMode);}
function selectViewNow(next,routeMode='push') {
  closeMaterial(false,routeMode==='none');
  if (['mine','saved'].includes(next) && !user) { login(next); return; }
  if (['admin','queue'].includes(next)&&!role)return;
  if(!sectionNames.has(next))return;
  if(routeMode!=='none')writeSection(next,routeMode);
  view = next;
  if ((!['feed','cut'].includes(next) && sortMode === 'popular')||(sortMode==='likes'&&!['fanart','idea'].includes(next))) setSort('recent',false);
  else if(['feed','cut'].includes(next)&&document.documentElement.dataset.sort==='popular')setSort('popular',false);
  syncSort();
  filter = 'all';
  search = '';
  get('search').value = '';
  cancelSearch();syncSearchControl();
  updateNavigation();
  renderSectionHeading();
  renderFilters();
  window.scrollTo({top:0,behavior:'instant'});
  animateSection();
  const nav=get('views'),active=nav.querySelector('[aria-current=page]');if(active&&nav.scrollWidth>nav.clientWidth){const nr=nav.getBoundingClientRect(),ar=active.getBoundingClientRect();if(ar.left<nr.left||ar.right>nr.right)nav.scrollTo({left:nav.scrollLeft+ar.left-nr.left-(nr.width-ar.width)/2,behavior:document.documentElement.dataset.motion==='on'?'smooth':'instant'});}
  loadPosts();
}
let sectionAnimations=[];
function animateSection(){
 for(const n of sectionAnimations)n.classList.remove('section-enter','animate__animated','animate__fadeInDown');
 sectionAnimations=[];
 if(!canAnimate())return;
 const content=document.querySelector('.content'),targets=[content.querySelector('.section-heading'),get('toolbar'),get('queue-states')].filter(n=>n&&!n.hidden);
 for(const [i,n] of targets.entries()){
 n.style.setProperty('--section-delay',(i*65)+'ms');n.classList.add('section-enter','animate__animated','animate__fadeInDown');
 const done=e=>{if(e.target===n&&e.animationName==='fadeInDown'){n.classList.remove('section-enter','animate__animated','animate__fadeInDown');n.removeEventListener('animationend',done);}};
 n.addEventListener('animationend',done);sectionAnimations.push(n);
 }
}
window.addEventListener('popstate',async()=>{if(!db)return;const nick=routeProfile59();if(nick){await openProfileNick59(nick);return;}const id=routePost53();if(id){await openLinkedPost53(id);return;}++linkEpoch53;let next=routeSection();if((['mine','saved'].includes(next)&&!user)||(['admin','queue'].includes(next)&&!role)){next='feed';writeSection(next,'replace');}const board=new URL(location.href).searchParams.get('board')||defaultBoard.id;if(board&&boards.some(b=>b.id===board)){selected=board;renderBoards();}selectView(next,'none');});
function renderFilters() {
  const choices = view === 'mine' ? states : labels;
  const filters = get('filters');
  filters.hidden = Boolean(publicSections[view]);
  if (filters.hidden) { filters.replaceChildren(); return; }
  filters.replaceChildren(...Object.entries({all:'Все',...choices}).map(([value,label]) => {
    const button = element('button','');
    if (view !== 'mine' && value !== 'all') button.append(icon(value));
    button.append(element('span',label));
    button.setAttribute('aria-pressed',String(value === filter));
    button.onclick = () => {
      filter = value;
      for (const option of filters.children) option.setAttribute('aria-pressed',String(option === button));
      loadPosts();
    };
    return button;
  }));
}
function empty(title, detail) {
  const box = element('div','','empty');
  const illustration=element('div','','empty-symbol56');illustration.append(icon(search?'search':view==='saved'?'pin':view==='queue'?'review':publicSections[view]?.category||'inbox'));box.append(illustration,element('h3',title),element('p',detail));
  return box;
}
function coverImage(url, className = '') {
  const img = element('img','',className);
  img.referrerPolicy='no-referrer';
  img.decoding='async';
  const yt=/^https:\/\/i\.ytimg\.com\/vi\/([A-Za-z0-9_-]{11})\/hqdefault\.jpg$/.exec(url);
  if(yt){img.addEventListener('error',event=>{event.stopImmediatePropagation();img.src=url;},{once:true,capture:true});img.src=youtubeEdge67('thumb',[yt[1]]);}else img.src=url;
  img.alt = '';
  img.loading = 'lazy';if(className==='author-avatar'){img.addEventListener('load',()=>motionEffect55(img,[{opacity:0},{opacity:1}],240),{once:true});}
  return img;
}
const videoDurations = new Map(exampleVideos.map(video => [youtubeVideo(video.url).id,video.duration]));
const videoChannels = new Map(),unavailableVideos56=new Set();
const videoViews = new Map();
let sortMode = document.documentElement.dataset.sort || 'recent';
let popularCache = null;
const channelImages = new Map();

function comparePopularity(a,b){const av=videoViews.get(youtubeVideo(a.url)?.id)??-1,bv=videoViews.get(youtubeVideo(b.url)?.id)??-1;return bv-av||String(b.created_at||'').localeCompare(String(a.created_at||''));}
let youtubeStatsRetryAt=0;
async function fetchViewCounts(rows){
 const ids=[...new Set(rows.map(row=>youtubeVideo(row.url)?.id).filter(Boolean))].filter(id=>!videoViews.has(id));
 if(!ids.length)return true;
 if(Date.now()<youtubeStatsRetryAt)return false;
 try{
 for(let i=0;i<ids.length;i+=50){
   const response=await youtubeFetch67('videos',ids.slice(i,i+50),'statistics');if(!response.ok){console.warn('YouTube statistics:',response.status,(await response.json().catch(()=>({}))).error?.errors?.[0]?.reason||'request failed');youtubeStatsRetryAt=Date.now()+60000;return false;}
   for(const item of (await response.json()).items??[])if(item.statistics?.viewCount!=null)videoViews.set(item.id,Number(item.statistics.viewCount));
 }
 return true;
 }catch(err){console.warn('YouTube statistics unavailable',err?.name);youtubeStatsRetryAt=Date.now()+60000;return false;}
}
function durationLabel(seconds) {
  const minutes = Math.floor(seconds / 60);
  const tail = String(seconds % 60).padStart(2,'0');
  return minutes < 60 ? minutes+':'+tail : Math.floor(minutes/60)+':'+String(minutes%60).padStart(2,'0')+':'+tail;
}

async function fillDurations(cards) {
  const ids = [...new Set(cards.map(card => card.dataset.videoId).filter(Boolean))];
  if (!ids.length) return;
  try {
    const missing = ids.filter(id => !videoChannels.has(id)||!videoTitles.has(id));
    for(let offset=0;offset<missing.length;offset+=50){
      const pending=missing.slice(offset,offset+50);
      const response=await youtubeFetch67('videos',pending,'contentDetails,snippet,statistics');
      if (!response.ok) {
        console.warn('YouTube videos API:',response.status,(await response.json().catch(()=>({}))).error?.errors?.[0]?.reason || 'request failed');
        return;
      }
      const results=(await response.json()).items??[];const returned=new Set(results.map(x=>x.id));for(const id of pending){if(returned.has(id))unavailableVideos56.delete(id);else unavailableVideos56.add(id);}
      for (const item of results) {
        const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(item.contentDetails?.duration ?? '');
        if (match) videoDurations.set(item.id,Number(match[1]||0)*3600+Number(match[2]||0)*60+Number(match[3]||0));
        if (item.statistics?.viewCount != null) videoViews.set(item.id,Number(item.statistics.viewCount));
        rememberVideoTitle(item.id,item.snippet?.title);
        if (item.snippet?.channelId) videoChannels.set(item.id,{id:item.snippet.channelId,title:item.snippet.channelTitle});
      }
    }
    const channels = [...new Set(ids.map(id=>videoChannels.get(id)?.id).filter(id=>id && !channelImages.has(id)))];
    for(let offset=0;offset<channels.length;offset+=50){
      const res=await youtubeFetch67('channels',channels.slice(offset,offset+50),'snippet');
      if (res.ok) for (const channel of (await res.json()).items ?? []) channelImages.set(channel.id,channel.snippet?.thumbnails?.default?.url);
      else console.warn('YouTube channels API:',res.status,(await res.json().catch(()=>({}))).error?.errors?.[0]?.reason || 'request failed');
    }
    for (const card of cards) {
      if(unavailableVideos56.has(card.dataset.videoId)&&!card.querySelector('.video-unavailable56'))card.querySelector('.cover')?.append(element('span','Видео недоступно','video-unavailable56'));
      const actualTitle=videoTitles.get(card.dataset.videoId);
      if(actualTitle){const post=cardPosts.get(card);if(post)post.title=actualTitle;const heading=card.querySelector('h3');if(heading){highlight56(heading.querySelector('a')||heading,actualTitle);heading.title=actualTitle;}const cover=card.querySelector('.cover');if(cover)cover.setAttribute('aria-label',(cover.tagName==='A'?'Смотреть на YouTube: ':'Открыть пост: ')+actualTitle);}
      const seconds = videoDurations.get(card.dataset.videoId);
      if (seconds) { const tag = card.querySelector('.tag'); tag.textContent = durationLabel(seconds); tag.hidden = false; }
      const channel = videoChannels.get(card.dataset.videoId);
      if (!channel || card.querySelector('.channel-meta')) continue;
      const meta = element('div','','channel-meta');
      const avatar = httpUrl(channelImages.get(channel.id));
      if (avatar) { const img = coverImage(avatar,'author-avatar'); img.onerror=()=>img.remove(); meta.append(img); }
      meta.append(element('span',channel.title || 'YouTube'));
      if (card.dataset.demo === 'true') card.querySelector('.byline')?.replaceWith(meta);
      else card.querySelector('h3').after(meta);
    }
  } catch (error) { console.warn('YouTube metadata unavailable:',error.name); }
}
let personalPins=new Set(),pinOrderDirty=false;
const isArt=post=>['fanart','meme'].includes(post?.category);
const canVoteOn=post=>isArt(post)||post?.category==='idea';
function reorderPins(){
 const feed=get('feed');const cards=[...feed.querySelectorAll(':scope > .card')];const old=new Map(cards.map(card=>[card,card.getBoundingClientRect()]));
 const rank=post=>personalPins.has(post?.id)?1:0;
 const compare=(a,b)=>rank(b)-rank(a)||(sortMode==='likes'?Number(b?.likes_count||0)-Number(a?.likes_count||0):0)||(sortMode==='popular'?comparePopularity(a,b):((sortMode==='oldest'?1:-1)*(String(a?.created_at||'').localeCompare(String(b?.created_at||''))||String(a?.id||'').localeCompare(String(b?.id||'')))));
 cards.sort((a,b)=>compare(cardPosts.get(a),cardPosts.get(b)));for(const card of cards){card.classList.toggle('is-pinned',!!rank(cardPosts.get(card)));feed.append(card);}
 posts.sort(compare);pinOrderDirty=true;popularCache=null;
 if(document.documentElement.dataset.motion==='on')for(const card of cards){const first=old.get(card),last=card.getBoundingClientRect();if(first&&(Math.abs(first.x-last.x)>1||Math.abs(first.y-last.y)>1))card.animate?.([{transform:'translate('+(first.x-last.x)+'px,'+(first.y-last.y)+'px)'},{transform:'none'}],{duration:430,easing:'cubic-bezier(.2,.8,.2,1)'});}
}
async function loadPins(){
 const uid=user?.id;if(!uid){personalPins.clear();return false;}
 const result=await db.from('personal_pins').select('post_id').eq('user_id',uid);
 if(user?.id!==uid||result.error)return false;
 personalPins=new Set((result.data||[]).map(x=>x.post_id));return true;
}
function pinButton(post){
 const b=element('button','','card-pin');b.type='button';b.append(icon('pin'));b.dataset.pinId=post.id;
 const sync=()=>{const saved=personalPins.has(post.id);b.setAttribute('aria-pressed',String(saved));b.title=saved?'Открепить':'Закрепить';b.setAttribute('aria-label',b.title);};sync();
 b.onclick=async e=>{e.stopPropagation();if(!user){login('saved');return;}const uid=user.id;const saved=personalPins.has(post.id);b.disabled=true;
 const result=saved?await db.from('personal_pins').delete().eq('post_id',post.id).eq('user_id',uid):await db.from('personal_pins').insert({post_id:post.id,user_id:uid});
 b.disabled=false;if(user?.id!==uid)return;if(result.error){toast('Не удалось изменить закреп');return;}if(saved)personalPins.delete(post.id);else personalPins.add(post.id);
 for(const node of document.querySelectorAll('[data-pin-id]'))if(node.dataset.pinId===post.id){node.setAttribute('aria-pressed',String(!saved));node.title=saved?'Закрепить':'Открепить';node.setAttribute('aria-label',node.title);motionEffect55(node.querySelector('.ui-icon'),[{rotate:'0deg',scale:1},{rotate:saved?'18deg':'-20deg',scale:1.22,offset:.45},{rotate:'0deg',scale:1}],420);}
 toast(saved?'Откреплено':'Добавлено в закреплённые');reorderPins();if(view==='saved'&&saved&&!materialOpen)loadPosts();};
 return b;
}
function postCard(post) {
  const card = element('article','','card');
  cardPosts.set(card,post);
  card.classList.toggle('is-pinned',personalPins.has(post.id));
  const video = isVideo80(post.category) ? youtubeVideo(post.url) : null;
  if (video) card.dataset.videoId = video.id;
  if (post.demo) card.dataset.demo = 'true';
  const direct = Boolean(video && view !== 'queue');
  card.dataset.category = post.category;
  card.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch')card.classList.add('is-hovered');});
  card.addEventListener('pointerleave',()=>card.classList.remove('is-hovered'));
  card.addEventListener('pointercancel',()=>card.classList.remove('is-hovered'));
  const cover = element(direct ? 'a' : 'button','','cover');
  if (direct) {
    cover.href = httpUrl(post.url);
    cover.target = '_blank';
    cover.rel = 'noopener noreferrer';
    card.classList.add('video-card');
  } else cover.onclick = () => showPost(post);
  cover.dataset.type = post.category;
  cover.setAttribute('aria-label',(direct ? 'Смотреть на YouTube: ' : 'Открыть пост: ')+post.title);
  const placeholder = element('span','','cover-fallback');
  placeholder.append(icon(post.category));
  cover.append(placeholder);
  if (post.image) {
    const img = coverImage(post.image);
    img.addEventListener('error',() => img.remove(),{once:true});
    cover.append(img);
  }
  const seconds = video && videoDurations.get(video.id);
  const tag = element('span',seconds ? durationLabel(seconds) : labels[post.category],'tag');
  if (video && !seconds) tag.hidden = true;
  cover.append(tag);if(post.images?.length>1){const badge=element('span',String(post.images.length)+' фото','multi-cover56');cover.append(badge);}
  const body = element('div','','card-body');
  const byline = element('div','','byline');
  const initial = element('span',Array.from(post.author_name)[0],'author-avatar');
  const avatar = httpUrl(post.author_avatar);
  if (avatar) {
    const image = coverImage(avatar,'author-avatar');
    image.addEventListener('error',() => image.replaceWith(initial),{once:true});
    byline.append(image);
  } else byline.append(initial);
  if(post.author_id){const author=element('button',post.author_name,'author-link');author.onclick=event=>{event.stopPropagation();openAuthor(post);};bindAuthorPreview56(author,post);bindAuthorPreview56(initial,post);if(byline.querySelector('img'))bindAuthorPreview56(byline.querySelector('img'),post);byline.append(author);}else byline.append(element('span',post.author_name));
  if (video && !post.demo) byline.classList.add('submitted-by');
  if (post.created_at) {
    const date = new Date(post.created_at);
    const time = element('time',dates.format(date));
    time.dateTime = date.toISOString();
    byline.append(time);
  }
  const heading = element('h3',post.title);highlight56(heading,post.title);
  heading.title=post.title;
  if (direct) {
    const titleLink = element('a',post.title,'video-title');highlight56(titleLink,post.title);
    titleLink.href = cover.href;
    titleLink.target = cover.target;
    titleLink.rel = cover.rel;
    heading.replaceChildren(titleLink);
  }
  const plainIdea=post.category==='idea'&&!post.image;
  const tools=element('div','','card-tools');
  body.append(heading,byline);
  if(post.is_demo)card.classList.add('demo-post');

  if(user&&post.id&&post.status==='published'){const flag=element('button','','card-report');flag.append(icon('flag'));flag.title='Пожаловаться';flag.setAttribute('aria-label',flag.title);flag.onclick=e=>{e.stopPropagation();openReport(post.id,null);};tools.append(flag);}
  if(user?.id===post.author_id&&post.status==='pending'&&!post.is_demo){const edit=element('button','','card-manage');edit.title='Редактировать материал';edit.setAttribute('aria-label',edit.title);edit.append(icon('edit56'));edit.onclick=e=>{e.stopPropagation();editPending60(post);};tools.append(edit);}
  if(post.id&&post.status==='published'){tools.append(pinButton(post));tools.append(shareButton53(post));}
  if(role&&post.id&&view!=='queue'){const manage=element('button','','card-manage');manage.append(icon('settings'));manage.title='Управление материалом';manage.setAttribute('aria-label',manage.title);manage.onclick=e=>{e.stopPropagation();showPost(post);};tools.append(manage);}
  if (post.body) body.append(description56(post.body,'card-description'));if(post.rejection_reason&&post.status==='rejected')body.append(element('p','Причина: '+post.rejection_reason,'rejection56'));
  if(post.id&&post.status==='published'&&canVoteOn(post))body.append(artActions(post,true));
  if (!publicSections[view]&&view!=='saved') body.append(element('span',states[post.status],'state'));
  if(plainIdea){card.classList.add('text-card','idea-text-card');const top=element('div','','idea-card-top');const label=element('button','','idea-open');label.type='button';label.append(icon('idea'),element('span','Идея'));label.onclick=()=>showPost(post);top.append(label,tools);card.append(top,body);}else{card.append(cover,body);body.append(tools);}
  if (direct) card.addEventListener('click',event => { if (!event.target.closest('a,button') && !window.getSelection()?.toString()) window.open(cover.href,'_blank','noopener,noreferrer'); });
  else body.addEventListener('click',event=>{if(!event.target.closest('button,a'))showPost(post);});
  const surface=element('div','','card-motion-surface');
  surface.append(...Array.from(card.children));card.append(surface);card.addEventListener('contextmenu',e=>openContext56(e,post,card));
  return card;
}
async function loadPosts(append = false,refreshLimit=0,quiet=false) {
  let limit=Math.max(pageSize,refreshLimit);
  if(append&&pinOrderDirty){limit=posts.length+pageSize;append=false;}
  if(!append)pinOrderDirty=false;
  if(view==='admin'){await renderAdmin();return;}
  const key = ++request;
  const feed = get('feed');
  const more = get('more');
  more.hidden = true;
  for (const retry of feed.querySelectorAll('[data-retry]')) retry.remove();
  if (!append && !quiet) {
    posts = [];
    forgetReveals(feed.children);
    feed.replaceChildren();
  }
  if (!db || !selected) {feed.removeAttribute('aria-busy');return;}
  if(!append&&!quiet){feed.setAttribute('aria-busy','true');feed.append(...Array.from({length:8},()=>{const sk=element('div','','card-skeleton');sk.setAttribute('aria-hidden','true');sk.append(element('div','','skeleton-cover'),element('div','','skeleton-line'),element('div','','skeleton-line short'));return sk;}));}
  if(user){const ok=await loadPins();if(key!==request)return;if(view==='saved'&&!ok){feed.replaceChildren();feed.removeAttribute('aria-busy');status('Не удалось загрузить закрепы.');return;}}
  if(view==='saved'&&!personalPins.size){feed.replaceChildren();feed.removeAttribute('aria-busy');feed.append(empty('Пока ничего не закреплено','Нажми значок закрепа на понравившемся материале.'));status('');return;}

  const after = append ? posts.at(-1) : null;
  if(!quiet)status('Загружаю посты…');
  const ascending = sortMode === 'oldest';
  const popular = sortMode === 'popular' && ['feed','cut'].includes(view);const byLikes=sortMode==='likes'&&['fanart','idea'].includes(view);
  const operator = ascending ? 'gt' : 'lt';
  const withPins=Boolean(user);
  const makeQuery = () => {let q=db.from(withPins?'posts_with_pins':'posts').select('id,title,body,url,category,status,author_id,author_name,author_avatar,cover_path,created_at,is_demo,stream_seen_at,board_id,short_code,likes_count,rejection_reason,extra_cover_paths'+(withPins?',is_pinned':''));if(withPins)q=q.order('is_pinned',{ascending:false});if(byLikes)q=q.order('likes_count',{ascending:false});return q.order('created_at',{ascending}).order('id',{ascending});};
  let matchingAuthors=[];if(search){const needle=search.replace(/[^\p{L}\p{N}_ -]/gu,' ').trim();if(needle){const p='"%'+needle+'%"';const r=await db.from('profiles').select('user_id').or('display_name.ilike.'+p+',username.ilike.'+p).limit(100);matchingAuthors=(r.data||[]).map(x=>x.user_id).filter(x=>/^[0-9a-f-]{36}$/.test(x));}}if(key!==request)return;
  const applyQuery = (query, useCursor) => {
  const gates = [];
  if (after && useCursor && !byLikes) gates.push(
    (withPins?(after.is_pinned?'or(is_pinned.eq.false,and(is_pinned.eq.true,':'and(is_pinned.eq.false,'):'')+'or(created_at.'+operator+'.'+after.created_at+',and(created_at.eq.'+after.created_at+',id.'+operator+'.'+after.id+'))'+(withPins?(after.is_pinned?'))':')'):'')
  );
  if (!legacy && view!=='saved') query = query.eq('board_id',selected);
  if(view==='saved')query=query.eq('status','published').eq('is_pinned',true);
  if (publicSections[view]) {query=query.eq('status','published');query=view==='fanart'?query.in('category',['fanart','meme']):query.eq('category',publicSections[view].category);}
  if (view === 'mine') query = query.eq('author_id',user.id);
  if(publicSections[view]||view==='saved'){const gate=blockedGate60();if(gate)gates.push(gate);}
  if (view === 'queue' && queueState !== 'all') query = query.eq('status',queueState);
  if (filter !== 'all') query = query.eq(view === 'mine' ? 'status' : 'category',filter);
  if (search) {
    const needle = search.replace(/[\\%_"]/g, ' ');
    const pattern = '"%'+needle+'%"';
    gates.push('or(title.ilike.'+pattern+',body.ilike.'+pattern+',author_name.ilike.'+pattern+(matchingAuthors.length?',author_id.in.('+matchingAuthors.join(',')+')':'')+')');
  }
  if (gates.length) query = query.or('and('+gates.join(',')+')');
  return query;
  };
  let data,error,popularLimited=false,popularUnavailable=false;
  if (popular) {
    const cacheKey = JSON.stringify([selected,search,filter,view]);
    if (append && popularCache?.key === cacheKey){data = popularCache.rows.slice(posts.length,posts.length+limit+1);popularUnavailable=!!popularCache.unavailable;}
    else {
      const rows=[];
      for(let offset=0;offset<500;offset+=100){
        const result=await applyQuery(makeQuery(),false).range(offset,offset+99);
        if(key!==request)return;
        if(result.error){error=result.error;break;}
        rows.push(...result.data);
        if(result.data.length<100)break;
        if(offset===400)popularLimited=true;
      }
      if(!error){
        try{popularUnavailable=!(await fetchViewCounts(rows));if(key!==request)return;rows.sort((a,b)=>Number(!!b.is_pinned)-Number(!!a.is_pinned)||comparePopularity(a,b));popularCache={key:cacheKey,rows,limited:popularLimited,unavailable:popularUnavailable};data=rows.slice(0,limit+1);}catch(err){error=err;}
      }
    }
  } else if(byLikes)({data,error}=await applyQuery(makeQuery(),false).range(append?posts.length:0,(append?posts.length:0)+limit));else ({data,error}=await applyQuery(makeQuery(),true).limit(limit+1));
  if (key !== request) return;
  if (error) {
    feed.removeAttribute('aria-busy');
    feed.querySelectorAll('.card-skeleton').forEach(node=>node.remove());
    status('Не удалось загрузить посты.');
    const retry = element('button','Повторить');
    retry.dataset.retry = '';
    retry.onclick = () => loadPosts(append);
    feed.append(retry);
    return;
  }
  const page = data.slice(0,limit);
  const paths = page.flatMap(post=>[post.cover_path,...(post.extra_cover_paths||[])]).filter(Boolean);
  const authorIds=[...new Set(page.map(post=>post.author_id).filter(Boolean))];
  const [signed,authorRows]=await Promise.all([paths.length?signedCovers54(paths):{},authorIds.length?db.from('profiles').select(profileFields).in('user_id',authorIds):{}]);
  const images = new Map(signed.data?.map(item => [item.path,item.signedUrl]));
  if(key!==request)return;
  feed.removeAttribute('aria-busy');
  const authors=new Map((authorRows.data||[]).map(p=>[p.user_id,p]));
  const next = page.map(post => ({...post,images:[post.cover_path,...(post.extra_cover_paths||[])].map(p=>images.get(p)).filter(Boolean),author_name:post.is_demo?'Демо':authors.get(post.author_id)?.display_name||post.author_name,author_avatar:post.is_demo?'':profileImage(authors.get(post.author_id)?.avatar_path)||post.author_avatar,image:images.get(post.cover_path) || (isVideo80(post.category) ? youtubeVideo(post.url)?.image : post.category === 'game' ? steamCover(post.url) : post.is_demo&&post.category==='fanart'&&String(post.url).startsWith('https://commons.wikimedia.org/wiki/Special:FilePath/')?httpUrl(post.url):'')}));
  const oldCards=quiet?new Map([...feed.children].map(node=>[cardPosts.get(node)?.id,node]).filter(([id])=>id)):new Map();
  const oldPosts=quiet?new Map(posts.map(p=>[p.id,p])):new Map();
  const fresh=[];
  const signature=p=>JSON.stringify([p.title,p.body,p.url,p.status,p.author_name,p.author_avatar,p.cover_path,p.extra_cover_paths,p.likes_count,p.is_pinned,p.stream_seen_at,p.rejection_reason]);
  const cards=next.map(p=>{const old=oldPosts.get(p.id),node=oldCards.get(p.id);if(node&&old&&signature(old)===signature(p)){return node;}const card=postCard(p);fresh.push(card);return card;});
  if(quiet)posts=next.map((p,i)=>cardPosts.get(cards[i])||p);else posts.push(...next);
  feed.querySelectorAll('.card-skeleton').forEach(node=>node.remove());
  if(quiet){const keep=new Set(cards);for(const node of [...feed.children])if(!keep.has(node)){forgetReveals([node]);node.remove();}for(let i=0;i<cards.length;i++)if(feed.children[i]!==cards[i])feed.insertBefore(cards[i],feed.children[i]||null);}else feed.append(...cards);
  reveal(fresh);
  fillDurations(fresh);
  loadArtFeedback(next.filter(p=>canVoteOn(p)&&p.status==='published').map(p=>p.id));
  if(user)for(const card of cards){const post=cardPosts.get(card),game=post?.category==='game'?steamGame(post.url):null;if(game)steamMetadata(game).then(data=>{if(!data?.name||!card.isConnected)return;post.title=data.name;const heading=card.querySelector('h3');if(heading){heading.textContent=data.name;heading.title=data.name;}});}
  status(popular&&popularUnavailable?'Часть статистики YouTube недоступна — неизвестные просмотры в конце списка.':popular&&(popularLimited||popularCache?.limited)?'Популярность среди 500 последних материалов.':'');
  if (!posts.length) {
    const message = search || filter !== 'all'
      ? ['Ничего не найдено','Попробуй другой запрос или фильтр.']
      : view === 'queue' ? ['Очередь пуста','Новые заявки появятся здесь.']
      : view === 'mine' ? ['Ты ещё ничего не отправлял','Добавь пост в эту предложку.']
      : ['Здесь пока пусто','Отправь материал — он появится после проверки.'];
    const placeholder = empty(...message);
    if (publicSections[view] && !search && currentBoard()?.open) {
      const action = element('button','','primary empty-action');
      action.append(icon('plus'),element('span','Отправить первым'));
      action.onclick = () => compose(publicSections[view].category);
      placeholder.append(action);
    }
    feed.append(placeholder);
  }
  more.hidden = data.length <= limit;
}
function openMute(target,name,onDone){
  if(!role)return;
  openModal('Мут: '+name);
  modalBody.append(element('p','Запрет на комментарии. Отправка материалов остаётся доступной.','muted'));
  const options=element('div','','compose-choices');modalBody.append(options);
  for(const [label,minutes] of [['10 минут',10],['1 час',60],['24 часа',1440],['7 дней',10080],['30 дней',43200],['Снять мут',0]]){
    const b=element('button',label,'compose-choice');b.onclick=async()=>{
      for(const x of options.children)x.disabled=true;
      const {error}=await db.rpc('admin_mute_user',{target_id:target,minutes});
      if(error){toast('Не удалось изменить мут: роль защищена или база не обновлена');for(const x of options.children)x.disabled=false;return;}
      dialog.close();toast(minutes?'Мут выдан':'Мут снят');onDone?.();
    };options.append(b);
  }
}
const artFeedback=new Map(),voteBusy=new Set();
function syncArt(id){
 const data=artFeedback.get(id);if(!data)return;
 for(const group of document.querySelectorAll('[data-art-id]'))if(group.dataset.artId===id){
  for(const b of group.querySelectorAll('[data-vote]')){const val=Number(b.dataset.vote);const pressed=String(data.my_vote===val),changed=b.getAttribute('aria-pressed')!==pressed;b.setAttribute('aria-pressed',pressed);const count=b.querySelector('span'),value=String(val===1?data.likes:data.dislikes);if(count.textContent!==value){const had=/^\d+$/.test(count.textContent);count.textContent=value;if(had)motionEffect55(count,[{opacity:.35,translate:'0 5px'},{opacity:1,translate:'0 0'}],240);}if(changed)success55(b.querySelector('.ui-icon'));b.disabled=voteBusy.has(id);}
 }
}
async function loadArtFeedback(ids){
 if(!ids.length)return;
 for(let i=0;i<ids.length;i+=100){const {data,error}=await db.rpc('art_feedback',{ids:ids.slice(i,i+100)});if(error)continue;for(const row of data||[]){artFeedback.set(row.post_id,{likes:Number(row.likes),dislikes:Number(row.dislikes),my_vote:Number(row.my_vote)});syncArt(row.post_id);}}
}
function artActions(post,compact=false){
 const group=element('div','','art-actions');group.dataset.artId=post.id;
 for(const [val,label,symbol] of [[1,'Нравится','like'],[-1,'Не нравится','dislike']]){
  const b=element('button','','art-vote');b.type='button';b.dataset.vote=String(val);b.append(icon(symbol),element('span','—'));b.setAttribute('aria-label',label);b.title=label;b.setAttribute('aria-pressed','false');
  b.onclick=async e=>{e.stopPropagation();if(!user){login();return;}if(voteBusy.has(post.id))return;const uid=user.id,current=artFeedback.get(post.id)?.my_vote||0;voteBusy.add(post.id);syncArt(post.id);
   const {error}=await db.rpc('set_art_vote',{target_id:post.id,value:current===val?0:val});if(user?.id!==uid){voteBusy.delete(post.id);return;}if(error)toast('Не удалось сохранить оценку');await loadArtFeedback([post.id]);voteBusy.delete(post.id);syncArt(post.id);
  };group.append(b);
 }
 if(compact&&canVoteOn(post)){const comments=element('button','','art-discuss');comments.type='button';comments.append(icon('comment'));comments.title='Комментарии';comments.setAttribute('aria-label','Комментарии');comments.onclick=e=>{e.stopPropagation();showPost(post);};group.append(comments);}
 queueMicrotask(()=>syncArt(post.id));return group;
}
function actionLabel56(button,symbol,label){button.replaceChildren(icon(symbol),element('span',label));return button;}
function attachComments(post,host){
  const section=element('section','','comments-section');
  const title=element('h3','Комментарии');section.append(title);const list=element('div','','comments-list');section.append(list);host.append(section);
  let offset=0,seq=0,loaded=false,replyTarget=null,beginReply=()=>{};
  async function load(append=false,live=false){
    const take=!append&&live?Math.max(30,offset):30;
    const n=++seq;if(!append){offset=0;if(!loaded)list.replaceChildren(element('p','Загрузка…','muted'));}
    let commentQuery=db.from('comments').select('id,author_id,author_name,body,created_at,reply_to,edited_at',{count:'exact'}).eq('post_id',post.id);const hidden=blockedGate60();if(hidden&&view!=='queue'&&view!=='admin')commentQuery=commentQuery.or(hidden.slice(3,-1));const {data,error,count}=await commentQuery.order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+take);
    if(!section.isConnected||n!==seq)return;
    if(error){list.querySelector('.comments-load-error')?.remove();if(!loaded)list.replaceChildren();list.append(element('p','Не удалось загрузить комментарии.','muted comments-load-error'));return;}
    if(Number.isInteger(count))title.textContent='Комментарии · '+count;
    const parentIds=[...new Set((data||[]).map(row=>row.reply_to).filter(Boolean))];
    const parents=parentIds.length?await db.from('comments').select('id,author_id,author_name,body').eq('post_id',post.id).in('id',parentIds):{};
    if(!section.isConnected||n!==seq)return;
    const parentMap=new Map((parents.data||[]).map(row=>[row.id,row]));
    const ids=[...new Set([...(data||[]),...(parents.data||[])].map(row=>row.author_id).filter(Boolean))];
    const profiles=ids.length?await db.from('profiles').select(profileFields).in('user_id',ids):{};
    if(!section.isConnected||n!==seq)return;
    const authors=new Map((profiles.data||[]).map(p=>[p.user_id,p]));
    const existing=new Set([...list.querySelectorAll('[data-comment-id]')].map(node=>node.dataset.commentId));
    const fragment=document.createDocumentFragment(),fresh=[];
    for(const row of (data||[]).slice(0,take)){
      const p=authors.get(row.author_id);if(p){row.author_name=p.display_name;row.author_avatar=profileImage(p.avatar_path);}
      const item=element('article','','comment-row');item.dataset.commentId=row.id;const top=element('div','','comment-head');
      const author=element('button',row.author_name,'author-link');author.disabled=!row.author_id;author.onclick=()=>openAuthor(row);
      const portrait=element('span',Array.from(row.author_name||'З')[0],'comment-avatar');
      if(row.author_avatar){const img=coverImage(row.author_avatar);img.onerror=()=>img.remove();portrait.append(img);}
      top.append(portrait,author,element('time',adminDate.format(new Date(row.created_at))));
      item.append(top);
      if(row.reply_to){const parent=parentMap.get(row.reply_to);const quote=element('button','','reply-quote53');quote.type='button';quote.append(element('strong',parent?(authors.get(parent.author_id)?.display_name||parent.author_name):'Ответ на комментарий'),element('span',parent?parent.body.slice(0,140):'Комментарий недоступен'));quote.onclick=()=>{const node=[...list.querySelectorAll('[data-comment-id]')].find(n=>n.dataset.commentId===row.reply_to);if(node){node.scrollIntoView({block:'center',behavior:document.documentElement.dataset.motion==='on'?'smooth':'instant'});node.classList.add('reply-highlight53');setTimeout(()=>node.classList.remove('reply-highlight53'),1500);}else toast('Исходный комментарий находится ниже в списке.');};item.append(quote);}
      const messageNode=element('p','','comment-body');renderComment56(messageNode,row.body);item.append(messageNode);if(row.edited_at)top.querySelector('time').append(document.createTextNode(' · изм.'));if(!emoteLoaded56)loadEmotes56().then(()=>{if(messageNode.isConnected)renderComment56(messageNode,row.body);});
      const links=element('div','','comment-links53 comment-toolbar56');if(user){const reply=actionLabel56(element('button','','comment-reply53'),'reply56','Ответить');reply.type='button';reply.onclick=()=>beginReply(row);links.append(reply);if(user.id!==row.author_id){const flag=actionLabel56(element('button','','comment-report'),'flag','Пожаловаться');flag.type='button';flag.onclick=()=>openReport(post.id,row.id);links.append(flag);}}
      if(role||user?.id&&user.id===row.author_id){
        const controls=links;if(user?.id===row.author_id){const edit=actionLabel56(element('button'),'edit56','Изменить');edit.type='button';edit.onclick=()=>{openModal('Изменить комментарий');const form=element('form'),input=element('textarea'),error=element('p','','error'),send=element('button','Сохранить','primary');input.value=row.body;input.maxLength=1000;input.rows=4;input.required=true;send.type='submit';form.append(input,error,send);modalBody.append(form);form.onsubmit=async e=>{e.preventDefault();if(!input.value.trim())return;protectDialog(form,true);try{const r=await db.rpc('edit_comment57',{target_id:row.id,message:input.value});if(r.error){error.textContent='Не удалось изменить комментарий.';return;}dialog.close();load();}finally{protectDialog(form,false);}};input.focus();};controls.append(edit);}const remove=actionLabel56(element('button','','danger'),'trash56','Удалить');remove.type='button';remove.onclick=async()=>{
          if(remove.dataset.confirm!=='yes'){remove.dataset.confirm='yes';actionLabel56(remove,'check55','Подтвердить');return;}
          remove.disabled=true;const r=await db.rpc('delete_comment',{target_id:row.id});if(r.error){remove.disabled=false;toast('Не удалось удалить комментарий');return;}await animateRemove56(item);load();};controls.append(remove);
        if(role&&row.author_id&&row.author_id!==user?.id){
          const mute=actionLabel56(element('button'),'mute56','Мут');mute.type='button';mute.onclick=()=>openMute(row.author_id,row.author_name,()=>showPost(post));controls.append(mute);
          const ban=actionLabel56(element('button','','danger'),'ban56','Блокировка');ban.type='button';ban.onclick=async()=>{if(ban.dataset.confirm!=='yes'){ban.dataset.confirm='yes';actionLabel56(ban,'check55','Подтвердить блокировку');return;}ban.disabled=true;const r=await db.rpc('admin_block_user',{target_id:row.author_id,blocked:true});if(r.error){ban.disabled=false;toast('Не удалось заблокировать пользователя');return;}toast('Публикации и комментарии заблокированы');};controls.append(ban);
        }
      }
      if(links.children.length)item.append(links);
      fragment.append(item);if(!existing.has(row.id))fresh.push(item);
    }
    if(!append&&!data?.length)fragment.append(element('p','Пока нет комментариев.','muted'));
    offset+=Math.min(data?.length||0,take);
    if(data?.length>take){const more=element('button','Ещё комментарии','comments-more');more.onclick=()=>load(true);fragment.append(more);}
    if(append){list.querySelector('.comments-more')?.remove();list.querySelector('.comments-load-error')?.remove();list.append(fragment);}else list.replaceChildren(fragment);
    loaded=true;
    if(document.documentElement.dataset.motion==='on')fresh.forEach((item,i)=>item.animate?.([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:360,delay:Math.min(i,4)*35,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'}));
  }
  if(user){
    const form=element('form','','comment-form');form.noValidate=true;
    const shell=element('div','','comment-composer'),portrait=element('span',Array.from(profileName()||'Я')[0],'composer-avatar');
    const av=profileImage(ownProfile?.avatar_path)||googleAvatar();if(av){const img=coverImage(av);img.onerror=()=>img.remove();portrait.append(img);}
    const editor=element('div','','composer-editor');
    const input=element('textarea');input.rows=1;input.maxLength=1000;input.placeholder='Написать комментарий';input.setAttribute('aria-label','Комментарий');input.setAttribute('enterkeyhint','send');
    const footer=element('div','','composer-footer');
    const count=element('span','','composer-count');
    const send=element('button','','comment-send');send.append(icon('send'));send.setAttribute('aria-label','Отправить комментарий');send.title='Отправить';send.type='submit';
    const error=element('p','','error composer-error');error.setAttribute('role','alert');
    footer.append(count,send);editor.append(input,footer);shell.append(portrait,editor);form.append(shell,error);list.before(form);emotePicker56(form,input,footer);
    let sending=false,composing=false,lastHeight=0;
    const replyBox=element('div','','reply-target53'),replyName=element('span'),cancelReply=element('button','','reply-cancel53');cancelReply.type='button';cancelReply.append(icon('close'));cancelReply.title='Отменить ответ';cancelReply.setAttribute('aria-label',cancelReply.title);replyBox.append(replyName,cancelReply);replyBox.hidden=true;editor.prepend(replyBox);
    const clearReply=()=>{replyTarget=null;replyBox.hidden=true;input.placeholder='Написать комментарий';};cancelReply.onclick=()=>{if(!sending){clearReply();input.focus();}};
    beginReply=row=>{if(sending)return;replyTarget=row.id;replyName.textContent='Ответ для '+row.author_name;replyBox.hidden=false;input.placeholder='Написать ответ';input.focus({preventScroll:true});form.scrollIntoView({block:'nearest',behavior:document.documentElement.dataset.motion==='on'?'smooth':'instant'});};
    function resize(){
      const before=input.getBoundingClientRect().height;input.style.transition='none';input.style.height='auto';
      const target=Math.min(150,Math.max(26,input.scrollHeight));input.style.height=target+'px';
      if(target!==lastHeight&&before>0&&document.documentElement.dataset.motion==='on'&&Math.abs(target-before)>1){input.style.height=before+'px';void input.offsetHeight;input.style.transition='height 180ms cubic-bezier(.22,1,.36,1)';input.style.height=target+'px';}
      lastHeight=target;
    }
    function sync(){const filled=Boolean(input.value.trim());shell.classList.toggle('has-text',filled);send.disabled=sending||!filled;count.textContent=input.value.length>=800?input.value.length+' / 1000':'';resize();}
    input.addEventListener('input',()=>{error.textContent='';sync();});
    input.addEventListener('compositionstart',()=>{composing=true;});
    input.addEventListener('compositionend',()=>{composing=false;sync();});
    input.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing&&!composing&&event.keyCode!==229){event.preventDefault();if(!sending&&input.value.trim())form.requestSubmit();}});
    sync();
    form.onsubmit=async e=>{
      e.preventDefault();if(sending||composing||!input.value.trim())return;
      const message=input.value,uid=user?.id;sending=true;input.readOnly=true;shell.classList.add('is-sending');form.setAttribute('aria-busy','true');error.textContent='';sync();
      try{
        const r=await db.rpc(replyTarget?'add_comment_reply':'add_comment',replyTarget?{target_post:post.id,message,parent_comment:replyTarget}:{target_post:post.id,message});
        if(!form.isConnected||user?.id!==uid)return;
        if(r.error){error.textContent=({'Submission blocked':'Тебе запрещено публиковать материалы и комментарии.','Comment muted':'У тебя активен мут.','Slow down':'Подожди несколько секунд.','Rate limit exceeded':'Слишком много комментариев. Попробуй позже.'})[r.error.message]||'Комментарий не отправлен.';return;}
        input.value='';clearReply();if(document.documentElement.dataset.motion==='on')send.animate?.([{scale:1},{scale:.83},{scale:1}],{duration:280,easing:'cubic-bezier(.22,1,.36,1)'});load();
      }catch{if(form.isConnected)error.textContent='Не удалось отправить комментарий. Повтори попытку.';}
      finally{sending=false;input.readOnly=false;shell.classList.remove('is-sending');form.removeAttribute('aria-busy');if(form.isConnected){sync();if(document.activeElement===send||document.activeElement===document.body)input.focus({preventScroll:true});}}
    };
  }else{const b=element('button','Войти, чтобы комментировать');b.onclick=()=>login();list.before(b);}
  section.addEventListener('yuuka:comments',()=>load(false,true));load();
}
let materialOpen=false,materialScroll=0,materialFocus=null;
let activeMaterial=null,streamBusy=false,noticeVersion=0,streamDirty=false;
function seenLabel(){const label=element('span','','seen-label');label.append(icon('seen'),element('span','Просмотрено'));return label;}
function closeMaterial(restore=true,preserveRoute=false){
 closeViewer55(true);
 if(!preserveRoute){++linkEpoch53;if(routePost53()){const url=new URL(location.href);url.pathname=new URL(rootUrl).pathname;url.searchParams.delete('post');url.searchParams.delete('p');if(view==='feed')url.searchParams.delete('section');else url.searchParams.set('section',view);if(selected&&selected!==defaultBoard.id)url.searchParams.set('board',selected);else url.searchParams.delete('board');history.replaceState(null,'',url);}}
 if(!materialOpen)return;
 const page=get('material-page');materialOpen=false;activeMaterial=null;page.hidden=true;page.replaceChildren();page.parentElement.classList.remove('reading-material');
 page.parentElement.setAttribute('aria-labelledby','board-name');
 if(restore){motionEffect55(get('feed'),[{opacity:.6,translate:'0 5px'},{opacity:1,translate:'0 0'}],220);window.scrollTo({top:materialScroll,behavior:'instant'});if(materialFocus?.isConnected)materialFocus.focus({preventScroll:true});if(streamDirty)loadPosts();}streamDirty=false;
}
function showPost(post,routeMode='push') {
 if(post.id&&routeMode!=='none'){const url=shareUrl53(post);if(url!==location.href)history[routeMode==='replace'?'replaceState':'pushState'](null,'',url);}
 activeMaterial=post;
 if(dialog.open)dialog.close();
 const page=get('material-page'),content=page.parentElement;
 if(!materialOpen){materialScroll=window.scrollY;materialFocus=document.activeElement;}
 materialOpen=true;page.hidden=false;page.replaceChildren();content.classList.add('reading-material');content.setAttribute('aria-labelledby','material-title');
 const layout=element('div','','material-layout'),stage=element('div','','material-stage'),media=element('div','','material-media');layout.dataset.category=post.category;
 const back=element('button','','material-back');back.append(icon('close'),element('span','Вернуться'));back.setAttribute('aria-label','Вернуться к ленте');back.title='Вернуться к ленте';back.onclick=()=>closeMaterial();stage.append(media);const navigation=element('div','','material-navigation');navigation.append(back);page.append(navigation);
 const video=isVideo80(post.category)?youtubeVideo(post.url):null,game=post.category==='game'?steamGame(post.url):null;
 const imageUrl=post.image||video?.image||game?.image;
 if(imageUrl){const image=coverImage(imageUrl,'material-image');image.alt=post.title;image.loading='eager';bindViewer55(image,post);image.onerror=()=>{image.remove();media.classList.add('media-text');media.append(element('p','Изображение недоступно'));};media.append(image);if(post.images?.length>1){const strip=element('div','','material-thumbs56');for(const [i,url] of post.images.entries()){const button=element('button','','material-thumb56');button.type='button';button.title='Изображение '+(i+1);button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(i===0));const thumb=coverImage(url);button.append(thumb);button.onclick=()=>{image.src=url;for(const b of strip.children)b.setAttribute('aria-pressed',String(b===button));};strip.append(button);}stage.append(strip);}

 }else{media.classList.add('media-text');media.append(icon(post.category==='meme'?'fanart':post.category),element('strong',post.title));}
 const info=element('div','','material-sidebar'),person=element('div','','material-person'),portrait=element('span',Array.from(post.author_name||'З')[0],'material-portrait');
 const av=httpUrl(post.author_avatar);if(av){const img=coverImage(av);img.onerror=()=>img.remove();portrait.append(img);}
 const identity=element('div','','material-identity'),author=element('button',post.author_name||'Зритель','author-link');author.disabled=!post.author_id;author.onclick=()=>openAuthor(post);
 identity.append(author,element('span',post.created_at?adminDate.format(new Date(post.created_at)):'','muted'));person.append(portrait,identity);info.append(person);
 const meta=element('div','','material-kicker');meta.append(icon(post.category==='meme'?'fanart':post.category),element('span',post.category==='meme'?'Творчество':labels[post.category]||'Материал'));
 if(post.is_demo)meta.append(element('span','Демо','demo-label'));

 const title=element('h1',post.title);title.id='material-title';title.tabIndex=-1;info.append(meta,title);
 if(post.body)info.append(description56(post.body,'material-description'));if(post.rejection_reason&&post.status==='rejected')info.append(element('p','Причина отклонения: '+post.rejection_reason,'rejection56'));
 const actionBar=element('div','','material-actionbar');
 const link=httpUrl(post.url);
 if(link){const anchor=element('a',video?'Смотреть на YouTube':game?'Открыть в Steam':'Перейти к источнику','material-source');anchor.href=link;anchor.target='_blank';anchor.rel='noopener noreferrer';anchor.append(icon('external'));actionBar.append(anchor);}
 if(!imageUrl){layout.classList.add('material-text-layout');layout.append(info);}else layout.append(stage,info);info.append(actionBar);page.append(layout);window.scrollTo({top:0,behavior:'instant'});title.focus({preventScroll:true});
 if(document.documentElement.dataset.motion==='on')layout.animate?.([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:320,easing:'cubic-bezier(.22,1,.36,1)'});

  if(user?.id===post.author_id&&post.status==='pending'&&!post.is_demo){const edit=actionLabel56(element('button'),'edit56','Редактировать');edit.onclick=()=>editPending60(post);actionBar.append(edit);}
  if(user&&post.status==='published'){const report=element('button','','detail-report');report.append(icon('flag'),element('span','Пожаловаться'));report.onclick=()=>openReport(post.id,null);actionBar.append(report);}
  if (role && post.id) {
    const actions = element('div','','review');
    const errorLine = element('p','','error');
    errorLine.setAttribute('role','alert');
    for (const [text,decision] of [['Опубликовать','published'],['Отклонить / скрыть','rejected'],['Вернуть на проверку','pending']].filter(([,value])=>value!==post.status)) {
      const shortcut=post.status==='pending'&&view==='queue'?({published:'A',rejected:'R'})[decision]:null;
      const button = actionLabel56(element('button','',decision === 'published' ? 'primary' : ''),({published:'check55',rejected:'hide56',pending:'review'})[decision],text+(shortcut?' · '+shortcut:''));button.dataset.reviewDecision=decision;
      button.onclick = async () => {
        if(decision==='rejected'){openModal('Причина отклонения');const form=element('form'),input=element('textarea'),note=element('p','','error'),send=element('button','Отклонить материал','danger');input.placeholder='Напиши причину для автора';input.maxLength=400;input.required=true;input.rows=3;send.type='submit';form.append(input,note,send);modalBody.append(form);form.onsubmit=async e=>{e.preventDefault();if(!input.value.trim())return;protectDialog(form,true);try{const r=await db.rpc('review_post57',{target_id:post.id,decision,reason:input.value});if(r.error){note.textContent='Не удалось отклонить материал.';return;}dialog.close();await animateRemove56(layout);closeMaterial(false);loadPosts();toast('Пост отклонён');}finally{protectDialog(form,false);}};input.focus();return;}
        for (const action of actions.children) action.disabled = true;
        const {error} = await db.rpc('review_post57',{target_id:post.id,decision,reason:''});
        if (error) {
          errorLine.textContent = 'Не удалось изменить статус. Проверь права и обновление базы.';
          for (const action of actions.children) action.disabled = false;
          return;
        }
        toast(({published:'Пост опубликован',rejected:'Пост скрыт',pending:'Пост возвращён на проверку'})[decision]);refreshNotices();
        closeMaterial(false);loadPosts();
      };
      actions.append(button);
    }
    if(role){
      const remove=actionLabel56(element('button','','danger'),'trash56','Удалить навсегда');
      remove.onclick=async()=>{
        if(remove.dataset.confirm!=='yes'){remove.dataset.confirm='yes';actionLabel56(remove,'check55','Подтвердить удаление');return;}
        for(const action of actions.children)action.disabled=true;
        const {error}=await db.rpc('admin_delete_post',{target_id:post.id});
        if(error){errorLine.textContent='Удаление не выполнено.';for(const action of actions.children)action.disabled=false;return;}
        await animateRemove56(layout);closeMaterial(false);toast('Материал удалён');loadPosts();cleanupCovers().then(result=>{if(!result.ok)toast('Вложение осталось в очереди очистки');});
      };actions.append(remove);
    }
    const moderation=element('section','','material-moderation');const heading=element('h3','Модерация');moderation.append(heading,actions,errorLine);info.append(moderation);
  }
  if(post.id&&post.status==='published'){const save=pinButton(post);save.classList.add('detail-pin');actionBar.append(save,shareButton53(post,true));if(canVoteOn(post)){const votes=artActions(post);actionBar.append(votes);loadArtFeedback([post.id]);}if(canVoteOn(post))attachComments(post,info);}
  if(!actionBar.children.length)actionBar.hidden=true;
}
function steamGame(raw) {
 const match=/^https?:\/\/store\.steampowered\.com\/app\/(\d{1,10})(?:[/?#]|$)/i.exec(String(raw||'').trim());
 if(!match)return null;
 const id=match[1];return {id,url:'https://store.steampowered.com/app/'+id+'/',image:'https://cdn.cloudflare.steamstatic.com/steam/apps/'+id+'/header.jpg'};
}
function steamCover(raw){return steamGame(raw)?.image||'';}
const steamCache=new Map();
async function steamMetadata(game){if(!game||!user)return null;if(steamCache.has(game.id))return steamCache.get(game.id);try{const {data,error}=await db.functions.invoke('steam-metadata',{body:{id:game.id}});if(error||!data?.name)return null;steamCache.set(game.id,data);return data;}catch{return null;}}
function compose(category) {
  const board = currentBoard();
  if (!board?.open) { toast('Эта предложка закрыта.'); return; }
  if (typeof category !== 'string' || !Object.hasOwn(categories,category)) category = publicSections[view]?.category || (view === 'queue' && categories[filter] ? filter : '');
  if (!user) { login(category ? 'compose:'+category : 'compose'); return; }
  if (!category) {
    openModal('Что отправим?');
    const choices = element('div','','compose-choices');
    for (const [key,label] of Object.entries(categories)) {
      const button = element('button','','compose-choice');
      button.append(icon(key),element('span',label),icon('chevron'));
      button.onclick = () => compose(key);
      choices.append(button);
    }
    modalBody.append(choices);
    return;
  }
  const form = openModal(categories[category], 'post-form');
  const fields = form.elements;
  fields.category.value = category;
  const preview = form.querySelector('.video-preview');
  const caption = preview.querySelector('figcaption');
  const image = preview.querySelector('img');
  const manualTitle = form.querySelector('.manual-title');
  const errorLine = form.querySelector('.error');
  const fileLabel = form.querySelector('.file-label');
  const canUpload = ['fanart','idea'].includes(category);
  if(category==='idea')fileLabel.firstChild.textContent='Изображение (необязательно) ';
  form.noValidate=true;
  const urlHint=element('small','','link-validation');form.querySelector('.url-label').append(urlHint);
  function checkLink(value){if(!value)return isVideo80(category)?'Добавь ссылку на видео YouTube.':'';if(value.length>500)return 'Ссылка слишком длинная.';if(isVideo80(category)&&!youtubeVideo(value))return 'Нужна ссылка на видео YouTube.';if(category==='game'&&!steamGame(value))return 'Вставь ссылку на игру из Steam или оставь поле пустым.';if(!httpUrl(value))return 'Нужна ссылка HTTP или HTTPS.';return '';}
  function linkFeedback(message){urlHint.textContent=message;fields.url.setAttribute('aria-invalid',String(Boolean(message)));}
  const zone=form.querySelector('.upload-zone');
  const attachment=form.querySelector('.attachment-preview'),attachmentImage=attachment.querySelector('img'),attachmentError=form.querySelector('.attachment-error');

  let selectedFiles=[],attachmentVersion=0,attachmentPending=false,dragDepth=0;
  const thumbs=element('div','','attachment-thumbs56');attachment.append(thumbs);
  const add=attachment.querySelector('.attachment-replace');add.textContent='Добавить фото';
  const remove=attachment.querySelector('.attachment-remove');remove.title='Убрать все фото';remove.setAttribute('aria-label',remove.title);
  fields.attachment.multiple=true;
  function attachmentMessage(message){attachmentError.textContent=message;attachmentError.hidden=!message;}
  function drawAttachments(){
    const first=selectedFiles[0];attachment.hidden=!first;fileLabel.hidden=!canUpload||!!first;add.disabled=selectedFiles.length>=4||attachmentPending;
    if(!first){attachmentImage.removeAttribute('src');thumbs.replaceChildren();return;}
    attachmentImage.src=first.url;attachment.querySelector('.attachment-name').textContent=selectedFiles.length>1?selectedFiles.length+' из 4 изображений':first.file.name;
    attachment.querySelector('.attachment-details').textContent=first.width+' × '+first.height+' · '+(selectedFiles.reduce((sum,x)=>sum+x.file.size,0)/1048576).toFixed(2)+' МБ';
    thumbs.replaceChildren();for(const [index,item] of selectedFiles.entries()){const tile=element('div','','attachment-tile56'),img=element('img');img.src=item.url;img.alt=item.file.name;const b=element('button','','attachment-tile-remove56');b.type='button';b.title='Убрать '+item.file.name;b.setAttribute('aria-label',b.title);b.append(icon('close'));b.onclick=()=>{if(form.dataset.busy==='true'||attachmentPending)return;URL.revokeObjectURL(item.url);selectedFiles.splice(index,1);drawAttachments();};tile.append(img,b);thumbs.append(tile);}thumbs.hidden=selectedFiles.length<2;
  }
  function clearAttachment(){attachmentPending=false;++attachmentVersion;for(const item of selectedFiles)URL.revokeObjectURL(item.url);selectedFiles=[];fields.attachment.value='';attachmentMessage('');drawAttachments();}
  disposeAttachment=()=>{++attachmentVersion;for(const item of selectedFiles)URL.revokeObjectURL(item.url);selectedFiles=[];};
  async function selectAttachments(files){
    if(!canUpload||!files?.length||form.dataset.busy==='true'||attachmentPending)return;
    attachmentPending=true;const token=++attachmentVersion;attachmentMessage('');let rejected=false;
    for(const file of Array.from(files)){
      if(selectedFiles.length>=4){rejected=true;break;}
      if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)||!file.size||file.size>5242880){rejected=true;continue;}
      const url=URL.createObjectURL(file),probe=new Image();probe.src=url;
      try{await probe.decode();if(probe.naturalWidth*probe.naturalHeight>32000000||probe.naturalWidth>10000||probe.naturalHeight>10000)throw Error('too large');}catch{URL.revokeObjectURL(url);rejected=true;continue;}
      if(token!==attachmentVersion||!form.isConnected||!dialog.open){URL.revokeObjectURL(url);return;}
      selectedFiles.push({file,url,width:probe.naturalWidth,height:probe.naturalHeight});
    }
    if(token!==attachmentVersion)return;attachmentPending=false;drawAttachments();if(rejected)attachmentMessage('Можно до 4 изображений: JPG, PNG, WebP или GIF, до 5 МБ и 32 Мп каждое.');if(selectedFiles.length)motionEffect55(attachment,[{opacity:.65,translate:'0 4px'},{opacity:1,translate:'0 0'}],240);
  }
  fields.attachment.addEventListener('change',()=>{const files=Array.from(fields.attachment.files);fields.attachment.value='';selectAttachments(files);});
  add.onclick=()=>fields.attachment.click();remove.onclick=clearAttachment;
  form.addEventListener('paste',e=>{if(!canUpload)return;const files=Array.from(e.clipboardData?.files||[]).filter(f=>f.type.startsWith('image/'));if(files.length){e.preventDefault();selectAttachments(files);}});
  form.addEventListener('dragenter',e=>{if(!canUpload||!e.dataTransfer?.types.includes('Files'))return;e.preventDefault();dragDepth++;form.classList.add('attachment-drag56');});
  form.addEventListener('dragover',e=>{if(canUpload&&e.dataTransfer?.types.includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
  form.addEventListener('dragleave',()=>{if(--dragDepth<=0){dragDepth=0;form.classList.remove('attachment-drag56');}});
  form.addEventListener('drop',e=>{if(!canUpload||!e.dataTransfer?.files.length)return;e.preventDefault();dragDepth=0;form.classList.remove('attachment-drag56');selectAttachments(e.dataTransfer.files);});
  const uploadStatus=element('div','','upload-status56');uploadStatus.hidden=true;form.append(uploadStatus);
  const bodyCount=form.querySelector('.post-body-count');fields.body.addEventListener('input',()=>{bodyCount.textContent=fields.body.value.length+' / 2000';});
  fileLabel.hidden = !canUpload;
  fields.attachment.disabled = !canUpload;
  fields.url.placeholder = isVideo80(category) ? (category==='cut'?'https://www.youtube.com/shorts/…':'https://www.youtube.com/watch?v=…') : category === 'game' ? 'https://store.steampowered.com/app/…' : 'https://…';
  form.querySelector('.url-label span').textContent = isVideo80(category) ? (category==='cut'?'Ссылка на YouTube или Shorts':'Ссылка на YouTube') : category === 'game' ? 'Ссылка на Steam (необязательно)' : 'Ссылка (необязательно)';
  fields.url.required = isVideo80(category);
  fields.title.required = !canUpload && !isVideo80(category);
  fields.body.placeholder = category === 'game' ? 'Почему стоит попробовать эту игру?' : category === 'idea' ? 'Расскажи подробнее об идее' : category==='fanart'?'Расскажи о своей работе':'Добавь описание к видео';
  let lastUrl, video, metadata, abort;
  function refreshPreview() {
    const value = fields.url.value.trim();
    if (value === lastUrl) return;
    lastUrl = value;
    linkFeedback(value?checkLink(value):'');
    abort?.abort();
    const current = isVideo80(category) ? youtubeVideo(value) : null;
    video = current;
    manualTitle.hidden = Boolean(current);
    fields.title.required = !current && !canUpload && !isVideo80(category);
    fields.title.disabled = Boolean(current);
    const cover = current?.image || (category === 'game' ? steamCover(value) : '');
    preview.hidden = !cover;
    if (!cover) { image.removeAttribute('src'); metadata = undefined; return; }
    image.src = cover;
    caption.textContent = current||category==='game'?'Загружаю название…':'Steam';
    if(!current){const game=steamGame(value);if(game){metadata=steamMetadata(game).then(data=>{if(lastUrl===value){caption.textContent=data?.name||'Название не загрузилось — введи вручную.';if(data?.name&&!fields.title.value.trim())fields.title.value=data.name;if(data?.image&&httpUrl(data.image))image.src=data.image;}return data?.name||'';});}return;}
    const aborter = new AbortController();
    abort = aborter;
    const timer = setTimeout(() => aborter.abort(),10000);
    metadata = youtubeTitle(current,aborter.signal).then(title => {
      clearTimeout(timer);
      if(video===current){caption.textContent=title||'Не удалось получить название. Введи его вручную.';if(!title){manualTitle.hidden=false;fields.title.disabled=form.dataset.busy==='true';fields.title.required=true;}}
      return title;
    });
  }
  fields.url.addEventListener('input',refreshPreview);
  fields.url.addEventListener('change',refreshPreview);
  refreshPreview();bodyCount.textContent=fields.body.value.length+' / 2000';
  form.onsubmit = async event => {
    event.preventDefault();
    if (form.dataset.busy === 'true') return;
    if(attachmentPending){attachmentMessage('Изображение ещё загружается.');return;}
    refreshPreview();
    const values = new FormData(form);
    const raw=String(values.get('url')||'').trim();
    const problem=checkLink(raw);if(problem){linkFeedback(problem);fields.url.focus();return;}
    const link=video?.url||(category==='game'?steamGame(raw)?.url||'':httpUrl(raw));
    const title = (values.get('title') || '').trim();
    const files=canUpload?selectedFiles.map(x=>x.file):[];const file=files[0]||null;
    const ext = file && {'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'}[file.type];
    if(title.length>100||String(values.get('body')||'').length>2000){errorLine.textContent='Слишком длинное название или описание.';return;}
    if(category==='idea'&&!title){errorLine.textContent='Укажи название идеи.';fields.title.focus();return;}
    if(category==='game'&&!title&&!steamGame(raw)){errorLine.textContent='Укажи название игры.';fields.title.focus();return;}
    if (file && (!ext || file.size > 5242880)) { errorLine.textContent = 'Нужен JPG, PNG, WebP или GIF до 5 МБ.'; return; }
    if (!video && !title && !file && !(canUpload && link)&&!(category==='game'&&steamGame(raw))) { errorLine.textContent = 'Добавь название, ссылку или изображение.'; return; }
    protectDialog(form,true);
    errorLine.textContent = '';
    let uploaded=[];
    try {
      const fetchedTitle=video||category==='game'?await metadata:'';
      const resolvedTitle=video||category==='game'?(fetchedTitle||title):title||categories[category];
      if(category==='game'&&!resolvedTitle)throw Error('Не удалось получить название игры. Введи его вручную.');
      if(video&&!resolvedTitle){manualTitle.hidden=false;fields.title.required=true;throw Error('Не удалось получить название видео. Введи его вручную.');}
      const draft = {id:crypto.randomUUID(),title:resolvedTitle,body:String(values.get('body')||'').trim(),category,url:link};
      if (!legacy) draft.board_id = board.id;
      for(const [index,attachmentFile] of files.entries()){
        const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'}[attachmentFile.type];
        const path=user.id+'/'+(index?crypto.randomUUID():draft.id)+'.ik.'+ext;
        uploadStatus.hidden=false;uploadStatus.textContent='Загрузка '+(index+1)+' / '+files.length+'…';
        await uploadMedia54('covers',path,attachmentFile);uploaded.push(path);
      }
      if(uploaded.length){draft.cover_path=uploaded[0];draft.extra_cover_paths=uploaded.slice(1);uploadStatus.textContent='Сохранение публикации…';}
      const {error} = await db.from('posts').insert(draft);
      if(error?.code==='23505'&&isVideo80(category)){const existing=await db.from('posts').select('id,category,board_id,status,short_code').eq('board_id',board.id).eq('category',category).eq('url',link).eq('status','published').limit(1);const found=existing.data?.[0];errorLine.replaceChildren(document.createTextNode('Это видео уже отправлено в предложку.'));if(found){const existingLink=element('a',' Открыть существующий пост','duplicate-post53');existingLink.href=shareUrl53(found);errorLine.append(existingLink);}return;}
      if (error) throw new Error(error.message === 'Rate limit exceeded' ? 'Слишком много материалов. Попробуй чуть позже.' : error.message === 'Too many pending posts' ? 'У тебя уже 20 заявок на проверке.' : error.message === 'Submission blocked' ? 'Тебе запрещено отправлять материалы.' : error.message === 'This board is closed' ? 'Приём материалов закрыт.' : error.message === 'Invalid category link' ? 'Ссылка не подходит для выбранного раздела.' : error.code === '23514' ? 'Проверь категорию и данные материала.' : 'Материал не сохранился.');
      uploaded = [];
      dialog.close();
      toast('Спасибо! Материал отправлен в ЮкаДроп');
      selectView('mine');
    } catch (error) {
      if(uploaded.length)await removeMedia54('covers',uploaded);
      errorLine.textContent = error.message;
    } finally {
      uploadStatus.hidden=true;protectDialog(form,false);
      fields.title.disabled = manualTitle.hidden;
      fields.attachment.disabled = !canUpload;drawAttachments();
    }
  };
}
function createBoard() {
  if (!canManage()) return;
  const form = openModal('Создать предложку','board-form');
  form.onsubmit = async event => {
    event.preventDefault();
    if (form.dataset.busy === 'true') return;
    const fields = new FormData(form);
    const errorLine = form.querySelector('.error');
    const title = fields.get('title').trim();
    if (!title || title.length>70 || String(fields.get('description')||'').length>320) { errorLine.textContent = 'Укажи название до 70 символов и описание до 320.'; return; }
    protectDialog(form,true);
    try {
      const {data,error} = await db.from('boards').insert({title,description:fields.get('description').trim()}).select('id').single();
      if (error) {
        errorLine.textContent = error.code === '23505' ? 'Предложка с таким названием уже есть.' : 'Не удалось создать предложку.';
        return;
      }
      dialog.close();
      await loadBoards(data.id);
      if (currentBoard()?.id === data.id) chooseBoard(data.id);
      selectView('feed');
      toast('Предложка создана');
    } finally { protectDialog(form,false); }
  };
}
function toggleBoard() {
  const board = currentBoard();
  if (!canManage() || !board) return;
  openModal(board.open ? 'Закрыть приём постов?' : 'Открыть приём постов?');
  modalBody.append(element('p',board.open
    ? 'В «'+board.title+'» останутся старые посты, а новые отправить не получится.'
    : 'Зрители снова смогут отправлять посты в «'+board.title+'».'));
  const submit = element('button',board.open ? 'Закрыть приём' : 'Открыть приём','primary');
  submit.onclick = async () => {
    submit.disabled = true;
    const {data,error} = await db.from('boards').update({open:!board.open}).eq('id',board.id).select('id,open').single();
    if (error) { submit.disabled = false; toast('Не удалось изменить приём постов.'); return; }
    dialog.close();
    await loadBoards(board.id);
    toast(data.open ? 'Приём открыт' : 'Приём закрыт');
  };
  modalBody.append(submit);
}

function setQueueState(value){queueState=value;for(const b of get('queue-states').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.state===value));if(view!=='queue')selectView('queue');else loadPosts();}
get('queue-states').addEventListener('click',event=>{const b=event.target.closest('[data-state]');if(b&&role)setQueueState(b.dataset.state);});
const adminDate=new Intl.DateTimeFormat('ru-RU',{dateStyle:'short',timeStyle:'short'});
let cleanupRun=null;
async function cleanupCovers(progress){
 if(cleanupRun)return cleanupRun;
 cleanupRun=(async()=>{
  let total=0;
  try{
   for(let batch=0;batch<200;batch++){
    const r=await db.rpc('admin_cleanup_paths');if(r.error)throw Error('Не удалось получить список вложений');
    const paths=(r.data||[]).map(row=>row.path);if(!paths.length)return {ok:true,total};
    const removed=await removeMedia54('covers',paths);if(removed.error)throw Error('Хранилище не подтвердило удаление');
    const ack=await db.rpc('admin_ack_cleanup',{paths});if(ack.error||!Number(ack.data))throw Error('Часть файлов осталась в очереди');
    total+=Number(ack.data);progress?.(total);
   }
   return {ok:false,total};
  }catch{return {ok:false,total};}
 })();
 try{return await cleanupRun;}finally{cleanupRun=null;}
}
function openPurge(mode,total){
 if(!staffManager())return;
 const all=mode==='all',phrase=all?'УДАЛИТЬ ВСЁ':'УДАЛИТЬ ДЕМО';
 openModal(all?'Удалить все материалы':'Удалить демо-публикации');
 const form=element('form','','purge-form');form.noValidate=true;
 form.append(element('p',all?'Будут удалены все публикации во всех предложках (включая ожидающие проверки), их комментарии, оценки, закрепы и вложения. Аккаунты и изображения профилей останутся.':'Будут удалены только помеченные демо-публикации. Настоящие материалы останутся.','muted'));
 if(all)form.append(element('p','Сейчас материалов: '+total.toLocaleString('ru-RU')+'. Действие необратимо.','purge-warning'));
 const label=element('label','Введи «'+phrase+'» для подтверждения');const input=element('input');input.type='text';input.autocomplete='off';input.spellcheck=false;label.append(input);
 const result=element('p','','error');result.setAttribute('role','status');
 const go=element('button',all?'Удалить все материалы':'Удалить демо','danger');go.type='submit';go.disabled=true;
 form.append(label,result,go);modalBody.append(form);input.focus();
 input.oninput=()=>{go.disabled=input.value.trim()!==phrase;};
 form.onsubmit=async e=>{e.preventDefault();if(form.dataset.busy==='true'||input.value.trim()!==phrase)return;protectDialog(form,true);result.textContent='Удаляю публикации…';
  try{const r=await db.rpc('admin_purge_posts',{mode,confirmation:phrase});if(r.error){result.textContent='Удаление не выполнено.';return;}const count=Number(r.data);result.textContent='Удалено публикаций: '+count+'. Очищаю вложения…';
   const cleanup=await cleanupCovers(n=>{result.textContent='Удалено публикаций: '+count+' · обработано файлов: '+n;});
   dialog.close();toast('Удалено публикаций: '+count+(cleanup.ok?' · вложения очищены':' · часть вложений в очереди очистки'));loadPosts();
  }catch{result.textContent='Не удалось завершить операцию. Проверь журнал и очередь очистки.';}finally{protectDialog(form,false);go.disabled=input.value.trim()!==phrase;}
 };
}
async function renderAdmin(){
  const key=++request;
  const feed=get('feed');feed.removeAttribute('aria-busy');
  forgetReveals(feed.children);feed.replaceChildren();get('more').hidden=true;status('');
  if(!role||!db)return;
  const panel=element('div','','admin-panel');feed.append(panel);
  const valid=()=>view==='admin'&&key===request&&Boolean(role);
  const heading=element('div','','admin-heading');
  heading.append(element('span',roles[role]||'','admin-role'),element('span','Все предложки · общая статистика. Модерация выбранной предложки.','muted'));
  panel.append(heading);
  if(canManage()){const section=element('section','','admin-section');const top=element('div','','admin-section-head');top.append(element('h3','Управление приёмом'));const create=element('button','Создать предложку');create.onclick=createBoard;top.append(create);section.append(top);for(const board of boards){const line=element('div','','admin-board-line');const select=element('button',board.title);select.onclick=()=>chooseBoard(board.id);select.setAttribute('aria-pressed',String(board.id===selected));const state=element('span',board.open?'Принимает материалы':'Приём закрыт','muted');line.append(select,state);if(board.id===selected){const toggle=element('button',board.open?'Закрыть приём':'Открыть приём');toggle.onclick=toggleBoard;line.append(toggle);}section.append(line);}panel.append(section);}
  const stats=element('div','','admin-stats');panel.append(stats);
  for(const [label,value] of [['На проверке','pending'],['Опубликовано','published'],['Отклонено','rejected'],['Всего материалов','all']]){
    const tile=element('button','','admin-stat');tile.append(element('strong','—'),element('span',label));tile.onclick=()=>setQueueState(value);stats.append(tile);
  }
  const {data,error}=await db.rpc('admin_summary');
  if(!valid())return;
  if(error){panel.append(element('p','Расширенная админ-панель требует SQL-обновления. Старая модерация доступна в меню.','error'));return;}
  [...stats.children].forEach((tile,i)=>tile.querySelector('strong').textContent=Number(data[['pending','published','rejected','total'][i]]||0).toLocaleString('ru-RU'));
  panel.append(buildReportPanel());
  const metrics=element('div','','admin-stats extended-metrics');panel.append(metrics);
  db.rpc('staff_metrics').then(r=>{if(!valid()||r.error)return;for(const [k,label] of [['users','Пользователи'],['new_week','За 7 дней'],['reports','Жалобы'],['comments','Комментарии'],['votes','Оценки']]){const tile=element('div','','admin-stat');tile.append(element('strong',Number(r.data[k]||0).toLocaleString('ru-RU')),element('span',label));metrics.append(tile);}});
  if(staffManager()){
    const maintenance=element('section','','admin-section admin-maintenance');
    maintenance.append(element('h3','Очистка материалов'),element('p','Массовое удаление доступно только Повелителю и разработчику.','muted'));
    const actions=element('div','','maintenance-actions');
    const demo=element('button','Удалить демо','');demo.onclick=()=>openPurge('demo',Number(data.total||0));
    const all=element('button','Удалить все материалы','danger');all.onclick=()=>openPurge('all',Number(data.total||0));
    const retry=element('button','Очистить удалённые вложения');retry.onclick=async()=>{retry.disabled=true;try{const r=await cleanupCovers();toast(r.ok?'Очередь очищена · файлов: '+r.total:'Не удалось очистить все файлы');}finally{retry.disabled=false;}};
    actions.append(demo,all,retry);maintenance.append(actions);panel.append(maintenance);
  }
  const members=element('section','','admin-section');
  const top=element('div','','admin-section-head');top.append(element('h3','Пользователи'));
  const searchForm=element('form','','admin-search');const input=element('input');input.type='search';input.placeholder='Имя или UUID';input.setAttribute('aria-label','Поиск пользователей');
  const go=element('button','Найти');go.type='submit';searchForm.append(input,go);top.append(searchForm);
  const list=element('div','','admin-list');const paging=element('div','','admin-pagination');members.append(top,list,paging);panel.append(members);
  let offset=0,memberRequest=0,needle='';
  async function loadMembers(){
    const seq=++memberRequest;list.replaceChildren(element('p','Загрузка…','muted'));paging.replaceChildren();
    const res=await db.rpc('admin_members_v2',{needle,page_offset:offset});
    if(!valid()||seq!==memberRequest)return;
    list.replaceChildren();
    if(res.error){list.append(element('p','Не удалось загрузить пользователей.','error'));return;}
    const rows=res.data||[];
    for(const member of rows.slice(0,50)){
      const item=element('div','','admin-user');
      const identity=element('div','','admin-identity');
      identity.append(element('strong',member.display_name),element('code',(member.username?'@'+member.username+' · ':'')+member.user_id));
      const badge=element('span',roles[member.staff_role]||'Зритель','admin-role');
      const controls=element('div','','admin-user-actions');
      if(member.blocked)controls.append(element('span','Публикации заблокированы','admin-blocked'));
      if(member.muted_until)controls.append(element('span','Мут до '+adminDate.format(new Date(member.muted_until)),'admin-blocked'));
      const protectedUser=member.user_id===user?.id||member.staff_role==='developer'||(role==='streamer'&&member.staff_role==='streamer');
      if(!protectedUser){
        if(staffManager()){
        const change=element('button','Роль');
        change.onclick=()=>{openModal('Роль: '+member.display_name);const group=element('div','','compose-choices');for(const value of ['viewer','moderator','senior_moderator',...(role==='developer'?['streamer']:[])]){
          const b=element('button',roles[value]||'Зритель','compose-choice');b.disabled=value===member.staff_role;
          b.onclick=async()=>{for(const x of group.children)x.disabled=true;const r=await db.rpc('admin_set_role',{target_id:member.user_id,new_role:value});if(r.error){toast('Не удалось изменить роль');for(const x of group.children)x.disabled=false;return;}dialog.close();toast('Роль обновлена');loadMembers();};group.append(b);
        }modalBody.append(group);};controls.append(change);}
        if(member.staff_role==='viewer'){
          const mute=element('button',member.muted_until?'Изменить мут':'Мут');mute.onclick=()=>openMute(member.user_id,member.display_name,loadMembers);controls.append(mute);
const block=element('button',member.blocked?'Разблокировать':'Запретить отправку',member.blocked?'':'danger');block.onclick=async()=>{if(block.dataset.confirm!=='yes'){block.dataset.confirm='yes';block.textContent=member.blocked?'Подтвердить разблокировку':'Подтвердить запрет';return;}block.disabled=true;const r=await db.rpc('admin_block_user',{target_id:member.user_id,blocked:!member.blocked});if(r.error){toast('Не удалось изменить доступ');block.disabled=false;return;}toast('Доступ обновлён');loadMembers();};controls.append(block);}
      }
      item.append(identity,badge,controls);list.append(item);
    }
    if(!rows.length)list.append(element('p','Пользователи не найдены.','muted'));
    if(offset>0){const b=element('button','Назад');b.onclick=()=>{offset=Math.max(0,offset-50);loadMembers();};paging.append(b);}
    if(rows.length>50){const b=element('button','Дальше');b.onclick=()=>{offset+=50;loadMembers();};paging.append(b);}
  }
  searchForm.onsubmit=e=>{e.preventDefault();needle=input.value.trim();offset=0;loadMembers();};
  loadMembers();
  const audit=element('section','','admin-section');const auditTop=element('div','','admin-section-head');auditTop.append(element('h3','Журнал действий'));const refresh=element('button','Обновить');auditTop.append(refresh);const log=element('div','','admin-log');audit.append(auditTop,log);panel.append(audit);
  async function loadLog(){const r=await db.rpc('admin_log');if(!valid())return;log.replaceChildren();if(r.error){log.append(element('p','Журнал недоступен.','error'));return;}for(const row of r.data||[]){const line=element('div','','admin-log-row');line.append(element('time',adminDate.format(new Date(row.created_at))),element('strong',({post_status:'Модерация',role:'Изменение роли',submission_block:'Ограничение отправки',delete_post:'Удаление поста',purge_posts:'Массовое удаление',stream_seen:'Отметка просмотра',resolve_report:'Закрытие жалобы',delete_comment:'Удаление комментария',comment_mute:'Мут'})[row.action]||row.action),element('span',row.detail||'—'),element('code',row.target));line.title='Исполнитель: '+(row.actor||'—');log.append(line);}if(!r.data?.length)log.append(element('p','Действий пока нет.','muted'));}
  refresh.onclick=loadLog;loadLog();
}
document.addEventListener('keydown',e=>{if(!role||!materialOpen||dialog.open||view!=='queue'||activeMaterial?.status!=='pending'||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;const decision=({KeyA:'published',KeyR:'rejected'})[e.code];if(!decision)return;const b=get('material-page').querySelector('[data-review-decision='+decision+']');if(b&&!b.disabled){e.preventDefault();b.click();}});
async function markStream(post){
 if(!staffManager()||streamBusy)return;streamBusy=true;const uid=user?.id;
 try{const r=await db.rpc('set_stream_seen',{target_id:post.id,seen:!post.stream_seen_at});if(r.error){toast('Не удалось изменить отметку');return;}if(user?.id!==uid)return;
 post.stream_seen_at=post.stream_seen_at?null:new Date().toISOString();const item=posts.find(p=>p.id===post.id);if(item)item.stream_seen_at=post.stream_seen_at;streamDirty=true;
 toast(post.stream_seen_at?'Отмечено просмотренным':'Отметка снята');
 }finally{streamBusy=false;}
 if(activeMaterial?.id!==post.id)return;
 showPost(post);
}
async function refreshNotices(){
 const uid=user?.id,version=++noticeVersion;if(!uid||!db)return;
 const r=await db.from('user_notices').select('id',{count:'exact',head:true}).eq('user_id',uid).is('read_at',null);
 if(version!==noticeVersion||user?.id!==uid||r.error)return;
 const n=Number(r.count||0),badge=get('notice-count'),previous=badge.dataset.count55;badge.dataset.count55=String(n);badge.hidden=!n;badge.textContent=n>99?'99+':String(n);if(previous!==undefined&&n>Number(previous)){success55(badge);motionEffect55(get('notices').querySelector('.ui-icon'),[{rotate:'0deg'},{rotate:'-16deg',offset:.2},{rotate:'13deg',offset:.4},{rotate:'-8deg',offset:.65},{rotate:'0deg'}],530);}get('notices').setAttribute('aria-label','Уведомления'+(n?', непрочитанных '+n:''));
}
get('notices').onclick=async()=>{
 if(!user)return;const uid=user.id;openModal('Уведомления');
 const panel=element('div','','notice-list');panel.append(element('p','Загрузка…','muted'));modalBody.append(panel);
 const r=await db.from('user_notices').select('id,title,kind,created_at,read_at,post_id').eq('user_id',uid).order('created_at',{ascending:false}).limit(50);
 if(!panel.isConnected||user?.id!==uid)return;panel.replaceChildren();
 if(r.error){panel.append(element('p','Не удалось загрузить уведомления','error'));return;}
 if(!r.data?.length){panel.append(element('p','Пока нет уведомлений','muted'));return;}
 const mark=element('button','Отметить все прочитанными');mark.onclick=async()=>{mark.disabled=true;const result=await db.from('user_notices').update({read_at:new Date().toISOString()}).eq('user_id',uid).is('read_at',null);if(result.error){mark.disabled=false;toast('Не удалось обновить');return;}panel.querySelectorAll('.unread').forEach(n=>n.classList.remove('unread'));refreshNotices();};panel.append(mark);
 for(const row of r.data){const item=element('div','','notice-row'+(row.read_at?'':' unread'));item.append(element('strong',({published:'Материал одобрен',rejected:'Материал отклонён',pending:'Снова на проверке',seen:'Стример посмотрел материал',reply:'Ответ на комментарий',mention:'Тебя упомянули',follow_post:'Новая публикация по подписке'})[row.kind]),element('span',row.title),element('time',adminDate.format(new Date(row.created_at))));if(row.post_id){const link=element('a','Открыть пост','notice-open56');link.href=shareUrl53({id:row.post_id});item.append(link);}panel.append(item);motionEffect55(item,[{opacity:0,translate:'0 5px'},{opacity:1,translate:'0 0'}],240);}
 const mine=element('button','Мои посты');mine.onclick=()=>{dialog.close();selectView('mine');};panel.append(mine);
};
setInterval(()=>{if(user&&!document.hidden)refreshNotices();},45000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&user)refreshNotices();});
const reportReasons={spam:'Спам',abuse:'Оскорбления',unsafe:'Неприемлемый материал',other:'Другое'};
function openReport(postId,commentId){
 if(!user){login();return;}openModal('Пожаловаться');
 const form=element('form','','report-form'),group=element('div','','report-reasons');let reason='spam';
 for(const [value,label] of Object.entries(reportReasons)){const b=element('button',label);b.type='button';b.setAttribute('aria-pressed',String(value===reason));b.onclick=()=>{reason=value;for(const node of group.children)node.setAttribute('aria-pressed',String(node===b));};group.append(b);}
 const input=element('textarea');input.maxLength=300;input.placeholder='Подробности (необязательно)';input.setAttribute('aria-label','Подробности жалобы');const error=element('p','','error'),send=element('button','Отправить жалобу','primary');send.type='submit';form.append(group,input,error,send);modalBody.append(form);
 form.onsubmit=async e=>{e.preventDefault();if(send.disabled)return;protectDialog(form,true);try{const r=await db.rpc('report_content',{target_post:postId,target_comment:commentId,reason_code:reason,details:input.value});if(r.error){error.textContent='Не удалось отправить жалобу. Возможно, достигнут лимит.';return;}dialog.close();toast('Жалоба передана модераторам');}finally{protectDialog(form,false);}};
}
function buildReportPanel(){
 const section=element('section','','admin-section report-panel');section.append(element('h3','Жалобы'));
 const list=element('div','','admin-list'),nav=element('div','','admin-pagination');section.append(list,nav);let offset=0,seq=0;
 async function load(){const token=++seq;list.replaceChildren(element('p','Загрузка…','muted'));nav.replaceChildren();const r=await db.rpc('staff_reports',{page_offset:offset});if(token!==seq||!section.isConnected)return;list.replaceChildren();
 if(r.error){list.append(element('p','Жалобы недоступны','error'));return;}if(!r.data?.length)list.append(element('p','Нет открытых жалоб','muted'));
 for(const row of (r.data||[]).slice(0,50)){const item=element('div','','report-row');const info=element('div','','report-info');info.append(element('strong',row.title),element('span',reportReasons[row.reason]||row.reason,'muted'));if(row.comment_body)info.append(element('p',row.comment_body));if(row.detail)info.append(element('p',row.detail));const buttons=element('div','','report-buttons');
 const inspect=element('button','Открыть');inspect.onclick=async()=>{inspect.disabled=true;try{const res=await db.from('posts').select('id,title,body,url,category,status,author_id,author_name,author_avatar,cover_path,created_at,is_demo,stream_seen_at,board_id,short_code,rejection_reason,extra_cover_paths').eq('id',row.post_id).maybeSingle();if(res.error||!res.data){toast('Материал недоступен');return;}const p=res.data;if(p.cover_path){const img=await signedCovers54([p.cover_path,...(p.extra_cover_paths||[])]);const urls=new Map((img.data||[]).map(x=>[x.path,x.signedUrl]));p.images=[p.cover_path,...(p.extra_cover_paths||[])].map(x=>urls.get(x)).filter(Boolean);p.image=p.images[0];}if(view==='admin'&&section.isConnected)showPost(p);}finally{inspect.disabled=false;}};
 const done=element('button','Закрыть жалобу');done.onclick=async()=>{done.disabled=true;const res=await db.rpc('resolve_report',{target_id:row.id});if(res.error){done.disabled=false;toast('Не удалось закрыть жалобу');return;}load();};
 buttons.append(inspect,done);item.append(info,buttons);list.append(item);}
 if(offset){const b=element('button','Назад');b.onclick=()=>{offset=Math.max(0,offset-50);load();};nav.append(b);}if(r.data?.length>50){const b=element('button','Дальше');b.onclick=()=>{offset+=50;load();};nav.append(b);}
 }
 queueMicrotask(load);return section;
}
get('settings').onclick = () => bindAppearance(openModal('Настройки','appearance-form'),(now,before)=>{if(now.sort!==before.sort){setSort(now.sort==='popular'&&!['feed','cut'].includes(view)?'recent':now.sort);}});
const sortNames={recent:'Сначала новые',popular:'Сначала популярные',oldest:'Сначала старые',likes:'По лайкам'};
function syncSort(){const menu=get('sort-menu');menu.querySelector('[data-sort=popular]').hidden=!['feed','cut'].includes(view);menu.querySelector('[data-sort=likes]').hidden=!['fanart','idea'].includes(view);get('sort-label').textContent=sortNames[sortMode];for(const option of menu.querySelectorAll('[data-sort]'))option.setAttribute('aria-pressed',String(option.dataset.sort===sortMode));}
let sortMotion=null;
const canAnimate=()=>document.documentElement.dataset.motion==='on'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
function closeSort(focus=false){
 const menu=get('sort-menu'),trigger=get('sort-trigger');if(focus)trigger.focus();
 if(trigger.getAttribute('aria-expanded')==='false')return;
 trigger.setAttribute('aria-expanded','false');menu.inert=true;sortMotion?.cancel();sortMotion=null;
 if(!canAnimate()||!menu.animate){menu.hidden=true;return;}
 menu.classList.add('motion-closing');const anim=menu.animate([{opacity:1,transform:'translateY(0) scale(1)'},{opacity:0,transform:'translateY(-8px) scale(.96)'}],{duration:260,easing:'cubic-bezier(.4,0,.7,1)',fill:'forwards'});sortMotion=anim;
 anim.finished.then(()=>{if(sortMotion!==anim)return;menu.hidden=true;anim.cancel();sortMotion=null;menu.classList.remove('motion-closing');}).catch(()=>{});
}
function setSort(mode,reload=true){if(!sortNames[mode])return;sortMode=mode;popularCache=null;syncSort();closeSort();if(reload)loadPosts();}
get('sort-trigger').onclick=()=>{
 const menu=get('sort-menu'),trigger=get('sort-trigger');if(trigger.getAttribute('aria-expanded')==='true'){closeSort();return;}
 sortMotion?.cancel();sortMotion=null;menu.classList.remove('motion-closing');menu.hidden=false;menu.inert=false;trigger.setAttribute('aria-expanded','true');
 if(canAnimate()&&menu.animate){
 menu.classList.add('menu-library-enter');
 for(const [i,opt] of [...menu.querySelectorAll('button:not([hidden])')].entries())opt.animate([{opacity:0,translate:'0 -5px'},{opacity:1,translate:'0 0'}],{duration:330,delay:35+i*45,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'});
 }
};
get('sort-menu').addEventListener('click',event=>{const option=event.target.closest('[data-sort]');if(option){setSort(option.dataset.sort);get('sort-trigger').focus();}});
get('sort-control').addEventListener('keydown',event=>{if(event.key==='Escape'){closeSort(true);event.preventDefault();}else if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();const menu=get('sort-menu');if(get('sort-trigger').getAttribute('aria-expanded')!=='true')get('sort-trigger').click();const options=[...menu.querySelectorAll('button:not([hidden])')];const index=options.indexOf(document.activeElement);options[(index<0?0:(index+(event.key==='ArrowDown'?1:-1)+options.length)%options.length)]?.focus();}});
document.addEventListener('pointerdown',event=>{if(!get('sort-control').contains(event.target))closeSort();});
syncSort();
reveal(document.querySelectorAll('[data-reveal]'));
get('new-post').disabled = true;
get('avatar').onerror = () => { get('avatar').hidden = true; get('avatar-text').hidden = false; };
get('profile').onclick = profile;
get('new-post').onclick = () => compose();
get('new-board').onclick = createBoard;
get('toggle-board').onclick = toggleBoard;
const faqEmote=get('faq-emote');
faqEmote.addEventListener('load',()=>{faqEmote.hidden=false;faqEmote.parentElement.querySelector('.faq-fallback')?.remove();},{once:true});
faqEmote.addEventListener('error',()=>{faqEmote.hidden=true;faqEmote.removeAttribute('src');},{once:true});
faqEmote.referrerPolicy='no-referrer';
faqEmote.src=faqEmote.dataset.src;
get('faq').onclick=()=>openModal('Частые вопросы','faq-form');
get('rules').onclick=()=>openModal('Правила отправки','rules-form');
function requestModalClose(){
 if(get('close').disabled||modalClosing||!dialog.open)return;
 if(!canAnimate()||!dialog.animate){dialog.close();return;}
 dialog.classList.add('motion-closing');const epoch=modalEpoch;const anim=dialog.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(18px) scale(.95)'}],{duration:280,easing:'cubic-bezier(.4,0,.7,1)',fill:'forwards'});modalClosing=anim;
 anim.finished.then(()=>{if(modalEpoch===epoch&&dialog.open)dialog.close();}).catch(()=>{}).finally(()=>{if(modalClosing===anim){modalClosing=null;anim.cancel();dialog.classList.remove('motion-closing');}});
}
get('close').onclick=requestModalClose;
get('more').onclick = () => loadPosts(true);
document.querySelector('.logo').addEventListener('click',e=>{if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();selectView('feed');});
let searchTimer=null,searchComposing=false;
const searchForm=get('search-form'),searchInput=get('search'),searchClear=get('search-clear');
function cancelSearch(){clearTimeout(searchTimer);searchTimer=null;}
function syncSearchControl(){const filled=Boolean(searchInput.value);searchForm.classList.toggle('has-query',filled);searchClear.disabled=!filled;searchClear.tabIndex=filled?0:-1;}
function runSearch(){cancelSearch();if(searchComposing)return;const value=searchInput.value.trim().slice(0,120);if(value===search&&!materialOpen)return;closeMaterial(false);search=value;syncHome();renderSectionHeading();loadPosts();}
function scheduleSearch(){cancelSearch();syncSearchControl();if(searchComposing||searchInput.value.trim().startsWith('@'))return;if(!searchInput.value.trim()){if(search)runSearch();return;}const expectedView=view;searchTimer=setTimeout(()=>{if(view===expectedView)runSearch();},380);}
searchForm.onsubmit=event=>{event.preventDefault();const raw=searchInput.value.trim();if(raw.startsWith('@')&&profileNick59(raw)&&db){cancelSearch();openProfileNick59(profileNick59(raw));return;}runSearch();};
searchInput.addEventListener('input',scheduleSearch);
searchInput.addEventListener('compositionstart',()=>{searchComposing=true;cancelSearch();});
searchInput.addEventListener('compositionend',()=>{searchComposing=false;scheduleSearch();});
searchClear.onclick=()=>{searchInput.value='';syncSearchControl();runSearch();searchInput.focus({preventScroll:true});};
searchInput.addEventListener('keydown',event=>{if(event.key==='Escape'&&searchInput.value&&!event.isComposing){event.preventDefault();event.stopPropagation();searchClear.click();}});
syncSearchControl();
dialog.addEventListener('cancel', event => {
  if (modalBody.querySelector('[data-busy=true]')){event.preventDefault();return;}if(canAnimate()){event.preventDefault();requestModalClose();}
});
for (const button of get('views').querySelectorAll('button')) {
  button.onclick = () => { if (button.dataset.view !== view || materialOpen) selectView(button.dataset.view); };
}
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&materialOpen&&!dialog.open&&!viewer55.open){event.preventDefault();closeMaterial();}});
renderFilters();
renderSectionHeading();
syncHome();


                                                                       
let linkEpoch53=0,liveEpoch53=0,liveChannel53=null,livePoll53=0,liveTimer53=0,liveBusy53=false,livePolling53=false;
const liveRevisions53=new Map(),livePending53=new Set();
function routePost53(){const url=new URL(location.href),params=url.searchParams,code=params.get('p')||(customDomain60?url.pathname.match(/^\/([A-Za-z0-9_-]{7})\/?$/)?.[1]:null),id=params.get('post');if(/^[A-Za-z0-9_-]{7}$/.test(code||''))return code;return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id||'')?id:null;}
function sectionFor53(category){return ({clip:'feed',fanart:'fanart',meme:'fanart',game:'game',idea:'idea',cut:'cut'})[category]||'feed';}
function shareUrl53(post){const url=new URL(rootUrl);if(/^[A-Za-z0-9_-]{7}$/.test(post.short_code||'')){if(customDomain60)url.pathname='/'+post.short_code;else url.searchParams.set('p',post.short_code);}else url.searchParams.set('post',post.id);return url.href;}
function shareButton53(post,detail=false){const b=element('button','','share-post53'+(detail?' detail-share53':''));b.type='button';b.append(icon('link'));if(detail)b.append(element('span','Ссылка'));b.title='Скопировать ссылку на пост';b.setAttribute('aria-label',b.title);b.onclick=async event=>{event.stopPropagation();const value=shareUrl53(post);try{await navigator.clipboard.writeText(value);const glyph=b.querySelector('use');glyph?.setAttribute('href','#icon-check55');success55(b.querySelector('.ui-icon'));clearTimeout(b._copy55);b._copy55=setTimeout(()=>glyph?.setAttribute('href','#icon-link'),1100);toast('Ссылка скопирована');}catch{const field=element('input');field.value=value;field.readOnly=true;openModal('Ссылка на пост');modalBody.append(field);field.focus();field.select();}};return b;}
async function linkedRow53(id){const {data,error}=await db.from('posts').select('id,board_id,title,body,url,category,status,author_id,author_name,author_avatar,cover_path,created_at,is_demo,stream_seen_at,short_code,rejection_reason,extra_cover_paths').eq(id.length===7?'short_code':'id',id).limit(1);if(error)throw Error('load');return data?.[0]||null;}
async function openLinkedPost53(id){
 const token=++linkEpoch53;
 try{const row=await linkedRow53(id);if(token!==linkEpoch53||routePost53()!==id)return;
 if(!row){closeMaterial(false);toast('Пост удалён или недоступен');return;}
 const [cover,profile]=await Promise.all([row.cover_path?signedCovers54([row.cover_path,...(row.extra_cover_paths||[])]):{},row.author_id?db.from('profiles').select(profileFields).eq('user_id',row.author_id).limit(1):{}]);
 if(token!==linkEpoch53||routePost53()!==id)return;
 const author=profile.data?.[0];if(author&&!row.is_demo){row.author_name=author.display_name;row.author_avatar=profileImage(author.avatar_path)||row.author_avatar;}
 const imageMap=new Map((cover.data||[]).map(x=>[x.path,x.signedUrl]));row.images=[row.cover_path,...(row.extra_cover_paths||[])].map(p=>imageMap.get(p)).filter(Boolean);row.image=row.images[0]||(isVideo80(row.category)?youtubeVideo(row.url)?.image:row.category==='game'?steamCover(row.url):'');
 if(row.board_id&&boards.some(b=>b.id===row.board_id)&&selected!==row.board_id){selected=row.board_id;renderBoards();}
 const destination=row.status==='published'?sectionFor53(row.category):row.author_id===user?.id?'mine':'queue';
 if(view!==destination){selectView(destination,'none');}showPost(row,'none');history.replaceState(null,'',shareUrl53(row));
 }catch{if(token===linkEpoch53)toast('Не удалось открыть пост. Попробуй ещё раз.');}
}
function stopLive53(){++liveEpoch53;clearInterval(livePoll53);clearTimeout(liveTimer53);livePoll53=liveTimer53=0;liveRevisions53.clear();livePending53.clear();liveBusy53=livePolling53=false;if(liveChannel53){db?.removeChannel?.(liveChannel53);liveChannel53=null;}}
function queueLive53(topic){if(!topic)return;livePending53.add(topic);if(!liveTimer53)liveTimer53=setTimeout(flushLive53,350);}
function acceptRevision53(row,initial=false){if(!row?.topic)return;const revision=Number(row.revision);if(!Number.isFinite(revision))return;const old=liveRevisions53.get(row.topic);if(old!==undefined&&revision<=old)return;liveRevisions53.set(row.topic,revision);if(!initial||old!==undefined)queueLive53(row.topic);}
async function pollLive53(epoch,initial=false){if(epoch!==liveEpoch53||document.hidden||livePolling53)return;livePolling53=true;try{const {data,error}=await db.from('yuuka_live').select('topic,revision');if(epoch!==liveEpoch53||error)return;for(const row of data||[])acceptRevision53(row,initial);}catch{}finally{if(epoch===liveEpoch53)livePolling53=false;}}
function startLive53(){stopLive53();const epoch=liveEpoch53;pollLive53(epoch,true);if(typeof db.channel==='function'){liveChannel53=db.channel('yuuka-live-'+epoch).on('postgres_changes',{event:'*',schema:'public',table:'yuuka_live'},event=>{if(epoch===liveEpoch53)acceptRevision53(event.new);}).subscribe(state=>{if(epoch===liveEpoch53&&state==='SUBSCRIBED')pollLive53(epoch);});}livePoll53=setInterval(()=>pollLive53(epoch),15000);}
async function flushLive53(){
 liveTimer53=0;if(!livePending53.size||document.hidden)return;
 if(liveBusy53||dialog.open||get('feed').getAttribute('aria-busy')==='true'){liveTimer53=setTimeout(flushLive53,900);return;}
 const epoch=liveEpoch53,signals=new Set(livePending53);livePending53.clear();liveBusy53=true;
 try{
 const own=!!user&&signals.has('user:'+user.id),staff=!!role&&signals.has('staff');
 if(own)refreshNotices();
 if(signals.has('boards'))await loadBoards(selected);
 if(epoch!==liveEpoch53)return;
 const material=activeMaterial;
 if(material&&(signals.has('feed')||own||staff)){
   try{const row=await linkedRow53(material.id);if(epoch!==liveEpoch53)return;if(activeMaterial===material){if(!row){closeMaterial();toast('Этот пост больше недоступен');}else if(row.status!==material.status){if(row.status!=='published'&&!role&&row.author_id!==user?.id){closeMaterial();toast('Этот пост больше недоступен');}else{showPost({...material,...row},'none');}}}}catch{}
 }
 if(signals.has('comments'))get('material-page').querySelector('.comments-section')?.dispatchEvent(new Event('yuuka:comments'));
 if(signals.has('feedback')){const ids=[...new Set([...document.querySelectorAll('[data-art-id]')].map(e=>e.dataset.artId))];await loadArtFeedback(ids);}
 if(epoch!==liveEpoch53)return;
 const refresh=signals.has('boards')||(signals.has('feed')&&(publicSections[view]||view==='saved'))||(own&&view==='mine')||(staff&&['queue','admin'].includes(view));
 if(refresh){popularCache=null;if(materialOpen){streamDirty=true;}else{const y=window.scrollY,section=view,board=selected;await loadPosts(false,posts.length,true);if(view===section&&selected===board&&!materialOpen)window.scrollTo({top:y,behavior:'instant'});}}
 }catch{}finally{if(epoch===liveEpoch53){liveBusy53=false;if(livePending53.size&&!liveTimer53)liveTimer53=setTimeout(flushLive53,350);}}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&db){pollLive53(liveEpoch53);if(livePending53.size&&!liveTimer53)liveTimer53=setTimeout(flushLive53,350);}});


                                                                                        
const motion55=()=>document.documentElement.dataset.motion==='on';
const effects55=new WeakMap();
function motionEffect55(node,frames,duration=320){if(!node||!motion55()||!node.animate)return;effects55.get(node)?.cancel();const a=node.animate(frames,{duration,easing:'cubic-bezier(.22,1,.36,1)'});effects55.set(node,a);}
function success55(node){motionEffect55(node,[{scale:1},{scale:.8,offset:.24},{scale:1.19,offset:.58},{scale:1}],410);}
const tip55=element('div','','tooltip55');tip55.id='tooltip55';tip55.setAttribute('role','tooltip');tip55.setAttribute('popover','manual');tip55.hidden=true;document.body.append(tip55);
let tipOwner55=null,tipTimer55=0,tipExit55=0,tipTitle55=null,tipFrame55=0;
function tipCandidate55(target){return target instanceof Element?target.closest('button[title],a[title],button[aria-label],a[aria-label],img[data-viewer55]'):null;}
function positionTip55(){if(!tipOwner55?.isConnected||!tipOwner55.getClientRects().length){hideTip55(true);return;}const r=tipOwner55.getBoundingClientRect(),w=tip55.offsetWidth,h=tip55.offsetHeight;if(r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth){hideTip55(true);return;}const x=Math.max(9,Math.min(innerWidth-w-9,r.left+(r.width-w)/2)),below=r.top<h+18&&r.bottom+h+12<innerHeight;tip55.dataset.side=below?'bottom':'top';tip55.style.left=x+'px';tip55.style.top=Math.max(8,Math.min(innerHeight-h-8,below?r.bottom+10:r.top-h-10))+'px';tip55.style.setProperty('--tip-arrow',Math.max(12,Math.min(w-12,r.left+r.width/2-x))+'px');}
function hideTip55(now=false){clearTimeout(tipTimer55);clearTimeout(tipExit55);cancelAnimationFrame(tipFrame55);if(tipOwner55){if(tipTitle55!==null&&!tipOwner55.hasAttribute('title'))tipOwner55.title=tipTitle55;const desc=(tipOwner55.getAttribute('aria-describedby')||'').split(/\s+/).filter(v=>v&&v!=='tooltip55');if(desc.length)tipOwner55.setAttribute('aria-describedby',desc.join(' '));else tipOwner55.removeAttribute('aria-describedby');}tipOwner55=null;tipTitle55=null;tip55.classList.remove('visible55');const done=()=>{try{tip55.hidePopover?.();}catch{}tip55.hidden=true;};if(now||!motion55())done();else tipExit55=setTimeout(done,150);}
function armTip55(node,delay){if(!node||node.disabled||node===tipOwner55)return;hideTip55(true);const title=node.getAttribute('title'),label=title||node.getAttribute('aria-label')||'';if(!label.trim()||label===node.textContent.trim())return;tipOwner55=node;tipTitle55=title;if(title!==null)node.removeAttribute('title');tipTimer55=setTimeout(()=>{if(tipOwner55!==node||!node.isConnected)return;tip55.textContent=node.getAttribute('title')||node.getAttribute('aria-label')||label;tip55.hidden=false;try{tip55.showPopover?.();}catch{}node.setAttribute('aria-describedby',[node.getAttribute('aria-describedby'),'tooltip55'].filter(Boolean).join(' '));positionTip55();tipFrame55=requestAnimationFrame(()=>{if(tipOwner55===node)tip55.classList.add('visible55');});},delay);}
document.addEventListener('pointerover',e=>{if(e.pointerType==='touch')return;const node=tipCandidate55(e.target);if(node)armTip55(node,350);});
document.addEventListener('pointerout',e=>{if(tipOwner55&&tipOwner55.contains(e.target)&&!tipOwner55.contains(e.relatedTarget))hideTip55();});
document.addEventListener('focusin',e=>{if(e.target.matches?.(':focus-visible'))armTip55(tipCandidate55(e.target),180);});
document.addEventListener('focusout',e=>{if(e.target===tipOwner55)hideTip55();});
document.addEventListener('pointerdown',()=>hideTip55(true),true);
window.addEventListener('scroll',()=>{if(tipOwner55)hideTip55(true);},{capture:true,passive:true});
window.addEventListener('resize',()=>{if(tipOwner55)hideTip55(true);});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTip55(true);});
const viewer55=element('dialog','','viewer55');viewer55.id='viewer55';viewer55.setAttribute('aria-label','Просмотр изображения');
const vTop55=element('div','','viewer-top55'),vTitle55=element('div','','viewer-title55'),vName55=element('strong'),vInfo55=element('span'),vClose55=viewerButton55('close','Закрыть просмотр'),vStage55=element('div','','viewer-stage55'),vImage55=element('img','','viewer-image55'),vLoading55=element('div','Загрузка изображения…','viewer-loading55'),vBottom55=element('div','','viewer-bottom55'),vPrev55=viewerButton55('arrow','Предыдущее изображение'),vNext55=viewerButton55('arrow','Следующее изображение'),vMinus55=viewerButton55('minus55','Уменьшить'),vPlus55=viewerButton55('plus','Увеличить'),vReset55=element('button','100%','viewer-reset55'),vFit55=element('button','Вписать','viewer-text55'),vFull55=viewerButton55('expand55','Полный экран');
function viewerButton55(symbol,label){const b=element('button','','viewer-button55');b.type='button';b.append(icon(symbol));b.title=label;b.setAttribute('aria-label',label);return b;}
vImage55.draggable=false;vImage55.referrerPolicy='no-referrer';vPrev55.classList.add('viewer-prev55');vReset55.type=vFit55.type='button';vReset55.title='Исходный размер';vFit55.title='Вписать изображение';vTitle55.append(vName55,vInfo55);vTop55.append(vTitle55,vFull55,vClose55);vStage55.append(vImage55,vLoading55);vBottom55.append(vPrev55,vMinus55,vReset55,vPlus55,vFit55,vNext55);viewer55.append(vTop55,vStage55,vBottom55);document.body.append(viewer55);
let gallery55=[],galleryIndex55=0,scale55=1,panX55=0,panY55=0,fitW55=0,fitH55=0,viewerFocus55=null,drag55=null,viewerLoad55=0,viewerClosing55=false,oldOverflow55='',viewerAnimation55=null;
function fitViewer55(){if(!vImage55.naturalWidth)return;const w=vStage55.clientWidth,h=vStage55.clientHeight,f=Math.min(w/vImage55.naturalWidth,h/vImage55.naturalHeight,1);fitW55=vImage55.naturalWidth*f;fitH55=vImage55.naturalHeight*f;vImage55.style.width=fitW55+'px';vImage55.style.height=fitH55+'px';paintViewer55();}
function paintViewer55(){const maxX=Math.max(0,(fitW55*scale55-vStage55.clientWidth)/2),maxY=Math.max(0,(fitH55*scale55-vStage55.clientHeight)/2);panX55=Math.max(-maxX,Math.min(maxX,panX55));panY55=Math.max(-maxY,Math.min(maxY,panY55));vImage55.style.transform='translate3d('+panX55+'px,'+panY55+'px,0) scale('+scale55+')';vReset55.textContent=Math.round(scale55*100)+'%';vReset55.setAttribute('aria-label','Масштаб '+Math.round(scale55*100)+'%, исходный размер');vStage55.dataset.zoomed=String(maxX>0||maxY>0);vMinus55.disabled=scale55<=1.001;vPlus55.disabled=scale55>=4.999;}
function zoomViewer55(value,x=0,y=0){const next=Math.max(1,Math.min(5,value)),ratio=next/scale55;panX55=x-(x-panX55)*ratio;panY55=y-(y-panY55)*ratio;scale55=next;paintViewer55();}
function viewerItem55(index,source){if(index<0||index>=gallery55.length)return;galleryIndex55=index;const item=gallery55[index],epoch=++viewerLoad55;scale55=1;panX55=panY55=0;fitW55=fitH55=0;vImage55.style.visibility='hidden';vImage55.style.transform='none';vLoading55.textContent='Загрузка изображения…';vLoading55.hidden=false;vName55.textContent=item.title;vImage55.alt=item.title;vInfo55.textContent=(index+1)+' / '+gallery55.length;vPrev55.disabled=index===0;vNext55.disabled=index===gallery55.length-1;vImage55.onload=()=>{if(epoch!==viewerLoad55||!viewer55.open)return;vLoading55.hidden=true;vImage55.style.visibility='visible';fitViewer55();if(source?.width&&motion55()){const r=vImage55.getBoundingClientRect();if(r.width&&r.height){const dx=source.left+source.width/2-r.left-r.width/2,dy=source.top+source.height/2-r.top-r.height/2;motionEffect55(vImage55,[{transform:'translate('+dx+'px,'+dy+'px) scale('+Math.min(source.width/r.width,source.height/r.height)+')',opacity:.45},{transform:'translate3d(0,0,0) scale(1)',opacity:1}],360);}}else motionEffect55(vImage55,[{opacity:0,scale:.96},{opacity:1,scale:1}],220);vInfo55.textContent=(index+1)+' / '+gallery55.length+' · '+vImage55.naturalWidth+' × '+vImage55.naturalHeight;};vImage55.onerror=()=>{if(epoch===viewerLoad55){vLoading55.textContent='Изображение недоступно';vImage55.style.visibility='hidden';}};vImage55.src=item.image;
 for(const i of [index-1,index+1])if(gallery55[i]?.image){const preload=new Image();preload.referrerPolicy='no-referrer';preload.src=gallery55[i].image;}
}
function openViewer55(post,source){if(viewer55.open||!post.image&& !source?.src)return;hideTip55(true);viewerFocus55=source||document.activeElement;const item={...post,image:source?.currentSrc||source?.src||post.image};gallery55=post.images?.length>1?post.images.map(url=>({...post,image:url})):isVideo80(post.category)?[item]:posts.filter(p=>p.category===post.category&&p.image).map(p=>({...p}));let at=gallery55.findIndex(p=>p.id===item.id&&p.image===item.image);if(at<0){gallery55.unshift(item);at=0;}else gallery55[at]=item;oldOverflow55=document.body.style.overflow;document.body.style.overflow='hidden';viewer55.showModal();viewerClosing55=false;viewerItem55(at,source?.getBoundingClientRect());vClose55.focus({preventScroll:true});}
function closeViewer55(immediate=false){if(!viewer55.open)return;if(viewerClosing55&&!immediate)return;viewerClosing55=true;hideTip55(true);const done=()=>{if(viewer55.open)viewer55.close();};viewerAnimation55?.cancel();if(!immediate&&motion55()){viewerAnimation55=viewer55.animate([{opacity:1},{opacity:0}],{duration:170,fill:'forwards'});viewerAnimation55.finished.then(done).catch(()=>{});}else done();}
viewer55.addEventListener('close',()=>{++viewerLoad55;viewerAnimation55?.cancel();viewerAnimation55=null;vImage55.removeAttribute('src');gallery55=[];drag55=null;document.body.style.overflow=oldOverflow55;viewerClosing55=false;if(document.fullscreenElement===viewer55)document.exitFullscreen?.().catch(()=>{});if(viewerFocus55?.isConnected)viewerFocus55.focus({preventScroll:true});viewerFocus55=null;});
viewer55.addEventListener('cancel',e=>{e.preventDefault();closeViewer55();});vClose55.onclick=()=>closeViewer55();vPrev55.onclick=()=>viewerItem55(galleryIndex55-1);vNext55.onclick=()=>viewerItem55(galleryIndex55+1);vPlus55.onclick=()=>zoomViewer55(scale55*1.25);vMinus55.onclick=()=>zoomViewer55(scale55/1.25);vFit55.onclick=()=>{panX55=panY55=0;zoomViewer55(1);};vReset55.onclick=()=>{panX55=panY55=0;zoomViewer55(Math.max(1,vImage55.naturalWidth/Math.max(1,fitW55)));};vFull55.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await viewer55.requestFullscreen();}catch{toast('Полный экран недоступен в этом браузере');}};
vStage55.addEventListener('wheel',e=>{e.preventDefault();const r=vStage55.getBoundingClientRect();zoomViewer55(scale55*Math.exp(-Math.max(-120,Math.min(120,e.deltaY))*.003),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);},{passive:false});
vStage55.addEventListener('dblclick',e=>{if(e.target===vImage55)zoomViewer55(scale55>1?1:2.5);});
vStage55.addEventListener('pointerdown',e=>{if(e.target!==vImage55||e.button!==0||scale55<=1)return;drag55={id:e.pointerId,x:e.clientX,y:e.clientY,px:panX55,py:panY55};vStage55.setPointerCapture(e.pointerId);vStage55.classList.add('dragging55');});
vStage55.addEventListener('pointermove',e=>{if(drag55?.id!==e.pointerId)return;panX55=drag55.px+e.clientX-drag55.x;panY55=drag55.py+e.clientY-drag55.y;paintViewer55();});
for(const event of ['pointerup','pointercancel','lostpointercapture'])vStage55.addEventListener(event,()=>{drag55=null;vStage55.classList.remove('dragging55');});
vStage55.addEventListener('click',e=>{if(e.target===vStage55&&scale55===1)closeViewer55();});
viewer55.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeViewer55();}else if(e.key==='ArrowLeft'){e.preventDefault();viewerItem55(galleryIndex55-1);}else if(e.key==='ArrowRight'){e.preventDefault();viewerItem55(galleryIndex55+1);}else if(e.key==='+'||e.key==='='){e.preventDefault();zoomViewer55(scale55*1.25);}else if(e.key==='-'){e.preventDefault();zoomViewer55(scale55/1.25);}});
new ResizeObserver(()=>{if(viewer55.open)fitViewer55();}).observe(vStage55);
function bindViewer55(image,post){if(isVideo80(post.category))return;image.dataset.viewer55='';image.tabIndex=0;image.setAttribute('role','button');image.setAttribute('aria-label','Увеличить изображение');image.addEventListener('click',()=>openViewer55(post,image));image.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openViewer55(post,image);}});}


                                                                   
const emotes56=new Map(),profileCache56=new Map();
let emoteRequest56=null,emoteLoaded56=0;
async function loadEmotes56(){
 if(Date.now()-emoteLoaded56<600000)return emotes56;
 if(emoteRequest56)return emoteRequest56;
 emoteRequest56=(async()=>{try{
 const getJson=async path=>{for(const root of ['https://7tv.io/v3/','https://api.7tv.app/v3/']){try{const r=await fetch(root+path,{signal:AbortSignal.timeout(6000)});if(r.ok)return await r.json();}catch{}}throw Error('7TV');};
 const channel=await getJson('users/twitch/99899949');const setId=channel.emote_set_id||channel.emote_set?.id;
 const set=Array.isArray(channel.emote_set?.emotes)?channel.emote_set:setId?await getJson('emote-sets/'+encodeURIComponent(setId)):null;
 if(!Array.isArray(set?.emotes))throw Error('7TV emote set');
 const found=new Map();for(const e of set.emotes){const name=e.name,id=e.id;if(typeof name==='string'&&name.length<=100&&/^[a-zA-Z0-9_-]{20,40}$/.test(id||''))found.set(name,'https://cdn.7tv.app/emote/'+id+'/2x.webp');}
 emotes56.clear();for(const [name,url] of found)emotes56.set(name,url);emoteLoaded56=Date.now();
 }catch{}return emotes56;})().finally(()=>{emoteRequest56=null;});return emoteRequest56;
}
function renderComment56(node,value){
 node.replaceChildren();for(const token of String(value||'').split(/(\s+)/u)){if(!token)continue;const src=emotes56.get(token);if(src){const img=element('img','','emote56');img.src=src;img.alt=token;img.title=token;img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';img.onerror=()=>img.replaceWith(document.createTextNode(token));node.append(img);continue;}
 const pieces=token.split(/(@[a-zа-яё0-9_]{3,24})/giu);for(const piece of pieces){if(/^@[a-zа-яё0-9_]{3,24}$/iu.test(piece)){const b=element('button',piece,'mention56');b.type='button';b.onclick=async()=>{const r=await db.from('profiles').select(profileFields).eq('username',piece.slice(1).toLowerCase()).limit(1);if(r.data?.[0])showProfileCard(r.data[0]);else toast('Пользователь не найден');};node.append(b);}else node.append(document.createTextNode(piece));}}
}
function emotePicker56(form,input,footer){const trigger=element('button','','emote-trigger56');trigger.type='button';trigger.append(icon('smile56'));trigger.title='7TV · bratishkinOFF';trigger.setAttribute('aria-label',trigger.title);trigger.setAttribute('aria-expanded','false');
 const panel=element('div','','emote-picker56');panel.hidden=true;const head=element('div','','emote-head56'),name=element('strong','7TV · bratishkinOFF'),searchBox=element('input');searchBox.placeholder='Найти смайлик';searchBox.type='search';searchBox.setAttribute('aria-label','Найти смайлик');head.append(name,searchBox);const list=element('div','','emote-grid56');panel.append(head,list);footer.prepend(trigger);form.append(panel);
 function close(){panel.hidden=true;trigger.setAttribute('aria-expanded','false');}function draw(){list.replaceChildren();const term=searchBox.value.trim().toLowerCase();const found=[...emotes56].filter(([name])=>name.toLowerCase().includes(term)).slice(0,400);if(!found.length){list.append(element('p',emotes56.size?'Ничего не найдено':'Набор 7TV недоступен. Попробуй ещё раз.','muted'));return;}for(const [name,url] of found){const b=element('button','','emote-option56');b.type='button';b.title=name;b.setAttribute('aria-label',name);const image=element('img');image.src=url;image.alt=name;image.loading='lazy';image.referrerPolicy='no-referrer';b.append(image);b.onclick=()=>{const start=input.selectionStart??input.value.length,end=input.selectionEnd??start;const insert=(start&&!/\s/.test(input.value[start-1])?' ':'')+name+' ';if(input.value.length-(end-start)+insert.length>1000)return;input.setRangeText(insert,start,end,'end');input.dispatchEvent(new Event('input',{bubbles:true}));close();input.focus();};list.append(b);}}
 trigger.onclick=async()=>{if(!panel.hidden){close();return;}panel.hidden=false;trigger.setAttribute('aria-expanded','true');list.replaceChildren(element('p','Загрузка 7TV…','muted'));await loadEmotes56();if(panel.isConnected&&!panel.hidden)draw();};searchBox.oninput=draw;panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close();trigger.focus();}});
}
function description56(value,cls){const host=element('div','','description-wrap56'),p=element('p',value,cls);host.append(p);if(value.length>160){p.classList.add('description-clamp56');const b=element('button','Развернуть','description-toggle56');b.type='button';b.setAttribute('aria-expanded','false');b.onclick=e=>{e.stopPropagation();const expanded=b.getAttribute('aria-expanded')==='true';b.setAttribute('aria-expanded',String(!expanded));p.classList.toggle('description-clamp56',expanded);b.textContent=expanded?'Развернуть':'Свернуть';motionEffect55(p,[{opacity:.55},{opacity:1}],220);};host.append(b);}return host;}
function highlight56(node,value){const s=String(value||''),q=search.trim().toLowerCase();if(!q){node.textContent=s;return;}const i=s.toLowerCase().indexOf(q);if(i<0){node.textContent=s;return;}node.replaceChildren(document.createTextNode(s.slice(0,i)),element('mark',s.slice(i,i+q.length),'search-match56'),document.createTextNode(s.slice(i+q.length)));}
async function animateRemove56(node){if(!node?.isConnected||!motion55())return;try{await node.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-5px) scale(.98)'}],{duration:180,fill:'forwards'}).finished;}catch{}}
function bindAuthorPreview56(target,post){if(!post.author_id||!target)return;let timer=0,token=0;target.addEventListener('pointerenter',e=>{if(e.pointerType==='touch'||!matchMedia('(hover:hover)').matches)return;const n=++token;timer=setTimeout(async()=>{let p=profileCache56.get(post.author_id);if(!p){const r=await db.from('profiles').select(profileFields).eq('user_id',post.author_id).limit(1);p=r.data?.[0];if(p){if(profileCache56.size>=100)profileCache56.delete(profileCache56.keys().next().value);profileCache56.set(post.author_id,p);}}if(n!==token||!target.isConnected||!target.matches(':hover'))return;showHoverProfile56(target,p||{display_name:post.author_name},post.author_avatar);},550);});target.addEventListener('pointerleave',()=>{++token;clearTimeout(timer);hideHoverProfile56();});}
const hoverProfile56=element('div','','profile-hover56');hoverProfile56.hidden=true;document.body.append(hoverProfile56);
function hideHoverProfile56(){if(hoverProfile56.hidden)return;hoverProfile56.hidden=true;hoverProfile56.replaceChildren();}
function showHoverProfile56(target,p,fallback){hideTip55(true);const avatar=element('span',Array.from(p.display_name||'З')[0],'hover-avatar56');const src=profileImage(p.avatar_path)||httpUrl(fallback);if(src)avatar.append(coverImage(src));const text=element('div');text.append(element('strong',p.display_name||'Зритель'));if(p.username)text.append(element('small','@'+p.username));hoverProfile56.replaceChildren(avatar,text);if(p.bio)hoverProfile56.append(element('p',p.bio.slice(0,120)));hoverProfile56.hidden=false;const r=target.getBoundingClientRect();hoverProfile56.style.left=Math.max(8,Math.min(innerWidth-hoverProfile56.offsetWidth-8,r.left))+'px';hoverProfile56.style.top=Math.max(8,Math.min(innerHeight-hoverProfile56.offsetHeight-8,r.bottom+8))+'px';motionEffect55(hoverProfile56,[{opacity:0,translate:'0 -4px'},{opacity:1,translate:'0 0'}],200);}
const context56=element('div','','post-context56');context56.hidden=true;context56.setAttribute('role','menu');document.body.append(context56);
function hideContext56(){if(context56.hidden)return;context56.hidden=true;context56.replaceChildren();}
function openContext56(e,post,card){if(e.shiftKey)return;e.preventDefault();hideTip55(true);hideContext56();const action=(symbol,label,fn)=>{const b=actionLabel56(element('button'),symbol,label);b.type='button';b.setAttribute('role','menuitem');b.onclick=()=>{hideContext56();fn();};context56.append(b);};action('posts','Открыть публикацию',()=>showPost(post));if(httpUrl(post.url))action('external','Открыть источник',()=>window.open(httpUrl(post.url),'_blank','noopener,noreferrer'));if(post.status==='published'){action('link','Скопировать ссылку',()=>card.querySelector('.share-post53')?.click());action('pin',personalPins.has(post.id)?'Открепить':'Закрепить',()=>card.querySelector('.card-pin')?.click());}context56.hidden=false;context56.style.left=Math.max(8,Math.min(innerWidth-context56.offsetWidth-8,e.clientX))+'px';context56.style.top=Math.max(8,Math.min(innerHeight-context56.offsetHeight-8,e.clientY))+'px';motionEffect55(context56,[{opacity:0,scale:.97},{opacity:1,scale:1}],180);context56.querySelector('button')?.focus({preventScroll:true});}
document.addEventListener('pointerdown',e=>{if(!context56.contains(e.target))hideContext56();hideHoverProfile56();});document.addEventListener('keydown',e=>{if(e.key==='Escape'){hideContext56();hideHoverProfile56();}});window.addEventListener('scroll',()=>{hideContext56();hideHoverProfile56();},{capture:true,passive:true});

async function start() {
  status('Подключаю предложку…');
  try {
    const {createClient} = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.3/+esm');
    const nativeFetch=globalThis.fetch.bind(globalThis);
    db = createClient(supabaseUrl,supabasePublishableKey,{auth:{storageKey:'sb-bsqumwtgthewztvavngn-auth-token'},global:{fetch:(input,init={})=>{
      const timeout=AbortSignal.timeout(12000);
      return nativeFetch(input,{...init,signal:init.signal?AbortSignal.any([init.signal,timeout]):timeout});
    }}});
    const startupError=()=>{
      get('feed').removeAttribute('aria-busy');
      status('Не удалось подключиться к предложке.');
      const retry=element('button','Повторить');
      retry.type='button';retry.onclick=()=>location.reload();get('status').append(document.createTextNode(' '),retry);
    };
    let authVersion = 0;
    db.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED' || (event === 'SIGNED_IN' && session?.user?.id === user?.id)) return;
      cancelUsername81();closeMaterial(false,true);stopLive53();
      user = session?.user;relations60.clear();
      ownProfile=null;profileReady=false;personalPins.clear();artFeedback.clear();voteBusy.clear();
      ++boardRequest;
      ++request;
      role = undefined;
      if (['admin','queue'].includes(view)) {get('feed').replaceChildren();}
      ++noticeVersion;get('notice-count').hidden=true;delete get('notice-count').dataset.count55;if(dialog.open)dialog.close();
      if (!user && !publicSections[view]) { view = 'feed'; filter = 'all'; renderFilters(); renderSectionHeading(); }
      updateProfile();
      updateNavigation();
      const version = ++authVersion;
      setTimeout(async () => {
        try{
        let resume;
        if (user) {
          const uid=user.id;
          const [roleResult,profileResult,relationsResult]=await Promise.allSettled([db.rpc('my_board_role'),loadOwnProfile(uid),loadRelations60()]);
          if (version !== authVersion) return;
          role=roleResult.status==='fulfilled'&&!roleResult.value.error?roleResult.value.data:undefined;
          if(profileResult.status==='rejected')console.warn('Profile initialization:',profileResult.reason?.message);
          if(relationsResult.status==='rejected')console.warn('Relations initialization:',relationsResult.reason?.message);
          if(roleResult.status==='rejected'||roleResult.value?.error)console.warn('Role initialization unavailable');
          if(version!==authVersion)return;
          try { resume = JSON.parse(sessionStorage.getItem('yuuka-return')); } catch {}
          sessionStorage.removeItem('yuuka-return');
        }
        if (!role && ['queue','admin'].includes(view)) { view = 'feed'; filter = 'all'; renderFilters(); }
        refreshNotices();
        await loadBoards(resume?.board);
        if (version !== authVersion) return;
        if(!selected){startupError();return;}
        startLive53();
        if(user&&!ownProfile?.username){
                                                                                      
          if(dialog.open&&modalBody.querySelector('h2')?.textContent==='Новый пароль'){
            await new Promise(resolve=>dialog.addEventListener('close',resolve,{once:true}));
          }
          if(version!==authVersion)return;
          if(!await requireUsername81(user?.id)||version!==authVersion)return;
        }
        const nick=routeProfile59();if(nick&&!resume?.intent){await loadPosts();if(version===authVersion&&routeProfile59()===nick)await openProfileNick59(nick);return;}
        const linked=routePost53();if(linked&&!resume?.intent){await loadPosts();if(version===authVersion&&routePost53()===linked)await openLinkedPost53(linked);return;}
        if (['mine','saved'].includes(resume?.intent)) selectView(resume.intent,'replace');
        else if(!resume?.intent&&!publicRoute(routeSection())){const next=routeSection();if((['mine','saved'].includes(next)&&user)||(['admin','queue'].includes(next)&&role))selectView(next,'none');else selectView('feed','replace');}
        else {
          await loadPosts();
          if (version !== authVersion) return;
          if (resume?.intent === 'compose' || resume?.intent?.startsWith('compose:')) compose(resume.intent.split(':')[1]);
          else if (oauthError) toast('Не удалось завершить вход. Попробуй ещё раз.');
        }
        }catch(error){if(version===authVersion){console.error('Yuuka startup:',error);startupError();}}
      },0);
    });
  } catch(error) { console.error('Yuuka initialization:',error);status('Не удалось подключить предложку. Обнови страницу.'); }
}
start();

const moderationEmote51=document.querySelector('.moderation-emote');if(moderationEmote51){const hide=()=>{moderationEmote51.hidden=true;};moderationEmote51.addEventListener('error',hide,{once:true});if(moderationEmote51.complete&&!moderationEmote51.naturalWidth)hide();}
