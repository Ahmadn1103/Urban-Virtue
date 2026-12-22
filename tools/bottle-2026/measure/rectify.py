# register the label art between photos; build one flat, fused label
import numpy as np, cv2, json
R=r"C:/Users/ahmad/OneDrive/Desktop/Salam Consulting/Urban Virtue/urban_virtue/assests/bottle 2026/IMG_%s.jpeg"
lab={'0401':[(914,1876),(1811,1856),(1822,3054),(958,3084)],'0291':[(1294,2557),(2296,2548),(2311,3884),(1338,3898)],
'0328':[(1101,1988),(1897,1914),(1899,3054),(1127,3234)],'0345':[(964,1970),(1720,1996),(1732,3372),(985,3240)]}
A=1.190/.8421; W=1400; H=int(round(W*A)); dst=np.float32([(0,0),(W,0),(W,H),(0,H)])
flat={}
for n,c in lab.items():
    im=cv2.imread(R%n); M=cv2.getPerspectiveTransform(np.float32(c),dst); flat[n]=(im,M)
def warp(n,M): return cv2.warpPerspective(flat[n][0],M,(W,H),flags=cv2.INTER_CUBIC)
g=lambda i: cv2.createCLAHE(3,(8,8)).apply(cv2.cvtColor(cv2.GaussianBlur(i,(0,0),1.5),cv2.COLOR_BGR2GRAY))
base=warp('0401',flat['0401'][1]); sift=cv2.SIFT_create(6000); kb,db=sift.detectAndCompute(g(base),None); out={'0401':flat['0401'][1].tolist()}
cv2.imwrite('ref/flat_0401.png',base)
for n in ('0328','0345','0291'):
    w=warp(n,flat[n][1]); k,d=sift.detectAndCompute(g(w),None)
    m=[a for a,b in cv2.BFMatcher().knnMatch(d,db,k=2) if a.distance<.78*b.distance and np.hypot(*(np.array(k[a.queryIdx].pt)-kb[a.trainIdx].pt))<90]
    s=np.float32([k[a.queryIdx].pt for a in m]); t=np.float32([kb[a.trainIdx].pt for a in m])
    Hm,inl=cv2.findHomography(s,t,cv2.RANSAC,3); e=np.linalg.norm(cv2.perspectiveTransform(s[None],Hm)[0]-t,axis=1)[inl.ravel()>0]
    print(n,len(m),int(inl.sum()),'rms',round(float(np.sqrt((e**2).mean())),2)); M=Hm@flat[n][1]; out[n]=M.tolist(); cv2.imwrite(f'ref/flat_{n}.png',warp(n,M))
json.dump(dict(W=W,H=H,M=out),open('rect.json','w'))
