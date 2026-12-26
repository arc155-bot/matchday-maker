/* The original H1 match card. Type and artwork are from the v4.9 renderer.
   Use small cropped layers so a long squad doesn't require a full canvas per name. */
(() => {
  'use strict';
  const music=globalThis.StoryMusic || require('./music.js');
  const W=1080,H=1920,accent='#a855f7',electric='#d5adfb';
  const fonts={light:'300 SIZEpx Oswald, sans-serif',display:'500 SIZEpx Oswald, sans-serif',
    regular:'400 SIZEpx Montserrat, sans-serif',name:'600 SIZEpx Montserrat, sans-serif',
    bold:'700 SIZEpx Montserrat, sans-serif'};
  const font=(kind,size)=>fonts[kind].replace('SIZE',size);
  const mix=(a,b,p)=>a+(b-a)*p;
  const progress=(time,start,end)=>Math.max(0,Math.min(1,(time-start)/(end-start)));
  const ease=p=>p*p*(3-2*p);
  const dateBox=[54,1195,972,340];
  const handoff=6.10,zoomAmount=.065,focusY=300;
  const duration=music.duration+.5;
  const logoCenters=[282,W-282],logoY=839,halfSide=135,corner=28;
  // Work in visible letter bounds. Font line boxes include unused space and
  // don't align Oswald numbers with Montserrat names across canvas engines.
  function metrics(g,text){
    g.textAlign='left';
    g.textBaseline='alphabetic';
    const m=g.measureText(text);
    const left=-(m.actualBoundingBoxLeft??0),right=m.actualBoundingBoxRight??m.width;
    return {left,right,width:right-left,ascent:m.actualBoundingBoxAscent,descent:m.actualBoundingBoxDescent};
  }
  const sizeFor=(g,labels,kind,size,width)=>{
    g.font=font(kind,size);
    const max=Math.max(1,...labels.map(t=>metrics(g,t).width));
    return max<=width?size:Math.max(1,Math.floor(size*width/max));
  };
  function label(g,value,x,y,kind,size,width,color='#fff',align='center',reference=null){
    const text=String(value);
    g.font=font(kind,sizeFor(g,[text],kind,size,width));
    const bounds=metrics(g,text);
    const vertical=reference?metrics(g,reference):bounds;
    x-=align==='left'?bounds.left:align==='right'?bounds.right:(bounds.left+bounds.right)/2;
    if(Number.isFinite(vertical.ascent+vertical.descent))y+=(vertical.ascent-vertical.descent)/2;
    else g.textBaseline='middle';
    g.lineJoin='round';
    if(kind==='light'){
      g.strokeStyle='rgba(255,255,255,.91)';
      g.lineWidth=3;
      g.strokeText(text,x,y);
      color='rgba(255,255,255,.094)';
    }
    g.fillStyle=color;
    g.fillText(text,x,y);
    return x+bounds.right;
  }
  function box(g,x,y,w,h,r,fill,border,width=2){
    g.beginPath();g.roundRect(x,y,w,h,r);
    if(fill){g.fillStyle=fill;g.fill()}
    if(border){g.strokeStyle=border;g.lineWidth=width;g.stroke()}
  }
  function picture(g,img,cx,cy,w,h,cover=false){
    if(!img?.width)return;
    const k=(cover?Math.max:Math.min)(w/img.width,h/img.height);
    const a=img.width*k,b=img.height*k;
    g.drawImage(img,cx-a/2,cy-b/2,a,b);
  }

  // Centre, glow radius and shade radius in the original hall, front to back.
  const lamps=[
    [[87,286,181,99],[752,126,210,128]],
    [[337,523,134,90],[833,452,148,82]],
    [[151,725,91,68],[481,671,106,73],[871,634,112,78]],
    [[296,807,74,54],[578,775,84,61],[896,754,89,60]],
    [[394,862,59,53],[640,841,66,52],[909,827,72,48]],
    [[469,906,49,43],[688,892,53,48],[919,883,59,39]]
  ];
  function lightSprite(create){
    const sprite=create(256,256),g=sprite.getContext('2d');
    const light=g.createRadialGradient(128,128,0,128,128,128);
    for(const [p,color] of [[0,'#fffaff'],[.09,'#f0e4ffc0'],[.18,'#d5adfb70'],
      [.36,'#bd80ff35'],[.62,'#a855f713'],[1,'#a855f700']])light.addColorStop(p,color);
    g.fillStyle=light;g.fillRect(0,0,256,256);
    return sprite;
  }
  // Both photographs have the same steady light. The opening and the
  // transition add light at the same coordinates, behind all lettering.
  function illuminate(g,sprite,rowPower=()=>.23,reflection=0){
    g.save();
    g.globalCompositeOperation='lighter';
    lamps.forEach((row,i)=>{
      const power=rowPower(i);
      if(!power)return;
      g.globalAlpha=power*(1-i*.085);
      for(const [x,y,r] of row)g.drawImage(sprite,x-r,y-r,2*r,2*r);
    });
    if(reflection>0){
      g.globalAlpha=reflection;
      g.drawImage(sprite,261,1200,280,880);
      g.drawImage(sprite,588,1250,208,720);
    }
    g.restore();
  }
  function switchOn(g,sprite,elapsed){
    const reflection=.23*ease(progress(elapsed,.12,.37))*(1-ease(progress(elapsed,.37,.90)));
    illuminate(g,sprite,i=>{
      const t=elapsed-i*.058;
      return ease(progress(t,0,.07))*(1-ease(progress(t,.10,.64)));
    },reflection);
  }
  function shadow(g,x,y,rx,ry,rgb,opacity,core){
    g.save();g.translate(x,y);g.scale(rx,ry);
    const gradient=g.createRadialGradient(0,0,0,0,0,1);
    for(const [p,a] of [[0,1],[core,1],[.54,.52],[.76,.13],[1,0]])
      gradient.addColorStop(p,'rgba('+rgb+','+opacity*a+')');
    g.fillStyle=gradient;g.fillRect(-1,-1,2,2);
    g.restore();
  }
  function shadeLamp(g,[x,y,,r],color='8,4,17'){
    shadow(g,x,y,r*1.4,r*1.28,color,.66,.15);
    shadow(g,x,y,r*.92,r*.81,color,.94,.39);
  }
  function behindPanel([x,y,,r],[left,top,width,height]){
    const cx=x+(x-W/2)*zoomAmount,cy=y+(y-focusY)*zoomAmount;
    const bulb=r*.25*(1+zoomAmount);
    return cx+bulb>=left&&cx-bulb<=left+width&&cy+bulb>=top&&cy-bulb<=top+height;
  }
  // The lit bulbs are part of the photo. Prepare the soft shadows once,
  // selecting only bulbs that overlap the final, stationary roster panel.
  function rosterShade(create,panel){
    const mask=create(W,H),g=mask.getContext('2d');
    const ambient=g.createLinearGradient(0,0,0,H);
    for(const [p,a] of [[0,0],[.21,0],[.36,.06],[.58,.10],[.82,.13],[1,.15]])
      ambient.addColorStop(p,'rgba(4,2,11,'+a+')');
    g.fillStyle=ambient;g.fillRect(0,0,W,H);
    for(const row of lamps)for(const lamp of row)if(behindPanel(lamp,panel))shadeLamp(g,lamp);
    // Fade the reflected light on the back wall and parquet as well.
    shadow(g,430,960,132,205,'12,7,23',.83,.25);
    shadow(g,393,1620,204,488,'14,8,26',.27,.16);
    shadow(g,702,1580,151,386,'14,8,26',.18,.13);
    return mask;
  }
  function background(m,create,roster,sprite){
    const out=create(W,H),g=out.getContext('2d');
    const base=roster?m.baseRoster:m.baseMatch;
    g.fillStyle='#12051f';g.fillRect(0,0,W,H);
    if(base){
      g.drawImage(base,0,0,W,H);
      // Remove the old circular badge printed into both hall images.
      const patch=create(320,320),p=patch.getContext('2d');
      p.fillStyle='#12051f';p.fillRect(0,0,320,320);
      if(m.hall){
        picture(p,m.hall,160,H/2-52,W,H,true);
        p.fillStyle='rgba(18,5,31,.46)';p.fillRect(0,0,320,320);
      }
      const mask=p.createRadialGradient(160,160,92,160,160,151);
      mask.addColorStop(0,'white');mask.addColorStop(1,'rgba(255,255,255,0)');
      p.globalCompositeOperation='destination-in';
      p.fillStyle=mask;p.fillRect(0,0,320,320);
      g.drawImage(patch,380,52);
    }else{
      picture(g,m.hall,W/2,H/2,W,H,true);
      g.fillStyle='rgba(18,5,31,.4)';g.fillRect(0,0,W,H);
    }
    if(sprite&&base)illuminate(g,sprite);
    if(m.photo&&!roster){
      if(m.portrait)picture(g,m.photo,795,942,840,1420);
      else picture(g,m.photo,W/2,H/2,W,H,true);
      g.fillStyle=m.portrait?'rgba(13,4,26,.50)':'rgba(13,4,26,.67)';
      g.fillRect(0,0,W,H);
    }
    return out;
  }

  function teamName(name){
    return /^VBC Frauenfeld(?: H?1)?$/i.test(name)?'VBC FRAUENFELD 1':name.toUpperCase();
  }
  // Subdue lamps that move behind the white type without dimming the full hall.
  function shade(g,x,y,r){
    const gradient=g.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,'#05010cc9');gradient.addColorStop(1,'#05010c00');
    g.fillStyle=gradient;g.fillRect(x-r,y-r,2*r,2*r);
  }
  function header(g,m){
    shade(g,332,511,104);
    const lines=m.headline?.filter(Boolean) || ['MATCHDAY'];
    if(lines.length===1)label(g,lines[0].toUpperCase(),540,382,'light',128,952);
    else lines.forEach((s,i)=>label(g,s.toUpperCase(),540,341+77*i,'light',66,926));
    const kind=m.own===0?'HEIMSPIEL':'AUSWÄRTSSPIEL';
    label(g,kind,540,498,'bold',70,910);
    const w=Math.min(540,g.measureText(kind).width+94);
    box(g,540-w/2,553,w,7,3,electric);
    label(g,m.competition.toUpperCase(),540,597,'regular',33,850,'#e6daf0e1');
  }
  function matchup(g,m){
    const names=m.teams.map(teamName);
    const inset=64,width=2*(logoCenters[0]-inset);
    const size=sizeFor(g,names,'name',51,width);
    logoCenters.forEach((x,i)=>{
      box(g,x-halfSide,logoY-halfSide,2*halfSide,2*halfSide,corner,'#05010c8a');
      box(g,x-123,logoY-123,246,246,19,null,'#d5adfb69');
      const img=m.logos[i];
      if(img)picture(g,img,x,logoY,img.width>img.height*1.3?224:202,202);
      else label(g,names[i].split(/\s+/).map(s=>s[0]).join(''),x,logoY,'display',64,200);
      label(g,names[i],x,1062,'name',size,width,'#fff','center','HO');
    });
    shade(g,562,822,98);
    label(g,'VS',540,logoY,'display',77,210,electric);
  }
  // Mirrored paths start beside VS and meet on the two outside edges.
  function logoFrames(g,elapsed,opacity,dy){
    const p=ease(progress(elapsed,.03,.87));
    if(!p||!opacity)return;
    const a=halfSide,r=corner,y=logoY+dy;
    g.save();g.globalAlpha=opacity;g.lineWidth=4;g.strokeStyle='#ffffffe2';
    g.beginPath();
    for(const x of logoCenters){
      if(p===1){g.roundRect(x-a,y-a,2*a,2*a,r);continue}
      const d=x<W/2?a:-a;
      for(const h of [-a,a]){
        g.moveTo(x+d,y);
        g.arcTo(x+d,y+h,x,y+h,r);
        g.arcTo(x-d,y+h,x-d,y,r);
        g.lineTo(x-d,y);
      }
    }
    if(p===1)g.stroke();
    else{
      const half=4*(a-r)+Math.PI*r,drawn=half*p,tip=Math.min(40,drawn);
      g.lineCap='round';g.setLineDash([drawn,2*half]);g.stroke();
      g.globalAlpha=opacity*(1-ease(progress(p,.78,1)));
      g.setLineDash([tip,2*half]);g.lineDashOffset=tip-drawn;
      g.shadowBlur=12;g.shadowColor=accent;g.lineWidth=5;g.strokeStyle='#f2e4ff';g.stroke();
    }
    g.restore();
  }
  function details(g,m){
    const [,top,,height]=dateBox;
    const mid=top+height/2;
    const time=m.time?m.time+' UHR':'ZEIT OFFEN';
    const size=sizeFor(g,[m.date,time],'display',100,900);
    label(g,m.date,540,mid-height/4,'display',size,900);
    g.fillStyle='#d5adfb82';g.fillRect(210,mid-1,660,2);
    label(g,time,540,mid+height/4,'display',size,900,electric);
    const parts=[m.venue,m.address].filter(Boolean).join(' · ').split(/[|·]/)
      .map(s=>s.trim().toUpperCase()).filter(Boolean);
    const lines=[parts[0],parts.slice(1).join(' · ')].filter(Boolean);
    const body=sizeFor(g,lines,'name',42,900);
    lines.forEach((s,i)=>label(g,s,540,1620+(i-(lines.length-1)/2)*(body+14),'name',body,900,'#f0e8f7'));
  }
  function coach(g,name,maxWidth){
    if(!name)return;
    const text=name.toUpperCase(),gap=24;
    g.font=font('bold',28);
    const caption=metrics(g,'COACH').width;
    const remaining=maxWidth-caption-gap;
    const size=sizeFor(g,[text],'name',42,remaining);
    g.font=font('name',size);
    const start=(W-caption-gap-metrics(g,text).width)/2;
    label(g,'COACH',start,480,'bold',28,caption+1,electric,'left');
    label(g,text,start+caption+gap,480,'name',size,remaining,'#fff','left','HO');
  }
  function squad(g,players,layout){
    const {count,cols,step}=layout;
    if(!players.length)label(g,'SPIELER AUSWÄHLEN',540,630,'name',38,760);
    players.forEach((p,i)=>{
      const col=Math.floor(i/count),row=i%count;
      const left=cols===1?205:91+col*464;
      const width=cols===1?670:434;
      const y=548+step*row;
      g.fillStyle='rgba(255,255,255,.118)';g.fillRect(left,y+step-5,width,2);
      const name=p.name.toUpperCase();
      const role=p.role?'('+p.role+')':'';
      const margin=cols===1?24:10;
      const cy=y+step/2-4;
      const available=width-2*margin-(cols===1?130:75);
      const size=sizeFor(g,[role?name+' '+role:name],'name',Math.min(cols===1?57:38,step*.50),available);
      g.font=font('name',size);
      const gap=size*.26;
      const tagWidth=role?metrics(g,role).width:0;
      const right=label(g,name,left+margin,cy,'name',size,
        Math.max(1,available-(role?tagWidth+gap:0)),'#fff','left','HO');
      if(role)label(g,role,right+gap,cy,'name',size,tagWidth+1,electric,'left','HO');
      label(g,p.number??'',left+width-margin,cy,'display',
        Math.min(cols===1?58:42,step*.52),cols===1?98:64,'#fff','right','08');
    });
  }
  function lightning(create){
    // Trace the bolt already present in the two 1080 x 1920 H1 backgrounds.
    const canvas=create(410,580),g=canvas.getContext('2d');
    g.translate(-670,0);
    g.beginPath();g.moveTo(980,-20);
    for(const [x,y] of [[890,125],[925,190],[798,326],[842,390],[720,520]])g.lineTo(x,y);
    g.lineJoin='round';g.lineCap='round';
    for(const [width,color,blur] of [[16,'#ae47ff57',32],[8,'#ce93ffbd',15],[3,'#fffcff',5]]){
      g.strokeStyle=color;g.shadowColor=accent;g.shadowBlur=blur;g.lineWidth=width;g.stroke();
    }
    return canvas;
  }
  function prepare(m,create){
    const cols=m.roster.length>14?2:1;
    const count=Math.ceil(m.roster.length/cols);
    const step=Math.min(126,Math.floor(1088/Math.max(1,count)));
    const layout={count,cols,step,cues:music.rowCues(m.music,count)};
    const left=cols===1?170:54;
    const panel=[left,530,W-2*left,42+step*Math.max(1,count)];
    function layer(y,end,draw){
      const canvas=create(W,end-y);
      const g=canvas.getContext('2d');g.translate(0,-y);draw(g);
      return {canvas,y};
    }
    const sprite=m.baseMatch?lightSprite(create):null;
    const roster=background(m,create,true,sprite);
    const dim=m.baseRoster?rosterShade(create,panel):null;
    // Keep the shadows off custom photos while they fade into the hall.
    const animateShade=!!sprite&&!m.photo;
    if(dim&&!animateShade)roster.getContext('2d').drawImage(dim,0,0);
    const track=music.tracks.find(track=>track.id===m.music);
    const outer=m.baseRoster?lamps.map(row=>row.filter(lamp=>!behindPanel(lamp,panel))):[];
    return {
      match:background(m,create,false,sprite),roster,crest:m.crest,
      rosterShade:animateShade?dim:null,
      lights:m.photo?null:sprite,opening:track?.opening??.06,closing:track?.closing??12.17,outer,
      bolt:lightning(create),
      header:layer(286,640,g=>header(g,m)),
      teams:layer(680,1150,g=>matchup(g,m)),
      info:layer(1190,1715,g=>details(g,m)),
      title:layer(290,450,g=>label(g,'KADER',540,373,'light',142,900)),
      coach:layer(445,527,g=>coach(g,m.coach,W-left*2-64)),
      players:layer(548,548+step*Math.max(1,count),g=>squad(g,m.roster,layout)),
      panel,layout
    };
  }

  function show(g,item,opacity,dy=0,rows=null){
    if(opacity<=0)return;
    g.save();g.globalAlpha=opacity;
    if(rows){
      const [y,h]=rows;
      g.drawImage(item.canvas,0,y,W,h,0,item.y+y+dy,W,h);
    }else g.drawImage(item.canvas,0,item.y+dy);
    g.restore();
  }
  function panel(g,bounds,p,alpha){
    if(alpha<=0)return;
    const rect=dateBox.map((a,i)=>mix(a,bounds[i],p));
    g.save();g.globalAlpha=alpha;
    box(g,...rect,38,'rgba(6,2,13,'+mix(.439,.376,p)+')','rgba(168,85,247,'+mix(.494,.412,p)+')');
    // Only the moving outline glows. The hall stays visible through the box.
    if(p>0&&p<1){
      g.globalAlpha=alpha*.44*Math.sin(p*Math.PI);
      g.shadowColor=accent;g.shadowBlur=16;
      box(g,...rect,38,null,accent,4);
    }
    g.restore();
  }
  function switchOff(g,scene,t){
    // Reverse the opening wave. Only the hall dims during the reading time.
    scene.outer.forEach((row,i)=>{
      const elapsed=t-scene.closing-(scene.outer.length-1-i)*.045;
      if(elapsed<=0)return;
      g.globalAlpha=ease(progress(elapsed,0,.12));
      for(const lamp of row){
        const color=lamp[0]===752?'46,23,73':lamp[0]===833?'32,17,54':undefined;
        shadeLamp(g,lamp,color);
      }
    });
    const drop=ease(progress(t,scene.closing,scene.closing+.38));
    const end=ease(progress(t,Math.max(scene.closing,music.duration-.72),music.duration+.18));
    g.globalAlpha=.40*drop+.57*end;
    g.fillStyle='#030109';g.fillRect(0,0,W,H);
  }
  function hall(g,scene,t,move){
    // One camera for both photographs and the traced bolt. Ease to zero
    // velocity at the handoff and keep the final framing throughout the squad.
    const u=progress(t,0,handoff);
    const zoom=1+zoomAmount*(u+u*u*(1-u));
    g.save();
    g.translate((1-zoom)*W/2,(1-zoom)*focusY);
    g.scale(zoom,zoom);
    if(move<1)g.drawImage(scene.match,0,0);
    if(move>0){
      g.globalAlpha=move;g.drawImage(scene.roster,0,0);g.globalAlpha=1;
    }
    const elapsed=t-scene.opening;
    if(elapsed<.5){
      g.globalAlpha=.91*(1-ease(progress(elapsed,0,.5)));
      g.fillStyle='#030109';g.fillRect(0,0,W,H);g.globalAlpha=1;
    }
    if(scene.lights&&elapsed>0&&elapsed<1)switchOn(g,scene.lights,elapsed);
    if(t>6.14&&t<6.56){
      const strike=ease(progress(t,6.14,6.27));
      // All rows peak with the bolt, then settle before the first player.
      if(scene.lights&&t<6.50){
        const pulse=strike*(1-ease(progress(t,6.27,6.50)));
        illuminate(g,scene.lights,()=>pulse,.22*pulse);
      }
      g.globalAlpha=strike*(1-ease(progress(t,6.27,6.56)));
      g.drawImage(scene.bolt,670,0);
    }
    if(scene.rosterShade&&t>6.315){
      const end=Math.min(6.54,(scene.layout.cues[0]??6.58)-.04);
      g.globalAlpha=ease(progress(t,6.315,end));
      g.drawImage(scene.rosterShade,0,0);
    }
    if(t>scene.closing)switchOff(g,scene,t);
    g.restore();
  }
  function frame(g,scene,t){
    const move=ease(progress(t,handoff,6.63));
    const fade=1-ease(progress(t,6.08,6.29));
    hall(g,scene,t,move);
    picture(g,scene.crest,540,212,144,144);
    const visible=1-ease(progress(t,music.duration,music.duration+.18));
    if(!visible)return;
    if(fade>0){
      const opening=t-scene.opening;
      const title=1-(1-progress(opening,.08,.55))**3;
      const teams=1-(1-progress(opening,0,.42))**3;
      show(g,scene.header,title*fade,24*(1-title));
      show(g,scene.teams,teams*fade,10*(1-teams));
      logoFrames(g,opening,teams*fade,10*(1-teams));
    }
    const info=ease(progress(t,.65,1.05));
    panel(g,scene.panel,move,info*visible);
    show(g,scene.info,info*fade);
    if(t<6.29)return;
    const title=1-(1-progress(t,6.29,6.62))**3;
    const coach=ease(progress(t,6.5,6.81));
    show(g,scene.title,title*visible,26*(1-title));
    show(g,scene.coach,coach*visible,16*(1-coach));
    const {count,step,cues}=scene.layout;
    if(!count||t>=cues[count-1]+.16)show(g,scene.players,coach*visible);
    else for(let i=0;i<count;i++){
      const p=1-(1-progress(t,cues[i]-.04,cues[i]+.16))**3;
      show(g,scene.players,p,15*(1-p),[i*step,step]);
    }
  }
  const api={duration,prepare,frame};
  globalThis.ClassicStory=api;
  if(typeof module!=='undefined')module.exports=api;
})();
