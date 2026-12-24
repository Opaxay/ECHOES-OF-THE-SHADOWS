"""BANQUE D'EFFETS. Une fonction par son : (rng, k) -> onde, k = numéro de la prise. Voir livrer.py pour le rendu et l'encodage.
Règle commune : jamais un son électronique nu. Chaque effet = un poids, une matière, un frottement, un reste."""
from matieres import *
from signatures import flint, mkflame, choir
from prises import prise

SONS={}   # id -> (fonction, nombre de prises, réglages)
def son(id,n=1,**r):
    def f(fn): SONS[id]=(fn,n,r); return fn
    return f
E=lambda x,g:egal(x,g)

# ═════════ PAS ═════════ le héros est léger, ses bottes sont trop grandes
# une démarche n'est jamais régulière : à chaque prise son caractère (talon, pointe, semelle qui traîne, gravier, à plat)
ALLURE=[(1.,.40,.5,.8),(.62,.85,.8,.5),(.9,.25,1.6,1.),(1.05,.55,.3,2.),(.75,.75,1.2,.3),(1.1,.18,.7,1.3),(.7,.6,.4,.6),(.95,.7,1.4,1.6),(.8,.3,1.9,.4),(1.,.95,.6,1.)]     # talon, pointe, frottement, grains
@son('step_stone',10,cible=-22,fin=.08)
def pas_pierre(rng,k):
    ta,po,fr,gr=ALLURE[k]; x=vide(.5); g=rng.uniform(.050,.105); q=rng.uniform(.82,1.22)
    pose(x,E(masse(rng,104*q,.020,.16),.040*ta),.004); pose(x,E(corps(rng,*au_hasard(rng,rng.integers(7,14),220*q,2100*q,.016,.065),.16,.0015),.075*ta),.004); pose(x,E(souffle(rng,.09,420*q,2900*q,.0012,.011),.055*rng.uniform(.6,1.2)),.004)
    pose(x,E(PIERRE(rng,.55,8),.075*po),g); pose(x,E(souffle(rng,.09,300,1800*q,.003,.016),.05*po),g); pose(x,E(masse(rng,128*q,.014,.1),.02*po),g)
    pose(x,E(frotte(rng,rng.uniform(.09,.17),900*q,3900*q,75),.017*fr),g-.012); pose(x,grain(rng,.36,95*gr*np.exp(-T(N(.36))/.08),(900,3600),(.0015,.006),.02,.09),.015); return x
@son('step_wood',10,cible=-22,fin=.08)
def pas_bois(rng,k):
    ta,po,fr,gr=ALLURE[k]; x=vide(.62); f=[168,141,189,157,176,133,162,199,149,181][k]; g=rng.uniform(.052,.115); c=rng.uniform(.35,1.15)
    pose(x,E(masse(rng,90*rng.uniform(.85,1.15),.032,.22,.5),.050*ta),.004); pose(x,E(bois(rng,f*1.15,rng.uniform(.055,.1),.0018,.45,c),.085*ta),.004); pose(x,E(souffle(rng,.09,300,2400,.0015,.013),.045),.004)
    pose(x,E(bois(rng,f*rng.uniform(1.05,1.35),.05,.003,.3,.8),.070*po),g); pose(x,E(frotte(rng,.13,500,2600,60),.014*fr),g-.03)
    if k in (2,7): pose(x,E(cuir(rng,.26,(290,520,810)),.012),.10)          # une lame du plancher se plaint
    return x
@son('step_dirt',8,cible=-22,fin=.08)
def pas_vase(rng,k):
    ta,po,fr,gr=ALLURE[k]; x=vide(.62); d=rng.uniform(.14,.28); q=rng.uniform(.75,1.3)
    pose(x,E(masse(rng,74*q,.04,.25,.4),.075*ta),.004); pose(x,E(souffle(rng,.16,90,650*q,.006,.03,-3),.075),.004)
    # la vase se referme puis lâche la semelle
    n=noise(d,rng,-2); s=svf(n,env([(0,850*q),(d*.5,330*q),(d,1250*q)],d,'exp'),3.2,'bp')*env([(0,.5),(d*.3,.55),(d*.78,.35),(d*.92,1),(d,0)],d)*np.clip(.6+.7*rnd(d,48,rng),0,None)
    pose(x,E(s,.062*(.4+po)),.012); pose(x,E(lp(bulles(rng,.24,70*gr*np.exp(-T(N(.24))/.09)+1,(420,1500),.10,.4,(.1,.3)),1500),.024),.03); pose(x,grain(rng,.3,40*fr,(500,2100),(.002,.007),.012,.05),.03)
    pose(x,E(prise(f'25-cc0-mud-sfx/25-CC0-mud-sfx/mud_{[1,5,9,12,16,20,22,24][k]:02d}.ogg',0,.3,120,4200,.9*q**.3,o=.12),.040),.0); return x
@son('step_water',6,cible=-21)
def pas_eau(rng,k):
    x=vide(.9); pose(x,E(masse(rng,88,.03,.2,.5),.045),.004); pose(x,E(souffle(rng,.2,160,1500,.004,.035,-2),.07),.004)
    pose(x,E(gerbe(rng,.5,env([(0,0),(.018,1),(.09,.42),(.24,.1),(.5,0)],.5),600,5200),.05),.006)
    pose(x,E(bulles(rng,.5,90*np.exp(-T(N(.5))/.10)+6,(420,2100),.11,.5),.06),.03)
    r=rng.uniform(.13,.19); pose(x,E(gerbe(rng,.34,env([(0,0),(.09,1),(.34,0)],.34),350,2600),.026),r)       # le pied ressort, l'eau revient
    for _ in range([0,2,0,1,0,2][k]): pose(x,bulle(rng,rng.uniform(900,1900),rng.uniform(.2,.6),.007),rng.uniform(.26,.5),rng.uniform(.02,.04))
    return x
@son('step_cloth',8,cible=-24,fin=.1)
def pas_drap(rng,k):
    ta,po,fr,gr=ALLURE[k]; q=rng.uniform(.8,1.25); x=vide(.6); pose(x,E(masse(rng,80*q,.03,.2,.3),.05*ta),.004); pose(x,E(lp(souffle(rng,.15,70,600*q,.006,.028,-3),700),.07),.004); pose(x,E(lp(souffle(rng,.12,90,700*q,.006,.02,-3),800),.05*po),rng.uniform(.06,.1))
    a,b=[(.72,1.55),(3.62,4.05),(4.05,4.62),(5.28,5.62),(6.62,7.05),(7.2,7.75)][k%6]; pose(x,E(prise('fabric-rustling/rustling.ogg',a,min(b,a+.4),260,8000,.8 if k>5 else .95,i=.01,o=.15),.018*fr),.02)
    pose(x,E(etoffe(rng,.34,env([(0,0),(.05,1),(.16,.45),(.34,0)],.34),180,1700,14),.045),.0)
    return x
