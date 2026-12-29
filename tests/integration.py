"""Run only using test-ui.sh, with a fresh HOME and isolated Anki instance."""
import os, time, json, shutil, sys, traceback
from pathlib import Path

home=Path(os.environ['ANKI_PULSE_TEST'])
assert home == Path.home() and home.name.startswith('pulse-test-')
base=home/'Anki2'
base.mkdir()
shutil.copytree('anki_pulse',base/'addons21'/'anki_pulse')
from scheduler import seed
import aqt, anki.lang
from aqt.profiles import ProfileManager
from aqt.qt import QTimer
anki.lang.set_lang('en_US')
aqt.AnkiApp.KEY='anki-pulse-test-'+str(os.getpid())
pm=ProfileManager(base)
pm.setupMeta()
pm.create('Test')
pm.load('Test')
pm.setLang('en_US')
pm.meta['firstRun']=False
pm.meta['updates']=False
pm.save()
from anki.collection import Collection
pm.profileFolder()
col=Collection(str(base/'Test'/'collection.anki2'))
seed(col)
col.close()
state=home/'.cache/anki-pulse/state.json'
import aqt.main
aqt.main.AnkiQt.setup_auto_update=lambda *_: None
aqt.main.AnkiQt.maybe_check_for_addon_updates=lambda *_: None
app=aqt._run(['anki','-b',str(base),'-p','Test'],exec=False)
mw=aqt.mw
stage=0
start=time.monotonic()

def check():
    global stage,start
    try:
        if time.monotonic()-start>10:
            print('timeout',stage,mw.state,[x.windowTitle() for x in app.topLevelWidgets() if x.isVisible()])
            os._exit(2)
        if not state.exists(): return
        data=json.loads(state.read_text())
        if data['status']!='online': return
        deck=next(d for d in data['decks'] if d['name']=='Chinese')
        if stage==0 and time.monotonic()-start>1 and mw.state=='deckBrowser':
            assert deck['counts']==[20,0,0]
            from aqt.theme import theme_manager
            original=theme_manager.night_mode
            for mode in [not original,original]:
                theme_manager.set_night_mode(mode)
                aqt.gui_hooks.theme_did_change()
                assert json.loads(state.read_text())['dark'] == mode
            print('theme change OK')
            print('start',deck)
            (state.parent/'open.json').write_text(json.dumps(dict(deck=deck['id'],time=time.time(),session=data['session'])))
            stage=1
        elif stage==1 and time.monotonic()-start>1.8 and mw.state=='overview':
            assert str(mw.col.decks.selected())==deck['id']
            mw.onStudyKey()
            stage=10
        elif stage==10 and time.monotonic()-start>2.8 and mw.state=='review' and mw.reviewer.state=='question':
            mw.reviewer._showAnswer()
            stage=11
        elif stage==11 and time.monotonic()-start>3.2 and mw.reviewer.state=='answer':
            start=time.monotonic()
            print("start_answer_ms",int(time.time()*1000))
            mw.reviewer._answerCard(1)
            stage=2
        elif stage==2 and deck['answered']==1:
            delay=time.monotonic()-start
            print('answer',deck,delay)
            assert delay<1 and deck['counts']==[19,1,0]
            mw.onUndo()
            stage=3
        elif stage==3 and deck['answered']==0:
            assert deck['counts']==[20,0,0]
            print("undo OK")
            aqt.gui_hooks.sync_will_start()
            assert json.loads(state.read_text())['status']=='sync'
            aqt.gui_hooks.sync_did_finish()
            stage=5
        elif stage==5:
            print("simulated sync OK")
            mw.close()
            stage=4
    except Exception:
        traceback.print_exc()
        os._exit(3)
timer=QTimer()
timer.timeout.connect(check)
timer.start(40)
app.exec()
assert stage==4 and json.loads(state.read_text())['status']=='offline'
print("integration OK")
