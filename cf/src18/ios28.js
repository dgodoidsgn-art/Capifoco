/* =====================================================================
   ios28 · app nativo do iPad (SideStore): widgets, timer flutuante (imagem
   dentro da imagem) e aviso de fim de foco/pausa com o app fechado.
   window.CapiIOS é criado pelo app (Swift) antes desta página carregar.
   ===================================================================== */
if(window.CapiIOS){document.documentElement.classList.add('ios-app');
  window.__capiCmd=g22Cmd;
  const iosToday=()=>{try{const k=dayKey(now()),ss=days[k]?Object.values(days[k].sessions||{}):[];
    let goal=S.total||10;try{if(typeof satOwn==='function'&&satOwn())goal=S.satTotal||8}catch(e){}
    return {poms:fullToday(),min:Math.round(ss.reduce((a,b)=>a+(b.min||0),0)),goal}}catch(e){return {poms:0,min:0}}};
  const iosTasks=()=>{try{return sortedOpen().slice(0,6).map(id=>({id,title:tasks[id].title||'',cur:!!(T&&T.taskId===id)}))}catch(e){return []}};
  let iosKey='',iosAt=0,iosAck=0;
  /* manda ao app só quando algo muda (o app conta o tempo sozinho a partir daqui) */
  function iosSync(force){try{const s=g22State();if(!s)return;const tk=iosTasks(),td=iosToday(),t=Date.now();
    const anchor=s.running?Math.round((t+(s.up?-s.left:s.left))/2000):s.left;
    const k=[s.mode,s.running,s.up,s.task,s.duration,anchor,td.poms,td.min,tk.map(x=>x.title+(x.cur?'*':'')).join('¦'),iosAck].join('|');
    if(!force&&k===iosKey&&t-iosAt<30000)return;iosKey=k;iosAt=t;
    window.CapiIOS.update(JSON.stringify(Object.assign({},s,{today:td,tasks:tk,ack:iosAck,at:t})));
    window.CapiIOS.keepScreen(!!s.running&&s.mode==='focus'&&view==='foco')}catch(e){}}
  /* comando vindo do widget ou do timer flutuante, com o horário em que foi dado
     (o app pode ter ficado parado; pausar/continuar vale a partir daquele instante) */
  window.__capiIOSCmd=function(c,at,id){try{
      const atJ=Math.min(now(),(Number(at)||Date.now())+skew);
      if(!FL.on&&T&&c==='toggle'){
        if(T.running){putTimer({...T,running:false,remaining:Math.max(0,T.endsAt-atJ)});try{wake(false)}catch(e){}}
        else{const rem=T.remaining;start();if(T&&T.running)putTimer({...T,endsAt:atJ+rem})}}
      else g22Cmd(c)}
    catch(e){console.warn(e)}
    finally{if(id)iosAck=Math.max(iosAck,Number(id)||0);setTimeout(()=>iosSync(true),80)}};
  setInterval(()=>iosSync(false),1000);
  {const _r=render;render=function(){const o=_r.apply(this,arguments);iosSync(false);return o}}
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(()=>iosSync(true),60)});
  setTimeout(()=>iosSync(true),1200);
  /* cópia semanal: vai para a pasta CapiFoco no app Arquivos do iPad */
  {const _s=g23Saver;g23Saver=function(){if(window.CapiIOS.saveBackup)return (n,txt)=>window.CapiIOS.saveBackup(n,txt);return _s()}}
  /* o timer flutuante do app (nativo) substitui o da web: o botão de mini timer abre o nativo
     e a web não tenta abrir o dela ao sair do app */
  try{if(typeof autoMiniOn==='function')autoMiniOn=function(){return false}}catch(e){}
  try{if(typeof openMini==='function')openMini=function(){try{window.CapiIOS.pip()}catch(e){}}}catch(e){}
  {const mb=document.getElementById('miniBtn');if(mb){mb.title='Timer flutuante';mb.setAttribute('aria-label','Timer flutuante')}}
}
