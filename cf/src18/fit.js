/* ===================== v18: Saúde → Musculação e Corrida (montar no celular/PC, treinar nos relógios) ===================== */
const EXS={
 'Peito':['Supino reto (barra)','Supino reto (halteres)','Supino inclinado (barra)','Supino inclinado (halteres)','Supino declinado','Crucifixo (halteres)','Crucifixo na máquina (peck deck)','Crossover no cabo','Flexão de braço','Paralelas (mergulho)','Chest press (máquina)'],
 'Costas':['Barra fixa','Puxada frontal (pulldown)','Puxada com triângulo','Remada curvada (barra)','Remada unilateral (halter)','Remada baixa (cabo)','Remada cavalinho (T)','Pulldown braços estendidos','Levantamento terra','Hiperextensão lombar'],
 'Ombros':['Desenvolvimento (halteres)','Desenvolvimento (barra)','Desenvolvimento na máquina','Elevação lateral','Elevação frontal','Crucifixo invertido','Face pull','Encolhimento (trapézio)','Remada alta'],
 'Bíceps':['Rosca direta (barra)','Rosca alternada (halteres)','Rosca martelo','Rosca Scott','Rosca concentrada','Rosca no cabo'],
 'Tríceps':['Tríceps na polia (corda)','Tríceps na polia (barra)','Tríceps testa','Tríceps francês','Tríceps banco','Supino fechado'],
 'Pernas':['Agachamento livre','Agachamento frontal','Agachamento búlgaro','Leg press 45°','Hack machine','Cadeira extensora','Mesa flexora','Cadeira flexora','Stiff','Levantamento terra romeno','Afundo (passada)','Elevação pélvica (hip thrust)','Cadeira abdutora','Cadeira adutora','Panturrilha em pé','Panturrilha sentado'],
 'Abdômen':['Abdominal crunch','Abdominal na polia','Elevação de pernas','Prancha','Prancha lateral','Abdominal oblíquo','Roda abdominal'],
 'Corpo todo':['Kettlebell swing','Burpee','Clean (arremesso)','Thruster','Farmer walk','Corda naval']};
const EXALL=Object.entries(EXS).flatMap(([g,l])=>l.map(n=>({n,g})));
colInit('workouts');colInit('liftlog');colInit('runplans');colInit('runlog');
['workouts','liftlog'].forEach(c=>colOn(c,()=>{if(view==='treino')trRender()}));
['runplans','runlog'].forEach(c=>colOn(c,()=>{if(view==='corrida')ruRender()}));
const FX={edit:null,exSel:null};
const kgFmt=v=>(Math.round(v*10)/10).toLocaleString('pt-BR')+' kg';
const e1rm=(kg,r)=>kg*(1+r/30);   /* Epley */

