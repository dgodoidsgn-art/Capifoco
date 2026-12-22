/* ===== v26 · Metas de evolução: musculação e corrida =====
   Guardadas na coleção 'goals' (sincroniza na nuvem: PC, iPad e app do Android veem as mesmas).
   Tipos:
     carga  – chegar a X kg num exercício (maior carga de uma série)
     freqL  – X treinos de musculação por semana
     dist   – correr X km numa corrida só
     tempo  – fazer D km em até T (ex.: 5 km em 25:00)
     vol    – correr X km por semana
*/
colInit('goals');
const GT={
  carga:{area:'lift',n:'Carga num exercício',u:'kg',hide:true},
  freqL:{area:'lift',n:'Treinos por semana',u:'treinos',wk:true},
  minL:{area:'lift',n:'Minutos de musculação por semana',u:'min',wk:true},
  dist:{area:'run',n:'Distância numa corrida',u:'km'},
  tempo:{area:'run',n:'Tempo numa distância',u:'',low:true},
  vol:{area:'run',n:'Km por semana',u:'km',wk:true},
  focoW:{area:'foco',n:'Horas de foco por semana',u:'h',wk:true},
  focoD:{area:'foco',n:'Dias batendo a meta do dia',u:'dias',wk:true}};
/* nova fase: treinos e corridas contam só a partir de 17/12/2026 13:30 */
const FIT0=1797525000000;
const GX={form:null};
const gDay=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d.getTime()};
const gWeekStart=t=>{const d=new Date(gDay(t));const w=(d.getDay()+6)%7;d.setDate(d.getDate()-w);return d.getTime()};
const gNum=(v,dec)=>(Math.round(v*Math.pow(10,dec||0))/Math.pow(10,dec||0)).toLocaleString('pt-BR');
const hms=s=>{s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':'+pad(m):m)+':'+pad(x)};
const parseHms=t=>{const p=String(t||'').trim().split(':').map(x=>parseInt(x,10));if(p.some(isNaN)||!p.length)return 0;return p.reduce((a,v)=>a*60+v,0)};

/* ---------- dados: tudo o que já existe no app ---------- */
function gRuns(){const runs=Object.values(COL.runlog.data||{}).map(r=>({at:r.at,dur:r.dur||0,m:r.m||0}));
  Object.values(HEALTH||{}).forEach(doc=>{const o=((doc.src||{}).hc||{}).o||{};Object.values(o).forEach(v=>(v.ex||[]).filter(e=>/corrida|trilha/.test(e.t)).forEach(e=>{
    if(!runs.some(r=>Math.abs((r.at||0)-e.s)<10*6e4))runs.push({at:e.s,dur:(e.e-e.s)/1000,m:e.m||0})}))});
  return runs.filter(r=>r.at&&r.at>=FIT0).sort((a,b)=>a.at-b.at)}
function gLifts(){const L=Object.values(COL.liftlog.data||{}).map(l=>({at:l.at,sets:l.sets||[]}));
  Object.values(HEALTH||{}).forEach(doc=>{const o=((doc.src||{}).hc||{}).o||{};Object.values(o).forEach(v=>(v.ex||[]).filter(e=>/muscula/.test(e.t)).forEach(e=>{
    if(!L.some(l=>Math.abs((l.at||0)-e.s)<60*6e4))L.push({at:e.s,sets:[],dur:Math.max(0,(e.e-e.s)/1000),kcal:e.kcal||0})}))});
  return L.filter(l=>l.at&&l.at>=FIT0).sort((a,b)=>a.at-b.at)}
/* foco: minutos por dia (só sessões desde o começo da fase) */
function gFocusDays(){const dd=allData();const k0=dayKey(FIT0);const o={};Object.entries(dd||{}).forEach(([k,d])=>{if(k<k0)return;let m=0;Object.values(d.sessions||{}).forEach(x=>{m+=x.min||0});if(m)o[k]=m});return o}
function gExNames(){return [...new Set([...EXALL.map(x=>x.n),...Object.values(COL.liftlog.data||{}).flatMap(l=>(l.sets||[]).map(x=>x.n))])].filter(Boolean).sort((a,b)=>a.localeCompare(b,'pt-BR'))}

