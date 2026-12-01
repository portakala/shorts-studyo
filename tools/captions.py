# usage: python3 tools/captions.py episodes/NNN-slug  -> captions.ass (chunks of <=3 words, top-center, Inter Bold 86)
import json,sys
ep=sys.argv[1]; w=json.load(open(f'{ep}/words.json',encoding='utf-8'))
chunks=[];cur=[]
for x in w:
    cur.append(x)
    if x['w'][-1] in '.,:;!?' or len(cur)==3: chunks.append(cur);cur=[]
if cur: chunks.append(cur)
ts=lambda t:f"{int(t//3600)}:{int(t%3600//60):02d}:{t%60:05.2f}"
head="""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Inter,86,&H00FFFFFF,&H00FFFFFF,&H00000000,&H90000000,-1,0,0,0,100,100,0,0,1,3,4,8,90,90,300,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
L=[]
for i,c in enumerate(chunks):
    s=c[0]['s']; e=c[-1]['e']+0.25
    if i+1<len(chunks) and chunks[i+1][0]['s']-c[-1]['e']<0.6: e=max(c[-1]['e'],chunks[i+1][0]['s'])
    txt=' '.join(x['w'] for x in c).rstrip('.,;')
    L.append(f"Dialogue: 0,{ts(s)},{ts(e)},Cap,,0,0,0,,{{\\fad(60,60)\\t(0,120,\\fscx100\\fscy100)\\fscx92\\fscy92}}{txt}")
open(f'{ep}/captions.ass','w',encoding='utf-8').write(head+'\n'.join(L)+'\n'); print(len(L),'captions')
