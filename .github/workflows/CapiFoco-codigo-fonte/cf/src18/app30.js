/* =====================================================================
   v30 · visual novo do CapiFoco, igual no iPad, no Android, no Windows e na web.
   Fica por cima do núcleo: usa as mesmas tarefas, timer, Flow, sessões, respirações
   e sincronização. Desligar (para testes): ?a30=0
   ===================================================================== */
const A30={on:true};
try{const q=new URLSearchParams(location.search).get('a30');if(q==='0')lsSet('a30off',true);if(q==='1')lsSet('a30off',false);A30.on=!lsGet('a30off',false)}catch(e){}
if(A30.on)(function(){
const D=document,HTML=D.documentElement;
const RM=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const P2=n=>String(n).padStart(2,'0');
const mmss=t=>{t=Math.max(0,Math.round(t));const h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;return h?h+':'+P2(m)+':'+P2(s):P2(m)+':'+P2(s)};
const msh=t=>Math.floor(t/60)+':'+P2(t%60);
const hm=min=>{min=Math.round(min);return Math.floor(min/60)+'h '+P2(min%60)+'m'};
const hmShort=min=>{min=Math.round(min);if(min<60)return min+' min';const h=Math.floor(min/60),m=min%60;return h+'h'+(m?P2(m):'')};
const durTxt=min=>min>=60?(min%60?Math.floor(min/60)+'h'+P2(min%60):(min/60)+' h'):min+' min';
const WD=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'],WS=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
const ML=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'],MS=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const I={
 timer:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/>',
 tasks:'<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
 chart:'<path d="M4 20h16"/><rect x="5.5" y="11" width="3" height="6.5" rx="1.2"/><rect x="10.5" y="6" width="3" height="11.5" rx="1.2"/><rect x="15.5" y="9" width="3" height="8.5" rx="1.2"/>',
 wind:'<path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
 moon:'<path d="M20.5 13.5A8.5 8.5 0 1 1 10.5 3.5a6.6 6.6 0 0 0 10 10z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
 spk:'<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',spk0:'<path d="M5 9.5h3.5L13 5.5v13l-4.5-4H5z"/>',
 grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>',
 reset:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>',skip:'<path d="M6 5l10 7-10 7zM18 5v14"/>',stop:'<rect x="6" y="6" width="12" height="12" rx="2.5"/>',
 check:'<path d="m5 12 5 5 9-10"/>',cup:'<path d="M4 8h13v5a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6zM17 10h2a2 2 0 0 1 0 4h-2M8 2.5v2M12 2.5v2"/>',
 fire:'<path d="M12 3s5 4.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 1.5-4s.5 2 2 2c0-4 1.5-8 1.5-8z"/>',heart:'<path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z"/>',
 watch:'<circle cx="12" cy="12" r="6"/><path d="M9 6l1-3.5h4L15 6M9 18l1 3.5h4l1-3.5M12 9.5V12l1.5 1.5"/>',arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
 dots:'<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>',back:'<path d="M15 5l-7 7 7 7"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
 pip:'<rect x="3" y="5" width="18" height="14" rx="3"/><rect x="12" y="11" width="7" height="6" rx="1.5"/>',widget:'<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/>',
 leaf:'<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14zM5 19l7-7"/>',note:'<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5"/>',run:'<circle cx="14" cy="4.5" r="1.8"/><path d="M6 20l3.5-5 3 2.5L14 13l3 3h3M9 11l3-3 3 1 1 3"/>',
 dumb:'<path d="M3 10v4M6 8v8M18 8v8M21 10v4M6 12h12"/>',sprout:'<path d="M12 20v-8M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14c0-3 2.5-5 6-5 0 3-2.5 5-6 5z"/>',coin:'<circle cx="12" cy="12" r="8"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.6 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1 0-2-.5-2.5-1.5M12 6.5v11"/>',
 pen:'<path d="m14 5 5 5M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10z"/>',slide:'<path d="M5 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM12 16v4M8 20h8"/>',
 video:'<path d="M6 6h7a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3zm10 4 5-3v10l-5-3"/>',book:'<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19"/>',
 msg:'<path d="M4 5h16v11H8l-4 4z"/>',star:'<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z"/>',
 play:'<path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.7l-10-6.5A1 1 0 0 0 8 5.5z"/>',pause:'<rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/>'};
const sv=(k,c)=>'<svg viewBox="0 0 24 24" aria-hidden="true"'+(c?' class="'+c+'"':'')+'>'+I[k]+'</svg>';
const DIG='<span>0</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span><span>8</span><span>9</span>';
function odo(box,str){if(!box)return;str=String(str);if(box.dataset.v===str)return;box.dataset.v=str;const sig=str.replace(/\d/g,'d');
  if(box.dataset.sig!==sig){box.dataset.sig=sig;box.innerHTML=[...str].map(ch=>/\d/.test(ch)?'<span class="od"><span style="transform:translateY(-'+(+ch*10)+'%)">'+DIG+'</span></span>':'<span class="co">'+esc(ch)+'</span>').join('');return}
  const ods=box.querySelectorAll('.od>span');let k=0;for(const ch of str){if(/\d/.test(ch)){if(ods[k])ods[k].style.transform='translateY(-'+(+ch*10)+'%)';k++}}}
function swapText(node,txt){if(!node)return;txt=String(txt);if(node.dataset.v===txt)return;const first=node.dataset.v==null;node.dataset.v=txt;node.textContent=txt;
  if(!first&&!RM()){const n=+(node.dataset.n||0)+1;node.dataset.n=n;node.classList.remove('swA','swB');void node.offsetWidth;node.classList.add(n%2?'swA':'swB')}}
const alt=(n,a,b)=>n?(n%2?a:b):'';

/* ---------- estado da tela nova ---------- */
const A={tab:lsGet('a30tab','timer'),dir:1,lastFull:null,sweepUntil:0,lastFrac:null,freezeUntil:0,lastIds:{},filter:'hoje',q:'',fresh:null,
  pressN:0,resetN:0,capyN:0,sheet:null,pop:null,cls:'',srOpen:false,barSel:6,all:null,allAt:0};
if(!['timer','tasks','report','breath','fase'].includes(A.tab))A.tab='timer';
const LEG={timer:'foco',tasks:'tarefas',report:'relatorio',breath:'respirar',fase:'foco'};
const host=D.createElement('div');host.id='a30host';const SR=host.attachShadow?host.attachShadow({mode:'open'}):host;
const root=D.createElement('div');root.id='a30';root.setAttribute('role','application');root.setAttribute('aria-label','CapiFoco');
root.innerHTML='<header class="hd"><div class="brand"><img src="icon.svg" alt="CapiFoco" width="40" height="40"><div class="tt"><span data-t>Timer</span><small data-s></small></div></div>'+
 '<button class="isl" data-a="isl" hidden aria-label="Voltar ao timer"><span class="ldot"></span><span class="num" data-isl></span><small data-islm></small></button>'+
 '<div class="tr"><button class="ib" data-a="snd" aria-label="Som de fundo">'+sv('spk')+'</button>'+
 '<div class="srch"><button class="ib" data-a="search" aria-label="Buscar tarefas">'+sv('search')+'</button><input data-q placeholder="Buscar tarefas" aria-label="Buscar tarefas" enterkeyhint="search"></div>'+
 '<button class="ib" data-a="theme" aria-label="Alternar tema claro e escuro"></button><button class="ib" data-a="more" aria-label="Mais opções">'+sv('grid')+'</button></div></header>'+
 '<main class="body" data-body></main>'+
 '<nav class="nav" aria-label="Seções"><span class="lens"></span>'+
 '<button class="ni" data-tab="timer">'+sv('timer')+'<span>Timer</span></button><button class="ni" data-tab="tasks">'+sv('tasks')+'<span>Tarefas</span></button>'+
 '<button class="fab" data-a="add" aria-label="Nova tarefa">'+sv('plus')+'</button>'+
 '<button class="ni" data-tab="report">'+sv('chart')+'<span>Relatório</span></button><button class="ni" data-tab="breath">'+sv('wind')+'<span>Respirar</span></button></nav>'+
 '<div data-layer></div>';
SR.innerHTML='<style>'+(typeof A30CSS==='string'?A30CSS:'')+'</style>';SR.appendChild(root);
const $a=s=>root.querySelector(s);
const body=$a('[data-body]'),layer=$a('[data-layer]'),nav=$a('.nav'),lens=$a('.lens');
let R={};   // referências da tela atual

/* ---------- dados do núcleo ---------- */
function ok(){return typeof T!=='undefined'&&T}
function isDark(){const a=HTML.getAttribute('data-theme');if(a==='dark')return true;if(a&&a!=='auto')return false;try{return matchMedia('(prefers-color-scheme: dark)').matches}catch(e){return false}}
function tst(){
  if(typeof FL!=='undefined'&&FL.on){const live=FL.running?Math.min(5*60000,now()-(FL.last||now())):0,act=FL.act+live,blk=FL.blk+live;
    return {flow:true,running:!!FL.running,mode:'focus',secs:Math.floor(act/1000),frac:Math.max(0,Math.min(1,blk/FLB)),dur:FLB,label:'Flow',
      sub:act<1000&&!FL.running?'Dê play e pare quando quiser':'próximo foco em '+Math.max(1,Math.ceil((FLB-blk)/60000))+' min',started:act>=1000}}
  if(!ok())return {flow:false,running:false,mode:'focus',secs:0,frac:1,dur:1,label:'Foco',sub:'',started:false};
  const r=Math.max(0,remaining()),d=T.duration||1;
  return {flow:false,running:!!T.running,mode:T.mode,secs:Math.ceil(r/1000),frac:Math.max(0,Math.min(1,r/d)),dur:d,label:MODES[T.mode]||'Foco',sub:'de '+mmss(d/1000),started:r<d-1500}}
function curId(){try{if(typeof FL!=='undefined'&&FL.on)return flCur();return ok()&&T.taskId&&tasks[T.taskId]&&!doneNow(tasks[T.taskId])?T.taskId:null}catch(e){return null}}
const catName=c=>c?(c.name||c.n||''):'';   // as categorias do app guardam o nome em "name"
function catOf(t){const c=t&&t.cat?cats().find(x=>x.id===t.cat):null;return catName(c)}
function iconOf(t){const s=((catOf(t)||'')+' '+(t.title||'')).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if(/apresent|slide|deck|pitch/.test(s))return 'slide';if(/you ?tube|video|canal|thumb|roteiro|edic/.test(s))return 'video';
  if(/estud|leitur|livro|curso|aula|ler /.test(s))return 'book';if(/atend|client|mensag|e-?mail|whats|workana|fiverr|upwork|responder/.test(s))return 'msg';
  if(/design|logo|marca|identidade|manual|layout|arte|simbolo|mockup/.test(s))return 'pen';return 'star'}
function doneToday(t){if(!doneNow(t))return false;if(isRep(t))return true;return !!t.doneAt&&dayKey(t.doneAt)===dayKey(now())}
function todayLists(){const open=sortedOpen();const done=Object.keys(tasks).filter(i=>doneToday(tasks[i])&&repDue(tasks[i])).sort((a,b)=>(tasks[b].doneAt||0)-(tasks[a].doneAt||0));return {open,done}}
function filtered(){const t=tasks,ids=Object.keys(t);const q=A.q.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if(q)return ids.filter(i=>(t[i].title||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(q)).sort((a,b)=>(+doneNow(t[a]))-(+doneNow(t[b]))||ord(t[a])-ord(t[b]));
  if(A.filter==='hoje'){const L=todayLists();return L.open.concat(L.done)}
  if(A.filter==='amanha'){const k=plusDays(1);return ids.filter(i=>!doneNow(t[i])&&dueOf(t[i])===k).sort((a,b)=>ord(t[a])-ord(t[b]))}
  if(A.filter==='semana'){const a=plusDays(2),b=plusDays(7);return ids.filter(i=>{const d=dueOf(t[i]);return !doneNow(t[i])&&d&&d>=a&&d<=b}).sort((x,y)=>(dueOf(t[x])||'').localeCompare(dueOf(t[y])||'')||ord(t[x])-ord(t[y]))}
  return ids.filter(i=>t[i].done||(isRep(t[i])&&doneNow(t[i]))).sort((a,b)=>(t[b].doneAt||0)-(t[a].doneAt||0)).slice(0,60)}
function frozen(key,ids){if(Date.now()<A.freezeUntil&&A.lastIds[key]){const keep=A.lastIds[key].filter(i=>tasks[i]);const extra=ids.filter(i=>!keep.includes(i));return keep.concat(extra)}A.lastIds[key]=ids.slice();return ids}
function dayMin(k,src){const d=(src||days)[k];return d?Object.values(d.sessions||{}).reduce((a,s)=>a+(s.min||0),0):0}
function srcDays(){if(A.all){const m={...A.all};Object.keys(days).forEach(k=>{m[k]=days[k]});return m}return days}
function loadAll(){if(A.allBusy||Date.now()-A.allAt<120000)return;A.allBusy=true;
  Promise.resolve().then(()=>allDays()).then(d=>{A.all=d||{};A.allAt=Date.now();A.allBusy=false;if(A.tab==='report')build(true);else if(A.tab==='tasks')updTasks()}).catch(()=>{A.allBusy=false})}

/* ---------- avisos ---------- */
let toastN=0,toastT=null;
function toast30(msg){const old=layer.querySelector('.toast30');if(old)old.remove();toastN++;const t=D.createElement('div');t.className='toast30 '+(toastN%2?'tA':'tB');t.setAttribute('role','status');
  t.innerHTML='<span class="tdot"></span><span></span>';t.lastChild.textContent=msg;layer.appendChild(t);clearTimeout(toastT);toastT=setTimeout(()=>t.remove(),2900)}
function haptic(k){try{window.CapiAndroid&&window.CapiAndroid.haptic(k||'tick')}catch(e){}try{window.CapiIOS&&window.CapiIOS.haptic&&window.CapiIOS.haptic(k||'light')}catch(e){}}

/* ---------- linhas de tarefa (com chave por id: as animações continuam) ---------- */
function mkRow(id,opt){const r=D.createElement('div');r.className='row';r.dataset.id=id;
  r.innerHTML='<span class="chip"><svg viewBox="0 0 24 24" aria-hidden="true"></svg></span><button class="rt" data-a="pick"><span class="nm"></span><small></small></button>'+
    (opt&&opt.more?'<button class="mo" data-a="edit" aria-label="Editar tarefa">'+sv('dots')+'</button>':'')+
    '<button class="ck" data-a="ck"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9"/></svg></button>';return r}
function updRow(r,id){const t=tasks[id];if(!t)return;const done=doneNow(t),cur=!done&&curId()===id,st=tst();
  const ic=iconOf(t);if(r.dataset.ic!==ic){r.dataset.ic=ic;r.querySelector('.chip svg').innerHTML=I[ic]}
  const nm=r.querySelector('.nm');if(nm.textContent!==t.title)nm.textContent=t.title;
  const s=taskStats(t,id),est=t.est||1,cn=catOf(t);let sub=(s.count?s.count+' de '+est:est)+' pomodoro'+(est>1?'s':'')+(cn?' · '+cn:'')+(isRep(t)?' · '+(REPS[t.repeat]||'repete').toLowerCase():'');
  if(A.tab==='tasks'&&!done){const d=dueOf(t);if(d&&d!==todayK())sub+=' · '+dueLabel(t).txt}
  const sm=r.querySelector('.rt small');if(sm.textContent!==sub)sm.textContent=sub;
  r.classList.toggle('done',done);r.classList.toggle('cur',cur);r.querySelector('.ck').setAttribute('aria-label',done?'Desmarcar tarefa':'Concluir tarefa');
  let pl=r.querySelector('.pl');if(cur&&!pl){pl=D.createElement('button');pl.className='pl';pl.dataset.a='toggle';r.insertBefore(pl,r.querySelector('.mo')||r.querySelector('.ck'))}
  if(!cur&&pl)pl.remove();
  if(cur){const eq=st.running&&st.mode==='focus',k=eq?'eq':'play';if(pl.dataset.k!==k){pl.dataset.k=k;pl.innerHTML=eq?'<span class="eq"><i></i><i></i><i></i></span>':sv('play')}pl.setAttribute('aria-label',st.running?'Pausar':'Iniciar')}}
function syncList(box,ids,opt){if(!box)return;const old=new Map();[...box.children].forEach(e=>{if(e.dataset.id)old.set(e.dataset.id,e);else e.remove()});
  const first=new Map();if(!RM())old.forEach((e,id)=>first.set(id,e.getBoundingClientRect().top));
  const rows=ids.map((id,i)=>{let e=old.get(id);if(e)old.delete(id);else{e=mkRow(id,opt);if(opt&&opt.anim!==false){e.classList.add('rin');e.style.animationDelay=Math.min(i,8)*45+'ms'}if(A.fresh===id){e.classList.add('fresh');e.classList.remove('rin')}}updRow(e,id);return e});
  old.forEach(e=>e.remove());rows.forEach((e,i)=>{if(box.children[i]!==e)box.insertBefore(e,box.children[i]||null)});
  if(!RM())rows.forEach(e=>{const y=first.get(e.dataset.id);if(y==null||!e.animate)return;const dy=y-e.getBoundingClientRect().top;if(Math.abs(dy)>1)e.animate([{transform:'translateY('+dy+'px)'},{transform:'none'}],{duration:540,easing:'cubic-bezier(.2,.8,.2,1)'})});
  if(opt&&opt.empty!=null){let em=box.parentNode.querySelector(':scope > .empty');if(!ids.length){if(!em){em=D.createElement('div');em.className='empty';box.parentNode.insertBefore(em,box.nextSibling)}em.textContent=opt.empty}else if(em)em.remove()}}
function spark(row){if(RM())return;const s=D.createElement('span');s.className='spk';s.innerHTML=[[0,-26],[22,-13],[22,13],[0,26],[-22,13],[-22,-13]].map(p=>'<i style="transform:translate('+p[0]+'px,'+p[1]+'px) scale(.3)"></i>').join('');row.appendChild(s);setTimeout(()=>s.remove(),800)}
function toggleTask(id,row){const t=tasks[id];if(!t)return;const was=doneNow(t);A.freezeUntil=Date.now()+700;if(row){row.classList.toggle('done',!was);if(!was)spark(row)}
  haptic(was?'tick':'success');toggleDone(id);setTimeout(upd,720)}
function pickTask(id){const t=tasks[id];if(!t||doneNow(t))return;if(curId()===id){g22Cmd('toggle');return}
  putTimer({...T,taskId:id});toast30('Agora: '+t.title);haptic('tick')}

/* ---------- telas ---------- */
const hexD=(()=>{const hp=[0,1,2,3,4,5].map(i=>{const a=i*60*Math.PI/180;return [100+94*Math.cos(a),100+94*Math.sin(a)]});
  return hp.map((V,i)=>{const P=hp[(i+5)%6],N=hp[(i+1)%6],f=n=>n.toFixed(1);return (i?'L':'M')+f(V[0]+(P[0]-V[0])*.22)+','+f(V[1]+(P[1]-V[1])*.22)+'Q'+f(V[0])+','+f(V[1])+' '+f(V[0]+(N[0]-V[0])*.22)+','+f(V[1]+(N[1]-V[1])*.22)}).join('')+'Z'})();
function htmlTimer(){return '<div class="grid scr '+(A.dir>0?'inR':'inL')+'">'+
 '<section class="cd tcard stg vt-a" data-card><div class="trow"><div class="seg"><span class="thumb"></span><button data-a="pomo">Pomodoro</button><button data-a="flow">Flow</button></div>'+
 '<button class="curc" data-a="gotasks"><span class="cdot"></span><span data-cur></span></button></div>'+
 '<div class="dialw"><div class="dial" data-dial><span class="aura"></span><svg class="ring" viewBox="0 0 300 300" aria-hidden="true"><defs>'+
 '<linearGradient id="a30F" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3ED598"/><stop offset="1" stop-color="#0B8457"/></linearGradient>'+
 '<linearGradient id="a30B" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9DBBFF"/><stop offset="1" stop-color="#2F5FD0"/></linearGradient></defs>'+
 '<circle class="trk" cx="150" cy="150" r="134"/><circle class="arc" data-arcf cx="150" cy="150" r="134" stroke="url(#a30F)"/><circle class="arc" data-arcb cx="150" cy="150" r="134" stroke="url(#a30B)" style="opacity:0"/></svg>'+
 '<span class="comet"></span><div class="knr" data-knob><span class="knob"></span></div>'+
 '<div class="dc"><small data-lbl></small><div class="time num" role="timer" data-time></div><small data-sub></small></div></div></div>'+
 '<div class="ctrls"><button class="rb" data-a="left"></button><button class="cta" data-a="toggle"><span class="wave"></span><span class="lay"><span class="l1">'+sv('pause')+'Pausar</span><span class="l2">'+sv('play')+'<span data-play>Iniciar</span></span></span></button><button class="rb" data-a="right"></button></div>'+
 '<div data-tiles></div></section>'+
 '<div class="col"><section class="today stg vt-b" style="animation-delay:90ms"><span class="capw"><img src="icon-branco.svg" alt="" width="64" height="64"></span><h3>Hoje</h3>'+
 '<div class="big"><span class="n num" data-poms></span><small data-goal></small></div><div class="segs" data-segs></div>'+
 '<div class="tags"><span>'+sv('timer')+'<span data-ftxt></span></span><span>'+sv('arrow')+'<span data-ntxt></span></span></div></section>'+
 '<button class="phs cd stg" data-a="gofase" hidden style="animation-delay:140ms"><span class="chip">'+sv('sprout')+'</span><span class="pt"><b data-phn></b><small data-phs></small></span><span class="pd"><small data-phl></small><b class="num" data-phd></b></span></button>'+
 '<section class="tblock stg vt-c" style="animation-delay:180ms"><div class="sec"><h2>Tarefas de hoje<span class="cnt" data-cnt></span></h2><button class="lnk" data-a="gotasks">Ver todas</button></div><div class="list" data-list></div></section></div></div>'}
function htmlTasks(){return '<div class="grid scr '+(A.dir>0?'inR':'inL')+'"><section class="tl stg vt-a">'+
 '<div class="addbar cd" data-addbar>'+sv('plus')+'<input data-quick placeholder="Nova tarefa… (ex.: 06- manual amanhã 2p)" aria-label="Nova tarefa" enterkeyhint="done"><button class="go" data-a="quick" aria-label="Adicionar tarefa">'+sv('plus')+'</button></div>'+
 '<div class="flt" data-flt><span class="fpill"></span><button data-f="hoje">Hoje</button><button data-f="amanha">Amanhã</button><button data-f="semana">'+(root.classList.contains('S')?'7 dias':'Próximos 7 dias')+'</button><button data-f="feitas">Concluídas</button></div>'+
 '<p class="res" data-res hidden></p><div class="list" data-list></div></section>'+
 '<div class="col"><section class="cd stat stg vt-b" style="animation-delay:90ms"><small>Últimos 7 dias</small><b class="num" data-week></b><div class="bars" data-bars></div></section>'+
 '<div class="duo vt-c"><section class="cd stat stg" style="animation-delay:180ms"><span class="chip">'+sv('fire')+'</span><small>Sequência</small><b class="num" data-streak></b></section>'+
 '<section class="cd stat stg" style="animation-delay:240ms"><span class="chip">'+sv('check')+'</span><small>Concluídas</small><b class="num" data-donea></b></section></div></div></div>'}
function htmlBreath(){return '<div class="grid scr '+(A.dir>0?'inR':'inL')+'"><section class="cd bcard stg vt-a">'+
 '<button class="orbw idle" data-a="orb" aria-label="Começar respiração"><span class="hxw">'+
 '<svg class="hx r1" viewBox="0 0 200 200" aria-hidden="true" style="inset:0%;transition-delay:140ms"><path d="'+hexD+'" fill="#DDF3E8" stroke="none"/></svg>'+
 '<svg class="hx r2" viewBox="0 0 200 200" aria-hidden="true" style="inset:7%;transition-delay:70ms"><path d="'+hexD+'" fill="#9EDBBE" stroke="none"/></svg>'+
 '<svg class="hx r3" viewBox="0 0 200 200" aria-hidden="true" style="inset:14%"><path d="'+hexD+'" fill="#34B47C" stroke="none"/></svg>'+
 '<svg class="hx" viewBox="0 0 200 200" aria-hidden="true" style="inset:21%"><path d="'+hexD+'" fill="#F5FCF8" stroke="none"/></svg></span>'+
 '<span class="oc"><b class="num" data-bn></b><small data-bl></small></span></button>'+
 '<div class="rounds" data-rounds></div><p class="bst" data-bs></p><div class="ctrls bctl"><button class="rb off" data-a="brstop" aria-label="Encerrar sessão">'+sv('stop')+'</button><button class="cta sm" data-a="brbtn"><span data-bb></span></button><button class="rb off" data-a="brpause" aria-label="Pausar">'+sv('pause')+'</button></div></section>'+
 '<div class="col"><section class="stg vt-b" style="animation-delay:90ms"><div class="sec"><h2>Retenções de hoje</h2></div><div data-rets></div></section>'+
 '<section class="cd stat stg vt-c" style="animation-delay:180ms"><span class="chip">'+sv('heart')+'</span><small>Melhor retenção da semana</small><b class="num" data-best></b></section>'+
 '<section class="garmin stg" style="animation-delay:260ms"><span class="chip">'+sv('watch')+'</span><p class="rt">Ao vivo do Garmin<small>Comece no relógio e acompanhe aqui</small></p><span class="live"><span class="ldot"></span>ao vivo</span></section></div></div>'}

/* ---------- nova fase: contador de dias (o mesmo registro do núcleo: sincroniza e aparece no relógio) ---------- */
const MLAB=n=>{const yr={365:1,730:2,1095:3,1825:5}[n];return yr?[yr,yr===1?'ano':'anos']:[n,n===1?'dia':'dias']};
const mlTxt=n=>{const [a,u]=MLAB(n);return u.startsWith('ano')?a+' '+u:'dia '+a};
function phOn(){try{return !!(PH&&PH.start)}catch(e){return false}}
function phInfo(){if(!phOn())return {st:'off'};const n=now(),s=PH.start;
  if(s>n)return {st:'pend',left:s-n,p:phParts(s-n+999)};
  const day=phDay(s),m0=new Date(s);m0.setHours(0,0,0,0);const dayF=(n-m0)/864e5+1;
  const nx=PH_MILES.find(x=>x>day),pv=[...PH_MILES].reverse().find(x=>x<=day)||1;
  return {st:'on',day,nx,pv,frac:nx?Math.max(0,Math.min(1,(dayF-pv)/(nx-pv))):1,el:n-s,wk:Math.ceil(day/7)}}
const longDate=ms=>{const d=new Date(ms);return d.getDate()+' de '+ML[d.getMonth()]+' de '+d.getFullYear()};
const FQ={q:'now',dt:'',del:0};
const PHQ='<button class="cat" data-phq="now">Agora</button><button class="cat" data-phq="today0">Hoje 00:00</button><button class="cat" data-phq="tom0">Amanhã 00:00</button><label class="cat" data-phq="data">Data <input type="datetime-local" data-phdt></label>';
const SUN='<svg viewBox="0 0 120 72"><defs><clipPath id="a30hz"><rect x="0" y="0" width="120" height="56"/></clipPath><linearGradient id="a30S" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3ED598"/><stop offset="1" stop-color="#0B8457"/></linearGradient></defs>'+
  '<g clip-path="url(#a30hz)"><g class="fsr">'+[0,1,2,3,4,5,6,7,8,9,10,11].map(i=>{const a=i*30*Math.PI/180;return '<path d="M'+(60+30*Math.cos(a)).toFixed(1)+','+(56+30*Math.sin(a)).toFixed(1)+'L'+(60+40*Math.cos(a)).toFixed(1)+','+(56+40*Math.sin(a)).toFixed(1)+'"/>'}).join('')+'</g>'+
  '<circle class="fss" cx="60" cy="56" r="21" fill="url(#a30S)"/></g><path class="fhz" d="M12 56h96M34 65h52"/></svg>';
function phHist(){const h=(phOn()&&PH.history)||[];if(!h.length)return '';const dm=ms=>{const d=new Date(ms);return P2(d.getDate())+'/'+P2(d.getMonth()+1)+'/'+String(d.getFullYear()).slice(2)};
  return '<section class="stg fhist" style="animation-delay:300ms"><div class="sec"><h2>Tentativas anteriores</h2></div>'+h.slice().reverse().slice(0,10).map(x=>'<div class="fh"><span>'+dm(x.start)+' → '+dm(x.end)+'</span><em>'+esc(phDur(x.end-x.start))+'</em></div>').join('')+'</section>'}
function htmlFase(){const f=phInfo(),g='<div class="grid scr '+(A.dir>0?'inR':'inL')+'">';
  const miles='<section class="cd stat fmiles stg vt-b" style="animation-delay:90ms"><div class="sec"><h2>Marcos</h2><small data-fbest></small></div><div class="mls">'+
    PH_MILES.map((n,i)=>{const [a,u]=MLAB(n);return '<div class="ml" data-ml="'+n+'" style="animation-delay:'+(140+i*26)+'ms"><b class="num">'+a+'</b><small>'+u+'</small></div>'}).join('')+'</div></section>';
  if(f.st==='off')return g+'<section class="cd fcard fnew stg vt-a"><div class="fsun" aria-hidden="true">'+SUN+'</div><h1>Comece a contar a sua nova fase</h1><p class="fdesc">Um contador de dias desde que você começou. Também aparece no relógio.</p>'+
    '<p class="lbl">Nome da fase</p><div class="inw" data-phw><input data-phname maxlength="40" placeholder="Ex.: Sem redes sociais, Foco total" aria-label="Nome da fase" enterkeyhint="done"></div>'+
    '<p class="lbl">Começa</p><div class="cats" data-phqs>'+PHQ+'</div><button class="cta sm" data-a="phstart">Começar a contar</button></section>'+
    '<div class="col">'+miles+phHist()+'</div></div>';
  return g+'<section class="cd tcard fcard stg vt-a"><div class="trow"><span class="fchip"><span class="cdot"></span><span data-fname></span></span><button class="fed" data-a="phedit" aria-label="Ajustar a fase">'+sv('pen')+'</button></div>'+
    '<div class="dialw"><div class="dial fdial" data-fdial><span class="aura"></span><svg class="ring" viewBox="0 0 300 300" aria-hidden="true"><defs><linearGradient id="a30P" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3ED598"/><stop offset="1" stop-color="#0B8457"/></linearGradient></defs>'+
    '<circle class="trk" cx="150" cy="150" r="134"/><circle class="arc" data-farc cx="150" cy="150" r="134" stroke="url(#a30P)" style="stroke-dashoffset:841.95"/></svg>'+
    '<span class="comet"></span><div class="knr" data-fknob style="opacity:0"><span class="knob"></span></div><div class="dc"><small data-flbl></small><div class="time num" data-fday></div><small data-fsub></small></div></div></div>'+
    '<div class="fnx" data-fnx><span data-fnt></span><em data-fnp></em></div></section>'+
    '<div class="col">'+miles+'<div class="duo vt-c"><section class="cd stat stg" style="animation-delay:180ms"><span class="chip">'+sv('timer')+'</span><small>Tempo na fase</small><b class="num fel" data-fel></b></section>'+
    '<section class="cd stat stg" style="animation-delay:240ms"><span class="chip">'+sv('star')+'</span><small data-f2l></small><b class="num fel" data-f2></b></section></div>'+phHist()+'</div></div>'}
function updPhs(){const b=R.phs;if(!b)return;const f=phInfo(),show=f.st!=='off';if(b.hidden===show)b.hidden=!show;if(!show)return;
  const nm=PH.name||'Nova fase';if(R.phn.textContent!==nm)R.phn.textContent=nm;let sub,l,d;
  if(f.st==='pend'){sub='Começa em '+phDur(f.left);l='faltam';d=f.p.d?f.p.d+'d':P2(f.p.h)+':'+P2(f.p.m)}
  else{const k=f.nx?f.nx-f.day:0;sub=f.nx?'Próximo marco: '+mlTxt(f.nx)+' · faltam '+k+(k===1?' dia':' dias'):'Todos os marcos alcançados';l='Dia';d=String(f.day)}
  if(R.phs2.textContent!==sub)R.phs2.textContent=sub;if(R.phl.textContent!==l)R.phl.textContent=l;odo(R.phd,d)}
function updFase(){if(A.tab!=='fase'||!R.fst)return;const f=phInfo();if(f.st!==R.fst){if(!(f.st==='off'&&R.fst!=='off'&&A.sheet))build();return}if(f.st==='off')return;
  const nm=PH.name||'Nova fase';if(R.fname.textContent!==nm)R.fname.textContent=nm;
  if(f.st==='pend'){swapText(R.flbl,'Começa em');const hms=P2(f.p.h)+':'+P2(f.p.m)+':'+P2(f.p.s),big=f.p.d?String(f.p.d):hms;odo(R.fday,big);R.fday.classList.toggle('long',big.length>4);
    const sub=f.p.d?(f.p.d===1?'dia e ':'dias e ')+hms:'para começar';if(R.fsub.textContent!==sub)R.fsub.textContent=sub;R.fdial.classList.add('flowrun');R.fknob.style.opacity='0';R.fnx.hidden=true;
    odo(R.fel,'—');swapText(R.f2l,'Agendada para');const d=new Date(PH.start),t2=d.getDate()+' '+MS[d.getMonth()]+', '+P2(d.getHours())+'h'+(d.getMinutes()?P2(d.getMinutes()):'');if(R.f2.textContent!==t2)R.f2.textContent=t2}
  else{R.fdial.classList.remove('flowrun');swapText(R.flbl,'Dia');const ds=String(f.day);odo(R.fday,ds);R.fday.classList.toggle('long',ds.length>3);const sub='Semana '+f.wk;if(R.fsub.textContent!==sub)R.fsub.textContent=sub;
    if(R.fready){R.farc.style.strokeDashoffset=(841.95*(1-f.frac)).toFixed(2);R.fknob.style.transform='rotate('+(f.frac*360).toFixed(2)+'deg)';R.fknob.style.opacity=f.frac>.004?'1':'0'}
    R.fnx.hidden=false;const k=f.nx?f.nx-f.day:0;swapText(R.fnt,f.nx?'Próximo marco: '+mlTxt(f.nx):'Todos os marcos alcançados');const np=f.nx?'faltam '+k+(k===1?' dia':' dias'):'';if(R.fnp.textContent!==np)R.fnp.textContent=np;
    const p=phParts(f.el);odo(R.fel,p.d+'d\u00a0'+P2(p.h)+'h\u00a0'+P2(p.m)+'m');
    const best=Math.max(PH.best||0,f.el);if(PH.best>0){swapText(R.f2l,'Recorde');const b=phDur(best);if(R.f2.textContent!==b)R.f2.textContent=b}
    else{swapText(R.f2l,'Marcos alcançados');const c=PH_MILES.filter(n=>f.day>=n).length+' de '+PH_MILES.length;if(R.f2.textContent!==c)R.f2.textContent=c}}
  const day=f.st==='on'?f.day:0;body.querySelectorAll('.ml').forEach(m=>{const n=+m.dataset.ml,okk=day>=n,nx=f.st==='on'&&n===f.nx;
    if(m.classList.contains('ok')!==okk){m.classList.toggle('ok',okk);if(okk&&R.fseen){m.classList.remove('pop');void m.offsetWidth;m.classList.add('pop')}}m.classList.toggle('nx',nx);if(nx)m.style.setProperty('--p',f.frac.toFixed(3))});R.fseen=true}
function phMile(){const f=phInfo();if(f.st!=='on'||f.day<3||!PH_MILES.includes(f.day))return;const k=PH.start+':'+f.day;if(lsGet('a30phm','')===k)return;lsSet('a30phm',k);
  setTimeout(()=>{toast30('Marco alcançado: '+mlTxt(f.day).replace('dia ','')+(f.day<365?' dias':'')+' de fase!');haptic('success')},900)}
function phAt(q,dt){const d=new Date(now());if(q==='today0'||q==='tom0'){d.setHours(0,0,0,0);if(q==='tom0')d.setDate(d.getDate()+1);return d.getTime()}if(q==='data')return dt?new Date(dt).getTime():NaN;if(q==='keep')return PH.start;return now()}
function updPhq(box){if(!box)return;box.querySelectorAll('[data-phq]').forEach(b=>b.classList.toggle('on',b.dataset.phq===FQ.q))}
function phStart(){const w=body.querySelector('[data-phw]'),inp=body.querySelector('[data-phname]');const at=phAt(FQ.q,FQ.dt);if(isNaN(at)){shake(body.querySelector('[data-phqs]'));return}
  const name=(inp&&inp.value.trim())||'Nova fase';putPhase({...(PH||{}),name,start:at,history:(PH&&PH.history)||[],best:(PH&&PH.best)||0});haptic('success');
  toast30(at>now()+60000?'Fase agendada':'Fase começou. Dia 1!');FQ.q='now';FQ.dt='';build()}
function openPhSheet(){if(!phOn())return;closePop();if(A.sheet)closeSheet(true);A.sheet='fase';FQ.q='keep';FQ.dt='';FQ.del=0;
  const sc=D.createElement('button');sc.className='scrim';sc.dataset.a='closesheet';sc.setAttribute('aria-label','Fechar');const s=D.createElement('div');s.className='sheet cd';s.setAttribute('role','dialog');s.setAttribute('aria-label','Ajustar fase');
  s.innerHTML='<h2>Ajustar fase</h2><div class="inw"><input data-phname2 maxlength="40" placeholder="Nome da fase" aria-label="Nome da fase" enterkeyhint="done"></div>'+
   '<p class="lbl">Início</p><div class="cats" data-phqs><button class="cat" data-phq="keep">Manter</button>'+PHQ+'</div>'+
   '<button class="delb fres" data-a="phreset">Recomeçar do zero</button>'+
   '<div class="sbtns"><button class="ghostb" data-a="closesheet">Cancelar</button><button class="cta sm" data-a="phsave">Salvar</button></div>';
  layer.append(sc,s);s.querySelector('[data-phname2]').value=PH.name||'';s.querySelector('[data-phdt]').value=toLocalInput(PH.start);updPhq(s);upd()}
function phSave(){const s=layer.querySelector('.sheet');if(!s||!phOn())return;const at=phAt(FQ.q,FQ.q==='data'?s.querySelector('[data-phdt]').value:'');if(isNaN(at)){shake(s.querySelector('[data-phqs]'));return}
  const name=s.querySelector('[data-phname2]').value.trim()||'Nova fase';putPhase({...PH,name,start:at});closeSheet();toast30('Fase ajustada');build()}
function phReset(){const s=layer.querySelector('.sheet');if(!s||!phOn())return;const b=s.querySelector('[data-a="phreset"]');
  if(!FQ.del){FQ.del=1;b.textContent='Toque de novo para zerar';clearTimeout(FQ.dt0);FQ.dt0=setTimeout(()=>{FQ.del=0;if(b.isConnected)b.textContent='Recomeçar do zero'},3500);return}
  putPhase({name:PH.name||'Nova fase',start:now(),history:[],best:0});closeSheet();toast30('Contador zerado. Começando do zero.');haptic('success');build()}

/* ---------- relatório ---------- */
function repData(){const src=srcDays(),td=new Date(now());td.setHours(0,0,0,0);const dow=(td.getDay()+6)%7;const start=new Date(td);start.setDate(td.getDate()-dow-35);
  const cells=[];for(let k=0;k<42;k++){const d=new Date(start);d.setDate(start.getDate()+k);const key=dayKey(d);cells.push({d,key,w:k%7,fut:d>td,isT:+d===+td,v:d>td?null:dayMin(key,src)})}
  const last21=[];for(let i=20;i>=0;i--){const d=new Date(td);d.setDate(td.getDate()-i);const key=dayKey(d);last21.push({d,key,v:dayMin(key,src)})}
  const tot=last21.reduce((a,x)=>a+x.v,0);let full=0;const catM={},hrs=new Array(24).fill(0);
  last21.forEach(x=>{const dd=src[x.key];if(!dd)return;Object.values(dd.sessions||{}).forEach(s=>{if(s.full||(s.full===undefined&&s.min>=S.focus))full++;
    const cn=s.cat?(catName(cats().find(c=>c.id===s.cat))||'Outros'):(s.taskId&&tasks[s.taskId]&&catOf(tasks[s.taskId]))||'Sem categoria';catM[cn]=(catM[cn]||0)+(s.min||0);
    let left=s.min||0,end=new Date(s.at||0);while(left>0&&s.at){const h=end.getHours(),m0=end.getMinutes()+end.getSeconds()/60;const take=Math.min(left,m0||60);hrs[h]+=take;left-=take;end=new Date(end.getTime()-take*60000)}})});
  const past=cells.filter(c=>!c.fut&&!c.isT);const wk=past.filter(c=>c.w<5&&c.v>0);const avg=wk.length?wk.reduce((a,c)=>a+c.v,0)/wk.length:0;
  const byW=[0,1,2,3,4,5,6].map(w=>{const a=past.filter(c=>c.w===w);return a.length?a.reduce((p,c)=>p+c.v,0)/a.length:0});const bw=byW.indexOf(Math.max(...byW));
  const catL=Object.entries(catM).sort((a,b)=>b[1]-a[1]);let catS=catL.slice(0,3);const rest=catL.slice(3).reduce((a,x)=>a+x[1],0);if(rest>0)catS.push(['Outros',rest]);
  return {cells,last21,tot,full,avg,bestDay:Math.max(...byW)>0?WD[(bw+1)%7]:'—',catS,hrs}}
function htmlReport(){const r=repData(),cols=['#0B8457','#12A46C','#5FCF9F','#B9EBD3'];
  const mx=Math.max(540,...r.last21.map(x=>x.v));const pts=r.last21.map((x,i)=>[i*30,166-(x.v/mx)*150]);let d='M'+pts[0][0]+','+pts[0][1].toFixed(1);
  for(let i=0;i<pts.length-1;i++){const p0=pts[i-1]||pts[i],p1=pts[i],p2=pts[i+1],p3=pts[i+2]||p2;d+=' C'+(p1[0]+(p2[0]-p0[0])/6).toFixed(1)+','+(p1[1]+(p2[1]-p0[1])/6).toFixed(1)+' '+(p2[0]-(p3[0]-p1[0])/6).toFixed(1)+','+(p2[1]-(p3[1]-p1[1])/6).toFixed(1)+' '+p2[0]+','+p2[1].toFixed(1)}
  const lvl=v=>v==null?'transparent':v<=0?'var(--track)':v<120?'#CDEFDD':v<300?'#8CDCB6':v<450?'#3EC086':'#0B8457';
  const cT=r.catS.reduce((a,x)=>a+x[1],0)||1;let acc=0;const dn=r.catS.map((c,i)=>{const len=c[1]/cT*100,o='<circle cx="60" cy="60" r="46" pathLength="100" stroke="'+cols[i]+'" style="stroke-dasharray:'+Math.max(0,len-1.4).toFixed(2)+' '+(100-len+1.4).toFixed(2)+';stroke-dashoffset:'+(-acc).toFixed(2)+';animation-delay:'+(100+i*250)+'ms"/>';acc+=len;return o}).join('');
  const hr=r.hrs.slice(7,23),hmx=Math.max(1,...hr);const top=hr.map((v,i)=>[v,i+7]).sort((a,b)=>b[0]-a[0]);
  let peak='Ainda sem dados suficientes';if(top[0][0]>0){const a=top[0][1];const b=top.find(x=>Math.abs(x[1]-a)>=3&&x[0]>0);const win=h=>h+'h às '+(h+2)+'h';peak=b?win(Math.min(a,b[1]))+' e '+win(Math.max(a,b[1])):win(a)}
  const L=r.last21;
  return '<div class="grid scr '+(A.dir>0?'inR':'inL')+'"><section class="cd rcard stg vt-a"><div class="rh"><small>Foco nos últimos 21 dias</small><b class="num" data-cu="'+r.tot+'" data-fmt="hm">'+hm(r.tot)+'</b></div>'+
  '<svg class="chart" viewBox="0 0 600 176" aria-hidden="true"><defs><linearGradient id="a30A" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12A46C" stop-opacity=".28"/><stop offset="1" stop-color="#12A46C" stop-opacity="0"/></linearGradient></defs>'+
  '<path class="ar" d="'+d+' L600,176 L0,176 Z" fill="url(#a30A)"/><path class="ln" d="'+d+'" pathLength="1"/><circle class="lph" cx="600" cy="'+pts[20][1].toFixed(1)+'" r="6"/><circle class="lp" cx="600" cy="'+pts[20][1].toFixed(1)+'" r="6"/></svg>'+
  '<div class="axis"><span>'+L[0].d.getDate()+' '+MS[L[0].d.getMonth()]+'</span><span>'+L[7].d.getDate()+' '+MS[L[7].d.getMonth()]+'</span><span>'+L[14].d.getDate()+' '+MS[L[14].d.getMonth()]+'</span><span>Hoje</span></div>'+
  '<div class="hrow"><div class="hmw"><small>Últimas 6 semanas</small><div class="hmg"><div class="hdays"><span>S</span><span>T</span><span>Q</span><span>Q</span><span>S</span><span>S</span><span>D</span></div><div class="hm">'+
  r.cells.map((c,i)=>'<i class="'+(c.isT?'td':c.fut?'fut':'')+'" title="'+c.d.getDate()+'/'+(c.d.getMonth()+1)+': '+(c.v==null?'—':hmShort(c.v))+'" style="background:'+lvl(c.isT?todayMin():c.v)+';animation-delay:'+((Math.floor(i/7)+(i%7))*32)+'ms"></i>').join('')+'</div></div>'+
  '<div class="lgd">menos<i style="background:var(--track)"></i><i style="background:#CDEFDD"></i><i style="background:#8CDCB6"></i><i style="background:#3EC086"></i><i style="background:#0B8457"></i>mais</div></div>'+
  '<div class="mini"><div><small>Média por dia útil</small><b class="num">'+hm(r.avg)+'</b></div><div><small>Melhor dia</small><b>'+r.bestDay+'</b></div><div><small>Pomodoros</small><b class="num" data-cu="'+r.full+'">'+r.full+'</b></div><div><small>Hoje</small><b class="num">'+hm(todayMin())+'</b></div></div></div></section>'+
  '<div class="col"><section class="cd stat stg vt-b" style="animation-delay:90ms"><small>Por categoria</small><div class="dn"><div class="dnw"><svg viewBox="0 0 120 120" aria-hidden="true">'+(dn||'<circle cx="60" cy="60" r="46" stroke="var(--track)"/>')+'</svg><div class="dnc"><b class="num">'+Math.round(r.tot/60)+'h</b><small>de foco</small></div></div>'+
  '<div class="lg">'+(r.catS.length?r.catS.map((c,i)=>'<div style="animation-delay:'+(300+i*90)+'ms"><i style="background:'+cols[i]+'"></i><span>'+esc(c[0])+'</span><em>'+hmShort(c[1])+'</em></div>').join(''):'<div><span>Sem sessões ainda</span></div>')+'</div></div></section>'+
  '<section class="cd stat stg vt-c" style="animation-delay:180ms"><small>Quando você mais foca</small><b class="pk">'+peak+'</b><div class="hrs">'+hr.map((v,i)=>'<i class="'+(v>=hmx*.92&&v>0?'hi':'')+'" style="height:'+Math.max(5,v/hmx*100).toFixed(0)+'%;animation-delay:'+(200+Math.abs(i-7.5)*40)+'ms"></i>').join('')+'</div><div class="hrl"><span>7h</span><span>11h</span><span>16h</span><span>22h</span></div></section></div></div>'}
function countUps(){if(RM())return;body.querySelectorAll('[data-cu]').forEach(el=>{const to=+el.dataset.cu,f=el.dataset.fmt;const t0=performance.now();
  const step=t=>{const x=Math.min(1,(t-t0)/1100),e=1-Math.pow(1-x,3),v=to*e;el.textContent=f==='hm'?hm(v):f==='d'?Math.round(v)+(Math.round(v)===1?' dia':' dias'):String(Math.round(v));if(x<1)requestAnimationFrame(step)};requestAnimationFrame(step)})}

/* ---------- montar e atualizar ---------- */
function build(keepDir){const t=A.tab;body.innerHTML=t==='timer'?htmlTimer():t==='tasks'?htmlTasks():t==='report'?htmlReport():t==='fase'?htmlFase():htmlBreath();R={};
  const q=s=>body.querySelector(s);
  if(t==='timer'){R={card:q('[data-card]'),thumb:q('.thumb'),segB:body.querySelectorAll('.seg button'),cur:q('[data-cur]'),dial:q('[data-dial]'),arcF:q('[data-arcf]'),arcB:q('[data-arcb]'),
    knob:q('[data-knob]'),lbl:q('[data-lbl]'),time:q('[data-time]'),sub:q('[data-sub]'),left:q('[data-a="left"]'),right:q('[data-a="right"]'),cta:q('[data-a="toggle"]'),lay:q('.lay'),play:q('[data-play]'),
    wave:q('.wave'),tiles:q('[data-tiles]'),poms:q('[data-poms]'),goal:q('[data-goal]'),segs:q('[data-segs]'),ftxt:q('[data-ftxt]'),ntxt:q('[data-ntxt]'),capw:q('.capw'),cnt:q('[data-cnt]'),list:q('[data-list]'),phs:q('.phs'),phn:q('[data-phn]'),phs2:q('[data-phs]'),phl:q('[data-phl]'),phd:q('[data-phd]')};
    A.lastFrac=null}
  if(t==='tasks'){R={quick:q('[data-quick]'),addbar:q('[data-addbar]'),flt:q('[data-flt]'),pill:q('.fpill'),res:q('[data-res]'),list:q('[data-list]'),week:q('[data-week]'),bars:q('[data-bars]'),streak:q('[data-streak]'),donea:q('[data-donea]')};
    const streak=(()=>{try{return dayStreak()}catch(e){return 0}})(),dn=Object.values(tasks).filter(x=>x.done).length;
    R.streak.dataset.cu=streak;R.streak.dataset.fmt='d';R.streak.textContent=streak+(streak===1?' dia':' dias');R.donea.dataset.cu=dn;R.donea.textContent=dn;loadAll()}
  if(t==='report'){loadAll()}
  if(t==='fase'){const f=phInfo();R={fst:f.st,fname:q('[data-fname]'),fdial:q('[data-fdial]'),farc:q('[data-farc]'),fknob:q('[data-fknob]'),flbl:q('[data-flbl]'),fday:q('[data-fday]'),fsub:q('[data-fsub]'),fnx:q('[data-fnx]'),fnt:q('[data-fnt]'),fnp:q('[data-fnp]'),fel:q('[data-fel]'),f2l:q('[data-f2l]'),f2:q('[data-f2]')};
    if(f.st==='off'){FQ.q='now';updPhq(q('[data-phqs]'))}else requestAnimationFrame(()=>requestAnimationFrame(()=>{if(R.fst){R.fready=true;updFase()}}))}
  if(t==='breath'){R={orb:q('.orbw'),bn:q('[data-bn]'),bl:q('[data-bl]'),rounds:q('[data-rounds]'),bs:q('[data-bs]'),bb:q('[data-bb]'),bbtn:q('[data-a="brbtn"]'),bstop:q('[data-a="brstop"]'),bpz:q('[data-a="brpause"]'),rets:q('[data-rets]'),best:q('[data-best]')}}
  upd(true);countUps()}
function go(tab){if(tab===A.tab){if(tab==='tasks'&&A.q){A.q='';$a('[data-q]').value='';updTasks()}return}const o=['timer','tasks','report','breath','fase'];A.dir=o.indexOf(tab)>o.indexOf(A.tab)?1:-1;A.tab=tab;lsSet('a30tab',tab);
  try{if(typeof view!=='undefined'&&view!==LEG[tab]&&!(view==='respirar'&&tab!=='breath'&&br&&br.active))setView(LEG[tab])}catch(e){}closePop();build();haptic('tick')}
function upd(force){try{updHead();if(A.tab==='timer')updTimer();else if(A.tab==='tasks')updTasks();else if(A.tab==='breath')updBreath();else if(A.tab==='fase')updFase();phMile()}catch(e){console.warn('a30',e)}}
function updHead(){const td=new Date(now());const t={timer:'Timer',tasks:'Tarefas',report:'Relatório',breath:'Respirar',fase:'Nova fase'}[A.tab];let s='';
  if(A.tab==='timer')s=WD[td.getDay()]+', '+td.getDate()+' de '+ML[td.getMonth()];
  else if(A.tab==='tasks'){const L=todayLists();const n=L.open.length+L.done.length;s=n+' para hoje · '+L.done.length+' concluída'+(L.done.length===1?'':'s')}
  else if(A.tab==='report')s='Até '+td.getDate()+' de '+ML[td.getMonth()];else if(A.tab==='fase'){const f=phInfo();const sd=new Date(PH&&PH.start||0),sds=sd.getDate()+' '+MS[sd.getMonth()]+' '+sd.getFullYear();s=f.st==='off'?'Contador de dias':f.st==='pend'?'Agendada para '+sds:'Desde '+sds}else s='Wim Hof · '+brCfg().rounds+' rodadas de '+brCfg().breaths;
  swapText($a('[data-t]'),t);const ss=$a('[data-s]');if(ss.textContent!==s)ss.textContent=s;
  const st=tst(),isl=$a('.isl'),phone=root.classList.contains('S'),show=st.running&&A.tab!=='timer'&&!phone;
  {const tl=nav.querySelector('.ni[data-tab="timer"] span'),lb=phone&&st.running&&A.tab!=='timer'?mmss(st.secs):'Timer';if(tl.textContent!==lb){tl.textContent=lb;tl.classList.toggle('num',lb!=='Timer')}}if(isl.hidden===show)isl.hidden=!show;if(show){$a('[data-isl]').textContent=mmss(st.secs);$a('[data-islm]').textContent=st.label}
  root.classList.toggle('phb',!st.flow&&st.mode!=='focus');
  nav.querySelectorAll('.ni').forEach(b=>b.classList.toggle('on',b.dataset.tab===A.tab));placeLens();
  const dk=isDark();if(root.classList.contains('dark')!==dk){root.classList.toggle('dark',dk);HTML.classList.toggle('a30-dk',dk);$a('[data-a="theme"]').innerHTML=sv(dk?'sun':'moon','ti');titleBar()}
  if(!$a('[data-a="theme"]').firstChild)$a('[data-a="theme"]').innerHTML=sv(dk?'sun':'moon');
  const sb=$a('[data-a="snd"]');const on=SND.on;if(sb.dataset.on!==String(on)){sb.dataset.on=String(on);sb.classList.toggle('on',on);sb.innerHTML=on?'<span class="eq"><i></i><i></i><i></i></span>':sv('spk')}
  $a('.fab').classList.toggle('open',A.sheet==='task')}
function placeLens(){const b=nav.querySelector('.ni[data-tab="'+A.tab+'"]');lens.style.opacity=b?'1':'0';if(!b||!b.offsetWidth)return;const x=b.offsetLeft,w=b.offsetWidth;const k=x+'|'+w;if(lens.dataset.k===k)return;lens.dataset.k=k;lens.style.width=w+'px';lens.style.transform='translateX('+x+'px)'}
function titleBar(){try{if(window.capiDesktop&&window.capiDesktop.titleBar){const dk=isDark();window.capiDesktop.titleBar(dk?'#0B0B0C':'#F3F4F7',dk?'#E2ECE7':'#204137')}}catch(e){}}

function updTimer(){if(!R.card||!ok())return;const st=tst();const c=R.card;
  c.classList.toggle('running',st.running);c.classList.toggle('paused',!st.running&&st.started);c.classList.toggle('flowrun',st.flow&&st.running);
  R.segB[0].classList.toggle('on',!st.flow);R.segB[1].classList.toggle('on',st.flow);const w=R.segB[1].offsetLeft-R.segB[0].offsetLeft;R.thumb.style.width=R.segB[0].offsetWidth+'px';R.thumb.style.transform='translateX('+(st.flow?w:0)+'px)';
  const cid=curId();swapText(R.cur,cid?tasks[cid].title:'Escolha uma tarefa');
  /* anel: segue o segundo; saltos (trocar modo, recomeçar, fim) giram com calma */
  const exp=1/Math.max(1,st.dur/1000);if(A.lastFrac!=null&&Math.abs(st.frac-A.lastFrac)>exp*3+.003)A.sweepUntil=Date.now()+1150;A.lastFrac=st.frac;
  const tr=Date.now()<A.sweepUntil?'1.1s cubic-bezier(.65,0,.35,1)':'1s linear';const off=(841.95*(1-st.frac)).toFixed(2);
  [R.arcF,R.arcB].forEach(a=>{a.style.transition='stroke-dashoffset '+tr+', opacity .6s ease';a.style.strokeDashoffset=off});
  const brk=!st.flow&&st.mode!=='focus';R.arcF.style.opacity=brk?0:1;R.arcB.style.opacity=brk?1:0;
  R.knob.style.transition='transform '+tr;R.knob.style.transform='rotate('+(st.frac*360).toFixed(2)+'deg)';
  swapText(R.lbl,st.label);const ts=mmss(st.secs);odo(R.time,ts);R.time.classList.toggle('long',ts.length>5);R.time.setAttribute('aria-label',ts);
  if(R.sub.textContent!==st.sub)R.sub.textContent=st.sub;
  /* botões dos lados */
  const lk=st.flow?'stop':'reset';if(R.left.dataset.k!==lk){R.left.dataset.k=lk;R.left.innerHTML=sv(lk);R.left.setAttribute('aria-label',st.flow?'Encerrar e salvar o flow':'Recomeçar')}
  if(!st.flow){const sv0=R.left.querySelector('svg');if(sv0)sv0.setAttribute('class',alt(A.resetN,'spinA','spinB'))}
  const rk=st.flow?'next':st.mode==='focus'?'done':'skip';if(R.right.dataset.k!==rk){R.right.dataset.k=rk;R.right.innerHTML=sv(rk==='done'?'check':'skip');
    R.right.setAttribute('aria-label',rk==='next'?'Próxima tarefa':rk==='done'?'Concluir a tarefa atual':'Pular a pausa')}
  R.right.disabled=(rk==='done'&&!cid);R.left.disabled=(st.flow&&!st.started);
  R.lay.className='lay '+(st.running?'run':'stop');const pl=st.started?'Continuar':'Iniciar';if(R.play.textContent!==pl)R.play.textContent=pl;R.cta.setAttribute('aria-label',st.running?'Pausar':pl);
  /* modos */
  const tk=st.flow?'flow':'pomo';if(R.tiles.dataset.k!==tk){R.tiles.dataset.k=tk;R.tiles.innerHTML=st.flow?'<p class="flowtip">Cada 50 min corridos contam 1 foco. Pare quando quiser.</p>':
    '<div class="tiles"><span class="hl"></span><button class="tile" data-mode="focus"><span class="chip">'+sv('timer')+'</span><span><b>Foco</b><small data-d="focus"></small></span></button>'+
    '<button class="tile" data-mode="short"><span class="chip">'+sv('cup')+'</span><span><b>Pausa</b><small data-d="short"></small></span></button>'+
    '<button class="tile" data-mode="long"><span class="chip">'+sv('moon')+'</span><span><b>Pausa longa</b><small data-d="long"></small></span></button></div>'}
  if(!st.flow){const idx={focus:0,short:1,long:2}[T.mode]||0;const hl=R.tiles.querySelector('.hl');if(hl)hl.style.transform='translateX(calc('+idx+' * (100% + '+(root.classList.contains('S')?8:12)+'px)))';
    R.tiles.querySelectorAll('.tile').forEach(b=>b.classList.toggle('on',b.dataset.mode===T.mode));
    const dd={focus:durTxt(S.focus||50),short:durTxt(S.short||20),long:durTxt(S.long||180)};R.tiles.querySelectorAll('[data-d]').forEach(e=>{if(e.textContent!==dd[e.dataset.d])e.textContent=dd[e.dataset.d]})}
  /* hoje */
  const n=fullToday(),tot=Math.max(n,dayPlan().total||10);odo(R.poms,String(n));const gl='de '+tot+' focos';if(R.goal.textContent!==gl)R.goal.textContent=gl;
  if(R.segs.children.length!==tot)R.segs.innerHTML=Array.from({length:tot},()=>'<i><b></b></i>').join('');
  const part=st.flow?st.frac:(T.mode==='focus'?1-st.frac:0);[...R.segs.children].forEach((e,i)=>{const w=i<n?100:i===n?Math.max(0,Math.min(100,part*100)):0;e.firstChild.style.width=w.toFixed(1)+'%'});
  const tm=Math.round(todayMin());const ft=hmShort(tm)+' de foco';if(R.ftxt.textContent!==ft)R.ftxt.textContent=ft;
  let nt;if(st.flow)nt='Depois: pare quando quiser';else if(T.mode!=='focus')nt='Depois: foco de '+durTxt(S.focus||50);else if(n+1>=tot)nt='Último foco do dia';else{let b=20;try{b=breakMin(n+1)}catch(e){}nt='Depois: '+(b>(S.short||20)?'pausa longa de ':'pausa de ')+durTxt(b)}
  swapText(R.ntxt,nt);
  if(A.lastFull!=null&&n>A.lastFull){let last=0;try{const dd=days[dayKey(now())];Object.values(dd&&dd.sessions||{}).forEach(x=>{if(x.at>last)last=x.at})}catch(e){}if(now()-last<120000)celebrate()}A.lastFull=n;
  R.capw.className='capw '+alt(A.capyN,'jA','jB');
  /* tarefas */
  const L=todayLists();const all=L.open.concat(L.done);const lim=root.classList.contains('L')?(root.classList.contains('short')?3:4):3;
  syncList(R.list,frozen('timer',all.slice(0,Math.max(lim,0))),{empty:'Sem tarefas para hoje. Toque no + para criar.'});
  const cn=L.done.length+' de '+all.length;if(R.cnt.textContent!==cn)R.cnt.textContent=cn;updPhs()}
function celebrate(){A.capyN++;haptic('success');if(A.tab!=='timer'||!R.dial||RM())return;const cols=['#3ED598','#12A46C','#FFC857','#7CE3B6','#0B8457'];
  const b=D.createElement('div');b.className='burst';b.innerHTML=Array.from({length:22},(_,i)=>{const a=i/22*Math.PI*2+(i%3)*.15,r=118+((i*37)%5)*13,s=6+(i%3)*3;
    return '<i style="width:'+s+'px;height:'+s+'px;margin:'+(-s/2)+'px;background:'+cols[i%5]+';transform:translate('+(Math.cos(a)*r).toFixed(1)+'px,'+(Math.sin(a)*r).toFixed(1)+'px) scale(.6);animation-delay:'+((i%4)*35)+'ms"></i>'}).join('');
  R.dial.appendChild(b);setTimeout(()=>b.remove(),1600);toast30('Foco concluído! Bom trabalho.')}

function updTasks(){if(!R.list)return;const ids=filtered();
  R.flt.querySelectorAll('button').forEach(b=>b.classList.toggle('on',!A.q&&b.dataset.f===A.filter));placePill();
  if(A.q){R.res.hidden=false;R.res.textContent='Resultados para “'+A.q+'”'}else R.res.hidden=true;
  const key='tasks:'+A.filter+'|'+A.q;if(R.list.dataset.k!==key){R.list.dataset.k=key;R.list.innerHTML=''}
  syncList(R.list,frozen(key,ids),{more:true,empty:A.q?'Nenhuma tarefa com esse nome':A.filter==='feitas'?'Nada concluído por enquanto':'Nada por aqui. Toque no + para criar.'});
  /* barras dos últimos 7 dias */
  const src=srcDays(),td=new Date(now());const L7=[];for(let i=6;i>=0;i--){const d=new Date(td);d.setDate(td.getDate()-i);L7.push({d,v:dayMin(dayKey(d),src),t:i===0})}
  const mx=Math.max(1,...L7.map(x=>x.v)),sum=L7.reduce((a,x)=>a+x.v,0);const wk=hm(sum);if(!R.week.dataset.v||R.week.dataset.v!==wk){R.week.dataset.v=wk;R.week.textContent=wk}
  if(!R.bars.children.length)R.bars.innerHTML=L7.map((x,i)=>'<button class="bar" data-bar="'+i+'"><span class="bwrap"><span class="bi"><i style="animation-delay:'+i*60+'ms"></i></span></span><span></span></button>').join('');
  [...R.bars.children].forEach((b,i)=>{const x=L7[i],lb=x.t?'Hoje':WS[(x.d.getDay()+6)%7];b.querySelector('.bi').style.height=Math.max(4,x.v/mx*100).toFixed(1)+'%';b.lastChild.textContent=lb;
    b.classList.toggle('sel',A.barSel===i);b.setAttribute('aria-label',lb+': '+hm(x.v));let tp=b.querySelector('.tip');
    if(A.barSel===i){if(!tp){tp=D.createElement('em');tp.className='tip';b.querySelector('.bi').appendChild(tp)}tp.textContent=hm(x.v)}else if(tp)tp.remove()})}
function placePill(){if(!R.flt)return;const b=R.flt.querySelector('button.on');if(!b){R.pill.style.opacity='0';return}R.pill.style.opacity='1';R.pill.style.width=b.offsetWidth+'px';R.pill.style.transform='translate('+b.offsetLeft+'px,'+b.offsetTop+'px)'}

/* ---------- respiração Wim Hof (o mesmo registro do núcleo: aparece no relatório e no histórico) ---------- */
const B={st:'idle',n:0,round:1,inh:false,hold:0,rec:0,holds:[],t0:0,tm:null,iv:null,I:2,E:2};
function bTone(f,d,v){try{if(brCfg().sound)brTone(f,d,v)}catch(e){}}
function bClear(){clearTimeout(B.tm);clearInterval(B.iv)}
function bStart(){const c=brCfg();bClear();try{unlockAudio()}catch(e){}const p={slow:[2.5,2.5],normal:[2,2],fast:[1.5,1.5]}[c.pace]||[2,2];B.I=p[0];B.E=p[1];
  Object.assign(B,{st:'breath',n:0,round:1,holds:[],hold:0});try{wake(true)}catch(e){}bStep()}
function bStep(){const c=brCfg();B.n++;B.inh=true;B.st='breath';updBreath();bTone(330,B.I*.9,.05);
  B.tm=setTimeout(()=>{B.inh=false;updBreath();bTone(247,B.E*.9,.04);B.tm=setTimeout(()=>{if(B.n>=c.breaths)bHold();else bStep()},B.E*1000)},B.I*1000)}
function bHoldTick(){B.iv=setInterval(()=>{const h=Math.floor((performance.now()-B.t0)/1000);if(h!==B.hold){B.hold=h;updBreath()}},250)}
function bHold(){bClear();B.st='hold';B.hold=0;B.t0=performance.now();bTone(196,1.2,.09);haptic('tick');updBreath();bHoldTick()}
function bRecTick(){B.iv=setInterval(()=>{B.rec--;if(B.rec<=0){bClear();bTone(294,1,.07);B.st='out';updBreath();B.tm=setTimeout(bNext,1600)}else updBreath()},1000)}
function bNext(){const c=brCfg();if(B.round>=c.rounds)bDone();else{B.round++;B.n=0;bStep()}}
function bRelease(){const c=brCfg();bClear();B.holds.push(Math.round((performance.now()-B.t0)/1000));B.st='rec';B.rec=c.recover||20;bTone(392,1,.09);haptic('tick');updBreath();bRecTick()}
/* pausar, continuar e encerrar no meio da sessão (botões dos lados, ou P e Esc no teclado) */
const brOn=()=>['breath','hold','rec','out'].includes(B.st);
function bPause(){if(B.pz||!brOn())return;bClear();B.pz=true;B.pzAt=performance.now();try{wake(false)}catch(e){}haptic('tick');updBreath()}
function bResume(){if(!B.pz)return;B.pz=false;try{wake(true)}catch(e){}haptic('tick');const st=B.st;
  if(st==='breath'){B.n=Math.max(0,B.n-1);bStep()}           // refaz a respiração em que parou, começando pelo inspirar
  else if(st==='hold'){B.t0+=performance.now()-B.pzAt;updBreath();bHoldTick()}   // o tempo pausado não conta na retenção
  else if(st==='rec'){updBreath();bRecTick()}
  else if(st==='out')bNext()}
function bStopTap(viaKey){if(!brOn())return;if(!B.arm){B.arm=1;clearTimeout(B.armT);B.armT=setTimeout(()=>{B.arm=0;updBreath()},3000);
    toast30(viaKey?'Aperte Esc de novo para encerrar':'Toque de novo para encerrar');haptic('tick');updBreath();return}
  clearTimeout(B.armT);B.arm=0;bStop()}
function bStop(){bClear();B.pz=false;if(B.holds.length){bDone(true);return}try{wake(false)}catch(e){}Object.assign(B,{st:'idle',n:0,round:1,holds:[],hold:0});toast30('Sessão encerrada');updBreath()}
function bDone(partial){bClear();B.pz=false;B.arm=0;B.st='done';try{wake(false)}catch(e){}bTone(523,.5,.07);setTimeout(()=>bTone(659,.8,.07),180);
  try{const id=uidGen('b'),rec={at:now(),holds:B.holds.slice(),rounds:B.holds.length,breaths:brCfg().breaths};breaths[id]=rec;saveBreath(id);
    const tk=todayK();Object.keys(habits).forEach(hid=>{const h=habits[hid];if(/respira|breath|wim ?hof/i.test(h.name||'')&&isDue(h,noon())&&!isDone(h,tk))setHabitCount(hid,tk,tgt(h))})}catch(e){console.warn(e)}
  const nr=B.holds.length;toast30(partial?'Sessão encerrada · '+nr+(nr===1?' rodada salva':' rodadas salvas'):'Sessão concluída. Melhor retenção: '+msh(Math.max(...B.holds,0)));updBreath()}
function bTap(){if(B.pz){bResume();return}if(B.st==='idle'||B.st==='done')bStart();else if(B.st==='breath')bHold();else if(B.st==='hold')bRelease()}
function todayHolds(){const k=dayKey(now()),out=[];try{Object.values(breaths||{}).filter(b=>b&&b.at&&dayKey(b.at)===k).sort((a,b)=>a.at-b.at).forEach(b=>(b.holds||[]).forEach((h,i)=>out.push({r:i+1,t:h,at:b.at})))}catch(e){}
  if(B.st!=='idle'&&B.st!=='done')B.holds.forEach((h,i)=>out.push({r:i+1,t:h,at:now(),live:true}));return out}
function updBreath(){if(!R.orb||A.tab!=='breath')return;const c=brCfg(),st=B.st,pz=!!B.pz;
  R.orb.className='orbw '+(st==='out'?'rec':st)+(st==='breath'?(B.inh?' inh':' exh'):'')+(pz?' pz':'');
  {const on=brOn();R.bstop.classList.toggle('off',!on);R.bpz.classList.toggle('off',!on);R.bstop.classList.toggle('arm',!!B.arm);
   const k=pz?'play':'pause';if(R.bpz.dataset.k!==k){R.bpz.dataset.k=k;R.bpz.innerHTML=sv(k);R.bpz.setAttribute('aria-label',pz?'Continuar':'Pausar')}}R.orb.style.setProperty('--hd',(st==='breath'?(B.inh?B.I:B.E):1.5)+'s');
  const sc={idle:[1,1,1],breath:B.inh?[1,1,1]:[.7,.767,.861],hold:[.67,.744,.847],rec:[1.03,1.025,1.02],out:[.7,.767,.861],done:[.93,.94,.95]}[st];
  if(!pz)R.orb.querySelectorAll('.hx').forEach((h,i)=>{if(i<3){h.style.transform='scale('+sc[i]+')';h.style.transitionDuration=(st==='breath'?(B.inh?B.I:B.E):1.5)+'s'}});
  const num={idle:String(c.breaths),breath:String(B.n),hold:msh(B.hold),rec:String(Math.max(0,B.rec)),out:String(B.round),done:String(B.holds.length)}[st];odo(R.bn,num);
  swapText(R.bl,pz?'Pausado':{idle:'Toque aqui',breath:B.inh?'Inspire':'Solte',hold:'Sem ar',rec:'Segure cheio',out:'Solte',done:'Sessão completa'}[st]);
  R.orb.setAttribute('aria-label',st==='idle'||st==='done'?'Começar respiração':st==='breath'?'Ir para a retenção':st==='hold'?'Respirar fundo':'Aguarde');
  if(R.rounds.children.length!==c.rounds)R.rounds.innerHTML=Array.from({length:c.rounds},()=>'<i><b></b></i>').join('');
  [...R.rounds.children].forEach((e,i)=>{const r=i+1;let w=0;if(st==='done')w=100;else if(st!=='idle'){if(r<B.round)w=100;else if(r===B.round)w=st==='breath'?B.n/c.breaths*100:100}e.firstChild.style.width=w.toFixed(1)+'%'});
  const s={idle:c.rounds+' rodadas · '+c.breaths+' respirações · retenção livre',breath:'Rodada '+B.round+' de '+c.rounds+' · respiração '+B.n+' de '+c.breaths,hold:'Rodada '+B.round+' · solte quando precisar',rec:'Inspire fundo e segure por '+(c.recover||20)+' s',out:'Solte o ar devagar',done:'Sessão concluída. Respire normalmente.'}[st];
  const s2=pz?'Pausado na rodada '+B.round+' · toque para continuar':s;if(R.bs.textContent!==s2)R.bs.textContent=s2;
  swapText(R.bb,pz?'Continuar':{idle:'Começar',breath:'Ir para a retenção',hold:'Respirar fundo',rec:'Segurando… '+Math.max(0,B.rec)+'s',out:'Solte…',done:'Fazer de novo'}[st]);R.bbtn.classList.toggle('wait',!pz&&(st==='rec'||st==='out'));
  const H=todayHolds();const key=H.map(x=>x.at+':'+x.r+':'+x.t).join('|');if(R.rets.dataset.k!==key){const firstPaint=R.rets.dataset.k==null;R.rets.dataset.k=key;
    R.rets.innerHTML=H.length?H.slice(-8).map((x,i)=>'<div class="row'+(firstPaint?'':' rin')+'"><span class="chip">'+sv('timer')+'</span><p class="rt">Rodada '+x.r+'<small>'+(x.live?'Agora':new Date(x.at).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}))+'</small></p><b class="num rtv">'+msh(x.t)+'</b></div>').join(''):'<div class="row ghost">Suas retenções aparecem aqui</div>'}
  let best=0;const wk=now()-7*864e5;try{Object.values(breaths||{}).forEach(b=>{if(b&&b.at>=wk)(b.holds||[]).forEach(h=>{if(h>best)best=h})})}catch(e){}B.holds.forEach(h=>{if(h>best)best=h});
  const bt=best?msh(best):'—';if(R.best.textContent!==bt)R.best.textContent=bt}

