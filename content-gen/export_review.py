#!/usr/bin/env python3
"""Exporte les questions du code de la route en paquet de relecture pour un autre AI.
Usage : python3 content-gen/export_review.py <dossier de sortie>
Produit : questions.md, questions.csv, PROMPT.md, images/ (uniquement celles utilisées)."""
import csv, os, shutil, sys, yaml
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[1]; os.makedirs(os.path.join(out, 'images'), exist_ok=True)
d = yaml.safe_load(open(os.path.join(ROOT, 'content/code/questions.yaml'), encoding='utf8'))
themes = {t['id']: t['name']['fr'] for t in d['themes']}
LEGI = 'https://www.legifrance.gouv.fr/codes/texte_lc/LEGITEXT000006074228'
L = 'ABCD'
md = ['# Code de la route — questions à vérifier\n', f"Total : {len(d['questions'])} questions. Les réponses sont données par lettre (A = première option). Une question peut avoir plusieurs bonnes réponses.\n"]
rows = []
for q in d['questions']:
    img = os.path.basename(q['img']) if q.get('img') else ''
    if img:
        shutil.copy(os.path.join(ROOT, 'static', q['img'].lstrip('/')), os.path.join(out, 'images', img))
    good = ''.join(L[i] for i in q['answers'])
    ref = q.get('ref') or ''
    md.append(f"## {q['id']} — {themes[q['theme']]}\n")
    if img: md.append(f"Image : `images/{img}`\n")
    md.append(f"**FR** {q['q']['fr']}\n")
    for i, c in enumerate(q['choices']): md.append(f"- {L[i]}. {c['fr']}")
    md.append(f"\n**Bonne(s) réponse(s) : {good}**\n")
    md.append(f"Explication : {q['explain']['fr']}\n")
    md.append(f"**EN** {q['q']['en']}  \n" + '  \n'.join(f"{L[i]}. {c['en']}" for i, c in enumerate(q['choices'])) + f"  \nExplanation: {q['explain']['en']}\n")
    md.append(f"**ZH** {q['q']['zh']}  \n" + '  \n'.join(f"{L[i]}. {c['zh']}" for i, c in enumerate(q['choices'])) + f"  \n说明：{q['explain']['zh']}\n")
    md.append(f"Référence : {ref or '(aucune — à justifier)'}" + (f" — {LEGI}" if ref.startswith('Code de la route') else '') + "\n")
    rows.append([q['id'], q['theme'], q['q']['fr']] + [c['fr'] for c in q['choices']] + [''] * (4 - len(q['choices'])) + [good, q['explain']['fr'], ref, LEGI if ref.startswith('Code de la route') else '', img, q['q']['en'], q['q']['zh']])
open(os.path.join(out, 'questions.md'), 'w', encoding='utf8').write('\n'.join(md))
with open(os.path.join(out, 'questions.csv'), 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.writer(f); w.writerow(['id', 'theme', 'question_fr', 'A', 'B', 'C', 'D', 'bonne_reponse', 'explication_fr', 'reference', 'lien', 'image', 'question_en', 'question_zh']); w.writerows(rows)
open(os.path.join(out, 'PROMPT.md'), 'w', encoding='utf8').write('''# Prompt de vérification (à coller avec questions.md)

Tu es un moniteur d'auto-école expert du Code de la route français (en vigueur en France métropolitaine, épreuve théorique du permis B). On te donne des questions originales à choix multiples avec leur réponse officielle supposée, une explication et un article de référence. Ne te fie pas à la réponse donnée : retrouve-la toi-même, puis compare.

Pour CHAQUE question, dans l'ordre des numéros, réponds sur une ligne :
`id | verdict | réponse correcte selon toi | problème (si verdict ≠ OK) | correction proposée`

verdict ∈ OK / ERREUR_REPONSE (la bonne réponse indiquée est fausse) / AMBIGUE (plusieurs lectures possibles, ou un chiffre qui a changé) / ERREUR_EXPLICATION / ERREUR_REFERENCE (l'article cité ne correspond pas) / ERREUR_TRADUCTION (EN ou ZH ne dit pas la même chose que FR) / IMAGE (l'image ne correspond pas au texte ou au panneau officiel).

Règles : cite l'article du Code de la route (ou la source officielle) pour chaque problème ; si tu n'es pas sûr, écris AMBIGUE plutôt que d'inventer ; vérifie aussi les distances, vitesses, délais et taux ; vérifie que les options fausses sont bien fausses ; n'utilise que des sources officielles (Légifrance, securite-routiere.gouv.fr). À la fin, donne un tableau récapitulatif du nombre de questions par verdict.
''')
print('ok', len(rows))
