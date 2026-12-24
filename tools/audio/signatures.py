"""Sons signature retenus par le créateur : cloche B, ombre reconnue A ; en attente de son choix : lanterne A, réveil d'écho A.
Recettes d'origine, inchangées : le tirage aléatoire est figé, le rendu est identique au son écouté."""
from lib import *
from foule import crowd

# ───────── cloche du héros
def cloche():  # bronze ancien, epais, felee : bourdon Sol2 faux, tierce mineure, battements lents, dans le puits
    rng=np.random.default_rng(202); D=10.; p=196.
    r=np.array([.518,1,1.187,1.506,2.003,2.51,2.66,3.01,3.36,4.10,4.55,5.29,6.55,7.95,9.4,10.9]); a=np.array([.55,.62,.72,.24,1.1,.36,.42,.80,.26,.62,.22,.44,.28,.19,.12,.08]); t6=np.array([13,8.5,8,5,5.2,3.2,3,2.8,2.2,2,1.5,1.4,.95,.7,.5,.35])
    b=buf(D); b1=strike(p*r,a,t6,D,rng,split=1.15,contact=.0009,width=.5,imb=.55); put(b,b1,.02)
    k=60; hf=np.exp(rng.uniform(np.log(1500),np.log(6500),k)); put(b,strike(hf,.03*rng.uniform(.2,1,k),rng.uniform(.04,.35,k),1.2,rng,split=9,contact=.0004,width=.8),.02)
    nn=N(1.6); t=T(nn); cr=bp(noise(1.6,rng),1100,3600,1)*np.clip(np.sin(2*np.pi*p*2.003*t),0,1)**5*np.exp(-t/.22)*(1+.5*rnd(1.6,22,rng)); put(b,pan(fade(cr,.003,.2),.25),.022,.10)  # la felure gresille
    th=np.sin(2*np.pi*np.cumsum(np.r_[env([(0,120),(.06,72),(.5,62)],.5)])/SR)*env([(0,0),(.006,1),(.09,.4),(.5,0)],.5); put(b,th,.018,.38)
    put(b,strike(p*r*1.0,a*.10,t6*.5,3,rng,split=1,contact=.002),.42)                                      # le battant lourd retombe
    b=shelf(b,1500,3)
    s=halo([130.8,196,261.6,311.1],D,rng,.8,9)*.10
    x=rev(b,'puits',.42,.9,pre=.018,wlp=4200)+rev(b,'nef',.14,0,pre=.05,wlp=2200)+s
    return finish(x,'1_cloche_B',-14.5,-2.5,fi=.002,fo=2.6)

# ───────── lanterne
def flint(rng,g=1.):  # silex sur acier : raclement dentele + sonnerie breve de l'acier + etincelles
    d=.13; n=N(d); x=bp(noise(d,rng),1800,8500,1)*env([(0,0),(.012,.5),(.06,1),(.10,.3),(d,0)],d)*np.clip(.35+rnd(d,170,rng),0,1.4)
    b=buf(.6); put(b,fade(x,.002,.01),0,.30); put(b,strike([3150,4720,6380],[.05,.035,.02],[.09,.07,.05],.3,rng,split=20,contact=.0002),.052); put(b,grains(.5,220*np.exp(-T(N(.5))/.07),rng,lambda r:tick(r,(3500,9000),(.001,.004),2),lambda r:r.uniform(.02,.10)),.05); return b*g
def mkflame(roar=1,lap=1,hiss=1,crk=3.,rate=8,slow=.0):
    def fn(D,rng):
        fl=np.clip(.55+.5*rnd(D,rate,rng)+slow*rnd(D,.8,rng),.05,None); f2=np.clip(.35+.7*rnd(D,rate*1.7,rng),0,None)
        x=hp(lp(noise(D,rng,-4,ch=2),300),75)*fl[:,None]*.050*roar; x+=svf(noise(D,rng,-3,ch=2),420*2**(.9*rnd(D,rate,rng)),1.1,'bp')*(fl*f2)[:,None]*.075*lap; x+=bp(noise(D,rng,ch=2),2800,9000,1)*(fl**2)[:,None]*.0065*hiss
        x+=grains(D,crk,rng,lambda r:tick(r,(900,5200),(.002,.010),3),lambda r:min(.02+r.pareto(1.7)*.018,.06)); return x
    return fn