@son('step_shadow',6,coupe=True,cible=-22)
def pas_ombre(rng,k):
    # aucun choc : le pied s'enfonce dans du velours, et l'ombre rend une note, à peine (degrés de Do mineur)
    d=1.25; x=vide(d); f=[98,130.81,116.54,155.56,98,87.31][k]; t=T(N(d))
    a=E(etoffe(rng,.42,None,120,900,8,.3),.05)[::-1]; pose(x,a,0); pose(x,E(lp(noise(.3,rng,-3),260)*coup(N(.3),.02,.05),.06),.03)
    c=sum(g*np.sin(2*np.pi*f*h*(1+.0009*s)*t+rng.uniform(0,6)) for h,g in ((1,1),(2,.34),(3,.16),(4.02,.07)) for s in (-1,1)); pose(x,E(c*(1-np.exp(-t/.055))**2*np.exp(-t/.24),.050),.03)
    n=svf(noise(d,rng,-1),f*4,9,'bp')*(1-np.exp(-t/.08))*np.exp(-t/.2); pose(x,E(n,.020),.02); return x
@son('cape',8,cible=-26,fin=.12)
def cape(rng,k):
    d=rng.uniform(.34,.6); u=rng.uniform(.12,.45); a,b=[(.72,1.55),(3.62,4.05),(4.05,4.62),(5.28,5.62),(6.62,7.05),(7.2,7.75),(1.0,1.5),(4.3,4.62)][k]
    x=vide(d); pose(x,E(souffle(rng,.09,170,1400,.002,.018,-2),.045),.001); pose(x,E(etoffe(rng,d,env([(0,.4),(d*u,1),(d,0)],d),200*rng.uniform(.8,1.2),rng.uniform(1200,2100),rng.uniform(7,13),.55),.1),0); pose(x,E(prise('fabric-rustling/rustling.ogg',a,b,240,8000,rng.uniform(.75,1.05),i=.008,o=.12),.055),0); return x

# ═════════ LANTERNE ═════════
CAN=np.array([318,512,790,1185,1730,2460,3390])      # le fer-blanc de la lanterne A
def anse(rng,g=1.): return corps(rng,[1240,1985,3050],[.05,.04,.02],[.3,.2,.12],.5,.0006,.03,split=6)*g
def flamme(rng,d,roar=1,lap=1.1,crk=5,rate=7.5): return mkflame(roar,lap,1,crk,rate)(d,rng).mean(1)*np.sqrt(2)
@son('lantern_light',2,cible=-19,fin=.5)
def allumer(rng,k):
    x=vide(2.7); t=.003
    if k==0: pose(x,flint(rng,.55),t); t+=.40
    pose(x,flint(rng,.9),t); t+=.10; pose(x,whoomp(rng,92,.9,1.1),t,.55)
    pose(x,flamme(rng,2.7-t)*env([(0,0),(.12,1.7),(.6,1),(1.1,.8),(2.7-t,0)],2.7-t),t); return piece(x)
@son('lantern_put',3,cible=-20,fin=.2)
def poser_lanterne(rng,k):
    x=vide(1.1); t=.006; c=CAN*rng.uniform(.985,1.015)
    pose(x,corps(rng,c,np.array([.5,.6,.5,.4,.3,.2,.12])*.42,[.22,.42,.36,.30,.24,.17,.1],1.,.0008,.01,split=5),t); pose(x,corps(rng,c*1.004,np.ones(7)*.06,np.full(7,.2),.6,.0009,.01),t+rng.uniform(.06,.09))
    pose(x,stone_step(rng,.35,.5,.25,95),t,.30); pose(x,corps(rng,[2210,3480,5120],[.07,.05,.03],[.25,.18,.1],.6,.0003),t+.012); pose(x,anse(rng),t+rng.uniform(.16,.24))
    pose(x,flamme(rng,.9,.8,1.5,2)*env([(0,1.3),(.1,.4),(.25,1),(.9,0)],.9),t); return piece(x)
@son('lantern_take',3,cible=-21,fin=.15)
def reprendre(rng,k):
    x=vide(.95); pose(x,E(plainte(rng,.26,[(0,45),(.26,95)],(860,1630,2480),12),.016),.03); pose(x,anse(rng,1.1),.012); pose(x,E(frotte(rng,.09,700,3600,90),.02),.05)
    pose(x,corps(rng,CAN,np.array([.5,.6,.5,.4,.3,.2,.12])*.10,np.full(7,.2),.5,.0014),.11); pose(x,E(etoffe(rng,.4),.022),.08)
    pose(x,flamme(rng,.8,1.2,1.9,1,11)*env([(0,0),(.1,1.5),(.3,.8),(.8,0)],.8),.12,1.2); return piece(x)
@son('lantern_veil',3,cible=-22,fin=.12)
def voiler(rng,k):
    x=vide(.85); e=env([(0,.35),(.10,1),(.24,.5),(.34,.8),(.6,.15),(.8,0)],.8); pose(x,E(souffle(rng,.09,160,1500,.002,.014,-2),.055),.002); pose(x,E(etoffe(rng,.8,e,130,1500,10),.08),.0)
    f=flamme(rng,.8,1.6,1.8,0,13); pose(x,E(svf(f,env([(0,5000),(.22,500),(.8,150)],.8,'exp'),.8),.05)*env([(0,.6),(.15,1.2),(.4,.4),(.8,0)],.8),.02)
    pose(x,E(masse(rng,92,.05,.3,.3),.035),.22); return x
