/* =====================================================================
   v21 · mostrador de relógio, modo Flow, gamificação calma, tema claro
   ===================================================================== */

/* ---------- tema claro como padrão (uma vez; depois vale o que você escolher) ---------- */
try{if(!lsGet('g21light',false)){lsSet('g21light',true);if(lsGet('theme','auto')==='auto'){theme='light';lsSet('theme','light');applyTheme();typeof gThemeLbl==='function'&&gThemeLbl()}}}catch(e){}

/* ---------- mostrador: um relógio de 60 minutos ----------
   o setor azul é o tempo que falta (como um timer de cozinha); no Flow ele cresce com o tempo corrido.
   a bolinha de fora é o ponteiro dos segundos: o relógio está vivo enquanto roda. */
const G21={built:false};
function g21Build(){const rb=document.querySelector('.ring-box');if(!rb||document.getElementById('g21Dial'))return;const ns='http://www.w3.org/2000/svg';
  const sv=document.createElementNS(ns,'svg');sv.id='g21Dial';sv.setAttribute('viewBox','-50 -50 100 100');sv.setAttribute('aria-hidden','true');
  let h='<circle class="d-face" r="49"/>';
  h+='<path class="d-sector" d=""/><path class="d-arc" d=""/>';
  h+='<g class="d-ticks">';for(let i=0;i<12;i++){const a=i*Math.PI/6,r1=i%3===0?43.2:44.4,r2=46.6;
    h+='<line'+(i%3===0?' class="mj"':'')+' x1="'+(r1*Math.sin(a)).toFixed(2)+'" y1="'+(-r1*Math.cos(a)).toFixed(2)+'" x2="'+(r2*Math.sin(a)).toFixed(2)+'" y2="'+(-r2*Math.cos(a)).toFixed(2)+'"/>'}h+='</g>';
  h+='<g class="d-hand"><circle cy="-41" r="2.1"/></g>';
  h+='<g class="d-sec"></g>';
  sv.innerHTML=h;rb.prepend(sv);G21.built=true}
function g21Arc(r,deg){if(deg>=359.9)return 'M0,'+(-r)+' A'+r+','+r+' 0 1 1 0,'+r+' A'+r+','+r+' 0 1 1 0,'+(-r);if(deg<=0.05)return '';
  const a=deg*Math.PI/180,x=(r*Math.sin(a)).toFixed(3),y=(-r*Math.cos(a)).toFixed(3);return 'M0,'+(-r)+' A'+r+','+r+' 0 '+(deg>180?1:0)+' 1 '+x+','+y}
function g21Set(frac,running,secMs){g21Build();const sv=document.getElementById('g21Dial');if(!sv)return;const deg=Math.max(0,Math.min(1,frac))*360;
  const ar=g21Arc(41,deg);sv.querySelector('.d-arc').setAttribute('d',ar);sv.querySelector('.d-sector').setAttribute('d',ar?(deg>=359.9?ar:ar+' L0,0 Z'):'');
  sv.querySelector('.d-hand').setAttribute('transform','rotate('+deg.toFixed(2)+')');
  const sc=sv.querySelector('.d-sec');const sd=0;
  // o ponteiro dos segundos anda suave: a transição de 1 s leva de um segundo ao próximo (e não volta girando no 60)
  if(G21.lastSec!=null&&sd<G21.lastSec-1){sc.style.transition='none';sc.setAttribute('transform','rotate('+(sd-6)+')');void sc.getBoundingClientRect();sc.style.transition=''}
  G21.lastSec=sd;sc.setAttribute('transform','rotate('+sd.toFixed(1)+')');sv.classList.toggle('run',!!running);
}
function g21FromT(){if(!T)return;const r=Math.max(0,remaining());g21Set(T.duration?r/T.duration:0,T.running,T.running?(T.duration-r):0)}

/* ---------- modo Flow: cronômetro contínuo ----------
   você dá play e só para quando decidir. A cada 50 min corridos conta 1 foco (meta do dia, XP, sequência);
   o que sobra no fim entra como minutos de foco. Trocar de tarefa não para o relógio. */
