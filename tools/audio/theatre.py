"""LE THÉÂTRE (épisode 4) : la salle pleine, ses fauteuils, son rideau, celle qui souffle.
Une salle de velours boit l'aigu : rien ici ne dépasse 6 kHz, et la foule laisse un creux entre 1,5 et 4 kHz, là où la musique parle."""
import os,subprocess
from quartier import *
from prises import CACHE,adresse

EGLISE='applause-in-a-large-hall-or-church/applause-clapping-church-crowd-immersive.wav'; HUM='sound-effects-pack/Owlish Media Sound Effects/Human/'; MW2='100-cc0-metal-and-wood-sfx/100-CC0-wood-metal-SFX/'; CLO='202-more-sound-effects/MoreSounds/Cloth/'
def stereo(cle,a,b):
    """`prise` ne rend que du mono : on relit le même fichier en stéréo"""
    prise(cle,a,b); lot,f,_=adresse(cle); return np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-ss',str(a),'-t',str(b-a),'-i',os.path.join(CACHE,lot,f),'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True,check=True).stdout,np.float32).astype(float).reshape(-1,2)
def velours(x): return lp(peak(hp(x,170),2500,.7,-4.5),6000,1)
def lent(x,s):
    """niveau moyen sur s secondes : sert à aplanir une prise qui s'essouffle"""
    k=N(s); e=(x**2).mean(1); e=np.pad(e,(k,k),mode='reflect'); w=np.hanning(k); return np.sqrt(sg.fftconvolve(e,w/w.sum(),'same')[k:-k])[:,None]

# ═════════ LES APPLAUDISSEMENTS ═════════
@fond('applause',stereo=True,cible=-24,plafond=-9)
def bravo(rng):
    # le plein de la vraie prise, sans son départ ni sa fin ; le moteur le relit par tranches croisées
    x=velours(stereo(EGLISE,3.0,33.0)); return x/lent(x,2.5)
@son('applause_end',2,cible=-24,plafond=-9,stereo=True,fin=.5)
def fin_bravo(rng,k):
    # la vraie fin de la même salle, un peu pressée ; puis deux ou trois mains qui n'ont pas vu les autres s'arrêter
    a=[33.6,34.3][k]; x=velours(stereo(EGLISE,a,38.4)); d=len(x)/SR; x=x/x[:N(.6)].std()*.1; u=T(len(x)); x=x*np.interp(u,[0,.22,.9,1.9,3.0,d],[0,1,.85,.42,.16,.03])[:,None]
    for t,g in [[(2.35,.5),(2.78,.36),(3.3,.22)],[(2.1,.42),(2.62,.38),(2.95,.2)]][k]: y=main_seule(rng,int(rng.integers(0,12)))*g*.16; put(x,pan(np.r_[y,np.zeros(max(0,30-len(y)))][:len(x)-N(t)-1],rng.uniform(-.7,.7)),t)
    return x
MAINS=[(HUM+'solo-clap.wav',t) for t in (.106,.528,.729,1.164,1.386,1.619,2.154,2.481)]+[('2-76408-A-22',t) for t in (1.494,2.299,3.508,4.333)]
def main_seule(rng,k):
    c,t=MAINS[k]; y=prise(c,t-.012,t+.17,220,5200,rng.uniform(.86,1.06),None,.003,.08); return y/np.abs(y).max()
@son('clap',12,cible=-27,plafond=-10,fin=.08)
def mains(rng,k):
    # une paire de mains, à quelques rangs : gants, paumes creuses, doigts sur la paume
    x=vide(.4); y=main_seule(rng,k); pose(x,lp(peak(y,[700,1100,900][k%3],1.2,3),[3200,4600,3800,5200][k%4],1)*.5,.003); return piece(x,.35)

# ═════════ LE PUBLIC ═════════
# seize toux de seize inconnus, prises de loin. Aucune des voix du jeu n'en fait partie
TOUX=[('1-63679-A-24',2.58,3.52,.94),('2-123896-A-24',0,.47,1.),('2-87794-A-24',0,1.0,.97),('2-87795-A-24',0,1.36,1.04),('2-87799-A-24',.38,1.30,1.),('2-98676-A-24',.03,.87,.95),('3-146873-A-24',.11,1.24,1.),('4-154443-A-24',.03,.80,1.06),
 ('4-157296-A-24',0,1.32,.92),('4-169726-A-24',0,.88,1.),('5-184871-A-24',.23,1.21,.95),('5-204604-A-24',.03,.80,1.),('5-209719-A-24',.08,.47,.9),('5-208761-A-24',1.31,2.14,1.),('80-cc0-creature-sfx/80-CC0-creature-SFX_0/cough_03.ogg',.03,.72,1.12),(HUM+'cough3.wav',.03,.71,1.07)]