@son('lantern_snuff',2,cible=-13,stereo=True,fin=.25,plafond=-1.5)
def tuer(rng,k):
    """L'éteignoir de bronze s'abat sur la lanterne. L'air est arraché, la flamme hurle dans la cloche, puis plus rien. Un reste de braise."""
    D=3.4; b=buf(D); t0=.004
    # 1. le choc : bronze énorme sur dalle, la tôle qui plie dessous, le verre
    br=np.array([71,112,167,238,331,446,602,811,1090,1480,2010,2730]); y=strike(br*rng.uniform(.98,1.02),[1,.95,.9,.8,.7,.6,.5,.42,.34,.26,.18,.12],[1.4,1.6,1.3,1.1,.9,.75,.6,.45,.34,.26,.2,.14],D,rng,split=4,contact=.0011,width=.5); put(b,E2(y,.42),t0)
    put(b,E2(stone_step(rng,1.5,1.2,1.3,54),.40),t0-.001); put(b,pan(E(corps(rng,CAN*.94,[.9,1,.9,.7,.6,.5,.4],[.10,.16,.14,.11,.09,.07,.05],.5,.0005,.06,split=30),.20),.15),t0+.004)
    v=grains(.6,900*np.exp(-T(N(.6))/.055),rng,lambda r:tick(r,(2300,8200),(.004,.05),4),lambda r:min(.05+r.pareto(1.8)*.05,.5)); put(b,E2(v,.13),t0+.008)
    # 2. l'air aspiré sous la cloche : tout s'engouffre vers le grave
    d=.62; n=noise(d,rng,-.5,ch=2); a=svf(n,env([(0,6500),(.10,2600),(.34,520),(d,95)],d,'exp'),2.6,'bp')*env([(0,0),(.03,1),(.22,.9),(.5,.55),(d,0)],d)[:,None]; put(b,E2(a,.26),t0+.02)
    # 3. la flamme a presque une voix : expirée, qui se casse, et la cavité qui sonne autour
    v=speak('h.04 a.16 O.14 u.18',[(0,470),(.10,430),(.24,235),(.40,120),(.55,88)],rng,[(0,.2),(.05,1),(.22,.8),(.45,.25),(.52,0)],scale=1.12,whisper=.55,breath=.9,oq=.8,tilt=2400,jitter=.05,shimmer=.3,coart=.05)
    v=v+.8*resbank(np.r_[v],np.array([112.,167,238,331]),[.3,.25,.2,.2],[1,.8,.6,.5]); put(b,pan(E(v,.15),-.08),t0+.015)
    # 4. coupé net : la cloche est posée, plus d'air
    g=np.ones(len(b)); c=N(.60+.05*k); w=N(.022); g[c:c+w]=(1+np.cos(np.pi*np.arange(w)/w))/2; g[c+w:]=0; b=b*g[:,None]
    # 5. après le silence : la mèche qui grésille et s'éteint, une goutte de verre
    h=1.05; z=E(bp(noise(h,rng,0),1800,6800,1)*np.clip(.4+.8*rnd(h,26,rng),0,None)*env([(0,0),(.05,1),(.35,.4),(h,0)],h),.016)+grain(rng,h,26*np.exp(-T(N(h))/.3),(1200,4200),(.001,.006),.012,.05); put(b,pan(z,.1),1.42)
    put(b,pan(tick(rng,(2600,3600),(.03,.06),4),.35),2.05+.2*k,.022); return b
def E2(x,g):
    m=x.mean(1); k=N(.03); return x*(g/np.sqrt(np.convolve(m**2,np.ones(k)/k,'same').max()+1e-12))

# ═════════ OBJETS ═════════ la matière d'abord : cuir, bois, métal, terre, tissu
def matiere(rng,m,force=1.,k=0):
    """l'objet touche la dalle : d'aplomb (k=0), sur un bord puis l'autre (1), lâché d'un rien trop haut (2)"""
    x=vide(1.3); a=[1,.62,1.][k%3]; b=[1,1.9,1.35][k%3]; q=rng.uniform(.9,1.12); w=E(masse(rng,q*{'cuir':88,'bois':104,'metal':112,'terre':98,'tissu':78}[m],.03,.22,.5),.05*[1,.8,1.35][k%3])
    if m=='cuir':
        pose(x,w,0,1.2); pose(x,E(souffle(rng,.16,110,900*q,.002,.026,-2),.085*a),0); pose(x,E(corps(rng,np.array([172,263,402,640])*q,[1,.7,.4,.2],[.06,.05,.035,.02],.3,.003),.05),0); pose(x,E(cuir(rng,.2),.012*b),.03)
        if k%3: pose(x,E(corps(rng,np.array([190,290,440])*q,[1,.6,.3],[.05,.04,.03],.3,.003),.05*(b-.9)),rng.uniform(.09,.16))
    if m=='bois':
        f=q*rng.uniform(300,380); pose(x,w,0); pose(x,E(bois(rng,f,rng.uniform(.07,.1),.0014,.5),.085*a),0); pose(x,E(PIERRE(rng),.032),0); pose(x,E(souffle(rng,.06,500,3200,.001,.007),.030),0); t=0
        for _ in range([2,3,1][k%3]): t+=rng.uniform(.04,.085); pose(x,E(bois(rng,f*rng.uniform(1.02,1.4),.06,.0018,.4),.085*rng.uniform(.25,.5)*b**.6),t)      # quatre pieds ne touchent jamais ensemble
    if m=='metal':
        f=q*rng.uniform(300,350); pose(x,w,0); pose(x,E(metal(rng,f,.42,.0009,1.2,.88),.08*a),0); pose(x,E(PIERRE(rng),.03),0); t=rng.uniform(.05,.12)
        for _ in range([1,3,2][k%3]): pose(x,E(metal(rng,f*rng.uniform(1.,1.08),.25,.0012,.8,.85),.028*b),t); t+=rng.uniform(.05,.09)
        u=rng.uniform(.13,.24)
        for z in range(3): pose(x,E(corps(rng,[870,1210,1690,2350,3180],[.6,.8,1,.8,.5],[.07,.06,.05,.04,.03],.3,.0007,.06,split=25),.016*.6**z),u); u+=.05*.7**z   # l'anse retombe et tressaute
    if m=='terre':
        f=rng.uniform(400,520); pose(x,w,0); pose(x,E(terre(rng,f,rng.uniform(.09,.15),.0011),.085*a),0); pose(x,E(PIERRE(rng),.030),0); pose(x,E(souffle(rng,.06,700,3800,.0008,.006),.028),0); u=rng.uniform(.05,.1)
        for z in range([2,5,3][k%3]): pose(x,E(terre(rng,f*rng.uniform(.96,1.05),.08,.0016),.085*.34*b**.6*.66**z),u); u+=rng.uniform(.045,.07)*.82**z       # il tourne un peu sur son pied
    if m=='tissu':
        d=rng.uniform(.38,.6); pose(x,w,.002,.9); pose(x,E(etoffe(rng,d,env([(0,.4),(.05,1),(.2,.4),(d,0)],d),140,1500*q,9),.08*a),0); pose(x,E(lp(souffle(rng,.2,60,500,.005,.04,-3),600),.05),.002)
        if k%3: pose(x,E(etoffe(rng,.3,None,170,1700,14),.034*b),rng.uniform(.1,.2))
    return x*force
def main(rng,m,d,e):
    """la main qui saisit et fait glisser"""
    a,b,g={'cuir':(300,1700,38),'bois':(380,2400,65),'metal':(900,4600,110),'terre':(500,2700,85),'tissu':(260,1900,24)}[m]; return etoffe(rng,d,e,200,1700,12) if m=='tissu' else frotte(rng,d,a,b,g,e)