const FLB=50*60000,FLN=90*60000;
let FL=Object.assign({on:false,running:false,act:0,last:0,blk:0,led:{},nudged:0,since:0,tasks:{}},lsGet('g21flow',{}));
function flSave(){lsSet('g21flow',FL)}
function flCur(){return T&&T.taskId&&tasks[T.taskId]&&!doneNow(tasks[T.taskId])?T.taskId:null}
function flTick(){if(!FL.running)return;const n=now();let d=n-(FL.last||n);FL.last=n;if(d<=0)return;d=Math.min(d,5*60000);
  const id=flCur()||'_';FL.act+=d;FL.blk+=d;FL.led[id]=(FL.led[id]||0)+d;FL.tasks[id]=(FL.tasks[id]||0)+d;
  if(FL.blk>=FLB){// fechou um bloco de 50 min: vira 1 foco completo, da tarefa em que você mais trabalhou nele
    let best='_',bm=-1;for(const [k,v] of Object.entries(FL.led))if(v>bm){bm=v;best=k}
    logSession('fl'+n.toString(36),50,best==='_'?null:best,n,true);FL.blk-=FLB;FL.led={[id]:FL.blk};flGong()}
  if(FL.act>=(FL.nudged+1)*FLN){FL.nudged++;flNudge()}
  flSave()}
function flGong(){try{if(!actx)unlockAudio();const a=actx;if(!a)return;const t=a.currentTime+.02;[523.25,783.99].forEach((f,i)=>{const o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.value=f;
  g.gain.setValueAtTime(0,t+i*.18);g.gain.linearRampToValueAtTime(.07,t+i*.18+.02);g.gain.exponentialRampToValueAtTime(.0006,t+i*.18+1.6);o.connect(g).connect(a.destination);o.start(t+i*.18);o.stop(t+i*.18+1.7)})}catch(e){}
  try{navigator.vibrate&&navigator.vibrate(20)}catch(e){}toast('Mais 50 min de foco contados. Siga no seu ritmo.')}
function flNudge(){flGong();toast(Math.round(FL.act/60000)+' min em flow. O cérebro rende em ciclos de ~90 min: uma pausa de 15–20 min agora recarrega a atenção.')}
function flStart(){if(T&&T.running)pause();unlockAudio();FL.running=true;FL.last=now();if(!FL.since)FL.since=now();flSave();try{wake(true)}catch(e){}flRender();flLoop()}
function flPause(){flTick();FL.running=false;flSave();try{wake(false)}catch(e){}flRender()}
function flStop(){flTick();const was=FL.act;if(was<60000&&!FL.running&&!was){return}
  FL.running=false;const n=now();let logged=0;
  for(const [k,v] of Object.entries(FL.led)){const m=Math.round(v/60000);if(m>=1){logSession('fp'+n.toString(36)+k.slice(-3),m,k==='_'?null:k,n,false);logged+=m}}
  const tk=Object.keys(FL.tasks).filter(k=>k!=='_'&&FL.tasks[k]>=60000).length;
  const sum={min:Math.round(was/60000),focos:Math.floor(was/FLB),tasks:tk};
  FL=Object.assign(FL,{running:false,act:0,last:0,blk:0,led:{},nudged:0,since:0,tasks:{}});flSave();try{wake(false)}catch(e){}flRender();
  if(sum.min>=1)flSummary(sum)}
function flSummary(s){const o=gEl('div','g21-sum');o.setAttribute('role','dialog');
  o.innerHTML='<div class="g21-card"><div class="g-eyebrow">Flow encerrado</div><div class="g21-big">'+fmtMin(s.min)+'</div><p>'+(s.focos?s.focos+(s.focos>1?' focos completos':' foco completo')+' · ':'')+(s.tasks?s.tasks+(s.tasks>1?' tarefas trabalhadas':' tarefa trabalhada'):'tempo de foco salvo')+'</p><button type="button" class="g-btn">Fechar</button></div>';
  o.onclick=e=>{if(e.target===o||e.target.closest('button')){o.classList.add('out');setTimeout(()=>o.remove(),300)}};document.body.appendChild(o)}