/* ---------- som de fundo: tons dos chakras em sequência (fade de 5 s) + ruído marrom, chuva ou riacho ---------- */
const CH=[['Raiz',396],['Sacral',417],['Plexo solar',528],['Coração',639],['Laríngeo',741],['Terceiro olho',852],['Coroa',963]];
const SND=Object.assign({on:false,bed:'brown',step:420,vol:60,idx:0,at:0},lsGet('a30snd',{}),{on:false});
const sSave=()=>lsSet('a30snd',{bed:SND.bed,step:SND.step,vol:SND.vol,idx:SND.idx});
let ac=null,mG=null,tB=null,bB=null,tone=null,bedN=null,bufs={},sT=null,offT=null;
function aInit(){if(ac)return ac;const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ac=new C();mG=ac.createGain();mG.gain.value=0;mG.connect(ac.destination);
  tB=ac.createGain();tB.gain.value=.5;tB.connect(mG);bB=ac.createGain();bB.gain.value=.6;bB.connect(mG);const l=ac.createOscillator(),lg=ac.createGain();l.frequency.value=.07;lg.gain.value=.06;l.connect(lg);lg.connect(tB.gain);l.start();return ac}
const vG=v=>Math.pow(v/100,1.6);
function playTone(i,fade){const t=ac.currentTime,n=64,f=CH[i][1],lv=.35*Math.pow(528/f,.35),o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=f;
  const up=new Float32Array(n);for(let k=0;k<n;k++)up[k]=Math.max(.0001,lv*Math.sin(k/(n-1)*Math.PI/2));g.gain.value=.0001;g.gain.setValueCurveAtTime(up,t,fade);o.connect(g);g.connect(tB);o.start(t);
  const old=tone;if(old){const v0=Math.max(.0001,old.g.gain.value),dn=new Float32Array(n);for(let k=0;k<n;k++)dn[k]=Math.max(.0001,v0*Math.cos(k/(n-1)*Math.PI/2));
    old.g.gain.cancelScheduledValues(t);old.g.gain.setValueCurveAtTime(dn,t,fade);old.o.stop(t+fade+.2)}tone={o,g}}
