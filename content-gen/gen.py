#!/usr/bin/env python3
"""Pipeline de génération de contenu (Gemini). Voir content-gen/README.md.
Usage : python3 content-gen/gen.py --line primaire [--grade CM2] [--subject math] [--max 6]
Écrit dans content/ et met à jour content-gen/progress.json. Sortie : lignes « RESULT ... » pour le workflow."""
import argparse,json,os,random,re,subprocess,sys,time,urllib.request,urllib.error
import yaml
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'..')
sys.path.insert(0,HERE)
import lib
from lib import R
KEY=os.environ.get('GEMINI_CONTENT_KEY','')
MODEL=os.environ.get('GEMINI_MODEL','gemini-2.5-flash')
PAUSE=float(os.environ.get('GEN_PAUSE','13'))
class Limit(Exception): pass

CANDS=[]; WORKED=False
def candidates():
    """Modèles flash proposés par l'API, du plus récent au plus ancien (flash avant flash-lite)."""
    req=urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',headers={'x-goog-api-key':KEY})
    ms=json.load(urllib.request.urlopen(req,timeout=60))['models']
    ok=[m['name'].split('/')[-1] for m in ms if 'generateContent' in m.get('supportedGenerationMethods',[])]
    ok=[n for n in ok if re.fullmatch(r'gemini-[\d.]+-flash(-lite)?',n)]
    ok.sort(key=lambda n:([-int(x) for x in re.findall(r'\d+',n)],n.endswith('lite')))
    return ok

def next_model(why):
    global MODEL,CANDS
    if not CANDS: CANDS=[m for m in candidates() if m!=MODEL]
    if not CANDS: raise Limit('aucun autre modèle : '+why)
    MODEL=CANDS.pop(0); print('RESULT model',MODEL,'après',why,'| restent',CANDS[:6]); 

def call(prompt,temp=0.4):
    global MODEL,WORKED
    body=json.dumps({'contents':[{'parts':[{'text':prompt}]}],'generationConfig':{'temperature':temp,'responseMimeType':'application/json','maxOutputTokens':16384}}).encode()
    for attempt in range(6):
        url=f'https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent'
        req=urllib.request.Request(url,body,{'Content-Type':'application/json','x-goog-api-key':KEY})
        try:
            with urllib.request.urlopen(req,timeout=(300 if WORKED else 100)) as r:
                d=json.load(r)
            WORKED=True; time.sleep(PAUSE)
            txt=d['candidates'][0]['content']['parts'][0]['text'].strip()
            txt=re.sub(r'^```(?:json)?\s*|\s*```$','',txt)
            return json.loads(txt)
        except urllib.error.HTTPError as e:
            detail=e.read().decode('utf8','replace')[:200].replace("\n"," ").replace(KEY,'***') if KEY else ''
            if (e.code==404 or (e.code==429 and not WORKED)) and attempt<5:
                next_model(f'HTTP {e.code}'); url=f'https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent'; continue
            if e.code==429 and WORKED and attempt<2: time.sleep(65); continue
            if e.code in (429,403): raise Limit(f'HTTP {e.code} {detail}')
            if e.code>=500 and attempt<3: time.sleep(20); continue
            raise Limit(f'HTTP {e.code} {detail}')
        except (TimeoutError,urllib.error.URLError,OSError) as e:
            if not WORKED and attempt<5: next_model('délai dépassé'); continue
            if attempt>=2: raise Limit('réseau : '+str(e)[:100])
            time.sleep(PAUSE)
        except (json.JSONDecodeError,KeyError,IndexError):
            if attempt>=2: raise ValueError('réponse illisible')
            time.sleep(PAUSE)

