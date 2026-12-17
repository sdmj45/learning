#!/usr/bin/env python3
"""Voix de Couyaya avec Gemini TTS (clé : GEMINI_VOICE_KEY, sinon GEMINI_CONTENT_KEY).
  voice.py preview            -> content-gen/voice-preview/*.mp3 (essais de voix et de lecture du nom « Couyaya »)
  voice.py build              -> static/voice/<fr|zh>/<id>.mp3 + static/voice/manifest.json (phrases : content-gen/voice/phrases.yaml, voix : voice.json)
"""
import base64, json, os, re, subprocess, sys, time, urllib.request, urllib.error
KEYS = [k for k in (os.environ.get('GEMINI_VOICE_KEY'), os.environ.get('GEMINI_CONTENT_KEY')) if k]
KEYS = list(dict.fromkeys(KEYS))  # sans doublon : deux secrets identiques ne donnent pas un second quota
KEY = KEYS[0]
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
    return c

MODELS = []
MODEL = None
print('clé utilisée :', 'GEMINI_VOICE_KEY' if os.environ.get('GEMINI_VOICE_KEY') else 'GEMINI_CONTENT_KEY', flush=True)
def tts(text, voice, out, tail=False):
    global MODEL, MODELS, KEY
    if not MODEL:
        MODELS = [os.environ['TTS_MODEL']] if os.environ.get('TTS_MODEL') else pick_model()
        MODEL = MODELS.pop(0); print('modèle :', MODEL, 'autres :', MODELS, flush=True)
    body = {'contents': [{'parts': [{'text': text}]}], 'generationConfig': {'responseModalities': ['AUDIO'], 'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': voice}}}}}
    for attempt in range(4):
        try:
            d = api(f'models/{MODEL}:generateContent', body)
            pcm = base64.b64decode(d['candidates'][0]['content']['parts'][0]['inlineData']['data'])
            time.sleep(PAUSE)
            break
        except urllib.error.HTTPError as e:
            print('HTTP', e.code, MODEL, e.read()[:1500].decode('utf8', 'replace').replace(chr(10), ' '), flush=True)
            if e.code == 429 and MODELS: MODEL = MODELS.pop(0); print('modèle suivant :', MODEL, flush=True); continue
            if e.code == 429 and len(KEYS) > 1:
                KEYS.pop(0); KEY = KEYS[0]; MODEL = None; print('quota atteint : clé suivante', flush=True)
                MODELS = [os.environ['TTS_MODEL']] if os.environ.get('TTS_MODEL') else pick_model(); MODEL = MODELS.pop(0); print('modèle :', MODEL, flush=True); continue
            time.sleep(75)
        except (KeyError, IndexError):
            print('réponse sans audio', text); time.sleep(PAUSE)
    else:
        return False
    # tail=True (code de la route) : on coupe aussi le silence final, puis les derniers 150 ms (bruit de fin de flux du modèle), avec un fondu de sortie
    af = 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-18:TP=-2'
    if tail:
        # 1re passe : début/fin nettoyés vers un wav ; 2e passe : normalisation + fondu de sortie placé à la fin réelle
        tmp = out + '.tmp.wav'
        p = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', '-', '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,atrim=start=0.15,areverse', tmp], input=pcm)
        if p.returncode != 0: return False
        d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', tmp], capture_output=True, text=True).stdout.strip() or 0)
        p = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-af', f'loudnorm=I=-18:TP=-2,afade=t=out:st={max(d - 0.12, 0):.3f}:d=0.12', '-c:a', 'libmp3lame', '-b:a', '48k', out])
        os.remove(tmp)
        return p.returncode == 0
    p = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', '-', '-af', af, '-c:a', 'libmp3lame', '-b:a', '48k', out], input=pcm)
    return p.returncode == 0

STYLE = {
    'fr': "Dis avec beaucoup de joie et de fierté : ",
    'zh': "用非常开心、自豪的语气说：",
}

