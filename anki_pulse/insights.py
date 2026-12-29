"""Read-only statistics and a bounded, local vocabulary sample."""
import datetime as dt
import html
import random
import re
import time
from pathlib import Path


def clean(value):
    value = re.sub(r'<[^>]*>|\[sound:[^\]]*\]', ' ', value)
    return ' '.join(html.unescape(value).split())


def vocabulary(col, previous):
    # Candidate pool is intentionally limited to notes with a real example.
    fields = {}
    for mid, name, pos in col.db.all("select ntid,name,ord from fields"):
        fields.setdefault(mid, {})[name] = pos
    kinds = [mid for mid, f in fields.items() if 'Meaning' in f and
             any(k in f for k in ('SentenceSimplified', 'ExampleChinese', 'Example'))]
    if not kinds:
        return []
    candidates = col.db.all("""
        select n.mid,n.flds,max(c.lapses),max(c.reps)
        from notes n join cards c on n.id=c.nid
        where c.queue>=0 and n.mid in (%s)
        group by n.id order by random() limit 300
        """ % ','.join('?' for _ in kinds), *kinds)
    # Weighted sampling without replacement gives forgotten cards more chances.
    candidates.sort(key=lambda r:random.random()**(1/(1+min(r[2],5)*3+bool(r[3])*2)),reverse=True)
    result = []
    seen = set(previous)
    media = Path(col.media.dir())
    for mid, raw, _, _ in candidates:
        values = raw.split('\x1f')
        def get(*names):
            return next((values[fields[mid][k]] for k in names
                         if k in fields[mid] and fields[mid][k]<len(values) and values[fields[mid][k]]), '')
        word = clean(get('Simplified','Hanzi','Answer'))
        if not re.fullmatch(r'[一-鿿]{1,8}', word) or word in seen:
            continue
        item = dict(word=word, pinyin=clean(get('Pinyin.1','Pinyin','Reading')),
                    meaning=clean(get('Meaning')), example=clean(get('SentenceSimplified','ExampleChinese','Example')),
                    reading=clean(get('SentencePinyin.1','ExamplePinyin')),
                    translation=clean(get('SentenceMeaning','ExampleEnglish','Translation')),
                    pos=clean(get('Part of speech','PartOfSpeech')))
        if not all(item[k] for k in ('meaning','example','pinyin')):
            continue
        match = re.search(r'\[sound:([^/\\\]]+\.(?:mp3|wav|ogg|m4a|opus))\]',get('Audio'),re.I)
        if match and (media/match[1]).is_file():
            item['audio']=match[1]
        result.append(item)
        seen.add(word)
        if len(result)==12:
            break
    return result


def insights(col, cache, start, rows, options):
    today = col.sched.today
    dates = [start-dt.timedelta(days=i) for i in range(83,-1,-1)]
    if 'history' not in cache:
        history = dict(col.db.all("""
            select date(id/1000,'unixepoch','localtime',?),count(*) from revlog
            where ease>0 and id>=? and id<? group by 1""",
            f'-{start.hour} hours',int(dates[0].timestamp()*1000),int(start.timestamp()*1000)))
        cache['history']=[history.get(day.date().isoformat(),0) for day in dates[:-1]]
    heat = cache['history']+[col.db.scalar("select count(*) from revlog where id>=? and ease>0",int(start.timestamp()*1000))]
    pace = col.db.all("""select c.did,count(*),sum(r.time) from revlog r join cards c on c.id=r.cid
        where r.id>=? and r.ease>0 and r.time>0 group by c.did""",int(dates[-7].timestamp()*1000))
    by_id={int(r['id']):r for r in rows}
    for row in rows:
        row.update(paceN=0,paceMs=0,forecast=[0]*7)
    for did,n,ms in pace:
        if did in by_id:
            by_id[did].update(paceN=n,paceMs=ms)
    for did,due,n in col.db.all("""select did,due,count(*) from cards
        where queue in (2,3) and due>? and due<=? group by did,due""",today,today+7):
        if did in by_id:
            by_id[did]['forecast'][due-today-1]=n
    for row in reversed(rows):
        if row['parent'] and not row['filtered']:
            parent=by_id[int(row['parent'])]
            for k in ('paceN','paceMs'):
                parent[k]+=row[k]
            parent['forecast']=[a+b for a,b in zip(parent['forecast'],row['forecast'])]
    now=int(time.time())
    if options.get('immersion',True):
        if now>=cache.get('expires',0):
            words=vocabulary(col,[w['word'] for w in cache.get('words',[])])
            cache['words']=words or vocabulary(col,[]) if cache.get('words') else words
            cache['batch']=now
            cache['expires']=now+max(1,len(cache['words']))*900
    else:
        cache.update(words=[],expires=0)
    return dict(heat=heat,day=start.date().isoformat(),words=cache.get('words',[]),
                batch=cache.get('batch',0),paceMs=sum(r[2] for r in pace),paceN=sum(r[1] for r in pace))
