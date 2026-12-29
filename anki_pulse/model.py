"""Read-only view of the scheduler. No Qt dependencies."""
import datetime as dt
import json
import os
import tempfile
import time
from pathlib import Path


def publish(path: Path, payload):
    with tempfile.NamedTemporaryFile(dir=path.parent, mode="w", delete=False) as f:
        try:
            json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
            f.close()
            os.replace(f.name, path)
        finally:
            Path(f.name).unlink(missing_ok=True)


def previous_streak(col, start):
    # Index seeks on the revlog primary key, without loading the entire history.
    streak = 0
    while True:
        end = start
        start -= dt.timedelta(days=1)
        if not col.db.scalar(
            "select 1 from revlog where id>=? and id<? and ease>0 limit 1",
            int(start.timestamp()) * 1000, int(end.timestamp()) * 1000
        ):
            return streak
        streak += 1


def snapshot(col, cache, options=None):
    tree = col.sched.deck_due_tree()
    cutoff = col.sched.day_cutoff
    start = dt.datetime.fromtimestamp(cutoff) - dt.timedelta(days=1)
    if cutoff not in cache:
        cache.clear()
        cache[cutoff] = previous_streak(col, start)
    answers = col.db.all("""
        select c.did, count(*), sum(r.time) from revlog r
        left join cards c on c.id=r.cid
        where r.id>=? and r.id<? and r.ease>0 group by c.did
        """, int(start.timestamp()) * 1000, cutoff * 1000)
    stats = {did: (n, ms) for did, n, ms in answers}
    waiting = dict(col.db.all("""
        select did, min(due) from cards where queue=1 and due>? and due<?
        group by did""", int(time.time()), cutoff))
    rows = []

    def visit(node, parent=None):
        did = node.deck_id
        if did == 1 and not node.total_including_children and not node.children and did not in stats:
            return
        n, ms = stats.get(did, (0, 0))
        row = dict(id=str(did), parent=parent, name=node.name, filtered=node.filtered,
                   counts=[node.new_count, node.learn_count, node.review_count],
                   answered=n, ms=ms, next=waiting.get(did))
        rows.append(row)
        for child in node.children:
            sub = visit(child, row["id"])
            if not sub or sub["filtered"]:
                continue
            for key in ("answered", "ms"):
                row[key] += sub[key]
            if sub["next"] and (not row["next"] or sub["next"] < row["next"]):
                row["next"] = sub["next"]
        return row

    for root in tree.children:
        visit(root)
    extra = {}
    if options is not None:
        from .insights import insights
        extra = insights(col, cache, start, rows, options)
    return dict(**extra, decks=rows, cutoff=cutoff, streak=cache[cutoff]+int(bool(answers)),
                updated=int(time.time()))
