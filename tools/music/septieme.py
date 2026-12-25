"""Le thème a sept notes ; la dernière ne doit jamais arriver. Cherche ses six premières (toute transposition, un demi-ton de jeu par intervalle, tout registre)
dans chaque voix écrite, puis dit ce qui vient après : dans la même voix, et dans les autres."""
import pickle,sys,numpy as np
M='/tmp/claude-0/s/199910938364/scratchpad/audio/music/'; N='Do Do# Ré Mib Mi Fa Fa# Sol Lab La Sib Si'.split(); nm=lambda m:N[int(round(m))%12]+str(int(round(m))//12-1)
TH=[7,-2,-3,1,-5]
def lignes(ev):
    ev=sorted(ev); g=[]
    for t,d,m,v in ev:
        if g and t-g[-1][0]<.09: g[-1][1].append((m,d,v))
        else: g.append([t,[(m,d,v)]])
    for k,f in(('haut',max),('bas',min)):
        L=[]
        for t,c in g:
            m,d,v=f(c)
            if L and L[-1][1]==m and t-L[-1][0]<.35: continue
            L.append((t,m,d,v))
        yield k,L
def cherche(nom,tol=1):
    p=pickle.load(open(M+f'wav/{nom}.ev.pkl','rb')); B=p['body']; vus=set(); beat=lambda t:float(np.interp(t,p['t'],p['g']))
    for tr,ev in p['ev'].items():
        for k,L in lignes(ev):
            L2=L+[(t+B,m,d,v) for t,m,d,v in L[:8]]
            for i in range(len(L)):
                s=L2[i:i+7]
                if len(s)<6: continue
                iv=[s[j+1][1]-s[j][1] for j in range(5)]; e=[((a-b+6)%12)-6 for a,b in zip(iv,TH)]
                if max(map(abs,e))>tol or sum(map(abs,e))>2 or s[5][0]-s[0][0]>50 or s[5][0]-s[0][0]<1.2: continue
                if (tr,round(s[0][0],1)) in vus: continue
                vus.add((tr,round(s[0][0],1))); fin=s[5]; ton=s[0][1]%12; t1=fin[0]+fin[2]
                suite=s[6] if len(s)>6 else None; mm=(lambda t:f'{int(t//60)}:{t%60:04.1f}')
                # la tonique attaquée ailleurs, entre la sixième note et un peu après sa fin
                aut=sorted({(round(t-fin[0],1),T2,nm(m),round(max(v,-1),2)) for T2,E in p['ev'].items() for t0,d,m,v in E for t in(t0,t0+B) if m%12==ton and fin[0]+.15<t<max(t1,suite[0] if suite else 0)+.6})
                print(f"{nom:20s} {tr:12s}{k:5s} {mm(s[0][0])} -> {mm(fin[0])}  {' '.join(nm(x[1]) for x in s[:6])} | écart {sum(map(abs,e))} | puis {nm(suite[1])+' à +%.1f s'%(suite[0]-fin[0]) if suite else '-'}{'  <<< ARRIVE' if suite and suite[1]%12==ton else ''}{' (boucle)' if suite and suite[0]>=B else ''}")
                if aut: print('      ailleurs :',' '.join(f'+{a}s {b}:{c}({d})' for a,b,c,d in aut[:14]))
if __name__=="__main__":
    for n in sys.argv[1:]: cherche(n)
