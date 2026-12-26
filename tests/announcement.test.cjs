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
    const labels=[],ink=[],translations=[],images=[];
    const g={measureText:measure,fillText(s,x,y){
        labels.push(s);
        const m=this.measureText(s);
        if(m.actualBoundingBoxRight==null)return;
        const l=x-m.actualBoundingBoxLeft,r=x+m.actualBoundingBoxRight;
        const cy=y+(m.actualBoundingBoxDescent-m.actualBoundingBoxAscent)/2;
        ink.push({s,l,r,cx:(l+r)/2,cy,color:this.fillStyle});
      },
      translate(x,y){translations.push([x,y])},scale(){},beginPath(){},moveTo(){},lineTo(){},roundRect(){},fill(){},stroke(){},strokeText(){},
      save(){},restore(){},fillRect(){},drawImage(image){images.push(image)},
      createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}})};
    return {getContext:()=>g,labels,ink,translations,images};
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

test('original home and away cards show VBC Frauenfeld 1 for current and legacy names',()=>{
  for(const name of ['VBC Frauenfeld 1','VBC Frauenfeld H1','VBC Frauenfeld']){
    for(const own of [0,1]){
      const teams=own===0?[name,'VBC Schaffhausen 4']:['VBC Schaffhausen 4',name];
      const {one}=render(10,{teams,own});
      assert.ok(one.includes('VBC FRAUENFELD 1'));
      assert.ok(!one.includes('VBC FRAUENFELD H1'));
      assert.ok(one.includes('VBC SCHAFFHAUSEN 4'));
    }
  }
});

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

// Record the transforms in effect at each draw, including nested save/restore.
function captureFrame(scene,t){
  const images=[],boxes=[],fills=[],stack=[],frames=[],dashes=[],starts=[],shadows=[];
  const g={globalAlpha:1,x:0,y:0,z:1,beginPath(){},fill(){},stroke(){},
    save(){stack.push([this.x,this.y,this.z,this.globalAlpha])},
    restore(){[this.x,this.y,this.z,this.globalAlpha]=stack.pop()},
    translate(x,y){this.x+=x*this.z;this.y+=y*this.z},
    scale(x,y){this.z*=x},
    moveTo(x,y){starts.push([x,y])},arcTo(){},lineTo(){},
    setLineDash(pattern){dashes.push(pattern)},
    createRadialGradient:()=>({addColorStop(){}}),
    fillRect(x,y,w,h){
      if(w===2&&h===2)shadows.push([this.x,this.y]);
      else fills.push(this.globalAlpha);
    },
    roundRect(...args){(args[4]===28?frames:boxes).push(args.slice(0,4))},
    drawImage(layer,...args){
      images.push({layer,args,opacity:this.globalAlpha,camera:[this.x,this.y,this.z]});
    }};
  story.frame(g,scene,t);
  assert.equal(stack.length,0);
  return {images,boxes,fills,frames,dashes,starts,shadows,get:layer=>images.find(item=>item.layer===layer)};
}

test('both borders grow outwards from VS and close before the game information settles',()=>{
  const {scene}=render(10,{music:'flutlicht'}),start=scene.classic.opening;
  const early=captureFrame(scene,start+.20),late=captureFrame(scene,start+.60);
  assert.equal(captureFrame(scene,start).starts.length,0);
  assert.deepEqual(late.starts,[[417,839],[417,839],[663,839],[663,839]]);
  assert.ok(early.dashes[0][0]>0&&late.dashes[0][0]>early.dashes[0][0]);
  for(const t of [1.05,3,6.06]){
    const still=captureFrame(scene,t);
    assert.deepEqual(still.frames,[[147,704,270,270],[663,704,270,270]]);
    assert.equal(still.dashes.length,0);
  }
  assert.equal(captureFrame(scene,6.4).frames.length,0);
});

