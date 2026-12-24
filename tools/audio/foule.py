"""rumeur de foule : ~50 locuteurs d'une langue inventee, chacun avec son conduit vocal, sa hauteur, son debit"""
from lib import *
from multiprocessing import Pool
def phrase(rng,rate):
    V=list('aeEoOu@i2aeo');C=list('mnlwjrtkdsSvzgpbh'.replace('b','')); o=[]
    for w in range(rng.integers(2,6)):
        for s in range(rng.integers(1,4)):
            if rng.random()<.85: o.append(f'{rng.choice(C)}.{rng.integers(5,10)*rate:.0f}')
            o.append(f'{rng.choice(V)}.{rng.integers(8,20)*rate:.0f}')
            if rng.random()<.2: o.append(f"{rng.choice(list('nmlr'))}.{rng.integers(5,9)*rate:.0f}")
        if rng.random()<.35: o.append(f'_.{rng.integers(5,14)}')
    return ' '.join(o)
def one(a):
    i,dur=a; rng=np.random.default_rng(9000+i); kind=['h','f','f','h','e'][i%5]; f=dict(h=rng.uniform(95,150),f=rng.uniform(175,250),e=rng.uniform(270,350))[kind]; sc=dict(h=rng.uniform(.9,1),f=rng.uniform(1.08,1.18),e=rng.uniform(1.25,1.4))[kind]
    x=np.zeros(N(dur+3)); t=rng.uniform(-.8,.9)
    while t<dur:
        if kind=='e' and rng.random()<.35:  # rire d'enfant
            k=rng.integers(4,8); q=' '.join('h.05 a.08' for _ in range(k)); f0=[(j*.13+.02*(j%2),f*1.35*(1.12-.035*j)) for j in range(k)]; am=[(j*.13+d,g*(1-.08*j)) for j in range(k) for d,g in ((0,.15),(.08,1))]
        else:
            q=phrase(rng,rng.uniform(.8,1.15)); L=sum(int(s[2:]) for s in q.split())/100; m=max(3,int(L*3)); f0=list(zip(np.linspace(0,L,m),f*2**((np.linspace(2.5,-2.5,m)+rng.normal(0,2.2,m))/12))); am=[(0,.4),(L*.2,1),(L*.8,.8),(L,.3)]
        v=speak(q,f0,rng,am,scale=sc,breath=.15,oq=.52,tilt=3500 if rng.random()<.7 else 5000); v=v/np.sqrt((v**2).mean()+1e-12); 
        j=N(max(t,0)); v=v[max(0,-N(t)):]; m=min(len(v),len(x)-j); x[j:j+m]+=v[:m]; t+=len(v)/SR+rng.exponential(.35)
    d=np.exp(rng.uniform(np.log(1),np.log(9))); y=lp(x,9000/d**.8,1)/d; return pan(y[:N(dur)],rng.uniform(-.95,.95))
def crowd(dur=8.,k=38,name='foule'):
    p=os.path.join(ROOT,'wav',f'_{name}.npy')
    if os.path.exists(p): return np.load(p)
    with Pool(4) as P: y=sum(P.map(one,[(i,dur) for i in range(k)]))
    y/=np.abs(y).max()/.7; np.save(p,y); return y
if __name__=='__main__':
    y=crowd(); print(y.shape,20*np.log10(np.sqrt((y**2).mean())),[int(v) for v in 20*np.log10(np.sqrt([(c**2).mean() for c in np.array_split(y,8)]))])
