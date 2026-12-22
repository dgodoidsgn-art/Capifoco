/* ===== v27 · Respirar = só Wim Hof. Sem sons de fundo em nenhuma tela. ===== */

/* sons de fundo: desligados de vez (ficam só os avisos do timer e os sinais do Wim Hof) */
try{NZ.type='off';NZ.on=false;BRS.type='off';saveNoise();lsSet('brSnd',{type:'off'});nzStop()}catch(e){}
noiseShouldPlay=function(){return false};
{const _sn=syncNoise;syncNoise=function(){try{if(nzSrc)nzStop()}catch(e){}try{_sn.apply(this,arguments)}catch(e){}}}

/* Respirar: só Wim Hof (os ritmos 4-7-8/Box/5×5 saem, e a barra de abas some) */
{const tabs=$('#brTabs');if(tabs){tabs.hidden=true;tabs.style.display='none'}}
{const _sb=setBrTab;setBrTab=function(t){_sb.call(this,'wim')}}
try{if(brTab!=='wim')setBrTab('wim')}catch(e){}

/* ao voltar para o app (PWA do iPad/iPhone), confere se há versão nova do site */
try{if('serviceWorker' in navigator)document.addEventListener('visibilitychange',()=>{if(!document.hidden)navigator.serviceWorker.getRegistration().then(r=>r&&r.update()).catch(()=>{})})}catch(e){}
