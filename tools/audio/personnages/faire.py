"""LES SONS DES PERSONNAGES.
  python3 faire.py [préfixe...]     synthétise et livre dans public/audio/sfx (tout, ou ce qui commence par l'un des préfixes)
  python3 faire.py --essai <dossier> [préfixe...]   même chose, ailleurs, pour écouter avant de livrer
Prérequis : numpy, scipy, numba, pyworld, ffmpeg, curl. Une fois livré : python3 ../livrer.py manifeste, et python3 sources.py pour les crédits"""
import sys,os,json; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from concurrent.futures import ProcessPoolExecutor
import livrer,sources
def sons():
    import voix,chien,veilleur,rue,dormeurs; return {**voix.SONS,**chien.SONS,**veilleur.SONS,**rue.SONS,**dormeurs.SONS}
def un(a):
    id,k,ou=a; livrer.SFX=ou; fn,n,r=sons()[id]; sources.SERVIS.clear(); nom=f'{id}_{k+1}'; c=r['cible']      # une même voix ne chuchote pas aussi fort qu'elle crie : `cible` peut donner un niveau par prise
    livrer.livre(fn(livrer.graine(nom),k),nom,3,**{**r,'cible':c[k] if isinstance(c,tuple) else c}); return id,sorted(sources.SERVIS)
if __name__=='__main__':
    a=sys.argv[1:]; ou=livrer.SFX
    if a[:1]==['--essai']: ou=os.path.abspath(a[1]); a=a[2:]; os.makedirs(ou,exist_ok=True)
    S=sons(); taches=[(id,k,ou) for id in livrer.choisis(S,a) for k in range(S[id][1])]; usage={}
    with ProcessPoolExecutor(int(os.environ.get('COEURS',3))) as p:
        for id,cles in p.map(un,taches):
            for c in cles: usage.setdefault(c,set()).add(id)
    # qui a servi à quoi : de quoi écrire les crédits
    j=os.path.join(livrer.ROOT,'usage.json'); vieux={c:set(v) for c,v in json.load(open(j)).items()} if os.path.exists(j) else {}; faits={t[0] for t in taches}
    for c in set(vieux)|set(usage): usage[c]=usage.get(c,set())|(vieux.get(c,set())-faits)
    json.dump({c:sorted(v) for c,v in sorted(usage.items()) if v},open(j,'w'),indent=1)
