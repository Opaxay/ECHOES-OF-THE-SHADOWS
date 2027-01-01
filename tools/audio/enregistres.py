"""SONS FAITS D'ENREGISTREMENTS : le grelot du petit, la veste vide, le marteau du géant, la grande note, le souffle sous la cloche.
De vraies prises (prises.py), coupées, relues plus lentement, superposées, égalisées, puis remises dans une pièce. Seuls sont calculés les pièces, la paroi de la cloche et un grave discret sous la veste."""
from effets import son
from lib import *
from prises import entier
from fractions import Fraction
from functools import lru_cache
from scipy.ndimage import uniform_filter

FRAPPES='vcsl/Idiophones/Struck Idiophones/'; ENCLUME=FRAPPES+'Anvil/Anvil_Hit%d_v3_rr1_Mid.wav'; TAMBOUR=FRAPPES+'Brake Drum/BrakeDrum%s_rr1_Mid.wav'; GRELOTS=FRAPPES+'Sleigh Bells/Sleighbells_Hit_rr%d_Mid.wav'; GONG=FRAPPES+'Gong 1/gong_%s.wav'
ETOFFE='202-more-sound-effects/MoreSounds/Cloth/Cloth_0%d.wav'; PAS='footsteps-leather-cloth-armor/footsteps/footsteps/step_cloth%d.ogg'; ATELIER='68-workshop-sounds/workshop/workshop/workshop - %s hammering.wav'; CHOC='metal-impact-sounds/%s.wav'
CASSE='75-cc0-breaking-falling-hit-sfx/sfx_breaking_and_falling/bfh1_%s.ogg'; METAL='100-cc0-metal-and-wood-sfx/100-CC0-wood-metal-SFX/%s.ogg'; HUMAIN='sound-effects-pack/Owlish Media Sound Effects/Human/%s.wav'
I=lambda t:int(t*SR)
def relu(x,v,den=400):
    """relit la prise à la vitesse v : plus lente, donc plus grave et plus longue, ou l'inverse"""
    q=Fraction(1/v).limit_denominator(den); return x if abs(v-1)<1e-5 else sg.resample_poly(x,q.numerator,q.denominator,axis=0)
def pente(x,i,o,p=1.,lin=False):
    """fondu d'entrée et de sortie, en cosinus ou droits, la sortie élevée à la puissance p"""
    x=x.copy(); a=max(1,I(i)); b=min(len(x),max(1,I(o)))
    if lin: x[:a]*=np.linspace(0,1,a)[:,None]; x[-b:]*=(np.linspace(1,0,b)**p)[:,None]
    else: x[:a]*=(.5-.5*np.cos(np.pi*np.arange(a)/a))[:,None]; x[-b:]*=((.5+.5*np.cos(np.pi*np.arange(1,b+1)/b))**p)[:,None]
    return x
def large(x,w): m=x.mean(1,keepdims=True); return m+(x-m)*w
def crete(x,d): return x*db(d)/np.abs(x).max()
def sourd(x,f,g): l=lp(x,f,1); return l+(x-l)*db(g)   # adoucit ce qui dépasse f
def couches(d,L):
    y=np.zeros((N(d),2))
    for t,g,x in L: a=N(t); x=x[:len(y)-a]; y[a:a+len(x)]+=g*x
    return y

