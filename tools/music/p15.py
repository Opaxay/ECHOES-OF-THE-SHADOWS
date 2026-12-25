from engine import *
import synth as sy
# Le dortoir (3:31,3). La mineur, sans mesure : ici un temps = une seconde. Bronze frotté, souffles chantés, presque rien.
# Une cloche du jeu (mi3) sonne à pas égaux par-dessus, à n'importe quel moment de la boucle : la musique ne doit ni sonner comme elle, ni laisser deviner son pas. Aucune attaque, aucun intervalle régulier.
D=211.3
S=Song('15_dortoir',[(0,60)],D,tail=12,seed=1515)
rng=np.random.default_rng(15)
f=lambda *a:[(i/(len(a)-1),v) for i,v in enumerate(a)]
def larg(k): return lambda x:(lambda m:m+(x-m)*k)(x.mean(1,keepdims=True))
br=S.track('bronze',None,gain=-4,hall=.9)
fr=S.track('frottis','gongscrape',gain=9,pan=.2,width=1.2,hall=1.,lp=1500)
bv=S.track('archet','bowvib',gain=-2,pan=-.35,width=1.4,hall=1.,dry=.7,lp=1700)
cb=S.track('basses','bass',gain=2,pan=.05,width=.7,hall=.5,lp=900)
vc=S.track('celli','celli',gain=3,pan=.3,width=1.3,hall=.8,lp=1500)
va=S.track('altos','violas',gain=2.5,pan=-.3,width=1.5,hall=.9,lp=1500)
ch=S.track('voix_basses','choir',gain=-2,pan=.1,width=1.7,hall=1.1,dry=.7,lp=750)
oo=S.track('voix','ooh',gain=5,pan=-.15,width=1.7,hall=1.2,dry=.6,lp=900)
hm=S.track('cor_bouche','hornmute',gain=5,pan=.35,width=1.,hall=1.2,dry=.6,lp=1300)
ai=S.track('souffles',None,gain=-1,hall=.5)
for q in(va,oo,ch): q.fx=larg(1.25)
nm=lambda p:440*2**((P(p)-69)/12)
# --- bronze frotté : les partiels d'une grande cloche, mais tirés par un archet : chacun monte et meurt à son heure, et bat contre son jumeau
# les partiels sont pris dans le mode (une vraie cloche porte sa tierce mineure : sur do elle donnerait mib, sur si un ré que ce lieu ne doit pas dire) ; le métal vient des trois derniers, faux, et des battements
PART=dict(A2=('A1','A2','C3','E3','A3','C4','E4'),B2=('B1','B2','E3','G3','B3','E4','B4'),C3=('C2','C3','E3','G3','C4','E4','G4'),G2=('G1','G2','B2','E3','G3','B3','E4'))
def bronze(p,T,seed):
    f0=nm(p); parts=[(nm(q)/f0,g) for q,g in zip(PART[p],(.8,1.,.38,.45,.55,.20,.16))]+[(2.76,.10),(4.13,.08),(5.43,.05)]
    r=np.random.default_rng(seed); n=int(T*SR); t=np.arange(n)/SR; y=np.zeros((n,2)); u=t/T; k=max(5,int(T/1.7))
    for q,g in parts:
        for tw in(0,1):
            fq=f0*q*(1+r.normal(0,.0012)+tw*r.uniform(.0015,.004)); e=np.interp(u,np.linspace(0,1,k),r.uniform(.15,1,k)); e=ss.sosfiltfilt(ss.butter(1,.8,fs=SR/256,output='sos'),e[::256]); e=np.interp(np.arange(n),np.arange(len(e))*256,e)
            c=r.uniform(.05,.35)*(1+.6*np.log2(max(q,1))); env=np.sin(np.pi*np.clip((u-c*.3)/(1-c*.3),0,1)**r.uniform(.6,.95))**2; p=r.uniform(0,np.pi/2); s=np.sin(2*np.pi*fq*t+.25*np.sin(2*np.pi*r.uniform(3.1,4.7)*t)*0+r.uniform(0,6))*e*env*g
            y[:,0]+=s*np.cos(p); y[:,1]+=s*np.sin(p)
    # le grain de l'archet : un bruit très étroit autour des partiels, à peine
    w=r.standard_normal(n); b,a=ss.iirpeak(f0*2,14,fs=SR); y+=(ss.lfilter(b,a,w)*np.sin(np.pi*u)**2*.35)[:,None]
    return (y*.25).astype('f4')
def souffle_chante(T,f0,seed):
    r=np.random.default_rng(seed); n=int(T*SR); u=np.arange(n)/SR/T; w=r.standard_normal((n,2)); y=np.zeros((n,2))
    for q,g,Q in((1,1.,7),(2,.6,8),(3,.25,9)): b,a=ss.iirpeak(f0*q*(1+r.normal(0,.01)),Q,fs=SR); y+=ss.lfilter(b,a,w,axis=0)*g
    return (y*(np.sin(np.pi*u**.75)**2)[:,None]).astype('f4')
