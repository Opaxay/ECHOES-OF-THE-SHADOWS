"""Rejoue un morceau à couplets comme le fait le jeu (chaque phrase part à `len`, sa résonance déborde) ; contrôle les joints, les résonances et le thème.
   python3 enchaine.py p21 21_salle 0,1,2,3,4,0,1,5,..."""
import sys,pickle,importlib,numpy as np,soundfile as sf,scipy.signal as ss
from engine import lufs,SR,shelf
import septieme
mod,nom,ordre=sys.argv[1],sys.argv[2],sys.argv[3]; p=importlib.import_module(mod); PH,AT=p.PH,p.AT; W=septieme.M+'wav/'
x,_=sf.read(W+nom+'_boucle.wav',dtype='float32'); E=pickle.load(open(W+nom+'.ev.pkl','rb')); L=[int(i) for i in ordre.split(',')]
T=sum(PH[i][1] for i in L)+4; y=np.zeros((int(T*SR),2),'f4'); t=0; J=[]; ev={}
for i in L:
    a,b=int(AT[i]*SR),int(AT[i+1]*SR); k=int(t*SR); s=x[a:b]; y[k:k+len(s)]+=s[:len(y)-k]; J.append(t)
    for v,e in E['ev'].items(): ev.setdefault(v,[]).extend((t0-AT[i]+t,d,m,q) for t0,d,m,q in e if AT[i]-.05<=t0<AT[i+1]-.05)
    t+=PH[i][1]
sf.write(W+nom+'_suite.wav',y,SR); pickle.dump(dict(ev=ev,body=t,beats=t,g=np.arange(0,t+90),t=np.arange(0,t+90)),open(W+nom+'_suite.ev.pkl','wb'))
print(f'{nom} enchaîné : {t:.1f} s, {lufs(y):.1f} LUFS, crête {20*np.log10(np.abs(y).max()):.1f} dB')
db=lambda z:10*np.log10((z**2).mean()+1e-12)
print('résonance juste avant le fondu de fin (dB, sous le niveau de la phrase) :',' '.join(f'{db(x[int((AT[i+1]-.9)*SR):int((AT[i+1]-.5)*SR)])-db(x[int(AT[i]*SR):int(AT[i+1]*SR)]):.0f}' for i in range(len(PH))))
h=ss.sosfilt(ss.butter(4,7000,'hp',fs=SR,output='sos'),y.mean(1)); f=lambda a,b:10*np.log10((h[int(a*SR):int(b*SR)]**2).max()+1e-12)
print('joints, crête au-dessus de 7 kHz à ±8 ms contre ±150 ms :',' '.join(f'{f(j-.008,j+.008)-max(f(j-.15,j-.02),f(j+.02,j+.15)):+.0f}' for j in J[1:]))
z=ss.sosfilt(ss.butter(2,38,'hp',fs=SR,output='sos'),shelf(y,1500,4.),axis=0); print('niveau par phrase :',' '.join(f'{i}:{db(z[int(j*SR):int((j+PH[i][1])*SR)])+3-.7:.0f}' for i,j in zip(L,J)))
septieme.cherche(nom+'_suite')
