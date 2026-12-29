"""Measure Cinnamon label updates off-panel, using an isolated test profile only."""
import json, os, subprocess, tempfile, pathlib, re, ast, time
D=pathlib.Path(__file__).resolve().parent.parent
def evaluate(script):
    call=subprocess.check_output(['gdbus','call','--session','--dest','org.Cinnamon',
         '--object-path','/org/Cinnamon','--method','org.Cinnamon.Eval',
         '(()=>{const a=imports.ui.appletManager.get_object_for_uuid("anki-pulse@phu","anki-pulse@phu");'+script+'})()'],text=True)
    assert call.startswith('(true,'),call
    return json.loads(ast.literal_eval(call.strip()[6:-1].strip()))

with tempfile.TemporaryDirectory(prefix='pulse-test-') as tmp:
    base=pathlib.Path(tmp)
    root=base/'.cache/anki-pulse'
    root.mkdir(parents=True)
    # Same reader and renderer with detached Cinnamon widgets. No changes to
    # the live applet's data, preferences, menu or panel labels.
    evaluate('''
    const {St,Gio}=imports.gi;
    const p=Object.create(Object.getPrototypeOf(a));
    p.group=new St.BoxLayout();
    p.nums=[0,1,2].map(()=>new St.Label());
    p.info=new St.Label();
    p.track=new St.BoxLayout();
    p.fill=new St.Widget();
    p.menu={isOpen:false};
    p.prefs={bar:true,motion:true,profiles:{}};
    p.seq=0;
    p.set_applet_tooltip=()=>{};
    p.samples=[];
    p.nums[1].connect("notify::text",()=>p.samples.push([Date.now(),p.nums[1].text]));
    const dir=Gio.File.new_for_path('''+json.dumps(str(root))+''');
    p.file=dir.get_child("state.json");
    p.monitor=dir.monitor_directory(Gio.FileMonitorFlags.NONE,null);
    p.monitor.connect("changed",(_m,f,o)=>{if(f.equal(p.file)||(o&&o.equal(p.file))) p.read();});
    a._pulseLab=p;
    return true;''')
    try:
        env=dict(os.environ, HOME=tmp, ANKI_PULSE_TEST=tmp, XDG_CACHE_HOME=str(base/'.cache'),
                 XDG_CONFIG_HOME=str(base/'.config'),XDG_DATA_HOME=str(base/'.local/share'),
                 XDG_RUNTIME_DIR=tmp,QTWEBENGINE_CHROMIUM_FLAGS='--disable-gpu',PYTHONUNBUFFERED='1')
        run=subprocess.run(['dbus-run-session','--','bash','tests/python.sh','tests/integration.py'],
                           cwd=D,env=env,capture_output=True,timeout=25,text=True)
        print(run.stdout)
        assert run.returncode==0 and 'JS error' not in run.stderr,run.stderr
        start=int(re.search(r'start_answer_ms (\d+)',run.stdout)[1])
        samples=evaluate('return a._pulseLab.samples;')
        print('Cinnamon',samples)
        delay=next(t for t,v in samples if v=='1')-start
        assert 0<=delay<1000 and samples[-1][1]=='0'
        print('answer to Cinnamon label in',delay,'ms (detached)')
        state = root/'state.json'
        data = json.loads(state.read_text())
        def exercise(record, expected):
            tmpfile = root/'staging'
            tmpfile.write_text(record if isinstance(record,str) else json.dumps(record))
            tmpfile.replace(state)
            for _ in range(25):
                time.sleep(.04)
                value=evaluate("const p=a._pulseLab;return [p.info.text,p.nums[0].text];")
                if value==expected: return
            raise AssertionError((value,expected))
        data.update(status='online',seen=time.time(),cutoff=time.time()+300)
        data['decks'][0].update(counts=[0,0,0],answered=1,next=None)
        exercise(data,['Done · '+str(data['streak'])+'d',''])
        exercise(dict(data,cutoff=time.time()-1),['Refresh needed',''])
        exercise('bad json',['Anki',''])
        data.update(profile='new-profile')
        data['decks'][0].update(name='Long test deck '*15,counts=[12345,0,0],answered=0)
        exercise(data,['0%','12345'])
        exercise(dict(data,status='offline'),['Offline','12345'])
        print("complete, rollover, corrupted file, new profile, long name/count and offline OK")
    finally:
        evaluate('const p=a._pulseLab;p.dead=true;p.monitor.cancel();for (let w of [p.group,...p.nums,p.info,p.track,p.fill]) w.destroy();delete a._pulseLab;return true;')
