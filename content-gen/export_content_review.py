#!/usr/bin/env python3
"""Exporte un paquet de relecture (Markdown + CSV + PROMPT) pour des modules de contenu.
Usage : python3 content-gen/export_content_review.py <dossier> <id-module> [<id-module> ...]"""
import sys,os,csv,yaml,re
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); C=os.path.join(ROOT,'content')
out=sys.argv[1]; ids=sys.argv[2:]; os.makedirs(out,exist_ok=True)
SUBS=['math','french','science','history','geography','emc','english']
def load(p): return yaml.safe_load(open(p,encoding='utf-8'))
data={}
for s in SUBS:
    fr=os.path.join(C,s,'fr.yaml') if s!='math' else os.path.join(C,'i18n','fr.yaml')
    data[s]=dict(acts=load(f'{C}/{s}/activities.yaml'),tpl={t['id']:t for t in load(f'{C}/{s}/templates.yaml')['templates']},con={c['id']:c for c in load(f'{C}/{s}/concepts.yaml')['concepts']},st=(load(fr) or {}).get('strings',{}))
md=['# Relecture de contenu — Couyaya\n','Voir PROMPT.md pour la consigne.\n']; rows=[]
for mid in ids:
    for s,d in data.items():
        act=next((a for a in d['acts']['activities'] if a['id']==mid),None)
        if not act: continue
        obj=next(o for o in d['acts']['objectives'] if o['id']==act['objectiveId']); con=d['con'][obj['conceptId']]
        md.append(f"\n## {mid} — {d['st'].get('act.'+mid,mid)}\nMatière : {s} · niveau {con['grade']} · âges {obj['ageRange']}\n")
        for tid in act['templates']:
            t=d['tpl'][tid]; hs=[d['st'].get(f'hint.{tid}.{i}','') for i in (1,2)]
            if 'items' in t:
                for i,it in enumerate(t['items'],1):
                    q=d['st'].get(it.get('q',''),it.get('q','')); o=it['options']
                    ref=f"{tid}/{it['id']}"
                    md.append(f"- **{ref}** {q}"+(f"  (image : {it['pic']})" if it.get('pic') else '')+(f"  (audio : {it['say']})" if it.get('say') else '')+f"\n  - ✔ bonne réponse : {o[0]}\n  - ✘ distracteurs : {' | '.join(o[1:])}")
                    rows.append([mid,s,con['grade'],'choix',ref,q,it.get('pic') or '',o[0],' | '.join(o[1:])])
            else:
                k=next(x for x in ('sort','classify','match') if x in t); q=d['st'].get(f'q.{tid}','')
                md.append(f"- **{tid}** [{k}] {q}")
                for b in t[k]:
                    if k=='sort': txt=' < '.join(b['cards']); md.append(f"  - ordre correct : {txt}"); rows.append([mid,s,con['grade'],k,tid+'/'+b['id'],q,'',txt,''])
                    elif k=='match': txt=' ; '.join(f'{a} ↔ {c}' for a,c in b['pairs']); md.append(f"  - paires : {txt}"); rows.append([mid,s,con['grade'],k,tid+'/'+b['id'],q,'',txt,''])
                    else:
                        txt=' ; '.join(f"{c} → {b['bins'][j]}" for c,j in b['cards']); md.append(f"  - classement : {txt}"); rows.append([mid,s,con['grade'],k,tid+'/'+b['id'],q,'',txt,''])
        break
open(f'{out}/questions.md','w',encoding='utf-8').write('\n'.join(md)+'\n')
with open(f'{out}/questions.csv','w',newline='',encoding='utf-8') as f:
    w=csv.writer(f); w.writerow(['module','matiere','niveau','type','id','question','image','bonne_reponse','distracteurs']); w.writerows(rows)
open(f'{out}/PROMPT.md','w',encoding='utf-8').write("""# Consigne de vérification (contenu éducatif, école primaire française)

Tu es relecteur pédagogique. Pour CHAQUE ligne de `questions.md` / `questions.csv` :
1. Retrouve la réponse toi-même, sans te fier à « bonne réponse ». Vérifie chiffres, calculs, orthographe, faits.
2. Vérifie que la bonne réponse est UNIQUE et qu'aucun distracteur n'est aussi correct (ambiguïté).
3. Vérifie que le niveau est adapté au programme de l'Éducation nationale pour le niveau indiqué (GS = 5 ans, cycle 1 ; CM2 = cycle 3) : signale « HORS PROGRAMME » si trop difficile ou trop facile.
4. Pour les exercices à images (émojis), signale ceux qui peuvent se lire autrement selon la plateforme.
5. Pour sort/match/classify : vérifie l'ordre ou les associations.
Sources : programmes officiels (eduscol, Bulletin officiel), Légifrance, sources institutionnelles uniquement. Doute = AMBIGUE.

Réponds par un tableau : `id | verdict | problème | correction proposée`, avec verdict dans {OK, ERREUR_REPONSE, AMBIGUE, HORS_PROGRAMME, IMAGE, ERREUR_ORTHO}. Termine par un récapitulatif par verdict et la liste des corrections prioritaires.
""")
print(len(rows),'lignes')