@son('audience_cough',16,cible=-26,plafond=-10,fin=.15)
def toux(rng,k):
    # chacun tousse dans sa main ou dans son col : l'aigu y reste
    c,a,b,v=TOUX[k]; y=net(prise(c,a,b,130,[2300,1700,2800,1400][k%4],v,None,.006,.09),.35); x=vide(len(y)/SR+.5); pose(x,E(y,.06),.004)
    if k%4==1: pose(x,E(etoffe(rng,.4,None,160,1300,10,.6),.008),len(y)/SR-.1)
    return piece(x,.5)
def net(x,p): k=N(.03); w=np.hanning(k); e=np.sqrt(np.maximum(sg.fftconvolve(x**2,w/w.sum(),'same'),0)); return x*(e/(e.max()+1e-9))**p
@fond('audience',stereo=True,cible=-30)
def assis(rng):
    # cent vingt personnes qui ne disent rien : une masse d'air tiède qui respire sans se mettre d'accord, un manteau, un dossier
    D=44.; b=np.zeros((N(D),2)); t=T(N(D))
    for i in range(12):
        f=rng.uniform(.19,.30); e=np.clip(np.sin(2*np.pi*f*t+rng.uniform(0,6.3)+.8*rnd(D,.2,rng)),0,1)**1.4; y=svf(noise(D,rng,-1.8),rng.uniform(380,900),1.1,'bp')*e; b+=pan(y/np.sqrt((y**2).mean()),rng.uniform(-.9,.9))
    b=b/np.sqrt((b**2).mean())*.030; m=noise(D,rng,-3,ch=2); m=lp(m,420); b+=m/np.sqrt((m**2).mean())*.030; q=1.5
    while q<D-2:
        d=rng.uniform(.35,.95); y=E(etoffe(rng,d,None,150,rng.uniform(900,1700),rng.uniform(7,12),.6),.05*rng.uniform(.25,1)); put(b,pan(lp(y,1600),rng.uniform(-.9,.9)),q)
        if rng.random()<.22: z=prise(MW2+f'wood_squeak_0{rng.integers(1,3)}.ogg',0,None,180,1500,rng.uniform(.42,.6),None,.01,.1); put(b,pan(E(z,.012),rng.uniform(-.8,.8)),min(q+.2,D-2))
        q+=rng.uniform(.5,2.6)
    return replie(rev(lp(b,2600),'salle',.25,.85,wlp=1800),4.)

# ═════════ LES FAUTEUILS ═════════
@son('seat_up',10,cible=-22,plafond=-6,fin=.2)
def strapontin(rng,k):
    # plus personne dessus : le ressort tire, le bois tape le dossier sous le velours, rebondit, se tait
    x=vide(1.); t=[.10,.13,.08,.11,.15,.09,.12,.10,.14,.08][k]; B=['wood_close_01','wood_close_02','wood_hit_08','wood_slam_04','wood_hit_05'][k%5]; v=rng.uniform(.70,.92)
    r=prise(MW2+f'metal_spring_0{1+k%2}.ogg',0,None,500,2600,rng.uniform(.42,.58),None,.02,.12); pose(x,E(r[:N(.5)],.012),.0); pose(x,E(grince(rng,t+.03,[(0,38),(t+.03,90)],(rng.uniform(420,640),),14),.010),0)
    for g,dt in ((1.,rng.uniform(.085,.12)),(.34,rng.uniform(.06,.08)),(.14,0)):
        pose(x,E(prise(MW2+B+'.ogg',0,None,60,2400,v,None,.001,.08),.070*g),t); pose(x,E(masse(rng,rng.uniform(105,140),.022,.16,.3),.040*g),t); pose(x,E(lp(souffle(rng,.09,120,1100,.002,.018,-2),1200),.030*g),t); t+=dt
    pose(x,E(etoffe(rng,.3,None,200,1500,12,.5),.010),.02); return x

