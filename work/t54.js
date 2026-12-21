const { chromium } = require('playwright');const fs=require('fs'),path=require('path');
(async()=>{const b=await chromium.launch();const W='/home/claude/work/wt';
const [w,h,scheme,tag,...views]=[+process.argv[2],+process.argv[3],process.argv[4],process.argv[5],...process.argv.slice(6)];
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'pt-BR',colorScheme:scheme});
await ctx.addInitScript(()=>{localStorage.setItem('dayEnd',JSON.stringify(new Date().toISOString().slice(0,10)))});
await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.host!=='capi.test')return r.abort();let f=u.pathname==='/'?'/index.html':u.pathname;f=path.join(W,f);
  if(fs.existsSync(f))return r.fulfill({body:fs.readFileSync(f),contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.svg')?'image/svg+xml':'application/octet-stream'});r.fulfill({status:404,body:''})});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='warning'||m.type()==='error')errs.push(m.text().slice(0,200))});
await p.goto('http://capi.test/');await p.waitForTimeout(1500);
await p.evaluate(()=>{const g=document.getElementById('cf-gate');if(g)g.remove();for(const i of ['ob','coach','tip']){const o=document.getElementById(i);if(o)o.hidden=true}
 const dk=window.__t.dk,now=Date.now();const T={};['Logo Amplus — 3 versões','Pitch deck Frutas Steffen','Canal YouTube: roteiro','Inglês 30 min','Responder Workana'].forEach((t,i)=>T['t'+i]={title:t,est:2+(i%3),done:i===4,doneAt:i===4?now-3e6:0,createdAt:now+i,order:i,repeat:'none',due:dk(new Date()),doneDays:{},poms:{}});window.__t.setTasks(T);
 const ds={};for(let i=0;i<12;i++){const d=new Date(now-i*864e5);const k=dk(d);const n=i===0?4:6+(i%5);const ss={};for(let j=0;j<n;j++){const at=new Date(d);at.setHours(9+j,10,0,0);ss['s'+i+'_'+j]={min:50,at:at.getTime(),full:true}}ds[k]={date:k,sessions:ss}}window.__days(ds);
});
await p.evaluate(()=>window.__t.view('foco'));await p.waitForTimeout(500);
await p.evaluate(()=>{const now=Date.now(),D=864e5;const T=window.__t;
 const sets=(kg)=>[{n:'Supino reto',kg,reps:8},{n:'Supino reto',kg,reps:6},{n:'Agachamento',kg:kg+20,reps:8}];
 [40,25,18,12,5,1].forEach((d,i)=>window.__cp('liftlog','l'+i,{at:now-d*D,wid:'w1',wname:'Treino A',sets:sets(60+i*4)}));
 [30,20,9,4,2].forEach((d,i)=>window.__cp('runlog','r'+i,{at:now-d*D,dur:1500+i*60-(i*120),m:4000+i*900,name:'Corrida'}));
 window.__cp('goals','g1',{t:'carga',ex:'Supino reto',target:90,start:60,at:now-41*D,due:now+50*D});
 window.__cp('goals','g2',{t:'freqL',target:3,at:now-41*D});
 window.__cp('goals','g3',{t:'tempo',d:5,target:1500,start:1800,at:now-31*D,due:now+30*D});
 window.__cp('goals','g4',{t:'vol',target:15,at:now-31*D});
 window.__cp('goals','g5',{t:'dist',target:8,start:4,at:now-31*D});
});
for(const v of ['treino','corrida']){await p.evaluate(v=>window.__t.view(v),v);await p.waitForTimeout(700);await p.screenshot({path:'t54-'+v+'.png',fullPage:false})}
console.log(await p.evaluate(()=>{const b=[...document.querySelectorAll('section[data-v=corrida] .gl-wrap button')].find(x=>/Nova meta/.test(x.textContent));if(!b)return 'nobtn';b.click();return document.querySelectorAll('.gl-form').length+' '+document.body.dataset.view}));await p.waitForTimeout(400);
console.log(await p.evaluate(()=>document.querySelectorAll('.gl-form').length+' '+document.querySelectorAll('section[data-v=corrida]').length+' '+(()=>{const f=document.querySelector('.gl-form');const c=getComputedStyle(f);return c.display+' '+c.height+' '+f.parentElement.className+' '+getComputedStyle(f.parentElement).display+' '+f.parentElement.offsetHeight})()));await p.screenshot({path:'t54-form.png'});await p.fill('section[data-v=corrida] .gl-form input[type=number]','10');await p.click('section[data-v=corrida] .gl-form .g-btn:not(.ghost)');await p.waitForTimeout(300);console.log('cards',await p.evaluate(()=>document.querySelectorAll('section[data-v=corrida] .gl-card').length));
console.log(errs.filter(x=>!/ERR_FAILED/.test(x)));await b.close()})()