/* série histórica de cada meta: [{at,v}] (v = valor do melhor até aquele dia) */
function gSeries(g){const pts=[];
  if(g.t==='carga'){gLifts().forEach(l=>{const ss=l.sets.filter(x=>x.n===g.ex&&x.kg>0);if(ss.length)pts.push({at:l.at,v:Math.max(...ss.map(x=>x.kg))})})}
  else if(g.t==='dist'){gRuns().forEach(r=>{if(r.m>0)pts.push({at:r.at,v:r.m/1000})})}
  else if(g.t==='tempo'){const D=g.d*1000;gRuns().forEach(r=>{if(r.m>=D*.97&&r.dur>0)pts.push({at:r.at,v:r.dur*D/r.m})})}
  return pts}
function gWeekly(g,weeks){const out=[];const w0=gWeekStart(Date.now());
  for(let i=weeks-1;i>=0;i--){const a=w0-i*7*864e5,b=a+7*864e5;let v=0;
    if(g.t==='freqL')v=gLifts().filter(l=>l.at>=a&&l.at<b).length;
    else if(g.t==='minL')v=gLifts().filter(l=>l.at>=a&&l.at<b).reduce((x,l)=>x+(l.dur||0)/60,0);
    else if(g.t==='focoW'||g.t==='focoD'){const F=gFocusDays();for(let t=a;t<b;t+=864e5){const k=dayKey(t+36e5*12);const m=F[k]||0;if(g.t==='focoW')v+=m/60;else if(m>=goalOf(k)*.999)v++}}
    else v=gRuns().filter(r=>r.at>=a&&r.at<b).reduce((s,r)=>s+r.m/1000,0);
    if(b<=FIT0)continue;
    out.push({a,v})}return out}

/* estado atual de uma meta */
function gState(g){const T=GT[g.t];
  if(T.wk){const ws=gWeekly(g,8);if(!ws.length)ws.push({a:gWeekStart(Date.now()),v:0});const cur=ws[ws.length-1].v;const hit=ws.slice(0,-1).filter(w=>w.v>=g.target).length;
    let streak=0;for(let i=ws.length-2;i>=0&&ws[i].v>=g.target;i--)streak++;if(cur>=g.target)streak++;
    return {cur,pct:Math.min(1,cur/g.target),ws,hit,streak,done:false}}
  const pts=gSeries(g).filter(p=>p.at>=(g.from0||0));const best=pts.length?(T.low?Math.min(...pts.map(p=>p.v)):Math.max(...pts.map(p=>p.v))):null;
  const start=g.start!=null?g.start:best;const cur=best;
  let pct=0;if(cur!=null&&start!=null){pct=T.low?(start===g.target?1:(start-cur)/(start-g.target)):(g.target===start?1:(cur-start)/(g.target-start))}
  if(cur!=null&&(T.low?cur<=g.target:cur>=g.target))pct=1;
  const doneAt=pct>=1?(pts.find(p=>T.low?p.v<=g.target:p.v>=g.target)||{}).at:null;
  return {cur,start,pct:Math.max(0,Math.min(1,pct)),pts,done:pct>=1,doneAt}}

function gFmt(g,v){if(v==null)return '—';if(g.t==='focoW')return fmtMin(v*60);if(g.t==='minL')return fmtMin(v);if(g.t==='focoD')return gNum(v)+(v===1?' dia':' dias');if(g.t==='tempo')return hms(v);if(g.t==='carga')return gNum(v,1)+' kg';if(g.t==='freqL')return gNum(v)+'×';return gNum(v,1)+' km'}
function gTitle(g){if(g.t==='carga')return g.ex+' · '+gNum(g.target,1)+' kg';if(g.t==='freqL')return g.target+' treinos por semana';
  if(g.t==='dist')return 'Correr '+gNum(g.target,1)+' km';if(g.t==='tempo')return gNum(g.d,1)+' km em '+hms(g.target)+' · '+mmss(g.target/g.d)+'/km';
  if(g.t==='focoW')return gNum(g.target)+' h de foco por semana';if(g.t==='minL')return fmtMin(g.target)+' de musculação por semana';if(g.t==='focoD')return 'Meta do dia em '+g.target+' dias da semana';return gNum(g.target,1)+' km por semana'}

