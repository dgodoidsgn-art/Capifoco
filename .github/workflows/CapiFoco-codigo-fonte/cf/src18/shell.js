/* ===================== v18: três guias (Foco · Saúde · Alma), vidro, gamificação ===================== */
document.documentElement.classList.add('g18');
const G18={guide:'foco',last:{},sfx:lsGet('g18sfx',true)!==false,t0:Date.now()};
{const th=lsGet('theme','auto');if(th!=='auto'&&THEMES.includes(th)){theme=th;applyTheme()}}
const GUIDES={
  foco:{n:'Foco',subs:[['foco','Timer'],['tarefas','Tarefas'],['notas','Notas'],['relatorio','Relatório']]},
  saude:{n:'Saúde',subs:[['corpo','Corpo'],['respirar','Respirar'],['treino','Musculação'],['corrida','Corrida']]},
  alma:{n:'Alma',subs:[['alma','Hoje'],['fase','Nova fase'],['reflexoes','Reflexões']]}};
const V2G={};Object.entries(GUIDES).forEach(([g,o])=>o.subs.forEach(([v])=>V2G[v]=g));
['notas','corpo','meditar','treino','corrida','alma','reflexoes'].forEach(v=>{if(!VIEWS.includes(v))VIEWS.push(v)});
const SVG=(d,w)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(w||2)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
const IC={gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  auto:'<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor"/>',plus:'<path d="M12 5v14M5 12h14"/>',
  fire:'<path d="M12.6 2.5c.4 3-1.4 4.6-2.9 6.2C8.2 10.3 7 11.8 7 14.2a5 5 0 0 0 10 0c0-1.9-.8-3.3-1.7-4.4-.2 1.3-.9 2.2-1.9 2.6.6-3.5-.2-7.3-.8-9.9z" fill="currentColor" stroke="none"/>',
  bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="currentColor" stroke="none"/>',pin:'<path d="M12 17v5M9 3h6l-1 6 4 3v2H6v-2l4-3z"/>',
  trash:'<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',task:'<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  play:'<path d="M7 4v16l13-8z" fill="currentColor" stroke="none"/>',search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'};
const gEl=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};

/* ---------- coleções novas (notas, alma, meditação…): nuvem quando logado, aparelho quando não ---------- */
const COL={};
function colInit(name,cb){if(COL[name])return COL[name];const c=COL[name]={data:lsGet('col:'+name,{}),cloud:false,cbs:[]};if(cb)c.cbs.push(cb);return c}
function colOn(name,cb){colInit(name).cbs.push(cb)}
function colEmit(name){(COL[name].cbs||[]).forEach(f=>{try{f(COL[name].data)}catch(e){console.warn(e)}})}
function colRef(name){return db.doc('data/users/'+uid+'/app').collection(name)}
function colCloud(){Object.keys(COL).forEach(n=>{const c=COL[n];if(c.cloud||!db||!uid||store!=='cloud')return;c.cloud=true;
  try{colRef(n).onSnapshot(q=>{const o={};q.docs.forEach(d=>o[d.id]=d.data()||{});c.data=o;colEmit(n)},()=>{})}catch(e){console.warn(e)}})}
setInterval(colCloud,1500);
function colPut(name,id,obj){const c=colInit(name);c.data={...c.data,[id]:obj};colEmit(name);
  if(c.cloud){serial(name+':'+id,()=>colRef(name).doc(id).set(clone(obj)))}else lsSet('col:'+name,c.data)}
function colDel(name,id){const c=colInit(name);const d={...c.data};delete d[id];c.data=d;colEmit(name);
  if(c.cloud){serial(name+':'+id,()=>colRef(name).doc(id).delete())}else lsSet('col:'+name,c.data)}

/* ---------- casca: barra lateral, topo com sub-abas, barra inferior ---------- */
function gShell(){
  const wrap=document.querySelector('.wrap');if(!wrap||$('#gSide'))return;
  const side=gEl('aside');side.id='gSide';side.setAttribute('aria-label','Guias');
  side.innerHTML='<div class="g-brand"><span class="g-mark"><img src="icon-branco.svg" alt=""></span><b>CapiFoco</b></div>';
  const nav=gEl('nav','g-guides');nav.style.cssText='display:flex;flex-direction:column;gap:6px';
  Object.entries(GUIDES).forEach(([g,o])=>{const b=gEl('button','g-guide');b.type='button';b.dataset.g=g;b.innerHTML='<span></span><em class="g-dot"></em>';b.firstChild.textContent=o.n;b.onclick=()=>gGo(g);nav.appendChild(b)});
  side.appendChild(nav);side.appendChild(gEl('div','g-spacer'));
  const lv=gEl('div','g-lvbub');lv.id='gLvl';side.appendChild(lv);
  const low=gEl('div','g-low');side.appendChild(low);
  const th=gEl('button','g-sidebtn');th.type='button';th.id='gTheme';th.onclick=()=>{$('#themeBtn').click();gThemeLbl()};low.appendChild(th);
  const st=gEl('button','g-sidebtn');st.type='button';st.id='gSet';st.innerHTML=SVG(IC.gear)+'<span></span>';st.onclick=gOpenSettings;low.appendChild(st);
  document.body.appendChild(side);
  const top=gEl('div');top.id='gTop';top.innerHTML='<div class="g-subs" role="tablist"><span class="g-ind"></span></div><div class="g-game" id="gGame"></div>';
  const sb=gEl('button','g-icbtn');sb.type='button';sb.id='gSetTop';sb.setAttribute('aria-label','Ajustes');sb.innerHTML=SVG(IC.gear);sb.onclick=gOpenSettings;top.appendChild(sb);
  const hd=wrap.querySelector(':scope>header');if(hd)hd.style.setProperty('display','none','important');hd?hd.after(top):wrap.prepend(top);
  const bot=gEl('nav');bot.id='gBottom';bot.setAttribute('aria-label','Guias');
  Object.entries(GUIDES).forEach(([g,o],i)=>{if(i===2){const f=gEl('button','g-fab');f.type='button';f.setAttribute('aria-label','Adicionar');f.innerHTML=SVG(IC.plus,2.4);f.onclick=gFab;bot.appendChild(f)}
    const b=gEl('button','g-guide',o.n);b.type='button';b.dataset.g=g;b.onclick=()=>gGo(g);bot.appendChild(b)});
  document.body.appendChild(bot);
  addEventListener('scroll',()=>document.documentElement.classList.toggle('g-scrolled',scrollY>8),{passive:true});
  addEventListener('resize',gInd);gThemeLbl()}
