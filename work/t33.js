const { chromium } = require('playwright');const fs=require('fs'),path=require('path');
(async()=>{const b=await chromium.launch();const W='/home/claude/work/wt';
const ctx=await b.newContext({viewport:{width:1280,height:820},locale:'pt-BR',colorScheme:'light'});
await ctx.addInitScript(()=>{localStorage.setItem('dayEnd',JSON.stringify(new Date().toISOString().slice(0,10)))});
await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.host!=='capi.test')return r.abort();let f=u.pathname==='/'?'/index.html':u.pathname;f=path.join(W,f);
  if(fs.existsSync(f))return r.fulfill({body:fs.readFileSync(f),contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.svg')?'image/svg+xml':'application/octet-stream'});r.fulfill({status:404,body:''})});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://capi.test/');await p.waitForTimeout(1500);
await p.evaluate(()=>{const g=document.getElementById('cf-gate');if(g)g.remove();for(const i of ['ob','coach','tip']){const o=document.getElementById(i);if(o)o.hidden=true}});
await p.evaluate(()=>window.__t.view('corpo'));await p.waitForTimeout(300);
await p.click('#gSet');await p.waitForTimeout(500);await p.screenshot({path:'/home/claude/work/set-saude.png'});
await p.keyboard.press('Escape');await p.evaluate(()=>{document.getElementById('sheet').hidden=true});
// kanban + celebração de tarefa
await p.evaluate(()=>window.__t.view('tarefas'));await p.evaluate(()=>{const dk=window.__t.dk;const T={};['A','B','C'].forEach((t,i)=>T['k'+i]={title:'Tarefa '+t,est:2,done:false,createdAt:Date.now()+i,order:i,repeat:'none',due:dk(new Date()),doneDays:{},poms:{}});window.__t.setTasks(T)});
await p.click('#kSeg button[data-k=kanban]');await p.waitForTimeout(300);
const c=await p.$('.k-card');const bb=await c.boundingBox();const col=await p.$('.k-col[data-k=feito]');const cb=await col.boundingBox();
await p.waitForTimeout(6000);
await p.mouse.move(bb.x+40,bb.y+20);await p.mouse.down();for(let i=1;i<=15;i++){await p.mouse.move(bb.x+40+(cb.x+60-bb.x-40)*i/15,bb.y+20+(cb.y+80-bb.y-20)*i/15);await p.waitForTimeout(16)}
await p.screenshot({path:'/home/claude/work/kb-drag.png'});await p.mouse.up();await p.waitForTimeout(400);await p.screenshot({path:'/home/claude/work/kb-done.png'});
console.log(await p.evaluate(()=>[...document.querySelectorAll('.k-col')].map(c=>c.dataset.k+':'+c.querySelectorAll('.k-card').length).join(' ')),errs);await b.close()})();
