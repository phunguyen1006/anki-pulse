const Applet = imports.ui.applet;
const Popup = imports.ui.popupMenu;
const Mainloop = imports.mainloop;
const Util = imports.misc.util;
const {St, Gio, GLib, Clutter, Atk} = imports.gi;
const Model = require('./model');
const ROOT = GLib.get_user_cache_dir() + '/anki-pulse';
const CONF = GLib.get_user_config_dir() + '/anki-pulse';
const COLORS = ['#73baff','#ff838e','#62dfa8'];
const INK = ['#155ebc','#bd2c35','#087345'];
const WIDTH = 364;
const icon = (name,size=16) => new St.Icon({icon_name:name,icon_size:size,
    icon_type:name==='anki' ? St.IconType.FULLCOLOR : St.IconType.SYMBOLIC,
    y_align:Clutter.ActorAlign.CENTER});
const answers = n => n+(n===1?' answer':' answers');
const brand = (choice,size) => choice==='anki' ? icon('anki',size) :
    label('安','font-size:'+(size-2)+'px; font-weight:bold; text-align:center;');
const minutes = ms => (ms>0 && ms<60000 ? '<1' : Math.floor(ms/60000))+' min';
const now = () => Date.now()/1000;
const clock = t => GLib.DateTime.new_from_unix_local(Math.floor(t)).format('%H:%M');
const label = (text, style=null) => new St.Label({text, style, y_align:Clutter.ActorAlign.CENTER});
const write = (file,obj) => GLib.file_set_contents(file, JSON.stringify(obj));
const clean = s => s.replace(/[\r\n\t]/g, ' ');

class Pulse extends Applet.Applet {
    constructor(orientation, height, id) {
        super(orientation, height, id);
        this.menu = new Applet.AppletPopupMenu(this, orientation);
        this._menuManager.addMenu(this.menu);
        this.menu.actor.add_style_class_name('pulse-decks-menu');
        this.menu.box.set_style('padding:5px 8px; spacing:0;');
        this.group = new St.BoxLayout({style:'spacing: 8px; padding: 0 3px;'});
        this.actor.add_child(this.group);
        this.logo = new St.Bin({width:18,y_align:Clutter.ActorAlign.CENTER});
        this.group.add_child(this.logo);
        this.nums = COLORS.map(color => {
            const l = label('','font-weight: bold; text-align: center; min-width: 20px; color:'+color+';');
            this.group.add_child(l);
            return l;
        });
        this.track = new St.BoxLayout({y_align:Clutter.ActorAlign.CENTER,
            style:'background-color: rgba(150,165,190,0.35); width: 54px; height: 4px; border-radius: 3px;'});
        this.fill = new St.Widget({style:'background-color:#70b5ff; border-radius:3px;'});
        this.track.add_child(this.fill);
        this.group.add_child(this.track);
        this.info = label('Anki','font-weight:bold;');
        this.group.add_child(this.info);
        this.prefs = {bar:true, motion:true, icon:'hanzi', theme:'auto', profiles:{}};
        GLib.mkdir_with_parents(CONF,448);
        GLib.mkdir_with_parents(ROOT,448);
        this.configPath = CONF+'/options.json';
        if (GLib.file_test(this.configPath,GLib.FileTest.EXISTS)) {
            try {
                const p = JSON.parse(new TextDecoder().decode(GLib.file_get_contents(this.configPath)[1]));
                if (p && p.profiles && typeof p.profiles === 'object') Object.assign(this.prefs,p);
            } catch(e) { global.logError(e); }
        }
        this.seq = 0;
        this.file = Gio.File.new_for_path(ROOT+'/state.json');
        this.monitor = Gio.File.new_for_path(ROOT).monitor_directory(Gio.FileMonitorFlags.NONE,null);
        this.monitor.connect('changed',(_m,file,other) => {
            if (file.equal(this.file) || (other && other.equal(this.file))) this.read();
        });
        this.watch = Mainloop.timeout_add_seconds(5, () => {
            if (this.data && this.summary) {
                const s = Model.summarize(this.data,this.ids,now());
                if (s.stale !== this.summary.stale || s.live !== this.summary.live) this.render();
            }
            return true;
        });
        this.render();
        this.read();
    }

