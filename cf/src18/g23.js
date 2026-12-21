/* =====================================================================
   v23 · durar anos: backup completo e automático, Alma sem depender da internet, aviso de sincronização
   ===================================================================== */

/* ---------- backup completo (tudo: tarefas, sessões, hábitos, ajustes, notas, reflexões, meditações, treinos) ---------- */
const G23_COLS=['notes','alma','med','workouts','liftlog','runplans','runlog','bible','goals'];
async function g23Data(){const d=await allDays();const col={};G23_COLS.forEach(n=>{try{col[n]=clone(colInit(n).data||{})}catch(e){}});
  let br={};try{br=clone(breaths||{})}catch(e){}
  return {app:'CapiFoco',version:2,exportedAt:new Date(now()).toISOString(),settings:S,tasks,habits,days:d,col,breaths:br}}
$('#expJson').onclick=async()=>{const data=await g23Data();offerFile('capifoco-backup-'+dayKey(now())+'.json',JSON.stringify(data))};
{const og=$('#impGo').onclick;$('#impGo').onclick=async function(){const j=pendingImport;await og.apply(this,arguments);
  if(j&&j.col){let n=0;for(const [name,items] of Object.entries(j.col)){if(!G23_COLS.includes(name)||!items)continue;
      for(const [id,obj] of Object.entries(items)){try{colPut(name,id,obj);n++}catch(e){}if(n%20===0)await new Promise(r=>setTimeout(r,80))}}
    if(n)toast('Notas, reflexões e treinos restaurados ('+n+' itens)')}}}

/* cópia automática toda semana: no PC (Documentos\CapiFoco\Backups) e no Android (Documentos/CapiFoco) */
function g23Saver(){if(window.capiDesktop&&window.capiDesktop.saveBackup)return (n,t)=>window.capiDesktop.saveBackup(n,t);
  if(window.CapiAndroid&&window.CapiAndroid.saveBackup)return (n,t)=>Promise.resolve(window.CapiAndroid.saveBackup(n,t));return null}
async function g23AutoBackup(force){const save=g23Saver();if(!save)return false;const last=lsGet('g23bk',0);
  if(!force&&now()-last<6.5*864e5)return false;
  try{const data=await g23Data();if(!Object.keys(data.tasks||{}).length&&!Object.keys(data.days||{}).length)return false;
    const r=await save('capifoco-backup-'+dayKey(now())+'.json',JSON.stringify(data));
    if(r===false||r==null||r==='')throw new Error('não salvou');lsSet('g23bk',now());lsSet('g23bkWhere',typeof r==='string'?r:'');g23BkInfo();return true}
  catch(e){console.warn(e);return false}}
setTimeout(()=>g23AutoBackup(false),90e3);setInterval(()=>g23AutoBackup(false),6*3600e3);
function g23BkInfo(){const row=$('#expJson')&&$('#expJson').parentNode;if(!row)return;let el=$('#g23Bk');
  if(!el){el=document.createElement('div');el.id='g23Bk';el.className='g23-bk';row.parentNode.insertBefore(el,row.nextSibling)}
  const save=g23Saver(),last=lsGet('g23bk',0);
  if(!save){el.innerHTML='<p class="note">A cópia automática semanal é feita pelo programa do Windows e pelo app do Android. Aqui você pode baixar uma cópia quando quiser em <b>Exportar backup</b>.</p>';return}
  const when=last?new Date(last).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'}):'ainda não';
  el.innerHTML='<p class="note">Cópia automática toda semana: <b>'+when+'</b>'+(window.capiDesktop?' · pasta Documentos\\CapiFoco\\Backups':' · pasta Documentos/CapiFoco')+'. Para restaurar, use <b>Importar backup</b>.</p><button type="button" class="sub-btn" id="g23BkNow">Fazer cópia agora</button>';
  $('#g23BkNow').onclick=async()=>{toast('Fazendo cópia…');toast(await g23AutoBackup(true)?'Cópia salva.':'Não consegui salvar a cópia.')}}
setTimeout(g23BkInfo,1500);document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#gSet,#gSetTop,.st-nav'))setTimeout(g23BkInfo,200)},true);