COR={'cuir':lambda r:corps(r,[190,310,520],[1,.6,.3],[.05,.04,.02],.3,.003),'bois':lambda r:bois(r,r.uniform(330,420),.055,.002,.4),'metal':lambda r:metal(r,r.uniform(340,420),.3,.0014,.9,.82),'terre':lambda r:terre(r,r.uniform(470,560),.07,.002),'tissu':lambda r:lp(souffle(r,.15,90,700,.008,.03,-2),800)}
for m in COR:
    @son(f'item_put_{m}',3,cible=-21,fin=.1,coupe=True)
    def _put(rng,k,m=m): return piece(matiere(rng,m,1.,k),.07)
    @son(f'item_take_{m}',3,cible=-23,fin=.12,coupe=True)
    def _take(rng,k,m=m):
        # les doigts touchent, l'objet quitte sa place, l'étoffe du sac se referme dessus
        x=vide(1.05); pose(x,E(souffle(rng,.06,220,2000,.0012,.008,-1.5),.036),.002); pose(x,E(COR[m](rng),.055),[.003,.03,.05][k]); pose(x,E(main(rng,m,.16,env([(0,.4),(.07,1),(.16,0)],.16)),.04),.004)
        if m=='metal': pose(x,anse(rng,.5),rng.uniform(.08,.14))
        pose(x,E(etoffe(rng,.4,env([(0,.3),(.14,1),(.4,0)],.4)),.036),rng.uniform(.09,.15)); t=rng.uniform(.24,.32); pose(x,E(souffle(rng,.12,100,700,.004,.022,-2),.045),t); pose(x,E(COR[m](rng),.014),t+.01); return x
    @son(f'item_rotate_{m}',4,cible=-25,fin=.08,coupe=True)
    def _rot(rng,k,m=m):
        # un cran : la prise, le quart de tour qui racle, l'arrêt
        d=rng.uniform(.09,.17); x=vide(.7); pose(x,E(souffle(rng,.05,260,2400,.001,.007,-1.5),.030),.002); pose(x,E(COR[m](rng),.022*rng.uniform(.6,1.3)),.003)
        pose(x,E(main(rng,m,d,env([(0,.5),(d*rng.uniform(.4,.7),1),(d,0)],d)),.055*rng.uniform(.6,1.2)),.004); pose(x,E(COR[m](rng),.044*rng.uniform(.7,1.2)),d*rng.uniform(.75,1.)); return x
    @son(f'item_flip_{m}',3,cible=-22,fin=.1,coupe=True)
    def _flip(rng,k,m=m):
        x=vide(1.25); t=rng.uniform(.17,.24); pose(x,E(souffle(rng,.06,240,2200,.0012,.008,-1.5),.040),.002); pose(x,E(COR[m](rng),.03),.003); pose(x,E(main(rng,m,.2,env([(0,.4),(.12,1),(.2,0)],.2)),.04),.004)
        pose(x,E(etoffe(rng,.25,None,200,1300),.018),.03); pose(x,matiere(rng,m,.8,k),t); return piece(x,.06)
@son('bag_full',3,cible=-22,fin=.12)
def sac_plein(rng,k):
    # l'objet pousse, le cuir se tend, rien n'entre ; il retombe dans la main
    x=vide(.9); t=rng.uniform(.27,.34); pose(x,E(souffle(rng,.09,180,1500,.0015,.012,-2),.050),.002); pose(x,E(cuir(rng,.36,np.array([410,730,1180])*rng.uniform(.8,1.15)),.05),.004); pose(x,E(etoffe(rng,.3,None,160,1000,12),.028),.02)
    pose(x,E(masse(rng,84,.04,.25,.3),.06),t); pose(x,E(souffle(rng,.15,100,750,.004,.026,-2),.06),t); pose(x,E(corps(rng,[980,1560,2330],[1,.6,.4],[.09,.07,.05],.3,.0009,split=10),.016),t+.015); return x      # la boucle du rabat cogne

# ═════════ CARNET ═════════
@son('journal_open',2,cible=-22,fin=.15)
def ouvrir_carnet(rng,k):
    x=vide(1.05); pose(x,E(souffle(rng,.08,220,1900,.0012,.010,-1.5),.034),.002); pose(x,E(masse(rng,120,.016,.12,.3),.022),.002); pose(x,E(cuir(rng,.26,(360,610,980)),.034),0); d=.62; pose(x,E(papier(rng,d,env([(0,0),(.12,.5),(.3,1),(.42,.5),(d,0)],d),.8,.9),.05),.12)
    for t in (.40,.455,.53): pose(x,E(lp(souffle(rng,.1,180,1700,.002,.012,-2),1900),.030*rng.uniform(.5,1.)),t+rng.uniform(-.01,.01))
    pose(x,E(masse(rng,96,.03,.2,.3),.045),.56); pose(x,E(souffle(rng,.12,130,1000,.003,.02,-2),.05),.56); return x
@son('journal_page',4,cible=-24,fin=.14)
def page(rng,k):
    d=rng.uniform(.46,.6); x=vide(d+.28); pose(x,E(souffle(rng,.05,600,4200,.0008,.006,-1),.030),.002); pose(x,E(papier(rng,d,env([(0,0),(.04,.7),(.12,.35),(d*.62,1),(d*.8,.4),(d,0)],d),1.,1.),.06),0)
    pose(x,E(souffle(rng,.12,260,2300,.003,.016,-2),.040),d*.80); return x
@son('journal_sketch',3,cible=-27,fin=.1)
def plume(rng,k):
    # traits de plume : attaque vive, frottement qui suit la vitesse de la main, le papier résonne dessous
    D=2.1; x=vide(D); t=.02
    while t<D-.3:
        L=rng.choice([.07,.11,.17,.30],p=[.3,.35,.25,.1])*rng.uniform(.8,1.25); v=env([(0,.2),(L*rng.uniform(.3,.6),1),(L,.15)],L); n=noise(L,rng,-.5)
        s=svf(n,2300*(.6+.7*v)*rng.uniform(.85,1.15),1.3,'bp')*np.clip(.5+.7*rnd(L,130,rng),0,None)+.6*svf(n,rng.uniform(480,720),4,'bp'); pose(x,fade(s*v**1.3,.004,.012),t,rng.uniform(.4,1)*.1)
        if rng.random()<.6: pose(x,tick(rng,(1100,2600),(.003,.006),3),t,.03)
        t+=L+rng.choice([.03,.06,.16],p=[.5,.35,.15])*rng.uniform(.7,1.4)
    return x

# ═════════ CROYANCE ═════════ même harmonie que l'ombre reconnue (4_A) : Sol tenu, La b dessous
def chaleur(notes,d,e,rng,n=4,br=1500,vib=.12): return sum(strings(f,d,e,rng,n,br*(1 if f>200 else .7),vib,6)*g for f,g in notes)
@son('belief_rise',2,cible=-23,stereo=True,fin=.6)
def monte(rng,k):
    # quelqu'un regarde le mur et retient son souffle ; la note reste en suspens
    D=3.4; b=buf(D); e=env([(0,0),(1.5,.6),(2.3,1),(2.7,.75),(D,0)],D); put(b,chaleur(((196,1),(392,.55),([293.66,311.13][k],.35)),D,e,rng,3,1500,.05),0,.085)
    put(b,pan(inhale(rng,1.7,1,1.08),.1),.25,.035); f=svf(noise(D,rng,-1,ch=2),env([(0,220),(2.3,820),(D,300)],D),2.2,'bp')*(e*(.6+.4*rnd(D,6,rng)))[:,None]; put(b,f,0,.030); return rev(b,'nef',.30,.9,pre=.02,wlp=3600)