test('each closing accent extinguishes the remaining lamps before the crest-only ending',()=>{
  const music=require('../music.js');
  const crest={width:90,height:120};
  for(const track of music.tracks){
    const {scene}=render(10,{music:track.id,baseMatch:{},baseRoster:{},crest});
    const c=scene.classic;
    assert.equal(scene.duration,13.5);
    assert.equal(c.closing,track.closing??12.17);
    assert.equal(captureFrame(scene,c.closing-.01).shadows.length,0);
    const off=captureFrame(scene,c.closing+.4);
    assert.equal(off.shadows.length,12); // six remaining bulbs, two gradients each
    for(const t of [8,10,12.99,13])assert.equal(captureFrame(scene,t).get(c.players.canvas).opacity,1);
    const fading=captureFrame(scene,13.1);
    assert.ok(fading.get(c.players.canvas).opacity>0&&fading.get(c.players.canvas).opacity<1);
    const last=captureFrame(scene,scene.duration-1/30);
    assert.ok(last.fills.at(-1)>.95);
    assert.equal(last.boxes.length,0);
    for(const item of [c.title,c.coach,c.players])assert.ok(!last.get(item.canvas));
    assert.deepEqual(last.get(crest),captureFrame(scene,0).get(crest));
    assert.equal(last.get(crest).opacity,1);
  }
});

test('a dark court opens in rows with both logos on the first attack, including silent playback',()=>{
  const {tracks}=require('../music.js');
  for(const track of tracks){
    const {scene}=render(10,{music:track.id,baseMatch:{},baseRoster:{}});
    const c=scene.classic;
    const beat=track.id?track.opening:.06;
    assert.ok(beat>=0&&beat<=.10);
    const dark=captureFrame(scene,0);
    assert.ok(dark.fills[0]>.85);
    assert.ok(!dark.get(c.lights)&&!dark.get(c.teams.canvas));
    const first=captureFrame(scene,beat+.04);
    assert.ok(first.get(c.teams.canvas).opacity>0);
    assert.equal(first.images.filter(i=>i.layer===c.lights).length,2);
    const lit=captureFrame(scene,beat+.40);
    assert.ok(lit.images.filter(i=>i.layer===c.lights).length>10);
    assert.ok(lit.fills[0]<.15);
    const settled=captureFrame(scene,1.05);
    assert.ok(!settled.get(c.lights));
    assert.equal(settled.get(c.teams.canvas).opacity,1);
  }
  // An uploaded background does not share the ceiling geometry.
  assert.equal(render(10,{baseMatch:{},photo:{}}).scene.classic.lights,null);
});

test('the hall zoom stops before the squad and never moves the crest, teams or text',()=>{
  const {scene}=render(10,{baseMatch:{},baseRoster:{},crest:{width:90,height:90}});
  const c=scene.classic;
  const camera=t=>captureFrame(scene,t).get(c.match).camera;
  const zoom=t=>camera(t)[2];
  assert.equal(zoom(0),1);
  assert.ok(zoom(1)<zoom(3)&&zoom(3)<zoom(6.1));
  assert.ok(zoom(6.1)-zoom(6)<.0001);
  const end=camera(6.1);
  assert.equal(end[2],1.065);
  const transition=captureFrame(scene,6.27);
  for(const layer of [c.match,c.roster,c.bolt])assert.deepEqual(transition.get(layer).camera,end);
  for(const t of [6.63,8,12.97])assert.deepEqual(captureFrame(scene,t).get(c.roster).camera,end);
  for(const t of [1.06,3,6,9]){
    const frame=captureFrame(scene,t);
    const type=t<6.1?[c.teams,c.header,c.info]:[c.title,c.coach,c.players];
    for(const layer of [c.crest,...type.map(item=>item.canvas)])
      assert.deepEqual(frame.get(layer).camera,[0,0,1]);
  }
});

