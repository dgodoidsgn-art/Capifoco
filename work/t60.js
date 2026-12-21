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
const out={};
for(const v of ['foco','tarefas','notas','relatorio','corpo','respirar','treino','corrida','alma','fase']){
 await p.evaluate(v=>window.__t.view(v),v);await p.waitForTimeout(500);
 out[v]=await p.evaluate(()=>{const W=innerWidth;const bad=[];document.querySelectorAll('body *').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&r.right>W+1&&getComputedStyle(e).position!=='fixed'){const c=(e.id?'#'+e.id:'')+'.'+String(e.className).split(' ').slice(0,2).join('.');bad.push(c+':'+Math.round(r.right))}});return {sw:document.documentElement.scrollWidth,bad:bad.slice(0,6)}});
 await p.screenshot({path:'m-'+v+'.png'});
}
console.log(JSON.stringify(out,null,1));
const nav=await p.evaluate(()=>{const n=document.querySelector('.g-bottom, #gBottom, nav');return n?getComputedStyle(n).position+' '+n.id+' '+n.className:'none'});console.log(nav);
console.log(errs.filter(x=>!/ERR_FAILED/.test(x)));await b.close()})()