function flNext(){const ids=sortedOpen().filter(i=>i!==flCur());if(!ids.length){toast('Não há outra tarefa aberta.');return}flTick();putTimer({...T,taskId:ids[0]});toast('Agora: '+tasks[ids[0]].title)}
let flIv=null;function flLoop(){clearInterval(flIv);if(FL.on)flIv=setInterval(()=>{flTick();flRender()},250)}
function flRender(){if(!FL.on)return;const te=document.getElementById('time');if(!te)return;
  const a=FL.act+(FL.running?Math.min(5*60000,now()-(FL.last||now())):0),s=Math.floor(a/1000),h=Math.floor(s/3600),txt=(h?h+':'+pad(Math.floor(s/60)%60):pad(Math.floor(s/60)))+':'+pad(s%60);
  te.classList.toggle('long-t',h>0);if(te.dataset.t!==txt){const prev=te.dataset.t||'';te.dataset.t=txt;te.innerHTML=txt.replace(/\d/g,'<span class="d">$&</span>').replace(/:/g,'<span class="c">:</span>');
    if(prev.length===txt.length){const ds=te.querySelectorAll('.d');let k=0;for(let i=0;i<txt.length;i++){if(txt[i]===':')continue;if(txt[i]!==prev[i]&&ds[k])ds[k].classList.add('roll');k++}}}
  g21Set((FL.blk+(FL.running?Math.min(5*60000,now()-(FL.last||now())):0))/FLB,FL.running,a);
  const left=Math.ceil((FLB-(FL.blk+(FL.running?Math.min(5*60000,now()-(FL.last||now())):0)))/60000);
  const cy=document.getElementById('cycle');if(cy)cy.textContent=a<1000&&!FL.running?'Dê play e só pare quando quiser':'próximo foco em '+Math.max(1,left)+' min';
  const ml=document.getElementById('modeLbl');if(ml)ml.textContent='Flow';
  document.body.classList.toggle('running',FL.running);document.body.dataset.mode='focus';
  document.title=FL.running?txt+' · Flow':'CapiFoco'}

/* troca Pomodoro ↔ Flow */
function flMode(on){if(on===FL.on)return;
  if(!on&&FL.act>=60000){toast('Encerre o flow (botão ■) para salvar antes de trocar.');return}
  if(on&&T&&T.running){toast('Pause o pomodoro antes de entrar no Flow.');return}
  FL.on=on;if(!on){FL.running=false;clearInterval(flIv)}flSave();document.body.classList.toggle('flow',on);g21ModeUI();
  if(on){flRender();flLoop()}else{try{renderTime()}catch(e){}render()}}
function g21ModeUI(){const tm=document.querySelector('.panel.timer');if(!tm)return;let m=document.getElementById('g21Mode');
  if(!m){m=gEl('div','g21-mode');m.id='g21Mode';m.setAttribute('role','tablist');m.innerHTML='<span class="g21-ind"></span><button type="button" role="tab" data-fm="0">Pomodoro</button><button type="button" role="tab" data-fm="1">Flow</button>';
    m.onclick=e=>{const b=e.target.closest('[data-fm]');if(b)flMode(b.dataset.fm==='1')};const rb=tm.querySelector('.ring-box');rb.parentNode.insertBefore(m,rb)}
  m.querySelectorAll('[data-fm]').forEach(b=>b.setAttribute('aria-selected',String((b.dataset.fm==='1')===FL.on)));
  requestAnimationFrame(()=>{const on=m.querySelector('[aria-selected="true"]'),ind=m.querySelector('.g21-ind');if(on&&ind){ind.style.width=on.offsetWidth+'px';ind.style.transform='translateX('+on.offsetLeft+'px)'}});
  document.body.classList.toggle('flow',FL.on);
  // botões ganham o sentido do Flow: ■ encerra e salva, ⏭ passa para a próxima tarefa sem parar o relógio
  const rs=document.getElementById('reset'),sk=document.getElementById('skip');
  if(rs){rs.title=FL.on?'Encerrar e salvar o flow':'Reiniciar';rs.setAttribute('aria-label',rs.title)}
  if(sk){sk.title=FL.on?'Próxima tarefa (o relógio continua)':'Próxima tarefa';sk.setAttribute('aria-label',sk.title)}}