test('all ceiling lamps pulse with the bolt and settle before any roster cue',()=>{
  for(const {id} of require('../music.js').tracks){
    const {scene}=render(10,{music:id,baseMatch:{},baseRoster:{}});
    const c=scene.classic;
    const pulse=t=>captureFrame(scene,t).images.filter(i=>i.layer===c.lights);
    const peak=pulse(6.27),bolt=captureFrame(scene,6.27).get(c.bolt);
    const rising=pulse(6.20),falling=pulse(6.40);
    assert.equal(peak.filter(i=>i.args[2]===i.args[3]).length,16);
    assert.equal(peak.filter(i=>i.args[2]!==i.args[3]).length,2);
    assert.equal(peak[0].opacity,bolt.opacity);
    peak.forEach((light,i)=>{
      assert.deepEqual(light.camera,bolt.camera);
      assert.ok(light.opacity>rising[i].opacity&&light.opacity>falling[i].opacity);
    });
    for(const t of [6.10,6.14,6.50,c.layout.cues[0]-.04,8,12.97])assert.equal(pulse(t).length,0);
  }
});

test('only bulbs behind the final panel switch off for short, regular and two-column squads',()=>{
  const hall={baseMatch:{},baseRoster:{}};
  const dimmed=n=>{
    const {rosterShade}=render(n,hall).scene.classic;
    return new Set(rosterShade.translations.filter(([,y])=>y<950).map(([x,y])=>[x,y].join(',')));
  };
  const short=dimmed(2),normal=dimmed(10),wide=dimmed(18);
  assert.deepEqual(normal,new Set(['337,523','481,671','871,634','296,807','578,775',
    '896,754','394,862','640,841','469,906','688,892']));
  assert.ok(short.has('481,671')&&!short.has('469,906'));
  assert.deepEqual(wide,new Set([...normal,'151,725','909,827','919,883']));
  const photo=render(10,{...hall,photo:{width:10,height:10}}).scene.classic;
  assert.equal(photo.rosterShade,null);
  assert.ok(photo.roster.images.at(-1).translations.some(([x,y])=>x===481&&y===671));
  assert.equal(render(10).scene.classic.rosterShade,null);
});

test('the shade follows the flash and stays behind the names throughout the reading time',()=>{
  for(const {id} of require('../music.js').tracks){
    const {scene}=render(10,{music:id,baseMatch:{},baseRoster:{}});
    const c=scene.classic;
    const shade=t=>captureFrame(scene,t).get(c.rosterShade);
    for(const t of [0,3,6.27,6.315])assert.equal(shade(t),undefined);
    assert.ok(shade(6.4).opacity>0&&shade(6.4).opacity<1);
    assert.equal(shade(c.layout.cues[0]-.04).opacity,1);
    const last=captureFrame(scene,story.duration-1/30);
    assert.equal(last.get(c.rosterShade).opacity,1);
    assert.deepEqual(last.get(c.rosterShade).camera,last.get(c.roster).camera);
    const order=last.images.map(i=>i.layer);
    assert.ok(order.indexOf(c.roster)<order.indexOf(c.rosterShade));
    assert.ok(order.indexOf(c.rosterShade)<order.indexOf(c.players.canvas));
  }
});

test('only the transition shows a lightning overlay and each row follows its soundtrack cue',()=>{
  const {tracks}=require('../music.js');
  for(const {id} of tracks){
    const {scene}=render(10,{music:id}),c=scene.classic;
    function capture(t){
      const frame=captureFrame(scene,t);
      const rows=frame.images.filter(i=>i.layer===c.players.canvas&&i.args.length===8)
        .map(i=>i.args[1]/c.layout.step);
      return {rows,bolt:frame.get(c.bolt)?.opacity??0};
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
      const {images,boxes}=captureFrame(scene,t);
      const layers=images.filter(i=>i.opacity===1&&i.args.length===2).map(i=>i.layer);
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
    assert.equal(scene.duration,13);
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