function mkBuf(kind){const sr=ac.sampleRate,len=sr*12,xf=Math.floor(sr*.5),b=ac.createBuffer(2,len,sr);
  for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);
    if(kind==='brown'){let last=0;for(let i=0;i<len;i++){last=(last+.02*(Math.random()*2-1))/1.02;d[i]=last*3.5}}
    else{let b0=0,b1=0,b2=0;const sc=kind==='stream'?.045:.07;for(let i=0;i<len;i++){const w=Math.random()*2-1;b0=.99765*b0+w*.099046;b1=.963*b1+w*.2965164;b2=.57*b2+w*1.0526913;d[i]=(b0+b1+b2+w*.1848)*sc*(kind==='stream'?.8+.2*Math.sin(2*Math.PI*.27*i/sr+ch*1.7):1)}
      if(kind==='rain'){for(let k=0;k<480;k++){const at=Math.floor(Math.random()*(len-2000)),amp=.04+Math.random()*.1,dec=150+Math.random()*500;for(let j=0;j<1500;j++)d[at+j]+=(Math.random()*2-1)*amp*Math.exp(-j/dec)}}
      else{for(let k=0;k<1080;k++){const f0=380+Math.random()*1100,du=.015+Math.random()*.045,n=Math.floor(du*sr),at=Math.floor(Math.random()*(len-n-1)),amp=.012+Math.random()*.045;let ph=0;
        for(let j=0;j<n;j++){ph+=2*Math.PI*f0*(1+j/n*.6)/sr;d[at+j]+=Math.sin(ph)*amp*(1-Math.exp(-j/(sr*.002)))*Math.exp(-j/(n*.35))}}}}
    for(let i=0;i<xf;i++){const a=i/xf;d[i]=d[i]*a+d[len-xf+i]*(1-a)}}return b}