def fro(t,T,p,g,seed): br.add(t,bronze(p,T,seed),10**(-34*(1-g)/20)*2.2,0); br.ev.append((t+T*.3,T*.5,P(p),g))
def nap(trk,b,d,n,g,ens=2,**k): trk.note(b,d,n,f(.03,g*.75,g,g*.8,.03),att=min(3.5,d*.4),rel=min(4.,d*.45),jit=0,ens=ens,**k)
# --- le grand bronze : la, si, do, sol. Les départs sont espacés de 11,3 à 26 s, jamais deux fois pareil
for t,T,p,g,s in((0.4,17.,'A2',.60,1),(19.2,13.,'B2',.52,2),(37.9,19.,'A2',.60,3),(61.3,14.5,'C3',.54,4),(80.6,20.5,'A2',.60,5),(106.6,16.,'G2',.56,6),(127.4,13.5,'A2',.56,7),(145.3,18.5,'C3',.54,8),(170.7,15.5,'B2',.52,9),(189.0,20.,'A2',.58,10)): fro(t,T,p,g,s)
# --- le thème, une note à la fois, chaque fois dans une autre bouche. Il met une minute et demie à dire six notes
TH=[(24.7,9.5,'D3'),(40.3,10.,'A3'),(57.9,8.6,'G3'),(71.2,9.4,'E3'),(88.7,8.2,'F3'),(100.9,15.,'C3')]
for (b,d,p),trk,g in zip(TH,(hm,va,hm,vc,hm,vc),(.66,.62,.62,.62,.62,.64)):
    nap(trk,b,d,p,g); nap(ch,b+.9,d-.4,P(p) if P(p)>=39 else P(p)+12,g-.12,ens=1)
    if p in('A3','G3','C3'): nap(bv,b+2.1,d,P(p)+12,g-.18,ens=1)
# --- voix de dormeurs, bouche fermée : deux notes, jamais de souffle réaliste (le jeu s'en charge)
for b,d,n,g in((8.9,7.6,['A2','E3'],.52),(31.8,6.3,['B2','A3'],.46),(50.6,8.1,['C3','G3'],.50),(80.1,6.9,['A2','C4'],.48),(118.8,9.7,['A2','B3'],.52),(134.1,7.2,['G2','B3'],.50),(151.7,8.8,['A2','C4'],.54),(163.4,6.1,['C3','G3'],.48),(181.9,9.3,['B2','A3'],.50),(197.6,7.8,['A2','E3'],.48)): nap(ch,b,d,n,g,ens=1)
# --- après le thème : une ligne très haute pour ce lieu (sol4, la4, si3), à peine
for b,d,p,g in((122.6,8.3,'A4',.46),(137.2,6.4,'G4',.46),(148.1,9.9,'C4',.50),(159.3,7.1,'B3',.50),(174.8,11.2,'A3',.52),(193.7,8.2,'B3',.46)): nap(bv,b,d,p,g,ens=1); nap(oo,b+1.3,d-.8,p,g-.06,ens=1)
for b,d,p,g in((2.6,13.,'A1',.44),(33.3,15.,'A1',.44),(64.2,11.5,'A1',.42),(93.1,16.7,'A1',.46),(130.2,12.6,'E2',.42),(154.8,14.,'A1',.46),(185.1,15.3,'A1',.44)): nap(cb,b,d,p,g,ens=1)
# un vrai frottement de gong, sept demi-tons plus bas, dont on retire l'attaque : il sort du silence
_g=inst('gongscrape')['regions'][0]['data']; _n=int(len(_g)*2**(7/12)); _x=np.stack([np.interp(np.arange(_n)/2**(7/12),np.arange(len(_g)),_g[:,c]) for c in(0,1)],1); _k=np.arange(_n)/SR; _x*=(np.clip(_k/2.6,0,1)**2*np.clip((_n/SR-_k)/3.,0,1))[:,None]
for t,g in((13.7,.40),(75.4,.36),(113.2,.42),(168.3,.38)): fr.add(t,_x.astype('f4'),10**(-34*(1-g)/20),0)
for i,(t,T,p) in enumerate(((5.8,5.1,'A3'),(28.4,4.4,'E3'),(46.9,5.8,'A3'),(68.8,4.7,'C4'),(97.3,5.3,'G3'),(124.9,4.9,'A3'),(142.3,5.6,'E3'),(178.6,5.0,'B3'),(204.1,4.6,'A3'))): ai.add(t,souffle_chante(T,nm(p),40+i),.16,rng.uniform(-.5,.5))
if __name__=='__main__':
    render(S,hall=ir(6.2,.03,seed=151,bright=.6),target=-19,comp_kw=dict(thr=-24,ratio=1.4,att=.2,rel=1.),width=1.,table=12)