    read() {
        const seq = ++this.seq;
        this.file.load_contents_async(null,(file,result) => {
            if (seq !== this.seq || this.dead) return;
            try {
                const d = JSON.parse(new TextDecoder().decode(file.load_contents_finish(result)[1]));
                if (d.version !== 1 || !d.profile) throw Error('Unsupported version');
                this.status = d.status;
                if (!Array.isArray(d.decks) || !d.cutoff) throw Error('Waiting for Anki');
                if (!d.decks.every(r => typeof r.name==='string' && Array.isArray(r.counts)
                    && r.counts.length===3 && r.counts.every(Number.isInteger))) throw Error('Invalid data');
                this.data = d;
                const ids = this.prefs.profiles[d.profile];
                this.ids = Array.isArray(ids) ? ids : Model.initial(d.decks);
            } catch(e) {
                this.data = null;
            }
            this.render();
        });
    }

    render() {
        if (this.logo && this.currentLogo!==this.prefs.icon) {
            this.currentLogo=this.prefs.icon;
            this.logo.set_child(brand(this.currentLogo,18));
        }
        const d = this.data;
        if (typeof d?.dark==='boolean') this.ankiDark=d.dark;
        this.dark=this.prefs.theme==='dark' || (this.prefs.theme==='auto' && !!this.ankiDark);
        if (this.menu.actor) {
            if (this.dark) this.menu.actor.add_style_class_name('pulse-dark');
            else this.menu.actor.remove_style_class_name('pulse-dark');
        }
        const s = this.summary = d ? Model.summarize(d,this.ids,now()) : null;
        const show = s && !s.stale && s.selected.length > 0;
        const numbers = show && !s.complete && (s.total > 0 || !s.live || s.next);
        const bar = numbers && s.live && this.prefs.bar && global.screen_width >= 1100;
        this.group.opacity = s && s.live ? 255 : 178;
        this.nums.forEach((l,i) => {
            l.visible = !!numbers;
            const n = numbers ? String(s.counts[i]) : '';
            if (n !== l.text && l.text && n && s.live && this.prefs.motion) {
                l.opacity = 125;
                l.ease({opacity:255, duration:160, mode:Clutter.AnimationMode.EASE_OUT_QUAD});
            }
            if (n && n.length > (l.digits || 2)) {
                l.digits = n.length;
                l.set_style('font-weight:bold; text-align:center; color:'+COLORS[i]+'; min-width:'+(n.length*9)+'px;');
            }
            l.text = n;
        });
        this.track.visible = !!bar;
        if (bar) {
            this.fill.visible = s.percent > 0;
            this.fill.width = Math.max(1,Math.round(54*s.percent/100));
        }
        this.info.text = !s ? 'Anki' : s.stale ? 'Refresh needed' :
            !show ? 'Select decks' : !s.live ? 'Offline' : s.complete ? 'Done · '+d.streak+'d' :
            !s.total ? (s.next ? 'Next at '+clock(s.next) : 'No cards due') : s.percent+'%';
        this.note = !s ? (this.status==='loading' ? 'Loading…' : 'Open Anki to refresh') :
            s.stale ? 'New day · Open Anki to refresh' :
            s.live ? 'Today' : (d.status==='sync' ? 'Syncing' : d.status==='error' ?
                'Update failed' : 'Offline')+' · '+clock(d.updated);
        this.set_applet_tooltip('Anki Pulse · '+this.note+(show ?
            '\nNew '+s.counts[0]+'   Learn '+s.counts[1]+'   Due '+s.counts[2]+
            '\n'+s.selected.map(x=>clean(x.name)).join(', ') : ''));
        if (this.actor) this.actor.accessible_name = 'Anki Pulse, '+this.note+(show ? ', '+s.counts[0]+' new, '+s.counts[1]+' learning, '+s.counts[2]+' due' : '');
        if (this.menu.isOpen) {
            const key = JSON.stringify([d && d.profile, d && d.streak, d && d.decks, this.ids, this.note, this.prefs.bar, this.prefs.motion, this.prefs.icon, this.prefs.theme, this.dark]);
            if (key !== this.lastMenuKey) this.build();
            this.lastMenuKey = key;
        }
    }

