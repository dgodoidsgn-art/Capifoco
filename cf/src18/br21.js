/* ================= v21 · Ritmos de respiração configuráveis (4-7-8, Box, 5×5, personalizado) ================= */
const BR_PRESETS=[
  {id:'478',name:'4-7-8',in:4,hold:7,out:8,hold2:0,cy:4,tip:'Acalma o sistema nervoso. Bom antes de dormir ou depois de um dia pesado.'},
  {id:'box',name:'Box',in:4,hold:4,out:4,hold2:4,cy:6,tip:'Quatro lados iguais. Estabiliza a atenção antes de um foco difícil.'},
  {id:'55',name:'5×5',in:5,hold:0,out:5,hold2:0,cy:30,tip:'Respiração de coerência: 6 por minuto. Equilibra o ritmo cardíaco (5 min).'},
  {id:'cus',name:'Personalizado',in:4,hold:2,out:6,hold2:0,cy:8,tip:'Monte o seu ritmo.'}
];
const BR_KEYS=[['in','Inspire',1,12],['hold','Segure cheio',0,20],['out','Solte',1,16],['hold2','Segure vazio',0,20]];
function brPatSave(){const v={in:F78.in,hold:F78.hold,out:F78.out,hold2:F78.hold2,name:F78.name,pid:F78.pid};lsSet('brPat',v);lsSet('f78cy',f78.cycles);
  // vai junto para a nuvem: o Galaxy Watch usa o mesmo ritmo
  clearTimeout(brPatSave.t);brPatSave.t=setTimeout(()=>{try{S={...S,brPat:{...v,cy:f78.cycles}};putSettings()}catch(e){}},800)}
function brPatUI(){const box=$('#f78Setup');if(!box)return;let w=$('#brPat');
  if(!w){w=document.createElement('div');w.id='brPat';w.className='br-pat';const old=box.querySelector('.f78-cycles');if(old)old.replaceWith(w);else box.prepend(w);
    w.addEventListener('click',e=>{const pr=e.target.closest('[data-pr]');if(pr){const P=BR_PRESETS.find(x=>x.id===pr.dataset.pr);if(!P)return;
        if(P.id==='cus'){const c=lsGet('brCus',null)||P;Object.assign(F78,{in:c.in,hold:c.hold,out:c.out,hold2:c.hold2,name:'Personalizado',pid:'cus'});f78.cycles=c.cy||P.cy}
        else{Object.assign(F78,{in:P.in,hold:P.hold,out:P.out,hold2:P.hold2,name:P.name,pid:P.id});f78.cycles=P.cy}
        brPatSave();brPatUI();f78Setup();return}
      const st=e.target.closest('[data-pk]');if(st){const k=st.dataset.pk,d=+st.dataset.d;
        if(k==='cy'){f78.cycles=Math.max(1,Math.min(60,f78.cycles+d))}
        else{const L=BR_KEYS.find(x=>x[0]===k);F78[k]=Math.max(L[2],Math.min(L[3],(F78[k]||0)+d));
          // mexeu nos tempos: vira personalizado e fica guardado
          if(F78.pid!=='cus'){F78.pid='cus';F78.name='Personalizado'}lsSet('brCus',{in:F78.in,hold:F78.hold,out:F78.out,hold2:F78.hold2,cy:f78.cycles})}
        if(F78.pid==='cus')lsSet('brCus',{in:F78.in,hold:F78.hold,out:F78.out,hold2:F78.hold2,cy:f78.cycles});
        brPatSave();brPatUI();f78Setup()}})}
  const pid=F78.pid||(BR_PRESETS.find(p=>p.name===F78.name)||{id:'478'}).id;const P=BR_PRESETS.find(p=>p.id===pid)||BR_PRESETS[0];
  let h='<div class="br-presets" role="radiogroup" aria-label="Ritmo">'+BR_PRESETS.map(p=>'<button type="button" data-pr="'+p.id+'" aria-pressed="'+(p.id===pid)+'">'+p.name+'</button>').join('')+'</div>';
  h+='<p class="br-tip">'+P.tip+'</p>';
  // os quatro tempos desenhados como uma caixa: cada lado é uma fase
  h+='<div class="br-steps">'+BR_KEYS.map(([k,l])=>'<div class="br-st'+((F78[k]||0)===0?' off':'')+'"><span>'+l+'</span><div class="stepper"><button type="button" class="h-mini" data-pk="'+k+'" data-d="-1" aria-label="Menos">−</button><output>'+(F78[k]||0)+'s</output><button type="button" class="h-mini" data-pk="'+k+'" data-d="1" aria-label="Mais">+</button></div></div>').join('')+
     '<div class="br-st"><span>Ciclos</span><div class="stepper"><button type="button" class="h-mini" data-pk="cy" data-d="-1" aria-label="Menos ciclos">−</button><output>'+f78.cycles+'</output><button type="button" class="h-mini" data-pk="cy" data-d="1" aria-label="Mais ciclos">+</button></div></div></div>';
  w.innerHTML=h;document.body.classList.toggle('g21-box',F78.pid==='box');const eye=$('#f78Eye');if(eye)eye.textContent='Respiração '+F78.name}
{const _s=f78Setup;f78Setup=function(){_s.apply(this,arguments);try{brPatUI()}catch(e){}}}
try{brPatUI();f78Setup()}catch(e){}
