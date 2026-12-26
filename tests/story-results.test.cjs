const test=require('node:test');
const assert=require('node:assert/strict');
const {score,standings,copy}=require('../results.js');
const match=score([[25,16],[24,26],[23,25],[25,22],[11,15]]);
const teams=['VBR Rickenbach 1','VBC Frauenfeld 1'];
const before=teams.map((name,i)=>({name,points:17,wins:6,played:7,plus:i?20:19,minus:i?8:6}));

test('away victory keeps home/away order and updates positions once',()=>{
  assert.deepEqual(match.wins,[2,3]);
  assert.deepEqual(match.balls,[108,104]);
  assert.deepEqual(match.points,[1,2]);
  const t=standings(before,teams,match);
  assert.equal(t.before[0].name,teams[0]);
  assert.deepEqual(t.after.map(t=>[t.name,t.points,t.played,t.wins,t.plus,t.minus]),[[teams[1],19,8,7,23,10],[teams[0],18,8,6,21,9]]);
  assert.deepEqual(t,standings(before,teams,match));
  assert.equal(copy('top',1,match,t,teams[1]).change,1);
  assert.equal(copy('classic',1,match).kind,'Auswärtssieg');
  assert.equal(copy('classic',0,match).kind,'Niederlage');
});
test('scores can go beyond 25 or 15, 3:1 pays three points, reverse sweep gets its own line',()=>{
  assert.deepEqual(score([[25,0],[27,29],[31,29],[25,18]]).points,[3,0]);
  const r=score([[25,16],[25,20],[23,25],[25,27],[19,21]]);
  assert.deepEqual(copy('comeback',1,r).headline,['0:2 zurück.','3:2 gewonnen.']);
  assert.ok(!copy('revenge',0,r).headline.includes('geglückt.'));
});
test('incomplete and impossible results are blocked',()=>{
  for(const sets of [[],[[25,24],[25,6],[25,2]],[[25,null],[25,6],[25,2]],[[25,12],[25,6],[25,2],[25,2]],[[25,11],[25,6],[19,25]],[[25,11],[25,6],[19,25],[19,25],[25,10]]])
    assert.throws(()=>score(sets));
});
test('exact ties do not invent a rank',()=>{
  const t=standings([before[0],{...before[0],name:teams[1]}],teams,match);
  assert.equal(t.before[0].rank,null);
  assert.equal(t.before[1].rank,null);
  assert.equal(t.after[0].rank,1);
});
test('pasting league data skips split records, ball totals and ratios',()=>{
  const input='1 VBR Rickenbach 1 7 6 (5, 1) 1 (1, 0) 19 : 6 614 : 501 3.17 1.23 17\n2 VBC Frauenfeld 1 7 6 (4, 2) 1 (0, 1) 20 : 8 654 : 599 2.50 1.09 17';
  assert.deepEqual(require('../results.js').parseTable(input,teams),before);
  assert.throws(()=>require('../results.js').parseTable(input,teams.concat('Fehlendes Team')));
});
test('the archived table applies only to its game and totals balance',()=>{
  for (const item of require('../data/standings.json')) {
    assert.ok(require('../data/app-data.json').matches.some(e=>e.homeTeam===item.homeTeam&&e.awayTeam===item.awayTeam&&e.date===item.date));
    assert.equal(item.before.reduce((s,r)=>s+r.plus-r.minus,0),0);
    assert.equal(item.before.reduce((s,r)=>s+r.played-2*r.wins,0),0);
  }
});