    save() {
        write(this.configPath,this.prefs);
        this.render();
    }

    openAnki(deck) {
        if (this.data && this.summary.live) {
            write(ROOT+'/open.json',{session:this.data.session,time:now(),deck});
        } else {
            Util.spawn(['anki']);
        }
    }

    // Keep a native PopupBaseMenuItem as the keyboard target of each deck.
    row(style, name=null, run=null, stay=true) {
        const item = new Popup.PopupBaseMenuItem({reactive:!!run});
        item.actor.set_style_class_name('pulse-row '+style);
        const box = new St.BoxLayout({style:'width:'+WIDTH+'px;'});
        item.addActor(box, {span:-1});
        if (name) item.actor.accessible_name = name;
        if (run) {
            item.key = name;
            if (stay) item.activate = event => item.emit('activate',event,true);
            item.connect('activate',()=>{
                if (!stay) return run();
                Mainloop.idle_add(()=>{
                    if (!this.dead && this.menu.isOpen) run();
                    return false;
                });
            });
        }
        this.menu.addMenuItem(item);
        return {box,item};
    }

    right(box,child) {
        box.add(child,{expand:true,x_fill:false,x_align:St.Align.END});
    }

    rule() {
        this.row('pulse-line').box.add_child(new St.Widget({
            style:'width:'+WIDTH+'px; height:1px; background-color:'+(this.dark?'#484a4f':'#dedfe2')+';'
        }));
    }

    heading(title,back=null) {
        const {box}=this.row('pulse-title',back?'Back':null,back);
        box.add_child(back ? icon('go-previous-symbolic') : brand(this.prefs.icon,24));
        box.add_child(label(title,'font-size:16px; font-weight:bold; padding-left:8px; max-width:315px;'));
        if (!back && this.summary && this.summary.live && this.data.streak)
            this.right(box,label(this.data.streak+'-day streak','color:'+(this.dark?'#c3c6cc':'#555c66')+'; font-size:13px;'));
    }

    pageTo(mode,page=0) {
        this.mode = mode;
        this.page = page;
        this.build();
    }

    browse(parent=null,page=0) {
        this.parentId=parent;
        this.pageTo('all',page);
    }

    link(text,run) {
        const {box}=this.row('pulse-link',text,run);
        box.add_child(label(text,'max-width:330px;'));
        this.right(box,icon('go-next-symbolic',14));
    }

    select(id) {
        if (!this.data || !this.data.decks.some(d=>d.id===id)) return;
        this.ids = Model.toggle(this.data.decks,this.ids,id);
        this.prefs.profiles[this.data.profile] = this.ids;
        this.save();
    }

    check(active) {
        const mark=icon(active?'checkbox-checked-symbolic':'checkbox-symbolic',16);
        mark.set_style('color:'+(this.dark?(active?'#84bbff':'#acb0b9'):(active?'#175eb6':'#737984'))+';');
        return mark;
    }

    deckRow(row,choose=false,folder=false) {
        const active=this.summary.selected.some(d=>d.id===row.id);
        const name=clean(row.name);
        const caption=name+', '+row.counts[0]+' new, '+row.counts[1]+' learning, '+row.counts[2]+' due';
        const {box,item}=this.row('pulse-deck',caption,()=>{
            if (choose) this.openAnki(row.id);
            else if (folder) this.browse(row.id);
            else this.select(row.id);
        },!choose);
        item.key='deck-'+row.id;
        if (choose || folder) {
            box.add_child(icon('go-next-symbolic',16));
        } else {
            box.add_child(this.check(active));
            item.actor.accessible_role=Atk.Role.CHECK_MENU_ITEM;
            if (active) item.actor.add_accessible_state(Atk.StateType.CHECKED);
        }
        const text=label(name,'width:175px; padding-left:8px;');
        box.add_child(text);
        row.counts.forEach((v,i)=>{
            box.add_child(label(String(v),'width:55px; text-align:right; color:'+(this.dark?(v?COLORS[i]:'#afb3bb'):(v?INK[i]:'#676c74'))+';'));
        });
    }

