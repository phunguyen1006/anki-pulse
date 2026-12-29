const assert = require('node:assert/strict');
const m = require('../anki-pulse@phu/model');
const data = {status:'online',cutoff:500,seen:100,decks:[
    {id:'1',name:'Chinese',counts:[108,33,549],answered:500,ms:42000},
    {id:'2',parent:'1',counts:[20,3,228],answered:20,ms:6000},
    {id:'3',parent:'2',counts:[10,1,55],answered:10,ms:3000},
    {id:'4',name:'Quiz',counts:[7587,69,51],answered:0,ms:0},
    {id:'5',filtered:true,counts:[1,0,0],answered:0,ms:0}
]};
const rows=data.decks;
assert.deepEqual(m.initial(rows),['1']);
assert.deepEqual(m.toggle(rows,['1','4'],'3'),['3','4']);
assert.deepEqual(m.toggle(rows,['3','4'],'1'),['1','4']);
const summary=(ids=['1'],now=100)=>m.summarize(data,ids,now);
assert.equal(summary().percent,42);
assert.deepEqual(summary(['1','2','3','4']).counts,[7695,102,600]);
assert.equal(summary(['1','2']).done,500);
assert.equal(summary(['1'],500).stale,true);
assert.equal(summary(['1'],160).live,false);
rows[0].counts=[0,0,0];
assert.equal(summary().complete,true);
rows[0].next=300;
assert.equal(summary().complete,false);
assert.equal(summary().percent,99);
rows[0].next=null;
data.status='offline';
assert.equal(summary().complete,false);
data.status='online';
rows[0].answered=0;
assert.equal(summary().complete,false);
assert.equal(summary().percent,0);
console.log('panel logic OK');
