function estimate(d,s) {
    const sum = k => s.selected.reduce((n,r)=>n+(r[k]||0),0);
    const pace = sum('paceN') ? sum('paceMs')/sum('paceN') : d.paceMs/d.paceN;
    return s.total && pace>0 ? Math.ceil(s.total*pace/60000) : 0;
}

function forecast(selected, daily) {
    // Scenario: a new card returns one and four days after introduction.
    return Array.from({length:7},(_,i)=>{
        const due=selected.reduce((n,r)=>n+(r.forecast?.[i]||0),0);
        const extra=daily*(1+Number(i>=1)+Number(i>=4));
        return {due,extra,total:due+extra};
    });
}

function term(d,t) {
    if (!d?.words?.length) return null;
    const slot=Math.max(0,Math.floor((t-d.batch)/900));
    return d.words[slot%d.words.length];
}

function reminder(d,s,t,hour,last) {
    if (!s.live || !s.selected.length || s.complete || hour<8 || hour>=22) return null;
    if (last.next && t>=last.next && t-last.next<600 && s.counts[1] && t-(last.relearn||0)>=1800)
        return ['relearn','A learning step is ready.'];
    if (hour>=20 && d.streak && !d.heat?.at(-1) && !last.streak && (s.total || s.next))
        return ['streak','Study today to keep your '+d.streak+'-day streak.'];
    if (hour>=18 && s.total>=50 && !last.backlog)
        return ['backlog',s.total+' cards left in your selected decks.'];
    return null;
}
module.exports={estimate,forecast,term,reminder};
