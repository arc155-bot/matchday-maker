// Best of five, always in home–away order. Keep the pre-match table immutable.
(function () {
  'use strict';
  const fail = message => { throw new Error(message); };
  function score(sets) {
    if (!Array.isArray(sets) || sets.length < 3 || sets.length > 5) fail('Bitte drei bis fünf Sätze eintragen.');
    const wins = [0, 0], balls = [0, 0];
    sets.forEach(([a,b], i) => {
      const high = Math.max(a,b), low = Math.min(a,b), target = i === 4 ? 15 : 25;
      if (wins.includes(3)) fail('Das Spiel war vor Satz ' + (i+1) + ' schon entschieden.');
      if (![a,b].every(n => Number.isInteger(n) && n >= 0 && n < 100)
          || high !== Math.max(target, low+2)) fail('Satz ' + (i+1) + ' prüfen. Gespielt wird auf ' + target + ' mit zwei Punkten Abstand.');
      wins[Number(a<b)]++;
      balls[0] += a; balls[1] += b;
    });
    if (!wins.includes(3)) fail('Kein Team hat drei Sätze gewonnen.');
    return {sets, wins, balls, points: wins.map(n => n === 3 ? (sets.length === 5 ? 2 : 3) : n === 2 ? 1 : 0)};
  }
  function standings(before, teams, result) {
    if (teams[0] === teams[1] || teams.some(name => !before.some(t=>t.name===name))) fail('Beide Teams müssen in der Tabelle stehen.');
    const after=before.map(t=>{
      const i = teams.indexOf(t.name);
      if (i===-1) return {...t};
      return {...t, points:t.points+result.points[i], played:t.played+1, wins:t.wins+Number(result.wins[i]===3),
        plus:t.plus+result.wins[i], minus:t.minus+result.wins[1-i]};
    });
    function order(rows) {
      // Use wins only in a points group with the same number of games.
      // Without ball ratios or head-to-head records we cannot decide further ties.
      const compare=(a,b)=>b.points-a.points ||
        (rows.every(t=>t.points!==a.points||t.played===a.played) ? b.wins-a.wins : 0) ||
        (b.plus*a.minus-a.plus*b.minus);
      const sorted=rows.slice().sort(compare);
      return sorted.map((t,i)=>({...t,rank:sorted.some(x=>x!==t && !compare(x,t)) ? null : i+1}));
    }
    return {before:order(before),after:order(after)};
  }
  // Clipboard text copied from the league table. Ignore win/loss splits
  // in brackets. Parse only complete rows belonging to known teams.
  function parseTable(text,names){
    const clean=s=>s.replace(/\s+/g,' ').trim().toLowerCase();
    const input=clean(text);
    const entries=names.map(name=>({name,index:input.indexOf(clean(name))})).sort((a,b)=>a.index-b.index);
    if(entries.some(t=>t.index<0)) fail('Ein Team fehlt. Die ganze Rangliste inklusive Teamnamen kopieren.');
    return entries.map(({name,index},i)=>{
      const end=entries[i+1]?.index;
      const raw=input.slice(index+clean(name).length,end).replace(/\([^)]*\)/g,' ').trim();
      // First two columns are matches played and wins. The Swiss Volley
      // table ends with set ratio, ball ratio and league points.
      const first=raw.match(/^(\d+)\s+(\d+)/);
      const ratios=[...raw.matchAll(/(\d+)\s*:\s*(\d+)/g)];
      const tail=ratios.length>1?raw.slice(ratios[1].index+ratios[1][0].length).trim().split(/\s+/):[];
      const compact=raw.match(/^(\d+)\s+(\d+)\s+(\d+)\s*:\s*(\d+)\s+(\d+)\b/);
      const points=tail.length>=3?tail[2]:compact?.[5];
      if(!first||!ratios[0]||!/^\d+$/.test(points))fail('Zeile von '+name+' nicht lesbar. Bitte Werte prüfen.');
      return {name,played:+first[1],wins:+first[2],plus:+ratios[0][1],minus:+ratios[0][2],points:+points};
    });
  }
  function copy(type, own, result, table, name) {
    const win=result.wins[own]===3, comeback=win && result.sets.slice(0,2).every(s=>s[own]<s[1-own]);
    const kind=win ? (own===0?'Heimsieg':'Auswärtssieg') : 'Niederlage';
    const leader=table?.before[0];
    const directDuel=leader && table.after.find(t=>t.name===leader.name)?.played>leader.played;
    const current=table?.after.find(t=>t.name===name)?.rank;
    const previous=table?.before.find(t=>t.name===name)?.rank;
    let headline=win ? ['Drei Sätze.','Drei Punkte.'] : ['Heute reicht’s','nicht ganz.'];
    if(result.sets.length===4 && win) headline=['In vier Sätzen','zum Sieg.'];
    if(result.sets.length===5) headline=win ? ['Im Tiebreak','entschieden.'] : ['Im Tiebreak','unterlegen.'];
    if(comeback) headline=['0:2 zurück.','3:2 gewonnen.'];
    else if(type==='derby') headline=win?['Das Derby','gehört uns.']:['Derby geht','an sie.'];
    else if(type==='revenge' && win) headline=['Revanche','geglückt.'];
    else if(current===1 && previous===2 && directDuel && leader.points===table.before[1].points) headline=['Wer gewinnt,','ist Erster.'];
    const change=current && previous ? previous-current : null;
    let title = current===1 && change>0 ? ['Neu auf','Platz 1.'] :
      current===1 && change===0 ? ['Weiter auf','Platz 1.'] :
      current ? [change>0?'Hoch auf':'Wir stehen auf','Platz '+current+'.'] : ['Nach dem','Spiel.'];
    const points=result.points[own];
    if(!table) title=win?[points===3?'Drei Punkte':'Zwei Punkte',own?'im Gepäck.':'für uns.'] :
      (points?['Ein Punkt','für uns.']:['Heute ohne','Punkte.']);
    return {headline,kind,title,change,points};
  }
  const api={score,standings,copy,parseTable};
  globalThis.MatchResults=api;
  if(typeof module!=='undefined') module.exports=api;
})();
