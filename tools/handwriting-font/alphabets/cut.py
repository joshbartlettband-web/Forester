import numpy as np, pickle, json
from seg import seg, LINES
samples=[];picks={}
SKIP={(11,5),(11,7)}
for pn in (7,11):
    lab,out=seg(pn)
    for li,gs in enumerate(out):
        if (pn,li) in SKIP: continue
        hs=np.median([g['y1']-g['y0'] for g in gs])
        gs=[g for g in gs if g['y1']-g['y0']>0.25*hs]
        s=LINES[pn][li]
        if len(gs)!=len(s): print('skip',pn,li,len(gs),len(s)); continue
        low=s.islower()
        # baseline: median bottom of letters without descenders; x-height from letters without ascenders/descenders
        plain=[g for g,ch in zip(gs,s) if ch in 'acemnorsuvwxz'] if low else gs
        base=float(np.median([g['y1'] for g in plain])); xh=float(np.median([g['y1']-g['y0'] for g in plain]))
        if not low: xh*=0.62
        for g,ch in zip(gs,s):
            x0,y0,x1,y1=g['x0'],g['y0'],g['x1'],g['y1']
            m=np.isin(lab[y0:y1,x0:x1],g['ids'])
            picks.setdefault(ch,[]).append(len(samples))
            samples.append({"src":f"p{pn}","box":[x0,y0,x1,y1],"base":base,"xh":xh,"mask":np.packbits(m),"shape":m.shape,"cluster":0,"dist":0.0})
for ch in picks: picks[ch]=picks[ch][:3]
import os;os.makedirs('hw',exist_ok=True)
pickle.dump(samples,open('hw/samples.pkl','wb'));json.dump(picks,open('hw/picks.json','w'))
print(len(samples),{k:len(v) for k,v in sorted(picks.items())})
