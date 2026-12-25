"""LE JEUNE GARÇON, CELUI QUI SOUFFRE, L'ANCIEN, LES GÉANTS QUI DORMENT. Aucun ne parle : des souffles, une plainte, une toux.
On les entend souvent la tête sous une cloche, donc sans aigus : chaque souffle garde une poitrine, de quoi exister sous 900 Hz."""
from base import *
from lib import _sm
from veilleur import bourdon,FA
def _air(cle,a,z,v=1.,coffre=6.,clair=7000,entre=.03,sort=.12):
    """un vrai souffle, à peine touché, et la poitrine d'où il vient"""
    x=vitesse(hp(prend(cle),70)[N(a):N(z)],v); return rms(fade(shelf(lp(peak(x,420,.8,coffre),clair),2600,-3),entre,min(sort,len(x)/SR*.5)))
def _coeur(x): e=np.sqrt(_sm(x*x,.04))+1e-4; return rms(x*(e/e.max()+.05)**-.3)

# ───── le jeune garçon ─────
def boy_breath(rng,k):
    """Il se retient de respirer pour qu'on ne l'entende pas : l'air entre, plus rien, puis il en laisse filer un peu.  0-1 il attend  2 deux petites prises d'air  3 il lâche tout"""
    e=lambda a,z,v: _air('souffle_vif',a,z,v,5,8000,.02,.05); s=lambda a,z,v: _air('souffle_peur',a,z,v,7,6500,.03,.10); tr=lambda x: x*(1-.35*(.5+.5*np.sin(2*np.pi*8*T(len(x))+rng.uniform(0,6))))
    y=[lambda: colle((0,e(.60,1.10,1.25),1),(.86,tr(s(1.02,1.30,1.05)),.42)),lambda: colle((0,e(1.55,1.95,1.20),.9),(1.02,tr(s(1.52,1.80,1.)),.36)),lambda: colle((0,e(2.45,2.80,1.35),.8),(.30,e(3.17,3.42,1.30),1),(1.02,tr(s(1.95,2.18,1.)),.34)),lambda: colle((0,e(3.83,4.18,1.25),.9),(.72,_air('souffle_vif',4.15,4.45,.72,7,6500,.02,.25),.8))][k]()
    # un filet de voix s'échappe avec l'air : sous la cloche, c'est lui qui dit que c'est un enfant
    f=vitesse(debruite(hp(prend('larmes3'),130),8,1.2,.1)[N([2.86,.62,3.95,4.45][k]):N([3.06,.78,4.10,4.85][k])],.80); return chez(colle((0,y,1),([.88,1.04,1.03,.76][k],rms(fade(lp(f,1500),.04,.10)),[.32,.28,.28,.40][k])),part=.03)
def boy_laugh(rng,k):
    """le rire qu'on avale, la main sur la bouche  0 trois hoquets  1 il repart, plus bas"""
    a,z,v=[(.50,1.42,1.0),(1.36,2.42,.96)][k]; x=vitesse(hp(prend('rire_petit'),180)[N(a):N(z)],v); n=len(x); x=x*np.interp(np.arange(n)/n,[0,.15,1],[.7,1,.45]); y=rms(fade(shelf(peak(peak(lp(x,2600),620,1,7),1500,1,-4),2200,-6),.006,.09)); nez=_air('souffle_vif',[2.98,4.72][k],[3.14,4.92][k],1.3,4,5000,.01,.05)
    return chez(colle((0,y,1),(n/SR+.05,nez,.26)),part=.035)
def boy_cry(rng,k):
    """Un cri qui n'appelle personne : une seule voyelle, sans adresse, qui retombe toute seule.  0 il part d'un coup  1 il a été retenu, il s'use plus longtemps"""
    a,z,v,m,f=[(3.17,3.58,.74,.012,.18),(.90,1.90,.76,.10,.35)][k]; y=vitesse(debruite(hp(prend(['larmes3','larmes2'][k]),130),8,1.2,.1)[N(a):N(z)],v); n=len(y); y=_coeur(peak(peak(lp(y,6500),700,.9,4),3200,1,-3)); y=fade(y*np.interp(np.arange(n)/n,[0,.12,.5,1],[.8,1,.8,.35]),m,f)
    fin=_air('souffle_peur',[1.95,3.30][k],[2.18,3.60][k],.85,6,6000,.02,.12)
    return chez(echo_avant(colle((0,rms(y),1),(n/SR+.10,fin,.22)),.10,.05),part=.05)

# ───── celui qui souffre ─────
def _plaie(cle,a,z,v,clair=2600,grave=3.,entre=.05,sort=.3):
    """une vraie plainte, ralentie jusqu'à devenir celle d'un vieil homme, la bouche presque fermée"""
    x=vitesse(debruite(hp(prend(cle),110),8,1.2,.1)[N(a):N(z)],v); return _coeur(fade(peak(lp(x,clair),300,.8,grave),entre,min(sort,len(x)/SR*.45)))
def sufferer_breath(rng,k):
    """0-1 chaque souffle lui coûte, la gorge s'y accroche  2-3 il respire mieux, moins vite : à jouer quand il se détend"""
    if k<2: e=_air('souffle_lent2',[2.52,4.12][k],[3.02,4.62][k],.92,6,6500); s=_air('souffle_h',[11.45,13.15][k],[12.15,13.85][k],.86,4,6500,.02,.25); g=_plaie('rauque',[5.95,5.55][k],[6.45,6.0][k],.78,2200,3,.03,.25); y=colle((0,e,.62),(.70,s,1),(.74,g,[.34,.42][k]))
    else: y=colle((0,_air('baille',.18,1.15,[.92,.86][k-2],4,5500,.12,.25),.5),(1.36,_air('souffle_h',[15.05,16.95][k-2],[15.95,17.95][k-2],.66,5,4800,.06,.6),.8))
    return chez(y,part=.04)