/* ---------- Musculação ---------- */
function trRender(){const s=gSection('treino','Musculação');if(FX.edit){trEditor(s);return}s.innerHTML='';
  const W=COL.workouts.data,L=COL.liftlog.data;
  const h=gEl('div','g-h');h.innerHTML='<div><div class="g-eyebrow">Musculação</div><h2>Suas fichas</h2></div><span class="g-sp"></span>';
  const nb=gEl('button','g-btn');nb.type='button';nb.innerHTML=SVG(IC.plus)+'<span>Nova ficha</span>';nb.onclick=()=>{FX.edit={id:uidGen('w'),name:'Treino '+String.fromCharCode(65+Object.keys(W).length%26),ex:[],isNew:true};trRender()};h.appendChild(nb);s.appendChild(h);
  const grid=gEl('div','f-grid');s.appendChild(grid);
  const ids=Object.keys(W).sort((a,b)=>(W[a].order||0)-(W[b].order||0)||(W[a].name||'').localeCompare(W[b].name||''));
  if(!ids.length)grid.appendChild(gEl('div','panel g-empty','Monte sua primeira ficha: escolha os exercícios, as séries, as repetições e a carga. Depois ela aparece no Galaxy Watch e no Garmin para você treinar.'));
  ids.forEach(id=>{const w=W[id];const last=Object.values(L).filter(x=>x.wid===id).sort((a,b)=>b.at-a.at)[0];
    const c=gEl('button','panel f-card');c.type='button';c.innerHTML='<div class="g-eyebrow"></div><h3></h3><p class="note"></p><div class="f-chips"></div>';
    c.querySelector('.g-eyebrow').textContent=(w.ex||[]).length+' exercício'+((w.ex||[]).length===1?'':'s');c.querySelector('h3').textContent=w.name;
    c.querySelector('.note').textContent=last?'Último: '+new Date(last.at).toLocaleDateString('pt-BR',{weekday:'short',day:'numeric',month:'short'}):'Ainda não treinado';
    const ch=c.querySelector('.f-chips');[...new Set((w.ex||[]).map(e=>e.g).filter(Boolean))].slice(0,4).forEach(g=>ch.appendChild(gEl('span','f-chip',g)));
    c.onclick=()=>{FX.edit=clone(w);FX.edit.id=id;trRender()};grid.appendChild(c)});
  // evolução de carga
  const ev=gEl('div','panel g-card');ev.style.padding='20px';s.appendChild(ev);
  const exNames=[...new Set(Object.values(L).flatMap(l=>(l.sets||[]).map(x=>x.n)))].sort();
  ev.innerHTML='<div class="g-h"><div><div class="g-eyebrow">Evolução de carga</div><h2>Por exercício</h2></div><span class="g-sp"></span></div>';
  if(!exNames.length){ev.appendChild(gEl('p','note','Quando você treinar pelo relógio, a carga de cada série aparece aqui, com o gráfico da sua evolução.'))}
  else{const sel=document.createElement('select');sel.className='g-in';sel.style.maxWidth='320px';exNames.forEach(n=>{const o=document.createElement('option');o.value=o.textContent=n;sel.appendChild(o)});
    if(FX.exSel&&exNames.includes(FX.exSel))sel.value=FX.exSel;sel.onchange=()=>{FX.exSel=sel.value;trChart(box,sel.value)};ev.querySelector('.g-h').appendChild(sel);const box=gEl('div');ev.appendChild(box);trChart(box,sel.value)}
  // histórico
  const hs=gEl('div','panel g-card');hs.style.padding='20px';hs.innerHTML='<div class="g-eyebrow">Histórico</div><h2 style="margin:4px 0 10px">Treinos feitos</h2>';s.appendChild(hs);
  const logs=Object.values(L).sort((a,b)=>b.at-a.at).slice(0,12);if(!logs.length)hs.appendChild(gEl('p','note','Nenhum treino registrado ainda.'));
  logs.forEach(l=>{const r=gEl('div','f-log');const vol=(l.sets||[]).reduce((a,x)=>a+(x.kg||0)*(x.reps||0),0);
    r.innerHTML='<b></b><span></span>';r.querySelector('b').textContent=l.wname||'Treino';r.querySelector('span').textContent=new Date(l.at).toLocaleDateString('pt-BR',{weekday:'short',day:'numeric',month:'short'})+' · '+(l.sets||[]).length+' séries · '+Math.round(vol).toLocaleString('pt-BR')+' kg levantados'+(l.dur?' · '+Math.round(l.dur/60)+' min':'')+(l.src?' · '+(SRC_LBL[l.src]||l.src):'');hs.appendChild(r)})}