/* ---------- interface ---------- */
function gSpark(pts,g){if(pts.length<2)return '';const W=220,H=44,P=4;const vs=pts.map(p=>p.v).concat([g.target]);
  const mx=Math.max(...vs),mn=Math.min(...vs);const t0=pts[0].at,t1=Math.max(pts[pts.length-1].at,t0+1);
  const X=t=>P+(t-t0)/(t1-t0)*(W-2*P),Y=v=>H-P-(v-mn)/((mx-mn)||1)*(H-2*P);
  let d='';pts.forEach((p,i)=>d+=(i?'L':'M')+X(p.at).toFixed(1)+','+Y(p.v).toFixed(1));
  return '<svg class="gl-spark" viewBox="0 0 '+W+' '+H+'" aria-hidden="true"><line x1="'+P+'" x2="'+(W-P)+'" y1="'+Y(g.target).toFixed(1)+'" y2="'+Y(g.target).toFixed(1)+'" class="gl-tg"/><path d="'+d+'"/><circle cx="'+X(pts[pts.length-1].at).toFixed(1)+'" cy="'+Y(pts[pts.length-1].v).toFixed(1)+'" r="3"/></svg>'}

function gCard(id,g){const T=GT[g.t],st=gState(g);const c=gEl('div','panel gl-card'+(st.done?' gl-done':''));
  const top=gEl('div','gl-top');const ey=gEl('div','g-eyebrow',T.wk?'Toda semana':(g.due?'Até '+new Date(g.due).toLocaleDateString('pt-BR',{day:'numeric',month:'short'}):'Meta'));
  const x=gEl('button','gl-x');x.type='button';x.title='Apagar meta';x.setAttribute('aria-label','Apagar meta');x.innerHTML=SVG('<path d="M18 6 6 18M6 6l12 12"/>');
  x.onclick=()=>{colDel('goals',id);toast('Meta apagada',{label:'Desfazer',fn:()=>colPut('goals',id,g)})};top.appendChild(ey);top.appendChild(x);c.appendChild(top);
  c.appendChild(gEl('h3','gl-h',gTitle(g)));
  const big=gEl('div','gl-big');const b1=gEl('b','',T.wk?gFmt(g,st.cur):gFmt(g,st.cur));const b2=gEl('span','',T.wk?' de '+gFmt(g,g.target)+' nesta semana':(st.cur==null?'ainda sem registro':' melhor marca'));
  big.appendChild(b1);big.appendChild(b2);c.appendChild(big);
  const bar=gEl('div','gl-bar');const fill=gEl('i');fill.style.width=(st.pct*100).toFixed(1)+'%';bar.appendChild(fill);c.appendChild(bar);
  let note='';
  if(T.wk){const days=7-((new Date().getDay()+6)%7);const falta=g.target-st.cur;
    note=falta<=0?'Semana batida ✓':(g.t==='freqL'||g.t==='focoD'?'Faltam '+Math.ceil(falta)+' · '+days+(days===1?' dia':' dias')+' na semana':g.t==='minL'?'Faltam '+fmtMin(falta):g.t==='focoW'?'Faltam '+fmtMin(falta*60)+' · '+days+(days===1?' dia':' dias'):'Faltam '+gNum(falta,1)+' km · '+days+(days===1?' dia':' dias'));
    const wk=gEl('div','gl-weeks');if(st.ws.length>1)st.ws.forEach((w,i)=>{const s=gEl('i',(w.v>=g.target?'ok':'')+(i===st.ws.length-1?' cur':''));s.style.height=Math.max(8,Math.min(1,w.v/g.target)*100)+'%';s.title=gFmt(g,w.v);wk.appendChild(s)});if(st.ws.length>1)c.appendChild(wk);
    if(st.streak>1)note+=' · '+st.streak+' semanas seguidas'}
  else if(st.done){note='Meta batida'+(st.doneAt?' em '+new Date(st.doneAt).toLocaleDateString('pt-BR',{day:'numeric',month:'short'}):'')+' ✓'}
  else if(st.cur==null){note=g.t==='carga'?'Registre esse exercício num treino para começar a medir.':'Sua próxima corrida já começa a contar.'}
  else{const falta=Math.abs(g.target-st.cur);const fs=g.t==='tempo'?hms(falta)+' a menos':gFmt(g,falta);note='Faltam '+fs;
    if(g.due){const wks=Math.max(.14,(g.due-Date.now())/(7*864e5));
      if(g.due<Date.now())note+=' · prazo passou';
      else{const per=falta/wks;note+=' · '+(wks>=1?Math.round(wks)+' sem':Math.ceil(wks*7)+' dias')+' · '+(g.t==='tempo'?'−'+hms(per):'+'+gNum(per,g.t==='carga'?1:1)+(g.t==='carga'?' kg':' km'))+'/sem';
        // no ritmo? compara com a linha reta entre o início e o prazo
        const tot=g.due-(g.at||Date.now()),el=Date.now()-(g.at||Date.now());const exp=tot>0?el/tot:0;if(exp>.15)note+=st.pct+.05>=exp?' · no ritmo':' · um pouco atrás'}}}
  c.appendChild(gEl('p','note gl-note',note));
  if(!T.wk&&st.pts&&st.pts.length>1){const sp=gEl('div','gl-sp');sp.innerHTML=gSpark(st.pts.slice(-20),g);c.appendChild(sp)}
  return c}

