"""Generate only missing, content-addressed narration clips."""
import sys, io, wave, os, json, hashlib, base64, subprocess, time, urllib.request, urllib.error, concurrent.futures
from pathlib import Path
model='gemini-3.8-flash-tts'
# Google Voices API: ja-JP, Tokyo Japanese, Friend.
english='--en' in sys.argv
voice=os.environ['GEMINI_EN_VOICE'] if english else 'ja-jp-assistant-7'
folder=Path('audio-en' if english else 'audio')
folder.mkdir(exist_ok=True)
manifest_path=folder/'manifest.json' if english else Path('src/audio.json')
previous=json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
module='./src/i18n/en.js' if english else './src/script.js'
script=json.loads(subprocess.check_output(['node','--input-type=module','-e','import {recordings} from "' + module + '";console.log(JSON.stringify(recordings))']))
def create(s):
    line=s['voice'].replace('４手','よんて').replace('角','かど').replace('辺','へん')
    if not english and s["id"]=="24": line="上の段を回して、かどを、行き先の、まうえに合わせます。"
    prompt=line
    name=hashlib.sha256((model+voice+prompt).encode()).hexdigest()[:16]
    path=folder/(name+'.mp3')
    data={'contents':[{'parts':[{'text':prompt}]}],'generationConfig':{'responseModalities':['AUDIO'],'speechConfig':{'voiceConfig':{'voice':voice}}}}
    if not path.exists():
        req=urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',json.dumps(data).encode(),{'Content-Type':'application/json','x-goog-api-key':os.environ['GEMINI_API_KEY']})
        temp=path.with_suffix('.tmp')
    for i in range(5):
        if path.exists(): break
        try:
            result=json.load(urllib.request.urlopen(req,timeout=75))
            data_part=result['candidates'][0]['content']['parts'][0]['inlineData']
            pcm=base64.b64decode(data_part['data'])
            # WAV may have a provenance chunk after the audio. Only decode samples.
            if pcm.startswith(b'RIFF'):
                with wave.open(io.BytesIO(pcm),'rb') as wav:
                    if (wav.getnchannels(),wav.getsampwidth(),wav.getframerate()) != (1,2,24000):
                        raise ValueError(wav.getparams())
                    pcm=wav.readframes(wav.getnframes())
            elif not data_part.get('mimeType','').lower().startswith(('audio/l16','audio/pcm')):
                raise ValueError("Unsupported Gemini TTS audio format")

            if len(pcm)<20000 or len(pcm)>700000: raise ValueError(len(pcm))
            subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar','24000','-ac','1','-i','-','-af','loudnorm=I=-18:TP=-2:LRA=7','-ar','24000','-b:a','96k','-f','mp3','-y',str(temp)],input=pcm,check=True)
            temp.replace(path)
            print(s['id'],len(pcm)/48000,flush=True)
            break
        except urllib.error.HTTPError as e:
            print(e.code,e.read()[:120],flush=True)
            if e.code in (401,403):raise
        except (KeyError,ValueError,TimeoutError) as e:print(e,flush=True)
        time.sleep(4*(i+1))
    if not path.exists(): raise RuntimeError("Missing generated clip "+s["id"])
    if previous.get(s["id"],{}).get("url")==str(path): return s["id"],previous[s["id"]]
    duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(path)]))
    clip=dict(url=str(path),duration=duration,text=s['voice'])
    return s['id'],clip

with concurrent.futures.ThreadPoolExecutor(8) as pool:
    manifest=dict(pool.map(create,script))
if not english: manifest["63"]=dict(parts=["58","59","60"],duration=sum(manifest[k]["duration"] for k in ["58","59","60"]),text="".join(manifest[k]["text"] for k in ["58","59","60"]))
manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
