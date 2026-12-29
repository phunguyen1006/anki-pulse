#!/usr/bin/python3
"""User-level installer. Keeps unrelated panel entries intact."""
import json
import shutil
import sys
import time
from pathlib import Path
from gi.repository import Gio

ROOT = Path(__file__).resolve().parent
HOME = Path.home()
UUID = 'anki-pulse@phu'
BACKUPS = HOME/'.local/state/anki-pulse/backups'
COMPONENTS = {
    'anki_pulse': HOME/'.local/share/Anki2/addons21/anki_pulse',
    UUID: HOME/'.local/share/cinnamon/applets'/UUID,
}

def main():
    action = sys.argv[1] if len(sys.argv)>1 else 'install'
    if action not in ('install','remove','restore') or (action=='restore' and len(sys.argv)!=3):
        raise SystemExit("install.py install | remove | restore BACKUP")
    settings = Gio.Settings.new("org.cinnamon")
    entries = list(settings.get_strv('enabled-applets'))
    others = [e for e in entries if e.split(':')[3] != UUID]
    current = int(settings.get_int('next-applet-id'))
    backup = BACKUPS/time.strftime('%Y%m%d-%H%M%S')
    backup.mkdir(parents=True, mode=0o700)
    (backup/'panel.json').write_text(json.dumps(dict(entries=entries,next_id=current), indent=2))
    print('Backup:',backup)
    for name,path in COMPONENTS.items():
        if path.is_symlink():
            raise SystemExit(f"Refusing to replace a symbolic link: {path}")
        if path.exists():
            shutil.copytree(path,backup/name,symlinks=True)
    target = entries.copy()
    source = ROOT
    if action == 'remove':
        target = others
    elif action == 'restore':
        source=(BACKUPS/sys.argv[2]).resolve()
        if source.parent!=BACKUPS:
            raise ValueError('Invalid backup name')
        previous=json.loads((source/'panel.json').read_text())
        saved=[e for e in previous['entries'] if e.split(':')[3]==UUID]
        target=others+saved
    elif entries==others:
        used=[int(e.split(':')[4]) for e in entries]
        instance=max(current, max(used,default=0)+1)
        order=max((int(e.split(':')[2]) for e in entries if e.startswith('panel1:left:')),default=0)+1
        target.append(f'panel1:left:{order}:{UUID}:{instance}')
        settings.set_int('next-applet-id',instance+1)
    if not target==entries and target==others:
        settings.set_strv('enabled-applets',target)
        Gio.Settings.sync()
        time.sleep(.4)
    for name,path in COMPONENTS.items():
        if path.exists():
            shutil.rmtree(path)
        if action!='remove' and (source/name).is_dir():
            shutil.copytree(source/name,path,ignore=shutil.ignore_patterns('__pycache__','*.pyc'))
    if target!=entries and target!=others:
        settings.set_strv('enabled-applets',target)
    Gio.Settings.sync()
    if list(settings.get_strv('enabled-applets')) != target:
        raise SystemExit("Check Cinnamon panel settings")
    print(action,'OK')

if __name__=='__main__':
    main()