# ═════════ LE RIDEAU ═════════ tombe en ,79 s, remonte en 1,25 s (salle.ts)
def fil(rng,d,a,b,g): return E(grain(rng,d,np.interp(T(N(d)),[0,d],[a,b]),(700,1900),(.002,.006),.05,.2,2),g)+E(frotte(rng,d,260,1100,70),g*.8)
@son('curtain_fall',2,cible=-19,plafond=-4,fin=.35)
def tombe(rng,k):
    # la corde file, un pan de velours de trois hommes de haut pousse l'air devant lui ; le plancher, puis tous les plis qui se rangent
    x=vide(2.3); F=.78; pose(x,fil(rng,F,60,190,.030),0); e=env([(0,.1),(.35,.45),(F-.04,1),(F+.1,0)],F+.1); pose(x,E(svf(noise(F+.1,rng,-2.2),env([(0,240),(F+.1,620)],F+.1),.8,'bp')*e*(.75+.35*rnd(F+.1,16,rng)),.075),0); pose(x,E(etoffe(rng,F,env([(0,.2),(F,1)],F),110,1300,13,.9),.045),0)
    pose(x,E(masse(rng,[58,63][k],.10,.6,.45),.11),F); pose(x,E(masse(rng,[112,121][k],.035,.3,.35),.06),F); pose(x,E(lp(souffle(rng,.35,70,900,.004,.07,-2.3),950),.085),F); c=prise(CLO+f'Cloth_0{[2,3][k]}.wav',.1,1.2,90,1700,.62,None,.01,.4); pose(x,E(c,.045),F+.02)
    pose(x,E(etoffe(rng,1.1,env([(0,1),(.3,.5),(1.1,0)],1.1),100,1200,8,.8),.036),F+.04)
    for i in range(5): pose(x,E(tick(rng,(1100,2400),(.004,.010),3),.010*rng.uniform(.4,1)),F+rng.uniform(.0,.09))      # les plombs de l'ourlet
    return x
@son('curtain_rise',2,cible=-22,plafond=-6,fin=.3)
def monte(rng,k):
    # le velours se décolle du plancher, la corde tire, une poulie dit deux mots, le contrepoids arrive en bas
    F=1.25; x=vide(F+.8); pose(x,E(etoffe(rng,F,env([(0,1),(.3,.55),(F,.12)],F),100,1200,9,.8),.045),0); pose(x,fil(rng,F,120,70,.030),0); pose(x,E(grince(rng,.8,[(0,22),(.4,34),(.8,24)],([610,540][k],),20),.010),.12)
    pose(x,E(masse(rng,98,.03,.25,.3),.045),F); pose(x,E(lp(souffle(rng,.2,100,800,.003,.03,-2),900),.035),F); pose(x,E(etoffe(rng,.6,None,120,900,7,.7),.018),F-.05); return x

# ═════════ CELLE QUI SOUFFLE ═════════ elle inspire, une seconde passe, puis tout l'air s'en va jusqu'à 2,9 s (puppets/souffleuse.ts)
@son('prompter_breath',2,cible=-29,plafond=-12,fin=.4)
def souffle_garde(rng,k):
    x=vide(3.2); a=[(1.79,2.41,.80),(.98,1.62,.86)][k]; y=net(prise(HUM+'breath-female2.wav',a[0],a[1],260,3400,a[2],None,.08,.10),.5); y=y[:N(.88)]; pose(x,E(fade(y,.08,.10),.030),.06); pose(x,E(tick(rng,(900,1900),(.003,.006),2),.006),.93)      # les lèvres se referment
    d=2.0; e=env([(0,0),(.10,1),(.7,.72),(1.5,.30),(d,0)],d); n=noise(d,rng,-1.4); f=env([(0,1150),(.6,900),(d,560)],d); pose(x,E((svf(n,f,1.2,'bp')+.25*svf(n,2400,1.5,'bp')*env([(0,1),(.8,.3),(d,0)],d))*e*(1+.10*rnd(d,19,rng)),.052),1.0); return lp(x,3800,1)

