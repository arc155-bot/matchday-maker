const test=require('node:test');
const assert=require('node:assert/strict');
const {announcementTime}=require('../data-store.js');
const story=require('../story-renderer.js');

test('post time is exactly 24 hours before the Swiss fixture, even at an offset change',()=>{
  const post=(date,time='14:00')=>{
    const p=announcementTime(date,time,'Europe/Zurich');
    return p&&p.date+' '+p.time;
  };
  assert.equal(post('2027-01-09'),'2027-01-08 14:00');
  assert.equal(post('2027-01-01','18:45'),'2026-12-31 18:45');
  assert.equal(post('2027-03-28'),'2027-03-27 13:00');
  assert.equal(post('2027-10-31'),'2027-10-30 15:00');
  assert.equal(post('2027-03-28','02:30'),null);
  assert.equal(post('2027-01-01',''),null);
  assert.equal(post(''),null);
});

test('tomorrow, match day and post-match headlines stay separate',()=>{
  const m={type:'classic',eve:true};
  assert.deepEqual(story.suggestedHeadline(m),['Morgen ist','Matchday.']);
  assert.deepEqual(story.suggestedHeadline({...m,eve:false}),['Matchday.','']);
  assert.deepEqual(story.suggestedHeadline({...m,type:'top'}),['Spitzenspiel.','']);
  const res={copy:{headline:['Gewonnen.','']}};
  assert.deepEqual(story.suggestedHeadline({...m,res}),res.copy.headline);
});

// Record canvas calls without requiring a browser or native fonts.
function render(n,options={}){
  const create=()=>{
    const labels=[];
    const g={measureText:()=>({width:100}),fillText:s=>labels.push(s),
      fillRect(){},createLinearGradient:()=>({addColorStop(){}})};
    return {getContext:()=>g,labels};
  };
  const roster=Array.from({length:n},(_,i)=>({number:i+1,name:'Player '+(i+1),role:['C','L'][i]}));
  const scene=story.prepare({teams:['Home','Away'],own:0,logos:[],date:'SAMSTAG',
    time:'14:00',venue:'Oberwiesen',address:'Frauenfeld',club:'VBC',league:'3. Liga',
    type:'classic',eve:true,roster,coach:'Coach Name',...options},create);
  return {scene,one:scene.planes[2].labels,two:scene.planes[3].labels};
}

test('fixture comes first, then the selected players with numbers, coach and roles',()=>{
  const {one,two}=render(10);
  for(const s of ['Morgen ist','Matchday.','Home','Away','HEIMSPIEL','14:00 Uhr','Oberwiesen','Frauenfeld'])
    assert.ok(one.includes(s),s);
  assert.ok(!one.includes('Player 1'));
  for(const s of ['Unser','Kader.','10 SPIELER','Coach  ·  Coach Name','CAPTAIN','LIBERO'])
    assert.ok(two.includes(s),s);
  for(let i=1;i<=10;i++){
    assert.ok(two.includes('Player '+i));
    assert.ok(two.includes(String(i)));
  }
});

test('custom titles and presets keep the fixture context without repeating Morgen',()=>{
  const away=render(8,{own:1,type:'top'}).one;
  assert.ok(away.includes('MORGEN  ·  AUSWÄRTSSPIEL'));
  assert.ok(away.includes('Spitzenspiel.'));
  const custom=render(8,{headline:['Morgen geht’s','wieder los.']}).one;
  assert.ok(custom.includes('HEIMSPIEL'));
  assert.ok(custom.includes('Morgen geht’s'));
});

test('one and two-column squads are fully in view for the last five seconds',()=>{
  for(const n of [1,10,14,15,22]){
    const {scene,two}=render(n);
    assert.equal(two.filter(s=>s.startsWith('Player ')).length,n);
    const seen=[];
    const g={save(){},restore(){},drawImage(layer,x,y,w,h,toX,toY){
      if(layer===scene.planes[3]){
        assert.equal(this.globalAlpha,1);
        assert.ok(toX===0);
        assert.equal(toY,y);
        seen.push([y,y+h]);
      }
    }};
    story.frame(g,scene,story.duration-5);
    assert.equal(seen.length,(n>14?Math.ceil(n/2):n)+2);
    assert.equal(seen[0][0],0);
    assert.equal(seen.at(-1)[1],1920);
    for(let i=1;i<seen.length;i++)assert.equal(seen[i-1][1],seen[i][0]);
  }
});