function trChart(box,name){const L=Object.values(COL.liftlog.data).sort((a,b)=>a.at-b.at);const pts=[];
  L.forEach(l=>{const ss=(l.sets||[]).filter(x=>x.n===name&&x.kg>0);if(!ss.length)return;pts.push({at:l.at,max:Math.max(...ss.map(x=>x.kg)),rm:Math.max(...ss.map(x=>e1rm(x.kg,x.reps||1)))})});
  box.innerHTML='';if(!pts.length){box.appendChild(gEl('p','note','Sem registros deste exercício.'));return}
  const W=Math.max(300,Math.min(760,box.clientWidth||700)),H=200,P=34;const mx=Math.max(...pts.map(p=>p.rm))*1.08,mn=Math.min(...pts.map(p=>p.max))*.9;
  const X=i=>P+(pts.length===1?(W-2*P)/2:i*(W-2*P)/(pts.length-1)),Y=v=>H-24-(v-mn)/(mx-mn||1)*(H-50);
  let svg='<svg viewBox="0 0 '+W+' '+H+'" class="bd-week" role="img" aria-label="Evolução de carga">';
  [0,.5,1].forEach(f=>{const v=mn+(mx-mn)*f,y=Y(v);svg+='<line x1="'+P+'" x2="'+(W-P/2)+'" y1="'+y+'" y2="'+y+'" style="stroke:var(--c-line2)"/><text x="4" y="'+(y+4)+'" font-size="11" style="fill:var(--c-muted)">'+Math.round(v)+'</text>'});
  const line=k=>pts.map((p,i)=>X(i).toFixed(1)+','+Y(p[k]).toFixed(1)).join(' ');
  svg+='<polyline points="'+line('rm')+'" fill="none" stroke="#009575" stroke-width="2" stroke-dasharray="5 5" opacity=".8"/><polyline points="'+line('max')+'" fill="none" stroke="#24926C" stroke-width="3" stroke-linejoin="round"/>';
  pts.forEach((p,i)=>{svg+='<circle cx="'+X(i)+'" cy="'+Y(p.max)+'" r="5" fill="#24926C"><title>'+new Date(p.at).toLocaleDateString('pt-BR')+': '+kgFmt(p.max)+'</title></circle>'});
  svg+='</svg>';const d=gEl('div');d.innerHTML=svg;box.appendChild(d);
  const first=pts[0].max,last=pts[pts.length-1].max,diff=last-first;
  const lg=gEl('div','bd-leg');lg.innerHTML='<span><i style="background:#24926C"></i>Maior carga</span><span><i style="background:#009575"></i>1RM estimado</span>';
  const dl=gEl('span',null,(diff>=0?'▲ ':'▼ ')+kgFmt(Math.abs(diff))+' desde o primeiro registro');dl.style.cssText='margin-left:auto;font-weight:700;color:'+(diff>=0?'var(--ok)':'var(--c-muted)');lg.appendChild(dl);box.appendChild(lg)}
