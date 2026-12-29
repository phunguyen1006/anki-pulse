import hashlib
import json
import os
import secrets
import time
import traceback
from pathlib import Path

from aqt import gui_hooks, mw
from aqt.operations import QueryOp
from aqt.theme import theme_manager
from aqt.qt import QApplication, QTimer
from .model import publish, snapshot

ROOT = Path(os.environ.get("XDG_CACHE_HOME") or Path.home()/".cache") / "anki-pulse"
OPTIONS = Path(os.environ.get("XDG_CONFIG_HOME") or Path.home()/".config") / "anki-pulse/options.json"
STATE = ROOT / "state.json"
REQUEST = ROOT / "open.json"


class Bridge:
    def __init__(self):
        ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.profile = None
        self.last = {}
        self.session = ""
        self.busy = False
        self.serial = 0
        self.syncing = False
        self.cache = {}
        self.delay = QTimer(mw)
        self.delay.setSingleShot(True)
        self.delay.timeout.connect(self.refresh)
        self.timer = QTimer(mw)
        self.timer.timeout.connect(self.tick)

    def opened(self):
        self.session = secrets.token_hex(12)
        self.profile = hashlib.sha256(str(mw.pm.profileFolder()).encode()).hexdigest()[:24]
        self.last = {}
        self.syncing = False
        self.cache = {}
        self.write("loading")
        self.timer.start(300)
        self.changed()

    def closed(self, *_):
        self.delay.stop()
        self.timer.stop()
        self.serial += 1
        if self.profile:
            self.write("offline")
        self.profile = None

    def theme_changed(self, *_):
        if self.profile:
            self.write(self.status)

    def write(self, status):
        self.status = status
        try:
            publish(STATE, dict(self.last, version=1, pid=os.getpid(), profile=self.profile,
                                session=self.session, dark=bool(theme_manager.night_mode), status=status, seen=int(time.time())))
        except OSError:
            traceback.print_exc()

    def changed(self, *_):
        if self.profile:
            self.serial += 1
            self.delay.start(100)

    def sync_start(self):
        self.syncing = True
        self.serial += 1
        if self.profile:
            self.write("sync")

    def sync_done(self):
        self.syncing = False
        self.cache = {k:v for k,v in self.cache.items() if k!="history"}
        self.changed()

    def refresh(self):
        if not self.profile or not mw.col or self.syncing or self.busy:
            return
        self.busy = True
        serial, cache = self.serial, self.cache

        def finish(data=None):
            self.busy = False
            if not self.profile:
                return
            if serial != self.serial:
                self.delay.start(50)
                return
            if data:
                self.last = data
            self.write("online" if data else "error")
            self.next_check = time.monotonic() + 20

        def failed(exc):
            print("Anki Pulse:", exc)
            finish()

        try:
            options=json.loads(OPTIONS.read_text())
        except (OSError, ValueError):
            options={}
        QueryOp(parent=mw, op=lambda col: snapshot(col, cache, options), success=finish
                ).failure(failed).run_in_background()

    def tick(self):
        if self.syncing or not self.profile or not mw.col:
            return
        if not self.busy and not self.delay.isActive() and (
            time.monotonic() >= getattr(self, 'next_check', 0)
            or self.last.get("cutoff", float("inf")) <= time.time()
        ):
            self.refresh()
        if REQUEST.exists():
            self.handle_request()

    def handle_request(self):
        try:
            request = json.loads(REQUEST.read_text())
            REQUEST.unlink(missing_ok=True)
            if not isinstance(request, dict) or request.get("session") != self.session:
                return
            if abs(time.time() - float(request["time"])) > 10:
                return
            if request.get("action")=="refresh":
                self.changed()
                return
            if request.get("action")=="play":
                from aqt.sound import av_player
                for word in self.last.get("words",[]):
                    if word["word"]==request.get("word") and word.get("audio"):
                        av_player.play_file(str(Path(mw.col.media.dir())/word["audio"]))
                        break
                return
            did = request.get("deck")
            if QApplication.activeModalWidget():
                return
            if mw.isMinimized():
                mw.showNormal()
            mw.show()
            mw.raise_()
            mw.activateWindow()
            # Only switch from idle screens. Never interrupt a question or editor.
            if (did and mw.state in ("deckBrowser", "overview")
                    and any(d["id"] == did for d in self.last.get("decks", []))
                    and mw.col.decks.get(int(did), default=False)):
                mw.col.decks.select(int(did))
                mw.onOverview()
        except (ValueError, TypeError, KeyError, OSError):
            REQUEST.unlink(missing_ok=True)


def install():
    bridge = Bridge()
    for hook, fn in (
        (gui_hooks.theme_did_change, bridge.theme_changed),
        (gui_hooks.profile_did_open, bridge.opened),
        (gui_hooks.profile_will_close, bridge.closed),
        (gui_hooks.sync_will_start, bridge.sync_start),
        (gui_hooks.sync_did_finish, bridge.sync_done),
        (gui_hooks.reviewer_did_answer_card, bridge.changed),
        (gui_hooks.operation_did_execute, bridge.changed),
        (gui_hooks.state_did_undo, bridge.changed),
        (gui_hooks.state_did_change, bridge.changed),
        (gui_hooks.state_did_reset, bridge.changed),
    ):
        hook.append(fn)
