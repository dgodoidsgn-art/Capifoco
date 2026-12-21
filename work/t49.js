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
await p.screenshot({path:'v24a.png'});
await p.evaluate(()=>{const b=document.querySelector('.cur-pick')||document.querySelector('#current button');b&&b.click()});await p.waitForTimeout(500);await p.screenshot({path:'v24b.png'});
await p.keyboard.press('Escape');await p.mouse.click(5,5);await p.waitForTimeout(300);
await p.evaluate(()=>document.getElementById('gSet').click());await p.waitForTimeout(500);
await p.evaluate(()=>{const b=document.querySelector('.st-nav [data-sec="foco"]');b&&b.click()});await p.waitForTimeout(400);await p.screenshot({path:'v24c.png'});
// muda o foco para 45 e salva
await p.evaluate(()=>{const i=document.querySelector('input[data-g24="focus"]');i.value=45;i.dispatchEvent(new Event('input'));document.querySelector('#settingsForm .sheet-actions .main-btn, #settingsForm button[type=submit]').click()});await p.waitForTimeout(500);
console.log('tempo após salvar:',await p.evaluate(()=>document.getElementById('time').textContent));
await p.evaluate(()=>window.__t.view('treino'));await p.waitForTimeout(300);
await p.evaluate(()=>{const b=[...document.querySelectorAll('.g-view button')].find(x=>/Nova ficha/.test(x.textContent));b&&b.click()});await p.waitForTimeout(600);await p.screenshot({path:'v24d.png',fullPage:false});
console.log('abas saúde:',await p.evaluate(()=>{window.__t.view('corpo');return [...document.querySelectorAll('#gTop .g-subs button')].map(b=>b.textContent).join(',')}));
console.log(errs.filter(x=>!/ERR_FAILED/.test(x)));await b.close()})()