// no Flow, os três botões do timer são do Flow
document.addEventListener('click',e=>{if(!FL.on)return;const b=e.target.closest&&e.target.closest('#toggle,#reset,#skip');if(!b)return;e.preventDefault();e.stopImmediatePropagation();
  if(b.id==='toggle')FL.running?flPause():flStart();else if(b.id==='reset')flStop();else flNext()},true);
document.addEventListener('keydown',e=>{if(!FL.on||e.code!=='Space'||/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName||''))return;
  if(view!=='foco')return;e.preventDefault();e.stopImmediatePropagation();FL.running?flPause():flStart()},true);
{const _rt=renderTime;renderTime=function(){if(FL.on){flRender();return}_rt.apply(this,arguments);try{g21FromT()}catch(e){}}}
{const _r=render;render=function(){const o=_r.apply(this,arguments);try{g21ModeUI();if(FL.on)flRender();else g21FromT();g21Distract()}catch(e){}return o}}

/* ---------- anotar distração sem sair do foco (efeito Zeigarnik: tirou da cabeça, a atenção volta) ---------- */
function g21Distract(){const tm=document.querySelector('.panel.timer');if(!tm||document.getElementById('g21Dz'))return;
  const w=gEl('div','g21-dz');w.id='g21Dz';w.innerHTML='<button type="button" class="g21-dzb" aria-expanded="false" title="Anotar distração (vai para as Notas)" aria-label="Anotar distração"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button><form hidden><input type="text" maxlength="200" placeholder="O que passou pela cabeça? Enter guarda nas Notas"></form>';
  const b=w.querySelector('button'),f=w.querySelector('form'),i=w.querySelector('input');
  b.onclick=()=>{const o=f.hidden;f.hidden=!o;b.setAttribute('aria-expanded',String(o));w.classList.toggle('open',o);if(o)setTimeout(()=>i.focus(),50)};
  f.onsubmit=e=>{e.preventDefault();const v=i.value.trim();if(!v)return;const id='n'+Date.now().toString(36);try{colPut('notes',id,{txt:'Distração: '+v,at:Date.now(),upd:Date.now(),pin:false})}catch(_){}
    i.value='';f.hidden=true;w.classList.remove('open');b.setAttribute('aria-expanded','false');toast('Anotado nas Notas. De volta ao foco.')};
  i.onkeydown=e=>{if(e.key==='Escape'){f.hidden=true;w.classList.remove('open')}};
  let row=document.getElementById('g21Meta');if(!row){row=gEl('div','g21-meta');row.id='g21Meta';const ctl=tm.querySelector('.controls');ctl.after(row)}
  const cur=document.getElementById('current'),nz=document.getElementById('noiseBox');if(cur)row.appendChild(cur);row.appendChild(w);if(nz)row.appendChild(nz)}

/* ---------- gamificação calma: progresso visível e sons suaves, sem confete nem fogos ---------- */
gConfetti=function(){};
gChime=function(kind){if(!G18.sfx)return;try{if(!actx)unlockAudio();const a=actx;if(!a)return;const t0=a.currentTime+.01;const notes=kind==='quest'?[587.33,880]:kind==='focus'?[523.25,659.25]:[659.25];
  notes.forEach((f,i)=>{const o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,t0+i*.14);g.gain.linearRampToValueAtTime(.05,t0+i*.14+.03);g.gain.exponentialRampToValueAtTime(.0005,t0+i*.14+1.2);o.connect(g).connect(a.destination);o.start(t0+i*.14);o.stop(t0+i*.14+1.3)})}catch(e){}};
