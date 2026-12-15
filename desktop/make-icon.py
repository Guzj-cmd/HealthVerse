"""Draw a multi-resolution Windows application icon from the brand geometry."""
from PIL import Image, ImageDraw, ImageFilter
from math import hypot
from pathlib import Path
from io import BytesIO
import struct

def tile(size):
    scale=2
    n=512*scale
    layer=Image.new('RGBA',(n,n))
    def gradient(bounds,r,top,bottom,glow=0):
        box=tuple(i*scale for i in bounds)
        mask=Image.new('L',(n,n))
        ImageDraw.Draw(mask).rounded_rectangle(box,r*scale,fill=255)
        fill=Image.new('RGBA',(512,512))
        for y in range(512):
            for x in range(512):
                t=min(1,max(0,(.77*y+.23*x)/480))
                h=glow*max(0,1-hypot(x-100,y-20)/345)**2
                fill.putpixel((x,y),tuple(min(255,round(a*(1-t)+b*t+h)) for a,b in zip(top,bottom))+(255,))
        layer.paste(fill.resize((n,n)),(0,0),mask)
    gradient((19,21,493,497),134,(31,116,223),(12,57,163))
    gradient((18,14,494,473),134,(155,231,255),(38,133,255))
    gradient((24,22,488,463),129,(55,176,255),(20,79,227),73)
    def mark(offset,color):
        d=ImageDraw.Draw(layer)
        def stroke(coords,width):
            xy=[(x*scale,(y+offset)*scale) for x,y in coords]
            d.line(xy,color,width*scale,joint='curve')
            a=width*scale//2
            for x,y in xy:d.ellipse((x-a,y-a,x+a,y+a),fill=color)
        stroke([(131,129),(131,350)],53)
        stroke([(335,129),(335,350)],53)
        stroke([(131,239),(191,239),(219,178),(251,303),(280,239),(408,239)],29 if size>24 else 38)
    mark(11,(21,85,183,255))
    mark(0,(255,255,255,255))
    d=ImageDraw.Draw(layer)
    def orb(x,y,r,col):
        d.ellipse(tuple(v*scale for v in (x-r,y-r,x+r,y+r)),fill=col)
    orb(406,239,45,'#246DE6')
    orb(406,239,36,'#F96237')
    orb(406,235,33,'#FF924B')
    orb(400,226,19,'#FFB563')
    orb(395,222,9,'#FFE7B4')
    return layer.resize((size,size),Image.Resampling.LANCZOS)

sizes=(16,20,24,32,40,48,64,96,128,256)
icons={k:tile(16 if k<=24 else 256) for k in (16,256)}
offset=6+len(sizes)*16
header=struct.pack('<HHH',0,1,len(sizes))
body=b''
for size in sizes:
    png=BytesIO()
    (tile(size) if size<=24 else icons[256].resize((size,size),Image.Resampling.LANCZOS)).save(png,'PNG')
    data=png.getvalue()
    header+=struct.pack('<BBBBHHII',size%256,size%256,0,0,1,32,len(data),offset)
    offset+=len(data)
    body+=data
Path(__file__).with_name('HealthVerse.ico').write_bytes(header+body)
icons[256].save(Path(__file__).with_name('HealthVerse.png'))