function gThemeLbl(){const b=$('#gTheme');if(!b)return;const t=lsGet('theme','auto');b.innerHTML=SVG(t==='dark'?IC.moon:t==='light'?IC.sun:IC.auto)+'<span>Tema</span>';b.title=({auto:'Tema automático (segue o aparelho)',light:'Tema claro',dark:'Tema escuro'}[t]||'Tema automático')}
function gGo(g){const last=lsGet('g18v:'+g,GUIDES[g].subs[0][0]);setView(V2G[last]===g?last:GUIDES[g].subs[0][0])}
function gSync(){const v=view,g=V2G[v]||'foco';G18.guide=g;lsSet('g18v:'+g,v);document.body.dataset.guide=g;
  document.querySelectorAll('.g-guide').forEach(b=>{if(b.dataset.g===g)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  const subs=document.querySelector('#gTop .g-subs');if(subs&&subs.dataset.g!==g){subs.dataset.g=g;subs.querySelectorAll('button').forEach(b=>b.remove());
    GUIDES[g].subs.forEach(([sv,n])=>{const b=gEl('button',null,n);b.type='button';b.setAttribute('role','tab');b.dataset.v=sv;b.onclick=()=>setView(sv);subs.appendChild(b)})}
  if(subs)subs.querySelectorAll('button').forEach(b=>b.setAttribute('aria-selected',b.dataset.v===v));
  const sl=$('#gSet span');if(sl){sl.textContent='Ajustes';sl.parentNode.title='Ajustes de '+GUIDES[g].n}
  requestAnimationFrame(gInd);gGame()}
function gInd(){const subs=document.querySelector('#gTop .g-subs');if(!subs)return;const on=subs.querySelector('button[aria-selected="true"]'),ind=subs.querySelector('.g-ind');if(!on||!ind)return;
  ind.style.width=on.offsetWidth+'px';ind.style.transform='translateX('+on.offsetLeft+'px)';if(subs.scrollWidth>subs.clientWidth){try{subs.scrollTo({left:on.offsetLeft-(subs.clientWidth-on.offsetWidth)/2,behavior:'smooth'})}catch(e){}}}
function gFab(){const g=G18.guide;
  if(g==='foco'){if(view==='notas'){const t=$('#nNew');t&&t.focus();return}setView('tarefas');setTimeout(()=>{const f=$('#addForm');if(f&&f.classList.contains('closed'))$('#addToggle').click();const i=$('#newTitle');i&&i.focus()},60)}
  else if(g==='saude'){setView(view==='corrida'?'corrida':'treino')}
  else{setView('alma');setTimeout(()=>{const t=$('#aRefl');t&&t.focus()},80)}}

/* ---------- novas seções (telas) ---------- */
function gSection(v,label){let s=document.querySelector('section[data-v="'+v+'"]');if(s)return s;s=gEl('section','report g-view');s.dataset.v=v;s.setAttribute('aria-label',label);
  const host=$('#report').parentNode;host.appendChild(s);return s}
(function gViewCss(){const st=document.createElement('style');let css='';const NEW=['notas','corpo','meditar','treino','corrida','alma','reflexoes'];
  const IDS=['statsPanel','streakPanel','logPanel','roomPanel','tasksPanel','gNow','breath','report','capyPanel'];
  VIEWS.forEach(v=>{if(NEW.includes(v))css+='html.g18 body[data-view="'+v+'"] .wrap>.grid>.col,html.g18 body[data-view="'+v+'"] .wrap section[data-v]:not([data-v="'+v+'"]),'+IDS.map(i=>'html.g18 body[data-view="'+v+'"] #'+i).join(',')+'{display:none!important}';else css+='body[data-view="'+v+'"] section.g-view{display:none!important}'});
  st.textContent=css;document.head.appendChild(st)})();

/* ---------- gamificação: XP, nível, sequência, combo, metas do dia ---------- */
const XP_LVL=120;
function goalN(k){return Math.max(1,Math.round(goalOf(k||todayK())/50))}
function fullOf(k){return Object.values((days[k]||{}).sessions||{}).filter(x=>x.full!==false)}
function gStats(){const tk=todayK(),ss=fullOf(tk).sort((a,b)=>(a.at||0)-(b.at||0)),tot=goalN(tk);
  let xp=0,best=0,bestK=null;
  for(const [k,d] of Object.entries(days)){const all=Object.values(d.sessions||{});const m=all.reduce((a,s)=>a+(s.min||0),0);const f=all.filter(s=>s.full!==false).length;
    xp+=Math.round(m)+f*10+(f>=goalN(k)?150:0);if(k!==tk&&m>best){best=m;bestK=k}}
  let doneToday=0;for(const t of Object.values(tasks)){if(isRep(t)){const n=Object.values(t.doneDays||{}).filter(Boolean).length;xp+=n*25;if((t.doneDays||{})[tk])doneToday++}
    else if(t.done){xp+=25;if(t.doneAt&&dayKey(t.doneAt)===tk)doneToday++}}
  const lvl=Math.floor(Math.sqrt(xp/XP_LVL))+1,lo=XP_LVL*(lvl-1)**2,hi=XP_LVL*lvl**2;
  // sequência: dias seguidos com pelo menos 1 foco (domingo sem foco não quebra)
  let streak=0;{const d=new Date(now());d.setHours(12,0,0,0);if(!fullOf(dayKey(d)).length)d.setDate(d.getDate()-1);
    for(let i=0;i<800;i++){const k=dayKey(d);if(fullOf(k).length)streak++;else if(d.getDay()!==0)break;d.setDate(d.getDate()-1)}}
  // combo: focos seguidos hoje sem pausa longa demais entre eles
  let combo=ss.length?1:0;for(let i=1;i<ss.length;i++){const gap=((ss[i].at||0)-(ss[i].min||0)*6e4)-(ss[i-1].at||0);combo=gap<=40*6e4?combo+1:1}
  if(ss.length&&now()-(ss[ss.length-1].at||0)>70*6e4&&!(T&&T.running&&T.mode==='focus'))combo=0;
  const minToday=Object.values((days[tk]||{}).sessions||{}).reduce((a,s)=>a+(s.min||0),0);
  const sat=kToDate(tk).getDay()===6,morning=ss.filter(s=>new Date(s.at||0).getHours()<13).length,mGoal=sat?3:5;
  let brToday=false;try{brToday=Object.values(typeof brHist!=='undefined'&&brHist?brHist:{}).some(r=>r&&r.at&&dayKey(r.at)===tk)}catch(e){}
  const quests=[
    {id:'manha',t:sat?'3 focos antes das 13h':'Manhã completa: 5 focos',sub:morning+' de '+mGoal,p:Math.min(1,morning/mGoal),xp:80},
    {id:'tarefas',t:'Concluir 3 tarefas',sub:doneToday+' de 3',p:Math.min(1,doneToday/3),xp:60},
    {id:'dia',t:'Meta do dia: '+tot+' focos',sub:ss.length+' de '+tot,p:Math.min(1,ss.length/tot),xp:150}];
  return {full:ss.length,tot,doneToday,xp,lvl,lo,hi,streak,combo,minToday,best,quests,running:!!(T&&T.running&&T.mode==='focus')}}
const G_RANK=['Começando','Aquecendo','Constante','Focado','Disciplinado','Imparável','Mestre do foco','Lenda'];
function gLvlBub(s){const b=$('#gLvl');if(!b)return;const pc=Math.round((s.xp-s.lo)/(s.hi-s.lo)*100);
  b.innerHTML='<div class="g-lvrow"><span class="g-av"><img src="icon-branco.svg" alt=""></span><div><small>Nível '+s.lvl+' · '+G_RANK[Math.min(G_RANK.length-1,Math.floor((s.lvl-1)/2))]+'</small><strong>'+s.xp.toLocaleString('pt-BR')+' XP</strong></div></div><div class="g-lvbar"><i style="width:'+pc+'%"></i></div>';
  b.title='Faltam '+(s.hi-s.xp)+' XP para o nível '+(s.lvl+1)}
function gGame(){try{gLvlBub(G18.st||gStats())}catch(e){}const box=$('#gGame');if(!box)return;const show=G18.guide==='foco';box.hidden=!show;if(!show)return;const s=gStats();G18.st=s;
  let segs='';for(let i=0;i<s.tot;i++)segs+='<i class="'+(i<s.full?'on':'')+(i===s.full&&s.running?' now':'')+'"></i>';
  box.innerHTML='<span class="g-pill" title="Focos de hoje"><span class="g-segs">'+segs+'</span>'+s.full+'/'+s.tot+'</span>'+
    (s.combo>=2?'<span class="g-pill" title="Focos seguidos"><span style="color:var(--warn)">'+SVG(IC.bolt)+'</span>×'+s.combo+'</span>':'')+
    '<span class="g-pill" title="Dias seguidos com foco"><span class="g-fire">'+SVG(IC.fire)+'</span>'+s.streak+'<small>dias</small></span>'+
    '<span class="g-pill g-lvl" title="'+s.xp+' XP · faltam '+(s.hi-s.xp)+' para o próximo nível">Nv '+s.lvl+'<span class="g-xpbar"><b style="width:'+Math.round((s.xp-s.lo)/(s.hi-s.lo)*100)+'%"></b></span></span>'}

/* comemora quando algo é concluído (comparando com o estado anterior) */
function gWatch(){const s=gStats();const L=G18.last;
  // só comemora depois que os dados carregaram (e nunca quando entram vários de uma vez, que é sincronização)
  if(L.ready&&Date.now()-G18.t0>6000&&s.full-L.full<=1&&s.doneToday-L.doneToday<=1){
    if(s.full>L.full)gCelebrate('focus',s.full*0+60,'Foco concluído');
    else if(s.doneToday>L.doneToday)gCelebrate('task',25,'Tarefa concluída');
    s.quests.forEach(q=>{if(q.p>=1&&!(L.q||{})[q.id]&&!lsGet('g18q:'+todayK()+':'+q.id,false)){lsSet('g18q:'+todayK()+':'+q.id,true);setTimeout(()=>{gCelebrate('quest',q.xp,'Meta concluída: '+q.t);toast('Meta concluída: '+q.t+' · +'+q.xp+' XP')},900)}});
    if(s.lvl>L.lvl)setTimeout(()=>gLevelUp(s.lvl),1400);
    if(s.minToday>s.best&&s.best>=60&&L.minToday<=s.best&&!lsGet('g18rec:'+todayK(),false)){lsSet('g18rec:'+todayK(),true);setTimeout(()=>{toast('Novo recorde: '+fmtMin(s.minToday)+' de foco num dia!');gCelebrate('quest',0,'')},2200)}}
  const q={};s.quests.forEach(x=>q[x.id]=x.p>=1);
  G18.last={ready:true,full:s.full,doneToday:s.doneToday,lvl:s.lvl,minToday:s.minToday,q}}
function gChime(kind){if(!G18.sfx)return;try{if(!actx)unlockAudio();const a=actx;if(!a)return;const t0=a.currentTime+.01;
  const notes=kind==='focus'?[784,988,1319]:kind==='quest'?[659,880,1175,1568]:[880,1175];
  notes.forEach((f,i)=>{const o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,t0+i*.09);g.gain.linearRampToValueAtTime(.12,t0+i*.09+.015);g.gain.exponentialRampToValueAtTime(.0008,t0+i*.09+.7);o.connect(g).connect(a.destination);o.start(t0+i*.09);o.stop(t0+i*.09+.75)})}catch(e){}}
function gConfetti(n){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;let c=$('#gFx');if(!c){c=document.createElement('canvas');c.id='gFx';document.body.appendChild(c)}
  const dpr=Math.min(2,devicePixelRatio||1),W=c.width=innerWidth*dpr,H=c.height=innerHeight*dpr,x=c.getContext('2d');
  const cs=getComputedStyle(document.documentElement),cols=[cs.getPropertyValue('--acc').trim()||'#24926C',cs.getPropertyValue('--acc2').trim()||'#009575','#71AB92','#FFD166','#5FD39A'];
  const P=[];for(let i=0;i<n;i++){const a=-Math.PI/2+(Math.random()-.5)*1.6,v=(8+Math.random()*10)*dpr;P.push({x:W/2+(Math.random()-.5)*W*.2,y:H*.62,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:(3+Math.random()*4)*dpr,c:cols[i%cols.length],rot:Math.random()*6,vr:(Math.random()-.5)*.3,sh:Math.random()<.5})}
  const t0=performance.now();(function f(t){const k=(t-t0)/1600;x.clearRect(0,0,W,H);if(k>=1){x.clearRect(0,0,W,H);return}
    P.forEach(p=>{p.vy+=.35*dpr;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.rot+=p.vr;x.save();x.globalAlpha=1-k*k;x.translate(p.x,p.y);x.rotate(p.rot);x.fillStyle=p.c;
      if(p.sh)x.fillRect(-p.r,-p.r/2,p.r*2,p.r);else{x.beginPath();x.arc(0,0,p.r*.7,0,7);x.fill()}x.restore()});requestAnimationFrame(f)})(t0)}
function gCelebrate(kind,xp,label){gChime(kind);try{navigator.vibrate&&navigator.vibrate(kind==='task'?25:[30,40,30])}catch(e){}
  if(!(kind==='task'&&T&&T.running&&T.mode==='focus'))gConfetti(kind==='task'?40:kind==='quest'?120:90);
  if(xp){const b=gEl('div','g-xp','+'+xp+' XP');const r=($('#gGame .g-lvl')||$('#gTop')).getBoundingClientRect();b.style.left=(r.left+r.width/2)+'px';b.style.top=(r.bottom+10)+'px';document.body.appendChild(b);setTimeout(()=>b.remove(),1600)}
  gGame()}
function gLevelUp(n){gChime('quest');gConfetti(160);const o=gEl('div','g-lvlup');o.innerHTML='<div><b>Nível '+n+'</b><span>Sua capivara evoluiu!</span></div>';document.body.appendChild(o);setTimeout(()=>o.remove(),2700)}

/* ---------- Foco → Timer: painel "Agora" com metas e próximas tarefas ---------- */
function gNowRender(){if(view!=='foco')return;let p=$('#gNow');
  if(!p){p=gEl('section','panel g-now');p.id='gNow';p.dataset.v='foco';const gr=document.querySelector('.wrap>.grid');gr.appendChild(p)}
  const s=G18.st||gStats();p.innerHTML='';
  /* só as tarefas (as metas do dia saíram) */
  const h2=gEl('div','g-h');h2.innerHTML='<div><div class="g-eyebrow">Hoje</div><h2>Tarefas</h2></div><span class="g-sp"></span>';const all=gEl('button','g-btn ghost','Ver todas');all.type='button';all.onclick=()=>setView('tarefas');h2.appendChild(all);p.appendChild(h2);
  const list=gEl('div','g-next');const ids=sortedOpen().slice(0,6);
  if(!ids.length)list.appendChild(gEl('div','g-empty','Nenhuma tarefa aberta para hoje. Toque em + para criar.'));
  ids.forEach(id=>{const t=tasks[id],st=taskStats(t,id);const b=gEl('button','g-nt'+(T&&T.taskId===id?' cur':''));b.type='button';
    const est=Math.max(1,t.est||1);let pm='';for(let k=0;k<Math.min(est,8);k++)pm+='<i'+(k<st.count?' class="f"':'')+'></i>';
    b.innerHTML='<i class="g-ntc" role="checkbox" aria-label="Concluir"></i><span></span><em class="g-pm" title="'+st.count+' de '+est+' pomodoros">'+pm+(est>8?'<b>+'+(est-8)+'</b>':'')+'</em>';b.querySelector('span').textContent=t.title;
    b.onclick=e=>{if(e.target.classList.contains('g-ntc')){toggleDone(id);return}if(!(T&&T.running))putTimer({...T,taskId:id});else putTimer({...T,taskId:id});toast('Tarefa do foco: '+t.title)};list.appendChild(b)});
  p.appendChild(list)}

/* ---------- Tarefas: Lista ou Kanban ---------- */
let kMode=lsGet('g18kanban',false),kDrag=null;
function kToggle(){const hd=document.querySelector('#tasksPanel .card-h');if(!hd||$('#kSeg'))return;const sg=gEl('div','g-seg2');sg.id='kSeg';
  [['lista','Lista'],['kanban','Kanban']].forEach(([k,n])=>{const b=gEl('button',null,n);b.type='button';b.dataset.k=k;b.onclick=()=>{kMode=k==='kanban';lsSet('g18kanban',kMode);kRender()};sg.appendChild(b)});
  const add=$('#addToggle');add?add.before(sg):hd.appendChild(sg)}
function kCols(){const open=sortedOpen(),tk=todayK();const doing=open.filter(id=>tasks[id].doing||(T&&T.taskId===id));
  const todo=open.filter(id=>!doing.includes(id));
  const done=Object.keys(tasks).filter(id=>{const t=tasks[id];return doneNow(t)&&(isRep(t)||(t.doneAt&&dayKey(t.doneAt)===tk))});
  return {afazer:todo,fazendo:doing,feito:done}}
function kRender(){kToggle();document.querySelectorAll('#kSeg button').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.k==='kanban')===kMode));
  document.body.classList.toggle('k-on',kMode&&view==='tarefas');let bd=$('#kBoard');
  if(!kMode||view!=='tarefas'){if(bd)bd.hidden=true;return}
  if(!bd){bd=gEl('div','k-board');bd.id='kBoard';const tabs=$('#tTabs');(tabs||$('#tasks')).after(bd)}
  if(kDrag)return;bd.hidden=false;bd.innerHTML='';const C=kCols();
  [['afazer','A fazer','var(--c-faint)'],['fazendo','Fazendo','var(--acc)'],['feito','Feito hoje','var(--ok)']].forEach(([k,n,c])=>{
    const col=gEl('div','k-col');col.dataset.k=k;col.innerHTML='<div class="k-head"><i style="background:'+c+'"></i><span></span><em>'+C[k].length+'</em></div>';col.querySelector('.k-head span').textContent=n;
    C[k].forEach(id=>{const t=tasks[id],st=taskStats(t,id);const cd=gEl('div','k-card');cd.dataset.id=id;cd.appendChild(gEl('b',null,t.title));
      const m=gEl('div','k-meta');const pm=gEl('span','k-poms');for(let i=0;i<Math.min(8,t.est||1);i++){const d=gEl('i',i<st.count?'on':'');pm.appendChild(d)}m.appendChild(pm);if(st.min)m.appendChild(gEl('span',null,fmtMin(st.min)));cd.appendChild(m);
      if(k!=='feito'){const pb=gEl('button','k-play');pb.type='button';pb.setAttribute('aria-label','Focar nesta tarefa');pb.innerHTML=SVG(IC.play);pb.onclick=e=>{e.stopPropagation();putTimer({...T,taskId:id});setView('foco')};cd.appendChild(pb)}
      col.appendChild(cd)});
    if(!C[k].length)col.appendChild(gEl('div','g-empty',k==='feito'?'Arraste aqui o que terminar':'Nada aqui'));
    bd.appendChild(col)})}
