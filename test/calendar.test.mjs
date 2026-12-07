import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {diff} from '../calendar.mjs';

const base={id:'desk',start:'2026-12-01',weekdays:[2,4]};
const changes=(a,b,f='2026-12-21',t='2026-12-24')=>diff(a,b,f,t).changes;
test('unchanged data emits no changes',()=>assert.deepEqual(changes([base],[base]),[]));
test('holiday relocation and its source',()=>assert.deepEqual(changes([base],[{...base,skip:['2026-12-24'],add:['2026-12-23']}]),[
  {date:'2026-12-23',series:'desk',change:'added',before:null,after:'added exception'},
  {date:'2026-12-24',series:'desk',change:'removed',before:'weekly rule',after:null}
]));
test('week interval anchors on Monday, with start and until inclusive',()=>{
  const r={id:'audit',start:'2026-12-02',until:'2026-12-21',weekdays:[1,3],everyWeeks:2};
  assert.deepEqual(changes([],[r],'2026-11-30','2026-12-23').map(x=>x.date),['2026-12-02','2026-12-14','2026-12-16']);
});
test('provenance-only change is explicit',()=>{
  const r={...base,weekdays:[2],add:['2026-12-24']};
  assert.equal(changes([base],[r])[0].change,'source-changed');
});
test('same date sorted by stable series identifier',()=>{
  const b=[{...base,id:'z'}, {...base,id:'A'}];
  assert.deepEqual(changes([],b).map(x=>x.series),['A','z','A','z']);
});
test('rejects conflict, redundant add and nonexistent skip',()=>{
  for(const [extra,match] of [
    [{skip:['2026-12-24'],add:['2026-12-24']},/Conflicting/],
    [{add:['2026-12-24']},/duplicates/],
    [{skip:['2026-12-23']},/does not match/]
  ]) assert.throws(()=>changes([],[{...base,...extra}]),match);
});
test('calendar validity, unique series and window bound',()=>{
  assert.throws(()=>changes([],[],'2026-02-29','2026-03-03'),/Invalid calendar date/);
  assert.throws(()=>changes([],[base,base]),/Duplicate series/);
  assert.throws(()=>changes([],[],'2025-01-01','2026-12-01'),/366/);
});
test('CLI returns 1 for demo review changes and 2 on bad input',()=>{
  const demo=spawnSync(process.execPath,['calendar.mjs','examples/before.json','examples/after.json','2026-12-21','2026-12-24','--check'],{encoding:'utf8'});
  assert.equal(demo.status,1);
  assert.equal(JSON.parse(demo.stdout).changes.length,4);
  const bad=spawnSync(process.execPath,['calendar.mjs','missing.json','examples/after.json','2026-12-21','2026-12-24'],{encoding:'utf8'});
  assert.equal(bad.status,2);
  assert.equal(bad.stdout,'');
});
