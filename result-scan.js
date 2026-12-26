// Offline reader for Swiss Volley / RVNO mobile result cards. No uploads.
// Locate a stack of short decimal pairs, then compare the two text rows below
// with the team names from the user's schedule. Never commit an OCR guess.
(function(){
  'use strict';
  function components(img) {
    const {width:w,height:h,data}=img, gray=new Uint8Array(w*h), ink=new Uint8Array(w*h);
    for(let i=0;i<gray.length;i++){
      gray[i]=255-Math.round((data[i*4]+data[i*4+1]*2+data[i*4+2])/4);
      ink[i]=gray[i]>89;
    }
    const list=[],stack=new Int32Array(w*h);
    for(let i=0;i<ink.length;i++) {
      if (!ink[i]) continue;
      let x=w,y=h,x1=0,y1=0,n=1;
      stack[0]=i;ink[i]=0;
      while(n){
        const k=stack[--n],u=k%w,v=Math.floor(k/w);
        x=Math.min(u,x); y=Math.min(v,y); x1=Math.max(u,x1); y1=Math.max(v,y1);
        for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){
          const j=k+dy*w+dx;
          if(ink[j] && u+dx>=0 && u+dx<w){ink[j]=0;stack[n++]=j;}
        }
      }
      if(x1>x || y1>y+1) list.push({x,y,w:x1-x+1,h:y1-y+1,cx:(x+x1)/2,cy:(y+y1)/2});
      if(list.length>22000) throw Error('Bitte nur die vollständige Resultatkarte auswählen.');
    }
    return {list,gray,w};
  }
  // Resample ink densities in a normalized, contrast-independent grid.
  function feature({gray,w},box,nx,ny){
    const out=new Float32Array(nx*ny);
    let total=0;
    for(let y=0;y<box.h;y++) for(let x=0;x<box.w;x++){
      const px=(x+.5)/box.w*nx-.5,py=(y+.5)/box.h*ny-.5;
      const a=gray[(y+box.y)*w+x+box.x];
      for(let i=Math.floor(px);i<=Math.ceil(px);i++) for(let j=Math.floor(py);j<=Math.ceil(py);j++){
        if(i<0 || j<0 || i>=nx || j>=ny) continue;
        out[i+nx*j]+=a*(1-Math.abs(px-i))*(1-Math.abs(py-j));
      }
    }
    for(let i=0;i<out.length;i++) total+=out[i]*out[i];
    return out.map(v=>v/Math.sqrt(total||1));
  }
  function similarity(a,b){let sum=0;for(let i=0;i<a.length;i++)sum+=a[i]*b[i];return sum}
  function bounds(row){
    const x=Math.min(...row.map(c=>c.x)),y=Math.min(...row.map(c=>c.y));
    return {x,y,w:Math.max(...row.map(c=>c.x+c.w))-x,h:Math.max(...row.map(c=>c.y+c.h))-y};
  }
  function read(image,teamNames,makeCanvas=()=>document.createElement('canvas')){
    const page=components(image),{list}=page;
    const textCanvas=makeCanvas(), cache=new Map();
    function sample(text,isDigit=true){
      if(cache.has(text))return cache.get(text);
      textCanvas.width=isDigit?64:1200;textCanvas.height=64;
      const g=textCanvas.getContext('2d',{willReadFrequently:true});
      g.fillStyle='white';g.fillRect(0,0,textCanvas.width,64);g.font='36px Scan, sans-serif';
      g.fillStyle='black';g.fillText(text,5,44);
      const a=components(g.getImageData(0,0,textCanvas.width,64)), b=bounds(a.list);
      const model={shape:feature(a,b,isDigit?8:72,isDigit?12:6),ratio:b.w/b.h};
      cache.set(text,model);return model;
    }
    const digits=Array.from({length:10},(_,i)=>sample(String(i)));
    function digit(b){
      if(!b)return NaN;
      if(b.w/b.h<.43)return 1;
      const f=feature(page,b,8,12);
      let best=.62,num=NaN;
      digits.forEach((d,i)=>{
        const s=similarity(f,d.shape)-.14*Math.abs(b.w/b.h-d.ratio);
        if(s>best){best=s;num=i}
      });
      return num;
    }
    const lines=[];
    const glyphs=list.filter(b=>b.h>=8&&b.h<=image.width*.15);
    for(const dot of list){
      if(dot.w>10||dot.h>10||dot.w<1||dot.h<1)continue;
      const second=list.find(b=>b.y>dot.y+dot.h && b.y-dot.y<Math.max(10,8*dot.h)
        && Math.abs(dot.cx-b.cx)<Math.max(1.5,dot.w*.6) && Math.abs(b.w-dot.w)<3 && Math.abs(b.h-dot.h)<3);
      if(!second)continue;
      const H=(second.cy-dot.cy)*1.64;
      if(H<7 || H>image.width*.07)continue;
      const nearby=glyphs.filter(c=>Math.abs(c.cx-dot.cx)<H*1.92 && Math.abs(c.cy-dot.cy-H*.24)<H*.24
        && c.h>=H*.73 && c.h<H*1.3 && c.w<H*.93).sort((a,b)=>a.x-b.x);
      const groups=[nearby.filter(d=>d.cx<dot.cx),nearby.filter(d=>d.cx>dot.cx)];
      if(groups.some(ds=>!ds.length||ds.length>2))continue;
      const pair=groups.map(ds=>Number(ds.map(digit).join('')));
      if(!pair.every(Number.isFinite))continue;
      lines.push({x:nearby[0].x,y:nearby[0].y,h:nearby[0].h,pair});
    }
    function team(last,side){
      const h=last.h, min=last.y+h*(side?6.3:2.6),max=last.y+h*(side?10:6.3);
      const chars=glyphs.filter(b=>b.cy>min && b.cy<max && b.h>.51*h&&b.h<1.45*h && b.w<1.7*h);
      const runs=[];
      for(const c of chars.sort((a,b)=>a.x-b.x)){
        const run=runs.find(r=>Math.abs(r[0].cy-c.cy)<h*.55 && c.x-r.at(-1).x-r.at(-1).w<h*.96);
        if(run)run.push(c);else runs.push([c]);
      }
      let best=.68,found='';
      for(const run of runs.filter(r=>r.length>=4)){
        const box=bounds(run), f=feature(page,box,72,6);
        for(const name of teamNames){
          const d=sample(name,false);
          const s=similarity(f,d.shape)-.4*Math.abs(Math.log(d.ratio*box.h/box.w));
          if(s>best){best=s;found=name}
        }
      }
      return found;
    }
    const blocks=[];
    for(const l of lines){
      const block=blocks.find(b=>Math.abs(l.x-b[0].x)<l.h*.75 && l.y-b.at(-1).y>1.5*l.h && l.y-b.at(-1).y<3*l.h);
      if(block)block.push(l);else blocks.push([l]);
    }
    return blocks.filter(b=>b.length>=3 && b.length<=5).map(block=>{
      const last=block.at(-1),mid=(last.y+block[0].y+last.h)/2;
      const large=glyphs.filter(g=>g.cx<block[0].x && Math.abs(g.cy-mid)<last.h && g.h>last.h*2.7 && g.h<last.h*5.5).sort((a,b)=>a.x-b.x);
      const shown=large.map(digit);
      return {sets:block.map(l=>l.pair),teams:[team(last,0),team(last,1)],
        shown:shown.length===2 && shown.every(n=>n>=0&&n<=3)?shown:null};
    });
  }
  async function scan(file,teams){
    await document.fonts.load('36px Scan');
    const img=await createImageBitmap(file);
    try {
      const canvas=document.createElement('canvas');
      const scale=Math.min(790/img.width,3100/img.height,1.6);
      canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
      const g=canvas.getContext('2d',{willReadFrequently:true});
      g.fillStyle='#fff';g.fillRect(0,0,canvas.width,canvas.height);g.drawImage(img,0,0,canvas.width,canvas.height);
      return read(g.getImageData(0,0,canvas.width,canvas.height),teams);
    }finally{img.close()}
  }
  globalThis.ResultScan={scan,read};
  if(typeof module!=='undefined')module.exports={read};
})();
