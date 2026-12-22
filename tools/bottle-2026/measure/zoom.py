# zoom.py out  photo:x0,y0,x1,y1[:scale] ...  -> contact sheet of full-res crops with a labelled pixel grid
import sys
from PIL import Image,ImageOps,ImageDraw,ImageFont
SRC=r"C:/Users/ahmad/OneDrive/Desktop/Salam Consulting/Urban Virtue/urban_virtue/assests/bottle 2026/IMG_%s.jpeg"
f=ImageFont.truetype("C:/Windows/Fonts/consola.ttf",15)
tiles=[]
for a in sys.argv[2:]:
    p=a.split(":"); x0,y0,x1,y1=map(int,p[1].split(",")); s=float(p[2]) if len(p)>2 else 2
    im=ImageOps.exif_transpose(Image.open(SRC%p[0])).convert("RGB").crop((x0,y0,x1,y1))
    im=ImageOps.autocontrast(im,cutoff=.5).resize((int((x1-x0)*s),int((y1-y0)*s)),Image.BICUBIC); d=ImageDraw.Draw(im)
    step=next(k for k in (10,20,25,50,100,200) if k*s>=48)
    for x in range((x0//step+1)*step,x1,step):
        d.line([((x-x0)*s,0),((x-x0)*s,im.height)],fill=(0,255,255) if x%(step*2)==0 else (0,130,130)); d.text(((x-x0)*s+2,1),str(x),font=f,fill=(255,255,0),stroke_width=2,stroke_fill=(0,0,0))
    for y in range((y0//step+1)*step,y1,step):
        d.line([(0,(y-y0)*s),(im.width,(y-y0)*s)],fill=(0,255,255) if y%(step*2)==0 else (0,130,130)); d.text((2,(y-y0)*s+1),str(y),font=f,fill=(255,255,0),stroke_width=2,stroke_fill=(0,0,0))
    d.text((6,im.height-20),a,font=f,fill=(255,120,120),stroke_width=2,stroke_fill=(0,0,0)); tiles.append(im)
W=max(sum(t.width for t in tiles[i:i+3])+20 for i in range(0,len(tiles),3)); rows=[tiles[i:i+3] for i in range(0,len(tiles),3)]
sheet=Image.new("RGB",(W,sum(max(t.height for t in r)+8 for r in rows)),(40,0,40)); y=0
for r in rows:
    x=0
    for t in r: sheet.paste(t,(x,y)); x+=t.width+8
    y+=max(t.height for t in r)+8
sheet.save(sys.argv[1],quality=92); print(sheet.size)