document.addEventListener('pointerdown',e=>{const cd=e.target.closest('.k-card');if(!cd||e.target.closest('.k-play'))return;const r=cd.getBoundingClientRect();
  kDrag={cd,id:cd.dataset.id,from:cd.closest('.k-col').dataset.k,dx:e.clientX-r.left,dy:e.clientY-r.top,x0:e.clientX,y0:e.clientY,on:false,pid:e.pointerId,w:r.width}},true);
document.addEventListener('pointermove',e=>{const d=kDrag;if(!d||e.pointerId!==d.pid)return;
  if(!d.on){if(Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<6)return;d.on=true;d.ph=gEl('div','k-ph');d.cd.after(d.ph);d.cd.classList.add('drag');d.cd.style.width=d.w+'px'}
  e.preventDefault();d.cd.style.left=(e.clientX-d.dx)+'px';d.cd.style.top=(e.clientY-d.dy)+'px';
  document.querySelectorAll('.k-col').forEach(c=>{const r=c.getBoundingClientRect();const over=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;c.classList.toggle('over',over);if(over&&d.ph.parentNode!==c)c.appendChild(d.ph)})},{passive:false});
document.addEventListener('pointerup',e=>{const d=kDrag;if(!d||e.pointerId!==d.pid)return;kDrag=null;if(!d.on)return;
  const col=document.querySelector('.k-col.over');document.querySelectorAll('.k-col').forEach(c=>c.classList.remove('over'));const to=col?col.dataset.k:d.from;const t=tasks[d.id];
  if(t&&to!==d.from){
    if(to==='feito'){if(!doneNow(t))toggleDone(d.id);if(t.doing){t.doing=false;patchTask(d.id,{doing:false})}}
    else{if(d.from==='feito'&&doneNow(t))toggleDone(d.id);const v=to==='fazendo';if(!!t.doing!==v){t.doing=v;patchTask(d.id,{doing:v})}
      if(!v&&T&&T.taskId===d.id&&!T.running)putTimer({...T,taskId:null})}}
  kRender()});