function gForm(area,host){const f=GX.form;const box=gEl('div','panel gl-form');
  const types=Object.entries(GT).filter(([,t])=>t.area===area&&!t.hide);if(!f.t||GT[f.t].area!==area)f.t=types[0][0];
  const seg=gEl('div','gl-seg');types.forEach(([k,t])=>{const b=gEl('button',f.t===k?'on':'',t.n);b.type='button';b.onclick=()=>{f.t=k;gMount(area)};seg.appendChild(b)});box.appendChild(seg);
  const row=gEl('div','gl-row');box.appendChild(row);
  const fld=(lab,el)=>{const w=gEl('label','gl-f');w.appendChild(gEl('span','',lab));w.appendChild(el);row.appendChild(w);return el};
  const inp=(type,val,ph,step)=>{const i=document.createElement('input');i.className='g-in';i.type=type;if(val!=null)i.value=val;if(ph)i.placeholder=ph;if(step)i.step=step;return i};
  let exSel,tgt,dist,due;
  if(f.t==='carga'){exSel=document.createElement('select');exSel.className='g-in';gExNames().forEach(n=>{const o=document.createElement('option');o.value=o.textContent=n;exSel.appendChild(o)});if(f.ex)exSel.value=f.ex;fld('Exercício',exSel);tgt=fld('Meta (kg)',inp('number',f.target,'100','0.5'))}
  else if(f.t==='freqL')tgt=fld('Treinos por semana',inp('number',f.target||4,'4','1'));
  else if(f.t==='minL')tgt=fld('Minutos por semana',inp('number',f.target||240,'240','10'));
  else if(f.t==='focoW')tgt=fld('Horas por semana',inp('number',f.target||40,'40','1'));
  else if(f.t==='focoD')tgt=fld('Dias por semana',inp('number',f.target||6,'6','1'));
  else if(f.t==='dist')tgt=fld('Distância (km)',inp('number',f.target,'10','0.1'));
  else if(f.t==='tempo'){dist=document.createElement('select');dist.className='g-in';[['5','5 km'],['10','10 km'],['21.0975','Meia maratona'],['42.195','Maratona'],['3','3 km'],['1','1 km']].forEach(([v,n])=>{const o=document.createElement('option');o.value=v;o.textContent=n;dist.appendChild(o)});if(f.d)dist.value=String(f.d);fld('Distância',dist);tgt=fld('Tempo alvo',inp('text',f.target?hms(f.target):'','25:00'))}
  else tgt=fld('Km por semana',inp('number',f.target||20,'20','1'));
  if(!GT[f.t].wk)due=fld('Prazo (opcional)',inp('date',f.due?new Date(f.due).toISOString().slice(0,10):''));
  const act=gEl('div','gl-act');const ok=gEl('button','g-btn','Criar meta');ok.type='button';const no=gEl('button','g-btn ghost','Cancelar');no.type='button';act.appendChild(no);act.appendChild(ok);box.appendChild(act);
  no.onclick=()=>{GX.form=null;gMount(area)};
  ok.onclick=()=>{const g={t:f.t,at:Date.now()};
    if(f.t==='tempo'){g.d=parseFloat(dist.value);g.target=parseHms(tgt.value);if(!g.target)return toast('Escreva o tempo como 25:00 ou 1:45:00')}
    else{g.target=parseFloat(String(tgt.value).replace(',','.'));if(!(g.target>0))return toast('Coloque um número para a meta')}
    if(exSel)g.ex=exSel.value;if(due&&due.value)g.due=new Date(due.value+'T23:59:00').getTime();
    // ponto de partida: a melhor marca de hoje (a barra mede o caminho daqui até a meta)
    if(!GT[g.t].wk){const s=gState({...g,start:null});g.start=s.cur!=null?s.cur:(g.t==='tempo'?g.target*1.25:0)}
    colPut('goals',uidGen('g'),g);GX.form=null;toast('Meta criada · aparece no PC e no celular');gMount(area)};
  host.appendChild(box)}