KINDS={'items':"« items » : questions à choix (8 à 10). Chaque item : q (énoncé court), correct (la bonne réponse), wrong (EXACTEMENT 2 mauvaises réponses plausibles, distinctes).",
 'sort':"« sort » : 3 séries à ranger dans l'ordre (cards : 3 à 4 éléments DÉJÀ dans le bon ordre).",
 'classify':"« classify » : bins (2 ou 3 paniers) et cards (8 à 10 paires [texte, indice du panier]) ; tous les paniers utilisés.",
 'match':"« match » : pairs (5 à 6 paires [gauche, droite]) ; chaque valeur unique."}
def gen_prompt(g):
    wanted='\n'.join(f"- {t['kind']} : {KINDS[t['kind']]}" for t in g['templates'])
    return f"""Tu écris des exercices pour une application éducative française pour enfants (programme de l'Éducation nationale, niveau {g['grade']}, âge {g['ages'][0]}-{g['ages'][1]} ans).
Matière : {g['subject']}. Notion : « {g['name']} ».
Contenu attendu : {g['brief']}
Règles : français correct et simple, adapté à l'âge ; faits exacts et non ambigus (une seule bonne réponse) ; pas de question qui dépend d'une image ; pas d'attribut sensible ; chaque option courte (< 60 caractères) ; aucune option ne ressemble à un identifiant (pas de point sans espace).
Fournis, dans cet ordre, les modèles suivants :
{wanted}
Pour chaque modèle ajoute : "q" (consigne générale, sauf pour items), "hints" (2 indices progressifs qui n'indiquent pas la réponse).
Réponds uniquement en JSON : {{"templates":[{{"kind":"items","hints":["",""],"data":[{{"q":"","correct":"","wrong":["",""]}}]}},{{"kind":"sort","q":"","hints":["",""],"data":[["a","b","c"]]}},{{"kind":"classify","q":"","hints":["",""],"bins":["",""],"cards":[["x",0]]}},{{"kind":"match","q":"","hints":["",""],"pairs":[["a","b"]]}}]}}"""

def check_struct(t,g):
    k=t['kind']; keylike=re.compile(r'^[\w-]+\.[\w.-]+$')
    ok=lambda s:isinstance(s,str) and 0<len(s.strip())<=80 and not keylike.match(s.strip())
    hs=t.get('hints',[])
    if len(hs)!=2 or not all(isinstance(h,str) and 0<len(h.strip())<=200 for h in hs): raise ValueError('indices : '+json.dumps(hs,ensure_ascii=False)[:120])
    if k=='items':
        out=[];seen=set()
        for it in t['data']:
            o=[it['correct'],*it['wrong']]
            if len(o)!=3 or len(set(x.strip().lower() for x in o))!=3 or not all(ok(x) for x in o) or not ok(it['q']): continue
            if it['q'] in seen: continue
            seen.add(it['q']); out.append(it)
        if len(out)<6: raise ValueError('items < 6')
        t['data']=out
    else:
        if not ok(t.get('q','')): raise ValueError('consigne')
        if k=='sort':
            if len(t['data'])<2 or any(len(c)<3 or len(set(c))!=len(c) or not all(ok(x) for x in c) for c in t['data']): raise ValueError('sort')
        elif k=='classify':
            n=len(t['bins']); cs=t['cards']
            if not 2<=n<=3 or len(cs)<6 or {c[1] for c in cs}!=set(range(n)) or len({c[0] for c in cs})!=len(cs): raise ValueError('classify')
            if not all(ok(c[0]) for c in cs) or not all(ok(b) for b in t['bins']): raise ValueError('classify texte')
        elif k=='match':
            p=t['pairs']
            if len(p)<4 or len({a for a,_ in p})!=len(p) or len({b for _,b in p})!=len(p) or not all(ok(a) and ok(b) for a,b in p): raise ValueError('match')
        else: raise ValueError('kind')