/* ---------- Notas ---------- */
colInit('notes');colOn('notes',()=>{if(view==='notas')nRender()});
let nQ='',nEdit=null;
function nRender(){const s=gSection('notas','Notas');if(nEdit&&s.contains(document.activeElement))return;s.innerHTML='';
  const nw=gEl('div','panel n-new');nw.innerHTML='<textarea class="g-in" id="nNew" rows="3" placeholder="Escreva uma nota… (a primeira linha vira o título)"></textarea><div class="n-row"><input class="g-in" id="nQ" placeholder="Buscar nas notas" style="max-width:280px;padding:9px 14px"><span class="g-sp" style="flex:1"></span><button type="button" class="g-btn" id="nAdd">Salvar nota</button></div>';s.appendChild(nw);
  const ta=nw.querySelector('#nNew'),add=()=>{const v=ta.value.trim();if(!v)return;const id=uidGen('n');colPut('notes',id,{txt:v,at:now(),upd:now(),pin:false});ta.value=''};
  nw.querySelector('#nAdd').onclick=add;ta.onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();add()}};
  const q=nw.querySelector('#nQ');q.value=nQ;q.oninput=()=>{nQ=q.value;nList(s)};nList(s)}
function nList(s){let g=s.querySelector('.n-grid');if(!g){g=gEl('div','n-grid');s.appendChild(g)}g.innerHTML='';
  const D=COL.notes.data;let ids=Object.keys(D).filter(id=>!nQ||(D[id].txt||'').toLowerCase().includes(nQ.toLowerCase()));
  ids.sort((a,b)=>(!!D[b].pin-!!D[a].pin)||((D[b].upd||0)-(D[a].upd||0)));
  if(!ids.length){g.style.columns='auto';g.appendChild(gEl('div','g-empty',nQ?'Nenhuma nota encontrada.':'Suas anotações aparecem aqui. Ctrl + Enter salva.'));return}
  g.style.columns='';ids.forEach(id=>{const n=D[id];const c=gEl('div','n-card'+(n.pin?' pin':''));const tx=gEl('div','n-txt',n.txt);c.appendChild(tx);
    tx.onclick=()=>{nEdit=id;const a=document.createElement('textarea');a.value=n.txt;tx.replaceWith(a);a.focus();a.style.height=Math.max(120,a.scrollHeight)+'px';
      const save=()=>{nEdit=null;const v=a.value.trim();if(!v){colDel('notes',id);return}if(v!==n.txt)colPut('notes',id,{...n,txt:v,upd:now()});else nRender()};a.onblur=save;a.onkeydown=e=>{if(e.key==='Escape'){a.value=n.txt;a.blur()}}};
    const m=gEl('div','n-meta');m.appendChild(gEl('span',null,new Date(n.upd||n.at).toLocaleDateString('pt-BR',{day:'numeric',month:'short'})));m.appendChild(gEl('span','g-sp'));
    const act=(ic,lbl,fn,on)=>{const b=gEl('button','n-act'+(on?' on':''));b.type='button';b.title=lbl;b.setAttribute('aria-label',lbl);b.innerHTML=SVG(ic);b.onclick=fn;m.appendChild(b)};
    act(IC.task,'Transformar em tarefa',()=>{const title=n.txt.split('\n')[0].slice(0,140);const tid=uidGen('t');const mx=Object.values(tasks).reduce((a,t)=>Math.max(a,ord(t)),0);
      tasks[tid]={title,est:1,done:false,createdAt:now(),order:Math.max(mx,now())+1000,cat:null,repeat:'none',due:todayK(),doneDays:{},poms:{},note:n.txt};createTask(tid);render();toast('Tarefa criada: '+title)});
    act(IC.pin,n.pin?'Desafixar':'Fixar',()=>colPut('notes',id,{...n,pin:!n.pin}),n.pin);
    act(IC.trash,'Apagar',()=>{colDel('notes',id);toast('Nota apagada',{label:'Desfazer',fn:()=>colPut('notes',id,n)})});
    c.appendChild(m);g.appendChild(c)})}