function setBed(kind){if(!ac)return;const t=ac.currentTime;if(bedN){const o=bedN;o.g.gain.cancelScheduledValues(t);o.g.gain.setValueAtTime(o.g.gain.value,t);o.g.gain.linearRampToValueAtTime(0,t+2);o.src.stop(t+2.2);bedN=null}
  if(kind==='none')return;const buf=bufs[kind]||(bufs[kind]=mkBuf(kind)),src=ac.createBufferSource();src.buffer=buf;src.loop=true;src.loopStart=0;src.loopEnd=buf.duration-.5;
  const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=kind==='brown'?700:kind==='stream'?4200:6500;const hp=ac.createBiquadFilter();hp.type='highpass';hp.frequency.value=kind==='brown'?30:kind==='stream'?160:260;
  const g=ac.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(kind==='brown'?.55:kind==='stream'?.6:.45,t+2.5);src.connect(hp);hp.connect(lp);lp.connect(g);g.connect(bB);src.start(t);bedN={src,g}}
function sNext(){clearTimeout(sT);if(!SND.on)return;const left=SND.step*1000-(Date.now()-SND.at);sT=setTimeout(()=>sGo((SND.idx+1)%7),Math.max(200,left))}
function sGo(i){if(SND.on&&ac)playTone(i,5);SND.idx=i;SND.at=Date.now();sSave();sNext();updPop()}
function sToggle(){if(SND.on){clearTimeout(sT);SND.on=false;if(ac){const t=ac.currentTime;mG.gain.cancelScheduledValues(t);mG.gain.setValueAtTime(mG.gain.value,t);mG.gain.linearRampToValueAtTime(0,t+1.5);clearTimeout(offT);
      offT=setTimeout(()=>{if(SND.on)return;if(tone){try{tone.o.stop()}catch(e){}tone=null}if(bedN){try{bedN.src.stop()}catch(e){}bedN=null}},1600)}upd();updPop();return}
  if(!aInit()){toast30('Som não disponível neste aparelho');return}clearTimeout(offT);try{ac.resume&&ac.resume()}catch(e){}
  try{if(typeof NZ!=='undefined'&&NZ.type!=='off'){NZ.type='off';saveNoise();syncNoise()}}catch(e){}
  const t=ac.currentTime;mG.gain.cancelScheduledValues(t);mG.gain.setValueAtTime(mG.gain.value,t);mG.gain.linearRampToValueAtTime(vG(SND.vol),t+2.5);
  if(!tone)playTone(SND.idx,3);if(!bedN&&SND.bed!=='none')setBed(SND.bed);SND.on=true;SND.at=Date.now();sNext();upd();updPop()}