# ═════════ L'AIR DU THÉÂTRE ═════════
@fond('fond_theatre',stereo=True,cible=-25)
def cintres(rng):
    # une grande boîte de bois et de velours sous un toit : l'air y tient presque immobile ; très haut, des cordages, une perche qui pèse
    D=46.; n=noise(D,rng,-3,ch=2); b=sum(svf(n,f*2**(.05*rnd(D,.35,rng)),7,'bp')*(a*houle(D,p,rng,.4))[:,None] for f,a,p in ((82,1.,11),(123,.6,8),(196,.34,13))); h=normal(lp(hp(noise(D,rng,-2.2,ch=2),240),900)*houle(D,10,rng,.35)[:,None]); x=normal(b)*.055+h*.016
    t=rng.uniform(4,8)
    while t<D-5: d=rng.uniform(.5,1.1); y=E(chanvre(rng,d,[(0,rng.uniform(9,14)),(d,rng.uniform(6,10))],.03,(150,236,390)),.020*rng.uniform(.4,1)); put(x,pan(lp(y,1100),rng.uniform(-.8,.8)),t); t+=rng.uniform(7,14)
    return replie(rev(x,'nef',.30,.85,wlp=900),4.)

# ═════════ LA CLOISON, ET CE QU'ON ENTEND D'EN DESSOUS ═════════
@son('plank_fall',7,cible=-20,plafond=-5,fin=.25)
def planche(rng,k):
    # une longue planche mince tombe à plat sur un plancher creux : la claque, l'air chassé dessous, un bout qui rebat une fois, la poussière
    x=vide(1.25); f=[92,104,86,98,110,90,101][k]; v=rng.uniform(.62,.80); s=MW2+['wood_slam_04','wood_close_02','wood_hit_08','wood_slam_04','wood_close_01','wood_hit_09','wood_slam_04'][k]+'.ogg'
    for g,t in ((1.,.004),(.30,rng.uniform(.10,.17)),(.10,rng.uniform(.24,.31))):
        pose(x,E(prise(s,0,None,70,3000,v,None,.001,.12),.085*g),t); pose(x,E(bois(rng,f,.20,.0032,1.1,1.1),.085*g),t); pose(x,E(masse(rng,f*.62,.05,.35,.4),.050*g),t)
    pose(x,E(lp(souffle(rng,.30,110,1300,.004,.05,-2.2),1300),.060),.004); pose(x,grain(rng,.8,36*np.exp(-T(N(.8))/.18),(800,2600),(.002,.007),.014,.08),.03); return hp(lp(x,4600,1),50,2)
@son('marteau',6,cible=-19,plafond=-4,fin=.12)
def marteau(rng,k):
    # la tête de fer sur le clou, la planche qui prend le coup, le mur derrière ; le clou s'enfonce, le son se ferme
    x=vide(.62); e=[0,.35,.7,.1,.5,.85][k]; v=rng.uniform(.94,1.06)
    pose(x,E(corps(rng,np.array([2140,3320,4790,6350])*v*(1-.12*e),[1,.7,.45,.22],np.array([.055,.045,.03,.02])*(1-.45*e),.2,.0004),.030*(1-.35*e)),.003)
    pose(x,E(bois(rng,(196+34*e)*v,.075,.0011,.4,.9),.085),.003); pose(x,E(masse(rng,(104+18*e)*v,.030,.26,.5),.060),.003)
    pose(x,E(prise(MW2+['wood_hit_08','wood_hit_09','wood_slam_04'][k%3]+'.ogg',0,None,90,3600,rng.uniform(.92,1.1),None,.001,.07),.060),.002)
    pose(x,E(souffle(rng,.05,900,5200,.0006,.005,-1.),.020),.002); pose(x,grain(rng,.25,20*np.exp(-T(N(.25))/.05),(1200,3400),(.001,.004),.006,.03),.03); return piece(x,.13)
@fond('applause_below',stereo=True,cible=-27,plafond=-13)
def dessus(rng):
    # la salle applaudit encore, de l'autre côté du plancher : plus une seule main, un roulement dans le bois
    x=stereo(EGLISE,3.0,21.0); x=x/lent(x,2.5); n=lp(lp(hp(x,90),420,2),700,1); r=noise(len(x)/SR,rng,-2.6,ch=2); r=lp(hp(r,55),170)*np.clip(.6+.5*rnd(len(x)/SR,7,rng),.1,None)[:,None]; return n/np.sqrt((n**2).mean())*.05+r/np.sqrt((r**2).mean())*.022
