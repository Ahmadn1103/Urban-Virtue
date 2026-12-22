import numpy as np, json
# f in px: 35mm-equivalent 48 -> 2x crop of a 3024x4032 frame; 24 -> 24MP frame
F48=48/43.267*np.hypot(3024,4032); F24=24/43.267*np.hypot(4284,5712)
P={
'0401':dict(f=F48,size=(2740,3654),yaw=0,label=[(914,1876),(1811,1856),(1822,3054),(958,3084)],
  sil=[(1950,841,1899),(2608,850,1893),(3000,856,1878)],bottom=3090,cap=[(950,1141,1607),(1680,1142,1595)],capb=1747,capt=804),
'0291':dict(f=F24,size=(3611,4815),yaw=0,label=[(1294,2557),(2296,2548),(2311,3884),(1338,3898)],
  sil=[(2550,1219.5,2396),(3780,1243,2360)],bottom=3905,cap=[(1440,1558,2072),(2340,1561,2060)],capb=2415,capt=1383),
'0328':dict(f=F48,size=(2757,3676),yaw=.45,label=[(1101,1988),(1897,1914),(1899,3054),(1127,3234)],
  sil=[(2000,826,1949),(2900,843,1922)],bottom=None,cap=[(1000,1166,1637),(1750,1157,1616)],capb=1838,capt=890),
'0345':dict(f=F48,size=(3024,4032),yaw=-.6,label=[(964,1970),(1720,1996),(1732,3372),(985,3240)],
  sil=[(2050,935,2106),(3120,935,2084)],bottom=None,cap=[(1000,1271,1757),(1840,1278,1746)],capb=1866,capt=884),
'0360':dict(f=F48,size=(2761,3681),yaw=np.pi,label=None,sil=[(1850,897,1912),(2850,899,1883)],bottom=2990,cap=[(850,1193,1637),(1620,1191,1623)],capb=1667,capt=778),
'0393':dict(f=F48,size=(3024,4032),yaw=np.pi,label=None,sil=[(2592,1022,2022),(3024,1037,2007)],bottom=3249,cap=[(1440,1302,1748)],capb=1964,capt=1060),
'0352':dict(f=F24,size=(3379,4505),yaw=np.pi/2,label=None,sil=[(2582,1384,1999),(3182,1376,1982)],bottom=3632,cap=[(1300,1487,1947),(2082,1462,1916)],capb=2112,capt=1171),
}
names=list(P)
# shape: D, ly0, ly1, lw, lx, R, c0, c1, r
S0=np.array([.55,.03,1.2,.85,0,.22,1.33,2.2,.06,0.]); SN=['D','ly0','ly1','lw','lx','capR','cap0','cap1','r','lrot']; NS=10
def Rm(y,p,r):
    cy,sy,cp,sp,cr,sr=np.cos(y),np.sin(y),np.cos(p),np.sin(p),np.cos(r),np.sin(r)
    return np.array([[cr,-sr,0],[sr,cr,0],[0,0,1]])@np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])
def proj(c,ph,X):   # c: yaw,pitch,roll,tx,ty,logz,cx,cy,logf
    Q=np.asarray(X,float)@Rm(*c[:3]).T+[c[3],c[4],0]; z=np.exp(c[5])-Q[:,2]; f=ph['f']*np.exp(c[8])
    return np.c_[c[6]+f*Q[:,0]/z, c[7]-f*Q[:,1]/z]
def slice_(D,r,y,n=10):
    a=np.linspace(0,np.pi/2,n); pts=[]
    for sx,sz,o in ((1,1,0),(-1,1,1),(-1,-1,2),(1,-1,3)):
        t=a+o*np.pi/2; pts.append(np.c_[sx*(.5-r)+r*np.cos(t),np.full(n,y),sz*(D/2-r)+r*np.sin(t)])
    return np.vstack(pts)
T=np.linspace(0,2*np.pi,72,endpoint=False)
def ring(R,y): return np.c_[R*np.cos(T),np.full(72,y),R*np.sin(T)]
def edge(c,ph,mk,row,lo,hi):
    a=proj(c,ph,mk(lo));b=proj(c,ph,mk(hi)); out=[]
    for fn in (np.argmin,np.argmax):
        i=fn(a[:,0]);j=fn(b[:,0]); t=(row-a[i,1])/(b[j,1]-a[i,1]); out.append(a[i,0]+t*(b[j,0]-a[i,0]))
    return out
