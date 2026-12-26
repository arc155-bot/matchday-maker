/* One layout for stills, animated preview and the MP4 encoder. */
(() => {
  'use strict';
  const original=globalThis.ClassicStory || require('./classic-story.js');
  const music=globalThis.StoryMusic || require('./music.js');
  const W=1080,H=1920, duration=music.duration, purple='#d5acff', off='#fdfaff';
  const templates={
    classic:['MATCHDAY',''], top:['Spitzenspiel.',''], revenge:['Zeit für','Revanche.'],
    comeback:['Zeit fürs','Comeback.'], derby:['Zeit fürs','Derby.']
  };
  function paint(g,text,x,y,size,options={}){
    const {width=944,color=off,align='center',weight=700,display=false}=options;
    g.font=display ? size+'px Bricolage, sans-serif' : Math.round(weight/100)*100+' '+size+'px Montserrat, sans-serif';
    g.fillStyle=color;g.textAlign=align;g.textBaseline='middle';
    const value=String(text??'');
    const scale=Math.min(1,width/Math.max(1,g.measureText(value).width));
    if(scale<1)g.font=g.font.replace(size+'px',(size*scale)+'px');
    g.fillText(value,x,y,width);
  }
  const hero=(g,s,x,y,n,color=off,width=945,align='center')=>paint(g,s,x,y,n,{display:true,color,width,align});
  function fit(g,img,x,y,w,h){
    if(!img?.width)return;
    const f=Math.min(w/img.width,h/img.height);
    g.drawImage(img,x-img.width*f/2,y-img.height*f/2,img.width*f,img.height*f);
  }
  function bar(g,x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
  function badge(g,m){
    fit(g,m.crest,540,214,136,136);
    paint(g,m.club,66,211,27,{align:'left',width:363,weight:780});
    paint(g,m.league,1014,211,25,{align:'right',width:380,color:'#e2d7ef'});
  }
  function backdrop(g,m){
    bar(g,0,0,W,H,'#10051e');
    if(m.hall){
      const k=Math.max(W/m.hall.width,H/m.hall.height);
      const w=m.hall.width*k,h=m.hall.height*k;
      g.drawImage(m.hall,(W-w)/2,(H-h)/2,w,h);
    }
    const light=g.createLinearGradient(0,0,0,H);
    light.addColorStop(0,'#08041170');light.addColorStop(.45,'#10031cba');light.addColorStop(.7,'#10091b96');light.addColorStop(1,'#100619ef');
    g.fillStyle=light;g.fillRect(0,0,W,H);
    if(m.photo){
      if(m.portrait)fit(g,m.photo,800,794,784,1400);
      else {
        const f=Math.max(W/m.photo.width,1460/m.photo.height),w=f*m.photo.width,h=f*m.photo.height;
        g.drawImage(m.photo,(W-w)/2,(1460-h)/2,w,h);
      }
      const shade=g.createLinearGradient(0,0,0,H);
      for(const [x,c] of [[0,'#090311dd'],[.21,'#10051d77'],[.39,'#09021720'],[.58,'#0f0522bc'],[.77,'#090217ff']])shade.addColorStop(x,c);
      g.fillStyle=shade;g.fillRect(0,0,W,H);
      const edge=g.createLinearGradient(0,0,900,0);
      edge.addColorStop(0,'#0a0319ee');edge.addColorStop(1,'#11022000');g.fillStyle=edge;g.fillRect(0,0,W,H);
    }
  }
  function headline(g,lines,m){
    const left=m.photo || ['revenge','comeback'].includes(m.type);
    if(m.type==='comeback'){
      g.save();g.strokeStyle='#d5acff80';g.lineWidth=6;
      for(let i=0;i<3;i++){
        const x=934-i*44,y=540+i*18;
        g.beginPath();g.moveTo(x-22,y+22);g.lineTo(x,y);g.lineTo(x+22,y+22);g.stroke();
      }
      g.restore();
    }
    const x=left?68:540,align=left?'left':'center',width=m.photo||m.type==='comeback'?752:944;
    if(m.type==='top'&&!m.photo){
      bar(g,405,312,270,5,purple);
      bar(g,405,674,270,5,purple);
    }
    if(!lines[1]){
      hero(g,lines[0],x,477,192,off,width,align);
      return;
    }
    hero(g,lines[0],x,418,118,off,width,align);
    hero(g,lines[1],x,561,155,purple,width,align);
  }
  function suggestedHeadline(m){
    if(m.res)return m.res.copy.headline;
    return templates[m.type] || templates.classic;
  }
  function first(g,m){
    const res=m.res;
    const lines=m.headline || suggestedHeadline(m);
    headline(g,lines,m);
    if(m.type==='derby'&&!res){
      g.save();g.translate(540,855);g.rotate(.26);
      bar(g,-46,-129,92,258,'#6c23b0');
      g.restore();
    }
    if(m.type==='revenge'){
      g.save();g.translate(537,679);g.rotate(-.025);
      bar(g,-470,-4,940,8,'#b883fe');g.restore();
    }
    const centers=res?[191,889]:[272,808];
    const size=res?184:234;
    centers.forEach((x,i)=>{
      if(m.logos[i])fit(g,m.logos[i],x,853,res?size:316,size);
      else hero(g,m.teams[i].split(/\s+/).map(w=>w[0]).join('').toUpperCase(),x,853,86,off,190);
      paint(g,m.teams[i],res?(i?825:255):x,1050,42,{weight:760,width:res?420:424});
    });
    if(res){
      hero(g,res.score.wins[0],422,850,264);
      hero(g,':',540,842,202,'#ede3f6');
      hero(g,res.score.wins[1],658,850,264,purple);
    }else hero(g,'VS',540,851,78,purple);
    const tomorrow=m.eve&&!res&&!/\bmorgen\b/i.test(lines.join(' '));
    const game=m.own===0?'HEIMSPIEL':'AUSWÄRTSSPIEL';
    const label=res?res.copy.kind.toUpperCase():(tomorrow?'MORGEN  ·  ':'')+game;
    const edge=tomorrow?128:200;
    bar(g,72,1183,edge,3,purple);bar(g,1008-edge,1183,edge,3,purple);
    paint(g,label,540,1183,41,{width:890-2*edge,weight:800});
    if(res){
      const num=res.score.sets.length,step=Math.min(240,960/num);
      res.score.sets.forEach((pair,i)=>{
        const x=540+(i-(num-1)/2)*step, last=i===4;
        if(last)bar(g,x-86,1281,172,166,purple);
        paint(g,(i+1)+'. SATZ',x,1328,28,{color:last?'#2b124c':'#dfd3ee'});
        hero(g,pair.join(':'),x,1395,65,last?'#21073c':pair[m.own]>pair[1-m.own]?purple:off,step-25);
      });
      paint(g,m.date,540,1570,39);
      paint(g,m.venue,540,1644,36,{weight:570});
    }else{
      paint(g,m.date,540,1306,44,{weight:720});
      hero(g,m.time?m.time+' Uhr':'Zeit offen',540,1432,146,purple);
      paint(g,m.venue,540,1568,51,{weight:720});
      paint(g,m.address,540,1648,36,{weight:520,color:'#e2d8ed'});
    }
  }
  function roster(g,m){
    const n=m.roster.length;
    if(m.eve){
      hero(g,'Unser',65,419,155,off,421,'left');
      hero(g,'Kader.',506,419,155,purple,508,'left');
    }else hero(g,'Aufgebot.',65,419,146,off,950,'left');
    paint(g,m.coach?'Coach  ·  '+m.coach:'',71,546,39,{width:650,align:'left',color:purple});
    if(n)paint(g,n+' SPIELER',1008,546,30,{width:254,align:'right',color:'#e2d8ed'});
    const cols=n>14?2:1, count=Math.ceil(n/cols), step=Math.min(128,1060/Math.max(count,1));
    const width=cols===1?945:448;
    if(!n)paint(g,'Spieler auswählen',540,900,52);
    m.roster.forEach((p,i)=>{
      const x=68+Math.floor(i/count)*492,y=607+(i%count)*step;
      bar(g,x,y,width,2,'#cab2ed65');
      hero(g,String(p.number??''),x+(cols===1?51:32),y+step*.5,Math.min(60,step*.64),purple,cols===1?92:62);
      paint(g,p.name,x+(cols===1?128:83),y+step*.5,Math.min(cols===1?53:37,step*.58),{align:'left',width:cols===1?595:302,weight:725});
      if(p.role)paint(g,cols===2?p.role:p.role==='C'?'CAPTAIN':'LIBERO',x+width-8,y+step*.51,Math.min(29,step*.48),{color:purple,align:'right',width:cols===1?192:44});
    });
    // Keep both columns in sync and leave at least five seconds for the full squad.
    if(!n)return null;
    const boundary=i=>Math.round(607+i*step)-1;
    const bands=[[0,0,boundary(0)]];
    const cues=music.rowCues(m.music,count);
    for(let i=0;i<count;i++)bands.push([0,boundary(i),boundary(i+1),cues[i]]);
    bands.push([0,boundary(count),H]);
    return bands;
  }
  function summary(g,m,create){
    const {score,table,copy}=m.res;
    const numbers=['','Ein Satz','Zwei Sätze','Drei Sätze','Vier Sätze','Fünf Sätze'];
    paint(g,numbers[score.sets.length]+' später …',540,411,55,{weight:680});
    hero(g,copy.title[0],540,591,154);
    hero(g,copy.title[1],540,784,230,purple);
    if(!table){
      const sums=score.balls;
      paint(g,'BALLPUNKTE',540,1095,38,{color:purple});
      hero(g,sums.join(' : '),540,1234,165);
      paint(g,m.teams.join('   –   '),540,1384,40);
      bar(g,100,1505,880,2,'#ceb1eb80');
      paint(g,m.date,540,1601,35);
      return;
    }
    const n=table.after.length, mine=table.after.findIndex(t=>t.name===m.teams[m.own]);
    const start=Math.min(Math.max(0,n-5),Math.max(0,mine-2));
    const order=table.after.slice(start,start+5);
    for(const [x,t] of [[102,'#'],[175,'TEAM'],[728,'SP.'],[846,'SÄTZE'],[963,'PKT.']])
      paint(g,t,x,1010,26,{align:x===175?'left':'center',color:'#ded2ed'});
    const rows=create(W,order.length*101);
    const moves=[];
    order.forEach((r,i)=>{
      const g=rows.getContext('2d');
      const y=i*101,ours=r.name===m.teams[m.own];
      const old=table.before.findIndex(t=>t.name===r.name)-start;
      moves.push({i,old,ours});
      bar(g,60,y,960,96,ours?'#7724cc':'#281936e6');
      paint(g,r.rank??'–',102,y+49,38,{color:ours?off:purple});
      paint(g,r.name,175,y+49,40,{align:'left',width:491});
      paint(g,r.played,728,y+49,34);paint(g,r.plus+':'+r.minus,846,y+49,33);
      hero(g,r.points,963,y+49,49);
    });
    const r=table.after[mine];
    const change=copy.change ? (copy.change>0?'↑ ':'↓ ')+Math.abs(copy.change)+'   ·   ':'';
    paint(g,change+r.wins+' '+(r.wins===1?'Sieg':'Siege')+' in '+r.played+' '+(r.played===1?'Spiel':'Spielen'),540,1634,42);
    return {rows,moves:moves.sort((a,b)=>Number(a.ours)-Number(b.ours))};
  }
  function prepare(m,create){
    if(!m.res&&m.type==='classic')return {classic:original.prepare(m,create),duration:original.duration};
    const planes=Array.from({length:4},()=>create(W,H));
    const [bg,profile,one,two]=planes.map(c=>c.getContext('2d'));
    backdrop(bg,m);badge(profile,m);first(one,m);
    const ranking=m.res?summary(two,m,create):null;
    const rosterBands=m.res?null:roster(two,m);
    return {planes,ranking,rosterBands,shade:!!m.photo,duration};
  }
  const defaultBands=[[0,0,700],[.16,700,1110],[.32,1110,H]];
  function frame(g,scene,t){
    if(scene.classic)return original.frame(g,scene.classic,t);
    const [bg,profile,a,b]=scene.planes, second=t>=duration/2;
    const u=t-(second?duration/2:0);
    const zoom=1+.041*t/duration;
    g.drawImage(bg,(1-zoom)*W/2,(1-zoom)*H/2,W*zoom,H*zoom);
    const layer=second?b:a;
    if(second&&scene.shade)bar(g,0,0,W,H,'#0b0519aa');
    const squad=second&&scene.rosterBands;
    for(const [delay,y,end,hit] of squad||defaultBands){
      const v=Math.min(1,Math.max(0,hit?(t-hit+.04)/.2:(u+.22-delay)/.55));
      const progress=1-(1-v)**3;
      if(!progress)continue;
      g.save();g.globalAlpha=progress;
      const shift=1-progress;
      g.drawImage(layer,0,y,W,end-y,squad?-40*shift:0,y+(squad?0:22*shift),W,end-y);
      g.restore();
    }
    if(second && scene.ranking){
      const {rows,moves}=scene.ranking;
      const t=Math.min(1,Math.max(0,(u-.1)/.87));
      const k=t*t*(3-2*t);
      g.save();g.beginPath();g.rect(0,1050,W,rows.height);g.clip();
      for(const {i,old,ours} of moves){
        g.globalAlpha=Math.min(1,u*4)*(ours?1:1-.6*Math.sin(k*Math.PI));
        g.drawImage(rows,0,i*101,W,96,0,1050+101*(i*k+old*(1-k)),W,96);
      }
      g.restore();
    }
    g.drawImage(profile,0,0);
    const progress=(t-duration/2+.29)/.58;
    if(progress>0 && progress<1){
      const x=progress*3400-40;
      for(const [size,colour] of [[1650,purple],[1580,'#7533bc'],[1400,'#220b3b']]){
        g.fillStyle=colour;g.beginPath();g.moveTo(x,0);g.lineTo(x-440,H);g.lineTo(x-440-size,H);g.lineTo(x-size,0);g.fill();
      }
    }
  }
  const api={duration,prepare,frame,templates,suggestedHeadline};
  globalThis.MatchStory=api;
  if(typeof module!=='undefined')module.exports=api;
})();
