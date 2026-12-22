# injeta src18/*.css e src18/*.js no index.html (substitui a versão anterior entre marcadores)
# uso: python3 tools/build18.py   (a partir da pasta raiz do código, a que contém cf/ e tools/)
import os
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','cf')
p=os.path.join(ROOT,'web','index.html'); s=open(p,encoding='utf8').read()
rd=lambda n:open(os.path.join(ROOT,'src18',n),encoding='utf8').read()
a30=rd('app30.css');a30g,a30s=a30.split('/*@@A30-SCOPED*/')
css='\n'.join([*(rd(n) for n in ['shell.css','ui19.css','lago.css','v21.css']),a30g])
import json
js='\n'.join([*(rd(n) for n in ['shell.js','fit.js','goals26.js','tao27.js','ui19.js','br21.js','flow21.js','g23.js','v24.js','ios28.js']),'const A30CSS='+json.dumps(a30s,ensure_ascii=False).replace('</','<\\/')+';',rd('app30.js')])
CS,CE='/*@@V18-CSS*/','/*@@V18-CSS-END*/'; JS,JE='/*@@V18-JS*/','/*@@V18-JS-END*/'
if CS in s: s=s[:s.index(CS)]+s[s.index(CE)+len(CE):]
if JS in s: s=s[:s.index(JS)]+s[s.index(JE)+len(JE):]
i=s.rfind('</style>'); s=s[:i]+CS+'\n'+css+'\n'+CE+'\n'+s[i:]
i=s.rfind('async function boot(){'); s=s[:i]+JS+'\n'+js+'\n'+JE+'\n'+s[i:]
open(p,'w',encoding='utf8').write(s); print('ok',len(s))