def verify(g,templates):
    """Seconde passe indépendante : le modèle résout sans voir la réponse ; on retire les items en désaccord."""
    jobs=[]
    for ti,t in enumerate(templates):
        if t['kind']=='items':
            for ii,it in enumerate(t['data']):
                o=[it['correct'],*it['wrong']]; random.shuffle(o)
                jobs.append({'id':f'{ti}.{ii}','kind':'qcm','q':it['q'],'options':o,'_ans':o.index(it['correct'])})
        elif t['kind']=='classify':
            for ci,(c,b) in enumerate(t['cards']): jobs.append({'id':f'{ti}.{ci}','kind':'classe','element':c,'paniers':t['bins'],'_ans':b})
        elif t['kind']=='match':
            for pi,(a,b) in enumerate(t['pairs']): jobs.append({'id':f'{ti}.{pi}','kind':'paire','gauche':a,'droite':b,'_ans':True})
    pub=[{k:v for k,v in j.items() if k!='_ans'} for j in jobs]
    p=f"""Niveau {g['grade']} (France), matière {g['subject']}, notion « {g['name']} ». Résous chaque tâche indépendamment, avec rigueur.
- kind qcm : réponds par l'indice (0-based) de la seule bonne option, ou -1 si aucune ou plusieurs sont correctes ou si la question est ambiguë.
- kind classe : réponds par l'indice du panier correct, ou -1 si ambigu.
- kind paire : réponds true si la paire est exacte et non ambiguë, sinon false.
Tâches : {json.dumps(pub,ensure_ascii=False)}
Réponds uniquement en JSON : {{"answers":{{"<id>":<réponse>}}}}"""
    ans=call(p,0.0)['answers']
    bad={j['id'] for j in jobs if ans.get(j['id'])!=j['_ans']}
    # sort : vérification d'ordre
    for ti,t in enumerate(templates):
        if t['kind']=='sort':
            r=call(f"Niveau {g['grade']}, {g['subject']}. Voici des séries censées être dans le bon ordre ({t['q']}). Pour chacune, réponds true si l'ordre est correct et sans ambiguïté. JSON : {{\"ok\":[true/false...]}}\n{json.dumps(t['data'],ensure_ascii=False)}",0.0)['ok']
            t['data']=[c for c,o in zip(t['data'],r) if o is True]
            if len(t['data'])<2: raise ValueError('sort rejeté')
    for ti,t in enumerate(templates):
        if t['kind']=='items': t['data']=[it for ii,it in enumerate(t['data']) if f'{ti}.{ii}' not in bad]
        elif t['kind']=='classify': t['cards']=[c for ci,c in enumerate(t['cards']) if f'{ti}.{ci}' not in bad]
        elif t['kind']=='match': t['pairs']=[p for pi,p in enumerate(t['pairs']) if f'{ti}.{pi}' not in bad]
        check_struct(t,g)
    return len(bad),len(jobs)

def next_step(sub,wave):
    a=open(f'{R}/{sub}/activities.yaml').read()
    rows=re.findall(r'^  - \{ id: (?!o\.)[\w-]+, step: (\d+),(?: wave: (\d+),)?',a,re.M)
    return max([int(s) for s,w in rows if (int(w) if w else 1)==wave]+[0])+1

def apply(g,templates):
    sub=g['subject']; wave=4 if sub=='math' else None
    step=next_step(sub,wave or 1)
    tl=[]
    for i,t in enumerate(templates,1):
        tid=f"{g['id']}-{i}"
        k=t['kind']
        if k=='items': tl.append(lib.I(tid,t['hints'],[(it['q'],it['correct'],*it['wrong']) for it in t['data']]))
        elif k=='sort': tl.append(dict(id=tid,kind='sort',q=t['q'],h=t['hints'],data=t['data']))
        elif k=='classify': tl.append(dict(id=tid,kind='classify',q=t['q'],h=t['hints'],data=(t['bins'],[tuple(c) for c in t['cards']]),pick=min(6,len(t['cards']))))
        else: tl.append(dict(id=tid,kind='match',q=t['q'],h=t['hints'],data=[tuple(p) for p in t['pairs']],pick=min(4,len(t['pairs']))))
    tn=g.get('topicNew') or {}
    lib.module(sub,g['topic'],g['concept'],g.get('kind','skill'),g['grade'],g['name'],g.get('band','core'),g['ages'],g.get('minutes',8),g['id'],step,wave,'mission','practise',g.get('diff',3),6,g['name'],tl,
      topic_parent=tn.get('parent'),topic_name=tn.get('name'))