def preview():
    out = os.path.join(HERE, 'voice-preview'); os.makedirs(out, exist_ok=True)
    voices = ['Leda', 'Zephyr', 'Puck', 'Aoede']
    jobs = [(v, 'fr', 'fier', 'Couyaya est fier de toi !') for v in ['Leda', 'Zephyr', 'Puck']] + [('Leda', 'zh', 'bang', 'Couyaya 为你骄傲！你真棒！'), ('Aoede', 'fr', 'fier', 'Couyaya est fier de toi !')]
    for v, lang, tag, text in jobs:
        f = f'{v}-{lang}-{tag}.mp3'
        ok = tts(STYLE[lang] + text, v, os.path.join(out, f))
        print(f, 'ok' if ok else 'ÉCHEC', flush=True)

def codepreview():
    import yaml
    out = os.path.join(HERE, 'voice-preview'); os.makedirs(out, exist_ok=True)
    q = yaml.safe_load(open(os.path.join(ROOT, 'content', 'code', 'questions.yaml')))['questions'][0]
    text = q['q']['fr'] + ' ' + ' '.join(f"{'ABCD'[i]}. {c['fr']}." for i, c in enumerate(q['choices']))
    style = "Lis cette question d'examen du code de la route d'une voix adulte, posée, claire et neutre, à un rythme calme, avec une courte pause avant chaque option : "
    for v in ['Charon', 'Orus', 'Gacrux']:
        f = f'code-{v}.mp3'
        print(f, 'ok' if tts(style + text, v, os.path.join(out, f)) else 'ÉCHEC', flush=True)

CODE_STYLE = ""  # aucune consigne : le modèle la lirait à voix haute
CODE_VOICE = 'Charon'

def code_text(q):
    return q['q']['fr'] + '\n\n' + '\n\n'.join(f"{'ABCD'[i]}. {c['fr']}." for i, c in enumerate(q['choices']))

