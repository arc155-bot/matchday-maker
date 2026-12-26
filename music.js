/* Shared soundtrack choices and cue times for the preview and the MP4 renderer. */
(() => {
  'use strict';
  // Cue times in seconds. 'closing' is the final accent before the decay,
  // which is especially long on Energie. The sound files stay unchanged.
  const duration=13;
  const tracks=[
    {id:'hallenlicht',name:'Hallenlicht',style:'Dunkler Beat · Hallenecho',opening:.06,closing:12.16,
      hits:[6.57,6.67,6.86,7.05,7.24,7.43,7.52,7.62,7.71,7.81]},
    {id:'flutlicht',name:'Flutlicht',style:'Glockenklang · Tiefer Bass',opening:.065,closing:12.17,
      hits:[6.58,6.675,6.77,6.865,6.96,7.055,7.245,7.435,7.625,7.815]},
    {id:'nachtschicht',name:'Nachtschicht',style:'Klavier · Ruhiger Trap',opening:0,closing:12.20,
      hits:[6.61,6.735,6.865,6.99,7.12,7.245,7.37,7.50,7.625,7.72]},
    {id:'satzball',name:'Satzball',style:'Streicher · Spannung',opening:.035,closing:12.17,
      hits:[6.575,6.67,6.76,6.86,7.05,7.24,7.34,7.43,7.62,7.81]},
    {id:'tie-break',name:'Tie-Break',style:'Basspuls · Harter Beat',opening:.07,closing:12.17,
      hits:[6.555,6.67,6.865,6.94,7.05,7.24,7.31,7.43,7.62,7.81]},
    {id:'heimspiel',name:'Heimspiel',style:'Afro House · Melodisch',opening:0,closing:12.19,
      hits:[6.61,6.74,6.86,6.99,7.12,7.25,7.37,7.50,7.63,7.75]},
    {id:'arena',name:'Arena',style:'Bassriff · Drums',opening:.10,closing:12.09,
      hits:[6.60,6.725,6.85,6.975,7.10,7.225,7.35,7.475,7.60,7.725]},
    {id:'energie',name:'Energie',style:'Schneller Dance-Beat',opening:0,closing:9.11,
      hits:[6.625,6.75,6.875,7,7.125,7.25,7.375,7.5,7.625,7.75]},
    {id:'spannung',name:'Spannung',style:'Piano · Dramatisch',opening:0,closing:12.47,
      hits:[6.60,6.80,6.90,7,7.10,7.20,7.33,7.43,7.60,7.80]},
    {id:'',name:'Ohne Musik',style:'Stumm exportieren'}
  ];
  const find=id=>tracks.find(t=>t.id===id);
  const url=id=>id&&find(id)?'assets/music/'+id+'.m4a':'';
  function rowCues(id,count){
    const hits=find(id)?.hits;
    // Short squads use the whole phrase. Larger squads share accents so
    // even the last row has at least five seconds of uninterrupted reading.
    return Array.from({length:count},(_,i)=>{
      const u=i/Math.max(1,count-1);
      return hits?hits[Math.round(u*(hits.length-1))]:6.67+u;
    });
  }
  function preferences(storage){
    const key=id=>id?'md_music_fixture_'+id:'md_music_draft';
    const get=id=>find(storage.getItem(key(id)))||find(storage.getItem('md_music'))||tracks[0];
    function set(id,track){
      if(!find(track))throw Error('Unbekannter Musiktitel.');
      storage.setItem(key(id),track);
    }
    function clear(id){storage.removeItem(key(id))}
    function saveDraft(id){
      const draft=find(storage.getItem(key('')));
      if(draft&&id){set(id,draft.id);clear('')}
    }
    return {get,set,clear,saveDraft};
  }

  // A listen button never changes the saved choice or invalidates a video.
  function picker({$,storage,beforeOpen,changed}){
    const prefs=preferences(storage);
    const dialog=$('musicDialog'),list=$('trackList'),status=$('musicStatus');
    const choices=new Map();
    let eventId,selected,preview=null;
    function display(){
      $('music').value=selected.id;
      $('trackName').textContent=selected.name;
      for(const [id,button] of choices)button.setAttribute('aria-pressed',id===selected.id);
    }
    function bind(id){
      const current=prefs.get(id);
      if(eventId===id&&selected===current)return;
      stop();
      eventId=id;selected=current;display();
    }
    function stop(){
      if(!preview)return;
      const {audio,play,track,row}=preview;
      preview=null;
      audio.onended=audio.onerror=audio.ontimeupdate=null;
      audio.pause();
      play.setAttribute('aria-pressed','false');
      play.setAttribute('aria-label',track.name+' vorhören');
      row.style.removeProperty('--progress');
    }
    async function listen(track,play,row){
      const same=preview?.track===track;
      stop();status.textContent='';
      if(same)return;
      const audio=new Audio(url(track.id));
      preview={audio,play,track,row};
      play.setAttribute('aria-pressed','true');
      play.setAttribute('aria-label',track.name+' stoppen');
      const failed=()=>{
        if(preview?.audio!==audio)return;
        stop();status.textContent='Musik konnte nicht geladen werden. Bitte erneut versuchen.';
      };
      audio.onended=()=>{if(preview?.audio===audio)stop()};
      audio.onerror=failed;
      audio.ontimeupdate=()=>{
        if(preview?.audio===audio&&audio.duration>0)
          row.style.setProperty('--progress',100*audio.currentTime/audio.duration+'%');
      };
      try{await audio.play()}catch{failed()}
    }
    for(const track of tracks){
      const row=document.createElement('div');row.className='track';
      if(track.id){
        const play=document.createElement('button');
        play.type='button';play.className='listen';
        play.setAttribute('aria-label',track.name+' vorhören');
        play.setAttribute('aria-pressed','false');
        play.onclick=()=>listen(track,play,row);
        row.appendChild(play);
      }
      const button=document.createElement('button');
      button.type='button';button.className='choose';button.value=track.id;
      button.textContent=track.name;
      const detail=document.createElement('small');detail.textContent=track.style;
      button.appendChild(detail);
      button.onclick=()=>{
        stop();
        const previous=selected;
        prefs.set(eventId,track.id);
        selected=track;display();dialog.close();
        if(previous!==track)changed();
      };
      choices.set(track.id,button);
      row.appendChild(button);list.appendChild(row);
    }
    $('music').onclick=()=>{
      beforeOpen();status.textContent='';dialog.showModal();
    };
    $('closeMusic').onclick=()=>{stop();dialog.close()};
    dialog.onclose=dialog.oncancel=stop;
    return {bind,stop,prefs,get id(){return selected.id}};
  }
  const api={duration,tracks,url,rowCues,preferences,picker};
  globalThis.StoryMusic=api;
  if(typeof module!=='undefined')module.exports=api;
})();