def sh(cmd): return subprocess.run(cmd,shell=True,cwd=ROOT,capture_output=True,text=True)
def snapshot(): 
    snap={}
    for d,_,fs in os.walk(R):
        for f in fs:
            if f.endswith('.yaml'): p=os.path.join(d,f); snap[p]=open(p).read()
    return snap
def restore(snap):
    for p,s in snap.items():
        if open(p).read()!=s: open(p,'w').write(s)

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('--line',default='primaire'); ap.add_argument('--grade'); ap.add_argument('--subject'); ap.add_argument('--max',type=int); ap.add_argument('--dry',action='store_true')
    a=ap.parse_args()
    lines=yaml.safe_load(open(f'{HERE}/lines.yaml'))
    pf=f'{HERE}/progress.json'
    prog=json.load(open(pf)) if os.path.exists(pf) else {'done':[],'failed':{}}
    def remaining(name):
        gs=yaml.safe_load(open(f"{HERE}/{lines[name]['gaps']}"))
        return [g for g in gs if g['id'] not in prog['done'] and (a.grade is None or g['grade']==a.grade) and (a.subject is None or g['subject']==a.subject) and prog['failed'].get(g['id'],{}).get('tries',0)<2]
    # « auto » : première ligne (dans l'ordre de lines.yaml) qui a encore des lacunes ; le collège ne démarre qu'après le primaire.
    if a.line=='auto': a.line=next((n for n in lines if remaining(n)),'primaire')
    print(f'RESULT line={a.line}')
    cfg=lines[a.line]
    gaps=yaml.safe_load(open(f"{HERE}/{cfg['gaps']}"))
    todo=[g for g in gaps if g['id'] not in prog['done'] and (a.grade is None or g['grade']==a.grade) and (a.subject is None or g['subject']==a.subject) and prog['failed'].get(g['id'],{}).get('tries',0)<2]
    todo=todo[:a.max or cfg.get('dailyBatch',6)]
    print(f'RESULT pending={len(todo)}')
    if a.dry: [print(' ',g['id']) for g in todo]; return
    added=[];stop=None
    for g in todo:
        snap=snapshot()
        try:
            r=call(gen_prompt(g),0.5)
            ts=r['templates']
            if [t['kind'] for t in ts]!=[t['kind'] for t in g['templates']]: raise ValueError('modèles inattendus')
            for t in ts: check_struct(t,g)
            bad,tot=verify(g,ts)
            apply(g,ts)
            v=sh('npm run validate --silent')
            if v.returncode!=0: raise ValueError('validate: '+(v.stdout+v.stderr)[-300:])
            prog['done'].append(g['id']); prog['failed'].pop(g['id'],None); added.append(g['id'])
            print(f"RESULT ok {g['id']} (écartés {bad}/{tot})")
        except Limit as e:
            restore(snap); stop=str(e); print('RESULT limit',e); break
        except Exception as e:
            restore(snap); f=prog['failed'].setdefault(g['id'],{'tries':0}); f['tries']+=1; f['reason']=str(e)[:200]
            print(f"RESULT fail {g['id']}: {e}")
        json.dump(prog,open(pf,'w'),ensure_ascii=False,indent=1)
    json.dump(prog,open(pf,'w'),ensure_ascii=False,indent=1)
    print(f"RESULT added={len(added)} stop={stop}")
    print('RESULT ids='+','.join(added))
if __name__=="__main__": main()
