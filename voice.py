"""Generate only missing, content-addressed narration clips."""
import os, json, hashlib, base64, subprocess, time, urllib.request, urllib.error, concurrent.futures
from pathlib import Path
model='gemini-2.5-flash-preview-tts'
voice='Aoede'
manifest_path=Path('src/audio.json')
previous=json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
script=json.loads(subprocess.check_output(['node','--input-type=module','-e','import {recordings} from "./src/script.js";console.log(JSON.stringify(recordings))']))
def create(s):
    line=s['voice'].replace('４手','よんて').replace('角','かど').replace('辺','へん')
    if s["id"]=="24": line="上の段を回して、かどを、行き先の、まうえに合わせます。"
    direction = '隣で友人と一緒にキューブを回している、明るく親しみのある日本の女性。笑顔が伝わる弾む声でテンポよく。自然な会話の抑揚で、間延びさせない。'
    if s['id'] in ('26','30'): direction += '四つの動きを、歯切れよく等間隔にカウント。'
    if s['id'] in ('7','76'): direction += '小さな発見に気づいたように。'
    if s['id'] in ('20','46','54','90'): direction += '一緒にできた喜びを声に込めて！'
    prompt=direction+' 以下の台詞だけを日本語で読んでください。\n'+line
    name=hashlib.sha256((model+voice+prompt).encode()).hexdigest()[:16]
    path=Path('audio',name+'.mp3')
    data={'contents':[{'parts':[{'text':prompt}]}],'generationConfig':{'responseModalities':['AUDIO'],'speechConfig':{'voiceConfig':{'prebuiltVoiceConfig':{'voiceName':voice}}}}}
    if not path.exists():
        req=urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',json.dumps(data).encode(),{'Content-Type':'application/json','x-goog-api-key':os.environ['GEMINI_API_KEY']})
        temp=path.with_suffix('.tmp')
    for i in range(5):
        if path.exists(): break
        try:
            result=json.load(urllib.request.urlopen(req,timeout=75))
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
    if previous.get(s["id"],{}).get("url")==str(path): return s["id"],previous[s["id"]]
    duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(path)]))
    clip=dict(url=str(path),duration=duration,text=s['voice'])
    old=previous.get(s['id'],{})
    if old.get('url')==str(path) and 'slot' in old:
        clip['slot']=old['slot']
    return s['id'],clip
Path("audio").mkdir(exist_ok=True)
with concurrent.futures.ThreadPoolExecutor(8) as pool:
    manifest=dict(pool.map(create,script))
manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
