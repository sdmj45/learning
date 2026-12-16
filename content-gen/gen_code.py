#!/usr/bin/env python3
"""Pipeline code de la route : génère des questions originales (Gemini), les fait vérifier par une seconde passe
indépendante, puis les ajoute à content/code/questions.yaml (review: pending). Jamais de fusion automatique.
Usage : python3 content-gen/gen_code.py [--max 12] [--theme circulation]
Sortie : lignes « RESULT ... » pour le workflow."""
import argparse, collections, os, random, sys, yaml
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..')
sys.path.insert(0, HERE)
import gen
Q = os.path.join(ROOT, 'content/code/questions.yaml')
LANG = ('fr', 'en', 'zh')

PROMPT = """Tu écris des questions ORIGINALES pour l'épreuve théorique du permis B français (Code de la route en vigueur en France).
Thème : {theme} — sujet : {topic}.
Écris {n} questions à choix multiples (2 à 4 options, une ou plusieurs bonnes réponses). Règles :
- Questions originales ; ne recopie aucune banque officielle ou commerciale.
- Ne produis que des règles certaines et stables. Pas de cas ambigu, pas de chiffre incertain.
- Une question ne doit pas dépendre d'une image.
- Textes dans trois langues : fr (français naturel), en, zh (chinois simplifié).
- ref : article précis du Code de la route (ex. « Code de la route, art. R412-6 ») ou source officielle (securite-routiere.gouv.fr) ; sinon null.
- Varie la position des bonnes réponses. Ne répète pas ces questions déjà présentes : {known}
Réponds en JSON : liste d'objets {{"q":{{"fr","en","zh"}},"choices":[{{"fr","en","zh"}},...],"answers":[indices à partir de 0],"explain":{{"fr","en","zh"}},"ref":string|null}}."""

VERIFY = """Tu es moniteur d'auto-école expert du Code de la route français. Réponds à cette question à choix multiples SANS connaître la réponse attendue.
Question : {q}
Options :
{opts}
Réponds en JSON : {{"answers":[indices à partir de 0 des bonnes options],"sure":true|false,"why":"court"}}. sure=false si la règle est ambiguë, a changé récemment ou dépend du contexte."""

def valid(x):
    try:
        for k in ('q', 'explain'):
            assert all(isinstance(x[k][l], str) and x[k][l].strip() for l in LANG)
        ch = x['choices']; assert 2 <= len(ch) <= 4
        assert all(all(isinstance(c[l], str) and c[l].strip() for l in LANG) for c in ch)
        assert len({c['fr'] for c in ch}) == len(ch)
        a = x['answers']; assert a and all(isinstance(i, int) and 0 <= i < len(ch) for i in a) and len(set(a)) == len(a) and len(a) < len(ch)
        return True
    except (KeyError, TypeError, AssertionError):
        return False

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--max', type=int, default=12); ap.add_argument('--theme', default='')
    a = ap.parse_args()
    gen.KEY = os.environ['GEMINI_CONTENT_KEY']
    gaps = yaml.safe_load(open(os.path.join(HERE, 'gaps/code.yaml'), encoding='utf8'))
    doc = yaml.safe_load(open(Q, encoding='utf8')); qs = doc['questions']
    have = collections.Counter(q['theme'] for q in qs)
    order = sorted([t for t in gaps if (not a.theme or t == a.theme) and have[t] < gaps[t]['target']], key=lambda t: have[t] / gaps[t]['target'])
    print('RESULT line=code gaps=' + ','.join(f"{t}:{have[t]}/{gaps[t]['target']}" for t in order))
    added = []
    try:
        for theme in order:
            if len(added) >= a.max: break
            topic = random.choice(gaps[theme]['topics'])
            known = ' | '.join(q['q']['fr'] for q in qs if q['theme'] == theme)[-1500:]
            try:
                batch = gen.call(PROMPT.format(theme=theme, topic=topic, n=4, known=known), 0.7)
            except ValueError:
                continue
            for x in (batch if isinstance(batch, list) else []):
                if not valid(x): print('RESULT rejet forme', topic); continue
                opts = '\n'.join(f"{i}. {c['fr']}" for i, c in enumerate(x['choices']))
                try:
                    v = gen.call(VERIFY.format(q=x['q']['fr'], opts=opts), 0.0)
                except ValueError:
                    continue
                if not (isinstance(v, dict) and v.get('sure') is True and sorted(v.get('answers', [])) == sorted(x['answers'])):
                    print('RESULT rejet vérification', topic, '|', x['q']['fr'][:60]); continue
                n = sum(1 for q in qs if q['id'].startswith(f'gen-{theme}-')) + 1
                item = {'id': f'gen-{theme}-{n:03d}', 'theme': theme, 'review': 'pending'}
                if x.get('ref'): item['ref'] = x['ref']
                item.update({'q': x['q'], 'choices': x['choices'], 'answers': sorted(x['answers']), 'explain': x['explain']})
                qs.append(item); added.append(item['id'])
    except gen.Limit as e:
        print('RESULT limit', str(e)[:200])
    if added:
        head = open(Q, encoding='utf8').read(); head = head[:head.index('\nquestions:') + len('\nquestions:\n')]
        open(Q, 'w', encoding='utf8').write(head + yaml.safe_dump(qs, allow_unicode=True, sort_keys=False, width=1000))
    print('RESULT added=%d ids=%s' % (len(added), ','.join(added)))

if __name__ == '__main__': main()