D.addEventListener('visibilitychange',()=>{if(!D.hidden&&SND.on&&ac&&ac.state==='suspended')try{ac.resume()}catch(e){}});

/* ---------- painéis: som, mais opções; folha de tarefa ---------- */
function closePop(){const p=layer.querySelector('.pop'),s=layer.querySelector('.scrim.clear');if(p)p.remove();if(s)s.remove();A.pop=null}
function openPop(kind){if(A.pop===kind){closePop();return}closePop();closeSheet(true);A.pop=kind;const sc=D.createElement('button');sc.className='scrim clear';sc.dataset.a='closepop';sc.setAttribute('aria-label','Fechar');
  const p=D.createElement('div');p.className='pop cd';p.setAttribute('role','dialog');layer.append(sc,p);
  if(kind==='snd'){p.setAttribute('aria-label','Som de fundo');p.innerHTML='<div class="sph"><div><b>Som de fundo</b><small>Tons dos chakras, um após o outro</small></div><button class="tgl" data-a="sndon" role="switch" aria-label="Ligar som de fundo"><i></i></button></div>'+
    '<div class="chk"><div class="chn"><span data-chn></span></div><div class="chd">'+CH.map((c,i)=>'<button data-ch="'+i+'" aria-label="'+c[0]+', '+c[1]+' Hz"></button>').join('')+'</div><div class="chp"><b></b></div><small class="chs"></small></div>'+
    '<p class="lbl">Cada tom</p><div class="sseg" data-steps><span class="sth"></span><button data-step="60">1 min</button><button data-step="180">3 min</button><button data-step="420">7 min</button></div>'+
    '<p class="lbl">Som junto</p><div class="sseg g2" data-beds><span class="sth"></span><button data-bed="none">Nenhum</button><button data-bed="brown">Ruído marrom</button><button data-bed="rain">Chuva</button><button data-bed="stream">Riacho</button></div>'+
    '<div class="vol">'+sv('spk0')+'<input type="range" min="0" max="100" data-vol aria-label="Volume">'+sv('spk')+'</div>';p.querySelector('[data-vol]').value=SND.vol;updPop()}
  if(kind==='more'){p.setAttribute('aria-label','Mais opções');const items=[['set','gear','Ajustes','Pomodoro, conta, sons, backup']];
    {const f=phInfo();items.push(['fase','sprout','Nova fase',f.st==='on'?'Dia '+f.day+' · '+(PH.name||'Nova fase'):f.st==='pend'?'Agendada · '+(PH.name||'Nova fase'):'Contador de dias'])}
    if(window.CapiIOS){items.push(['pip','pip','Timer flutuante','O tempo pequenininho por cima de tudo']);items.push(['wcode','widget','Conectar widgets','Código para os widgets da tela inicial'])}
    if(window.capiDesktop&&window.capiDesktop.showMini)items.push(['mini','pip','Mini timer','Fica por cima dos outros programas']);
    p.innerHTML='<div class="sph"><div><b>Mais</b><small>Tudo o que o CapiFoco tem</small></div></div><div class="menu">'+items.map(x=>'<button class="mi" data-mi="'+x[0]+'"><span class="chip">'+sv(x[1])+'</span><span>'+esc(x[2])+(x[3]?'<small>'+esc(x[3])+'</small>':'')+'</span></button>').join('')+'</div>'}}
