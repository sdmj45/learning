import re,json,sys,os
def setkeys(path,d):
    s=open(path).read()
    for k,v in d.items():
        pat=re.compile(r'^(\s*)'+re.escape(k)+r':.*$',re.M)
        line=lambda ind,k=k,v=v:f'{ind}{k}: {json.dumps(v,ensure_ascii=False)}'
        if pat.search(s): s=pat.sub(lambda m:line(m.group(1)),s,count=1)
        else: s=s.rstrip('\n')+'\n'+line('  ')+'\n'
    open(path,'w').write(s)

R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','content')
J=lambda x:json.dumps(x,ensure_ascii=False)
def insert_section(path,key,lines):
    s=open(path).read()
    m=re.search(r'^'+key+r':.*\n',s,re.M)
    assert m,(path,key)
    n=re.search(r'^\S',s[m.end():],re.M)
    pos=m.end()+n.start() if n else len(s)
    head=s[:pos]
    if not head.endswith('\n'): head+='\n'
    open(path,'w').write(head+''.join(l+'\n' for l in lines)+s[pos:])
def has(path,needle): return needle in open(path).read()
def tbody(t):
    k=t['kind']
    if k=='items':
        out="    items:\n"
        for i,(q,*o) in enumerate(t['data'],1):
            out+=f"      - {{ id: q{i}, q: {t['id']}.q{i}, options: {J(o)} }}\n"
        return out
    if k=='sort':
        return "    sort:\n"+"".join(f"      - {{ id: s{i}, cards: {J(c)} }}\n" for i,c in enumerate(t['data'],1))
    if k=='classify':
        bins,cs=t['data']
        return f"    classify:\n      - id: c1\n        bins: {J(bins)}\n        pick: {t.get('pick',6)}\n        cards: ["+', '.join(f'[{J(c)}, {b}]' for c,b in cs)+"]\n"
    if k=='match':
        return f"    match:\n      - id: m1\n        pick: {t.get('pick',4)}\n        pairs: ["+', '.join(f'[{J(a)}, {J(b)}]' for a,b in t['data'])+"]\n"
def module(sub,topic,cid,kind,grade,cname,band,ages,minutes,aid,step,wave,mode,stage,diff,count,aname,templates,topic_parent=None,topic_name=None,topic_order=9):
    c=f'{R}/{sub}/concepts.yaml'; a=f'{R}/{sub}/activities.yaml'; t=f'{R}/{sub}/templates.yaml'
    fr=f'{R}/i18n/fr.yaml' if sub=='math' else f'{R}/{sub}/fr.yaml'
    assert not has(c,f'id: {cid},'),cid
    if not has(c,f'id: {topic}, '):
        insert_section(c,'topics',[f"  - {{ id: {topic}"+(f", parentId: {topic_parent}" if topic_parent else "")+f", order: {topic_order} }}"])
        if topic_name: setkeys(fr,{f'path.{topic}':topic_name})
    insert_section(c,'concepts',[f"  - {{ id: {cid}, topicId: {topic}, kind: {kind}, grade: {grade} }}"])
    oid='o.'+aid
    insert_section(a,'objectives',[f"  - {{ id: {oid}, conceptId: {cid}, band: {band}, ageRange: [{ages[0]}, {ages[1]}], minutes: {minutes} }}"])
    insert_section(a,'activities',[f"  - {{ id: {aid}, step: {step}, "+(f"wave: {wave}, " if wave else "")+f"objectiveId: {oid}, mode: {mode}, stage: {stage}, difficulty: {diff}, templates: [{', '.join(x['id'] for x in templates)}], count: {count} }}"])
    S={f'concept.{cid}':cname,f'act.{aid}':aname}
    txt=open(t).read().rstrip('\n')
    for x in templates:
        assert f'id: {x["id"]}\n' not in txt+'\n',x['id']
        txt+=f"\n  - id: {x['id']}\n    conceptId: {cid}\n    hints: 2\n"+tbody(x).rstrip('\n')
        S[f'hint.{x["id"]}.1']=x['h'][0]; S[f'hint.{x["id"]}.2']=x['h'][1]
        if x['kind']=='items':
            for i,(q,*_) in enumerate(x['data'],1): S[f'{x["id"]}.q{i}']=q
        else: S[f'q.{x["id"]}']=x['q']
    open(t,'w').write(txt+'\n')
    setkeys(fr,S)
I=lambda id,h,data:dict(id=id,kind='items',h=h,data=data)
