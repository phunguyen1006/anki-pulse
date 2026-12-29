import datetime as dt
import tempfile
import time
import sys
from pathlib import Path
from anki.collection import Collection
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'anki_pulse'))
from model import snapshot, previous_streak

def seed(col):
    did = col.decks.id("Chinese::Vocab")
    for i in range(27):
        note = col.new_note(col.models.by_name("Basic"))
        note['Front'] = str(i)
        note['Back'] = 'pulse'
        col.add_note(note, did)
    col.decks.new_filtered('Filtered')
    col.decks.select(did)
    return did

def run(col):
    did=seed(col)
    cache={}
    def read():
        data=snapshot(col,cache)
        rows={r['name']:r for r in data['decks']}
        assert 'Default' not in rows and rows['Filtered']['filtered']
        assert rows['Chinese']['counts']==rows['Vocab']['counts']
        assert rows['Vocab']['parent']==rows['Chinese']['id']
        print(rows['Chinese'], 'streak',data['streak'])
        return rows['Chinese']
    assert read()['counts']==[20,0,0]
    card=col.sched.getCard()
    col.sched.answerCard(card,1)
    assert read()['counts']==[19,1,0] and read()['answered']==1
    col.undo()
    assert read()['counts']==[20,0,0] and read()['answered']==0
    col.sched.answerCard(col.sched.getCard(),4)
    assert read()['counts']==[19,0,0] and read()['answered']==1
    col.db.execute('update cards set queue=2,type=2,due=? where id=?',col.sched.today,card.id)
    assert read()['counts']==[19,0,1]
    col.db.execute('update cards set queue=1,type=1,due=? where id=?',int(time.time())+4000,card.id)
    assert read()['next'] is not None
    start=dt.datetime.fromtimestamp(col.sched.day_cutoff)-dt.timedelta(days=1)
    for days in [1,2,4]:
        col.db.execute('insert into revlog values(?,?,?,?,?,?,?,?,?)',int((start-dt.timedelta(days=days)).timestamp())*1000,card.id,-1,1,0,0,0,0,0)
    assert previous_streak(col,start)==2
    assert snapshot(col,{})['streak']==3
    assert snapshot(col,{0:8})['streak']==3
    print("scheduler OK")

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as d:
        col=Collection(d+'/collection.anki2')
        try: run(col)
        finally: col.close()