def sufferer_moan(rng,k):
    """une plainte tenue, bouche fermée, qui n'attend plus de réponse  0 basse, elle descend  1 elle monte et se casse  2 à bout de souffle"""
    y=[lambda: _plaie('larmes3',1.04,1.52,.42,2300),lambda: _plaie('larmes5',.80,1.62,.52,2600,3,.08,.35),lambda: _plaie('larmes2',2.99,3.42,.48,2400)][k]()
    s=_air('souffle_h',[11.45,15.05,16.95][k],[12.15,15.85,17.75][k],.80,4,4800,.05,.35); return chez(echo_avant(colle((0,y,1),(len(y)/SR-.10,s,[.34,.40,.50][k])),.18,.07),part=.05)
def sufferer_relief(rng,k):
    """tout se relâche : il prend une grande goulée, et l'air ressort longuement, avec un reste de voix  0 ample  1 plus bas, presque endormi"""
    v=[.80,.70][k]; y=vitesse(hp(prend('baille',.15,3.),70),v); y=rms(fade(shelf(peak(lp(y,[6500,4600][k]),380,.8,4),2600,-3),.08,.7)); g=_plaie('rauque',5.50,6.05,[.70,.62][k],1800,3,.06,.4)
    return chez(colle((0,y,1),(1.32/v,g,[.26,.34][k])),part=.05)

# ───── l'ancien ─────
def elder_cough(rng,k):
    """une vieille toux sans gravité, celle d'un homme qu'on connaît bien  0 deux coups  1 un coup, puis il s'éclaircit la gorge"""
    x=vitesse(hp(prend('toux_vieux',.08,[.86,.44][k]),70),[.86,.80][k]); y=rms(fade(shelf(peak(x,360,.8,4),3000,-3),.003,.12))
    if k: g=vitesse(hp(prend('toux_vieux2',1.24,1.90),70),.92); y=colle((0,y,1),(.62,rms(fade(shelf(lp(g,3000),1800,-3),.02,.2)),.42))
    return chez(y,part=.05)
def elder_grunt(rng,k):
    """un grognement bienveillant, bouche fermée  0 « va, va »  1 il approuve, en deux fois  2 plus long, il réfléchit"""
    g=lambda a,z,v: _plaie('rauque',a,z,v,1900,4,.02,.16)
    y=[lambda: g(5.18,5.60,.80),lambda: colle((0,g(5.75,5.98,.86),.7),(.36,g(5.55,5.95,.78),1)),lambda: g(5.55,6.30,.76)][k]()
    return chez(colle((0,y,1),(len(y)/SR-.08,_air('souffle_h',11.45,11.95,.82,4,4000,.04,.25),.16)),part=.05)

# ───── les géants endormis ─────
def breath_giant(rng,k):
    """une respiration entière, debout, dans une tête de bronze : l'air entre et accroche un peu, puis il ressort long, et le bronze en garde une trace"""
    cr,ar,zr,cs,as_,zs=[('ronfle1',1.95,3.02,'souffle_lent',3.38,4.75),('ronfle2',.0,.95,'souffle_lent',.05,1.35),('ronfle2',3.35,4.45,'souffle_lent2',1.40,2.35),('ronfle3',1.60,2.75,'souffle_lent',3.38,4.75),('ronfle4',3.30,4.40,'souffle_lent2',.12,1.20),('ronfle3',1.55,2.70,'souffle_lent2',1.40,2.35)][k]
    v=[.82,.76,.80,.84,.86,.92][k]; e=rms(fade(hp(lp(vitesse(debruite(hp(prend(cr),60),10,1.2,.08)[N(ar):N(zr)],v),4600),95),.18,.22)); s=hp(_air(cs,as_,zs,[.68,.74,.66,.72,.70,.64][k],3,5200,.12,.9),95); g=len(e)/SR+rng.uniform(.10,.22); y=colle((0,e,.62),(g,s,1))
    c=bourdon(rng,FA*rng.uniform(.985,1.015),1.2,.55,.2,.8)*np.exp(-T(N(1.2))/.30)[:N(1.2)]; r=rms(sg.oaconvolve(y,c)[:len(y)+N(.4)]); return fade(chez(colle((0,y,1),(0,r,.14)),'salle',.05,2200),.05,.6)

SONS={'boy_breath':(boy_breath,4,dict(cible=-26,fin=.1)),'boy_laugh':(boy_laugh,2,dict(cible=-23,fin=.1)),'boy_cry':(boy_cry,2,dict(cible=-17,fin=.25)),
 'sufferer_breath':(sufferer_breath,4,dict(cible=(-24,-24,-27,-27),fin=.35)),'sufferer_moan':(sufferer_moan,3,dict(cible=-21,fin=.3)),'sufferer_relief':(sufferer_relief,2,dict(cible=-22,fin=.6)),
 'elder_cough':(elder_cough,2,dict(cible=-20,fin=.15)),'elder_grunt':(elder_grunt,3,dict(cible=-21,fin=.2)),'breath_giant':(breath_giant,6,dict(cible=-28,fin=.7))}
