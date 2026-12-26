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

test('original match card retains its title, alternative and result presets stay separate',()=>{
  const m={type:'classic',eve:true};
  assert.deepEqual(story.suggestedHeadline(m),['MATCHDAY','']);
  assert.deepEqual(story.suggestedHeadline({...m,eve:false}),['MATCHDAY','']);
  assert.deepEqual(story.suggestedHeadline({...m,type:'top'}),['Spitzenspiel.','']);
  const res={copy:{headline:['Gewonnen.','']}};
  assert.deepEqual(story.suggestedHeadline({...m,res}),res.copy.headline);
});

// Record canvas calls without requiring a browser or native fonts.
function render(n,options={},measure=()=>({width:100})){
  const create=()=>{
    const labels=[],ink=[];
    const g={measureText:measure,fillText(s,x,y){
        labels.push(s);
        const m=this.measureText(s);
        if(m.actualBoundingBoxRight==null)return;
        const l=x-m.actualBoundingBoxLeft,r=x+m.actualBoundingBoxRight;
        const cy=y+(m.actualBoundingBoxDescent-m.actualBoundingBoxAscent)/2;
        ink.push({s,l,r,cx:(l+r)/2,cy,color:this.fillStyle});
      },
      translate(){},beginPath(){},moveTo(){},lineTo(){},roundRect(){},fill(){},stroke(){},strokeText(){},
      fillRect(){},createLinearGradient:()=>({addColorStop(){}})};
    return {getContext:()=>g,labels,ink};
  };
  const roster=Array.from({length:n},(_,i)=>({number:i+1,name:'Player '+(i+1),role:['C','L'][i]}));
  const scene=story.prepare({teams:['Home','Away'],own:0,logos:[],date:'SAMSTAG',
    time:'14:00',venue:'Oberwiesen',address:'Frauenfeld',club:'VBC',league:'3. Liga',
    type:'classic',eve:true,roster,competition:'3. Liga',coach:'Coach Name',...options},create);
  if(scene.classic){
    const {header,teams,info,title,coach,players}=scene.classic;
    const labels=layers=>layers.flatMap(layer=>layer.canvas.labels);
    return {scene,one:labels([header,teams,info]),two:labels([title,coach,players])};
  }
  return {scene,one:scene.planes[2].labels,two:scene.planes[3].labels};
}

test('original labels use visible bounds for the teams, date, coach and player columns',()=>{
  // Uneven side bearings and baselines catch assumptions about the font line box.
  function measure(s){
    const px=parseFloat(this.font.split(' ')[1]);
    return {width:s.length*px*.58,actualBoundingBoxLeft:-3,
      actualBoundingBoxRight:s.length*px*.58-6,
      actualBoundingBoxAscent:px*(this.font.includes('Oswald')?.83:.71),actualBoundingBoxDescent:1};
  }
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1, a+' vs '+b);
  const {scene}=render(10,{teams:['VBC Frauenfeld 1','VC Smash Winterthur 3'],coach:'Oliver'},measure);
  const {teams,info,coach,players}=scene.classic;
  const [homeMark,home,awayMark,away]=teams.canvas.ink;
  near(homeMark.cx,home.cx);
  near(awayMark.cx,away.cx);
  assert.ok(home.l>=64&&away.r<=1016);
  const [date,time]=info.canvas.ink;
  near(date.cy,1280);
  near(time.cy,1450);
  near(date.cx,540);
  near(time.cx,540);
  const [caption,name]=coach.canvas.ink;
  near((caption.l+name.r)/2,540);
  near(caption.cy,name.cy);
  const row=players.canvas.ink.filter(x=>!x.s.startsWith('('));
  const tags=players.canvas.ink.filter(x=>x.s.startsWith('('));
  assert.deepEqual(tags.map(x=>x.s),['(C)','(L)']);
  tags.forEach((tag,i)=>{
    assert.equal(tag.color,'#d5adfb');
    assert.ok(tag.l>row[i*2].r&&tag.r<row[i*2+1].l);
    near(tag.cy,row[i*2].cy);
  });
  for(let i=0;i<row.length;i+=2){
    near(row[i].cy,row[i+1].cy);
    near(row[i].l,row[0].l);
    near(row[i+1].r,row[1].r);
  }
});

