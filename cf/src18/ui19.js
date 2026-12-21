/* ================= v19 · movimento e detalhes de interface ================= */
(function g19Init(){
  // fundo vivo
  if(!document.getElementById('gAura')){const a=document.createElement('div');a.id='gAura';a.setAttribute('aria-hidden','true');a.innerHTML='<i></i><i></i><i></i>';document.body.prepend(a);const g=document.createElement('div');g.id='gGrain';g.setAttribute('aria-hidden','true');a.after(g)}
  // anel: gradiente na cor do momento, 60 marcas de minuto e o ponto de luz na ponta
  const sv=document.querySelector('.ring-box svg');if(!sv||sv.querySelector('#g19Ring'))return;const ns='http://www.w3.org/2000/svg';
  const d=document.createElementNS(ns,'defs');d.innerHTML='<linearGradient id="g19Ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--m2)"/><stop offset="1" style="stop-color:var(--m1)"/></linearGradient>';sv.prepend(d);
  const g=document.createElementNS(ns,'g');g.setAttribute('class','g19-tk');
  for(let i=0;i<60;i++){const a=i/60*Math.PI*2,mj=i%5===0,r1=mj?38.2:39.2,r2=40.6;const l=document.createElementNS(ns,'line');
    l.setAttribute('x1',(50+r1*Math.cos(a)).toFixed(2));l.setAttribute('y1',(50+r1*Math.sin(a)).toFixed(2));l.setAttribute('x2',(50+r2*Math.cos(a)).toFixed(2));l.setAttribute('y2',(50+r2*Math.sin(a)).toFixed(2));
    if(mj)l.setAttribute('class','mj');g.appendChild(l)}
  sv.insertBefore(g,sv.querySelector('.ring-fg'));
  // v20 · Lago: gradiente ciano→azul→violeta, aros de vidro, brilho e reflexo acompanhando o progresso
  const d2=document.createElementNS(ns,'defs');d2.innerHTML='<linearGradient id="g20Ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--m3)"/><stop offset=".5" style="stop-color:var(--m1)"/><stop offset="1" style="stop-color:var(--m2)"/></linearGradient>'+
    '<linearGradient id="g20Rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".55"/><stop offset=".4" stop-color="#FFFFFF" stop-opacity=".04"/><stop offset="1" stop-color="#FFFFFF" stop-opacity=".25"/></linearGradient>';sv.prepend(d2);
  [48.3,41.8].forEach(r=>{const c=document.createElementNS(ns,'circle');c.setAttribute('class','g20-rim');c.setAttribute('cx','50');c.setAttribute('cy','50');c.setAttribute('r',r);sv.insertBefore(c,sv.querySelector('.ring-fg'))});
  const fg=sv.querySelector('.ring-fg');['g20Glow','g20Spec'].forEach(id=>{const c=document.createElementNS(ns,'circle');c.id=id;c.setAttribute('cx','50');c.setAttribute('cy','50');c.setAttribute('r','45');c.setAttribute('stroke-dasharray',fg.getAttribute('stroke-dasharray')||'282.74');id==='g20Glow'?sv.insertBefore(c,fg):fg.after(c)});
  const h=document.createElementNS(ns,'circle');h.id='g19Head';h.setAttribute('r','2.4');h.setAttribute('cx','95');h.setAttribute('cy','50');sv.appendChild(h);
})();

let g19Last={sid:null,frac:0,mode:null};
function g19Time(prevTxt){
  if(!T)return;const te=document.getElementById('time');if(!te)return;
  document.body.dataset.mode=T.mode||'focus';
  // dígitos que mudaram entram rolando
  const now=te.dataset.t||'';if(prevTxt&&prevTxt!==now&&prevTxt.length===now.length){const ds=te.querySelectorAll('.d');let k=0;
    for(let i=0;i<now.length;i++){if(now[i]===':')continue;if(now[i]!==prevTxt[i]&&ds[k])ds[k].classList.add('roll');k++}}
  // ponta do anel e marcas já percorridas
  const r=Math.max(0,remaining()),left=T.duration?r/T.duration:1,a=left*Math.PI*2;
  const hd=document.getElementById('g19Head');if(hd){hd.setAttribute('cx',(50+45*Math.cos(a)).toFixed(2));hd.setAttribute('cy',(50+45*Math.sin(a)).toFixed(2))}
  const fg=document.getElementById('ring');if(fg){const o=fg.getAttribute('stroke-dashoffset');['g20Glow','g20Spec'].forEach(id=>{const c=document.getElementById(id);if(c)c.setAttribute('stroke-dashoffset',o)})}
  const n=Math.round(left*60),ls=document.querySelectorAll('.g19-tk line');ls.forEach((l,i)=>l.classList.toggle('on',i<n));
  // terminou um ciclo: pulso de luz no anel
  if(g19Last.sid&&g19Last.sid!==T.sessionId&&g19Last.frac<.08){const rb=document.querySelector('.ring-box');if(rb){rb.classList.remove('g19-done');void rb.offsetWidth;rb.classList.add('g19-done');setTimeout(()=>rb.classList.remove('g19-done'),1300)}}
  g19Last={sid:T.sessionId,frac:left,mode:T.mode};
}
{const _rt=renderTime;renderTime=function(){const te=document.getElementById('time');const prev=te?te.dataset.t:'';_rt.apply(this,arguments);try{g19Time(prev)}catch(e){}}}

// colunas vazias não deixam buraco no topo
function g19Cols(){document.querySelectorAll('.wrap>.grid>.col').forEach(c=>{const vis=[...c.children].some(x=>!x.hidden&&getComputedStyle(x).display!=='none');c.classList.toggle('g19-empty',!vis)})}
{const st=document.createElement('style');st.textContent='html.g18 .wrap>.grid>.col.g19-empty{display:none!important}';document.head.appendChild(st)}
{const _r=render;render=function(){const out=_r.apply(this,arguments);try{if(T)document.body.dataset.mode=T.mode||'focus';requestAnimationFrame(g19Cols)}catch(e){}return out}}
{const _sv=setView;setView=function(){const out=_sv.apply(this,arguments);requestAnimationFrame(g19Cols);return out}}
setTimeout(g19Cols,300);

// concluir tarefa pelo círculo: o check estala, o título é riscado e o cartão desliza antes de sair da lista
document.addEventListener('click',e=>{const ck=e.target.closest&&e.target.closest('.task .check[data-act="done"]');if(!ck)return;const li=ck.closest('.task');const id=li&&li.dataset.id;const t=id&&tasks[id];
  if(!t||doneNow(t)||li.classList.contains('gDone'))return;
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  e.stopPropagation();e.preventDefault();li.classList.add('gDone');try{if(navigator.vibrate)navigator.vibrate(12)}catch(_){}
  setTimeout(()=>{toggleDone(id)},520)},true);
try{document.fonts&&document.fonts.ready.then(()=>{gInd();setTimeout(gInd,300)})}catch(e){}
// volume: a parte cheia do trilho acompanha o valor
function g20Range(el){const mn=+el.min||0,mx=+el.max||100;el.style.setProperty('--v',((+el.value-mn)/(mx-mn)*100).toFixed(1))}
document.addEventListener('input',e=>{if(e.target&&e.target.type==='range')g20Range(e.target)},true);
setInterval(()=>document.querySelectorAll('input[type=range]').forEach(g20Range),1500);setTimeout(()=>document.querySelectorAll('input[type=range]').forEach(g20Range),200);