# ───────── ombre reconnue
def choir(notes,dur,e,rng,vow='a',v0='m',n=2,sc=(1.,1.12)):
    b=buf(dur)
    for f in notes:
        for k in range(n):
            c=lambda s:max(4,int(s*100)); q=f'{v0}.{c(.22)} o.{c(.25)} {vow}.{c(dur-.62)}'
            v=speak(q,[(0,f*.985),(.25,f),(dur,f*rng.uniform(.996,1.004))],rng,None,scale=rng.uniform(*sc)*(1 if f>220 else .9),breath=.55,oq=.72,tilt=1700,vib=(rng.uniform(.12,.25),rng.uniform(4.6,5.6),.4),coart=.16); v=v/np.sqrt((v**2).mean()); m=min(len(v),N(dur)); put(b,pan(v[:m]*e[:m]*(1+.1*rnd(dur,4,rng))[:m],rng.uniform(-.9,.9)),rng.uniform(0,.04),.05)
    return b/np.sqrt(len(notes)*n)*2
def reconnue():  # souffle -> poids -> la chaleur s'ouvre : cordes et choeur
    rng=np.random.default_rng(41); D=4.6; b=buf(D); dry=buf(D)
    put(dry,pan(inhale(rng,.62),-.1),.05,.10); e0=env([(0,0),(.55,.55),(.7,.25),(1.0,0)],1.05); put(b,strings(392,1.05,e0,rng,3,2600,.05,3,.05),0,.045)       # Sol nu, sul tasto
    put(dry,np.sin(2*np.pi*np.cumsum(env([(0,88),(.05,55),(.6,46)],.6))/SR)*env([(0,0),(.012,1),(.12,.5),(.6,0)],.6),.74,.30); put(dry,lp(noise(.2,rng),300)*np.exp(-T(N(.2))/.03)*np.minimum(T(N(.2))/.003,1),.74,.12)   # l'ombre prend du poids
    for i,(f,t0,g,br) in enumerate(((103.83,.76,.9,900),(155.56,.80,.8,1200),(261.63,.88,.75,1700),(392,.98,.8,2300),(311.13,1.12,.6,2000),(587.33,1.42,.34,2600))):
        d=D-t0; e=env([(0,0),(.55+.1*i,1),(1.6,.75),(2.6,.22),(d,0)],d); put(b,strings(f,d,e,rng,5 if f<200 else 6,br,.17,6),t0,.085*g)
    put(b,choir([196,261.63,392,523.25],D-1.0,env([(0,0),(.9,1),(1.6,.75),(2.5,.2),(D-1.,0)],D-1.0),rng,'a'),.95,.62)
    put(b,halo([1567.98,1174.66,783.99],D-1.2,rng,.35,3.6,3)*.05,1.25)
    x=rev(dry,'crypte',.12,1)+rev(b,'nef',.32,.85,pre=.02,wlp=5200)
    return finish(x,'4_ombre_reconnue_A',-15,-3,fo=1.1)

# ───────── réveil d'écho
def nr(x,g=.1): return x/np.sqrt((x**2).mean())*g
def cri(rng):  # marchand qui appelle
    return nr(speak('a.12 r.05 o.34 l.07 e.24 m.09 a.80',[(0,175),(.2,233),(.5,233),(.62,262),(.85,262),(1.0,220),(1.7,196)],rng,[(0,.5),(.2,1),(.9,1),(1.2,1.1),(1.7,0)],scale=.97,breath=.1,oq=.45,tilt=6000,vib=(.2,5.4,1.0),jitter=.01),1)