function updPop(){const p=layer.querySelector('.pop');if(!p||A.pop!=='snd')return;p.classList.toggle('playing',SND.on);const tg=p.querySelector('.tgl');tg.classList.toggle('on',SND.on);tg.setAttribute('aria-checked',String(SND.on));
  const c=CH[SND.idx];swapText(p.querySelector('[data-chn]'),c[0]);let em=p.querySelector('.chn em');if(!em){em=D.createElement('em');em.className='num';p.querySelector('.chn').appendChild(em)}em.textContent=c[1]+' Hz';
  p.querySelectorAll('[data-ch]').forEach((b,i)=>{b.className=i===SND.idx?'cur':i<SND.idx?'past':''});
  const el=SND.on?(Date.now()-SND.at)/1000:0;p.querySelector('.chp b').style.width=(SND.on?Math.min(100,el/SND.step*100):0).toFixed(1)+'%';
  p.querySelector('.chs').textContent=SND.on?'Próximo: '+CH[(SND.idx+1)%7][0]+' em '+msh(Math.max(0,Math.ceil(SND.step-el))):'Desligado. Toque no botão para ouvir.';
  const si=[60,180,420].indexOf(SND.step);p.querySelector('[data-steps] .sth').style.transform='translateX('+si*100+'%)';p.querySelectorAll('[data-step]').forEach(b=>b.classList.toggle('on',+b.dataset.step===SND.step));
  const bi=['none','brown','rain','stream'].indexOf(SND.bed);p.querySelector('[data-beds] .sth').style.transform='translate('+(bi%2)*100+'%,'+Math.floor(bi/2)*100+'%)';p.querySelectorAll('[data-bed]').forEach(b=>b.classList.toggle('on',b.dataset.bed===SND.bed));
  const v=p.querySelector('[data-vol]');v.style.backgroundSize=SND.vol+'% 100%, 100% 100%'}
