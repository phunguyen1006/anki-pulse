// Fcitx can change input contexts before Cinnamon emits notify::focus-window.
// Sample the outgoing method while outside Anki, never after the transition.
const {Gio,GLib} = imports.gi;
const Loop = imports.mainloop;

class Keyboard {
    constructor() {
        this.generation=0;
        this.previous=null;
        this.inside=false;
        this.pending=false;
        this.signal=global.display.connect('notify::focus-window',()=>this.focus());
        this.poll=Loop.timeout_add(350,()=>{
            if (!this.inside && !this.pending && !this.delay && global.display.focus_window)
                this.sample();
            return true;
        });
        this.focus();
        if (!this.inside) this.sample();
    }

    call(method,arg,done) {
        Gio.DBus.session.call('org.fcitx.Fcitx5','/controller','org.fcitx.Fcitx.Controller1',
            method,arg?new GLib.Variant('(s)',[arg]):null,null,
            Gio.DBusCallFlags.NO_AUTO_START,500,null,(bus,result)=>{
                let value=null;
                try { value=bus.call_finish(result).deep_unpack()[0]; }
                catch (_) { /* Fcitx is optional and may restart. */ }
                if (done) done(value);
            });
    }

    sample() {
        const generation=this.generation;
        this.pending=true;
        this.call('CurrentInputMethod',null,im=>{
            this.pending=false;
            if (generation===this.generation && !this.inside && im) this.previous=im;
        });
    }

    focus() {
        const w=global.display.focus_window;
        if (!w) return; // Transient gap during Alt+Tab or a panel menu.
        const entering=(w.get_wm_class()||'').toLowerCase()==='anki';
        const leaving=this.inside && !entering;
        this.inside=entering;
        ++this.generation;
        if (this.delay) Loop.source_remove(this.delay);
        if (leaving) this.restore=this.previous;
        this.delay=Loop.timeout_add(115,()=>{
            this.delay=0;
            if (!global.display.focus_window) return false;
            if (this.inside) {
                this.restore=null;
                this.call('SetCurrentIM','pinyin');
            } else if (this.restore) {
                this.call('SetCurrentIM',this.restore);
                this.restore=null;
            } else this.sample();
            return false;
        });
    }

    destroy() {
        ++this.generation;
        global.display.disconnect(this.signal);
        Loop.source_remove(this.poll);
        if (this.delay) Loop.source_remove(this.delay);
        if ((this.inside || this.restore) && this.previous)
            this.call('SetCurrentIM',this.previous);
    }
}
module.exports={Keyboard};