function gMount(area){const v=area==='lift'?'treino':area==='run'?'corrida':'relatorio';const s=document.querySelector('section[data-v="'+v+'"]');if(!s)return;
  if((area==='lift'&&FX.edit)||(area==='run'&&FX.run))return;
  let w=s.querySelector(':scope > .gl-wrap');if(!w){w=gEl('div','gl-wrap');s.insertBefore(w,s.firstChild)}
  w.innerHTML='';const hd=gEl('div','g-h');hd.innerHTML='<div><div class="g-eyebrow">Metas</div><h2>Sua evolução</h2></div><span class="g-sp"></span>';
  const nb=gEl('button','g-btn ghost');nb.type='button';nb.innerHTML=SVG(IC.plus)+'<span>Nova meta</span>';const fo=GX.form&&GX.form.area===area;nb.onclick=()=>{GX.form={area};gMount(area)};if(!fo)hd.appendChild(nb);w.appendChild(hd);
  if(fo)gForm(area,w);
  const G=COL.goals.data||{};const ids=Object.keys(G).filter(id=>GT[G[id].t]&&GT[G[id].t].area===area).sort((a,b)=>(G[a].at||0)-(G[b].at||0));
  if(!ids.length&&!fo){w.appendChild(gEl('p','note gl-empty',area==='foco'?'Crie uma meta de horas de foco por semana ou de dias batendo a meta do dia.':area==='lift'?'Crie uma meta de treinos ou de minutos de musculação por semana.':'Crie uma meta de distância, de tempo (ex.: 5 km em 25:00) ou de km por semana.'));return}
  const grid=gEl('div','gl-grid');ids.forEach(id=>grid.appendChild(gCard(id,G[id])));w.appendChild(grid)}


/* ---------- abas novas: só Metas + o que você fez desde o começo da fase ---------- */
function gDate(t){return new Date(t).toLocaleDateString('pt-BR',{weekday:'short',day:'numeric',month:'short'})}
trRender=function(){const s=gSection('treino','Musculação');s.innerHTML='';gMount('lift');
  const hs=gEl('div','panel g-card');hs.style.padding='20px';s.appendChild(hs);
  hs.innerHTML='<div class="g-eyebrow">Desde o começo da fase</div><h2 style="margin:4px 0 10px">Treinos feitos</h2>';
  const L=gLifts().slice().reverse();
  if(!L.length)hs.appendChild(gEl('p','note','Seus treinos de musculação do Samsung Health (Galaxy Watch) entram aqui sozinhos, pelo app do celular.'));
  L.slice(0,20).forEach(l=>{const r=gEl('div','f-log');r.innerHTML='<b></b><span></span>';r.querySelector('b').textContent='Musculação'+(l.dur?' · '+Math.round(l.dur/60)+' min':'');
    r.querySelector('span').textContent=gDate(l.at)+(l.kcal?' · '+Math.round(l.kcal)+' kcal':'');hs.appendChild(r)})};