/* ---------- Saúde → Corpo (o painel do v17 muda de lugar) ---------- */
function corpoRender(){gSection('corpo','Corpo');try{renderBody()}catch(e){console.warn(e)}}

/* ---------- Saúde → Meditar ---------- */
const MED={active:false,min:lsGet('g18medMin',10),end:0,t:null};colInit('med');
{const bn=breathingNow;breathingNow=function(){return MED.active||bn()}}
function medBell(){try{if(!actx)unlockAudio();const a=actx;if(!a)return;const t0=a.currentTime+.02;[[528,1],[1056,.35],[1584,.18],[792,.25]].forEach(([f,v])=>{const o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.value=f;
  g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(.16*v,t0+.01);g.gain.exponentialRampToValueAtTime(.0005,t0+5.5);o.connect(g).connect(a.destination);o.start(t0);o.stop(t0+5.6)})}catch(e){}}
function medRender(){const s=gSection('meditar','Meditar');if(s.dataset.b)return medTick();s.dataset.b=1;s.innerHTML='';
  const st=gEl('div','panel m-stage');st.innerHTML='<div class="g-eyebrow">Meditação</div><div class="m-orb" id="mOrb"><div class="m-time" id="mTime"></div></div><div class="m-hint" id="mHint"></div><div class="m-chips" id="mChips"></div><div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><button type="button" class="g-btn" id="mGo">Começar</button><button type="button" class="nz-btn br-snd" id="mSnd"><span class="nz-bt"></span></button></div>';s.appendChild(st);
  const ch=st.querySelector('#mChips');[5,10,15,20,30].forEach(m=>{const b=gEl('button',null,m+' min');b.type='button';b.dataset.m=m;b.onclick=()=>{if(MED.active)return;MED.min=m;lsSet('g18medMin',m);medTick()};ch.appendChild(b)});
  st.querySelector('#mGo').onclick=()=>MED.active?medStop(false):medStart();st.querySelector('#mSnd').onclick=()=>sndOpen('br');
  const hist=gEl('div','panel g-card');hist.id='mHist';hist.style.padding='18px';s.appendChild(hist);sndLabel();medTick()}