@son('belief_break',2,cible=-20,stereo=True,fin=.4)
def brise(rng,k):
    # le souffle retenu s'échappe, l'accord glisse et se défait, l'ombre retombe en poussière
    D=2.7; b=buf(D); e=env([(0,0),(.03,1),(.5,.55),(1.5,0),(D,0)],D); gl=lambda f,s:f*2**(s*np.clip(T(N(D))/1.3,0,1)**1.4/12)
    for f,s,g in ((392,-1.6,.6),(196,-2.4,.9),(207.65,-3.3,.7),(103.83,-1.2,.8)): put(b,strings(gl(f,s),D,e,rng,3,1300,.07,9,.06),0,.075*g)
    d=.95; put(b,pan(E(sum(svf(noise(d,rng,-.5),env([(0,a),(d,c)],d)*(1+.03*rnd(d,9,rng)),q,'bp')*g for a,c,q,g in ((900,420,3.5,1),(1900,1150,4,.6),(3000,2500,5,.3)))*env([(0,0),(.05,1),(.35,.55),(d,0)],d),.045),.05),.02)
    put(b,st(E(lp(souffle(rng,.3,60,420,.004,.05,-3),500),.08)),.0); put(b,grains(1.6,env([(0,150),(.2,110),(.8,26),(1.6,0)],1.6),rng,lambda r:tick(r,(700,3200),(.002,.010),3),lambda r:min(.012+r.pareto(2)*.022,.10)),.03,.9)
    return rev(b,'nef',.22,.95,pre=.015,wlp=3000)
@son('shadow_solid',2,cible=-18,stereo=True,fin=.6)
def solide(rng,k):
    # petite soeur de l'ombre reconnue, pour les fois suivantes : inspiration brève, le poids, la chaleur, sans le choeur
    D=2.9; b=buf(D); s=buf(D); put(s,pan(inhale(rng,.34),-.1),0,.075); t=.33
    put(s,np.sin(2*np.pi*np.cumsum(env([(0,92),(.05,55),(.6,44)],.6))/SR)*env([(0,0),(.010,1),(.13,.5),(.6,0)],.6),t,.36); put(s,st(E(lp(souffle(rng,.25,70,700,.003,.035,-3),750),.10)),t)
    put(s,E2(grains(.5,300*np.exp(-T(N(.5))/.07),rng,lambda r:tick(r,(500,2400),(.003,.014),3),lambda r:min(r.pareto(2)*.05,.25)),.022),t+.01)
    for f,g,dt in ((103.83,1,.02),(155.56,.8,.06),(261.63 if k==0 else 233.08,.7,.10),(392,.75,.14)): d=D-t-dt; put(b,strings(f,d,env([(0,0),(.30,1),(.9,.6),(1.7,.15),(d,0)],d),rng,4,1500 if f>200 else 900,.13,6),t+dt,.085*g)
    return rev(s,'crypte',.14,1)+rev(b,'nef',.28,.9,pre=.02,wlp=4200)

# ═════════ ÉCHO (retour) ═════════
@son('echo_out',1,cible=-18,stereo=True,fin=.8)
def fin_echo(rng,k):
    # la place du marché s'enfonce sous l'eau, une dernière cloche faussée, puis l'air du présent revient d'un coup dans les oreilles
    from signatures import crowd,nr
    D=4.6; b=buf(D); t1=1.55; c=nr(crowd()[N(3.):N(3.+t1+.3)]); d=len(c)/SR; c=svf(c,env([(0,3000),(.5,1300),(t1,140),(d,90)],d,'exp'),.8)*env([(0,0),(.12,1),(t1*.8,.7),(d,0)],d)[:,None]; put(b,rev(c,'nef',.45,.8,wlp=2600),0,1.2)
    y=strike(196*np.array([.518,1,1.187,1.506,2.003,2.66,3.01,4.1]),[.55,.62,.72,.24,.9,.4,.6,.35],[5,4,4,3,2.6,2,1.6,1.1],2.6,rng,split=1.3,contact=.002); q=np.arange(len(y)); r=np.cumsum(env([(0,1),(.5,.985),(2.6,.86)],2.6)); from scipy.ndimage import map_coordinates
    y=np.stack([map_coordinates(y[:,i],[r],order=3) for i in (0,1)],1); put(b,rev(lp(y,2400),'nef',.5,.5),.05,.34)
    s=.62; n=noise(s,rng,-1,ch=2); e=np.exp(-(s-T(N(s)))/.16); w=N(.012); e[-w:]*=np.linspace(1,0,w); put(b,E2(svf(n,env([(0,240),(s,2600)],s,'exp'),1.5,'bp')*e[:,None],.075),t1-s+.25)
    put(b,E2(st(lp(masse(rng,60,.11,.6,.6),200)),.17),t1+.25); a=wind(rng,D-t1-.25,(240,620),.5)*env([(0,0),(.02,1.3),(.5,.8),(D-t1-.25,0)],D-t1-.25)[:,None]; put(b,rev(a,'crypte',.3,1),t1+.25,.22)
    for q in (.62,1.5): put(b,pan(bulle(rng,rng.uniform(900,1300),.5),.35),t1+.25+q,.05)
    return b

# ═════════ LE MONDE ═════════
@son('knock',6,cible=-23,fin=.1)
def coup_porte(rng,k):
    # une seule phalange d'enfant sur une porte épaisse : peu de poids, beaucoup de creux derrière. Un son = un coup, au niveau d'en faire la phrase
    x=vide(.8); v=[1,.9,1.05,.8,.95,.7][k]; f=[208,214,203,211,206,217][k]
    pose(x,E(corps(rng,[62,96,131],[.7,1,.6],[.20,.17,.12],.6,.004),.050*v),.004); pose(x,E(bois(rng,f,.075,.0013,.5,.7),.085),.004); pose(x,E(souffle(rng,.05,500,2600,.0008,.005),.030*v),.004)
    pose(x,E(corps(rng,[1430,2210],[1,.6],[.05,.04],.2,.001,split=12),.0065),.028); return piece(x,.13)                                                          # le loquet frémit
@son('splash',2,cible=-15,stereo=True,fin=.4)
def plouf(rng,k):
    D=3.2; b=buf(D); put(b,st(E(masse(rng,70,.09,.5,1.),.20)),.004); put(b,E2(bp(noise(.5,rng,-2.5,ch=2),70,900,1)*coup(N(.5),.006,.09)[:,None],.20),.004)
    e=env([(0,0),(.025,1),(.16,.55),(.5,.16),(1.3,0)],1.3); put(b,np.stack([gerbe(rng,1.3,e,450,7000) for _ in (0,1)],1),.01,.10)
    put(b,pan(bulle(rng,118,.9,.10),-.1),.13,.38); put(b,pan(bulle(rng,171,.7,.07),.15),.15,.22)                                                                                  # la poche d'air se referme : ploc énorme
    for i in range(3): put(b,pan(bulles(rng,2.,env([(0,40),(.2,260),(.7,90),(2.,3)],2.),(260,2300),.08,.35,(.05,.3))*env([(0,1),(.5,.7),(1.4,.25),(2.,0)],2.),[-.6,0,.6][i]),.12,.24)
    for q in (-.5,.5): put(b,pan(svf(noise(2.2,rng,-2),520*2**(.8*rnd(2.2,13,rng)),1.2,'bp')*np.clip(.45+.7*rnd(2.2,19,rng),0,None)*env([(0,0),(.1,1),(.6,.5),(2.2,0)],2.2),q),.1,.055)
    put(b,np.stack([gerbe(rng,1.6,env([(0,0),(.5,1),(1.6,0)],1.6),250,1700) for _ in (0,1)],1),.7,.035); return b
