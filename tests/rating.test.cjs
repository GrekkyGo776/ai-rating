const {test} = require('node:test');
const assert = require('node:assert/strict');
const R = require('../site/assets/js/rating');

function evaluate(models, weights=R.defaults, fx={usd_rub:85}) {
  return R.create({models, rating_ids:models.map(m=>m.id), fx})(weights);
}
const fake = (id, data={})=>({name:id,id,arena:Object.fromEntries(Object.entries(data).map(([k,elo])=>[k,{elo}]))});

test('18 tests, six independently normalized groups and 92 units of weight', () => {
  assert.equal(R.tests.length,18);
  assert.deepEqual(R.defaults,[30,20,12,15,10,5]);
  const all=Object.fromEntries(R.tests.map(t=>[t.id,1]));
  const entries=evaluate([fake('a',all),fake('b',all)]);
  const r=entries[0];
  assert.equal(r.overall.score,50);
  assert.equal(r.overall.count,18);
  assert.equal(r.overall.coverage,1);
  assert.deepEqual(r.weights,[7.5,7.5,7.5,7.5,4,4,4,4,4,8,4,10,5,3,4,3,2.5,2.5]);
});

test('ties use average place; zeros are valid, missing and solitary scores do not contribute', () => {
  const rows=evaluate([fake('a',{ru:9,agent:1}),fake('b',{ru:5}),fake('c',{ru:5}),fake('d',{ru:0}),fake('e')]);
  assert.deepEqual(rows.map(e=>e.overall.score),[100,50,50,0,null]);
  assert.equal(rows[0].overall.count,1);
  assert.equal(rows[0].overall.known,10);
  assert.equal(rows[1].parts.find(Boolean).place,2.5);
  assert.equal(R.rank(rows,-1,0).filter(e=>e.rank).length,4);
  assert.deepEqual(rows.map(e=>e.axes[5].score),[null,null,null,null,null]);
});

test('a 70% weight share qualifies; 69% does not; changing weights leaves axes intact', () => {
  const data=[fake('first',{ru:13,text:12}),fake('second',{ru:10,text:10,vision:11}),fake('third',{vision:12})];
  const weights=[0,0,0,70,0,30];
  const rows=evaluate(data,weights);
  assert.equal(rows[0].overall.coverage,.7);
  assert.equal(R.rank(rows)[0].rank,1);
  assert.ok(Math.abs(R.rank(rows)[0].overall.score-100)<1e-10);
  const changed=evaluate(data,[0,0,0,69,0,31]);
  assert.equal(R.rank(changed).find(e=>e.m.id==='first').rank,null);
  assert.deepEqual(rows.map(r=>r.axes),changed.map(r=>r.axes));
  assert.equal(R.rank(rows,5).filter(e=>e.rank).length,0);
});

test('membership is set before normalization; API token prices never stand in for task costs', () => {
  const models=[fake('high',{agent:3}),fake('low',{agent:1}),fake('outside',{agent:9})];
  models[0].arena.agent.cost_p50=1.32;
  models[1].price={in:1,out:8};
  const rows=R.create({models,rating_ids:['high','low'],fx:{usd_rub:83.3}})();
  assert.equal(rows.length,2);
  assert.equal(rows[0].overall.score,100);
  assert.equal(rows[0].price,110);
  assert.equal(rows[1].price,null);
  assert.equal(rows[0].relative,null);
});

test('comparing on shared tests keeps the original percentiles and removes unmatched tests on both sides', () => {
  const rows=evaluate([fake("a",{ru:9,text:1}),fake("b",{ru:5}),fake("c",{ru:0,text:2})]);
  const shared=R.comparable(rows.slice(0,2));
  assert.deepEqual(shared.map(x=>x.score),[100,50]);
  assert.deepEqual(shared.map(x=>x.count),[1,1]);
  assert.equal(R.comparable([rows[0],undefined]),null);
});

test('published data are internally consistent for the dashboard', () => {
  const d=require('../site/data/models.json'), entries=R.create(d)();
  assert.equal(entries.length,d.rating_ids.length);
  assert.ok(entries.length>0);
  assert.ok(R.rank(entries).some(x=>x.rank));
  const pair=R.rank(entries).filter(e=>e.rank).slice(0,2);
  for (const entry of entries) {
    const {known,score,coverage}=entry.overall;
    assert.ok(coverage>=0 && coverage<=1);
    if (!known) { assert.equal(score,null);continue; }
    const independent=entry.parts.reduce((sum,part,i)=>sum+(part?.score||0)*entry.weights[i]/known,0);
    assert.ok(Math.abs(independent-score)<1e-8);
  }
  assert.ok(pair.length===2 && pair[0].overall.score>=pair[1].overall.score);
});