def audio_stats(f):
    """Durée (s) et volume max des 60 dernières ms (dB), via ffprobe/ffmpeg."""
    d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout.strip() or 0)
    r = subprocess.run(['ffmpeg', '-hide_banner', '-ss', str(max(d - 0.06, 0)), '-i', f, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    m = re.search(r'max_volume: (-?[\d.]+) dB', r)
    w = subprocess.run(['ffmpeg', '-hide_banner', '-i', f, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    mm = re.search(r'mean_volume: (-?[\d.]+) dB', w)
    return d, float(m.group(1)) if m else -99.0, float(mm.group(1)) if mm else -99.0

def norm_words(t):
    import unicodedata
    t = unicodedata.normalize('NFKD', t.lower()); t = ''.join(c for c in t if not unicodedata.combining(c))
    return re.findall(r'[a-z0-9]+', t)

_TM = []
def text_model():
    if not _TM:
        ms = [m['name'].split('/')[-1] for m in api('models?pageSize=200')['models'] if 'generateContent' in m.get('supportedGenerationMethods', []) and 'flash' in m['name'] and not any(x in m['name'] for x in ('tts', 'image', 'live', 'native', 'thinking', 'lite', 'preview'))]
        ms.sort(); _TM.append(ms[-1] if ms else 'gemini-2.5-flash'); print('modèle de transcription :', _TM[0], flush=True)
    return _TM[0]

def transcribe_start(f):
    """Premiers mots transcrits par Gemini (modèle texte, quota distinct). None si indisponible."""
    try:
        body = {'contents': [{'parts': [{'inline_data': {'mime_type': 'audio/mp3', 'data': base64.b64encode(open(f, 'rb').read()).decode()}}, {'text': 'Transcris mot pour mot les 12 premiers mots de cet enregistrement, sans rien ajouter.'}]}]}
        d = api(f'models/{text_model()}:generateContent', body)
        return d['candidates'][0]['content']['parts'][0]['text']
    except Exception as e:
        print('transcription indisponible :', str(e)[:80], flush=True); return None

def code_qc(text, f):
    """Contrôle automatique d'une piste ; renvoie None si OK, sinon la raison du rejet."""
    dur, tail, mean = audio_stats(f)
    cps = len(text) / dur if dur else 0
    if dur < 1.5: return f'trop courte ({dur:.1f}s)'
    if not 7 <= cps <= 22: return f'durée incohérente avec le texte ({dur:.1f}s pour {len(text)} caractères, {cps:.1f} car/s)'
    if mean < -40: return f'piste quasi muette (volume moyen {mean} dB)'
    if tail > -12: return f'fin abrupte ou bruitée (volume max des 60 dernières ms : {tail} dB)'
    heard = transcribe_start(f)
    if heard is not None:
        h = norm_words(heard)[:6]; w = norm_words(text)[:6]
        if 'lis cette question' in ' '.join(norm_words(heard)) or sum(1 for x in h if x in w) < min(len(w), 6) * 0.5:
            return f'début inattendu : « {heard.strip()[:80]} »'
    return None

def codebuild():
    """Une piste par question du code (énoncé + options A-D) : static/voice/code/<id>.mp3 + manifest.json {id: texte lu}. Reprend où il s'est arrêté ; les questions « pending » sont ignorées."""
    import yaml
    qs = yaml.safe_load(open(os.path.join(ROOT, 'content', 'code', 'questions.yaml')))['questions']
    out = os.path.join(ROOT, 'static', 'voice', 'code'); os.makedirs(out, exist_ok=True)
    mf = os.path.join(out, 'manifest.json')
    manifest = json.load(open(mf)) if os.path.exists(mf) else {}
    live = {q['id'] for q in qs if q.get('review') != 'pending'}
    for k in [k for k in manifest if k not in live]:
        manifest.pop(k); f = os.path.join(out, k + '.mp3')
        if os.path.exists(f): os.remove(f)
    fails = 0; rejected = 0; todo = int(os.environ.get('CODE_MAX', '0')) or 10**6
    for q in qs:
        if q['id'] not in live: continue
        if todo <= 0: break
        text = code_text(q); f = os.path.join(out, q['id'] + '.mp3')
        if manifest.get(q['id']) == text and os.path.exists(f) and not os.environ.get('CODE_REDO'): continue
        if tts(CODE_STYLE + text, CODE_VOICE, f, tail=True):
            why = code_qc(text, f)
            if why:
                print('REJETÉE', q['id'], why, flush=True); os.remove(f); rejected += 1
                if rejected >= 6: print('trop de pistes rejetées, arrêt'); break
                continue
            manifest[q['id']] = text; todo -= 1
        else:
            print('échec', q['id']); fails += 1
            if fails >= 3: print('quota atteint, relancer plus tard'); break
        json.dump(manifest, open(mf, 'w'), ensure_ascii=False, indent=0, sort_keys=True)
    json.dump(manifest, open(mf, 'w'), ensure_ascii=False, indent=0, sort_keys=True)
    print('pistes :', len(manifest), '/', len(live), '· rejetées :', rejected)

def build():
    import yaml
    cfg = json.load(open(os.path.join(HERE, 'voice.json')))
    phrases = yaml.safe_load(open(os.path.join(HERE, 'voice', 'phrases.yaml')))
    out = os.path.join(ROOT, 'static', 'voice'); mf = os.path.join(out, 'manifest.json')
    manifest = json.load(open(mf)) if os.path.exists(mf) else {}
    fails = 0
    for lang in ('fr', 'zh'):
        os.makedirs(os.path.join(out, lang), exist_ok=True)
        for pid, texts in phrases.items():
            text = texts[lang]
            key = f'{lang}/{pid}'
            if manifest.get(key) == text and os.path.exists(os.path.join(out, key + '.mp3')): continue
            if tts(STYLE[lang] + text.replace('Couyaya', cfg.get('spell', {}).get(lang, 'Couyaya')), cfg['voice'], os.path.join(out, key + '.mp3')):
                manifest[key] = text
            else:
                print('échec', key); fails += 1
                if fails >= 3: print('quota atteint, relancer plus tard'); return
            json.dump(manifest, open(mf, 'w'), ensure_ascii=False, indent=0)

if __name__ == '__main__':
    {'preview': preview, 'build': build, 'codepreview': codepreview, 'codebuild': codebuild}[sys.argv[1]]()