gCelebrate=function(kind,xp){gChime(kind);try{navigator.vibrate&&navigator.vibrate(12)}catch(e){}const b=document.getElementById('gLvl');if(b){b.classList.remove('g21-glow');void b.offsetWidth;b.classList.add('g21-glow')}gGame()};
gLevelUp=function(n){gChime('quest');toast('Nível '+n+' · '+(G_RANK[Math.min(G_RANK.length-1,Math.floor((n-1)/2))]||'')+'. Constância vira identidade.')};

/* início */
setTimeout(()=>{try{g21Build();g21ModeUI();g21Distract();if(FL.on){flRender();flLoop()}else g21FromT()}catch(e){console.warn(e)}},60);

/* ---------- telas grandes (1440p, 4K, monitor vertical): tudo cresce junto, sem sobrar vazio ---------- */
function g21Zoom(){const w=innerWidth,h=innerHeight;
  const z=Math.max(1,Math.min(1.45,Math.max(Math.min(w/1600,h/1000),Math.min(w/1100,h/1750))));
  const zs=z<1.04?'':z.toFixed(3);if(document.documentElement.style.zoom!==zs){document.documentElement.style.zoom=zs;try{gInd()}catch(e){}}}
addEventListener('resize',()=>{clearTimeout(G21.zt);G21.zt=setTimeout(g21Zoom,120)});g21Zoom();

/* ---------- programa do Windows: Flow na bandeja/mini/barra de tarefas, comandos das notificações e da lista de atalhos ---------- */
function flIdle(sec){if(!FL.on)return;flTick();const ms=Math.min(sec*1000,FL.act),id=flCur()||'_';
  if(ms>0){FL.act-=ms;FL.blk=Math.max(0,FL.blk-ms);FL.led[id]=Math.max(0,(FL.led[id]||0)-ms);FL.tasks[id]=Math.max(0,(FL.tasks[id]||0)-ms)}
  flPause();toast(sec>=60?'Pausei o Flow: você ficou '+Math.round(sec/60)+' min longe do computador. Esse tempo não contou.':'Pausei o Flow: o computador foi bloqueado.')}
if(window.capiDesktop){
  if(window.capiDesktop.mica)document.documentElement.classList.add('mica');
  let dfKey='',dfAt=0;
  const _ds=desktopSync;desktopSync=function(force){if(!FL.on)return _ds(force);try{
    const id=flCur(),el=FL.act+(FL.running?Math.min(5*60000,now()-(FL.last||now())):0),k=[FL.running,id||''].join('|'),t=Date.now();
    if(!force&&k===dfKey&&t-dfAt<5000)return;dfKey=k;dfAt=t;
    window.capiDesktop.update({mode:'focus',label:'Flow',running:!!FL.running,left:el,duration:FLB,task:id?tasks[id].title:'',color:'#007D5A',up:true})}catch(e){}};
  window.capiDesktop.onCommand(c=>{try{
    if(c==='flow'){setView('foco');flMode(true);if(FL.on&&!FL.running)flStart()}
    else if(c==='pomodoro'){setView('foco');flMode(false)}
    else if(c==='breath'){setView('respirar')}
    else if(c==='start'){if(FL.on){if(!FL.running)flStart()}else if(T&&!T.running)start()}
    else if(c==='plus5'){if(T&&!FL.on){if(T.running)putTimer({...T,endsAt:T.endsAt+300000,duration:T.duration+300000});else putTimer({...T,remaining:T.remaining+300000,duration:T.duration+300000});toast('+5 min')}}
    else if(FL.on){if(c==='toggle')FL.running?flPause():flStart();else if(c==='skip')flNext();else if(c==='stop')flStop();else if(c==='done'){const id=flCur();if(id)toggleDone(id)}else if(/^idle\d+$/.test(c))flIdle(+c.slice(4))}
    desktopSync(true)}catch(e){}})}

