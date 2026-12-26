/* A scan is only a proposal. An edit always invalidates the export, and
   reconfirmation always starts from the original table for this fixture. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  function editor({archive,fixture,schedule,select,changed,confirmed}){
    const api=globalThis.MatchResults;
    let activeKey, saved=null, dirty=false, job=0, detected=null, lastTable=null;
    const key=m=>'md_result5:'+JSON.stringify([m.date,...m.teams]);
    function read(k){
      try {return JSON.parse(localStorage.getItem(k)||'null')} catch {return null}
    }
    const pairs=[];
    function field(label,limit=2){
      const input=document.createElement('input');
      input.type='text';input.inputMode='numeric';input.maxLength=limit;
      input.setAttribute('aria-label',label);input.autocomplete='off';
      input.addEventListener('input',()=>{input.value=input.value.replace(/\D/g,'').slice(0,limit);mark()});
      return input;
    }
    for(let i=1;i<=5;i++){
      const div=document.createElement('div');div.className='setrow';
      const a=field('Satz '+i+' Heim'), b=field('Satz '+i+' Gast');
      div.append(a,'Satz '+i,b);$('sets').append(div);
      pairs.push([a,b]);
    }
    function fill(sets){
      pairs.forEach((pair,i)=>pair.forEach((el,j)=>el.value=sets[i]?.[j]??''));
    }
    function values(){
      const sets=pairs.map(p=>p.map(input=>input.value===''?null:Number(input.value)));
      while(sets.length&&sets.at(-1).every(n=>n==null))sets.pop();
      return sets;
    }
    function names(){
      const m=fixture();
      return [...new Set([...m.teams,...schedule().filter(e=>!e.competition||e.competition===m.competition).flatMap(e=>[e.homeTeam,e.awayTeam])])].filter(Boolean);
    }
    function fields(rows){
      $('tableNote').textContent=rows?'· geladen':'· optional';
      const list=$('standingRows');list.replaceChildren();
      for(const name of names()){
        const row=document.createElement('div');row.className='stat';
        const title=document.createElement('strong');title.textContent=name;row.append(title);
        const team=rows?.find(t=>t.name===name);
        for(const [id,caption] of [['played','Spiele'],['wins','Siege'],['plus','Sätze +'],['minus','Sätze −'],['points','Punkte']]){
          const label=document.createElement('label'),input=field(name+' '+caption,3);
          input.dataset.column=id;input.value=team?.[id]??'';label.append(caption,input);row.append(label);
        }
        list.append(row);
      }
    }
    function standingsInput(){
      if(!Array.from($('standingRows').querySelectorAll('input')).some(i=>i.value!==''))return null;
      return Array.from($('standingRows').children).map(row=>{
        const t={name:row.firstChild.textContent};
        for(const inp of row.querySelectorAll('input')){
          if(inp.value==='') throw Error('Tabelle für '+t.name+' ergänzen oder «Ohne Tabelle fortfahren» wählen.');
          t[inp.dataset.column]=Number(inp.value);
        }
        if(t.wins>t.played||t.points<t.wins*2||t.points>t.wins*3+t.played-t.wins ||
          t.plus<t.wins*3||t.plus>t.wins*3+(t.played-t.wins)*2 ||
          t.minus<3*(t.played-t.wins)||t.minus>3*(t.played-t.wins)+2*t.wins)
          throw Error('Spiele, Siege, Sätze und Punkte für '+t.name+' prüfen.');
        return t;
      });
    }
    function summary(){
      try {
        const s=api.score(values());
        $('scoreSummary').textContent=s.wins.join(':')+'  ·  '+s.sets.length+' Sätze'+(dirty?' prüfen':'');
      }catch{
        $('scoreSummary').textContent='Sätze eintragen';
      }
    }
    function mark(){
      dirty=true;job++;summary();$('scoreStatus').textContent='Bitte Angaben prüfen und bestätigen.';changed();
    }
    function get(){
      if(!saved||dirty||key(fixture())!==activeKey)return null;
      const m=fixture(),score=api.score(saved.sets);
      const table=saved.before?api.standings(saved.before,m.teams,score):null;
      const copy=api.copy(m.type,m.own,score,table,m.teams[m.own]);
      return {score,table,copy};
    }
    function status(){
      const result=get();
      if(!result){$('scoreStatus').textContent='';return}
      const {score,table}=result,m=fixture(),name=m.teams[m.own],pts=score.points[m.own];
      const a=table?.before.find(t=>t.name===name),b=table?.after.find(t=>t.name===name);
      $('scoreStatus').textContent='Bestätigt · '+name+' +'+pts+(table?
        ' · '+a.points+' → '+b.points+' Pkt. · '+(a.rank&&b.rank?'Rang '+a.rank+' → '+b.rank:'Rang bei Gleichstand offen'):' · Ohne Rangliste');
    }
    function sync(force=false){
      const m=fixture(),next=key(m);
      if(activeKey===next&&!force)return;
      activeKey=next;job++;dirty=false;detected=null;saved=read(activeKey);
      $('scanChoices').replaceChildren();
      $('scanStatus').textContent='Swiss Volley · Ganze Resultatkarte mit beiden Teams auswählen. Erkennung auf diesem Gerät.';
      $('homeLabel').textContent=m.teams[0]+' · Heim';$('awayLabel').textContent=m.teams[1]+' · Gast';
      const snapshot=archive.find(e=>e.date===m.date && e.homeTeam===m.teams[0] && e.awayTeam===m.teams[1]);
      const archived=snapshot && names().length===snapshot.before.length && names().every(n=>snapshot.before.some(t=>t.name===n));
      fill(saved?.sets||[]);fields(saved?saved.before:archived?snapshot.before:null);
      if(!saved&&archived)$('tableNote').textContent='· Archiv vor Anpfiff';
      $('tableText').value='';$('tableMessage').textContent='';
      $('checkScore').open=!saved;$('tableFields').open=false;
      lastTable=schedule().filter(e=>e.date<m.date && (!e.competition||e.competition===m.competition))
        .map(e=>({date:e.date,teams:[e.homeTeam,e.awayTeam]})).reverse()
        .map(e=>({...e,record:read(key(e))})).find(e=>e.record?.before);
      $('reuseTable').hidden=!lastTable;
      if(lastTable)$('reuseTable').textContent='Stand nach '+lastTable.date.split('-').reverse().join('.')+' laden';
      summary();status();
    }
    $('parseTable').onclick=()=>{
      try{
        const rows=api.parseTable($('tableText').value,names());
        fields(rows);mark();
        $('tableMessage').textContent=rows.length+' Teams eingelesen. Vor dem Bestätigen kontrollieren.';
      }catch(e){$('tableMessage').textContent=e.message}
    };
    $('reuseTable').onclick=()=>{
      if(!lastTable)return;
      const {record,teams}=lastTable;
      fields(api.standings(record.before,teams,api.score(record.sets)).after);
      mark();$('scoreStatus').textContent='Andere Partien seit diesem Stand bitte nachtragen.';
    };
    $('clearTable').onclick=()=>{fields(null);$('tableFields').open=false;mark()};
    $('clearSets').onclick=()=>{fill([]);detected=null;mark();$('scanStatus').textContent='Sätze neu eintragen oder Screenshot auswählen.'};
    $('confirmScore').onclick=()=>{
      try{
        const m=fixture();
        if(!m.date||!m.teams.every(Boolean)||m.teams[0]===m.teams[1])throw Error('Bitte zuerst ein Spiel wählen.');
        if(!m.hasOwn)throw Error('Bitte das eigene Team und die Heim-/Auswärtsangabe prüfen.');
        const sets=values(),score=api.score(sets);
        let before;
        try{before=standingsInput()}catch(e){$('tableFields').open=true;throw e}
        if(before)api.standings(before,m.teams,score);
        if(detected && detected.join(':')!==score.wins.join(':')){
          if(!confirm('Im Bild steht '+detected.join(':')+', aus den Sätzen ergibt sich '+score.wins.join(':')+'. Die geprüften Sätze übernehmen?'))return;
        }
        const record={sets,before};
        localStorage.setItem(activeKey,JSON.stringify(record));
        saved=record;dirty=false;detected=null;job++;
        $('checkScore').open=false;$('scanChoices').replaceChildren();
        $('scanStatus').textContent='Auf diesem Gerät gespeichert.';
        summary();status();confirmed();
      }catch(e){$('scoreStatus').textContent=e.message}
    };
    function offer(card){
      const m=fixture();
      let warning='';
      if(card.teams.some((name,i)=>name&&name!==m.teams[i])){
        const matches=schedule().filter(e=>e.homeTeam===card.teams[0]&&e.awayTeam===card.teams[1]);
        if(matches.length!==1){
          $('scanStatus').textContent='Andere Teams erkannt. Wähle die passende Partie und lies das Bild nochmals ein.';
          return;
        }
        if(!confirm('Erkannt wurde '+card.teams.join(' – ')+' am '+matches[0].date.split('-').reverse().join('.')+'. Zu diesem Spiel wechseln?'))return;
        select(schedule().indexOf(matches[0]));sync();
      }
      if(!card.teams.every(Boolean))warning=' Teamnamen mit der Spielauswahl abgleichen.';
      detected=card.shown;
      fill(card.sets);$('checkScore').open=true;mark();
      let msg=card.teams.map(s=>s||'?').join(' – ')+' · '+(card.shown?.join(':')||'Endstand aus Sätzen');
      try{
        const s=api.score(card.sets);
        if(detected && s.wins.join(':')!==detected.join(':'))warning+=' Achtung, Endstand und Sätze weichen ab.';
      }catch(e){warning+=' '+e.message}
      $('scanStatus').textContent=msg+'.'+warning;
    }
    $('scanFile').onchange=async e=>{
      const file=e.target.files[0];e.target.value='';if(!file)return;
      const token=++job;
      $('scanChoices').replaceChildren();$('scanStatus').textContent='Lese das Resultat auf deinem Gerät …';
      $('scanFile').disabled=true;
      try{
        const cards=await ResultScan.scan(file,names());
        if(job!==token)return;
        if(!cards.length)throw Error('Keine vollständige Resultatkarte erkannt. Hellen Screenshot mit 3–5 Sätzen verwenden oder Werte eintragen.');
        if(cards.length===1)offer(cards[0]);
        else{
          $('scanStatus').textContent='Welches Resultat möchtest du übernehmen?';
          cards.forEach(c=>{
            const button=document.createElement('button');
            button.textContent=c.teams.map(t=>t||'?').join(' – ')+' · '+c.sets.map(s=>s.join(':')).join('  ');
            button.onclick=()=>offer(c);$('scanChoices').append(button);
          });
        }
      }catch(err){if(job===token)$('scanStatus').textContent=err.message}
      finally{$('scanFile').disabled=false}
    };
    return {sync,get};
  }
  globalThis.createResultEditor=editor;
})();
