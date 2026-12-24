import sys,numpy as np,scipy.signal as ss
import engine as E
want=sys.argv[2:]
def fake(S,**k):
    for T in S.tracks:
        x=T.buf.mean(1); 
        if np.abs(x).max()<1e-6: continue
        hp=ss.sosfilt(ss.butter(4,7000,'hp',fs=44100,output='sos'),x); f=88; e=10*np.log10((hp[:len(hp)//f*f].reshape(-1,f)**2).mean(1)+1e-13); d=e-ss.medfilt(e,51); ons=np.array(sorted(a for a,*_ in T.ev)); 
        if len(ons)==0: continue
        cl=[]
        for i in np.where((d>14)&(e>-95))[0]:
            t=i*f/44100; j=np.argmin(np.abs(ons-t))
            if abs(ons[j]-t)>.05 and (not cl or t-cl[-1][0]>.02): 
                prev=[(round(t-a,2),round(t-a-dd,2),m) for a,dd,m,_ in T.ev if a<t<a+dd+1.5][-3:]
                cl.append((round(float(t),2),round(float(d[i])),round(float(e[i])),prev))
        print(T.name,len(cl),cl[:6])
E.render=fake
src=open(sys.argv[1]).read().replace('from engine import *','from engine import *\nimport engine\nrender=engine.render'); exec(compile(src,sys.argv[1],'exec'))