ruRender=function(){const s=gSection('corrida','Corrida');s.innerHTML='';gMount('run');
  const hs=gEl('div','panel g-card');hs.style.padding='20px';s.appendChild(hs);
  hs.innerHTML='<div class="g-eyebrow">Desde o começo da fase</div><h2 style="margin:4px 0 10px">Suas corridas</h2>';
  const runs=gRuns().slice().reverse();
  if(!runs.length)hs.appendChild(gEl('p','note','Suas corridas do Samsung Health entram aqui sozinhas, pelo app do celular.'));
  runs.slice(0,20).forEach(r=>{const row=gEl('div','f-log');const km=(r.m||0)/1000,pace=km>0?r.dur/km:0;row.innerHTML='<b></b><span></span>';
    row.querySelector('b').textContent='Corrida'+(km?' · '+km.toFixed(2).replace('.',',')+' km':'');
    row.querySelector('span').textContent=gDate(r.at)+' · '+Math.round((r.dur||0)/60)+' min'+(pace?' · '+mmss(pace)+' /km':'');hs.appendChild(row)})};
colOn('goals',()=>{if(view==='treino')gMount('lift');if(view==='corrida')gMount('run');if(view==='relatorio')gMount('foco');gSeed()});
{const _sv=setView;setView=function(v){_sv.apply(this,arguments);if(v==='relatorio')setTimeout(()=>{try{gMount('foco')}catch(e){console.warn(e)}},60)}}
setInterval(()=>{if(view==='relatorio'&&!document.hidden&&!GX.form)try{gMount('foco')}catch(e){}},60000);

/* ---------- importar treinos (arquivo que o Claude gera a partir do Hevy) ---------- */
function gImport(){const i=document.createElement('input');i.type='file';i.accept='.json,application/json';
  i.onchange=async()=>{const f=i.files&&i.files[0];if(!f)return;try{const j=JSON.parse(await f.text());const W=(j&&j.workouts)||[];let n=0;
    W.forEach(w=>{const at=+new Date(w.start||w.at);if(!at||at<FIT0)return;const id='hv_'+String(w.id||at).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,60);if(COL.liftlog.data[id])return;
      const sets=(w.sets||[]).filter(x=>x&&x.n&&(x.reps||0)>0).map(x=>({n:String(x.n).slice(0,80),kg:+x.kg||0,reps:+x.reps||0}));
      colPut('liftlog',id,{at,dur:w.end?Math.round((+new Date(w.end)-at)/1000):0,wname:String(w.name||'Treino').slice(0,80),sets,src:'hevy'});n++});
    toast(n?n+(n===1?' treino importado':' treinos importados'):'Nada novo para importar')}catch(e){toast('Arquivo não reconhecido')}};i.click()}

/* ---------- metas da fase (criadas uma vez só; dá para apagar ou mudar) ---------- */
function gSeed(){const c=COL.goals;if(!c)return;
  // tudo pelo Samsung Health: sem cargas por exercício, então as metas de carga saem
  if((c.data||{}).seed26&&!(c.data||{}).seed27&&store!=='loading'&&(store!=='cloud'||c.cloud)){['s26_sup','s26_pux','s26_ros'].forEach(id=>{if(c.data[id])colDel('goals',id)});
    if(!c.data.s26_minL)colPut('goals','s26_minL',{t:'minL',target:240,at:FIT0});colPut('goals','seed27',{at:Date.now()});return}
  if((c.data||{}).seed26)return;if(store==='cloud'&&!c.cloud)return;if(store==='loading')return;
  const due=new Date('2027-06-17T23:59:00').getTime(),at=FIT0;const G={
    s26_5k:{t:'tempo',d:5,target:1500,start:1945,due,at},
    s26_10k:{t:'tempo',d:10,target:3300,start:4300,due,at},
    s26_21k:{t:'dist',target:21.1,start:5.4,due,at},
    s26_vol:{t:'vol',target:20,at},
    s26_freq:{t:'freqL',target:4,at},
    s26_minL:{t:'minL',target:240,at},
    s26_focoW:{t:'focoW',target:45,at},
    s26_focoD:{t:'focoD',target:6,at}};
  Object.entries(G).forEach(([id,g])=>{if(!c.data[id])colPut('goals',id,g)});colPut('goals','seed26',{at:Date.now()});colPut('goals','seed27',{at:Date.now()})}
// na nuvem quem chama é a primeira leitura da coleção (colOn acima); sem nuvem, chama aqui
setTimeout(function tryS(){try{if(store==='loading')return setTimeout(tryS,1500);if(store!=='cloud')gSeed()}catch(e){}},1500);