function trEditor(s){const w=FX.edit;s.innerHTML='';
  const h=gEl('div','g-h');const back=gEl('button','g-icbtn');back.type='button';back.innerHTML=SVG('<path d="M15 18l-6-6 6-6"/>');back.setAttribute('aria-label','Voltar');back.onclick=()=>{FX.edit=null;trRender()};h.appendChild(back);
  const nm=gEl('input','g-in');nm.value=w.name||'';nm.placeholder='Nome da ficha (ex.: Treino A — Peito e tríceps)';nm.style.cssText='font-size:18px;font-weight:700;max-width:520px';nm.oninput=()=>w.name=nm.value;h.appendChild(nm);s.appendChild(h);
  const list=gEl('div','f-exlist');s.appendChild(list);
  const draw=()=>{list.innerHTML='';if(!w.ex.length)list.appendChild(gEl('div','panel g-empty','Adicione os exercícios desta ficha.'));
    w.ex.forEach((e,i)=>{const r=gEl('div','panel f-ex');r.innerHTML='<div class="f-exh"><span class="f-n">'+(i+1)+'</span><div style="flex:1;min-width:0"><b></b><small></small></div></div><div class="f-fields"></div>';
      r.querySelector('b').textContent=e.n;r.querySelector('small').textContent=e.g||'';
      const F=r.querySelector('.f-fields');const fld=(lbl,key,step,min,suf)=>{const l=gEl('label','f-fld');l.appendChild(gEl('span',null,lbl));const inp=document.createElement('input');inp.type='number';inp.step=step;inp.min=min;inp.value=e[key]??'';inp.inputMode='decimal';inp.oninput=()=>{e[key]=inp.value===''?null:+inp.value};l.appendChild(inp);if(suf)l.appendChild(gEl('em',null,suf));F.appendChild(l)};
      fld('Séries','sets',1,1);fld('Repetições','reps',1,1);fld('Carga','kg',.5,0,'kg');fld('Descanso','rest',15,0,'s');
      const tools=gEl('div','f-tools');const tb=(ic,lbl,fn)=>{const b=gEl('button','n-act');b.type='button';b.title=lbl;b.setAttribute('aria-label',lbl);b.innerHTML=SVG(ic);b.onclick=fn;tools.appendChild(b)};
      tb('<path d="M12 19V5M5 12l7-7 7 7"/>','Subir',()=>{if(i>0){[w.ex[i-1],w.ex[i]]=[w.ex[i],w.ex[i-1]];draw()}});
      tb('<path d="M12 5v14M5 12l7 7 7-7"/>','Descer',()=>{if(i<w.ex.length-1){[w.ex[i+1],w.ex[i]]=[w.ex[i],w.ex[i+1]];draw()}});
      tb(IC.trash,'Remover',()=>{w.ex.splice(i,1);draw()});r.querySelector('.f-exh').appendChild(tools);list.appendChild(r)})};
  draw();
  // escolher exercícios
  const pk=gEl('div','panel g-card');pk.style.padding='18px';pk.innerHTML='<div class="g-eyebrow">Adicionar exercício</div>';s.appendChild(pk);
  const q=gEl('input','g-in');q.placeholder='Buscar (ex.: supino, agachamento) ou digite um novo';q.style.margin='10px 0';pk.appendChild(q);
  const gs=gEl('div','a-tabs');pk.appendChild(gs);let grp='Peito';
  const res=gEl('div','f-pick');pk.appendChild(res);
  const show=()=>{gs.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.g===grp&&!q.value));res.innerHTML='';
    const qq=q.value.trim().toLowerCase();let items=qq?EXALL.filter(x=>x.n.toLowerCase().includes(qq)):EXALL.filter(x=>x.g===grp);
    if(qq&&!EXALL.some(x=>x.n.toLowerCase()===qq))items=[...items,{n:q.value.trim(),g:'Personalizado',custom:true}];
    items.forEach(x=>{const b=gEl('button','f-pi');b.type='button';b.innerHTML=SVG(IC.plus)+'<span></span>';b.querySelector('span').textContent=x.custom?'Criar "'+x.n+'"':x.n;
      b.onclick=()=>{const prev=Object.values(COL.liftlog.data).flatMap(l=>l.sets||[]).filter(z=>z.n===x.n&&z.kg).sort((a,b)=>b.at-a.at)[0];
        w.ex.push({n:x.n,g:x.g,sets:3,reps:x.g==='Abdômen'?15:10,kg:prev?prev.kg:null,rest:lsGet('g18rest',90)});draw();b.classList.add('ok');setTimeout(()=>b.classList.remove('ok'),600)};res.appendChild(b)})};
  Object.keys(EXS).forEach(g=>{const b=gEl('button',null,g);b.type='button';b.dataset.g=g;b.onclick=()=>{grp=g;q.value='';show()};gs.appendChild(b)});q.oninput=show;show();
  const act=gEl('div');act.style.cssText='display:flex;gap:10px;flex-wrap:wrap';
  const sv=gEl('button','g-btn','Salvar ficha');sv.type='button';sv.onclick=()=>{if(!w.name.trim())w.name='Treino';const {id,isNew,...o}=w;o.upd=now();if(o.order==null)o.order=now();colPut('workouts',id,o);FX.edit=null;toast('Ficha salva · já aparece nos relógios');trRender()};act.appendChild(sv);
  if(!w.isNew){const dl=gEl('button','g-btn ghost','Apagar ficha');dl.type='button';dl.onclick=()=>{const id=w.id,o=COL.workouts.data[id];colDel('workouts',id);FX.edit=null;trRender();toast('Ficha apagada',{label:'Desfazer',fn:()=>colPut('workouts',id,o)})};act.appendChild(dl)}
  s.appendChild(act)}

