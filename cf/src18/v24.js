/* =====================================================================
   v24 · ritmo do pomodoro configurável (semana e sábado), ajustes no lugar certo
   ===================================================================== */
const G24F=[['focus','Foco','min',5,180],['short','Pausa curta','min',1,60],['total','Focos por dia','',1,20],['every','Pausa longa depois do foco nº','',1,19],['long','Pausa longa','min',5,300]];
const G24S=[['satTotal','Focos no sábado','',1,20],['satA1','1ª pausa longa depois do foco nº','',1,19],['satL1','Duração da 1ª pausa longa','min',5,300],['satA2','2ª pausa longa depois do foco nº','',1,19],['satL2','Duração da 2ª pausa longa','min',5,300]];
function g24Row([k,l,u,mn,mx]){return '<label class="st-row g24-row"><span>'+l+'</span><span class="g24-in"><input type="number" inputmode="numeric" min="'+mn+'" max="'+mx+'" data-g24="'+k+'" value="'+(S[k]!=null?S[k]:FIXED[k])+'">'+(u?'<em>'+u+'</em>':'')+'</span></label>'}
function g24Desc(){const f=S.focus||50,sh=S.short||20,t=S.total||10,e=S.every||5,l=S.long||180;
  const h=m=>m>=60?(m%60?Math.floor(m/60)+'h'+String(m%60).padStart(2,'0'):m/60+'h'):m+' min';
  let d='Semana: <b>'+e+' focos de '+f+' min</b> com pausa de '+sh+', <b>pausa de '+h(l)+'</b> e mais <b>'+Math.max(0,t-e)+' focos</b>.';
  if(S.satOn!==false)d+=' Sábado: '+(S.satA1||2)+' focos, pausa de '+h(S.satL1||120)+', '+((S.satA2||3)-(S.satA1||2))+' foco'+(((S.satA2||3)-(S.satA1||2))>1?'s':'')+', pausa de '+h(S.satL2||60)+' e mais '+Math.max(0,(S.satTotal||8)-(S.satA2||3))+'.';
  return d+' O último foco do dia não tem pausa.'}
function g24UI(){const sec=document.querySelector('.st-sec[data-sec="foco"] .st-cards');if(!sec)return;let c=$('#g24Card');
  if(!c){c=document.createElement('div');c.className='st-card';c.id='g24Card';sec.prepend(c);
    // o texto fixo antigo do ritmo sai daqui
    [...sec.querySelectorAll('.st-card')].forEach(x=>{if(x!==c&&/Seu ritmo/i.test((x.querySelector('.st-ct')||{}).textContent||''))x.remove()})}
  c.innerHTML='<div class="st-ct">Seu ritmo</div><p class="note g24-desc">'+g24Desc()+'</p>'+G24F.map(g24Row).join('')+
    '<label class="toggle g24-sat"><input type="checkbox" id="g24SatOn"'+(S.satOn!==false?' checked':'')+'> Sábado com ritmo próprio</label><div id="g24Sat"'+(S.satOn!==false?'':' hidden')+'>'+G24S.map(g24Row).join('')+'</div>';
  $('#g24SatOn').onchange=e=>{$('#g24Sat').hidden=!e.target.checked};
  c.querySelectorAll('input[data-g24]').forEach(i=>i.oninput=()=>{const tmp={...S,...g24Read()};const keep=S;S=tmp;const d=c.querySelector('.g24-desc');if(d)d.innerHTML=g24Desc();S=keep})}
/* lido pelo "Salvar" dos ajustes */
function g24Read(){const o={};[...G24F,...G24S].forEach(([k,,,mn,mx])=>{const i=document.querySelector('input[data-g24="'+k+'"]');const v=i?Math.round(Number(i.value)):NaN;o[k]=v>=mn&&v<=mx?v:(S[k]!=null?S[k]:FIXED[k])});
  const so=$('#g24SatOn');o.satOn=so?so.checked:S.satOn!==false;
  if(o.every>=o.total)o.every=Math.max(1,o.total-1);if(o.satA2<=o.satA1)o.satA2=o.satA1+1;
  o.goal=o.total*o.focus;return o}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#gSet,#gSetTop,.st-nav [data-sec="foco"]'))setTimeout(g24UI,120)},true);
setTimeout(g24UI,1500);
/* v24.1: a lista "Escolher tarefa" fica direto no <body>, assim nada (tela cheia, animação) a empurra para baixo */
(function(){const mv=()=>{const p=document.getElementById('picker');if(p&&p.parentNode!==document.body)document.body.appendChild(p)};mv();setTimeout(mv,500)})();
