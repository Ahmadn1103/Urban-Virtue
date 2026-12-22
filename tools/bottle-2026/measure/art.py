import cv2,numpy as np
srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,0,None)**(1/2.4)-.055)
r=np.load('ref/ratio.npy').astype(np.float32); s=np.load('ref/r0328.npy').astype(np.float32); H,W=r.shape[:2]
film=np.median(r[950:1000,300:1100].reshape(-1,3),0); r/=film; s/=np.median(s[950:1000,300:1100].reshape(-1,3),0)
r=np.clip(r,0,1.6)
# saturation tells flower from film and black
sm=cv2.GaussianBlur(r,(0,0),1.2); mx,mn=sm.max(2),sm.min(2); sat=(mx-mn)/np.maximum(mx,.05)
B,G,Rr=cv2.split(sm); purple=(sat>.42)&(G<Rr*.75)&(G<B*.8); green=(sat>.38)&(G>B*1.25)&(G>=Rr*.95)
pc=lambda m:np.median(r[m&(sat>np.percentile(sat[m],60))].reshape(-1,3),0)
P,Gc=pc(purple),pc(green); print('purple rgb',(srgb(P[::-1])*255).round(),'green rgb',(srgb(Gc[::-1])*255).round())
# coverage of each ink by least squares against white film
def cover(ink):
    d=1-ink; return ((1-r)*d).sum(2)/(d*d).sum()
near=lambda m,k:cv2.dilate(cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3))),cv2.getStructuringElement(2,(k,k)))
def biggest(m,lo):  # drop specks
    n,l,st,_=cv2.connectedComponentsWithStats(m); keep=np.isin(l,[i for i in range(1,n) if st[i,4]>lo]); return keep.astype(np.uint8)
mp=biggest(near(purple,13),2500); mg=biggest(near(green,11),1500)
yy,xx=np.mgrid[:H,:W]
Gl=cv2.GaussianBlur(r[...,1],(0,0),.6); Bl=cv2.GaussianBlur(r[...,0],(0,0),.6)
gmin=np.percentile(Gl[purple],2); bmin=np.percentile(Bl[green],3); print('gmin',gmin,'bmin',bmin)
ap=np.clip((1-Gl)/(1-gmin),0,1)*mp; ag=np.clip((1-Bl)/(1-bmin),0,1)*mg
both=(mp>0)&(mg>0); gg=cv2.GaussianBlur((G-(Rr+B)/2),(0,0),1.5)
ap[both&(gg>0)]=0; ag[both&(gg<=0)]=0
soft=lambda a,lo,hi:(lambda t:t*t*(3-2*t))(np.clip((a-lo)/(hi-lo),0,1))
ap=np.clip((ap-.06)/.9,0,1).astype(np.float32); ag=np.clip((ag-.08)/.86,0,1).astype(np.float32)
# the frame is cut a hair inside the film: carry the art out to the very edge
def edge(a,m=9,b=22):
    a=a.copy()
    for i in range(m): a[:,i]=a[:,m]; a[:,W-1-i]=a[:,W-1-m-6]
    a[:, W-16:]=a[:,W-17:W-16]
    for i in range(b): a[H-1-i]=a[H-1-b]
    a[:4]=a[4]; return a
ap,ag=edge(ap),edge(ag)
# black: darkness, away from the flowers, edges redrawn at twice the size
y=r.mean(2); y[1790:1910,360:1010]=cv2.GaussianBlur(s.mean(2),(0,0),.8)[1790:1910,360:1010]
bg=cv2.GaussianBlur(cv2.dilate(cv2.GaussianBlur(y,(0,0),3),np.ones((41,41))),(0,0),20)
k=np.clip((bg-y)/(bg*.80),0,1); fl=cv2.dilate(np.maximum(mp,mg),np.ones((5,5)))
z=np.zeros((H,W),np.uint8); cv2.circle(z,(682,535),452,1,-1); z[985:1130,170:1190]=1; z[1140:1260,425:930]=1; z[1800:1900,370:1000]=1
k=k*z*(1-fl)
k2=cv2.resize(k,(W*2,H*2),interpolation=cv2.INTER_CUBIC); g=cv2.GaussianBlur(k2,(0,0),2.6)
kk=soft(cv2.GaussianBlur(k2,(0,0),1.8),.60,.74); ex=soft(cv2.GaussianBlur(k2,(0,0),1.6),.52,.68); kk[3580:3830,720:2020]=ex[3580:3830,720:2020]
kk=(kk*biggest((kk>.4).astype(np.uint8),260)).astype(np.float32) if 0 else kk
m=biggest(cv2.dilate((kk>.35).astype(np.uint8),np.ones((3,3))),420); kk=(kk*m).astype(np.float32)
OW=2048; OH=int(round(OW*H/W)); f=lambda a:np.clip(cv2.resize(a.astype(np.float32),(OW,OH),interpolation=cv2.INTER_AREA if a.shape[1]>OW else cv2.INTER_CUBIC),0,1)
ap,ag,kk=f(ap),f(ag),f(kk); PC=np.array([186,58,190])/255.; GC=np.array([122,184,66])/255.; KC=np.array([28,28,30])/255.
A=1-(1-ap)*(1-ag)*(1-kk); w=np.stack([ap,ag,kk],-1); w=np.where(w.sum(-1,keepdims=True)>.02,w,0)
# colour runs a little past each ink's edge so nothing fringes when scaled
num=sum(cv2.GaussianBlur(w[...,i],(0,0),3)[...,None]*c for i,c in enumerate((PC,GC,KC))); den=cv2.GaussianBlur(w.sum(-1),(0,0),3)[...,None]
near_=w.sum(-1,keepdims=True); own=(w[...,0:1]*PC+w[...,1:2]*GC+w[...,2:3]*KC)/np.maximum(near_,1e-4)
C=np.where(near_>.08,own,num/np.maximum(den,1e-5)); C=np.where(den<1e-4,PC,C)
from PIL import Image
im=Image.fromarray((np.dstack([np.clip(C,0,1),A])*255).round().astype(np.uint8),'RGBA'); im.save('label-art-2048.png')
bgc=Image.new('RGBA',im.size,(232,231,228,255)); bgc.alpha_composite(im); bgc.convert('RGB').save('ref/art-on-film-2048.png'); print(im.size)
