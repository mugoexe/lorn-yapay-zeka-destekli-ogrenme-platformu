"""Analyse one PDF page locally. Pixel-derived values are estimates unless labelled."""
import json
import math
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from collections import Counter

import cv2 as cv
import numpy as np

cv.setNumThreads(1)
pdf, page = sys.argv[1:3]
args = ['-f', page, '-l', page]
def call(cmd):
    return subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=True, timeout=10).stdout

image = cv.imdecode(np.frombuffer(call(['pdftoppm', *args, '-scale-to', '1600', '-singlefile', '-png', pdf]), np.uint8), cv.IMREAD_COLOR)
h, w = image.shape[:2]
hsv = cv.cvtColor(image, cv.COLOR_BGR2HSV)
sat = ((hsv[:,:,1] > 60) & (hsv[:,:,2] > 55)).astype('uint8')
gray = cv.cvtColor(image, cv.COLOR_BGR2GRAY)

def text_boxes():
    doc = ET.fromstring(call(['pdftotext', *args, '-bbox', pdf, '-']))
    root = doc.find('.//{*}page')
    if root is None:
        return []
    sx, sy = w/float(root.get('width')), h/float(root.get('height'))
    boxes = []
    for word in root.findall('.//{*}word'):
        x, y, right, bottom = [float(word.get(k)) for k in ('xMin','yMin','xMax','yMax')]
        boxes.append(((x+right)*sx/2, (y+bottom)*sy/2, right*sx, (word.text or '').strip()))
    return boxes

def num(label):
    s = label.replace('−','-').strip('%').replace(',','.')
    return float(s) if re.fullmatch(r'-?\d{1,10}(?:\.\d{1,6})?', s) else None

def fit_axis(boxes, left):
    candidates = [(x,y,r,num(s),s) for x,y,r,s in boxes if r<left-3 and num(s) is not None]
    best = None
    for x,y,r,value,txt in candidates[:100]:
        ticks = sorted([t for t in candidates if abs(t[2]-r)<10 or abs(t[0]-x)<6],key=lambda t:t[1])
        if len(ticks)<3 or len(ticks)>35 or ticks[-1][1]-ticks[0][1]<h*.13:
            continue
        ys = np.array([t[1] for t in ticks])
        vals = np.array([t[3] for t in ticks])
        if not np.all(np.diff(vals)<0) or min(np.diff(ys))<6:
            continue
        slope, offset = np.polyfit(ys,vals,1)
        if np.max(np.abs((vals-offset)/slope-ys))>3.5:
            continue
        axis = dict(m=float(slope),b=float(offset),lo=float(vals[-1]),hi=float(vals[0]),bottom=float(ys[-1]),unit='%' if all('%' in t[4] for t in ticks) else '',ticks=len(ticks))
        if best is None or len(ticks)>best['ticks']:
            best=axis
    return best

def contours(mask):
    return cv.findContours(mask,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)[0]

def pie():
    # A complete disk, with consistent colour on three concentric circles.
    for c in sorted(contours(cv.morphologyEx(sat,cv.MORPH_CLOSE,np.ones((7,7),np.uint8))),key=cv.contourArea,reverse=True)[:4]:
        (cx,cy),r=cv.minEnclosingCircle(c)
        if r<min(w,h)*.08 or cv.contourArea(c)<math.pi*r*r*.92:
            continue
        a=np.arange(1440)*math.pi/720
        def ring(k):
            xs=np.clip(np.rint(cx+np.sin(a)*r*k).astype(int),0,w-1)
            ys=np.clip(np.rint(cy-np.cos(a)*r*k).astype(int),0,h-1)
            return image[ys,xs].astype(float)
        colors=np.median([ring(.48),ring(.66),ring(.84)],axis=0)
        smooth=np.median([np.roll(colors,i,axis=0) for i in range(-4,5)],axis=0)
        # Compare colours across a short arc, coalescing antialiased and white separators.
        changes=np.linalg.norm(smooth-np.roll(smooth,9,axis=0),axis=1)>48
        if not changes.any(): continue
        splits=np.flatnonzero(changes & ~np.roll(changes,1))
        if not 2<=len(splits)<=12: continue
        steps=np.diff(np.r_[splits,splits[0]+1440])
        if min(steps)<18: continue
        result=[]
        for pos,length in zip(splits,steps):
            arc=np.take(smooth,np.arange(pos+10,pos+length),axis=0,mode='wrap')
            col=np.median(arc,axis=0)
            if np.mean(np.linalg.norm(arc-col,axis=1)<34)<.88 or np.ptp(col)<35:break
            result.append(dict(value=round(float(length)/14.4,1),color='#%02x%02x%02x'%tuple(col[::-1].astype(int))))
        if len(result)==len(steps):
            return dict(kind='pie',points=result,unit='%',exact=False)

