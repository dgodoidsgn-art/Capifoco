#!/bin/bash
python3 /home/claude/tools/build18.py >/dev/null && cd /home/claude/work && python3 - <<'P'
import re
s=open('/home/claude/cf/web/index.html').read()
hook=open('wt/index.html').read(); j=hook.find('window.__t='); h=hook[j:hook.find('async function boot(){',j)]
h=re.sub(r"window\.__h=.*\n","",h)
i=s.rfind('async function boot(){'); open('wt/index.html','w').write(s[:i]+h+"window.__h=o=>{HEALTH=o};window.__days=o=>{Object.assign(days,o)};window.__g23=()=>g23Data();window.__ss=(a,b)=>setSync(a,b);window.__af=(k,u)=>aFetch(k,u);window.__cp=(c,i,o)=>colPut(c,i,o);window.__seedF=()=>{const s0=store;store='local';gSeed();store=s0};window.__st=()=>[store,!!COL.goals.cloud,JSON.stringify(COL.goals.data).slice(0,80)];\n"+s[i:])
P