@son('drip',8,cible=-27,fin=.05)
def goutte(rng,k):
    x=vide(.7)
    if k<5:   # dans l'eau : le choc, puis la bulle qui chante
        f=[620,840,1080,740,1310][k]; pose(x,E(souffle(rng,.03,1200,5000,.0004,.002),.018),.003); pose(x,bulle(rng,f,rng.uniform(.10,.30),.017),.010,.16); pose(x,bulle(rng,f*rng.uniform(1.5,2.1),.2,.007),.022+rng.uniform(0,.02),.05); pose(x,masse(rng,160,.012,.08),.004,.05)
    else:     # sur la pierre mouillée : un claquement mat, deux gouttelettes
        pose(x,E(PIERRE(rng,1.5,9),.05),.003); pose(x,E(souffle(rng,.05,900,5200,.0005,.005),.06),.003)
        for _ in range(3): pose(x,tick(rng,(1500,4200),(.002,.007),3),rng.uniform(.015,.09),.045)
    return piece(x,.2)
@son('wheel',1,cible=-17,stereo=True,fin=.5)
def roue(rng,k):
    # une roue de bois plus grande qu'un homme, bloquée depuis mille ans : elle résiste, hurle, puis cède cran après cran
    D=4.6; b=buf(D); put(b,pan(E(grince(rng,1.3,[(0,8),(.5,17),(1.0,64),(1.3,30)],(148,236,371,590)),.13),-.15),.0); put(b,pan(E(grince(rng,2.6,[(0,22),(.5,48),(.9,20),(1.5,55),(2.,24),(2.6,14)],(172,281,455,760,1180)),.10),.1),1.15)
    t=1.05; i=0
    while t<D-.8:
        put(b,E2(stone_step(rng,.9,.7,.25,66),.13*(1 if i%2 else .8)),t); put(b,pan(E(bois(rng,rng.uniform(118,150),.17,.0026,.8,1.2),.15),rng.uniform(-.3,.3)),t+.004); put(b,pan(E(metal(rng,rng.uniform(210,240),.5,.0014,1.,.78),.030),.25),t+.018); t+=.50*rng.uniform(.9,1.12); i+=1
    w=np.stack([gerbe(rng,D-1.1,env([(0,0),(.6,1),(2.6,.9),(D-1.1,0)],D-1.1),220,2600) for _ in (0,1)],1); put(b,w,1.1,.055); put(b,pan(bulles(rng,D-1.2,60,(220,1500),.1,.5),-.3),1.2,.22); return b
def maillons(rng,D,rate,g=1.,f=(420,1500)):
    """chaîne : cliquetis serré, chaque maillon mat et faux, un raclement continu dessous"""
    b=buf(D); r=np.broadcast_to(rate,N(D)); e=r/r.max()
    for h in np.nonzero(rng.random(N(D))<r*1.9/SR)[0]:
        q=np.exp(rng.uniform(np.log(f[0]),np.log(f[1]))); c=corps(rng,q*np.array([1,1.37,1.62,2.13,2.41,3.3,4.6,6.1]),[.7,.6,.9,.6,.6,.45,.3,.2],np.array([.055,.05,.05,.04,.04,.03,.02,.015])*rng.uniform(.6,1.8),.25,.0007,.06,split=40)
        pose_c=vide(.25); pose(pose_c,E(c,.05),0); pose(pose_c,E(souffle(rng,.04,900,6000,.0004,.003),.022),0); put(b,pan(pose_c,rng.uniform(-.35,.35)),h/SR,g*min(.25+rng.pareto(2.2)*.35,1.6))
    n=noise(D,rng,-1)*np.clip(.3+.8*rnd(D,47,rng),0,None)*e; put(b,pan(E(resbank(n,np.array([310.,540,860,1330,2100]),[.06,.05,.05,.04,.03],[1,.9,.8,.6,.4]),.028),.05),0,g); return b
@son('chain',2,cible=-18,stereo=True,fin=.4)
def chaine(rng,k):
    D=2.3; b=maillons(rng,D,env([(0,14),(.08,60),(.8,40),(1.35,20),(1.6,0),(D,0)],D)); put(b,pan(E(frotte(rng,1.5,300,2200,42),.030),.05),.02); put(b,E2(st(corps(rng,[142,226,371,560,905,1420],[1,.9,.7,.5,.35,.2],[.4,.6,.5,.35,.25,.15],1.2,.0014)),.11),1.5); put(b,E2(stone_step(rng,.6,.5,.3,82),.09),1.5); return b
@son('gate',1,cible=-15,stereo=True,fin=.6)
def herse(rng,k):
    # la chaîne file, le fer racle ses rainures de pierre, et la grille cogne au bout de sa course
    D=4.8; t1=2.75; b=buf(D); u=np.clip(T(N(t1))/t1,0,1); put(b,maillons(rng,t1,16+44*u,1.15,(300,1100)),0)
    s=noise(t1,rng,-1,ch=1)*np.clip(.3+.9*rnd(t1,30,rng),0,None)*env([(0,0),(.25,.7),(t1-.1,1),(t1,0)],t1); y=resbank(s,np.array([187,293,441,668,1015,1540.]),[.3,.26,.2,.16,.12,.08],[1,1,.9,.7,.45,.25]); put(b,pan(E(y,.12),-.1),0); put(b,st(E(lp(s,340),.07)),0)
    put(b,pan(E(grince(rng,1.9,[(0,30),(1.,95),(1.9,60)],(410,655,1040)),.035),.2),.5)
    fe=np.array([58,94,141,203,296,418,607,880,1290,1850]); put(b,E2(strike(fe,[1,1,.95,.8,.65,.5,.36,.25,.16,.1],[1.5,1.9,1.7,1.4,1.1,.85,.6,.45,.3,.2],1.95,rng,split=3,contact=.0019,width=.5),.30),t1); put(b,E2(stone_step(rng,1.6,1.4,1.2,50),.26),t1); put(b,E2(strike(fe*1.01,np.linspace(.6,.05,10),np.full(10,.7),1.4,rng,split=4,contact=.0024,width=.5),.09),t1+.17); return b
