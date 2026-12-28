"""Read saved WeGame history screenshots. No windows, screen capture or network access."""
from pathlib import Path
import argparse
import csv
import json
import re

import cv2 as cv
import numpy as np


def decode(path):
    if path.is_symlink() or not path.is_file() or path.stat().st_size>32_000_000:
        raise ValueError('文件不可读或超过 32 MB')
    frame=cv.imdecode(np.fromfile(path,np.uint8),cv.IMREAD_COLOR)
    if frame is None or max(frame.shape)>10000:
        raise ValueError('图片无效或过大')
    return frame


def load_icons(file):
    block=file.read_bytes()
    start=4+int.from_bytes(block[:4],'little')
    directory=json.loads(block[4:start])
    icons={}
    for key,entry in directory.items():
        if not re.fullmatch(r'c\d+',key):
            continue
        pos=start+entry['offset']
        data=np.frombuffer(block[pos:pos+entry['length']],np.uint8)
        icons[int(key[1:])]=cv.imdecode(data,cv.IMREAD_COLOR)
    return icons


def lines(ocr):
    result=[]
    for corners,text,conf in ocr:
        xs,ys=np.array(corners).T
        result.append((xs.mean(),ys.mean(),xs.max()-xs.min(),re.sub(r'\s+','',text),float(conf)))
    return result


def labels(objects):
    labels=[]
    for x,y,w,text,quality in objects:
        if text!='海克斯大乱斗' or quality<.55:
            continue
        scale=w/145
        if not .4<scale<4:
            continue
        def find(px,py,regex):
            def error(item):
                return abs((item[0]-x)/scale-px)+2*abs((item[1]-y)/scale-py)
            candidates=[item for item in objects if re.fullmatch(regex,item[3]) and item[4]>.52]
            nearest=min(candidates,key=error,default=None)
            if nearest is None or error(nearest)>32:
                return None
            return nearest[3]
        date=find(-42,34,r'\d\d[-.]\d\d')
        outcome=find(216,18,'胜利|失败')
        if not outcome or not date:
            continue
        labels.append((x,y,scale,date.replace('.','-'),outcome=='胜利'))
    return sorted(labels,key=lambda s:s[1])


def find_icon(image,row,icons,allowed):
    x,y,scale,_,_=row
    # Work in the game's layout coordinates. Ignore the lower third with the badge.
    matrix=np.array([[scale,0,x-166*scale],[0,scale,y-33*scale]],dtype=np.float32)
    roi=cv.warpAffine(image,matrix,(98,100),flags=cv.INTER_LINEAR|cv.WARP_INVERSE_MAP)
    scores=[]
    for hero in allowed:
        if hero not in icons:
            continue
        fits=[]
        for size in range(66,84,2):
            piece=cv.resize(icons[hero],(size,size),interpolation=cv.INTER_AREA)
            top=piece[:round(.665*size),:]
            _,corr,_,at=cv.minMaxLoc(cv.matchTemplate(roi[:76],top,cv.TM_CCOEFF_NORMED))
            fits.append((corr,size,at))
        scores.append((*max(fits),hero))
    scores.sort(reverse=True)
    if not scores or scores[0][0]<.77 or (len(scores)>1 and scores[0][0]-scores[1][0]<.08):
        return None
    score,size,(dx,dy),hero=scores[0]
    if not 2<=dx<=23 or not 0<=dy<=25:
        return None
    # The badge sits at the bottom right of an icon. Use only this small patch.
    left,top=round(dx+.324*size),round(dy+.688*size)
    right,bottom=round(dx+.94*size),round(dy+.941*size)
    badge=roi[top:bottom,left:right]
    if badge.size==0:
        return None
    return hero,score,badge


def medal(patch,outcome):
    if patch.size<100:
        return None
    patch=cv.resize(patch,(44,18),interpolation=cv.INTER_AREA)
    b,g,r=cv.split(patch.astype(np.float32))
    gold=(r>168)&(g>135)&(r-b>95)&(g-b>61)
    silver=(r>141)&(g>140)&(b>130)&(np.abs(r-b)<36)&(np.abs(g-b)<29)
    ink=(r<88)&(g<88)&(b<88)
    for kind,color in [('MVP',gold),('SVP',silver)]:
        border=float(color[:,2:-2].mean(axis=1).max())
        if color.mean()>.20 and border>.68 and ink[4:14,4:40].mean()>.25:
            return kind if (kind=='MVP')==outcome else None
    return None


def identify_history(frame,text,index,icons,member=0):
    candidates=labels(text)
    if len(candidates)<3:
        return [],'没有连续的海斗历史列表，跳过。'
    daylist=[]
    for m in index['matches']:
        players=[p for p in m['players'] if p['i']==member]
        if len(players)==1:
            daylist.append((m,players[0]))
    seen=[]
    for row in candidates:
        date,won=row[3:]
        possible={p['h'] for game,p in daylist if game['time'][5:10]==date and game['w']==won}
        result=find_icon(frame,row,icons,possible)
        if not result:
            return [],'日期、英雄或结果不够明确，整页留待核对。'
        hero,score,patch=result
        seen.append((date,won,hero,medal(patch,won),score))
    def corresponds(pair,ref):
        game,p=pair
        return (game['time'][5:10],game['w'],p['h'])==ref[:3]
    hits=[i for i in range(len(daylist)-len(seen)+1)
          if all(corresponds(daylist[i+j],ref) for j,ref in enumerate(seen))]
    if len(hits)!=1:
        return [],'多局顺序与报告无法唯一对应，整页不计。'
    rows=[]
    for j,(_,_,_,badge,_) in enumerate(seen):
        game,p=daylist[hits[0]+j]
        if badge:
            rows.append(row_for(game,p,badge,index))
    return rows,'匹配 {} 局，最低头像相似度 {:.3f}，检出 {} 枚勋章。'.format(len(seen),min(v[4] for v in seen),len(rows))