    table(rows,choose=false,branch=false) {
        const {box}=this.row('pulse-columns');
        box.add_child(label(choose?'Open deck':'Deck','width:199px;'));
        for (const title of ['New','Learn','Due'])
            box.add_child(label(title,'text-align:right; width:55px;'));
        this.rule();
        const size=branch ? 8 : 5;
        const pages=Math.max(1,Math.ceil(rows.length/size));
        this.page=Math.min(this.page,pages-1);
        const parents=new Set(this.data.decks.map(r=>r.parent));
        if (branch && this.parentId) {
            const parent=this.data.decks.find(r=>r.id===this.parentId);
            if (parent) this.deckRow(parent);
            this.rule();
        }
        for (const row of rows.slice(this.page*size,(this.page+1)*size))
            this.deckRow(row,choose,branch && parents.has(row.id));
        if (pages>1) this.link('Page '+(this.page+1)+' / '+pages,
            ()=>this.pageTo(this.mode,(this.page+1)%pages));
    }

    settings(usable) {
        this.heading('Settings',()=>this.pageTo('main'));
        this.rule();
        if (usable) this.link('Decks and subdecks',()=>this.browse());
        for (const [key,name] of [['bar','Show progress bar'],['motion','Animate count changes']]) {
            const {box,item}=this.row('pulse-link',name,()=>{
                this.prefs[key]=!this.prefs[key];
                this.save();
            });
            item.actor.accessible_role=Atk.Role.CHECK_MENU_ITEM;
            if (this.prefs[key]) item.actor.add_accessible_state(Atk.StateType.CHECKED);
            box.add_child(label(name));
            this.right(box,this.check(this.prefs[key]));
        }
        this.rule();
        this.row('pulse-columns').box.add_child(label('Theme'));
        for (const [value,title] of [['auto','Follow Anki'],['light','Light'],['dark','Dark']])
            this.choice('theme',value,title);
        this.rule();
        this.row('pulse-columns').box.add_child(label('Panel icon'));
        for (const [value,title] of [['hanzi','Chinese character'],['anki','Anki logo']])
            this.choice('icon',value,title);
    }

    choice(pref,value,title) {
        const selected=this.prefs[pref]===value;
        const {box,item}=this.row('pulse-link',title,()=>{
            this.prefs[pref]=value;
            this.save();
        });
        item.actor.accessible_role=Atk.Role.RADIO_MENU_ITEM;
        if (selected) item.actor.add_accessible_state(Atk.StateType.CHECKED);
        if (pref==='icon') box.add_child(new St.Bin({width:22,child:brand(value,20)}));
        box.add_child(label(title,pref==='icon'?'padding-left:8px;':null));
        if (selected) {
            const tick=icon('object-select-symbolic');
            tick.set_style(this.dark?'color:#84bbff;':'color:#175eb6;');
            this.right(box,tick);
        }
    }

