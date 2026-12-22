import cv2,numpy as np
N=['0401','0328','0345','0291']
im={n:cv2.imread(f'ref/flat_{n}.png').astype(np.float32)/255 for n in N}; H,W=im['0401'].shape[:2]
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4).astype(np.float32); srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,0,None)**(1/2.4)-.055)
def field(a):  # film brightness with the ink taken out: masked blur, wide where the ink is wide
    mx,mn=a.max(2),a.min(2); y=a.mean(2); loc=cv2.blur(cv2.dilate(y,np.ones((31,31))),(61,61))
    ink=((mx-mn)>.10*np.maximum(mx,.05)+.02)|(y<.72*loc); ink=cv2.dilate(ink.astype(np.uint8),np.ones((9,9)))
    ink[:14]=ink[-26:]=1; ink[:,:14]=ink[:,-14:]=1
    keep=1-ink.astype(np.float32); out=np.zeros_like(a); left=np.ones(a.shape[:2],np.float32)
    for s in (10,25,60,160):
        w=cv2.GaussianBlur(keep,(0,0),s); v=cv2.GaussianBlur(a*keep[...,None],(0,0),s)/np.maximum(w,1e-4)[...,None]
        t=np.clip(w/.35,0,1)*left if s<160 else left; out+=v*t[...,None]; left=left-t
    return cv2.GaussianBlur(out,(0,0),6)
R={}
for n in N:
    a=lin(im[n]); R[n]=np.clip(a/np.maximum(field(a),1e-3),0,2.5)
g=lambda r:(np.clip(cv2.GaussianBlur(r,(0,0),1.6)[...,1],0,1.2)/1.2*255).astype(np.uint8)
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); gx,gy=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32)); ref=g(R['0328'])
for n in N:
    if n=='0328': continue
    f=dis.calc(ref,g(R[n]),None); f=cv2.GaussianBlur(np.clip(f,-6,6),(0,0),14); print(n,'mean shift',np.abs(f).mean().round(2))
    R[n]=cv2.remap(R[n],gx+f[...,0],gy+f[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
st=np.stack([R[n] for n in N]); wt=np.array([1.,1.4,.9,.8])[:,None,None,None]
med=np.median(st,0); dev=np.exp(-((st-med)/.25)**2)*wt; r=(st*dev).sum(0)/dev.sum(0)   # robust mean
np.save('ref/ratio.npy',r.astype(np.float16)); cv2.imwrite('ref/ratio.png',(np.clip(srgb(r/1.25),0,1)*255).astype(np.uint8))
print('film',np.median(r,(0,1)))
np.save('ref/r0328.npy',R['0328'].astype(np.float16)); np.save('ref/r0345.npy',R['0345'].astype(np.float16))
