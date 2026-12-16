#!/usr/bin/env python3
"""Voix de Couyaya avec Gemini TTS (clé : GEMINI_CONTENT_KEY).
  voice.py preview            -> content-gen/voice-preview/*.mp3 (essais de voix et de lecture du nom « Couyaya »)
  voice.py build              -> static/voice/<fr|zh>/<id>.mp3 + static/voice/manifest.json (phrases : content-gen/voice/phrases.yaml, voix : voice.json)
"""
import base64, json, os, re, subprocess, sys, time, urllib.request, urllib.error
KEY = os.environ['GEMINI_CONTENT_KEY']
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
PAUSE = 22

def api(path, body=None):
    url = 'https://generativelanguage.googleapis.com/v1beta/' + path
    req = urllib.request.Request(url, json.dumps(body).encode() if body else None, {'Content-Type': 'application/json', 'x-goog-api-key': KEY})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.load(r)

def pick_model():
    ms = api('models?pageSize=200')['models']
    c = [m['name'].split('/')[-1] for m in ms if 'tts' in m['name'] and 'generateContent' in m.get('supportedGenerationMethods', [])]
    print('modèles TTS :', c)
    c.sort(key=lambda n: ('flash' not in n, 'lite' in n, 'preview' in n, n))
    return c[0]

MODEL = None
def tts(text, voice, out):
    global MODEL
    MODEL = MODEL or os.environ.get('TTS_MODEL') or pick_model()
    body = {'contents': [{'parts': [{'text': text}]}], 'generationConfig': {'responseModalities': ['AUDIO'], 'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': voice}}}}}
    for attempt in range(5):
        try:
            d = api(f'models/{MODEL}:generateContent', body)
            pcm = base64.b64decode(d['candidates'][0]['content']['parts'][0]['inlineData']['data'])
            time.sleep(PAUSE)
            break
        except urllib.error.HTTPError as e:
            print('HTTP', e.code, e.read()[:200]); time.sleep(65)
        except (KeyError, IndexError):
            print('réponse sans audio', text); time.sleep(PAUSE)
    else:
        return False
    p = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', '-', '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-18:TP=-2', '-c:a', 'libmp3lame', '-b:a', '48k', out], input=pcm)
    return p.returncode == 0

STYLE = {
    'fr': "Dis avec joie et fierté, d'une voix chaude et enjouée de mascotte pour enfants, diction très claire. Le nom de la mascotte, Couyaya, se prononce « kou-ya-ya », avec l'accent sur le « ya » du milieu : ",
    'zh': "用开心、自豪、温暖活泼的语气说，像儿童动画里的吉祥物，吐字清晰。吉祥物的名字 Couyaya 读作“酷-呀-呀”：",
}

def preview():
    out = os.path.join(HERE, 'voice-preview'); os.makedirs(out, exist_ok=True)
    voices = ['Leda', 'Zephyr', 'Puck', 'Aoede', 'Achird']
    jobs = []
    for v in voices:
        jobs += [(v, 'fr', 'nom', 'Couyaya !'), (v, 'fr', 'fier', 'Couyaya est fier de toi !'), (v, 'zh', 'bang', 'Couyaya 为你骄傲！你真棒！')]
    for v in voices[:2]:
        jobs += [(v, 'fr', 'nom-b', 'Cou-ya-ya !'), (v, 'fr', 'nom-c', 'Kouyaya !')]
    for v, lang, tag, text in jobs:
        f = f'{v}-{lang}-{tag}.mp3'
        ok = tts(STYLE[lang] + text, v, os.path.join(out, f))
        print(f, 'ok' if ok else 'ÉCHEC', flush=True)

def build():
    import yaml
    cfg = json.load(open(os.path.join(HERE, 'voice.json')))
    phrases = yaml.safe_load(open(os.path.join(HERE, 'voice', 'phrases.yaml')))
    out = os.path.join(ROOT, 'static', 'voice'); mf = os.path.join(out, 'manifest.json')
    manifest = json.load(open(mf)) if os.path.exists(mf) else {}
    for lang in ('fr', 'zh'):
        os.makedirs(os.path.join(out, lang), exist_ok=True)
        for pid, texts in phrases.items():
            text = texts[lang]
            key = f'{lang}/{pid}'
            if manifest.get(key) == text and os.path.exists(os.path.join(out, key + '.mp3')): continue
            if tts(STYLE[lang].replace('Couyaya', cfg.get('spell', {}).get(lang, 'Couyaya')) + text.replace('Couyaya', cfg.get('spell', {}).get(lang, 'Couyaya')), cfg['voice'], os.path.join(out, key + '.mp3')):
                manifest[key] = text
            else:
                print('échec', key)
            json.dump(manifest, open(mf, 'w'), ensure_ascii=False, indent=0)

if __name__ == '__main__':
    {'preview': preview, 'build': build}[sys.argv[1]]()