def resid(x,detail=False):
    s=x[:NS]; D,ly0,ly1,lw,lx,R,c0,c1,r,lr=s; out=[]; info={}
    for k,n in enumerate(names):
        ph=P[n]; c=x[NS+9*k:NS+9+9*k]; e=[]
        if ph['label']:
            X=[(lx-lw/2,ly1,D/2),(lx+lw/2,ly1,D/2),(lx+lw/2,ly0,D/2),(lx-lw/2,ly0,D/2)]
            ym=(ly0+ly1)/2; X=[(lx+(a-lx)*np.cos(lr)-(b-ym)*np.sin(lr),ym+(a-lx)*np.sin(lr)+(b-ym)*np.cos(lr),q) for a,b,q in X]
            e+=list(((proj(c,ph,X)-np.array(ph['label']))/3).ravel())
        for row,l,rr in ph['sil']:
            m=edge(c,ph,lambda y:slice_(D,r,y),row,.2,1.0); e+=[(m[0]-l)/3,(m[1]-rr)/3]
        for row,l,rr in ph['cap']:
            m=edge(c,ph,lambda y:ring(R,y),row,c0,c1-.05); e+=[(m[0]-l)/3,(m[1]-rr)/3]
        e.append((proj(c,ph,ring(R,c0))[:,1].max()-ph['capb'])/4)
        e.append((proj(c,ph,ring(R-.02,c1))[:,1].min()-ph['capt'])/6)
        if ph['bottom']: e.append((proj(c,ph,slice_(D-.05,r,0))[:,1].max()-ph['bottom'])/6)
        info[n]=np.round(np.array(e),1)
        full=ph['size']==(3024,4032); sp=15 if full else 150
        e+=[(c[6]-ph['size'][0]/2)/sp,(c[7]-ph['size'][1]/2)/sp,c[8]/.02]
        out+=e
    out+=[(r-.06)/.02]
    return (np.array(out),info) if detail else np.array(out)
x=[*S0]
for n in names:
    ph=P[n]; w=ph['sil'][0]; pxw=(w[2]-w[1])/(1.0 if abs(np.sin(ph['yaw']))<.9 else .58)
    if n in('0328','0345'): pxw=(w[2]-w[1])/1.15
    z=ph['f']/pxw; xc=(ph['cap'][0][1]+ph['cap'][0][2])/2; yb=ph['capb']
    x+=[ph['yaw'],.12,0,(xc-ph['size'][0]/2)/pxw,-1.33+(ph['size'][1]/2-yb)/pxw,np.log(z),ph['size'][0]/2,ph['size'][1]/2,0]
x=np.array(x); lam=1e-2; r0=resid(x); c0=r0@r0
for it in range(120):
    J=np.empty((len(r0),len(x)))
    for i in range(len(x)):
        h=1e-5*max(1,abs(x[i])); y=x.copy(); y[i]+=h; J[:,i]=(resid(y)-r0)/h
    A=J.T@J; g=J.T@r0; ok=False
    for _ in range(12):
        dx=np.linalg.solve(A+lam*np.diag(np.diag(A)+1e-9),-g); r1=resid(x+dx); c1=r1@r1
        if c1<c0: ok=True; break
        lam*=4
    if not ok: break
    done=(c0-c1)/c0<1e-7; x=x+dx; r0=r1; c0=c1; lam=max(lam/5,1e-9)
    if done: break
cov=np.linalg.pinv(J.T@J)
print('cost',round(c0,1),'n',len(r0),'iters',it)
for n,v,s in zip(SN,x[:NS],np.sqrt(np.diag(cov))[:NS]): print(f'{n:5s} {v:.4f} ±{s:.4f}')
_,info=resid(x,True)
for k,n in enumerate(names):
    c=x[NS+9*k:NS+9+9*k]; print(n,'yaw %.1f pitch %.1f roll %.1f z %.2f pp %.0f,%.0f f*%.3f'%(*np.degrees(c[:3]),np.exp(c[5]),c[6],c[7],np.exp(c[8])),info[n])
json.dump({'shape':dict(zip(SN,x[:NS])),'cams':{n:{'c':list(x[NS+9*k:NS+9+9*k]),'f':P[n]['f'],'size':P[n]['size']} for k,n in enumerate(names)}},open('solve.json','w'),indent=1)