def columns(mask):
    clean=cv.morphologyEx(mask,cv.MORPH_OPEN,np.ones((15,9),np.uint8))
    rects=[]
    for c in contours(clean):
        x,y,b,d=cv.boundingRect(c)
        if 12<=b<w*.36 and d>h*.035 and cv.contourArea(c)>.88*b*d:
            rects.append((x+b/2,y,b,y+d))
    if not 2<=len(rects)<=80:return []
    group=max(([a for a in rects if abs(a[3]-z[3])<=5 and abs(a[2]-z[2])<z[2]*.24] for z in rects),key=len)
    return sorted(group) if 2<=len(group)<=30 else []

def lines(boxes):
    result=[]
    for hue,count in Counter((hsv[:,:,0][sat>0]//6).tolist()).most_common(5):
        if count<200:continue
        mask=(sat & (hsv[:,:,0]//6==hue)).astype('uint8')
        for c in sorted(contours(mask),key=lambda c:cv.boundingRect(c)[2],reverse=True)[:3]:
            x,y,b,d=cv.boundingRect(c)
            if b<w*.23 or d<10 or cv.contourArea(c)>.35*b*d:continue
            axis=fit_axis(boxes,x+5)
            if not axis:continue
            labels=[(u,s) for u,v,r,s in boxes if x-15<=u<=x+b+15 and 4<v-axis['bottom']<h*.085]
            labels.sort()
            if not 2<=len(labels)<=40:continue
            pts=[]
            for u,label in labels:
                col=mask[y:y+d,max(x,round(u)-3):min(x+b,round(u)+4)]
                rows=np.nonzero(col)[0]
                if not len(rows):break
                pts.append((u,y+float(np.median(rows)),label))
            if len(pts)==len(labels):
                result.append((pts,axis))
                break
    return result

def measure(kind,pts,axis,boxes):
    values=[]
    for x,y,label in pts:
        value=axis['m']*y+axis['b']
        tol=abs(axis['m'])*5
        if not axis['lo']-tol<=value<=axis['hi']+tol:return None
        annotated=[num(s) for u,v,r,s in boxes if abs(u-x)<22 and 4<y-v<55 and num(s) is not None and abs(num(s)-value)<=tol]
        exact=len(annotated)==1
        if exact:value=annotated[0]
        elif abs(value-round(value))<min(.32,tol):value=round(value)
        values.append(dict(label=label[:60],value=round(value,3),exact=exact))
    return dict(kind=kind,unit=axis['unit'],points=values,exact=all(v['exact'] for v in values),axis=[axis['lo'],axis['hi']],ticks=axis['ticks'])

def analyse():
    disk=pie()
    if disk:return disk
    boxes=text_boxes()
    rects=columns(sat) or columns((gray<170).astype('uint8'))
    if rects:
        axis=fit_axis(boxes,rects[0][0]-rects[0][2]/2)
        if not axis or abs(axis['bottom']-rects[0][3])>10:return None
        pts=[]
        for i,(x,y,b,base) in enumerate(rects):
            names=[s for u,v,r,s in boxes if abs(u-x)<b*.65 and 4<v-base<h*.08]
            pts.append((x,y,' '.join(names) or str(i+1)))
        return measure('bar',pts,axis,boxes)
    tracks=lines(boxes)
    if len(tracks)==1:
        return measure('line',*tracks[0],boxes)
    return None

print(json.dumps(analyse(),ensure_ascii=False))