const SH={id:null,cat:null,est:1,due:'hoje',date:'',rep:'none',shake:0,del:0};
const REPS={none:'Não',daily:'Todo dia',weekdays:'Seg a sex',monsat:'Seg a sáb'};
function openSheet(id){closePop();if(A.sheet){closeSheet(true)}A.sheet='task';const t=id&&tasks[id];Object.assign(SH,{id:id||null,cat:t?t.cat||null:(S.lastCat||null),est:t?t.est||1:1,del:0,date:''});
  const d=t&&!isRep(t)?dueOf(t):null;SH.due=!t||!d||d===todayK()?'hoje':d===plusDays(1)?'amanha':'data';if(SH.due==='data')SH.date=d;SH.rep=t&&isRep(t)?t.repeat:'none';
  const sc=D.createElement('button');sc.className='scrim';sc.dataset.a='closesheet';sc.setAttribute('aria-label','Fechar');const s=D.createElement('div');s.className='sheet cd';s.setAttribute('role','dialog');s.setAttribute('aria-label',t?'Editar tarefa':'Nova tarefa');
  s.innerHTML='<h2>'+(t?'Editar tarefa':'Nova tarefa')+'</h2><div class="inw"><input data-title placeholder="O que você vai fazer?" aria-label="Nome da tarefa" enterkeyhint="done"></div>'+
   (cats().length?'<p class="lbl">Categoria</p><div class="cats" data-cats>'+cats().map(c=>'<button class="cat" data-cat="'+esc(c.id)+'">'+sv(iconOf({title:'',cat:c.id}))+esc(catName(c))+'</button>').join('')+'</div>':'')+
   '<p class="lbl">Repetir</p><div class="cats" data-reps>'+Object.keys(REPS).map(k=>'<button class="cat" data-rep="'+k+'">'+REPS[k]+'</button>').join('')+'</div>'+
   '<div data-whenwrap><p class="lbl">Quando</p><div class="cats" data-dues><button class="cat" data-due="hoje">Hoje</button><button class="cat" data-due="amanha">Amanhã</button><label class="cat" data-due="data">Data <input type="date" data-date></label></div></div>'+
   '<div class="pomrow"><span>Pomodoros</span><div class="step"><button data-a="estm" aria-label="Menos um pomodoro">'+sv('minus')+'</button><b class="num" data-est></b><button data-a="estp" aria-label="Mais um pomodoro">'+sv('plus')+'</button></div></div>'+
   '<div class="sbtns">'+(t?'<button class="delb" data-a="del">Excluir</button>':'')+'<button class="ghostb" data-a="closesheet">Cancelar</button><button class="cta sm" data-a="save">'+(t?'Salvar':'Adicionar')+'</button></div>';
  layer.append(sc,s);const inp=s.querySelector('[data-title]');inp.value=t?t.title:'';if(SH.date)s.querySelector('[data-date]').value=SH.date;updSheet();
  if(!t||!('ontouchstart' in window))setTimeout(()=>{try{inp.focus({preventScroll:true})}catch(e){}},360);upd()}
function updSheet(){const s=layer.querySelector('.sheet');if(!s)return;s.querySelectorAll('[data-cat]').forEach(b=>b.classList.toggle('on',b.dataset.cat===SH.cat));
  s.querySelectorAll('[data-due]').forEach(b=>b.classList.toggle('on',b.dataset.due===SH.due));odo(s.querySelector('[data-est]'),String(SH.est));
  s.querySelectorAll('[data-rep]').forEach(b=>b.classList.toggle('on',b.dataset.rep===SH.rep));const ww=s.querySelector('[data-whenwrap]');if(ww)ww.hidden=SH.rep!=='none';
  const db=s.querySelector('[data-a="del"]');if(db)db.textContent=SH.del?'Toque de novo para excluir':'Excluir'}
function closeSheet(now){const s=layer.querySelector('.sheet'),sc=layer.querySelector('.scrim:not(.clear)');A.sheet=null;if(!s){upd();return}
  if(now||RM()){s.remove();sc&&sc.remove()}else{s.classList.add('out');sc&&sc.classList.add('out');setTimeout(()=>{s.remove();sc&&sc.remove()},250)}upd()}
function shake(el){if(!el||RM())return;SH.shake++;el.classList.remove('shA','shB');void el.offsetWidth;el.classList.add(SH.shake%2?'shA':'shB')}
function nextNum(){const n=Object.values(tasks).filter(t=>!isRep(t)&&(dueOf(t)===todayK())).length+1;return P2(n)}
function saveSheet(){const s=layer.querySelector('.sheet');if(!s)return;const inp=s.querySelector('[data-title]');let v=inp.value.trim();if(!v){shake(inp.parentNode);return}
  const rp=SH.rep||'none';
  let due=rp!=='none'?null:SH.due==='hoje'?todayK():SH.due==='amanha'?plusDays(1):SH.due==='data'?(s.querySelector('[data-date]').value||todayK()):todayK();
  if(SH.id&&tasks[SH.id]){const t=tasks[SH.id],p={};if(t.title!==v)p.title=v;if((t.est||1)!==SH.est)p.est=SH.est;if((t.cat||null)!==SH.cat)p.cat=SH.cat;
    if((t.repeat||'none')!==rp){p.repeat=rp;p.due=due;if(rp!=='none'){p.done=false;p.doneAt=0}}else if(rp==='none'&&due&&t.due!==due)p.due=due;
    if(Object.keys(p).length){Object.assign(t,p);patchTask(SH.id,p);render()}closeSheet();toast30('Tarefa salva');return}
  const id=addTask(v,{cat:SH.cat,est:SH.est,due,repeat:rp});try{if(SH.cat){S.lastCat=SH.cat}}catch(e){}closeSheet();
  toast30(rp!=='none'?'Tarefa repetida: '+REPS[rp].toLowerCase():isFuture(tasks[id])?'Agendada para '+dueLabel(tasks[id]).txt.toLowerCase():'Tarefa adicionada')}
function addTask(v0,o){o=o||{};let Q={};try{Q=parseQuick(v0)||{}}catch(e){}let v=(Q.title||v0).trim();const rp=o.repeat&&o.repeat!=='none'?o.repeat:'none';
  if(rp==='none'&&!/^\d+\s*[-–.]/.test(v))v=nextNum()+'- '+v;   // tarefa que se repete não ganha número (ela volta todo dia)
  const id=uidGen('t'),mx=Object.values(tasks).reduce((a,t)=>Math.max(a,ord(t)),0);
  tasks[id]={title:v,est:o.est||Q.est||1,done:false,createdAt:now(),order:Math.max(mx,now())+1000,cat:o.cat||null,repeat:rp,due:rp!=='none'?null:(o.due||Q.due||todayK()),doneDays:{},poms:{}};
  createTask(id);A.fresh=id;setTimeout(()=>{A.fresh=null},1500);if(!isFuture(tasks[id])&&ok()&&!T.taskId&&!T.running)putTimer({...T,taskId:id});else render();haptic('success');return id}
function delTask(){const id=SH.id,t=tasks[id];if(!t)return;if(!SH.del){SH.del=1;updSheet();return}if(ok()&&T.taskId===id)putTimer({...T,taskId:null});removeTask(id);closeSheet();toast30('“'+t.title+'” excluída')}
function wcode(){toast30('Gerando código…');Promise.resolve(window.__capiWidgetCode&&window.__capiWidgetCode()).then(c=>{if(!c){toast30('Entre na sua conta primeiro');return}
  const sc=D.createElement('button');sc.className='scrim';sc.dataset.a='closesheet';const s=D.createElement('div');s.className='sheet cd';s.innerHTML='<h2>Conectar widgets</h2><p style="color:var(--mute);font-size:14px">No widget, toque e segure › Editar widget › digite o código abaixo. Vale 10 minutos.</p><div class="big num" style="justify-content:center;font-size:44px;letter-spacing:.12em;margin:16px 0 4px">'+c+'</div><div class="sbtns"><button class="cta sm" data-a="closesheet">Pronto</button></div>';
  A.sheet='code';layer.append(sc,s)})}

