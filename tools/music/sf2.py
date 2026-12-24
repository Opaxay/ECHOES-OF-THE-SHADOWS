import struct,numpy as np
class SF2:
    def __init__(s,path):
        d=open(path,'rb').read(); s.d=d; s.c={}
        def walk(a,b):
            while a<b-8:
                i=d[a:a+4]; n=struct.unpack('<I',d[a+4:a+8])[0]
                if i in(b'RIFF',b'LIST'): walk(a+12,a+8+n)
                else: s.c[i.decode()]=(a+8,n)
                a+=8+n+(n&1)
        walk(0,len(d))
        rd=lambda k,f:[struct.unpack(f,d[o:o+struct.calcsize(f)]) for o in range(s.c[k][0],s.c[k][0]+s.c[k][1],struct.calcsize(f))]
        s.phdr=rd('phdr','<20sHHHIII');s.pbag=rd('pbag','<HH');s.pgen=rd('pgen','<HH');s.inst=rd('inst','<20sH');s.ibag=rd('ibag','<HH');s.igen=rd('igen','<HH');s.shdr=rd('shdr','<20sIIIIIBbHH')
    def smp(s,h):
        o=s.c['smpl'][0]; return np.frombuffer(s.d,'<i2',h[2]-h[1],o+2*h[1]).astype(np.float32)/32768
    def preset(s,name=None,bank=0,num=None):
        """regions: dict(root,lo,hi,vlo,vhi,data,ls,le,sr,pan,fine)"""
        out=[]
        for k,p in enumerate(s.phdr[:-1]):
            nm=p[0].split(b'\0')[0].decode('latin1')
            if (name and nm!=name) or (num is not None and (p[1]!=num or p[2]!=bank)): continue
            for bi in range(p[3],s.phdr[k+1][3]):
                g=dict(s.pgen[s.pbag[bi][0]:s.pbag[bi+1][0]])
                if 41 not in g: continue
                I=s.inst[g[41]]; gl={}
                for q,ib in enumerate(range(I[1],s.inst[g[41]+1][1])):
                    z=dict(s.igen[s.ibag[ib][0]:s.ibag[ib+1][0]])
                    if 53 not in z:
                        if q==0: gl=z
                        continue
                    z={**gl,**z}; h=s.shdr[z[53]]; kr=z.get(43,127<<8); vr=z.get(44,127<<8); sg=lambda v:v-65536 if v>32767 else v
                    out.append(dict(preset=nm,inst=I[0].split(b'\0')[0].decode('latin1'),name=h[0].split(b'\0')[0].decode('latin1'),root=z.get(58,h[6]) if z.get(58,65535)<128 else h[6],lo=kr&255,hi=kr>>8,vlo=vr&255,vhi=vr>>8,h=h,ls=h[3]-h[1],le=h[4]-h[1],sr=h[5],pan=sg(z.get(17,0))/500,cents=sg(z.get(52,0))+100*sg(z.get(51,0))+h[7]))
        return out
if __name__=='__main__':
    import sys
    S=SF2('/tmp/claude-0/s/199910938364/scratchpad/audio/music/dl/fluid/usr/share/sounds/sf2/FluidR3_GM.sf2')
    for n in (10,8,52,53,42,48,49,91,92,99,46,14): 
        r=S.preset(num=n); print('##',n,r[0]['preset'],len(r))
        for z in r[:60]: 
            if n in(10,8,52,53,99,92): print('  ',z['name'],'root',z['root'],z['lo'],z['hi'],'v',z['vlo'],z['vhi'],'sr',z['sr'],'dur%.2f'%((z['h'][2]-z['h'][1])/z['sr']),'loop%.2f'%((z['le']-z['ls'])/z['sr']),'pan',z['pan'],z['cents'])