function medStart(){unlockAudio();MED.active=true;MED.end=now()+MED.min*6e4;medBell();syncNoise();clearInterval(MED.t);MED.t=setInterval(medTick,250);medTick()}
function medStop(done){const spent=Math.round((MED.min*6e4-Math.max(0,MED.end-now()))/6e4);MED.active=false;clearInterval(MED.t);syncNoise();
  if(done)medBell();if(spent>=1){colPut('med',uidGen('m'),{at:now(),min:spent});if(done){gCelebrate('quest',spent*2,'');toast('Meditação concluída · '+spent+' min')}}medTick()}
function medTick(){const s=$('section[data-v="meditar"]');if(!s)return;const left=MED.active?Math.max(0,MED.end-now()):MED.min*6e4;
  if(MED.active&&left<=0){medStop(true);return}
  const t=$('#mTime');if(t)t.textContent=Math.floor(left/6e4)+':'+pad(Math.floor(left/1000)%60);
  const o=$('#mOrb');if(o)o.classList.toggle('run',MED.active);
  const h=$('#mHint');if(h)h.textContent=MED.active?(Math.floor((now()/1000)%10)<5?'Inspire devagar…':'Solte o ar…'):'Escolha o tempo e o som. Feche os olhos e acompanhe a esfera.';
  const g=$('#mGo');if(g)g.textContent=MED.active?'Encerrar':'Começar';
  document.querySelectorAll('#mChips button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.m===MED.min));
  const hs=$('#mHist');if(hs&&!MED.active){const D=Object.values(COL.med.data);const wk=D.filter(x=>now()-x.at<7*864e5);const tot=wk.reduce((a,x)=>a+(x.min||0),0);
    const days7=new Set(wk.map(x=>dayKey(x.at))).size;hs.innerHTML='<div class="g-h"><div><div class="g-eyebrow">Últimos 7 dias</div><h2>'+tot+' min em '+days7+' dia'+(days7===1?'':'s')+'</h2></div></div>'}}

/* ---------- Alma: liturgia, salmo e versículo do dia, reflexões ---------- */
colInit('alma');colOn('alma',()=>{if(view==='reflexoes')rRender()});
const BK={genesis:'Gênesis',exodus:'Êxodo',deuteronomy:'Deuteronômio',joshua:'Josué','1 samuel':'1 Samuel',psalms:'Salmos',proverbs:'Provérbios',ecclesiastes:'Eclesiastes',isaiah:'Isaías',jeremiah:'Jeremias',lamentations:'Lamentações',micah:'Miqueias',habakkuk:'Habacuque',zephaniah:'Sofonias',
  matthew:'Mateus',mark:'Marcos',luke:'Lucas',john:'João',acts:'Atos',romans:'Romanos','1 corinthians':'1 Coríntios','2 corinthians':'2 Coríntios',galatians:'Gálatas',ephesians:'Efésios',philippians:'Filipenses',colossians:'Colossenses','1 thessalonians':'1 Tessalonicenses','2 timothy':'2 Timóteo',hebrews:'Hebreus',james:'Tiago','1 peter':'1 Pedro','1 john':'1 João',revelation:'Apocalipse'};
const VERSES=['john 3:16','philippians 4:13','psalms 23:1','isaiah 41:10','jeremiah 29:11','romans 8:28','proverbs 3:5-6','joshua 1:9','matthew 11:28','2 timothy 1:7','psalms 46:1','isaiah 40:31','matthew 6:33','romans 12:2','galatians 5:22-23','hebrews 11:1','psalms 37:5','proverbs 16:3','1 corinthians 13:4-7','john 14:27','psalms 91:1-2','lamentations 3:22-23','matthew 5:16','colossians 3:23','james 1:5','1 peter 5:7','psalms 121:1-2','ephesians 2:8','john 16:33','micah 6:8','romans 15:13','psalms 34:8','isaiah 26:3','2 corinthians 12:9','philippians 4:6-7','psalms 119:105','proverbs 4:23','matthew 7:7','hebrews 12:1-2','1 john 4:18','psalms 27:1','romans 5:8','ecclesiastes 3:1','zephaniah 3:17','john 15:5','galatians 6:9','psalms 139:14','isaiah 43:2','deuteronomy 31:6','matthew 28:20','1 thessalonians 5:16-18','psalms 51:10','proverbs 18:10','habakkuk 3:19','john 8:32','romans 8:38-39','psalms 16:8','colossians 3:15','2 corinthians 5:17','psalms 30:5'];
function ptRef(r){return String(r||'').replace(/^(\d?\s?[a-z]+)/i,m=>BK[m.toLowerCase()]||m)}
function dayN(){const d=new Date(now());const s=new Date(d.getFullYear(),0,0);return Math.floor((d-s)/864e5)}
async function aFetch(key,url){const c=lsGet('alma:'+key,null);if(c&&c.k===todayK())return c.j;const r=await fetch(url);if(!r.ok)throw new Error('http '+r.status);const j=await r.json();lsSet('alma:'+key,{k:todayK(),j});return j}
function aNormLit(j){const L=j.leituras||j;const one=x=>Array.isArray(x)?x[0]:x;const out=[];
  const p=one(L.primeiraLeitura);if(p&&typeof p==='object')out.push({k:'1ª Leitura',ref:p.referencia,tit:p.titulo,txt:p.texto});
  const s=one(L.salmo);if(s&&typeof s==='object')out.push({k:'Salmo',ref:s.referencia,ref2:s.refrao,txt:s.texto});
  const q=one(L.segundaLeitura);if(q&&typeof q==='object'&&q.texto)out.push({k:'2ª Leitura',ref:q.referencia,tit:q.titulo,txt:q.texto});
  const e=one(L.evangelho);if(e&&typeof e==='object')out.push({k:'Evangelho',ref:e.referencia,tit:e.titulo,txt:e.texto});
  return {lit:j.liturgia||'',cor:(j.cor||'').toString(),parts:out}}
const COR={verde:'#3BB273',roxo:'#006E59',branco:'#E8E8EE',vermelho:'#D94848',rosa:'#E68FB4',preto:'#222222'};
function almaRender(){const s=gSection('alma','Alma');if(s.dataset.b===todayK())return;s.dataset.b=todayK();s.innerHTML='';
  const d=new Date(now());const hero=gEl('div','panel a-hero');hero.innerHTML='<div class="g-eyebrow">Versículo do dia</div><div class="a-verse" id="aVerse">…</div><div class="a-ref" id="aVRef"></div>';s.appendChild(hero);
  const grid=gEl('div','a-grid');s.appendChild(grid);
  const lit=gEl('div','panel g-card');lit.style.padding='22px';lit.innerHTML='<div class="g-h"><div><div class="g-eyebrow">Liturgia diária · '+d.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})+'</div><h2 id="aLitT">Carregando…</h2></div><span class="g-sp"></span><span class="a-cor" id="aCor" hidden><i></i><span></span></span></div><div class="a-tabs" id="aTabs"></div><div id="aLitB"></div>';grid.appendChild(lit);
  const col=gEl('div');col.style.cssText='display:flex;flex-direction:column;gap:18px';grid.appendChild(col);
  const ps=gEl('div','panel g-card');ps.style.padding='22px';ps.innerHTML='<div class="g-eyebrow">Salmo do dia</div><h2 id="aPsT" style="margin:4px 0 12px">…</h2><div class="a-read" id="aPs"></div>';col.appendChild(ps);
  const rf=gEl('div','panel g-card');rf.style.padding='22px';rf.innerHTML='<div class="g-eyebrow">Reflexão de hoje</div><textarea class="g-in" id="aRefl" rows="6" placeholder="O que esta Palavra diz para o seu dia?"></textarea><div class="a-save" id="aSave"></div>';col.appendChild(rf);
  const ta=rf.querySelector('#aRefl');ta.value=(COL.alma.data[todayK()]||{}).txt||'';let tm=null;
  ta.oninput=()=>{clearTimeout(tm);$('#aSave').textContent='…';tm=setTimeout(()=>{const v=ta.value;if(v.trim())colPut('alma',todayK(),{txt:v,at:now()});else colDel('alma',todayK());$('#aSave').textContent='Salvo às '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})},800)};
  const ref=VERSES[dayN()%VERSES.length];
  aFetch('v',`https://bible-api.com/${encodeURIComponent(ref)}?translation=almeida`).then(j=>{$('#aVerse').textContent=(j.text||'').replace(/\s+/g,' ').trim();$('#aVRef').textContent=ptRef(ref)+' · Almeida'}).catch(()=>{$('#aVerse').textContent='Sem conexão agora. O versículo aparece quando a internet voltar.'});
  const psN=(dayN()%150)+1;
  aFetch('s',`https://bible-api.com/psalms+${psN}?translation=almeida`).then(j=>{$('#aPsT').textContent='Salmo '+psN;const b=$('#aPs');b.textContent='';(j.verses||[]).forEach(v=>{const sp=document.createElement('sup');sp.textContent=v.verse;b.appendChild(sp);b.appendChild(document.createTextNode(String(v.text).replace(/\s+/g,' ').trim()+' '))})}).catch(()=>{$('#aPsT').textContent='Salmo '+psN;$('#aPs').textContent='Sem conexão agora.'});
  const q=`dia=${pad(d.getDate())}&mes=${pad(d.getMonth()+1)}&ano=${d.getFullYear()}`;
  aFetch('l','https://liturgia.up.railway.app/v2/?'+q).catch(()=>aFetch('l1','https://liturgia.up.railway.app/?'+q)).then(j=>{const L=aNormLit(j);$('#aLitT').textContent=L.lit||'Liturgia de hoje';
    const cr=L.cor.toLowerCase();if(cr){const c=$('#aCor');c.hidden=false;c.querySelector('i').style.background=COR[cr]||'#999999';c.querySelector('span').textContent=L.cor}
    const tabs=$('#aTabs');const show=i=>{tabs.querySelectorAll('button').forEach((b,k)=>b.setAttribute('aria-pressed',k===i));const p=L.parts[i],B=$('#aLitB');B.innerHTML='';
      const rr=gEl('div','a-ref',p.ref||'');B.appendChild(rr);if(p.tit)B.appendChild(gEl('h3',null,p.tit));if(p.ref2)B.appendChild(gEl('p','a-refrao','R. '+p.ref2));B.appendChild(gEl('div','a-read',(p.txt||'').trim()))};
    L.parts.forEach((p,i)=>{const b=gEl('button',null,p.k);b.type='button';b.onclick=()=>show(i);tabs.appendChild(b)});if(L.parts.length)show(L.parts.length-1>=0?0:0)})
  .catch(()=>{$('#aLitT').textContent='Liturgia de hoje';$('#aLitB').innerHTML='<p class="note">Não consegui carregar a liturgia agora. <a href="https://liturgia.cnbb.org.br/" target="_blank" rel="noopener">Abrir no site da CNBB</a></p>'})}
