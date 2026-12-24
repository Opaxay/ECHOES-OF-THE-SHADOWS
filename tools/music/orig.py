"""contrôle d'originalité : orig.py ref.wav mien.wav [bande lo hi (midi)]…  mélodie dominante extraite des deux, suites (intervalle, rapport de durées) transposables, chroma sur 12 transpositions"""
import sys,numpy as np,librosa
from numba import njit
def mel(f,lo,hi,sr=22050,h=512):
    y,_=librosa.load(f,sr=sr); n=(min(hi+36,122)-lo+1)*3; C=np.abs(librosa.cqt(y,sr=sr,hop_length=h,fmin=librosa.midi_to_hz(lo)*2**(-1/36),n_bins=n,bins_per_octave=36)); C=C.reshape(n//3,3,-1).max(1); C=np.pad(C,((0,hi-lo+37-n//3),(0,0)))
    K=hi-lo+1; S=C[:K]+.5*C[12:12+K]+.33*C[19:19+K]+.25*C[24:24+K]; e=S.max(0); S=S/(e+1e-9)
    D=.12+.008*np.abs(np.subtract.outer(np.arange(K),np.arange(K))); np.fill_diagonal(D,0); T=S.shape[1]; V=S[:,0].copy(); B=np.zeros((K,T),int)
    for t in range(1,T): q=V[None,:]-D; B[:,t]=q.argmax(1); V=q.max(1)+S[:,t]
    p=np.zeros(T,int); p[-1]=V.argmax()
    for t in range(T-1,0,-1): p[t-1]=B[p[t],t]
    th=np.percentile(e,95)*10**(-38/20); o=librosa.onset.onset_strength(S=librosa.amplitude_to_db(C[:K]),sr=sr); r=C[p,np.arange(T)]; r=20*np.log10(r+1e-9); at=np.r_[np.zeros(3),r[3:]-r[:-3]]>5
    N=[];s=0
    for t in range(1,T+1):
        if t==T or p[t]!=p[s] or (at[t] and not at[t-1] and t-s>6):
            if (t-s)*h/sr>=.11 and e[s:t].mean()>th: N.append((s*h/sr,(t-s)*h/sr,p[s]+lo))
            s=t
    M=[]
    for q in N:   # notes répétées/ré-attaquées (trémolos, vibrato) fondues en une seule
        if M and M[-1][2]==q[2] and q[0]-M[-1][0]-M[-1][1]<.25: M[-1]=(M[-1][0],q[0]+q[1]-M[-1][0],q[2])
        else: M.append(q)
    return M
def run(ia,ra,ib,rb,ry):
    """plus longue suite commune comptant au moins 3 hauteurs distinctes (un battement entre deux notes d'un accord tenu n'est pas une mélodie)"""
    n,m=len(ia),len(ib); L=np.zeros((n+1,m+1),int); best=(0,0,0)
    for i in range(n):
        ok=ib==ia[i]
        if ry: ok=ok&(np.abs(rb-ra[i])<.45)
        L[i+1,1:]=np.where(ok,L[i,:-1]+1,0)
        for j in np.nonzero(L[i+1,1:]>best[0])[0]:
            k=L[i+1,j+1]
            if len(set(np.r_[0,np.cumsum(ia[i-k+1:i+1])]))>=3: best=(k,i,j)
    return best
def seq(N):
    N=np.array(N); iv=np.diff(N[:,2]).astype(int); io=np.diff(N[:,0]); r=np.r_[0,np.log2(io[1:]/io[:-1])] if len(io)>1 else np.zeros(len(io)); return iv,r,N
def cmpm(A,B):
    a,b=seq(A),seq(B); o=[]
    for ry in(True,False):
        n,i,j=run(a[0],a[1],b[0],b[1],ry); w=[int(v) for v in a[0][i-n+1:i+1]]; o.append((n+1,a[2][i-n+1,0] if n else 0,b[2][j-n+1,0] if n else 0,list(w), len(set(w))))
    return o
def chro(f):
    y,sr=librosa.load(f,sr=22050); C=librosa.feature.chroma_cens(y=librosa.effects.harmonic(y,margin=2),sr=sr,hop_length=512); n=22; return np.stack([C[:,i:i+n].mean(1) for i in range(0,C.shape[1]-n,n//2)],1)  # ~0,51 s / pas 0,26 s
def chcmp(A,B):
    A=A/(np.linalg.norm(A,axis=0)+1e-9);B=B/(np.linalg.norm(B,axis=0)+1e-9); n=400; ia=np.linspace(0,A.shape[1]-1,n).astype(int); ib=np.linspace(0,B.shape[1]-1,n).astype(int)
    c=[(A[:,ia]*np.roll(B,k,0)[:,ib]).sum(0).mean() for k in range(12)]; k=int(np.argmax(c)); q=0;kq=0
    for t in range(12):
        S=A.T@np.roll(B,t,0); v=max(diag(S,.90),0)
        if v>q: q=v;kq=t
    return c[k],k,q*.255,kq
@njit(cache=True)
def diag(S,th):
    """plus longue diagonale (tolère 2 trous et un étirement de tempo de ±1)"""
    n,m=S.shape; L=np.zeros((n,m)); b=0.
    for i in range(2,n):
        for j in range(2,m):
            z=max(L[i-1,j-1],L[i-2,j-1],L[i-1,j-2]); L[i,j]=z+1 if S[i,j]>th else max(0,z-2)
            if L[i,j]>b: b=L[i,j]
    return b
if __name__=='__main__':
    r,m=sys.argv[1:3]; q=list(map(int,sys.argv[3:])) or [48,90]; W='../wav/'; REP=T=['2_la_ville_figee.wav','6_premier_ciel.wav','5_echo_du_passe.wav']
    for lo,hi in zip(q[::2],q[1::2]):
        A,B=mel(r,lo,hi),mel(m,lo,hi); print(f'bande {librosa.midi_to_note(lo)}-{librosa.midi_to_note(hi)} : notes extraites ref {len(A)} / mien {len(B)} ; ambitus médian ref {np.percentile([x[2] for x in A],[10,50,90])} mien {np.percentile([x[2] for x in B],[10,50,90])}')
        for nm,o in zip(('intervalles+rythme','intervalles seuls  '),cmpm(A,B)): print(f'   {nm} : suite commune la plus longue = {o[0]} notes (ref {o[1]:.1f}s, mien {o[2]:.1f}s) {o[3]}')
        print('   repère (référence contre mes morceaux 2, 6, 5 sans rapport) :',[tuple(x[0] for x in cmpm(A,mel(W+t,lo,hi))) for t in T])
    # partition écrite du morceau (notes réellement jouées, piste par piste) contre la mélodie extraite de la référence
    import pickle; ev=pickle.load(open(m.replace('.wav','.ev.pkl'),'rb'))['ev']
    for k,v in ev.items():
        v=sorted((float(e[0]),float(e[1]),int(round(float(e[2])))) for e in v)
        # note supérieure à chaque attaque
        T=[]
        for e in v:
            if T and e[0]-T[-1][0]<.06: T[-1]=max(T[-1],e,key=lambda q:q[2])
            else: T.append(e)
        if len(T)<8: continue
        p=[e[2] for e in T]; lo,hi=max(24,min(p)-6),min(100,max(p)+6)
        key=(lo//6*6,-(-hi//6)*6); C_=globals().setdefault('C_',{}); C_.setdefault(key,None)
        if C_[key] is None: C_[key]=mel(r,*key)
        o=cmpm(C_[key],T); print(f'   écrit {k:12s} {len(T):4d} notes : intervalles+rythme {o[0][0]}, intervalles seuls {o[1][0]} {o[1][3]}')
    a=chro(r); c=chcmp(a,chro(m)); print('chroma : ressemblance alignée %.3f (transp. %d) ; plus longue diagonale %.1f s (transp. %d)'%c); print('   repères :',[tuple(round(float(v),3) for v in chcmp(a,chro(W+t))) for t in REP], ' identité :',chcmp(a,a)[0])