def rire(rng,f=400,k=6): return nr(speak(' '.join('h.05 a.08' for _ in range(k)),[(j*.13+.02*(j%2),f*(1.12-.035*j)*(1+.05*rng.normal())) for j in range(k)],rng,[(j*.13+d,g*(1-.1*j)) for j in range(k) for d,g in ((0,.12),(.08,1))],scale=1.36,breath=.35,oq=.55,tilt=5000,coart=.04),1)
def hammer(rng): return strike([1180,1890,2760,3900],[.3,.25,.15,.08],[.5,.35,.2,.1],.8,rng,split=6,contact=.0006)
def present(rng,dur):  # le present : vent fige, goutte dans la pierre
    x=wind(rng,dur,(240,620),.5)
    for t in (.28,.95): 
        k=N(.09); f=1150*(1+.9*(T(k)/.09)**2); put(x,pan(np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-T(k)/.016)*np.minimum(T(k)/.001,1),.35),t,.5)
    return rev(x,'crypte',.35,1)
def reveil():  # l'aspiration : l'air part dans la cloche, oreilles sous pression, puis la place du marche derriere un mur de siecles
    rng=np.random.default_rng(61); D=6.6; tc=1.62; b=buf(D); p=present(rng,tc+.6); cf=env([(0,14000),(.75,9000),(tc-.12,900),(tc+.05,150),(tc+.6,90)],tc+.6,'exp')
    put(b,svf(p,cf,.9)*env([(0,.0),(.12,1),(tc,1.2),(tc+.6,0)],tc+.6)[:,None],0,.55)
    ns=noise(tc,rng,-1,ch=2); e=np.exp(-(tc-T(N(tc)))/.36)*np.clip(T(N(tc))/.3,0,1); suck=svf(ns,env([(0,320),(tc*.7,900),(tc,3600)],tc,'exp'),1.5,'bp')*e[:,None]; k=N(.02); suck[-k:]*=np.linspace(1,0,k)[:,None]; put(b,suck,0,.36)
    rb=strike(196*np.array([1,2,2.4,3,4.1,5.3]),[.4,.6,.35,.3,.2,.1],[4,3,2.6,2,1.5,1],tc,rng,split=1.2,contact=.0006); rb=rev(rb,'nef',.5,.4)[::-1]*(np.clip(T(N(tc))/.4,0,1)*np.exp(-(tc-T(N(tc)))/.6))[:,None]; rb[-k:]*=np.linspace(1,0,k)[:,None]; put(b,rb,0,.85)
    d=1.8; put(b,np.sin(2*np.pi*np.cumsum(env([(0,120),(.18,52),(d,33)],d,'exp'))/SR)*env([(0,0),(.03,1),(.5,.45),(d,0)],d),tc,.42)
    dd=D-tc; c=crowd()[N(.6):N(.6+dd)]; c=nr(c); extra=buf(dd)
    for t in (1.55,2.05,2.95,3.45): put(extra,pan(hammer(rng).mean(1),.6),t,.035)
    put(extra,strike(261.6*np.array([.5,1,1.2,1.5,2,3,4.1]),np.array([.5,.7,.6,.3,.8,.4,.2])*.09,[7,6,5,4,4,2.5,1.5],dd-1.9,rng,split=1,contact=.001),1.9)
    put(extra,pan(cri(rng),-.45),2.0,.115); put(extra,pan(rire(rng,380),.7),3.35,.06); c=c+extra; c=svf(c,env([(0,140),(.5,190),(1.5,1000),(2.6,3600),(dd,1800)],dd,'exp'),.7)*env([(0,0),(.35,.25),(1.9,1),(3.4,1),(dd,.25)],dd)[:,None]
    c=rev(c,'nef',.42,.8,wlp=3000); put(b,c,tc,1.45)
    return finish(b,'6_reveil_d_echo_A',-16,-3,fi=.03,fo=1.3)