function rRender(){const s=gSection('reflexoes','Reflexões');s.innerHTML='';const D=COL.alma.data;const ks=Object.keys(D).filter(k=>D[k]&&D[k].txt).sort().reverse();
  const h=gEl('div','g-h');h.innerHTML='<div><div class="g-eyebrow">Diário</div><h2>Suas reflexões</h2></div>';s.appendChild(h);
  if(!ks.length){s.appendChild(gEl('div','panel g-empty','Escreva sua primeira reflexão em Alma → Hoje.'));return}
  ks.forEach(k=>{const c=gEl('div','panel r-item');c.appendChild(gEl('div','r-d',kToDate(k).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'})));c.appendChild(gEl('p',null,D[k].txt));s.appendChild(c)})}

/* ---------- ajustes por guia ---------- */
const GSETS={foco:['foco','sons','aparencia','relogios','conta','dados','ajuda'],saude:['saude','relogios','conta'],alma:['alma','aparencia','conta']};
if(typeof SET_SECS!=='undefined'){
  SET_SECS.push({id:'saude',t:'Saúde',d:'Metas, treinos e sincronização',ic:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>'});
  SET_SECS.push({id:'alma',t:'Alma',d:'Leituras e texto',ic:'<path d="M12 3v18M7 8h10"/>'})}
function gOpenSettings(){$('#openSettings').click();const f=$('#settingsForm');if(!f)return;const g=G18.guide,list=GSETS[g];
  gSetFill();f.querySelectorAll('.st-nav button[data-sec]').forEach(b=>{b.hidden=!list.includes(b.dataset.sec);b.style.order=list.indexOf(b.dataset.sec)});
  const nh=f.querySelector('.st-nh');if(nh)nh.textContent='Ajustes · '+GUIDES[g].n;setShow(list.includes(SET.sec)?SET.sec:list[0],false)}
function gSetFill(){const f=$('#settingsForm');if(!f)return;
  const sec=id=>f.querySelector('.st-sec[data-sec="'+id+'"] .st-cards');
  const sa=sec('saude');if(sa&&!sa.children.length){sa.innerHTML=
    '<div class="st-card"><div class="st-ct">Metas</div><div class="st-row"><span>Passos por dia</span><input type="number" min="1000" step="500" id="gStepGoal" style="width:110px"></div><div class="st-row" style="margin-top:10px"><span>Horas de sono</span><input type="number" min="5" max="10" step="0.5" id="gSleepGoal" style="width:110px"></div></div>'+
    '<div class="st-card"><div class="st-ct">Musculação</div><div class="st-row"><span>Descanso padrão entre séries</span><select id="gRest"><option value="60">1 min</option><option value="90">1 min 30</option><option value="120">2 min</option><option value="180">3 min</option></select></div></div>'+
    '<div class="st-card"><div class="st-ct">De onde vêm os dados</div><p class="note" style="margin:0">Galaxy Watch e Garmin chegam pelo app <b>CapiFoco</b> no celular Android (Health Connect). Body Battery e estresse vêm do app do CapiFoco no Garmin.</p>'+(window.CapiAndroid?'<button type="button" class="g-btn" style="margin-top:12px" onclick="window.CapiAndroid.openHealth()">Conectar dados de saúde deste celular</button>':'')+'</div>';
    const sg=sa.querySelector('#gStepGoal');sg.value=lsGet('g18step',8000);sg.onchange=()=>{lsSet('g18step',+sg.value||8000);renderBody&&view==='corpo'&&renderBody()};
    const sl=sa.querySelector('#gSleepGoal');sl.value=lsGet('g18sleep',8);sl.onchange=()=>lsSet('g18sleep',+sl.value||8);
    const rs=sa.querySelector('#gRest');rs.value=String(lsGet('g18rest',90));rs.onchange=()=>lsSet('g18rest',+rs.value)}
  const al=sec('alma');if(al&&!al.children.length){al.innerHTML='<div class="st-card"><div class="st-ct">Leitura</div><div class="st-row"><span>Tamanho do texto</span><select id="gAlmaFs"><option value="15">Pequeno</option><option value="17">Médio</option><option value="20">Grande</option><option value="23">Muito grande</option></select></div></div><div class="st-card"><div class="st-ct">Fontes</div><p class="note" style="margin:0">Versículo e salmo: Bíblia Almeida (domínio público). Liturgia diária: leituras da missa do dia.</p></div>';
    const fs=al.querySelector('#gAlmaFs');fs.value=String(lsGet('g18almaFs',17));fs.onchange=()=>{lsSet('g18almaFs',+fs.value);gAlmaFs()}}
  const ap=sec('aparencia');if(ap&&!ap.querySelector('#gThemeSel')){const c=gEl('div','st-card');c.innerHTML='<div class="st-ct">Tema</div><div class="st-row"><span>Claro ou escuro</span><select id="gThemeSel"><option value="auto">Segue o aparelho</option><option value="light">Claro</option><option value="dark">Escuro</option></select></div><label class="toggle"><input type="checkbox" id="gSfx"> Sons e confetes nas conquistas</label>';ap.prepend(c);
    const ts=c.querySelector('#gThemeSel');ts.value=lsGet('theme','auto');ts.onchange=()=>{theme=ts.value;lsSet('theme',theme);applyTheme();gThemeLbl()};
    const sf=c.querySelector('#gSfx');sf.checked=G18.sfx;sf.onchange=()=>{G18.sfx=sf.checked;lsSet('g18sfx',sf.checked)}}}
function gAlmaFs(){document.documentElement.style.setProperty('--a-fs',lsGet('g18almaFs',17)+'px')}
gAlmaFs();

/* ---------- liga tudo ---------- */
{const sv=setView;setView=function(v){sv(v);try{gSync();gRouteRender()}catch(e){console.warn(e)}}}
function gRouteRender(){if(view==='foco')gNowRender();if(view==='tarefas'||kMode)kRender();if(view==='notas')nRender();if(view==='corpo')corpoRender();if(view==='meditar')medRender();if(view==='alma')almaRender();if(view==='reflexoes')rRender()}
{const r0=render;render=function(){r0.apply(this,arguments);try{gWatch();gGame();if(view==='foco')gNowRender();if(view==='tarefas')kRender()}catch(e){console.warn(e)}}}
gShell();gSync();gRouteRender();
/* anel do timer em degradê azul → lilás */
{const sv=document.querySelector('section.timer .ring-box svg');if(sv&&!sv.querySelector('#gRingGrad')){const ns='http://www.w3.org/2000/svg';const d=document.createElementNS(ns,'defs');d.innerHTML='<linearGradient id="gRingGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#24926C"/><stop offset="1" stop-color="#009575"/></linearGradient>';sv.prepend(d)}}
setInterval(()=>{try{gGame()}catch(e){}},15000);
