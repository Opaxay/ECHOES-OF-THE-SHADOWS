"""LA FEMME À LA FENÊTRE, L'HOMME AU BAS DE LA RUE, LA LAVEUSE. Même langue retournée que la mère, d'autres gorges."""
from base import *
from lib import _sm
from voix import _halete

# ───── la femme à la fenêtre ─────
VIEILLE=dict(corps=.93,souffle=1.25,aspire=.4)
def _age(y,f,rng,force=1.):
    """une gorge qui a servi : la hauteur et la force tremblent ensemble, le bas de la poitrine s'est vidé"""
    t=T(len(y)); y=rms(rauque(y,f,rng,.0003,.16*force,.22*force)); y=y*(1-.16*force*(.5+.5*np.sin(2*np.pi*5.1*t+1.5*np.sin(2.3*t+rng.uniform(0,6))))); e=np.sqrt(_sm(y*y,.05))+1e-4; return rms(shelf(peak(peak(hp(y*(e/e.max()+.05)**-.25,150),1150,1,2),2600,.9,4),5200,-3))
def old_voice(rng,k):
    """0 elle attend, elle parle toute seule  1 elle attend, elle demande à la nuit  2 surprise  3 inquiétude"""
    i,a,z,h,d=[(5,5.45,7.45,[(0,185),(.4,208),(.9,196),(1.5,175),(2.0,156),(2.3,147)],2.3),(21,3.62,5.30,[(0,165),(.4,185),(.9,175),(1.4,196),(1.75,233),(1.9,220)],1.9),
        (12,3.96,4.80,[(0,185),(.18,208),(.42,311),(.62,294),(.85,220)],.85),(18,2.94,4.60,[(0,208),(.3,247),(.6,220),(.95,262),(1.25,233),(1.65,185)],1.65)][k]
    y,f=dit(i,a,z,h,d,rng,**VIEILLE,brise=[.2,.25,.15,.3][k],tremble=([.014,.016,.012,.022][k],5.1)); y=fade(_age(y,f,rng),.02,.14)
    if k==2: s=_halete('souffle_f2',.02,.36,dos=False); y=colle((0,s,.30),(.30,y,1))      # l'air lui manque d'abord
    return chez(echo_avant(y,[.30,.28,.10,.24][k],[.11,.10,.08,.12][k]),part=.045)
def old_joy(rng,k):
    """presque rien : l'air entre, la voix monte, et lâche avant d'avoir fini.  0 un seul souffle  1 deux fois, la seconde sans voix"""
    s=_halete('souffle_f2',.02,.44,.92,6000,dos=False)
    def bout(i,a,z,h,d,casse):
        """la note saute d'un registre à l'autre à `casse`, puis il ne reste que le souffle de la bouche"""
        y,f=dit(i,a,z,h,d,rng,**VIEILLE,tremble=(.020,5.6)); y=_age(y,f,rng,1.1); t=T(len(y)); w=np.clip((t-casse)/.10,0,1); return fade(y*(1-w)+rms(bouche(noise(d+.01,rng)[:len(y)],y))*.42*w,.03,.22)
    if k==0: y=colle((0,s,.34),(.46,bout(1,2.45,3.35,[(0,175),(.30,220),(.50,262),(.56,370),(.66,247),(1.05,196)],1.05,.62),1))
    else: y=colle((0,s,.30),(.42,bout(30,3.65,4.20,[(0,185),(.25,233),(.36,330),(.44,247),(.6,208)],.6,.44),1),(1.16,bout(30,4.30,5.0,[(0,220),(.2,247),(.75,185)],.75,.12),.75))
    return chez(echo_avant(y,.10,.14),part=.05)

# ───── l'homme au bas de la rue ─────
def _porte(y):
    """une voix qu'on pousse : elle s'égalise, la bouche s'ouvre, le grave s'en va"""
    e=np.sqrt(_sm(y*y,.03))+1e-4; return peak(peak(hp(rms(y*(e/e.max()+.03)**-.45),170),900,1,2),2700,.9,1.5)
def _hele(rng,cle,bas,haut,tenu,large=.08,chute=7):
    """la voyelle la plus forte d'un mot retourné devient celle qu'il tient ; la voix y monte d'un élan et la laisse glisser"""
    x=fade(hp(prend(cle),70)[::-1].copy(),.02,.03); L=len(x)/SR; f0,_,_=analyse(x,75,330); e=np.sqrt(_sm(x*x,.05))[np.minimum((np.arange(len(f0))*.005*SR).astype(int),len(x)-1)]*(f0>0); e[:24]*=.3; c=np.argmax(e)*.005; a,b=max(.02,c-large),min(L-.02,c+large); D=a+tenu+L-b
    g=lambda q: haut*2**((q+rng.normal(0,.12))/12); h=[(0,bas),(a*.7,bas*1.03),(a+.03,g(-1.5)),(a+.09,g(.3)),(a+tenu*.55,g(-.3)),(a+tenu*.9,g(-1.6)),(D,g(-chute))]
    return _porte(intonation(x,h,[(0,0),(a,a),(b,a+tenu),(L,D)],1.02,1.,rng=rng,micro=.6,lo=75,hi=330,tremble=(.006,5.2))[0])
def man_call(rng,k):
    """il appelle vers les fenêtres.  0 il appelle  1 plus long, de plus loin  2 plus court, content"""
    y=fade(_hele(rng,*[('homme1',185,294,.36),('homme2',185,277,.50),('homme3',220,330,.24)][k]),.015,.12); y=lp(y,[5200,4200,5600][k])
    f=lambda d,g: (d,lp(y,2600),g); y=colle((0,y,1),f(.085,.13),f(.19,.07+.05*(k==1)))      # les façades d'en face renvoient l'appel
    return chez(echo_avant(y,.16,.07),'nef',.04,3600)

# ───── la laveuse ─────
def washer_scream(rng,k):
    """La mère hurle long et grave ; celle-ci a peur : un cri haut, court, à l'endroit, puis des mots jetés aux autres.  0 un cri  1 deux cris  2 le cri s'étrangle"""
    o=lambda a,z,v,dos=False: rms(fade(vitesse((lambda x: x[::-1].copy() if dos else x)(hp(prend('strident',a,z),160)),v),.006,.06))
    def mots(i,a,z,h,d): return fade(_porte(dit(i,a,z,h,d,rng,corps=1.05,souffle=1.05,aspire=.35)[0]),.015,.10)
    if k==0: y=colle((0,o(0,.69,.82),1),(.80,mots(17,2.96,3.70,[(0,415),(.2,440),(.4,370),(.7,277)],.68),.50))
    elif k==1: y=colle((0,o(.08,.38,.90),.75),(.42,o(0,.69,.78),1),(1.28,mots(12,3.96,4.60,[(0,392),(.25,415),(.6,262)],.60),.45))
    else: y=colle((0,o(0,.69,.80,True),1),(.80,mots(31,2.17,3.20,[(0,440),(.25,466),(.55,392),(.95,262)],.92),.50))
    return chez(shelf(y,7000,-3),'nef',.04,4000)

SONS={'old_voice':(old_voice,4,dict(cible=-20.5,fin=.25)),'old_joy':(old_joy,2,dict(cible=-23,fin=.3)),'man_call':(man_call,3,dict(cible=-20,fin=.3)),'washer_scream':(washer_scream,3,dict(cible=-14.5,fin=.25))}