/* ---------- Corrida ---------- */
const RUN_BASE={
  livre:{name:'Corrida livre',warm:0,n:0,on:0,off:0,cool:0,builtin:true},
  int21:{name:'Intervalado 6× 2 min forte / 1 min leve',warm:8,n:6,on:120,off:60,cool:5,builtin:true},
  int11:{name:'Tiros 10× 1 min / 1 min',warm:10,n:10,on:60,off:60,cool:5,builtin:true},
  tempo:{name:'Ritmo (tempo run) 20 min',warm:10,n:1,on:1200,off:0,cool:5,builtin:true}};
function runPlans(){return {...RUN_BASE,...COL.runplans.data}}
const mmss=s=>Math.floor(s/60)+':'+pad(Math.round(s%60));
function runTotal(p){return p.warm*60+p.n*(p.on+p.off)+p.cool*60}
function ruRender(){const s=gSection('corrida','Corrida');if(FX.run){ruEditor(s);return}s.innerHTML='';
  const h=gEl('div','g-h');h.innerHTML='<div><div class="g-eyebrow">Corrida</div><h2>Treinos para o relógio</h2></div><span class="g-sp"></span>';
  const nb=gEl('button','g-btn');nb.type='button';nb.innerHTML=SVG(IC.plus)+'<span>Novo intervalado</span>';nb.onclick=()=>{FX.run={id:uidGen('r'),name:'Meu intervalado',warm:8,n:5,on:180,off:90,cool:5,isNew:true};ruRender()};h.appendChild(nb);s.appendChild(h);
  const grid=gEl('div','f-grid');s.appendChild(grid);const P=runPlans();
  Object.entries(P).forEach(([id,p])=>{const c=gEl('button','panel f-card');c.type='button';const tot=runTotal(p);
    c.innerHTML='<div class="g-eyebrow"></div><h3></h3><div class="r-bar"></div><p class="note"></p>';c.querySelector('.g-eyebrow').textContent=p.builtin?'Pronto':'Seu treino';c.querySelector('h3').textContent=p.name;
    c.querySelector('.note').textContent=p.n?((p.warm?p.warm+' min aquecendo · ':'')+p.n+'× '+mmss(p.on)+(p.off?' / '+mmss(p.off):'')+(p.cool?' · '+p.cool+' min soltando':'')+' · '+Math.round(tot/60)+' min'):'Sem roteiro: você corre e o relógio mede ritmo, distância e batimento.';
    const bar=c.querySelector('.r-bar');if(tot){const seg=(sec,cls)=>{if(!sec)return;const i=gEl('i',cls);i.style.flex=String(sec);bar.appendChild(i)};seg(p.warm*60,'w');for(let k=0;k<p.n;k++){seg(p.on,'on');seg(p.off,'off')}seg(p.cool*60,'w')}else bar.hidden=true;
    c.onclick=()=>{if(p.builtin)return toast('Treino pronto: aparece no Galaxy Watch e no Garmin em Corrida');FX.run={...p,id};ruRender()};grid.appendChild(c)});
  // histórico: relógios (runlog) + Health Connect
  const hs=gEl('div','panel g-card');hs.style.padding='20px';hs.innerHTML='<div class="g-eyebrow">Histórico</div><h2 style="margin:4px 0 10px">Suas corridas</h2>';s.appendChild(hs);
  const runs=Object.values(COL.runlog.data).map(r=>({...r,k:'app'}));
  Object.entries(HEALTH).forEach(([d,doc])=>{const o=((doc.src||{}).hc||{}).o||{};Object.entries(o).forEach(([src,v])=>(v.ex||[]).filter(e=>/corrida|trilha/.test(e.t)).forEach(e=>{
    if(!runs.some(r=>Math.abs((r.at||0)-e.s)<10*6e4))runs.push({at:e.s,dur:(e.e-e.s)/1000,m:e.m,src,name:e.n||'Corrida'})}))});
  runs.sort((a,b)=>b.at-a.at);if(!runs.length)hs.appendChild(gEl('p','note','Suas corridas feitas no Galaxy Watch e no Garmin aparecem aqui.'));
  runs.slice(0,15).forEach(r=>{const row=gEl('div','f-log');const km=(r.m||0)/1000,pace=km>0?r.dur/km:0;
    row.innerHTML='<b></b><span></span>';row.querySelector('b').textContent=(r.name||'Corrida')+(km?' · '+km.toFixed(2).replace('.',',')+' km':'');
    row.querySelector('span').textContent=new Date(r.at).toLocaleDateString('pt-BR',{weekday:'short',day:'numeric',month:'short'})+' · '+Math.round((r.dur||0)/60)+' min'+(pace?' · '+mmss(pace)+' /km':'')+(r.hr?' · '+r.hr+' bpm':'')+(r.src?' · '+(SRC_LBL[r.src]||r.src):'');hs.appendChild(row)})}