@son('shutter',2,cible=-18,fin=.2)
def volets(rng,k):
    x=vide(1.7); pose(x,E(grince(rng,.42,[(0,70),(.25,170),(.42,120)],(520,840,1330)),.040),0)
    for t,g in ((.42,1),(.60,.75)): pose(x,E(bois(rng,rng.uniform(150,175),.11,.0018,.7,1.),.14*g),t); pose(x,E(masse(rng,80,.05,.3,.4),.09*g),t); pose(x,E(souffle(rng,.12,300,2400,.0015,.016),.06*g),t)
    pose(x,E(corps(rng,[640,1105,1730,2580],[1,.8,.5,.3],[.12,.1,.08,.05],.5,.0009,split=12),.05),.86); pose(x,E(bois(rng,320,.05,.0016,.3),.05),.862); return piece(x,.12)      # le crochet
@son('door_open',1,cible=-16,stereo=True,fin=.9)
def porte(rng,k):
    # le loquet, la porte qui ne s'est pas ouverte depuis mille ans, et la lumière qui entre comme du vent
    D=5.2; b=buf(D); put(b,pan(E(corps(rng,[520,905,1480,2260],[1,.8,.5,.3],[.16,.12,.09,.06],.6,.0009,split=12),.075),.2),.05); put(b,pan(E(bois(rng,170,.09,.002,.5,1.),.085),.15),.09)
    put(b,pan(E(grince(rng,2.7,[(0,7),(.5,13),(1.1,38),(1.6,72),(2.1,40),(2.7,11)],(121,193,305,498,770)),.16),.12),.42); put(b,pan(E(grince(rng,1.5,[(0,60),(.6,128),(1.5,46)],(232,377,611)),.05),.2),1.5); put(b,E2(st(lp(noise(2.9,rng,-3)*np.clip(.4+.7*rnd(2.9,17,rng),0,None)*env([(0,0),(.5,1),(2.4,.8),(2.9,0)],2.9),170)),.07),.4)
    a=wind(rng,D-.7,(330,1100),1)*env([(0,0),(1.4,.8),(2.6,1),(D-.7,0)],D-.7)[:,None]; put(b,E2(lp(a,2600),.045),.7); put(b,chaleur(((130.81,.8),(196,1),(392,.6),(587.33,.35)),D-1.5,env([(0,0),(1.6,1),(2.6,.5),(D-1.5,0)],D-1.5),rng,3,2600,.1),1.5,.028)
    put(b,E2(stone_step(rng,.9,.6,.3,60),.12),3.12); put(b,pan(E(bois(rng,112,.2,.003,.9,1.2),.10),.35),3.12); return b
@son('brazier_light',2,cible=-17,fin=.5)
def allumer_brasero(rng,k):
    D=2.9; x=vide(D); pose(x,E(frotte(rng,.2,700,3000,40),.02),0); pose(x,whoomp(rng,70,1.3,1.),.10,1.1); pose(x,flamme(rng,D-.1,1.7,1.5,16,5.5)*env([(0,0),(.12,2.1),(.8,1.1),(1.6,.7),(D-.1,0)],D-.1),.10,1.5)
    pose(x,grain(rng,1.6,env([(0,10),(.2,85),(.7,35),(1.6,5)],1.6),(700,3600),(.002,.012),.035,.25),.12); pose(x,E(metal(rng,196,.5,.002,1.,.7),.018),.3); return piece(x)
@son('brazier_out',2,cible=-17,fin=.4)
def eteindre_brasero(rng,k):
    # le couvercle de bronze, le feu étouffé, la vapeur
    D=2.6; x=vide(D); pose(x,E(corps(rng,[118,187,276,398,561,790,1130],[1,.9,.8,.6,.4,.25,.15],[.5,.7,.55,.4,.3,.2,.12],1.4,.0016,split=3),.13),.004); pose(x,E(masse(rng,64,.08,.4,.6),.12),.004)
    d=.5; pose(x,E(svf(noise(d,rng,-1),env([(0,3000),(.2,620),(d,110)],d,'exp'),2.,'bp')*env([(0,0),(.03,1),(.25,.6),(d,0)],d),.09),.015)
    h=2.1; pose(x,E(bp(noise(h,rng,0),1300,6500,1)*np.clip(.55+.6*rnd(h,21,rng),0,None)*env([(0,0),(.09,1),(.5,.45),(h,0)],h),.045),.16); pose(x,grain(rng,1.6,45*np.exp(-T(N(1.6))/.4),(700,3400),(.002,.010),.02,.12),.2); return piece(x)

# ═════════ LE CORBEAU ═════════
def craa(rng,d,f,force=1.,creux=1.):
    """la syrinx vibre mal : pulsations irrégulières, sous-harmonique, souffle ; un bec et une gorge pour résonateurs"""
    n=N(d+.05); t=T(n); p=np.interp(t,[0,d*.12,d*.6,d],[f*.74,f*1.12,f*1.02,f*.62])*(1+.05*rnd(d+.05,46,rng)); js=rng.standard_normal(4096)*.075; ss=np.where(np.arange(4096)%2,.35,-.30)+rng.standard_normal(4096)*.22
    g,op=lib._glot(p,np.full(n,.42),js,ss,0); g=sg.resample_poly(g,1,4)[:n]; op=sg.resample_poly(op,1,4)[:n]; s=(g+.95*noise(d+.05,rng,-.5)*(.15+op))*(1+.55*rnd(d+.05,64,rng)); a=env([(0,0),(.014,1),(d*.16,.72),(d*.42,1),(d*.7,.62),(d,0),(d+.05,0)],d+.05); y=0
    for fr,q,w in ((820*creux,3.5,.34),(1290*creux,5,1.),(1780,6,.95),(2750,7,.5),(4100,6,.2)): y=y+svf(s,fr*(1+.10*(env([(0,-.8),(d*.25,1),(d,-.6),(d+.05,-.6)],d+.05))),q,'bp')*w
    return np.tanh(y*a*force*1.6)
@son('crow',5,cible=-19,fin=.12)
def corbeau(rng,k):
    x=vide(1.9 if k in (1,3) else 1.); pose(x,E(craa(rng,[.42,.30,.55,.24,.36][k],[300,345,262,370,318][k],1.2,[1,1.04,.92,1.08,1][k]),.1),.01)
    if k==1: pose(x,E(craa(rng,.36,330,1.1,1.),.09),.52)
    if k==3: pose(x,E(craa(rng,.21,362,1.1,1.06),.08),.36); pose(x,E(craa(rng,.33,335,1.2,1.),.095),.70)
    return piece(x,.12)
@son('crow_wings',4,cible=-24,fin=.1)
def ailes(rng,k):
    x=vide(1.05); t=.02
    for i in range([4,3,4,3][k]):
        d=rng.uniform(.13,.17); e=env([(0,0),(d*.45,1),(d,0)],d); n=noise(d,rng,-1.5); w=svf(n,env([(0,380),(d*.5,1250),(d,480)],d)*rng.uniform(.9,1.1),1.,'bp')*e*np.clip(.65+.5*rnd(d,60,rng),0,None); pose(x,E(w,.075*(1-.13*i)),t); pose(x,E(lp(noise(d,rng,-3),210)*e,.045*(1-.1*i)),t); pose(x,E(frotte(rng,.05,1600,5200,120),.014),t+d*.55); t+=d+rng.uniform(.06,.09)
    return x