    progress(s,d) {
        this.rule();
        const total=d.decks.filter(r=>!r.parent).reduce((n,r)=>n+r.answered,0);
        if (s.selected.length) {
            const title=s.selected.length===1 ? clean(s.selected[0].name) : s.selected.length+' decks selected';
            const {box}=this.row('pulse-progress');
            box.add_child(label(title,'font-weight:bold; max-width:175px;'));
            const state=!s.live ? 'Last update' : s.complete ? 'Done for today' :
                s.total ? s.percent+'%' : s.next ? 'Next at '+clock(s.next) : 'No cards due';
            this.right(box,label(state,'font-weight:bold;'));
            if (s.live && this.prefs.bar && (s.total || s.complete || s.next)) {
                const rail=this.row('pulse-rail').box;
                rail.set_style('width:'+WIDTH+'px; height:4px; background-color:'+(this.dark?'#50545d':'#dfe2e6')+'; border-radius:2px;');
                if (s.percent>0) rail.add_child(new St.Widget({style:'width:'+Math.round(WIDTH*s.percent/100)+'px; background-color:'+(this.dark?'#78adff':'#2267bd')+'; border-radius:2px;'}));
            }
            const detail=this.row('pulse-detail').box;
            detail.add_child(label(answers(s.done)+' in '+minutes(s.ms)));
            if (total>s.done) this.right(detail,label('All decks: '+answers(total)));
        } else {
            this.row('pulse-notice').box.add_child(label(d.decks.length?'Select a deck to track.':'No decks available.'));
        }
    }

    button(box,text,primary,run) {
        const button=new St.Button({can_focus:true,reactive:true,track_hover:true,
            style_class:primary?'pulse-primary':'pulse-settings',accessible_name:text});
        const content=new St.BoxLayout({style:'spacing:7px;'});
        if (!primary) content.add_child(icon('emblem-system-symbolic',16));
        content.add_child(label(text));
        button.set_child(content);
        button.connect('clicked',()=>Mainloop.idle_add(()=>{
            if (!this.dead) run();
            return false;
        }));
        if (primary) this.right(box,button);
        else box.add_child(button);
    }

    mainView(usable) {
        const s=this.summary,d=this.data;
        this.heading('Anki Pulse');
        if (!s || !s.live)
            this.row('pulse-notice').box.add_child(label(this.note));
        if (usable && d.decks.length) {
            this.table(d.decks.filter(r=>!r.parent || this.ids.includes(r.id)));
            this.progress(s,d);
        } else if (usable) this.row('pulse-notice').box.add_child(label('No decks available.'));
        const {box}=this.row('pulse-footer');
        this.button(box,'Settings',false,()=>this.pageTo('settings'));
        const study=usable && s.live && s.total && s.selected.length;
        this.button(box,study ? 'Study Now' : 'Open Anki',true,()=>{
            if (study>1) return this.pageTo('choose');
            this.menu.close();
            this.openAnki(study ? s.selected[0].id : null);
        });
    }

    build() {
        const key=this.menu._getMenuItems().find(i=>i.active)?.key;
        const usable=this.summary && !this.summary.stale;
        // Destroying a focused child triggers Cinnamon's close-on-focus-loss.
        // The menu actor survives the rebuild, so keep focus there temporarily.
        if (this.menu.isOpen) this.menu.actor.grab_key_focus();
        this.menu.removeAll();
        if (this.mode==='settings') this.settings(usable);
        else if (this.mode==='all' && usable) {
            const rows=this.data.decks, parent=rows.find(r=>r.id===this.parentId);
            this.heading(parent ? clean(parent.name) : 'Select decks',
                ()=>parent ? this.browse(parent.parent) : this.pageTo('settings'));
            this.table(rows.filter(r=>r.parent===(parent ? parent.id : null)),false,true);
        } else if (this.mode==='choose' && usable) {
            this.heading('Study Now',()=>this.pageTo('main'));
            this.table(this.summary.selected,true);
        } else this.mainView(usable);
        if (this.menu.isOpen && key)
            this.menu._getMenuItems().find(i=>i.key===key)?.actor.grab_key_focus();
    }

    on_applet_clicked() {
        if (!this.menu.isOpen) { this.lastMenuKey = null; this.pageTo('main'); }
        this.menu.toggle();
    }

    on_applet_removed_from_panel() {
        this.dead = true;
        if (this.watch) Mainloop.source_remove(this.watch);
        if (this.monitor) this.monitor.cancel();
        if (this.menu) this.menu.destroy();
    }
}

function main(metadata,orientation,height,id) {
    return new Pulse(orientation,height,id);
}