def row_for(game,p,badge,index):
    return (game['time'],p['hero'],'{k}/{d}/{a}'.format(**p),badge,index['members'][p['i']])


def identify_detail(frame,text,index,icons):
    # Require time, side, KDA and portrait to agree for the same, unique participant.
    when=[m[3] for m in text if re.fullmatch(r'\d\d-\d\d\d\d:\d\d',m[3])]
    games=[g for g in index['matches'] if g['time'][5:].replace(' ','') in when]
    if len(games)!=1:
        return [],'详情无法唯一定位开局时间。'
    game=games[0]
    side_headers=[item for item in text if item[3] in ('胜方','败方') and item[4]>=.55]
    if not side_headers:
        return [],'详情未见队伍标记。'
    hits=[]
    opposite=0
    for x,y,_,value,quality in text:
        value=re.sub(r'\d\d\.\d\dk$','',value,flags=re.I)
        if quality<.62 or not re.fullmatch(r'\d{1,3}/\d{1,3}/\d{1,3}',value):
            continue
        headers=[s for s in side_headers if s[1]<y and s[0]<x]
        if not headers:
            continue
        hx,hy,hw,side,_=max(headers,key=lambda v:v[1])
        scale=(x-hx)/802
        if not .43<scale<3.75 or not 36<(y-hy)/scale<446:
            continue
        cx=hx
        # Locate the glyph by its two-tone background and dark lettering. Do not infer a badge from rating.
        area=cv.warpAffine(frame,np.array([[scale,0,cx-43*scale],[0,scale,y-45*scale]],dtype=np.float32),
                           (88,92),flags=cv.INTER_LINEAR|cv.WARP_INVERSE_MAP)
        stamp=medal(area[55:74,27:70],side=='胜方')
        if not stamp:
            continue
        if (side=='胜方')!=game['w']:
            opposite+=1
            continue
        picks=[p for p in game['players'] if '{k}/{d}/{a}'.format(**p)==value and p['h'] in icons]
        if len(picks)!=1:
            continue
        p=picks[0]
        best=0
        for size in range(61,76,2):
            icon=cv.resize(icons[p['h']],(size,size),interpolation=cv.INTER_AREA)
            score=cv.minMaxLoc(cv.matchTemplate(area[:65],icon[:int(size*.65)],cv.TM_CCOEFF_NORMED))[1]
            best=max(best,score)
        if best>=.76:
            hits.append(row_for(game,p,stamp,index))
    if len(set(hits))>1:
        return [],'队内勋章冲突，整局待复核。'
    return list(set(hits)),f'详情 {game["time"]}，确认所选成员 {len(set(hits))} 枚，排除对方 {opposite} 枚。'


def main():
    args=argparse.ArgumentParser()
    args.add_argument('directory',type=Path)
    args.add_argument('screenshots',type=Path,nargs='+')
    args.add_argument('--member',default='本人',help='历史列表所属成员的游戏昵称')
    args.add_argument('--batch',required=True)
    options=args.parse_args()
    if not re.fullmatch(r'[\w-]{1,60}',options.batch):
        raise ValueError('批次名仅使用文字、数字、短横线或下划线。')
    index=json.loads((options.directory/'数据'/'对局索引.json').read_text(encoding='utf8'))
    member=0 if options.member=='本人' else index['members'].index(options.member)
    icons=load_icons(Path(__file__).resolve().parent.parent/'source'/'atlas.bin')
    from rapidocr_onnxruntime import RapidOCR
    engine=RapidOCR(intra_op_num_threads=3,inter_op_num_threads=1,max_side_len=2200)
    rows=set()
    for n,file in enumerate(options.screenshots):
        frame=decode(file)
        objects=lines(engine(frame,use_cls=False)[0] or [])
        history,why=identify_history(frame,objects,index,icons,member)
        detail,reason=identify_detail(frame,objects,index,icons)
        print(n+1,why,reason,flush=True)
        rows.update(history)
        rows.update(detail)
    if not rows:
        print('没有通过核对的记录，不写文件。')
        return
    destination=options.directory/'待核对'/(options.batch+'.csv')
    with destination.open('x',encoding='utf-8-sig',newline='') as file:
        writer=csv.writer(file,lineterminator='\n')
        writer.writerow(('开局时间','英雄','战绩','标识','成员'))
        for row in sorted(rows,reverse=True):
            if any(any(c in field for c in '\r\n\t,，|"') or field.startswith(('=','-','+','@')) for field in row):
                raise ValueError('记录包含不能写入 CSV 的字符。')
            writer.writerow(row)
    print('本次导入',len(rows),'枚。')
if __name__=='__main__':
    main()
