// Deck IDs are strings. A parent already includes the due counts of its children.
function normalize(rows, ids) {
    const chosen = new Set(ids);
    const covered = new Set();
    const selected = [];
    for (const row of rows) {
        if (!row.filtered && covered.has(row.parent)) {
            covered.add(row.id);
        } else if (chosen.has(row.id)) {
            covered.add(row.id);
            selected.push(row);
        }
    }
    return selected;
}

function initial(rows) {
    const roots = rows.filter(d => !d.parent && !d.filtered);
    const chinese = roots.find(d => d.name === 'Chinese');
    return (chinese ? [chinese] : roots).map(d => d.id);
}

function toggle(rows, ids, id) {
    if (ids.includes(id)) return ids.filter(x => x !== id);
    // Choosing a child narrows the selection, replacing its selected ancestors.
    const parents = new Set();
    const byId = new Map(rows.map(r => [r.id, r]));
    let item = byId.get(id);
    while (item && item.parent && !item.filtered) {
        parents.add(item.parent);
        item = byId.get(item.parent);
    }
    return normalize(rows, ids.filter(x => !parents.has(x)).concat(id)).map(x => x.id);
}

function summarize(data, ids, now) {
    const selected = normalize(data.decks, ids);
    const counts = [0,0,0];
    let done = 0, ms = 0, next = null;
    for (const d of selected) {
        d.counts.forEach((n,i) => counts[i] += n);
        done += d.answered;
        ms += d.ms;
        if (d.next && (!next || d.next < next)) next = d.next;
    }
    const total = counts.reduce((a,b) => a+b, 0);
    const stale = now >= data.cutoff;
    const live = !stale && data.status === 'online' && now - data.seen < 55;
    const complete = live && selected.length && done > 0 && !total && !next;
    const percent = complete ? 100 : Math.min(99, Math.round(100*done/(done+total || 1)));
    return {selected, counts, done, ms, next, total, stale, live, complete, percent};
}

module.exports = {normalize, initial, toggle, summarize};