function ruEditor(s){const p=FX.run;s.innerHTML='';
  const h=gEl('div','g-h');const back=gEl('button','g-icbtn');back.type='button';back.innerHTML=SVG('<path d="M15 18l-6-6 6-6"/>');back.setAttribute('aria-label','Voltar');back.onclick=()=>{FX.run=null;ruRender()};h.appendChild(back);
  const nm=gEl('input','g-in');nm.value=p.name;nm.style.cssText='font-size:18px;font-weight:700;max-width:520px';nm.oninput=()=>p.name=nm.value;h.appendChild(nm);s.appendChild(h);
  const c=gEl('div','panel g-card');c.style.padding='20px';const F=gEl('div','f-fields');c.appendChild(F);s.appendChild(c);
  const prev=gEl('div','r-bar');prev.style.marginTop='16px';c.appendChild(prev);const sum=gEl('p','note');c.appendChild(sum);
  const upd=()=>{prev.innerHTML='';const seg=(sec,cls)=>{if(!sec)return;const i=gEl('i',cls);i.style.flex=String(sec);prev.appendChild(i)};seg(p.warm*60,'w');for(let k=0;k<p.n;k++){seg(p.on,'on');seg(p.off,'off')}seg(p.cool*60,'w');sum.textContent='Total: '+Math.round(runTotal(p)/60)+' min · o relógio avisa por vibração e voz em cada troca.'};
  const fld=(lbl,key,step,min,suf,mul)=>{const l=gEl('label','f-fld');l.appendChild(gEl('span',null,lbl));const inp=document.createElement('input');inp.type='number';inp.step=step;inp.min=min;inp.value=mul?p[key]/mul:p[key];inp.oninput=()=>{p[key]=Math.max(0,+inp.value||0)*(mul||1);upd()};l.appendChild(inp);if(suf)l.appendChild(gEl('em',null,suf));F.appendChild(l)};
  fld('Aquecimento','warm',1,0,'min');fld('Repetições','n',1,1,'×');fld('Forte','on',5,5,'s');fld('Leve','off',5,0,'s');fld('Desaquecimento','cool',1,0,'min');upd();
  const act=gEl('div');act.style.cssText='display:flex;gap:10px;flex-wrap:wrap';
  const sv=gEl('button','g-btn','Salvar treino');sv.type='button';sv.onclick=()=>{const {id,isNew,builtin,...o}=p;o.upd=now();colPut('runplans',id,o);FX.run=null;toast('Treino salvo · já aparece nos relógios');ruRender()};act.appendChild(sv);
  if(!p.isNew){const dl=gEl('button','g-btn ghost','Apagar');dl.type='button';dl.onclick=()=>{colDel('runplans',p.id);FX.run=null;ruRender()};act.appendChild(dl)}s.appendChild(act)}
{const gr=gRouteRender;gRouteRender=function(){gr();if(view==='treino')trRender();if(view==='corrida')ruRender()}}
