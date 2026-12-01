# usage: python3 tools/tts.py episodes/NNN-slug   (reads SCRIPT.md "## Senaryo" section and voice_id line)
import json,base64,urllib.request,os,sys,subprocess,re
ep=sys.argv[1]; key=open(os.path.expanduser('~/.config/elevenlabs/key')).read().strip()
md=open(f'{ep}/SCRIPT.md',encoding='utf-8').read()
vid=re.search(r'voice_id:\s*(\S+)',md).group(1)
text=md.split('## Senaryo (anlatım metni)\n',1)[1].strip()
text=' '.join(l.strip() for l in text.splitlines() if l.strip())
body=json.dumps({"text":text,"model_id":"eleven_multilingual_v2","voice_settings":{"stability":0.6,"similarity_boost":0.75,"style":0.0,"use_speaker_boost":True}}).encode()
r=urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{vid}/with-timestamps?output_format=mp3_44100_128",data=body,headers={"xi-api-key":key,"Content-Type":"application/json"})
d=json.load(urllib.request.urlopen(r))
open(f'{ep}/voice.mp3','wb').write(base64.b64decode(d['audio_base64']))
a=d['alignment']; words=[];cur='';s=e=None
for c,cs,ce in zip(a['characters'],a['character_start_times_seconds'],a['character_end_times_seconds']):
    if c.isspace():
        if cur: words.append({"w":cur,"s":s,"e":e}); cur=''
        continue
    if not cur: s=cs
    cur+=c; e=ce
if cur: words.append({"w":cur,"s":s,"e":e})
json.dump(words,open(f'{ep}/words.json','w',encoding='utf-8'),ensure_ascii=False,indent=0)
subprocess.run(['ffmpeg','-v','error','-y','-i',f'{ep}/voice.mp3','-ar','48000','-ac','1',f'{ep}/voice.wav'],check=True)
print(len(text),'chars',len(words),'words',round(words[-1]['e'],2),'s')
