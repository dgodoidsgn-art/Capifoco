import hashlib,os,json,sys
d=sys.argv[1];files={}
for root,_,fs in os.walk(d):
    for f in fs:
        p=os.path.relpath(os.path.join(root,f),d).replace(os.sep,'/')
        if p in ('files.json','_headers'):continue
        files[p]=hashlib.sha1(open(os.path.join(root,f),'rb').read()).hexdigest()
v=hashlib.sha1(json.dumps(files,sort_keys=True).encode()).hexdigest()[:12]
import time
json.dump({'v':v,'b':int(time.time()),'files':files},open(os.path.join(d,'files.json'),'w'))
print(v,len(files))
