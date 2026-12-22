import numpy as np, json
exec(open('solve.py').read().split("def edge(")[0].split("names=list(P)")[1].replace("S0=","_S=")) if 0 else None
src=open('solve.py').read(); ns={}; exec(src[:src.index("def edge(")],ns); proj=ns['proj']; P=ns['P']
J=json.load(open('solve.json')); sh=J['shape']; D=sh['D']; r=sh['r']
obs={'0401':[(842,1791),(853,1752),(870,1724),(898,1708),(931,1701),(1003,1694),(1120,1687),(1697,1699),(1758,1705),(1797,1708),(1836,1722),(1869,1747),(1891,1780)],
'0291':[(1226,2475),(1240,2452),(1263,2420),(1290,2388),(1317,2370),(1349,2362),(1417,2354),(2257,2363),(2294,2370),(2325,2384),(2357,2420),(2385,2470)],
'0360':[(904,1725),(921,1698),(943,1681),(971,1670),(1021,1664),(1082,1658),(1160,1650),(1689,1656),(1744,1662),(1828,1673),(1850,1687),(1883,1712),(1903,1731)]}
def loop(inset,n=14,m=26):
    rr=max(r-inset,.004); hx=.5-inset; hz=D/2-inset; a=np.linspace(0,np.pi/2,n); pts=[]
    q=[(hx-rr,hz-rr),(-hx+rr,hz-rr),(-hx+rr,-hz+rr),(hx-rr,-hz+rr)]
    for k,(cx,cz) in enumerate(q):
        t=a+k*np.pi/2; pts.append(np.c_[cx+rr*np.cos(t),cz+rr*np.sin(t)])
        nx,nz=q[(k+1)%4]; t1=(k+1)*np.pi/2; e0=pts[-1][-1]; e1=np.array([nx+rr*np.cos(t1),nz+rr*np.sin(t1)])
        pts.append(e0+(e1-e0)*np.linspace(0,1,m)[1:-1,None])
    return np.vstack(pts)
def cloud(H,a,p,rt):
    out=[]
    for u in np.linspace(0,np.pi/2,10):
        L=loop(rt*(1-np.cos(u))); y=H-rt+rt*np.sin(u)+a*(1-np.abs(2*L[:,0])**p); out.append(np.c_[L[:,0],y,L[:,1]])
    for i in np.linspace(rt,D/2-.01,8)[1:]:
        L=loop(i); out.append(np.c_[L[:,0],H+a*(1-np.abs(2*L[:,0])**p),L[:,1]])
    return np.vstack(out)
def res(v):
    C=cloud(*v); e=[]
    for n,pts in obs.items():
        q=proj(J['cams'][n]['c'],P[n],C)
        for x,y in pts:
            d=np.abs(q[:,0]-x); sel=d<14; e.append(((q[sel,1].min() if sel.any() else y+40)-y)/4)
    return np.array(e)
best=None; rng=np.random.default_rng(1)
v=np.array([1.24,.05,2.,.07]); s=np.array([.02,.02,.5,.02]); c=(res(v)**2).sum()
for i in range(1500):
    w=v+s*rng.normal(size=4)*(.999**i); 
    if w[2]<1 or w[3]<.02 or w[3]>.14 or w[1]<0: continue
    k=(np.minimum(np.abs(res(w)),6)**2).sum()
    if k<c: v,c=w,k
print('H %.4f arch %.4f pow %.2f rt %.4f cost %.1f'%(*v,c)); print(np.round(res(v)*4,0))
J['top']=dict(H=v[0],arch=v[1],pow=v[2],rt=v[3]); json.dump(J,open('solve.json','w'),indent=1)