# ═════════ LE GRELOT ═════════
# les rebonds de la bille d'un seul grelot, pris un à un à la fin de deux secouées, et ramenés au mi : l'air du conte finit sur cette note
MI7=2637.02
def fondamentale(x): m=x[:I(.2)].mean(1); S=np.abs(np.fft.rfft(m*np.hanning(len(m)),2**18)); f=np.fft.rfftfreq(2**18,1/SR); return f[np.where((f>2500)&(f<2720),S,0).argmax()]
def nettoie(x,fond,k,bas,n=1024):
    """porte douce, fréquence par fréquence ; `fond` : un silence de la même prise"""
    o=[]
    for c in (0,1):
        _,_,Z=sg.stft(x[:,c],SR,nperseg=n,noverlap=n*3//4); _,_,W=sg.stft(fond[:,c],SR,nperseg=n,noverlap=n*3//4); B=(np.abs(W)**2).mean(1,keepdims=True)*k**2
        g=sg.convolve2d(np.sqrt(np.clip(1-B/(np.abs(Z)**2+1e-20),bas**2,1)),np.ones((3,3))/9,'same',boundary='symm'); _,y=sg.istft(Z*g,SR,nperseg=n,noverlap=n*3//4); o.append(np.pad(y,(0,max(0,len(x)-len(y))))[:len(x)])
    return np.stack(o,1)
@lru_cache(None)
def billes():
    B={}
    for k,rr,t,L,fo in (('A',1,.601,.262,.10),('B',1,.878,.215,.09),('C',2,.8445,.155,.07),('D',2,.600,.235,.10),('E',1,1.1455,.22,.1),('F',2,1.142,.2,.1),('PA',1,.601,1.,.35),('PD',2,.600,.95,.35),('PB',1,.878,.85,.3)):
        x=entier(GRELOTS%rr); x=nettoie(x[I(t-.05):I(t+L)],x[I(1.80):I(1.93)],1.6,.03)[I(.05)-I(.0012):]; x=hp(relu(x,MI7/fondamentale(x),700),1300); d=x[:I(.15)]
        # le corps, le mi, passe devant le brillant
        g=float(np.clip(5-10*np.log10((bp(d,2450,2850)**2).sum()/(hp(d,5000)**2).sum()),0,8)); x=pente(large(shelf(peak(x,MI7,3.,g),7000,-6.),.45),.0008,fo,1.5); B[k]=x/np.abs(x[:I(.06)]).max()
    # une vraie clochette de laiton répond, très en retrait
    h=entier(FRAPPES+'Hand Bells, Nepalese/HB_2.wav'); h=large(shelf(hp(relu(h,MI7/fondamentale(h),700),2000,4),6000,-9),.4); B['h']=(h/np.abs(h).max())[I(.0015):]; return B
def pose(b,x,t,g=0.): a=int(round(t*SR)); n=min(len(x),len(b)-a); b[a:a+n]+=x[:n]*db(g)
def battements(d,L,H):
    B=billes(); b=np.zeros((I(d),2))
    for k,t,g in L: pose(b,B[k],t,g)
    for t,g in H: pose(b,pente(B['h'],.002,.3,2),t,g)
    return b
@son('grelot',7,cible=-25,plafond=-7,fin=(.12,.12,.12,.12,.25,.25,.15))
def grelot(rng,k):
    # 1-4 : il a bougé la tête. 5-6 : il court une dizaine de petits pas et s'éloigne. 7 : un seul tintement, tout bas, dans la grande salle vide
    if k<4:
        x=battements(1.05,*[([('PA',.012,0),('D',.094,-5),('C',.171,-10)],[(.013,-17),(.095,-23)]),([('PD',.012,0),('A',.118,-3),('B',.236,-9)],[(.119,-17)]),([('B',.012,-5),('PA',.074,0),('F',.205,-13)],[(.075,-17)]),([('D',.012,-2),('PB',.082,-2),('A',.176,-7)],[(.013,-18),(.177,-23)])][k])
        return pente(hp(x+.13*rev(x,'crypte',1.,0.,.004,5200,500),30),.0015,.4,2)
    if k==6: x=lp(battements(1.,[('A',.02,0),('C',.131,-14)],[(.021,-20)]),9000,1); return pente(hp(.9*x+.5*rev(x,'salle',1.,0.,.022,5200,400),30),.0015,.62,2)
    B=billes(); r=np.random.default_rng([3,12][k-4]); D=2.55; d=np.zeros((I(D),2)); s=np.zeros_like(d); t=.02; avant=None; ks=list('ABCDEF')
    for i in range(10):
        u=i/9; p=np.array([.62,.55,.45,.6,.35,.3])
        if avant is not None: p[ks.index(avant)]=0
        a=r.choice(ks,p=p/p.sum()); q=p.copy(); q[ks.index(a)]=0; b=r.choice(ks,p=q/q.sum()); avant=a; g=(0 if i%2==0 else -2.5)+r.uniform(-1.5,1.); x=np.zeros((I(.45),2))
        pose(x,relu(B[a],2**(r.uniform(-5,5)/1200),700),r.uniform(0,.006),g); pose(x,B[b],r.uniform(.055,.105),g-r.uniform(4,9))
        if r.random()<.45: pose(x,B[r.choice(ks)],r.uniform(.118,.15),g-r.uniform(9,14))
        pose(x,pente(B['h'],.002,.3,2),.003,g-20); f=pente(lp(hp(entier(PAS%(i%4+1)),110),2500),.002,.06,2); pose(x,large(f/np.abs(f).max(),.3),0,-19+r.uniform(-2,1))   # le pied, à peine
        x=lp(x,15000*(3600/15000)**u,1); x=pan(x.mean(1),float(.05+.3*u))*.5+x*.5; g=-15*u**1.15; pose(d,x,t,g); pose(s,x,t,g*.55); t+=.193*r.uniform(.93,1.07)+.004*i/10
    return pente(hp(d+.17*rev(s,'crypte',1.,0.,.006,4200,350),30),.0015,.35,2)

# ═════════ LA VESTE VIDE ═════════
@lru_cache(None)
def plateau():
    """la scène : des planches, et quatre retours de mur"""
    r=np.random.default_rng(4); n=int((.75*1.3+.010)*SR); h=lp(hp(r.standard_normal((n,2))*np.exp(-6.91*T(n)/.75)[:,None],180),3500); a=I(.004); h[:a]*=np.linspace(0,1,a)[:,None]; h/=np.sqrt((h**2).sum(0)).max(); o=np.zeros((n+I(.010),2)); o[I(.010):]+=h
    for d,g,p in ((.017,.35,.3),(.029,.3,.75)): o[I(d)]+=np.array([1-p,p])*g*.5
    return o
@son('souffle_manches',2,cible=-24,plafond=-7,fin=.3)
def veste(rng,k):
    # l'étoffe lâche et froisse, le gros tombe à .5 s, le reste s'installe, puis une manche se pose, seule, à 1,4 s
    lache,gros,gros2,manche=[(3,6,4,5),(2,1,7,7)][k]; E_=lambda i:crete(entier(ETOFFE%i),-1); P_=lambda i:crete(entier(PAS%(i+1)),-1); n=I(2.5); b=np.zeros((n+SR,2)); fort=lambda x:int(np.argmax(sg.sosfiltfilt(sg.butter(2,60,fs=SR,output='sos'),np.abs(x.mean(1)))))/SR
    def met(x,t,g,p=.5): i=I(t); x=x[:len(b)-i]; b[i:i+len(x)]+=x*g*np.array([1-p,p])*2
    a=pente(E_(lache)[:I(.62)],.05,.15,2,True); met(hp(a*np.linspace(.25,1,len(a))[:,None]**1.5,150),0.,.5,.45)
    x=relu(E_(gros),.62); met(pente(hp(x,90),.003,.3,2,True),max(0,.5-fort(x)),1.); x=relu(E_(gros2),.5); met(pente(hp(lp(x,2500),70),.003,.2,2,True),max(0,.51-fort(x)),.4)
    x=relu(P_(k),.42); met(hp(lp(pente(x,.003,.25,2,True),700),50),.5-fort(x),.45)                                              # le choc sourd sur les planches
    t=T(I(.22)); g=(np.sin(2*np.pi*(62*t+18*np.exp(-t*30)/30))*np.exp(-t*22))[:,None]*np.ones((1,2)); g[:88]*=np.linspace(0,1,88)[:,None]; met(g,.497,.12)   # un grave discret dessous
    met(hp(pente(crete(E_(lache)[::-1].copy(),-1)[:I(.55)],.04,.4,2,True),200),.62,.24,.55)
    x=relu(E_(manche),.8); met(pente(hp(x,150),.003,.25,2,True),max(0,1.4-fort(x)),.4,.64); x=relu(P_(k+1),.6); met(hp(lp(x,1200),80),1.41-fort(x),.12,.64)
    h=plateau(); z=np.zeros((len(h),2)); y=np.vstack([b[:n],z]); return pente((y+.16*sg.fftconvolve(y,h,axes=0)[:len(y)])[:n],.002,.5,2,True)

# ═════════ LE MARTEAU DU GÉANT ═════════
# 1 à 3, un coup franc : l'enclume et l'acier, ralentis de moitié. 4 et 5, le dernier de la série : plus bas, le sol qui le reçoit, un gong dedans ; il dure, puis tout se tait.
def attaque(x): m=np.abs(x).max(1); return x[max(0,int(np.argmax(m>m.max()*db(-30)))-N(.004)):]
def coups(x):
    """les coups d'une prise à répétition, du plus fort au plus faible"""
    m=np.abs(x).max(1); h=N(.005); k=len(m)//h; e=m[:k*h].reshape(k,h).max(1); p,_=sg.find_peaks(e,height=e.max()*.12,distance=int(.12/.005)); o=[]
    for j,q in enumerate(p): a=max(0,q*h-N(.012)); b=p[j+1]*h-N(.02) if j+1<len(p) else len(x); o.append((e[q],fade(x[a:b],.004,min(.06,(b-a)/SR/3))))
    return [c[1] for c in sorted(o,key=lambda c:-c[0])]
def piece_dure(x,rt,part,pre,clair,graine):
    r=np.random.default_rng(graine); n=N(rt*1.3); t=np.arange(n)/SR; b=r.standard_normal((n,2)); D=lambda q:np.exp(-6.9*t/(rt*q))[:,None]; i=lp(b,500)*D(1)*1.2+(lp(b,clair,1)-lp(b,500))*D(.65)+hp(b,clair,1)*D(.25)*.5
    i[:N(.03)]*=np.linspace(.2,1,N(.03))[:,None]; i=np.vstack([np.zeros((N(pre),2)),i/np.sqrt((i**2).sum(0)).mean()]); w=sg.fftconvolve(x,i,axes=0); w=w*part; w[:len(x)]+=x; return w
def clos(x,d,fo,pic): x=hp(fade(x[:N(d)],.002,fo),22); return x*db(pic)/np.abs(sg.resample_poly(x,4,1,axis=0)).max()
def coup_franc(anv,tam,v,choc,sec,bas,roche,d):
    R=lambda x,q:relu(crete(x,-6),q); y=couches(d,[(.02,.6,lp(sourd(R(attaque(entier(ENCLUME%anv)),[.5,.5,.55][anv-1]),1800,-9),5000,1)),(.02,.6,sourd(R(attaque(entier(TAMBOUR%tam)),v),2000,-6)),(.02,1.,lp(R(attaque(entier(CHOC%choc)),.7),1500,1)),
        (.02,1.,lp(R(coups(entier(ATELIER%sec[0]))[sec[1]],.85),900)),(.024,.55,hp(lp(R(coups(entier(ATELIER%bas[0]))[bas[1]],.9),300),38)),(.075,.28,lp(R(entier(CASSE%roche),.6),700))])
    y=y*np.exp(-np.maximum(T(len(y))-.15,0)/(d/3.2))[:,None]; return clos(piece_dure(lp(np.tanh(y*1.4)/1.4,3800,1),.9,.22,.018,2200,1),d,d*.3,-3.)
def vitesse(x,v): p=N(.1); x=np.vstack([np.zeros((p,2)),x,np.zeros((p,2))]); m=int(round(len(x)/v)); q=int(p/v); return sg.resample(x,m,axis=0)[q:m-q]
def isole(x,k=None,d=9.):
    """un coup seul : le k-ième de la prise, ou le premier"""
    x=x-x.mean(0)
    if k is not None:
        e=np.sqrt(np.convolve((x**2).mean(1),np.ones(441)/441,'same')[::441]); e=20*np.log10(e/e.max()+1e-9); o=[]
        for i in range(3,len(e)):
            if e[i]-e[i-3]>12 and e[i]>-25 and (not o or i-o[-1]>12): o.append(i)
        x=x[max(0,o[k]*441-N(.05)):o[k+1]*441-N(.045) if k+1<len(o) else len(x)]
    m=np.abs(x).max(1); i=max(0,int(np.argmax(m>.06*m.max()))-44); x=x[max(0,i-N(.0015)):][:N(d)]; return fade(x,.0015,min(.08,len(x)/SR/3))
def dose(x,w=.06): return x/np.sqrt(np.convolve((x**2).mean(1),np.ones(N(w))/N(w),'full').max())
def ajoute(b,x,t,g,t60=None,lo=None,hi=None,p=0.):
    if hi: x=lp(x,hi)
    if lo: x=hp(x,lo)
    x=dose(x)*db(g)
    if t60: x=x*np.exp(-6.9078*T(len(x))/t60)[:,None]
    x=x*np.array([1-p*.5,1+p*.5]); x=fade(x,0,min(.05,len(x)/SR/4)); n=min(len(x),len(b)-N(t)); b[N(t):N(t)+n]+=x[:n]
def dernier_coup(d,low,anv,tam,tole,tole2,ks,fente,roches):
    z=lambda:np.zeros((N(d+.4),2)); P=lambda c,v,*a,**q:vitesse(isole(entier(c),*a,**q),v*low); A=lambda n:ATELIER%n; serre=lambda x:dose(np.tanh(dose(x)*.45*.9)/.9); D=lambda x,t:np.exp(-T(len(x))/t)[:,None]; gk,s=ks; t=.004
    m=z(); ajoute(m,P(ENCLUME%anv,.398),t,-9,1.5,250,5200); ajoute(m,P(TAMBOUR%tam,.47),t,-5,1.6,200,3800); ajoute(m,P(TAMBOUR%'2_Susp_v2',.4876),t+.001,-9,1.8,180,2500); ajoute(m,P(CHOC%'bong1',.59),t+.001,-6,2.,80,1800); ajoute(m,P(GONG%'fff',.5,d=4),t+.002,-5,2.6,60,900)
    c=z(); ajoute(c,P(CASSE%('metal_hit_0%d'%tole),.78),t,2,None,70,4200); ajoute(c,P(CASSE%('metal_hit_0%d'%tole2),.66),t+.002,1,None,60,2600); ajoute(c,P(CHOC%'thud3',.62),t+.001,-1,1.8,80,2200); ajoute(c,P(A('dull'),.8,gk),t+.003,0,2.6,None,1500)
    c=serre(peak(c,230,.8,3.5)); c=c*(.62+.9*D(c,.05))
    # le sol reçoit le coup un rien plus tard
    g=z(); ajoute(g,P(A('low'),.86,s),t+.011,0,hi=420); ajoute(g,P(A('lower'),.8,s+1),t+.017,-2,hi=300); ajoute(g,P(A('wood'),.6,s+2),t+.009,-3,hi=500); ajoute(g,P(A('lower'),.5,s+3),t+.03,-3,hi=220); g=serre(g)
    k=z(); ajoute(k,P(METAL%fente,.8),t,0,.35,300,6500); r=z()
    for f,q,a,p in roches: ajoute(r,vitesse(isole(entier(CASSE%('rock_falling_0%d'%f))),.8),q,a,None,140,4500,p)
    y=c+g*db(-1.5)+dose(k)*db(-7)+r*db(-8); y=y*(1+.8*D(y,.022)); m=dose(m); y=y+m*db(1.5)*(1+.35*D(m,.03))
    y=rev(y,'crypte',wet=.085,wlp=4000,whp=90)+rev(y,'salle',wet=.07,dry=0,pre=.012,wlp=2600,whp=70)+rev(y,'nef',wet=.09,dry=0,pre=.03,wlp=1800,whp=60)
    y=shelf(y,4200,-4)[:N(d)]; t=T(len(y)); y=y*np.where(t>d*.45,np.cos(np.clip((t-d*.45)/(d*.55),0,1)*np.pi/2)**1.5,1)[:,None]; a=np.abs(y); h=a.max()*.31; y=np.where(a>h,np.sign(y)*h*(1+np.tanh(a/h-1)),y)
    return finish(y,'forge_dernier',-12.8,-2.6,fi=.0015,fo=.12,low=30)
@son('forge',5,cible=-19,plafond=-3.5,fin=(.3,.3,.3,.5,.5))
def forge(rng,k):
    if k<3: x=coup_franc(*[(3,'2_Susp_v2',.42,'thud3',('dull',0),('low',0),'rock_falling_02',1.8),(2,'1_Susp_v3',.45,'thud2',('dull',1),('low',1),'rock_falling_09',1.8),(1,'1_Hammer_v3',.38,'thud3',('dull',2),('lower',0),'rock_falling_01',1.9)][k])
    else: x=dernier_coup(*[(3.3,.8,2,'1_Hammer_v3',5,2,(2,3),'hammer_04',[(1,.24,-17,.6),(2,.6,-21,-.6),(1,.95,-28,-.2)]),(3.2,.78,3,'2_Hammer3_v3',3,5,(4,6),'metal_hit_01',[(2,.26,-17,-.6),(3,.6,-24,.6)])][k-3])
    m=np.abs(x).max(1); return x[max(0,np.nonzero(m>m.max()*.25)[0][0]-N(.004)):]                                            # le coup tombe quand le marteau touche

# ═════════ LA GRANDE NOTE ═════════
@son('note_finale',1,cible=-21,plafond=-5,fin=1.2,stereo=True)
def finale(rng,k):
    # un tube de cloche en mi, et le même relu une octave plus bas ; dessous, un gong ramené au mi grave, et le choc de sa mailloche
    mi=329.628; c=crete(attaque(entier(FRAPPES+'Tubular Bells 1/chimes_E3_ff_rr2.wav')),-6); g=relu(crete(attaque(entier(GONG%'p')),-6),mi/4/143.7); m=lp(relu(crete(attaque(entier(GONG%'f')),-6)[:N(3)],mi/4/143.2),230,3)
    y=couches(7.5,[(.03,.8,lp(c,4500,1)),(.03,1.5,relu(c,.5*mi/330.45)),(.03,.55,g[:N(7.4)]),(.03,.6,m*np.exp(-T(len(m)))[:,None])]); y=piece_dure(sourd(y,3000,-4),3.6,.3,.03,2500,3)
    return clos(y*np.exp(-np.maximum(T(len(y))-2,0)/3.2)[:,None],6.6,2.2,-3.)

# ═════════ LE SOUFFLE SOUS LA CLOCHE ═════════
def sans_fond(x,fond,k=1.6,bas=.16):
    S=lambda z:sg.stft(z.T,SR,nperseg=1024,noverlap=768)[2]; X=S(x); P=np.sqrt((np.abs(S(fond))**2).mean(-1,keepdims=True)); a=np.sqrt(uniform_filter((np.abs(X)**2).mean(0),(5,5)))
    return sg.istft(X*(np.clip(1-(k*P.mean(0)/np.maximum(a,1e-9))**2,bas**2,1)**.5)[None],SR,nperseg=1024,noverlap=768)[1].T[:len(x)]
@lru_cache(None)
def paroi():
    """le bronze tout autour de la tête : des retours à moins d'un centième de seconde, et six notes sourdes"""
    r=np.random.default_rng(3); n=N(.55); t=T(n); o=np.zeros((n,2))
    for _ in range(16): o[N(r.uniform(.0009,.008)),r.integers(2)]+=r.choice([-1,1])*r.uniform(.4,1)
    o=lp(o,5200,1); d=bp(r.standard_normal((n,2)),180,3200,1)*(np.exp(-6.9*t/.24)*(1-np.exp(-t/.004)))[:,None]; o=o/np.sqrt((o**2).sum())+.8*d/np.sqrt((d**2).sum())
    for f,g in ((212,.9),(338,1.),(467,.8),(622,.6),(811,.4),(1090,.25)):
        for c in (0,1): z=np.exp(-6.9*t/r.uniform(.25,.4))*np.sin(2*np.pi*f*r.uniform(.985,1.015)*t+r.uniform(0,6)); o[:,c]+=.33*g*z/np.sqrt((z**2).sum())
    return fade(o,0,.1)/np.sqrt((o**2).sum()/2)
def tremble(x,graine,D,f):
    """la gorge tremble : des à-coups irréguliers, et le timbre s'assombrit quand le souffle fléchit"""
    r=np.random.default_rng(graine); n=len(x); t=T(n); d=n/SR; ph=np.cumsum(np.interp(t,[0,d],f)*(1+.22*rnd(d+.01,7,r)[:n]))/SR; w=(.5-.5*np.cos(2*np.pi*ph))**1.4*(.65+.35*rnd(d+.01,5,r)[:n])*np.clip((t-.05)/.15,0,1)
    return (x*(1-w)[:,None]+lp(x,1500,1)*w[:,None]*1.1)*db(-D*w)[:,None]
def suite(L,x=.07):
    """des morceaux du même souffle, l'un dans l'autre"""
    o=dose(L[0][0],.1)*db(L[0][1])
    for z,g in L[1:]: z=dose(z,.1)*db(g); k=N(x); u=np.linspace(0,np.pi/2,k)[:,None]; o=np.vstack([o[:-k],o[-k:]*np.cos(u)+z[:k]*np.sin(u),z[k:]])
    return o
@son('souffle_bronze',4,cible=-24,fin=.15)
def souffle_bronze(rng,k):
    # il retient l'air, puis le lâche en tremblant, tout près, enfermé dans le bronze
    c=lambda x,a,b,i=.004,o=.004:fade(x[N(a):N(b)],i,o)
    if k in (0,2): s=hp(entier(HUMAIN%'scared-breathing'),120,4); s=sans_fond(s,s[N(1.45):N(1.95)])
    elif k==1: s=hp(entier(HUMAIN%'breath-female2'),120,4); s=sans_fond(s,s[N(3.98):N(4.12)],1.2)
    else: s=hp(entier(HUMAIN%'freakedbreath'),120,4)
    graine,pris,rend,o,tenu,v,gi,D,d,f=[lambda:(1,c(s,12.99,13.42,.03,.05),[(peak(c(s,13.74,14.06,.012),245,1.2,-8),0),(c(s,11.86,12.46),-1.5),(c(s,14.0,14.7),-9)],.35,.27,1.14,-7,11.,1.95,(8.,6.)),
        lambda:(2,c(s,1.26,1.66,.05,.05),[(c(s,2.56,2.86,.03),0),(c(s,3.5,4.1),-1.5)],.3,.30,1.08,-8,11.,1.7,(7.8,6.2)),
        lambda:(3,c(s,9.86,10.4,.05,.02),[(c(s,10.415,10.8,.01),0),(c(s,11.38,11.78),-2),(c(s,12.55,12.95),-6)],.3,.24,1.12,-6,9.,1.95,(8.4,6.5)),
        lambda:(5,c(s,.2,.372,.03,.02),[(c(s,.374,.60,.01),0),(c(s,.42,.60),-2.5),(c(s,.50,1.15),-5)],.35,.34,1.04,-7,10.,1.6,(9,6.5))][k]()
    i=dose(vitesse(pris,v),.1)*db(gi); e=dose(tremble(vitesse(fade(suite(rend),0,o),v),graine,D,f),.1); b=np.zeros((N(d),2)); put(b,i,.03); t=.03+len(i)/SR+tenu; q=N(d)-N(t); put(b,fade(e[:q],0,.05) if len(e)>q else e,t)
    b=large(peak(peak(lp(hp(b,130),9500),260,.8,2.5),1500*v,1.5,-2.),.3); w=sg.oaconvolve(b,paroi(),axes=0)[:len(b)]
    h=fade(hp(isole(entier(FRAPPES+'Gong 2/hit_light1.mp3'),d=1.3),240)[:N(.6)],.002,.5); z=sg.oaconvolve(b.mean(1)[:,None]*np.ones((1,2)),h,axes=0)[:len(b)]
    return finish(b+dose(w,.1)*db(-9.5)+lp(dose(z,.1),2600)*db(-26),'souffle_bronze',-18.5,-3,fi=.0015,fo=.15,low=90)
