import numpy as np, json
from scipy.optimize import least_squares
src=open('solve.py').read(); ns={}; exec(src.replace("x=[*S0]","raise SystemExit") if 0 else src[:src.index("x=[*S0]")],ns)
P,names,NS,proj,resid=ns['P'],ns['names'],ns['NS'],ns['proj'],ns['resid']
s2=open('shoulder.py').read(); a=s2.index("obs={"); b=s2.index("def loop"); exec(s2[a:b])
obs['0352']=[(1399,2182),(1419,2147),(1444,2122),(1949,2132),(1979,2167)]
J=json.load(open('solve.json')); x0=[J['shape'][k] for k in ns['SN']]
for n in names: x0+=J['cams'][n]['c']
top0=[1.25,.04,2.5,.06,.03]; x0=np.array(x0+top0)
def loop(inset,D,r,n=8,m=34):
    rr=np.maximum(r-inset,.004); hx=.5-inset; hz=D/2-inset; a=np.linspace(0,np.pi/2,n); pts=[]
    q=[(hx-rr,hz-rr),(-hx+rr,hz-rr),(-hx+rr,-hz+rr),(hx-rr,-hz+rr)]
    for k,(cx,cz) in enumerate(q):
        t=a+k*np.pi/2; pts.append(np.c_[cx+rr*np.cos(t),cz+rr*np.sin(t)])
        nx,nz=q[(k+1)%4]; t1=(k+1)*np.pi/2; e0=pts[-1][-1]; e1=np.array([nx+rr*np.cos(t1),nz+rr*np.sin(t1)])
        pts.append(e0+(e1-e0)*np.linspace(0,1,m)[1:-1,None])
    return np.vstack(pts)
def crown(X,Z,D,a,p,bz): return a*(1-np.abs(2*X)**p)+bz*(1-(2*Z/D)**2)
def cloud(v,D,r):
    H,a,p,rt,bz=v; out=[]
    for u in np.linspace(0,np.pi/2,12):
        L=loop(rt*(1-np.cos(u)),D,r); out.append(np.c_[L[:,0],H-rt+rt*np.sin(u)+crown(L[:,0],L[:,1],D,a,p,bz),L[:,1]])
    for i in np.linspace(rt,D/2-.01,10)[1:]:
        L=loop(i,D,r); out.append(np.c_[L[:,0],H+crown(L[:,0],L[:,1],D,a,p,bz),L[:,1]])
    return np.vstack(out)
def top(x):
    v=x[-5:]; C=cloud(v,x[0],x[8]); e=[]
    for n,pts in obs.items():
        k=names.index(n); q=proj(x[NS+9*k:NS+9+9*k],P[n],C)
        for X,Y in pts:
            d=q[:,0]-X; w=np.abs(d)<16; e.append(((q[w,1]+np.abs(d[w])*.3).min()-Y)/5 if w.any() else 8)
    return np.array(e)
f=lambda x: np.r_[resid(x[:-5]),top(x),(x[-3]-2.5)/1.5]
s=least_squares(f,x0,x_scale=np.maximum(np.abs(x0),.05),diff_step=3e-5,loss='soft_l1',max_nfev=25)
x=s.x; print('cost',round(s.cost,1)); 
for n,v in zip(ns['SN']+['H','arch','pow','rt','domeZ'],np.r_[x[:NS],x[-5:]]): print(n,round(float(v),4))
print('top px',np.round(top(x)*5).astype(int))
json.dump({'shape':dict(zip(ns['SN'],x[:NS])),'top':dict(zip(['H','arch','pow','rt','domeZ'],x[-5:])),'cams':{n:{'c':list(x[NS+9*k:NS+9+9*k]),'f':P[n]['f'],'size':P[n]['size']} for k,n in enumerate(names)}},open('joint.json','w'),indent=1)
