"""Generate only missing, content-addressed narration clips."""
import os, json, hashlib, base64, subprocess, time, urllib.request, urllib.error, concurrent.futures
from pathlib import Path
model='gemini-2.5-flash-preview-tts'
voice='Kore'
manifest_path=Path('src/audio.json')
previous=json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
script=json.loads(subprocess.check_output(['node','--input-type=module','-e','import {script} from "./src/script.js";console.log(JSON.stringify(script))']))
def create(s):
    line=s['voice'].replace('４手','よんて').replace('角','かど').replace('辺','へん')
    prompt='落ち着いた日本語の女性講師として、初心者にやさしく、明瞭に読み上げてください。次の本文のみ。\n'+line
    name=hashlib.sha256((model+voice+prompt).encode()).hexdigest()[:16]
    path=Path('audio',name+'.mp3')
    data={'contents':[{'parts':[{'text':prompt}]}],'generationConfig':{'responseModalities':['AUDIO'],'speechConfig':{'voiceConfig':{'prebuiltVoiceConfig':{'voiceName':voice}}}}}
    if not path.exists():
        req=urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',json.dumps(data).encode(),{'Content-Type':'application/json','x-goog-api-key':os.environ['GEMINI_API_KEY']})
        temp=path.with_suffix('.tmp')
    for i in range(5):
        if path.exists(): break
        try:
            result=json.load(urllib.request.urlopen(req,timeout=120))
            pcm=base64.b64decode(result['candidates'][0]['content']['parts'][0]['inlineData']['data'])
            if len(pcm)<20000 or len(pcm)>700000: raise ValueError(len(pcm))
            subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar','24000','-ac','1','-i','-','-af','loudnorm=I=-18:TP=-2:LRA=7','-ar','24000','-b:a','80k','-f','mp3','-y',str(temp)],input=pcm,check=True)
            temp.replace(path)
            print(s['id'],len(pcm)/48000,flush=True)
            break
        except urllib.error.HTTPError as e:
            print(e.code,e.read()[:120],flush=True)
            if e.code in (400,401,403):raise
        except (KeyError,ValueError,TimeoutError) as e:print(e,flush=True)
        time.sleep(4*(i+1))
    duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(path)]))
    clip=dict(url=str(path),duration=duration,text=s['voice'])
    old=previous.get(s['id'],{})
    if old.get('url')==str(path) and 'slot' in old:
        clip['slot']=old['slot']
    return s['id'],clip
Path("audio").mkdir(exist_ok=True)
with concurrent.futures.ThreadPoolExecutor(3) as pool:
    manifest=dict(pool.map(create,script))
manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