# ═════════ SIGNES ═════════
@son('choice_low',1,cible=-24,stereo=True,fin=2.)
def gravite(rng,k):
    # une corde de contrebasse très loin, et la même un demi-ton faux, sous l'eau : on la sent plus qu'on ne l'entend
    D=6.; b=buf(D); e=env([(0,0),(.9,1),(2.2,.8),(D,0)],D); put(b,chaleur(((49,1.),(98,.7),(103.83,.22),(147,.16)),D,e,rng,3,520,.03),0,.12); t=T(N(D))
    put(b,st(np.sin(2*np.pi*49*t)+.6*np.sin(2*np.pi*49.42*t+1))*e[:,None],0,.07); put(b,st(E(masse(rng,49,.4,1.4,.1),.05)),0); return rev(b,'nef',.28,.9,wlp=900)
@son('ui_move',5,cible=-27,fin=.02)
def survol(rng,k):
    # l'ongle sur une couverture de cuir
    x=vide(.16); pose(x,E(corps(rng,np.array([410,690,1120,1760])*[1,1.06,.95,1.1,.98][k],[1,.6,.35,.15],[.03,.022,.015,.01],.12,.0016),.05),.003); pose(x,E(souffle(rng,.05,600,2800,.001,.005),.022),.003); return x
@son('ui_ok',2,cible=-23,fin=.05)
def valider(rng,k):
    # un sceau pressé dans le papier
    x=vide(.42); pose(x,E(bois(rng,[262,250][k],.05,.002,.3,.6),.06),.004); pose(x,E(masse(rng,104,.035,.2,.3),.05),.004); d=.2; pose(x,E(papier(rng,d,env([(0,0),(.03,1),(d,0)],d),.8,.8),.022),.02); return x
@son('ui_back',2,cible=-25,fin=.05)
def retour(rng,k):
    # le feuillet qu'on repose
    d=.24; x=vide(.4); pose(x,E(papier(rng,d,env([(0,0),(d*.6,1),(d,0)],d),.75,.7),.045),0); pose(x,E(souffle(rng,.09,170,1200,.003,.014,-2),.050),d*.85); return x
@son('title_hit',1,cible=-12,stereo=True,fin=2.5,plafond=-1.5)
def titre(rng,k):
    # le bronze du héros et la dalle du puits, frappés ensemble ; derrière, l'accord de l'ombre reconnue qui s'ouvre et reste sans réponse
    D=8.5; b=buf(D); s=buf(D); p=98.; r=np.array([.518,1,1.187,1.506,2.003,2.51,2.66,3.01,3.36,4.1,4.55,5.29,6.55])
    put(b,E2(strike(p*r,[1,.8,.72,.3,1,.36,.42,.7,.26,.5,.2,.3,.15],[9,8,7,5,5,3.4,3,2.6,2.2,1.9,1.5,1.2,.8],D,rng,split=1.1,contact=.0018,width=.5),.26),.012); put(b,E2(stone_step(rng,2.2,1.5,1.0,46),.30),.010)
    q=1.2; put(b,st(np.sin(2*np.pi*np.cumsum(env([(0,84),(.10,46),(q,36)],q))/SR)*env([(0,0),(.006,1),(.3,.5),(q,0)],q)),.012,.42); put(b,E2(bp(noise(1.4,rng,-2,ch=2),90,2600,1)*coup(N(1.4),.004,.12)[:,None],.14),.012)
    for f,g,dt in ((51.91,1,.1),(103.83,1,.14),(155.56,.8,.2),(261.63,.7,.35),(392,.75,.5),(587.33,.38,.8)): d=D-dt; put(s,strings(f,d,env([(0,0),(1.0,1),(2.4,.8),(5.,.25),(d,0)],d),rng,4,1500 if f>200 else 900,.13,6),dt,.10*g)
    put(s,choir([196,261.63,392],4.6,env([(0,0),(1.2,1),(2.4,.7),(4.6,0)],4.6),rng,'a'),.35,.5); return rev(b,'nef',.34,1,wlp=5200)+rev(s,'nef',.38,.85,pre=.03,wlp=4600)
# événements rares posés par le moteur sur les ambiances
@son('fond_craque',5,cible=-24,fin=.15)
def maison_craque(rng,k):
    d=rng.uniform(.18,.5); x=vide(d+.5); f=np.array([180,310,520,840])*rng.uniform(.8,1.3); pose(x,E(grince(rng,d,[(0,rng.uniform(14,30)),(d*.6,rng.uniform(40,90)),(d,rng.uniform(16,40))],f),.05),.0)
    if k%2: pose(x,E(bois(rng,rng.uniform(130,190),.09,.003,.4,1.),.08),d*.9)
    return piece(x,.25)
@son('fond_gravats',4,cible=-25,fin=.15)
def gravats(rng,k):
    x=vide(1.2); t=.01
    for i in range(rng.integers(2,6)): pose(x,E(PIERRE(rng,1.2,8),.07*.72**i),t); t+=rng.uniform(.06,.22)
    pose(x,grain(rng,.9,env([(0,60),(.3,24),(.9,0)],.9),(900,3400),(.002,.008),.02,.1),.01); return piece(x,.25)
# Le battement du danger : un bronze sourd dans la poitrine du veilleur. Un seul coup, régulier, jamais le double coup d'un coeur ; le battant touche un bord puis l'autre.
def bronze(rng,k,force):
    d=1.5; p=130.81*[1,.985,1.012,.994][k]; bord=[1,.72,.92,.8][k]; r=np.array([.5,1,1.19,1.51,2.01,2.67,3.02,4.1]); a=np.array([.6,1,.85*bord,.45,.9,.6*bord,.6,.42])*force**np.linspace(0,1.6,8)
    x=vide(d); pose(x,E(corps(rng,p*r,a,[.95,.75,.6,.46,.42,.3,.26,.2],d,.0034,.004,split=1.6),.10),.002)               # étouffé par la chair autour : contact mou, partiels vite éteints
    pose(x,E(masse(rng,58,.06,.35,.35),.060),.002); pose(x,E(lp(noise(.2,rng,-3),420)*coup(N(.2),.006,.03),.040),.002)
    pose(x,E(sum(svf(noise(d,rng,-1),f,14,'bp') for f in (233,392))*coup(N(d),.03,.22),.010*force),.01); return x           # la cage résonne autour
@son('battant',4,cible=-20,fin=.2)
def battant(rng,k): return bronze(rng,k,.62)
@son('battant_fort',4,cible=-18,fin=.2)
def battant_fort(rng,k):
    x=bronze(rng,k,1.25); pose(x,E(metal(rng,392,.2,.0016,.6,.8),.022),.002); return x