/* ---------- modo das telas antigas (Ajustes ficam por cima; Notas, Corpo, Treino… abrem a tela antiga com o botão de voltar) ---------- */
const backBtn=D.createElement('button');backBtn.id='a30back';backBtn.innerHTML=sv('back')+'<span>CapiFoco</span>';
backBtn.onclick=()=>leaveLegacy();
function enterLegacy(v){closePop();HTML.classList.add('a30-legacy');try{setView(v)}catch(e){}}
function leaveLegacy(){HTML.classList.remove('a30-legacy');const m={foco:'timer',tarefas:'tasks',relatorio:'report',respirar:'breath'};const t=m[typeof view!=='undefined'?view:'']||A.tab;if(t!==A.tab){A.tab=t;lsSet('a30tab',t)}
  try{setView(LEG[A.tab])}catch(e){}build()}

/* ---------- toques ---------- */
root.addEventListener('click',e=>{const tb=e.target.closest('.ni[data-tab]');if(tb){go(tb.dataset.tab);return}
  const f=e.target.closest('[data-f]');if(f&&R.flt){A.filter=f.dataset.f;A.q='';$a('[data-q]').value='';updTasks();haptic('tick');return}
  const bar=e.target.closest('[data-bar]');if(bar){A.barSel=+bar.dataset.bar;updTasks();return}
  const md=e.target.closest('.tile[data-mode]');if(md){try{setMode(md.dataset.mode)}catch(_){}A.sweepUntil=Date.now()+1150;haptic('tick');upd();return}
  const ch=e.target.closest('[data-ch]');if(ch){sGo(+ch.dataset.ch);return}
  const stp=e.target.closest('[data-step]');if(stp){SND.step=+stp.dataset.step;sSave();sNext();updPop();return}
  const bd=e.target.closest('[data-bed]');if(bd){SND.bed=bd.dataset.bed;sSave();if(SND.on)setBed(SND.bed);updPop();return}
  const mi=e.target.closest('[data-mi]');if(mi){const k=mi.dataset.mi;closePop();
    if(k==='set'){const b=D.getElementById('openSettings')||D.getElementById('gSet');b&&b.click()}else if(k==='fase')go('fase');
    else if(k==='pip'){try{window.CapiIOS.pip()}catch(_){}}else if(k==='wcode')wcode();else if(k==='mini'){try{window.capiDesktop.showMini()}catch(_){}}return}
  const pq=e.target.closest('[data-phq]');if(pq){if(e.target.tagName==='INPUT'){FQ.q='data'}else{FQ.q=pq.dataset.phq;if(FQ.q==='data'){const di=pq.querySelector('input');try{di.showPicker&&di.showPicker()}catch(_){di.focus()}}}updPhq(pq.closest('[data-phqs]'));haptic('tick');return}
  const cat=e.target.closest('[data-cat]');if(cat){SH.cat=SH.cat===cat.dataset.cat?null:cat.dataset.cat;updSheet();return}
  const rpb=e.target.closest('[data-rep]');if(rpb){SH.rep=rpb.dataset.rep;updSheet();haptic('tick');return}
  const due=e.target.closest('[data-due]');if(due&&e.target.tagName!=='INPUT'){SH.due=due.dataset.due;if(SH.due==='data'){const di=due.querySelector('input');try{di.showPicker&&di.showPicker()}catch(_){di.focus()}}updSheet();return}
  const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,row=b.closest('.row[data-id]'),id=row&&row.dataset.id;
  switch(a){
   case 'pick':pickTask(id);break;
   case 'ck':toggleTask(id,row);break;
   case 'edit':openSheet(id);break;
   case 'toggle':g22Cmd('toggle');A.pressN++;if(R.wave){R.wave.className='wave '+alt(A.pressN,'wA','wB')}haptic('tick');setTimeout(upd,60);break;
   case 'left':{const st=tst();if(st.flow){flStop()}else{reset();A.resetN++;A.sweepUntil=Date.now()+1150}haptic('tick');setTimeout(upd,60);break}
   case 'right':{const st=tst();if(st.flow)flNext();else if(st.mode==='focus'){if(curId()){A.freezeUntil=0;completeCurrent()}}else{try{skip()}catch(_){}A.sweepUntil=Date.now()+1150}
     const ic=b.querySelector('svg');if(ic&&!RM()){ic.animate&&ic.animate([{transform:'translateX(0)'},{transform:'translateX(7px)'},{transform:'translateX(0)'}],{duration:420,easing:'cubic-bezier(.3,1.3,.5,1)'})}setTimeout(upd,60);break}
   case 'pomo':try{flMode(false)}catch(_){}setTimeout(upd,40);break;
   case 'flow':try{flMode(true)}catch(_){}setTimeout(upd,40);break;
   case 'gotasks':go('tasks');break;
   case 'gofase':go('fase');break;
   case 'phstart':phStart();break;
   case 'phedit':openPhSheet();break;
   case 'phsave':phSave();break;
   case 'phreset':phReset();break;
   case 'isl':go('timer');break;
   case 'add':A.sheet==='task'?closeSheet():openSheet(null);break;
   case 'closesheet':closeSheet();break;
   case 'save':saveSheet();break;
   case 'del':delTask();break;
   case 'estm':SH.est=Math.max(1,SH.est-1);updSheet();break;
   case 'estp':SH.est=Math.min(20,SH.est+1);updSheet();break;
   case 'quick':quickAdd();break;
   case 'orb':case 'brbtn':bTap();break;
   case 'brstop':bStopTap(false);break;
   case 'brpause':B.pz?bResume():bPause();break;
   case 'snd':openPop('snd');break;
   case 'more':openPop('more');break;
   case 'closepop':closePop();break;
   case 'sndon':sToggle();break;
   case 'theme':flipTheme(b);break;
   case 'search':toggleSearch();break}});
/* tocar e segurar uma tarefa abre a edição */
{let lt=null,lx=0,ly=0;root.addEventListener('pointerdown',e=>{const r=e.target.closest('.row[data-id]');if(!r||e.target.closest('.ck'))return;lx=e.clientX;ly=e.clientY;clearTimeout(lt);
  lt=setTimeout(()=>{lt=null;haptic('long');openSheet(r.dataset.id);root.dataset.lp='1'},520)});
 ['pointerup','pointercancel','pointerleave'].forEach(n=>root.addEventListener(n,()=>{clearTimeout(lt)}));
 root.addEventListener('pointermove',e=>{if(lt&&Math.hypot(e.clientX-lx,e.clientY-ly)>10){clearTimeout(lt);lt=null}});
 root.addEventListener('click',e=>{if(root.dataset.lp){delete root.dataset.lp;e.stopPropagation();e.preventDefault()}},true)}
root.addEventListener('input',e=>{if(e.target.matches('[data-q]')){A.q=e.target.value;if(A.q.trim()&&A.tab!=='tasks')go('tasks');else updTasks()}
  else if(e.target.matches('[data-vol]')){SND.vol=+e.target.value;sSave();if(SND.on&&ac)mG.gain.setTargetAtTime(vG(SND.vol),ac.currentTime,.1);updPop()}
  else if(e.target.matches('[data-date]')){SH.due='data';updSheet()}
  else if(e.target.matches('[data-phdt]')){FQ.q='data';FQ.dt=e.target.value;updPhq(e.target.closest('[data-phqs]'))}});
root.addEventListener('keydown',e=>{if(e.target.matches('[data-quick]')&&e.key==='Enter'){e.preventDefault();quickAdd()}
  else if(e.target.matches('[data-title]')&&e.key==='Enter'){e.preventDefault();saveSheet()}
  else if(e.target.matches('[data-phname]')&&e.key==='Enter'){e.preventDefault();phStart()}
  else if(e.target.matches('[data-phname2]')&&e.key==='Enter'){e.preventDefault();phSave()}
  else if(e.key==='Escape'){if(A.sheet)closeSheet();else if(A.pop)closePop()}});
addEventListener('keydown',e=>{if(A.tab!=='breath'||A.sheet||A.pop||HTML.classList.contains('a30-legacy')||e.ctrlKey||e.metaKey||e.altKey)return;
  const sh=D.getElementById('sheet');if(sh&&!sh.hidden)return;const tg=(e.composedPath&&e.composedPath()[0])||e.target;if(tg&&/INPUT|SELECT|TEXTAREA/.test(tg.tagName||''))return;
  if(e.code==='Space'){e.preventDefault();e.stopImmediatePropagation();bTap();return}
  if((e.key==='p'||e.key==='P')&&brOn()){e.preventDefault();B.pz?bResume():bPause();return}
  if(e.key==='Escape'&&brOn()){e.preventDefault();e.stopImmediatePropagation();bStopTap(true)}},true);
/* digitando num campo da tela nova (ou com uma folha/painel aberto), as teclas não chegam aos atalhos antigos
   (espaço = iniciar/pausar, N, F…): por causa da camada isolada, eles achavam que o foco não estava num campo */
host.addEventListener('keydown',e=>{const t=(e.composedPath&&e.composedPath()[0])||e.target;
  if(A.sheet||A.pop||(t&&(/INPUT|TEXTAREA|SELECT/.test(t.tagName||'')||t.isContentEditable)))e.stopPropagation()});
root.addEventListener('focusout',e=>{if(e.target.matches('[data-q]')&&!A.q.trim())setTimeout(()=>{if(!A.q.trim())$a('.srch').classList.remove('open')},120)});
function quickAdd(){const i=R.quick;if(!i)return;const v=i.value.trim();if(!v){shake(R.addbar);return}if(A.filter!=='hoje'&&A.filter!=='amanha'){A.filter='hoje'}
  const id=addTask(v,{due:A.filter==='amanha'?plusDays(1):null});i.value='';toast30(isFuture(tasks[id])?'Agendada para '+dueLabel(tasks[id]).txt.toLowerCase():'Tarefa adicionada');updTasks()}
function toggleSearch(){const s=$a('.srch'),i=$a('[data-q]');if(s.classList.contains('open')&&!A.q){s.classList.remove('open');i.blur();return}s.classList.add('open');setTimeout(()=>{try{i.focus()}catch(e){}},90)}
function flipTheme(btn){const r=btn.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;const apply=()=>{theme=isDark()?'light':'dark';lsSet('theme',theme);applyTheme();try{typeof gThemeLbl==='function'&&gThemeLbl()}catch(e){}upd()};
  if(RM()||!D.startViewTransition){apply();return}HTML.style.setProperty('--vx',x+'px');HTML.style.setProperty('--vy',y+'px');HTML.classList.add('a30-vtt');
  const vt=D.startViewTransition(apply);vt.finished.finally(()=>HTML.classList.remove('a30-vtt'))}

/* ---------- tamanho da tela: celular, iPad em pé, deitado/computador ---------- */
function layout(first){const w=innerWidth,h=innerHeight;const c=w<600?'S':(w>=900&&w>h*1.05)?'L':'P';const sh=c==='L'&&h<760;const k=c+(sh?' short':'');if(k===A.cls)return;
  const apply=()=>{root.classList.remove('S','P','L','short');root.classList.add(c);if(sh)root.classList.add('short');A.cls=k;lens.dataset.k='';build()};
  if(first||RM()||!D.startViewTransition||!A.cls||A.cls.split(' ')[0]===c){apply();return}
  root.classList.add('vtn');const vt=D.startViewTransition(apply);vt.finished.finally(()=>root.classList.remove('vtn'))}
let rzT=null;addEventListener('resize',()=>{clearTimeout(rzT);rzT=setTimeout(()=>{layout();placeLens();placePill()},120)});

/* ---------- ligar no núcleo ---------- */
function mount(){if(D.getElementById('a30host'))return;if(window.capiDesktop)root.classList.add('dsk');D.body.appendChild(host);D.body.appendChild(backBtn);HTML.classList.add('a30');layout(true);titleBar();
  try{if(typeof view!=='undefined'&&view!==LEG[A.tab])setView(LEG[A.tab])}catch(e){}
  setInterval(()=>{if(!D.hidden){upd();if(A.pop==='snd')updPop()}},1000)}
{const _r=render;render=function(){const o=_r.apply(this,arguments);if(host.isConnected)upd();return o}}
/* o timer gigante antigo e o zen não abrem por cima da tela nova */
try{if(typeof zenOpen==='function'){const _z=zenOpen;zenOpen=function(){if(HTML.classList.contains('a30-legacy'))return _z.apply(this,arguments)}}}catch(e){}
try{if(typeof tmaxSet==='function'){const _m=tmaxSet;tmaxSet=function(on){if(on&&!HTML.classList.contains('a30-legacy'))return;return _m.apply(this,arguments)}}}catch(e){}
/* voltar do Android: fecha o que estiver aberto, depois volta para o timer */
if(window.CapiAndroid){const _b=window.__capiBack;window.__capiBack=function(){if(HTML.classList.contains('a30-legacy')){leaveLegacy();return true}
  if(A.sheet){closeSheet();return true}if(A.pop){closePop();return true}if(A.q){A.q='';$a('[data-q]').value='';$a('.srch').classList.remove('open');updTasks();return true}
  if(A.tab!=='timer'){go('timer');return true}return false}}
try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>setTimeout(upd,60))}catch(e){}
if(D.body)mount();else D.addEventListener('DOMContentLoaded',mount);
window.__a30={go,upd,A,B,SND,tst,build,openSheet,sToggle,todayLists,phInfo};
})();