/* ---------- Alma: a Bíblia fica guardada (no aparelho e na sua conta) e funciona sem internet ---------- */
function g23BibKey(url){return url.replace(/^https:\/\/bible-api\.com\//,'').replace(/\?.*$/,'').toLowerCase()}
function g23BibGet(url){const k=g23BibKey(url);try{const c=colInit('bible').data||{};if(c[k]&&c[k].j)return c[k].j}catch(e){}const l=lsGet('g23bib',{});return l[k]||null}
function g23BibPut(url,j){const k=g23BibKey(url);const l=lsGet('g23bib',{});if(!l[k]){l[k]=j;try{lsSet('g23bib',l)}catch(e){}}
  try{const c=colInit('bible').data||{};if(!c[k])colPut('bible',k,{j,at:Date.now()})}catch(e){}}
{const _af=aFetch;aFetch=async function(key,url){
  if(/bible-api\.com/.test(url)){const have=g23BibGet(url);if(have){lsSet('alma:'+key,{k:todayK(),j:have});return have}
    const j=await _af.apply(this,arguments);g23BibPut(url,j);return j}
  return _af.apply(this,arguments)}}
// uma vez, com internet: baixa os 150 salmos e todos os versículos do dia, devagar (sem atrapalhar nada)
async function g23BibPrefetch(){if(lsGet('g23bibDone',false)||!navigator.onLine)return;
  const urls=[];for(let i=1;i<=150;i++)urls.push('https://bible-api.com/psalms+'+i+'?translation=almeida');
  try{VERSES.forEach(r=>urls.push('https://bible-api.com/'+encodeURIComponent(r)+'?translation=almeida'))}catch(e){}
  let miss=0;for(const u of urls){if(g23BibGet(u))continue;if(!navigator.onLine)return;
    try{const r=await fetch(u);if(r.status===429){await new Promise(x=>setTimeout(x,30000));miss++;continue}if(!r.ok){miss++;continue}g23BibPut(u,await r.json())}catch(e){miss++}
    await new Promise(x=>setTimeout(x,2500))}
  if(!miss)lsSet('g23bibDone',true)}
setTimeout(g23BibPrefetch,120e3);

/* ---------- aviso discreto quando algo deixa de sincronizar ---------- */
let g23SyncBad=0;
{const _ss=setSync;setSync=function(cls,txt){_ss.apply(this,arguments);g23SyncBad=cls==='warn'?(g23SyncBad||Date.now()):0;g23SyncUI()}}
function g23SyncUI(){let el=$('#g23Sync');const side=$('#gSide');
  const health=g23HealthStale();const bad=(g23SyncBad&&Date.now()-g23SyncBad>20000)?'Não estou conseguindo salvar na nuvem. O que você fizer fica neste aparelho e sobe quando a conexão voltar.':health;
  if(!bad){if(el)el.remove();document.documentElement.classList.remove('g23-warn');return}
  document.documentElement.classList.add('g23-warn');
  if(!el){el=document.createElement('button');el.type='button';el.id='g23Sync';el.className='g23-sync';el.onclick=()=>{toast(el.title);if(g23SyncBad)location.reload()}}
  el.title=bad;el.innerHTML='<i></i><span>'+(g23SyncBad?'Sem sincronizar':'Saúde parada')+'</span>';
  if(side&&getComputedStyle(side).display!=='none'){const lv=$('#gLvl');if(lv&&el.parentNode!==side)side.insertBefore(el,lv)}
  else{const top=$('#gTop');if(top&&el.parentNode!==top)top.appendChild(el)}}
// o celular não manda dados de saúde há mais de 3 dias (só avisa se já mandava antes)
function g23HealthStale(){try{if(typeof HEALTH!=='object'||!HEALTH)return '';let last=0;
  Object.values(HEALTH).forEach(d=>{if(d&&typeof d==='object')Object.values(d).forEach(s=>{if(s&&s.at)last=Math.max(last,typeof s.at==='number'?s.at:Date.parse(s.at)||0)})});
  if(!last)return '';const days=(Date.now()-last)/864e5;return days>3?'Os dados de saúde não chegam há '+Math.floor(days)+' dias. Abra o CapiFoco no celular (Saúde e ajustes) e toque em Sincronizar agora.':''}catch(e){return ''}}
setInterval(g23SyncUI,30000);setTimeout(g23SyncUI,8000);