/* atalhos do ícone (Android, Windows e iPad): ?cmd=flow | breath | task */
setTimeout(()=>{try{const c=new URLSearchParams(location.search).get('cmd');if(!c)return;history.replaceState(null,'',location.pathname);
  if(c==='flow'){setView('foco');flMode(true)}else if(c==='breath')setView('respirar');else if(c==='task'){setView('tarefas');setTimeout(()=>{const f=$('#addForm');if(f&&f.classList.contains('closed'))$('#addToggle').click();const i=$('#newTitle');i&&i.focus()},200)}}catch(e){}},900);

/* ---------- app do celular (Android): notificação com o tempo, bloco rápido, widget, voltar, vibração ---------- */
function g22State(){if(FL.on){const id=flCur(),el=FL.act+(FL.running?Math.min(5*60000,now()-(FL.last||now())):0);
    return {mode:'focus',label:'Flow',running:!!FL.running,left:el,duration:FLB,task:id?tasks[id].title:'',up:true}}
  if(!T)return null;const cur=T.taskId&&tasks[T.taskId];
  return {mode:T.mode,label:MODES[T.mode],running:!!T.running,left:Math.max(0,remaining()),duration:T.duration,task:cur?cur.title:'',up:false}}
function g22Cmd(c){try{
  if(c==='tick'){try{tick()}catch(e){}return}
  if(c==='flow'){setView('foco');flMode(true);if(FL.on&&!FL.running)flStart();return}
  if(c==='pomodoro'){setView('foco');flMode(false);return}
  if(c==='breath'){setView('respirar');return}
  if(c==='task'){setView('tarefas');setTimeout(()=>{const f=$('#addForm');if(f&&f.classList.contains('closed'))$('#addToggle').click();const i=$('#newTitle');i&&i.focus()},200);return}
  if(c==='start'){if(FL.on){if(!FL.running)flStart()}else if(T&&!T.running)start();return}
  if(FL.on){if(c==='toggle')FL.running?flPause():flStart();else if(c==='skip')flNext();else if(c==='stop')flStop();else if(c==='done'){const id=flCur();if(id)toggleDone(id)}return}
  if(!T)return;if(c==='toggle')T.running?pause():start();else if(c==='skip'){const b=$('#skip');if(b&&!b.hidden)b.click()}else if(c==='done')completeCurrent()}catch(e){console.warn(e)}finally{setTimeout(()=>g22Sync(true),60)}}
let g22Key='',g22At=0;
function g22Sync(force){if(!window.CapiAndroid)return;try{const s=g22State();if(!s)return;const k=[s.mode,s.running,s.up,s.task,s.duration,FL.on].join('|'),t=Date.now();
  if(!force&&k===g22Key&&t-g22At<20000)return;g22Key=k;g22At=t;window.CapiAndroid.update(JSON.stringify(s));
  window.CapiAndroid.keepScreen(!!s.running&&s.mode==='focus'&&view==='foco')}catch(e){}}
if(window.CapiAndroid){document.documentElement.classList.add('android');window.__capiCmd=g22Cmd;
  // voltar do Android: fecha o que estiver aberto; nas telas, volta para o timer
  window.__capiBack=function(){const sh=document.querySelector('.st2:not([hidden]),.sheet:not([hidden]),.g21-sum');
    if(sh){const x=sh.querySelector('[data-close],.sheet-x,.x,button.g-btn');if(sh.classList.contains('g21-sum')){sh.remove();return true}if(x){x.click();return true}}
    const first=GUIDES[G18.guide].subs[0][0];if(view!==first){setView(first);return true}if(G18.guide!=='foco'){setView('foco');return true}return false};
  setInterval(()=>g22Sync(false),1000);
  {const _r=render;render=function(){const o=_r.apply(this,arguments);g22Sync(false);return o}}
  document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('.check,.g-ntc,#toggle'))try{window.CapiAndroid.haptic('tick')}catch(_){}},true);
  setTimeout(()=>g22Sync(true),1500)}
// no Windows os mesmos comandos extras (Flow, respirar, nova tarefa) já passam pelo onCommand de cima
