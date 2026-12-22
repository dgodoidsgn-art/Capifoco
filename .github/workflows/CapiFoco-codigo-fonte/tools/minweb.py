# gera a versão leve do site: CSS e JS de dentro do index.html (e o bridge.js) minificados com esbuild
import re,subprocess,sys,shutil,os
src,dst=sys.argv[1],sys.argv[2]
EB='/home/claude/build/node_modules/.bin/esbuild'
def eb(code,loader):
    r=subprocess.run([EB,'--loader='+loader,'--minify-whitespace','--minify-syntax','--target=es2020,safari15','--charset=utf8','--legal-comments=none'],input=code.encode(),capture_output=True)
    if r.returncode: raise SystemExit(r.stderr.decode()[:2000])
    return r.stdout.decode().rstrip('\n')
if os.path.exists(dst): shutil.rmtree(dst)
shutil.copytree(src,dst)
s=open(os.path.join(src,'index.html'),encoding='utf8').read()
def sty(m): return m.group(1)+eb(m.group(2),'css')+m.group(3)
s=re.sub(r'(<style[^>]*>)(.*?)(</style>)',sty,s,flags=re.S)
def scr(m):
    attrs=m.group(1)
    if 'src=' in attrs or 'json' in attrs: return m.group(0)
    return '<script'+attrs+'>'+eb(m.group(2),'js')+'</script>'
s=re.sub(r'<script([^>]*)>(.*?)</script>',scr,s,flags=re.S)
open(os.path.join(dst,'index.html'),'w',encoding='utf8').write(s)
for f in ['bridge.js','sw.js']:
    p=os.path.join(dst,f); open(p,'w',encoding='utf8').write(eb(open(os.path.join(src,f),encoding='utf8').read(),'js'))
print(len(open(os.path.join(src,'index.html'),encoding='utf8').read()),'->',len(s))
