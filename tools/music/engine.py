import numpy as np, pickle, scipy.signal as ss, re, os, subprocess, soundfile as sf
from numba import njit
M='/tmp/claude-0/s/199910938364/scratchpad/audio/music/'; SR=44100
NM={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def P(s):
    if not isinstance(s,str): return float(s)
    m=re.match(r'([A-G])([#b]*)(-?\d)',s); return 12*(int(m[3])+1)+NM[m[1]]+m[2].count('#')-m[2].count('b')
_c={}
def inst(n):
    if n not in _c: _c[n]=pickle.load(open(M+f'cache/{n}.pkl','rb'))
    return _c[n]
@njit(fastmath=True,cache=True)
def _rs(src,pos0,ratio,gain,gl,gr,out,o0,width):
    n=len(ratio); p=pos0; L=len(src)-3; N=len(out)
    for i in range(n):
        j=int(p)
        if j>=L: break
        if j>=1:
            f=p-j; k=o0+i
            if 0<=k<N:
                a0=0.0;a1=0.0
                for c in range(2):
                    y0=src[j-1,c];y1=src[j,c];y2=src[j+1,c];y3=src[j+2,c]
                    c1=.5*(y2-y0);c2=y0-2.5*y1+2*y2-.5*y3;c3=.5*(y3-y0)+1.5*(y1-y2)
                    v=((c3*f+c2)*f+c1)*f+y1
                    if c==0:a0=v
                    else:a1=v
                m=.5*(a0+a1); s=.5*(a0-a1)*width
                out[k,0]+=(m+s)*gain[i]*gl; out[k,1]+=(m-s)*gain[i]*gr
        p+=ratio[i]
def extend(d,need,kind):
    """prolonge un échantillon tenu par reprise fondue (coup d'archet croisé)"""
    L=len(d); 
    if need<=L: return d
    xf=int(.7*SR); xf=min(xf,L//4); e=int(L*.86); s=int(L*.22); 
    if e-s<2*xf: return d
    seg=[d[:e]]; tot=e; parts=d[:e].copy(); step=e-s-xf; k=int(np.ceil((need-e)/step))+1
    out=np.zeros((e+k*step+xf,2),'f4'); out[:e]=d[:e]; t=np.linspace(0,np.pi/2,xf,dtype='f4')[:,None]; end=e
    for _ in range(k):
        out[end-xf:end]*=np.cos(t); q=d[s:e].copy(); q[:xf]*=np.sin(t); out[end-xf:end-xf+len(q)]+=q; end=end-xf+len(q)
    return out[:end]
_ext={}
LAT=dict(violins=-.05,violas=-.075,celli=-.075,cellosolo=-.045,horn=-.045,clarinet=-.045,bassoon=-.045,flute=-.045,violinsolo=-.045,bass=-.06,ooh=-.07,choir=-.07,trombone=-.035)
SOLO={'cellosolo','clarinet','horn','hornmute','bassoon','flute','oboe','violinsolo','trombone','bass','bowvib','recorder','btrem'}
class Track:
    def __init__(s,song,name,ins=None,gain=0,pan=0,width=1,hall=.3,room=0,hp=0,lp=0,eq=(),dry=1,delay=None,off=0):
        s.song=song;s.name=name;s.ins=ins;s.gain=gain;s.pan=pan;s.width=width;s.hall=hall;s.room=room;s.hp=hp;s.lp=lp;s.eq=eq;s.dry=dry;s.delay=delay;s.fx=None;s.off=off if off else LAT.get(ins,0.)
        s.buf=np.zeros((song.N,2),'f4'); s.rng=np.random.default_rng(abs(hash_(name))%2**32+song.seed); s.rr=0; s.ev=[]; song.tracks.append(s)
    def pick(s,I,midi,lay,skip=0,last=None):
        q=sorted(I['regions'],key=lambda r:abs(r['nom']-midi)+2*max(0,abs(r['nom']-midi)-3)+(.2 if r['nom']<midi else 0)+7*abs(r['lay']-lay))
        noms=[]
        for r in q:
            if r['nom'] not in noms: noms.append(r['nom'])
        k=min(skip,len(noms)-1)
        if k and abs(noms[k]-midi)>4: k=0
        best=next(r for r in q if r['nom']==noms[k]); same=[r for r in q if r['nom']==noms[k] and r['lay']==best['lay']]
        return same[s.rr%len(same)]
    def note(s,b,dur,p,dyn=.6,**k):
        """b,dur en temps (noires). dyn scalaire ou [(frac,val),...]"""
        if isinstance(p,(list,tuple)):
            for i,q in enumerate(p): s.note(b+k.get('strum',0)*i,dur,q,dyn,**k)
            return
        S=s.song; j=k.get('jit',.010); t0=S.t(b)+s.off+(s.rng.normal(0,j) if j else 0); t1=S.t(b+dur)+s.off
        s.play(max(t0,0.002),max(.05,t1-t0),P(p)+k.pop('tr',0),dyn,**k)
    def play(s,t,d,midi,dyn=.6,rel=None,att=None,cents=0,vib=0,vrate=5.2,vdel=.35,gliss=None,start=0.,ens=1,pan=None,ins=None,jit=0,strum=0,lay=None,width=None,gain=0,drift=2.5,raw=False,swell=None):
        I=inst(ins or s.ins); sus=I['kind']=='sus'; rng=s.rng; s.rr+=1
        s.ev.append((t,d,midi,dyn if np.isscalar(dyn) else max(v for _,v in dyn)))
        rel=(rel if rel is not None else (.35 if sus else .25)); hold=d if sus or k_damp(I) else d
        n=int((d+rel)*SR)
        if not sus:
            n=int((d+rel*4)*SR)
        tt=np.arange(n,dtype='f4')/SR
        if np.isscalar(dyn):
            dy=np.full(n,np.clip(dyn*(1+rng.normal(0,.03)),.02,1),'f4')
        else:
            x=[a*d for a,_ in dyn]; y=[v for _,v in dyn]; dy=np.interp(tt,x,y).astype('f4')
            w=int(.12*SR); 
            if n>w*2: dy=np.interp(tt,tt[::64],ss.savgol_filter(dy[::64],min(2*(w//64)+1,len(dy[::64])//2*2-1),2)).astype('f4')
            dy=np.clip(dy,.01,1)
        env=np.ones(n,'f4')
        if sus:
            a=max(int((att if att is not None else .04)*SR),32); a=min(a,n); env[:a]*=.5-.5*np.cos(np.linspace(0,np.pi,a,dtype='f4'))
            r0=int(d*SR); m=n-r0
            if m>0: env[r0:]*=(np.cos(np.linspace(0,np.pi/2,m,dtype='f4'))**2)
        else:
            r0=int(d*SR); 
            if r0<n: env[r0:]*=np.exp(-(tt[r0:]-tt[r0])/max(rel,.01)*2.3).astype('f4'); q=min(400,n-r0); env[-q:]*=np.linspace(1,0,q,dtype='f4')
        amp=10**(-34*(1-dy)/20)*10**(gain/20)*env
        lays=sorted({r['lay'] for r in I['regions']}); md=float(dy[:max(1,int(d*SR))].max()) if sus else float(dy[0])
        for e in range(ens):
            ce=cents+rng.normal(0,drift)+(0 if ens==1 else (e-(ens-1)/2)*7); dl=0 if e==0 else rng.uniform(.008,.03)
            pp=s.pan if pan is None else pan; pp=np.clip(pp+(0 if ens==1 else (e-(ens-1)/2)*.55/(max(1,ens-1))),-1,1)
            th=(pp+1)*np.pi/4; gl,gr=np.cos(th)*1.414,np.sin(th)*1.414
            pitch=np.full(n,ce,'f4')
            if vib:
                fr=vrate*(1+.06*np.interp(tt,np.linspace(0,tt[-1]+.01,8),rng.normal(0,1,8))); ph=np.cumsum(fr)/SR*2*np.pi+rng.uniform(0,6)
                ve=np.clip((tt-vdel)/.55,0,1)**1.3; pitch+=(vib*ve*np.sin(ph)).astype('f4'); va=(1+.045*ve*np.sin(ph+.6)).astype('f4')
            else: va=None
            if sus: pitch+=np.interp(tt,np.linspace(0,tt[-1]+.01,6),rng.normal(0,1.6,6)).astype('f4')
            if gliss: # (demi-tons de départ, durée)
                pitch+=(100*gliss[0]*np.where(tt<gliss[1],.5+.5*np.cos(np.pi*np.clip(tt/gliss[1],0,1)),0)).astype('f4')
            A=amp*va if va is not None else amp
            A=A/np.sqrt(ens)
            if sus and I['name'] in SOLO:
                # soliste : une seule couche (deux couches de même hauteur s'annuleraient), timbre assombri quand la nuance baisse
                l0=lay if lay is not None else float(np.clip((.5*md+.5*dy[:max(1,int(d*SR))].mean()-.12)/.80,0,.999)); w=np.clip((dy/max(md,.05)-.35)/.6,0,1).astype('f4')
                s._one(I,midi,l0,e,A*w,pitch,t+dl,gl,gr,start,sus,width)
                if w.min()<.97: s._one(I,midi,l0,e,A*(1-w),pitch,t+dl,gl,gr,start,sus,width,dark=True)
            elif sus and len(lays)>1 and lay is None:
                # fondu de couches selon la nuance
                x=np.clip((dy-.15)/.75,0,.999)*(len(lays)-1); i0=int(np.floor(x.min())); i1=int(np.floor(x.max()))+1
                for li in range(i0,min(i1,len(lays)-1)+1):
                    w=np.clip(1-np.abs(x-li),0,1); 
                    if w.max()<.03: continue
                    s._one(I,midi,lays[li],e,A*np.sqrt(w).astype('f4'),pitch,t+dl,gl,gr,start,sus,width)
            else:
                s._one(I,midi,(lay if lay is not None else md),e,A,pitch,t+dl,gl,gr,start,sus,width)
    def _one(s,I,midi,lay,skip,amp,pitch,t,gl,gr,start,sus,width,dark=False):
        r=s.pick(I,midi,lay,skip); base=2**((midi-r['root'])/12); ratio=base*2**(pitch/1200)
        need=int(start*SR+ratio.sum())+8; d=r['data']
        if dark:
            if 'dk' not in r: fc=float(np.clip(440*2**((r['nom']-69)/12)*2.6,350,2600)); r['dk']=ss.sosfiltfilt(ss.butter(1,fc,'lp',fs=SR,output='sos'),d,axis=0).astype('f4').copy()
            d=r['dk']
        if sus: 
            key=(I['name'],r['name'],need//(3*SR),dark); 
            if key not in _ext: _ext[key]=extend(d,(need//(3*SR)+1)*3*SR,1)
            d=_ext[key]
        _rs(d,float(start*SR)+1.0,ratio.astype('f8'),amp.astype('f8'),gl,gr,s.buf,int(t*SR),float(s.width if width is None else width))
    def add(s,t,x,g=1.,pan=0.):
        """signal mono/stéréo synthétique"""
        if x.ndim==1:
            th=(pan+1)*np.pi/4; x=np.stack([x*np.cos(th)*1.414,x*np.sin(th)*1.414],1)
        a=int(t*SR); b=min(len(s.buf),a+len(x)); 
        if b>a: s.buf[a:b]+=(x[:b-a]*g).astype('f4')
    # phrase liée, instrument soliste
    def legato(s,notes,b0=0,tr=0,vib=14,vrate=5.1,ov=.07,port=.35,**k):
        """notes: [(beat,dur,pitch,dyn|courbe[,opts])]"""
        prev=None; I=inst(s.ins)
        if I['name'] in SOLO and 'lay' not in k:   # même couche pour toute la phrase : timbre homogène
            q=np.mean([(x[3] if np.isscalar(x[3]) else max(v for _,v in x[3])) for x in notes]); k['lay']=float(np.clip((q-.12)/.80,0,.999))
        for i,nn_ in enumerate(notes):
            b,d,p,dy=nn_[:4]; o=dict(nn_[4]) if len(nn_)>4 else {}
            t=s.song.t(b0+b)+s.off+s.rng.normal(0,.012); te=s.song.t(b0+b+d)+s.off; m=P(p)+tr
            joined=prev is not None and abs(prev[1]-(b))<.02 and not o.get('art')
            kk=dict(k); kk.update({a:v for a,v in o.items() if a!='art'})
            last= i+1>=len(notes) or notes[i+1][0]-(b+d)>.02
            r_=kk.pop('rel',.45); rel=r_ if last else ov*1.6; a_=kk.pop('att',.09)
            if joined:
                iv=np.clip(prev[0]-m,-7,7); s.play(max(0.002,t-ov*.6),te-t+ov*.6,m,dy,vib=vib,vrate=vrate,start=.10,att=ov*1.3,gliss=(iv*port,ov*1.5),rel=rel,**kk)
            else: s.play(max(.002,t),te-t,m,dy,vib=vib,vrate=vrate,rel=rel,att=a_,**kk)
            prev=(m,b+d)
def k_damp(I): return False
def hash_(s):
    h=5381
    for c in s: h=(h*33+ord(c))&0xffffffff
    return h
class Song:
    def __init__(s,name,tempo,beats,tail=8,seed=1,rub=0.):
        s.name=name; s.seed=seed; s.beats=beats
        g=np.arange(0,beats+80,1/64); bp=np.interp(g,[a for a,_ in tempo],[v for _,v in tempo]); 
        if rub: bp=bp*(1+rub*np.sin(2*np.pi*g/4-np.pi/2)*.5+rub*.5*np.sin(2*np.pi*g/16))
        s._g=g; s._t=np.concatenate([[0],np.cumsum(60/64/bp)[:-1]]); s.body=float(np.interp(beats,g,s._t)); s.tail=tail
        s.N=int((s.body+tail)*SR); s.tracks=[]; s.fx=[]; s.irs={}; s.master={}
    def t(s,b): return float(np.interp(b,s._g,s._t))
    def track(s,*a,**k): return Track(s,*a,**k)
def ir(rt=4.5,pre=.022,seed=3,bright=1.,early=1.,length=None,build=.03,er_span=.09,low=1.):
    """IR stéréo 'vraie' 2x2 : LL,LR,RL,RR ; décroissance dépendante de la fréquence"""
    rng=np.random.default_rng(seed); L=int((length or rt*1.25)*SR); t=np.arange(L)/SR
    edges=[60,250,600,1400,3000,6000,11000]; rts=[rt*1.05*low,rt,rt*.92,rt*.75*bright,rt*.52*bright,rt*.3*bright]; gs=[.55*low,1,.95,.78,.5,.24]
    out=np.zeros((4,L)); 
    for c in range(4):
        for (a,b),r,g in zip(zip(edges[:-1],edges[1:]),rts,gs):
            n=ss.sosfilt(ss.butter(2,[a,b],'bp',fs=SR,output='sos'),rng.standard_normal(L)); n/=n.std()*np.sqrt((SR/2)/(b-a)); out[c]+=g*n*10**(-3*t/r)
        out[c]*=np.clip(t/build,0,1)**1.2
        if c in(1,2): out[c]*=.8
        k=14 
        for i in range(k):
            tm=rng.uniform(.004,er_span); q=int(tm*SR); out[c,q]+=early*rng.choice([-1,1])*3.2*np.exp(-tm/.05)*(1 if c in(0,3) else .6)
    out=np.concatenate([np.zeros((4,int(pre*SR))),out],1); f=int(.3*SR); out[:,-f:]*=np.linspace(1,0,f)
    lp=ss.butter(1,9000*bright,'lp',fs=SR,output='sos'); out=ss.sosfilt(lp,out,axis=1)
    X=np.abs(np.fft.rfft(out[0]))**2; fq=np.fft.rfftfreq(out.shape[1],1/SR); g=np.sqrt(X[(fq>200)&(fq<2500)].mean())
    return (out/g).astype('f4')
def conv(x,h):
    f=lambda a,b:ss.oaconvolve(a,b)[:len(x)]
    return np.stack([f(x[:,0],h[0])+f(x[:,1],h[2]),f(x[:,0],h[1])+f(x[:,1],h[3])],1).astype('f4')
def flt(x,hp=0,lp=0,o=2):
    if hp: x=ss.sosfilt(ss.butter(o,hp,'hp',fs=SR,output='sos'),x,axis=0)
    if lp: x=ss.sosfilt(ss.butter(o,lp,'lp',fs=SR,output='sos'),x,axis=0)
    return x.astype('f4')
def bell_eq(x,f,g,q=.9):
    A=10**(g/40); w=2*np.pi*f/SR; al=np.sin(w)/(2*q); b=np.array([1+al*A,-2*np.cos(w),1-al*A]); a=np.array([1+al/A,-2*np.cos(w),1-al/A]); return ss.lfilter(b/a[0],a/a[0],x,axis=0).astype('f4')
def shelf(x,f,g,hi=True):
    A=10**(g/40); w=2*np.pi*f/SR; c=np.cos(w); al=np.sin(w)/2*np.sqrt(2); s=1 if hi else -1; r=2*np.sqrt(A)*al
    b=[A*((A+1)+s*(A-1)*c+r),-2*s*A*((A-1)+s*(A+1)*c),A*((A+1)+s*(A-1)*c-r)]; a=[(A+1)-s*(A-1)*c+r,2*s*((A-1)-s*(A+1)*c),(A+1)-s*(A-1)*c-r]
    return ss.lfilter(np.array(b)/a[0],np.array(a)/a[0],x,axis=0).astype('f4')
def autogain(x,pts,song):
    """automation en temps musicaux [(beat,dB)]"""
    t=np.arange(len(x))/SR; return (x*(10**(np.interp(t,[song.t(b) for b,_ in pts],[g for _,g in pts])/20))[:,None]).astype('f4')
def limiter(x,ceil=-1.6,rel=.12,look=.004):
    c=10**(ceil/20); up=ss.resample_poly(x,4,1,axis=0); pk=np.abs(up).max(1); pk=pk[:len(pk)//4*4].reshape(-1,4).max(1); pk=np.pad(pk,(0,max(0,len(x)-len(pk))),'edge')[:len(x)]
    g=np.minimum(1,c/np.maximum(pk,1e-9)); w=int(look*SR); from scipy.ndimage import minimum_filter1d
    g=minimum_filter1d(g,2*w+1); g=_relax(g,np.exp(-1/(rel*SR))); k=np.hanning(w+2)[1:-1]; g=ss.oaconvolve(np.pad(g,(w,w),'edge'),k/k.sum(),'same')[w:-w]
    return (x*g[:,None]).astype('f4'), 20*np.log10(g.min())
@njit(cache=True)
def _relax(g,a):
    o=np.empty_like(g); s=1.0
    for i in range(len(g)):
        s=g[i] if g[i]<s else 1-(1-s)*a if 1-(1-s)*a<g[i] else g[i]; o[i]=s
    return o
@njit(cache=True)
def _env(p,aa,ar):
    o=np.empty_like(p); s=0.0
    for i in range(len(p)):
        c=aa if p[i]>s else ar; s=c*s+(1-c)*p[i]; o[i]=s
    return o
def comp(x,thr=-22,ratio=1.8,att=.06,rel=.45,make=0):
    p=(x**2).mean(1).astype('f8'); e=_env(p,np.exp(-1/(att*SR)),np.exp(-1/(rel*SR))); d=10*np.log10(e+1e-12)-thr; g=-np.clip(d,0,None)*(1-1/ratio)
    return (x*(10**((g+make)/20))[:,None]).astype('f4'), g.min()
def lufs(x):
    """BS.1770 intégrée avec portes"""
    y=shelf(x,1500,4.0); y=ss.sosfilt(ss.butter(2,38,'hp',fs=SR,output='sos'),y,axis=0); p=(y**2).sum(1); w=int(.4*SR);h=w//4; c=np.concatenate([[0],np.cumsum(p.astype('f8'))]); i=np.arange(0,len(p)-w,h); z=(c[i+w]-c[i])/w; l=-.691+10*np.log10(z+1e-12); a=z[l>-70]; r=-.691+10*np.log10(a.mean())-10; return -.691+10*np.log10(z[(l>-70)&(l>r)].mean())
def ktab(x,S,step):
    y=shelf(x,1500,4.0); y=ss.sosfilt(ss.butter(2,38,'hp',fs=SR,output='sos'),y,axis=0); p=(y**2).sum(1); e=[int(S.t(b)*SR) for b in np.arange(0,S.beats+.01,step)]
    return [-.691+10*np.log10(p[a:b].mean()+1e-12) for a,b in zip(e[:-1],e[1:])]
def render(S,hall=None,room=None,target=-15.5,bus=None,stems=False,fadeout=None,comp_kw=None,post=None,table=4,width=1.,ride=None,wetg=1.):
    tb={}
    H=hall if hall is not None else ir(); mix=np.zeros((S.N,2),'f4'); sh=np.zeros_like(mix); sr_=np.zeros_like(mix); rep=[]
    st={}
    for T in S.tracks:
        x=T.buf
        if T.hp or T.lp: x=flt(x,T.hp,T.lp*(1.5 if T.lp>=3400 else 1))
        for f,g,q in T.eq: x=bell_eq(x,f,g,q)
        x=x*10**(T.gain/20)
        if T.fx is not None: x=T.fx(x)
        mix+=x*T.dry; sh+=x*T.hall; sr_+=x*T.room; rep.append(f"{T.name}:{10*np.log10((x**2).mean()+1e-12):.0f}")
        if stems: st[T.name]=x
        if table: tb[T.name]=ktab(x,S,table)
    wet=conv(flt(sh,130,0),H)*wetg; mix+=wet
    if room is not None: mix+=conv(flt(sr_,150,0),room)
    if bus: mix=bus(mix)
    if table:
        tb['REVERB']=ktab(wet,S,table); tb['MIX']=ktab(mix,S,table); print('         '+' '.join(f'{int(i*table):4d}' for i in range(len(tb['MIX']))))
        for k,v in tb.items(): print(f'{k[:9]:9s}'+' '.join('   .' if z<-75 else f'{z:4.0f}' for z in v))
    if ride: mix=autogain(mix,ride,S)
    if width!=1:
        m_=mix.mean(1,keepdims=True); mix=m_+(mix-m_)*width
    mix=flt(mix,24)
    # --- fichier avec respiration (mp3) et boucle parfaite (queue repliée)
    B=int(S.body*SR); lp=mix[:B].copy(); q=mix[B:]; lp[:len(q)]+=q[:B]
    def fin(x):
        if comp_kw is None: x,g=comp(x)
        elif comp_kw: x,g=comp(x,**comp_kw)
        else: g=0
        for _ in range(3):
            x=x*10**((target-lufs(x))/20); x2,gr=limiter(x); 
            x=x if False else x
        for _ in range(2):
            x2=x2*10**((target-lufs(x2))/20); x2,_g=limiter(x2)
        return x2,g,gr
    fo=fadeout or min(S.tail,5); o=mix[:B+int(S.tail*SR)].copy(); n=int(fo*SR); o[-n:]*=(np.cos(np.linspace(0,np.pi/2,n))**2)[:,None]
    a=int(.004*SR); o[:a]*=np.linspace(0,1,a)[:,None]
    # couper le silence de queue
    if post: o=post(o); lp=post(lp)
    o,g,gr=fin(o); r=np.abs(o).max(1); last=len(r)-np.argmax(r[::-1]>10**(-62/20)); o=o[:min(len(o),last+int(.15*SR))]
    c_=min(B,int(15*SR)); lp2=np.concatenate([lp[-c_:],lp,lp[:c_]]); lp2,_,_=fin(lp2); lp=lp2[c_:c_+B]; del lp2
    print(f"[{S.name}] corps {S.body:.2f}s fichier {len(o)/SR:.2f}s LUFS {lufs(o):.1f} comp {g:.1f}dB lim {gr:.1f}dB | "+' '.join(rep))
    os.makedirs(M+'wav',exist_ok=True); sf.write(M+f'wav/{S.name}.wav',o,SR,subtype='PCM_24'); sf.write(M+f'wav/{S.name}_boucle.wav',lp,SR,subtype='PCM_24')
    pickle.dump(dict(ev={T.name:T.ev for T in S.tracks},body=S.body,beats=S.beats,g=S._g,t=S._t),open(M+f'wav/{S.name}.ev.pkl','wb'))
    if stems:
        for k,x in st.items(): sf.write(M+f'wav/{S.name}__{k}.wav',x,SR)
    return o