test('fixture comes first, then the selected players with numbers, coach and roles',()=>{
  const {one,two}=render(10);
  for(const s of ['MATCHDAY','HOME','AWAY','HEIMSPIEL','3. LIGA','14:00 UHR','OBERWIESEN','FRAUENFELD'])
    assert.ok(one.includes(s),s);
  assert.ok(!one.includes('PLAYER 1'));
  for(const s of ['KADER','COACH','COACH NAME','(C)','(L)'])
    assert.ok(two.includes(s),s);
  for(let i=1;i<=10;i++){
    assert.ok(two.includes('PLAYER '+i));
    assert.ok(two.includes(String(i)));
  }
  assert.ok(render(10,{own:1}).one.includes('AUSWÄRTSSPIEL'));
});

test('only the transition shows a lightning overlay and each row follows its soundtrack cue',()=>{
  const {tracks}=require('../music.js');
  for(const {id} of tracks){
    const {scene}=render(10,{music:id}),c=scene.classic;
    function capture(t){
      const rows=[];
      let bolt=0;
      const g={globalAlpha:1,save(){},restore(){this.globalAlpha=1},beginPath(){},fill(){},stroke(){},roundRect(){},
        drawImage(layer,...args){
          if(layer===c.bolt)bolt=this.globalAlpha;
          if(layer===c.players.canvas&&args.length===8)rows.push(args[1]/c.layout.step);
        }};
      story.frame(g,scene,t);
      return {rows,bolt};
    }
    assert.equal(capture(6.1).bolt,0);
    assert.ok(capture(6.27).bolt>.95);
    assert.equal(capture(6.6).bolt,0);
    c.layout.cues.forEach((hit,i)=>{
      assert.ok(!capture(hit-.05).rows.includes(i));
      assert.ok(capture(hit).rows.includes(i));
    });
  }
});

test('custom titles and presets keep the fixture context without repeating Morgen',()=>{
  const away=render(8,{own:1,type:'top'}).one;
  assert.ok(away.includes('MORGEN  ·  AUSWÄRTSSPIEL'));
  assert.ok(away.includes('Spitzenspiel.'));
  const custom=render(8,{headline:['Morgen geht’s','wieder los.']}).one;
  assert.ok(custom.includes('HEIMSPIEL'));
  assert.ok(custom.includes('MORGEN GEHT’S'));
  assert.ok(custom.includes('WIEDER LOS.'));
});

test('the date panel opens into the original squad with five seconds to read each page',()=>{
  for(const n of [1,10,14,15,22]){
    const {scene,two}=render(n),c=scene.classic;
    assert.equal(two.filter(s=>s.startsWith('PLAYER ')).length,n);
    assert.equal(c.layout.cols,n>14?2:1);
    assert.ok(c.panel[1]+c.panel[3]<=1660);
    function capture(t){
      const layers=[],boxes=[];
      const g={globalAlpha:1,save(){},restore(){this.globalAlpha=1},beginPath(){},fill(){},stroke(){},
        roundRect(...args){boxes.push(args.slice(0,4))},
        drawImage(layer,...args){if(this.globalAlpha===1&&args.length===2)layers.push(layer)}};
      story.frame(g,scene,t);
      return {layers,box:boxes[0]};
    }
    for(const t of [1.06,6.06]){
      const {layers,box}=capture(t);
      for(const layer of [c.header,c.teams,c.info])assert.ok(layers.includes(layer.canvas));
      assert.deepEqual(box,[54,1195,972,340]);
    }
    const midpoint=capture(6.36).box;
    assert.ok(midpoint[1]<1195&&midpoint[1]>530);
    for(const t of [story.duration-5,story.duration-1/30]){
      const {layers,box}=capture(t);
      assert.deepEqual(box,c.panel);
      for(const layer of [c.title,c.coach,c.players])assert.ok(layers.includes(layer.canvas));
    }
  }
});

test('alternative presets retain the full squad for the last five seconds',()=>{
  for(const n of [1,10,14,15,22]){
    const {scene,two}=render(n,{type:'top'});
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
