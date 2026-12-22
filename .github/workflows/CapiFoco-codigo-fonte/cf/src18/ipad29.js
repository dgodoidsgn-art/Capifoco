/* =====================================================================
   ipad29 · "Estúdio": o CapiFoco desenhado para o iPad 10 (deitado e em pé)
   - navegação própria: barra lateral de vidro (deitado) e barra de abas flutuante (em pé)
   - ilha viva: o tempo do timer aparece na navegação quando você está em outra tela
   - trilha do dia, lente que desliza entre abas, arco do timer com mola,
     play/pausa e concluir tarefa animados, troca de telas e giro da tela fluidos
   Liga sozinho no iPad (app ou Safari). ?ipx=1 força em outro aparelho, ?ipx=0 desliga.
   ===================================================================== */
const IPX=(function(){try{const q=new URLSearchParams(location.search).get('ipx');if(q==='1'||q==='0')localStorage.setItem('capifoco:ipx',q);
  const f=localStorage.getItem('capifoco:ipx');const ua=navigator.userAgent;
  const pad=!!window.CapiIOS||/iPad/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
  return f==='1'||(f!=='0'&&pad)}catch(e){return false}})();
if(IPX){(function(){
  const H=document.documentElement;H.classList.add('ipx');
  const IC={
    foco:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/>',
    tarefas:'<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    notas:'<path d="M6 3.5h8l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 19V5A1.5 1.5 0 0 1 6 3.5z"/><path d="M14 3.5V8h4M8.5 12.5h7M8.5 16h5"/>',
    relatorio:'<path d="M4 20h16"/><rect x="5.5" y="11" width="3" height="6.5" rx="1.2"/><rect x="10.5" y="6" width="3" height="11.5" rx="1.2"/><rect x="15.5" y="9" width="3" height="8.5" rx="1.2"/>',
    corpo:'<path d="M3 12h4l2-4 3 8 2.5-6 1.5 2H21"/>',
    respirar:'<path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7"/>',
    treino:'<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
    corrida:'<circle cx="15" cy="4.5" r="1.8"/><path d="m8 21 3-6 3 2.5V22M6.5 11.5 9 8.5l4 .5 2 3 3 1M11 15l-1.5-4"/>',
    alma:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
    fase:'<path d="M5 21V4M5 4.5c4-2 6 2 10 0s4-1 4-1v9s-1-1-4 1-6-2-10 0"/>',
    reflexoes:'<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20"/>',
    habitos:'<path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z"/>',
    ganhos:'<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.2c-.6-.9-1.6-1.4-2.8-1.4-1.6 0-2.8.8-2.8 2.1 0 3 5.8 1.4 5.8 4.3 0 1.3-1.3 2.1-3 2.1-1.3 0-2.4-.6-3-1.5M12 6v1.8M12 16.3V18"/>',
    mais:'<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>',
    gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
    moon:'<path d="M20.5 13.5A8.5 8.5 0 1 1 10.5 3.5a6.6 6.6 0 0 0 10 10z"/>',
    side:'<rect x="3.5" y="4.5" width="17" height="15" rx="4"/><path d="M9.5 4.5v15"/>'};
  const svg=(d,w)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(w||1.8)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
  const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e};
  const NAMES={foco:'Timer'};
  const GROUPS=Object.entries(GUIDES).map(([g,o])=>({g,n:o.n,items:o.subs.map(([v,l])=>[v,NAMES[v]||l])}));
  const ORDER=[].concat(...GROUPS.map(x=>x.items.map(i=>i[0])));
  const LABEL={};GROUPS.forEach(x=>x.items.forEach(([v,l])=>LABEL[v]=l));
  const TABS=['foco','tarefas','respirar','relatorio'].filter(v=>LABEL[v]);
  const liveHTML='<em class="ipx-live" aria-hidden="true"><i class="ipx-mini"><b></b></i><span></span></em>';

  /* ---------- fundo vivo ---------- */
  const bg=el('div','','<i class="b1"></i><i class="b2"></i><i class="b3"></i><i class="b4"></i>');bg.id='ipxBg';document.body.prepend(bg);

  /* ---------- barra lateral (deitado) ---------- */
  const side=el('aside','ipx-glass');side.id='ipxSide';side.setAttribute('aria-label','Navegação');
  side.innerHTML='<div class="ipx-brand"><span class="mk"><img src="icon-branco.svg" alt=""></span><b>CapiFoco</b>'+
    '<button type="button" class="ipx-collapse" id="ipxCollapse" aria-label="Recolher a barra lateral">'+svg(IC.side)+'</button></div>'+
    '<nav class="ipx-nav"><span class="ipx-lens" aria-hidden="true"></span>'+GROUPS.map(gr=>'<div class="ipx-grp"><small>'+gr.n+'</small>'+
      gr.items.map(([v,l])=>'<button type="button" data-go="'+v+'" title="'+l+'">'+svg(IC[v]||IC.mais)+'<span class="lb">'+l+'</span>'+(v==='foco'?liveHTML:'')+'</button>').join('')+'</div>').join('')+'</nav>'+
    '<div class="ipx-low"><div class="ipx-slot" id="ipxLvlSlot"></div><div class="ipx-lowbtns">'+
    '<button type="button" data-proxy="gTheme" title="Tema">'+svg(IC.moon)+'<span class="lb">Tema</span></button>'+
    '<button type="button" data-proxy="gSet" title="Ajustes">'+svg(IC.gear)+'<span class="lb">Ajustes</span></button></div></div>';
  document.body.appendChild(side);

  /* ---------- barra de abas flutuante (em pé) ---------- */
  const tabs=el('nav','ipx-glass');tabs.id='ipxTabs';tabs.setAttribute('aria-label','Navegação');
  tabs.innerHTML='<span class="ipx-lens" aria-hidden="true"></span>'+TABS.map(v=>'<button type="button" data-go="'+v+'">'+svg(IC[v])+'<span class="lb">'+LABEL[v]+'</span>'+(v==='foco'?liveHTML:'')+'</button>').join('')+
    '<button type="button" data-more="1">'+svg(IC.mais)+'<span class="lb">Mais</span></button>';
  document.body.appendChild(tabs);

  /* ---------- folha "Mais" ---------- */
  const more=el('div','');more.id='ipxMore';more.hidden=true;
  more.innerHTML='<div class="ipx-scrim" data-close="1"></div><div class="ipx-sheet ipx-glass" role="dialog" aria-label="Todas as telas"><i class="ipx-grab"></i>'+
    GROUPS.map(gr=>'<div class="ipx-mgrp"><small>'+gr.n+'</small><div class="ipx-mgrid">'+gr.items.map(([v,l])=>'<button type="button" data-go="'+v+'">'+svg(IC[v]||IC.mais)+'<span>'+l+'</span></button>').join('')+'</div></div>').join('')+
    '<div class="ipx-mgrp"><small>App</small><div class="ipx-mgrid"><button type="button" data-proxy="gTheme">'+svg(IC.moon)+'<span>Tema</span></button><button type="button" data-proxy="gSet">'+svg(IC.gear)+'<span>Ajustes</span></button>'+
    (window.CapiIOS?'<button type="button" data-wcode="1">'+svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>')+'<span>Conectar widgets</span></button>':'')+
    (window.CapiIOS?'<button type="button" data-pip="1">'+svg('<rect x="3" y="5" width="18" height="14" rx="3"/><rect x="12" y="11" width="6.5" height="5.5" rx="1.4" fill="currentColor" stroke="none"/>')+'<span>Timer flutuante</span></button>':'')+
    '</div></div></div>';
  document.body.appendChild(more);
  function moreOpen(o){if(o){more.hidden=false;requestAnimationFrame(()=>more.classList.add('on'))}else{more.classList.remove('on');setTimeout(()=>{if(!more.classList.contains('on'))more.hidden=true},380)}}

  /* ---------- conectar widgets: mostra um código de 6 dígitos ---------- */
  async function showWidgetCode(){let d=$('#ipxCode');if(!d){d=el('div','');d.id='ipxCode';document.body.appendChild(d)}
    d.innerHTML='<div class="ipx-scrim"></div><div class="ipx-codebox ipx-glass" role="dialog" aria-label="Conectar widgets"><small>Conectar widgets</small><b>…</b>'+
      '<p>Na tela inicial, toque e segure o widget do CapiFoco › <em>Editar widget</em> e digite este código. Vale por 10 minutos e só precisa ser feito uma vez.</p><button type="button">Fechar</button></div>';
    d.hidden=false;requestAnimationFrame(()=>d.classList.add('on'));
    const close=()=>{d.classList.remove('on');setTimeout(()=>{d.hidden=true},300)};d.querySelector('button').onclick=close;d.querySelector('.ipx-scrim').onclick=close;
    const code=window.__capiWidgetCode?await window.__capiWidgetCode():null;
    const bb=d.querySelector('b');bb.classList.toggle('err',!code);bb.textContent=code?code.slice(0,3)+' '+code.slice(3):'Sem conexão com a conta. Confira a internet e tente de novo.'}

  /* ---------- cabeçalho: título da tela + conquistas ---------- */
  const head=el('div','');head.id='ipxHead';
  head.innerHTML='<div class="ipx-ttl"><small id="ipxDate"></small><h1 id="ipxTitle"><span></span></h1></div><div class="ipx-hr" id="ipxHR"></div>';
  const wrap=document.querySelector('.wrap');if(wrap)wrap.insertBefore(head,wrap.firstChild);
  function placeHead(){const hr=$('#ipxHR');const gg=$('#gGame');if(gg&&hr&&gg.parentNode!==hr)hr.appendChild(gg);
    const st=$('#gSetTop');if(st&&hr&&st.parentNode!==hr)hr.appendChild(st);
    const lv=$('#gLvl'),slot=$('#ipxLvlSlot');if(lv&&slot&&lv.parentNode!==slot)slot.appendChild(lv)}
  placeHead();setTimeout(placeHead,600);setTimeout(placeHead,2500);
  const fmtDate=()=>{try{const t=new Date(now()).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});return t.charAt(0).toUpperCase()+t.slice(1)}catch(e){return ''}};

  /* ---------- trilha do dia (no painel "Hoje" do timer) ---------- */
  function trackEl(){let t=$('#ipxTrack');const host=$('#gNow');if(!host)return null;
    if(!t){t=el('div','ipx-track');t.id='ipxTrack';t.innerHTML='<div class="ipx-trk-h"><small>Trilha de hoje</small><b></b></div><div class="ipx-trk"></div><p></p>';host.insertBefore(t,host.firstChild)}
    return t}
  let trkKey='';
  function renderTrack(){const t=trackEl();if(!t)return;let goal=S.total||10,every=S.every||5;
    try{if(satOwn()){goal=S.satTotal||8;every=S.satA1||2}}catch(e){}
    const done=fullToday();const k=dayKey(now());const ss=days[k]?Object.values(days[k].sessions||{}):[];const mins=Math.round(ss.reduce((a,b)=>a+(b.min||0),0));
    const runF=T&&T.mode==='focus'&&(T.running||T.remaining<T.duration-1000)&&!FL.on;const p=runF&&T.duration?1-Math.max(0,remaining())/T.duration:0;
    const key=[goal,every,done,mins,Math.round(p*200),runF].join('|');if(key===t.dataset.k)return;t.dataset.k=key;
    const bar=t.querySelector('.ipx-trk');let h='';
    for(let i=0;i<Math.max(goal,done);i++){const st=i<done?'d':(i===done&&runF?'c':'');h+='<i class="'+st+'"'+(st==='c'?' style="--p:'+p.toFixed(3)+'"':'')+'></i>';if(i+1===every&&i+1<goal)h+='<u title="Pausa longa"></u>'}
    bar.innerHTML=h;
    t.querySelector('b').textContent=Math.min(done,goal)+' de '+goal;
    const left=Math.max(0,goal-done);t.querySelector('p').textContent=(mins?fmtMin(mins)+' de foco hoje':'Nenhum foco ainda hoje')+(left?' · faltam '+left:' · meta do dia batida');}

  /* ---------- estado vivo: fase (foco/pausa), ilha viva na navegação ---------- */
  function liveState(){let s=null;try{s=g22State()}catch(e){}return s}
  let lastPhase='';
  function tickLive(){try{if(view!=='foco'&&typeof tmaxOn!=='undefined'&&tmaxOn&&!tmaxBusy)tmaxSet(false)}catch(e){}
    const s=liveState();const run=!!(s&&s.running);const phase=!s?'idle':(s.mode==='focus'?(run?'focus':'ready'):'break');
    if(phase!==lastPhase){H.dataset.phase=phase;lastPhase=phase}
    H.classList.toggle('ipx-run',run);
    const showLive=run&&view!=='foco';
    document.querySelectorAll('.ipx-live').forEach(e=>{e.classList.toggle('live-on',showLive);if(!showLive)return;
      const v=s.up?s.left:s.left;const sec=Math.ceil(v/1000),m=Math.floor(sec/60),ss=sec%60;
      e.querySelector('span').textContent=(m>=60?Math.floor(m/60)+':'+pad(m%60):pad(m))+':'+pad(ss);
      e.style.setProperty('--p',s.up?1:Math.max(0,Math.min(1,s.left/(s.duration||1))).toFixed(4));
      e.classList.toggle('brk',s.mode!=='focus')});
  }
  setInterval(tickLive,500);

  /* ---------- lente que desliza até a aba ativa ---------- */
  function lens(nav,btn,instant){const L=nav.querySelector('.ipx-lens');if(!L)return;if(!btn||!btn.offsetParent){L.style.opacity='0';return}
    const nr=nav.getBoundingClientRect(),br=btn.getBoundingClientRect();
    if(instant)L.style.transition='none';
    L.style.opacity='1';L.style.width=br.width+'px';L.style.height=br.height+'px';
    L.style.transform='translate('+(br.left-nr.left+nav.scrollLeft-nav.clientLeft)+'px,'+(br.top-nr.top+nav.scrollTop-nav.clientTop)+'px)';
    if(instant){void L.offsetWidth;L.style.transition=''}}
  function syncNav(instant){
    [side.querySelector('.ipx-nav'),tabs].forEach(nav=>{let b=null;nav.querySelectorAll('[data-go]').forEach(x=>{const on=x.dataset.go===view;x.classList.toggle('on',on);if(on)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current');if(on)b=x});
      if(nav===tabs&&!b)b=tabs.querySelector('[data-more]');if(nav===tabs)tabs.querySelector('[data-more]').classList.toggle('on',!TABS.includes(view));lens(nav,b,instant)});
    more.querySelectorAll('[data-go]').forEach(x=>x.classList.toggle('on',x.dataset.go===view))}

  /* ---------- troca de tela animada ---------- */
  let curIdx=ORDER.indexOf(view);
  function onView(prev,v){document.body.dataset.ipxView=v;
    const t=$('#ipxTitle');if(t){const sps=t.querySelectorAll('span:not(.out)');const sp=sps[sps.length-1];const txt=LABEL[v]||'';
      if(sp&&sp.textContent!==txt){const ns=el('span','in',txt);ns.textContent=txt;sp.classList.add('out');t.appendChild(ns);setTimeout(()=>sp.remove(),420);requestAnimationFrame(()=>ns.classList.remove('in'))}}
    const d=$('#ipxDate');if(d)d.textContent=fmtDate();
    syncNav(false);
    const ni=ORDER.indexOf(v);const dir=ni>=curIdx?1:-1;curIdx=ni;
    const g=document.querySelector('.wrap > .grid')||document.querySelector('.grid');
    if(g&&prev!==v){g.style.setProperty('--dir',dir);g.classList.remove('ipx-enter');void g.offsetWidth;g.classList.add('ipx-enter');setTimeout(()=>g.classList.remove('ipx-enter'),700)}
    setTimeout(()=>{fixTrunc()},60)}
  /* imersão (timer maximizado) só na tela do timer: sair dela devolve o app normal */
  if(typeof tmaxSet==='function'){const _ts=tmaxSet;tmaxSet=function(on){if(on&&view!=='foco')return;return _ts.apply(this,arguments)}}
  {const _sv=setView;setView=function(v){const prev=view;if(v!=='foco'&&typeof tmaxOn!=='undefined'&&tmaxOn){try{tmaxSet(false)}catch(e){}}const r=_sv.apply(this,arguments);try{onView(prev,v)}catch(e){console.warn(e)}return r}}

  /* ---------- cliques da navegação ---------- */
  document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#ipxSide [data-go],#ipxTabs [data-go],#ipxMore [data-go]');
    if(b){e.preventDefault();moreOpen(false);if(b.dataset.go!==view)setView(b.dataset.go);else if(b.dataset.go==='foco')window.scrollTo({top:0,behavior:'smooth'});return}
    const m=e.target.closest&&e.target.closest('#ipxTabs [data-more]');if(m){moreOpen(more.hidden);return}
    const c=e.target.closest&&e.target.closest('#ipxMore [data-close]');if(c){moreOpen(false);return}
    const px=e.target.closest&&e.target.closest('[data-proxy]');if(px){moreOpen(false);const o=document.getElementById(px.dataset.proxy);if(o)o.click();return}
    const wc=e.target.closest&&e.target.closest('#ipxMore [data-wcode]');if(wc){moreOpen(false);showWidgetCode();return}
    const pp=e.target.closest&&e.target.closest('#ipxMore [data-pip]');if(pp){moreOpen(false);try{window.CapiIOS.pip()}catch(_){}}});
  $('#ipxCollapse').onclick=()=>{H.classList.toggle('ipx-rail');try{localStorage.setItem('capifoco:ipxRail',H.classList.contains('ipx-rail')?'1':'0')}catch(e){}setTimeout(()=>syncNav(true),360)};
  try{if(localStorage.getItem('capifoco:ipxRail')==='1')H.classList.add('ipx-rail')}catch(e){}
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!more.hidden)moreOpen(false)});

  /* ---------- arco do timer com mola (início, fim, troca de sessão) ---------- */
  if(typeof g21Set==='function'){const _g=g21Set;let shown=null,target=0,run=false,sec=0,raf=0;
    g21Set=function(frac,running,secMs){target=frac;run=running;sec=secMs;
      if(shown==null||Math.abs(frac-shown)<0.01){if(!raf){shown=frac;return _g(frac,running,secMs)}return}
      if(!raf){const from=shown,t0=performance.now(),D=Math.min(1100,420+Math.abs(frac-from)*900);
        const step=t=>{const k=Math.min(1,(t-t0)/D);const e=k===1?1:1-Math.pow(2,-10*k)*Math.cos(k*Math.PI*0.5);
          shown=from+(target-from)*e;_g(shown,run,sec);if(k<1)raf=requestAnimationFrame(step);else{raf=0;shown=target}};
        raf=requestAnimationFrame(step)}}}

  /* ---------- play/pausa: o ícone vira com mola e o botão solta uma onda ---------- */
  {const tg=$('#toggle');if(tg){let was=null;
    const mo=new MutationObserver(()=>{const r=!!(T&&T.running)||!!FL.running;if(r===was)return;was=r;tg.classList.remove('ipx-flip');void tg.offsetWidth;tg.classList.add('ipx-flip')});
    mo.observe(tg,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','aria-label']});
    tg.addEventListener('pointerdown',()=>{const w=el('i','ipx-wave');tg.appendChild(w);setTimeout(()=>w.remove(),900);try{window.CapiIOS&&window.CapiIOS.haptic('tick')}catch(e){}})}}

  /* ---------- concluir tarefa: marca, risca, brilha e recolhe ---------- */
  function sparks(x,y){for(let i=0;i<10;i++){const s=el('i','ipx-spark');s.style.left=x+'px';s.style.top=y+'px';document.body.appendChild(s);
      const a=Math.PI*2*i/10+Math.random()*.4,d=26+Math.random()*22;
      s.animate([{transform:'translate(-50%,-50%) scale(1)',opacity:1},{transform:'translate(calc(-50% + '+Math.cos(a)*d+'px),calc(-50% + '+Math.sin(a)*d+'px)) scale(.2)',opacity:0}],
        {duration:620+Math.random()*200,easing:'cubic-bezier(.2,.8,.2,1)'}).onfinish=()=>s.remove()}}
  document.addEventListener('click',e=>{const ck=e.target.closest&&e.target.closest('.task .check,.g-nt .g-ntc');if(!ck||ck.dataset.ipxGo)return;
    const li=ck.closest('.task,.g-nt');if(!li||li.classList.contains('done')||li.classList.contains('editing'))return;
    e.stopPropagation();e.preventDefault();li.classList.add('ipx-completing');
    const r=ck.getBoundingClientRect();sparks(r.left+r.width/2,r.top+r.height/2);
    try{window.CapiIOS&&window.CapiIOS.haptic('done')}catch(_){}
    setTimeout(()=>{li.style.height=li.offsetHeight+'px';void li.offsetHeight;li.classList.add('ipx-collapse')},380);
    setTimeout(()=>{ck.dataset.ipxGo='1';ck.click()},700)},true);

  /* ---------- nada truncado: títulos quebram linha em vez de "…" ---------- */
  function fixTrunc(){}

  /* ---------- girar a tela: os blocos principais deslizam até o novo lugar ---------- */
  const FLIP=['#ipxSide','#ipxTabs','.panel.timer .ring-box','.panel.timer .controls','#gNow','#ipxHead'];
  let rects=new Map(),lastO=innerWidth>innerHeight;
  function snap(){rects=new Map();FLIP.forEach(q=>{const n=document.querySelector(q);if(n&&n.offsetParent!==null||n&&getComputedStyle(n).position==='fixed'){const r=n.getBoundingClientRect();if(r.width)rects.set(q,r)}})}
  setInterval(()=>{if(!H.classList.contains('ipx-rotating'))snap()},800);setTimeout(snap,1500);
  addEventListener('resize',()=>{const o=innerWidth>innerHeight;if(o===lastO){syncNav(true);return}lastO=o;H.classList.add('ipx-rotating');
    requestAnimationFrame(()=>{syncNav(true);FLIP.forEach(q=>{const n=document.querySelector(q),a=rects.get(q);if(!n||!a)return;const b=n.getBoundingClientRect();if(!b.width)return;
        const dx=a.left-b.left,dy=a.top-b.top,sx=a.width/b.width,sy=a.height/b.height;
        n.animate([{transformOrigin:'top left',transform:'translate('+dx+'px,'+dy+'px) scale('+sx+','+sy+')',opacity:.6},{transformOrigin:'top left',transform:'none',opacity:1}],{duration:640,easing:'cubic-bezier(.2,.9,.25,1)'})});
      setTimeout(()=>{H.classList.remove('ipx-rotating');snap()},700)})});

  /* ---------- timer flutuante: estado do botão ---------- */
  window.__capiPip=on=>{H.classList.toggle('ipx-pip',!!on)};

  /* ---------- começo ---------- */
  document.body.dataset.ipxView=view;
  const t0=$('#ipxTitle span');if(t0)t0.textContent=LABEL[view]||'';const d0=$('#ipxDate');if(d0)d0.textContent=fmtDate();
  requestAnimationFrame(()=>syncNav(true));setTimeout(()=>syncNav(true),400);setTimeout(()=>syncNav(true),1500);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>syncNav(true));
  tickLive();
})()}
