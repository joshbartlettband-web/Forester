import numpy as np, json, sys
from PIL import Image, ImageDraw
from scipy import ndimage
LINES={7:["ABCDEFGHIJ","KLMNOPQRSTUV","WXYZ","abcdefghijklmn","opqrstuvwxyz","ABCDEFGHIJK","LMNOPQRSTUV","WXYZ"],
       11:["ABCDEFGHIJK","LMNOPQRSTUVW","XYZ","abcdefghijkl","mnopqrstuvwxyz","abcdefghijklmnop","qrstuvwxyz","ABCDEFGHIJKLM","NOPQRSTUVWXYZ"]}
def seg(pn):
    a=np.asarray(Image.open(f'pg{pn}.png'));ink=a<170
    ink=ndimage.binary_closing(ink,iterations=1)
    lab,n=ndimage.label(ink,structure=np.ones((3,3)));objs=ndimage.find_objects(lab)
    comps=[dict(id=i+1,x0=s[1].start,x1=s[1].stop,y0=s[0].start,y1=s[0].stop,area=int((lab[s]==i+1).sum())) for i,s in enumerate(objs) if s is not None]
    comps=[c for c in comps if c['area']>6]
    for c in comps:c['cy']=(c['y0']+c['y1'])/2
    L=LINES[pn];k=len(L)
    # split into lines by the k-1 largest gaps in sorted cy of big components
    big=sorted([c for c in comps if c['area']>60],key=lambda c:c['cy'])
    cys=np.array([c['cy'] for c in big]);gaps=np.diff(cys);cut=sorted(np.argsort(gaps)[-(k-1):])
    bounds=[(cys[i]+cys[i+1])/2 for i in cut]
    def line_of(c): return int(np.searchsorted(bounds,c['cy']))
    out=[]
    for li in range(k):
        cs=sorted([c for c in comps if line_of(c)==li],key=lambda c:c['x0'])
        groups=[]
        for c in cs:
            g=next((g for g in groups if min(c['x1'],g['x1'])-max(c['x0'],g['x0'])>0.35*min(c['x1']-c['x0'],g['x1']-g['x0'])),None)
            if g: g['ids'].append(c['id']);g['x0']=min(g['x0'],c['x0']);g['x1']=max(g['x1'],c['x1']);g['y0']=min(g['y0'],c['y0']);g['y1']=max(g['y1'],c['y1'])
            else: groups.append(dict(ids=[c['id']],x0=c['x0'],x1=c['x1'],y0=c['y0'],y1=c['y1']))
        groups.sort(key=lambda g:g['x0'])
        print(pn,li,L[li],len(L[li]),len(groups))
        out.append(groups)
    return lab,out
if __name__=='__main__':
    for pn in (7,11):
        lab,out=seg(pn);im=Image.open(f'pg{pn}.png').convert('RGB');d=ImageDraw.Draw(im)
        for li,gs in enumerate(out):
            for j,g in enumerate(gs):d.rectangle([g['x0'],g['y0'],g['x1'],g['y1']],outline='red');d.text((g['x0'],g['y0']-12),LINES[pn][li][j] if j<len(LINES[pn][li]) else '?',fill='blue')
        im.thumbnail((1100,1600));im.save(f'seg{pn}.jpg')
