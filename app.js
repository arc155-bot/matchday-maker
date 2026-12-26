(async () => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const canvas = $('storyCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const W = 1080;
  const H = 1920;

  const secondsText=seconds=>String(seconds).replace('.',',')+' s';
  const BACKGROUND_SRC = 'assets/backgrounds/Halle.png';
  const PROFILE_LOGO_SRC = 'assets/logos/wrapped_herren1.png';
  const Data = globalThis.MatchdayData;
  const DATA_URL = 'data/app-data.json';
  let projectData = await loadProjectData();
  let BUILTIN_LOGOS = projectData.logos;
  let selectedEventId = localStorage.getItem('md_selectedEventId') || '';
  let scheduleSource = { ...projectData.source };

  const imageCache = new Map();
  let playing=false,animation=0,sound=null,storyMode='eve';
  let photo=null,originalPhoto=null;
  let previewMode = 'match';
  let installPrompt = null;
  let parsedEvents = readStorage('md_events', projectData.matches).map(event => ({ ...event }));
  let renderedVideoBlob = null;
  let renderedVideoName = '';
  let renderedVideoUrl = '';
  let sceneRevision = 0;
  let sceneCache = null;


  let players = readStorage('md_players', projectData.players).map(player => ({ ...player }));
  let captain = localStorage.getItem('md_captain') ?? projectData.team.captain;
  let libero = localStorage.getItem('md_libero') ?? projectData.team.libero;
  let customLogos = readStorage('md_teamLogos', projectData.logoOverrides);

  const matchFields = ['homeTeam', 'awayTeam', 'date', 'time', 'venue', 'address', 'competition', 'ownTeam', 'coach', 'matchType'];

  function readStorage(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch (_) { return fallback; }
  }

  async function loadProjectData() {
    try {
      const response = await fetch(DATA_URL, { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = Data.validateData(await response.json());
      localStorage.setItem('md_projectData', JSON.stringify(data));
      $('dataStatus').textContent = `${data.matches.length} gemeinsame Spiele geladen`;
      return data;
    } catch (error) {
      const cached = readStorage('md_projectData', null);
      if (cached) {
        $('dataStatus').textContent = 'Zuletzt geladene gemeinsame Daten werden verwendet.';
        return Data.validateData(cached);
      }
      $('dataStatus').textContent = 'Gemeinsame Daten konnten nicht geladen werden. Bitte eine Datendatei importieren.';
      return Data.validateData({ version: 1, timezone: 'Europe/Zurich', team: { name: $('ownTeam').value, competition: $('competition').value, coach: $('coach').value }, players: [], matches: [], logos: [] });
    }
  }

  function applyTeamDefaults() {
    $('ownTeam').value = projectData.team.name;
    $('competition').value = projectData.team.competition;
    $('coach').value = projectData.team.coach;
    if (projectData.source.url) $('feedUrl').value = projectData.source.url;
  }

  function persistEvents() {
    localStorage.setItem('md_events', JSON.stringify(parsedEvents));
    localStorage.setItem('md_selectedEventId', selectedEventId);
    localStorage.setItem('md_scheduleSource', JSON.stringify(scheduleSource));
    $('feedStatus').textContent = `${parsedEvents.length} Spiele`;
  }

  function saveCurrentEvent(notify = true) {
    const event = Data.normalizeMatch({
      id: selectedEventId || `manual-${globalThis.crypto?.randomUUID?.() || Date.now()}`,
      ...Object.fromEntries(['homeTeam', 'awayTeam', 'date', 'time', 'venue', 'address', 'competition', 'matchType'].map(key => [key, $(key).value]))
    });
    const existing = parsedEvents.findIndex(item => item.id === event.id);
    if (existing >= 0) parsedEvents[existing] = event;
    else parsedEvents.push(event);
    parsedEvents = Data.sortMatches(parsedEvents);
    if(!selectedEventId)music.prefs.saveDraft(event.id);
    selectedEventId = event.id;
    persistEvents();
    populateEvents({ apply: false });
    saveState();
    invalidateScene();draw();
    if (notify) $('dataStatus').textContent = 'Spiel auf diesem Gerät gespeichert. Exportiere die Daten für die gemeinsame Datei.';
    return event;
  }

  function currentData() {
    return Data.validateData({
      ...projectData, source: scheduleSource,
      team: { name: $('ownTeam').value, competition: $('competition').value, coach: $('coach').value, captain, libero },
      players, matches: parsedEvents, logos: BUILTIN_LOGOS, logoOverrides: customLogos
    });
  }

  function useData(data) {
    projectData = Data.validateData(data);
    BUILTIN_LOGOS = projectData.logos;
    players = projectData.players.map(player => ({ ...player }));
    captain = projectData.team.captain;
    libero = projectData.team.libero;
    customLogos = { ...projectData.logoOverrides };
    parsedEvents = projectData.matches.map(event => ({ ...event }));
    selectedEventId = '';
    scheduleSource = { ...projectData.source };
    applyTeamDefaults();
    if (!parsedEvents.length) {
      ['homeTeam', 'awayTeam', 'date', 'time', 'venue', 'address'].forEach(key => { $(key).value = ''; });
      $('homeTeam').value = projectData.team.name;
      $('matchType').value = 'auto';
    }
    populateEvents();
    persistEvents();
    renderRosterControls();
    saveState();
    invalidateScene();
    draw();
  }

  function invalidateScene() {
    stop();
    if(renderedVideoUrl){
      $('videoPreview').pause();
      $('videoPreview').removeAttribute('src');
      URL.revokeObjectURL(renderedVideoUrl);
      renderedVideoUrl='';renderedVideoBlob=null;
      $('videoResult').hidden=true;
    }
    $('renderStatus').textContent='';
    sceneRevision += 1;
    sceneCache = null;
  }

  function saveState() {
    const obj = {};
    matchFields.forEach(id => obj[id] = $(id).value);
    localStorage.setItem('md_match', JSON.stringify(obj));
    localStorage.setItem('md_players', JSON.stringify(players));
    localStorage.setItem('md_captain', captain);
    localStorage.setItem('md_libero', libero);
    localStorage.setItem('md_teamLogos', JSON.stringify(customLogos));
  }

  function restore() {
    const obj = readStorage('md_match', null);
    if (obj) {
      matchFields.forEach(id => {
        if (obj[id] != null) $(id).value = obj[id];
      });
    }
    $('feedUrl').value = localStorage.getItem('md_feed') || $('feedUrl').value;

    // Migration aus v2/v3: bisher wurden Logos nur pro Seite gespeichert.
    const legacyHome = localStorage.getItem('md_homeLogo');
    const legacyAway = localStorage.getItem('md_awayLogo');
    if (legacyHome) {
      const key = normalizeTeamKey($('homeTeam').value);
      if (key && !customLogos[key]) customLogos[key] = legacyHome;
    }
    if (legacyAway) {
      const key = normalizeTeamKey($('awayTeam').value);
      if (key && !customLogos[key]) customLogos[key] = legacyAway;
    }
    localStorage.setItem('md_teamLogos', JSON.stringify(customLogos));
  }

  function normalizeRoles() {
    const selected = players.filter(p => p.selected);
    if (!selected.some(p => p.name === captain)) captain = selected[0]?.name || '';
    if (libero && (!selected.some(p => p.name === libero) || libero === captain)) {
      libero = selected.find(p => p.name !== captain)?.name || '';
    }
  }

  function applyRosterRemovals() {
    const applied = readStorage('md_appliedRosterRemovals', []);
    const pending = projectData.removedPlayers.filter(name => !applied.includes(name));
    if (!pending.length) return;
    players = players.filter(player => !pending.includes(player.name));
    normalizeRoles();
    saveState();
    localStorage.setItem('md_appliedRosterRemovals', JSON.stringify([...new Set([...applied, ...pending])]));
  }

  function orderedRoster() {
    const selected = players.filter(p => p.selected);
    const result = [];
    const c = selected.find(p => p.name === captain);
    const l = selected.find(p => p.name === libero);
    if (c) result.push({ ...c, role: 'C' });
    if (l && (!c || l.name !== c.name)) result.push({ ...l, role: 'L' });
    selected
      .filter(p => (!c || p.name !== c.name) && (!l || p.name !== l.name))
      .sort((a, b) => numberValue(a.number) - numberValue(b.number))
      .forEach(p => result.push({ ...p, role: '' }));
    return result;
  }

  function numberValue(value) {
    const digits = String(value ?? '').replace(/\D/g, '');
    return digits ? Number(digits) : 999;
  }

  function renderRosterControls() {
    const wrap = $('rosterList');
    wrap.innerHTML = '';
    players.forEach((p, i) => {
      const lab = document.createElement('label');
      lab.className = 'player-chip';
      lab.innerHTML = `<input type="checkbox" data-i="${i}" ${p.selected ? 'checked' : ''}><span>${escapeHtml(p.name)} <strong>#${escapeHtml(p.number)}</strong></span>`;
      wrap.appendChild(lab);
      lab.querySelector('input').addEventListener('change', e => {
        players[i].selected = e.target.checked;
        normalizeRoles();
        saveState();
        invalidateScene();
        renderRoleSelects();
        draw();
      });
    });

    const editor = $('playerEditor');
    editor.innerHTML = '';
    players.forEach((p, i) => {
      const row = document.createElement('div');
      row.className = 'player-row';
      row.innerHTML = `<label>Name<input data-k="name" value="${escapeAttr(p.name)}"></label><label>Nr.<input data-k="number" type="number" min="0" max="99" value="${escapeAttr(p.number)}"></label><button type="button" aria-label="Spieler löschen">×</button>`;
      row.querySelectorAll('input').forEach(inp => inp.addEventListener('change', () => {
        p[inp.dataset.k] = inp.dataset.k === 'number' ? Number(inp.value) : inp.value.trim();
        normalizeRoles();
        saveState();
        invalidateScene();
        renderRosterControls();
        draw();
      }));
      row.querySelector('button').addEventListener('click', () => {
        players.splice(i, 1);
        normalizeRoles();
        saveState();
        invalidateScene();
        renderRosterControls();
        draw();
      });
      editor.appendChild(row);
    });
    renderRoleSelects();
  }

  function renderRoleSelects() {
    normalizeRoles();
    const selected = players.filter(p => p.selected);
    [['captainSelect', captain], ['liberoSelect', libero]].forEach(([id, value]) => {
      const select = $(id);
      select.innerHTML = '';
      if (id === 'liberoSelect') {
        const option = document.createElement('option');
        option.value = '';
        option.textContent = 'Kein Libero';
        option.selected = !value;
        select.appendChild(option);
      }
      selected.forEach(p => {
        const option = document.createElement('option');
        option.value = p.name;
        option.textContent = `${p.name} (#${p.number})`;
        option.selected = p.name === value;
        select.appendChild(option);
      });
    });
  }

  function normalizeText(s) {
    return (s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function normalizeTeamKey(s) {
    return normalizeText(s)
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u')
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function sameTeam(a, b) {
    const aa = normalizeTeamKey(a);
    const bb = normalizeTeamKey(b);
    if (!aa || !bb) return false;
    if (aa === bb) return true;
    // Die App ist für Herren 1 gebaut; VolleyManager kann das Team als "1" oder "H1" schreiben.
    if (aa.includes('vbc frauenfeld') && bb.includes('vbc frauenfeld')) return true;
    return false;
  }

  function isOwnHome() {
    if ($('matchType').value === 'home') return true;
    if ($('matchType').value === 'away') return false;
    return sameTeam($('homeTeam').value, $('ownTeam').value);
  }

  function updateHomeAway() {
    $('homeAwayBadge').textContent = isOwnHome() ? 'HEIMSPIEL' : 'AUSWÄRTSSPIEL';
  }

  function builtinLogoSrc(teamName) {
    const key = normalizeTeamKey(teamName);
    for (const item of BUILTIN_LOGOS) {
      if (item.keys.some(k => key.includes(k))) return item.src;
    }
    return '';
  }

  function teamLogoSrc(teamName) {
    const key = normalizeTeamKey(teamName);
    return customLogos[key] || builtinLogoSrc(teamName) || '';
  }

  async function getImage(src) {
    if (!src) return null;
    if (imageCache.has(src)) return imageCache.get(src);
    const promise = new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
    imageCache.set(src, promise);
    return promise;
  }

  function fixture(){
    const teams=[$('homeTeam').value.trim(),$('awayTeam').value.trim()];
    const own=isOwnHome()?0:1;
    return {teams,own,eve:storyMode==='eve',date:$('date').value,type:$('template').value,competition:$('competition').value,
      hasOwn:sameTeam(teams[own],$('ownTeam').value)&&!sameTeam(teams[1-own],$('ownTeam').value)};
  }
  function showNext(){
    const now=Data.dateParts(new Date(),projectData.timezone);
    const idx=parsedEvents.findIndex(e=>e.date+(e.time||'23:59')>=now.date+now.time);
    if(idx<0){$('renderStatus').textContent='Kein kommendes Spiel im Spielplan.';return}
    $('eventSelect').value=String(idx);
    applyEvent(idx);
  }
  function updateScreen(){
    music.bind(selectedEventId);
    const m=fixture();
    const resultMode=storyMode==='result';
    const short=t=>t.replace(/^(VBC|VBR|VC|TV) /,'').replace(/ 1$/,'');
    $('fixture').textContent=m.teams.map(t=>short(t)||'Team').join(' – ');
    $('when').textContent=[m.date.split('-').reverse().join('.'),$('time').value,$('venue').value].filter(Boolean).join(' · ');
    $('playerCount').textContent=players.filter(p=>p.selected).length+' / '+players.length;
    $('eveBtn').setAttribute('aria-pressed',m.eve);
    $('announceBtn').setAttribute('aria-pressed',storyMode==='day');
    $('resultBtn').setAttribute('aria-pressed',resultMode);
    const post=m.eve&&Data.announcementTime(m.date,$('time').value,projectData.timezone);
    $('postTime').hidden=!post;
    $('postTime').textContent=post?'Posten am '+post.date.split('-').reverse().join('.')+' um '+post.time+' Uhr':'';
    $('results').hidden=!resultMode;
    $('rosterPanel').hidden=resultMode;
    $('previewMatchBtn').textContent=resultMode?'01 · Endstand':'01 · Spiel';
    $('previewMatchBtn').setAttribute('aria-pressed',previewMode==='match');
    $('previewRosterBtn').setAttribute('aria-pressed',previewMode==='roster');
    resultEditor.sync();
    const res=resultMode?resultEditor.get():null;
    $('previewRosterBtn').textContent=resultMode?(res?.table?'02 · Tabelle':'02 · Punkte'):'02 · Kader';
    const pending=resultMode&&!res;
    for(const id of ['preview','stylePanel','rosterPanel','renderVideoBtn','exportPngBtn','sharePngBtn']){
      $(id).hidden=pending || (id==='rosterPanel'&&resultMode);
    }
    $('studio').querySelector('.grid2').hidden=pending;
    document.querySelector('.export').hidden=pending;
    const title=MatchStory.suggestedHeadline({...m,res});
    $('lineOne').placeholder=title[0];$('lineTwo').placeholder=title[1]||'Optional';
    return {m,res,pending};
  }
  function logoForStory(img,white=false){
    if(!img?.width)return null;
    const c=document.createElement('canvas'),s=Math.min(1,450/Math.max(img.width,img.height));
    c.width=Math.max(1,Math.round(img.width*s));c.height=Math.max(1,Math.round(img.height*s));
    const g=c.getContext('2d');g.drawImage(img,0,0,c.width,c.height);
    const pixels=g.getImageData(0,0,c.width,c.height),d=pixels.data;
    // Most supplied team logos use black lettering on transparency.
    // Keep opaque badges intact and brighten dark strokes on cut-outs.
    let gaps=0;
    for(let i=3;i<d.length;i+=4)if(d[i]<30)gaps++;
    if(gaps>c.width*c.height*.08){
      for(let i=0;i<d.length;i+=4){
        const max=Math.max(d[i],d[i+1],d[i+2]);
        if(white||max<85)d[i]=d[i+1]=d[i+2]=255;
        else if(max<185)for(let j=i;j<i+3;j++)d[j]=Math.round(d[j]*.72+70);
      }
      g.putImageData(pixels,0,0);
    }
    return c;
  }
  const buildCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
  const fonts=Promise.all(['300 128px Oswald','500 100px Oswald','400 33px Montserrat','600 54px Montserrat',
    '48px Bricolage','500 36px Montserrat','700 40px Montserrat','800 48px Montserrat']
    .map(font=>document.fonts.load(font))).catch(()=>{});
  function getScene(){
    if(sceneCache)return sceneCache;
    const m=fixture(),res=storyMode==='result'?resultEditor.get():null;
    if(storyMode==='result'&&!res)throw Error('Bitte zuerst das Resultat bestätigen.');
    const custom=[$('lineOne').value.trim(),$('lineTwo').value.trim()];
    const headline=custom.some(Boolean)?(custom[0]?custom:[custom[1],'']):null;
    const classic=!res&&m.type==='classic';
    const input={...m,res,headline,roster:orderedRoster(),coach:$('coach').value,photo,music:music.id,
      portrait:$('photoMode').value!=='background',venue:$('venue').value,address:$('address').value,
      club:$('ownTeam').value.replace(/ H?1$/i,'').toUpperCase(),
      league:m.competition.includes('Männer')?'HERREN 1   /   '+m.competition.split('·')[0].trim().toUpperCase():m.competition.toUpperCase(),
      date:formatDate(m.date,classic),time:$('time').value};
    const artwork=m.teams.map(name=>getImage(teamLogoSrc(name)));
    const match=classic?getImage('assets/backgrounds/base_match.png'):null;
    const roster=classic?getImage('assets/backgrounds/base_roster.png'):null;
    sceneCache=Promise.all([fonts,getImage(BACKGROUND_SRC),getImage(PROFILE_LOGO_SRC),match,roster,...artwork])
      .then(([,hall,crest,baseMatch,baseRoster,...pictures])=>MatchStory.prepare({
        ...input,hall,crest,baseMatch,baseRoster,logos:pictures.map(img=>logoForStory(img,classic))
      },buildCanvas));
    return sceneCache;
  }
  async function draw(){
    updateHomeAway();
    const state=updateScreen();
    if(state.pending)return;
    const missing=storyMode!=='result' && !players.some(p=>p.selected);
    $('renderVideoBtn').disabled=missing || document.querySelector('main').inert;
    $('renderVideoBtn').textContent=missing?'Spieler auswählen':'Video erstellen';
    const rev=sceneRevision;
    try{
      const scene=await getScene();
      if(sceneRevision!==rev)return;
      if(!missing)$('renderVideoBtn').textContent='Video erstellen · '+secondsText(scene.duration);
      if(!playing)MatchStory.frame(ctx,scene,previewMode==='match'?3:9.5);
    }catch(e){$('renderStatus').textContent='Vorschau: '+e.message}
  }
  function musicUrl(){return StoryMusic.url(music.id)}
  function stop(){
    music.stop();
    playing=false;
    if(sound){sound.pause();sound=null}
    cancelAnimationFrame(animation);
    $('playBtn').textContent='▶';$('playBtn').setAttribute('aria-label','Vorschau abspielen');
  }
  async function play(){
    if(playing){stop();draw();return}
    if(!$('videoResult').hidden)$('videoPreview').pause();
    const rev=sceneRevision;
    const scene=await getScene();
    if(sceneRevision!==rev||playing||$('musicDialog').open)return;
    playing=true;
    $('playBtn').textContent='Ⅱ';$('playBtn').setAttribute('aria-label','Anhalten');
    if(musicUrl()){
      const track=sound=new Audio(musicUrl());
      track.play().catch(e=>{
        if(!playing||sound!==track||e.name==='AbortError')return;
        sound=null;
        $('renderStatus').textContent='Ton nicht verfügbar. Musik prüfen oder «Ohne Musik» wählen.';
      });
    }
    const start=performance.now();
    let musicEnd=null;
    function tick(now){
      if(!playing)return;
      // Keep the music clock until the final sample, then finish the silent crest.
      let t=sound?sound.currentTime:Math.max(0,(now-start)/1000);
      if(sound&&(sound.ended||t>=StoryMusic.duration)){
        musicEnd??=now;
        t=StoryMusic.duration+(now-musicEnd)/1000;
      }
      if(t>=scene.duration){stop();draw();return}
      MatchStory.frame(ctx,scene,t);
      animation=requestAnimationFrame(tick);
    }
    animation=requestAnimationFrame(tick);
  }
  function changeScene(mode){
    stop();previewMode=mode;draw();
  }
  function setStoryMode(mode){
    if(storyMode===mode)return;
    storyMode=mode;previewMode='match';
    $('lineOne').value=$('lineTwo').value='';
    $('rosterPanel').open=false;
    invalidateScene();draw();
  }
  function removePhoto(){
    originalPhoto=photo=null;$('pictureTools').hidden=true;$('photoInput').value='';
  }
  function adjustPhoto(){
    if(!originalPhoto)return;
    photo=originalPhoto;
    if($('photoMode').value==='cut'){
      // Flood from corners: only connected areas of similar colour are
      // transparent. Work on a copy so the choice is always reversible.
      const {width:w,height:h}=photo;
      const cut=buildCanvas(w,h),g=cut.getContext('2d');
      g.drawImage(photo,0,0);
      const frame=g.getImageData(0,0,w,h),p=frame.data;
      const queue=new Int32Array(w*h);
      for(const start of [0,w-1,w*(h-1),w*h-1]){
        if(p[4*start+3]===0)continue;
        let end=0;
        function add(i){
          const k=4*i;
          if(p[k+3] && Math.hypot(p[k]-p[4*start],p[k+1]-p[4*start+1],p[k+2]-p[4*start+2])<57){
            p[k+3]=0;queue[end++]=i;
          }
        }
        add(start);
        for(let j=0;j<end;j++){
          const i=queue[j];
          if(i%w)add(i-1);if(i%w<w-1)add(i+1);
          if(i>=w)add(i-w);if(i<w*(h-1))add(i+w);
        }
      }
      g.putImageData(frame,0,0);photo=cut;
    }
    invalidateScene();draw();
  }
  function formatDate(dateStr,compact=false){
    if(!dateStr)return '';
    if(compact){
      const day=new Intl.DateTimeFormat('de-CH',{weekday:'long',timeZone:'UTC'}).format(new Date(dateStr+'T12:00:00Z'));
      return day.toUpperCase()+', '+dateStr.split('-').reverse().join('.');
    }
    return new Intl.DateTimeFormat('de-CH',{weekday:'long',day:'2-digit',month:'long',year:'numeric',timeZone:'UTC'})
      .format(new Date(dateStr+'T12:00:00Z')).toUpperCase();
  }
  function populateEvents({ apply = true } = {}) {
    const select = $('eventSelect');
    select.innerHTML = '<option value="">Manuelle Angaben / neues Spiel</option>';
    if (!parsedEvents.length) {
      selectedEventId = '';
      $('feedStatus').textContent = 'Keine Spiele gespeichert';
      return;
    }
    parsedEvents.forEach((e, i) => {
      const o = document.createElement('option');
      o.value = i;
      o.textContent = `${e.date} ${e.time || ''} · ${e.homeTeam} – ${e.awayTeam}`;
      select.appendChild(o);
    });
    const now = Data.dateParts(new Date(), projectData.timezone);
    const key = now.date + now.time;
    let next = parsedEvents.findIndex(e => e.id === selectedEventId);
    if (next < 0 && !apply) next = parsedEvents.findIndex(e => e.date === $('date').value && e.homeTeam === $('homeTeam').value && e.awayTeam === $('awayTeam').value);
    if (next < 0 && !apply) {
      select.value = '';
      selectedEventId = '';
      $('feedStatus').textContent = `${parsedEvents.length} Spiele`;
      return;
    }
    if (next < 0) next = parsedEvents.findIndex(e => (e.date + (e.time || '23:59')) >= key);
    if (next < 0) next = Math.max(0, parsedEvents.length - 1);
    select.value = String(next);
    selectedEventId = parsedEvents[next].id;
    $('feedStatus').textContent = `${parsedEvents.length} Spiele`;
    if (apply) applyEvent(next);
  }

  function applyEvent(index) {
    if(index===''){ $('newEventBtn').click(); $('editBtn').click(); return; }
    const e = parsedEvents[Number(index)];
    if (!e) return;
    if(selectedEventId!==e.id || $('date').value!==e.date || $('homeTeam').value!==e.homeTeam || $('awayTeam').value!==e.awayTeam){
      removePhoto();$('template').value='classic';$('lineOne').value=$('lineTwo').value='';
      previewMode='match';
    }
    selectedEventId = e.id;
    localStorage.setItem('md_selectedEventId', e.id);
    ['homeTeam', 'awayTeam', 'date', 'time', 'venue', 'address'].forEach(key => { $(key).value = e[key] || ''; });
    $('matchType').value = e.matchType || 'auto';
    $('competition').value = e.competition || projectData.team.competition;
    saveState();
    invalidateScene();
    draw();
  }

  async function attemptFeed() {
    const url = $('feedUrl').value.trim();
    localStorage.setItem('md_feed', url);
    $('feedStatus').textContent = 'lade…';
    try {
      const r = await fetch(url, { cache: 'no-store', mode: 'cors' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const t = await r.text();
      parsedEvents = Data.parseICS(t, projectData.timezone);
      selectedEventId = '';
      scheduleSource = { url, importedAt: new Date().toISOString() };
      populateEvents();
      persistEvents();
      $('dataStatus').textContent = 'VolleyManager-Spiele geladen. Exportiere die Daten, um den gemeinsamen Spielplan zu aktualisieren.';
      $('feedStatus').textContent = `${parsedEvents.length} Spiele`;
    } catch (err) {
      $('feedStatus').textContent = 'Abruf blockiert';
      $('icsFallback').open = true;
      $('dataStatus').textContent = 'VolleyManager blockiert den Direktabruf in diesem Browser. Tippe auf „Feed öffnen“, speichere die .ics-Datei und lies sie hier ein.';
    }
  }

  function canvasBlob(type = 'image/png', quality = .95) {
    return new Promise(resolve => canvas.toBlob(resolve, type, quality));
  }

  function downloadBlob(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
  }

  async function shareBlob(blob, name, title = 'Matchday') {
    const file = new File([blob], name, { type: blob.type || 'application/octet-stream' });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ title, files: [file] });
      return true;
    }
    downloadBlob(blob, name);
    return false;
  }

  async function renderVideo() {
    const button = $('renderVideoBtn');
    button.disabled = true;
    stop();
    const rev=sceneRevision;
    const mode={result:'resultat',eve:'matchday-vortag',day:'matchday'}[storyMode];
    const track=musicUrl();
    document.querySelector('main').inert=true;
    $('settingsBtn').disabled=true;
    $('videoResult').hidden = true;
    $('renderStatus').textContent = 'Video wird vorbereitet …';
    $('renderStatus').scrollIntoView({block:'nearest'});
    const name = `${mode}-${$('date').value || 'story'}.mp4`;
    try {
      if (!globalThis.MatchdayVideo) throw new Error('Videoexport konnte nicht geladen werden. Bitte die App neu laden.');
      const scene = await getScene();
      const result = await MatchdayVideo.encodeCanvas({
        musicUrl:track,
        width: W, height: H, fps: 30, duration: scene.duration, musicDuration: StoryMusic.duration,
        onProgress: progress => {
          $('renderStatus').textContent = `Video wird erstellt · ${Math.round(progress * 100)} % · ${secondsText(scene.duration)}…`;
        },
        drawFrame: (target,seconds) => MatchStory.frame(target,scene,seconds)
      });
      if(rev!==sceneRevision)throw Error('Änderungen während des Exports. Bitte nochmals erstellen.');
      if (renderedVideoUrl) URL.revokeObjectURL(renderedVideoUrl);
      renderedVideoBlob = result.blob;
      renderedVideoName = name;
      renderedVideoUrl = URL.createObjectURL(result.blob);
      $('videoPreview').src = renderedVideoUrl;
      $('videoResult').hidden = false;
      $('renderStatus').textContent = `Fertig – MP4 · ${secondsText(Number(result.duration.toFixed(1)))}. Tippe auf „Video speichern“ oder „Video teilen“.`;
    } catch (error) {
      $('renderStatus').textContent = `Video konnte nicht erstellt werden: ${error.message}`;
    } finally {
      document.querySelector('main').inert=false;
      $('settingsBtn').disabled=false;
      button.disabled = false;
      if(!$('videoResult').hidden)$('videoResult').scrollIntoView({block:'center'});
      draw();
    }
  }

  function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  async function assignUploadedLogo(file, teamName) {
    if (!file || !teamName.trim()) return;
    const data = await readFileAsDataURL(file);
    customLogos[normalizeTeamKey(teamName)] = data;
    localStorage.setItem('md_teamLogos', JSON.stringify(customLogos));
    invalidateScene();
    draw();
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));
  }
  function escapeAttr(s) { return escapeHtml(s); }

  const archive=await fetch('data/standings.json').then(r=>r.json()).catch(()=>[]);
  const resultEditor=createResultEditor({
    archive:Array.isArray(archive)?archive:[],
    fixture,schedule:()=>parsedEvents,select:i=>{ $('eventSelect').value=String(i);applyEvent(i) },
    changed:()=>{invalidateScene();draw()},
    confirmed:()=>{
      $('lineOne').value=$('lineTwo').value='';
      previewMode='match';invalidateScene();draw();$('preview').scrollIntoView({block:'nearest'});
    }
  });
  $('settingsBtn').onclick=()=>$('settings').showModal();
  $('closeSettings').onclick=()=>$('settings').close();
  $('editBtn').onclick=()=>{$('matchEdit').open=true;$('settings').showModal();$('settings').scrollTop=0};
  $('nextBtn').onclick=()=>{setStoryMode('eve');showNext()};
  $('eveBtn').onclick=()=>setStoryMode('eve');
  $('announceBtn').onclick=()=>setStoryMode('day');
  $('resultBtn').onclick=()=>setStoryMode('result');
  $('videoPreview').addEventListener('play',()=>{music.stop();if(playing){stop();draw()}});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){music.stop();if(playing){stop();draw()}}
  });
  $('playBtn').onclick=()=>play().catch(e=>{stop();$('renderStatus').textContent=e.message});
  $('previewMatchBtn').onclick=()=>changeScene('match');
  $('previewRosterBtn').onclick=()=>changeScene('roster');
  $('rosterPanel').ontoggle=()=>{if(storyMode!=='result')changeScene($('rosterPanel').open?'roster':'match')};
  $('stylePanel').ontoggle=()=>{if($('stylePanel').open)changeScene('match')};
  $('template').onchange=()=>{
    $('lineOne').value=$('lineTwo').value='';
    invalidateScene();changeScene('match');
  };
  const music=StoryMusic.picker({
    $,storage:localStorage,
    beforeOpen(){
      if(!$('videoResult').hidden)$('videoPreview').pause();
      if(playing){stop();draw()}
    },
    changed(){invalidateScene();draw()}
  });
  for(const id of ['lineOne','lineTwo'])$(id).oninput=()=>{invalidateScene();changeScene('match')};
  $('restoreTitle').onclick=()=>{$('lineOne').value=$('lineTwo').value='';invalidateScene();changeScene('match')};
  $('removePhoto').onclick=()=>{removePhoto();invalidateScene();draw()};
  $('photoMode').onchange=adjustPhoto;
  $('photoInput').onchange=async event=>{
    const file=event.target.files[0];if(!file)return;
    const identity=selectedEventId;
    try{
      const bitmap=await createImageBitmap(file);
      try{
        if(identity!==selectedEventId)return;
        const f=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
        originalPhoto=buildCanvas(Math.max(1,Math.round(f*bitmap.width)),Math.max(1,Math.round(f*bitmap.height)));
        originalPhoto.getContext('2d').drawImage(bitmap,0,0,originalPhoto.width,originalPhoto.height);
      }finally{bitmap.close()}
      $('pictureTools').hidden=false;
      $('photoMode').value=file.type==='image/png'?'player':'background';
      previewMode='match';adjustPhoto();
    }catch(e){$('renderStatus').textContent='Bild nicht lesbar. Bitte ein PNG oder JPG auswählen.'}
  };
  applyTeamDefaults();
  restore();
  scheduleSource = readStorage('md_scheduleSource', scheduleSource);
  // Resume an edited draft, otherwise move a past selection to the next fixture.
  const draft=readStorage('md_match',null);
  const saved=parsedEvents.find(e=>e.id===selectedEventId);
  const untouched=saved&&draft&&['date','time','venue','address','homeTeam','awayTeam','competition','matchType']
    .every(k=>(saved[k]||(k==='matchType'?'auto':''))===(draft[k]||''));
  const today=Data.dateParts(new Date(),projectData.timezone).date;
  if(untouched && saved.date<today && parsedEvents.some(e=>e.date>=today))selectedEventId='';
  populateEvents({apply: !draft || (untouched && !selectedEventId)});
  applyRosterRemovals();
  renderRosterControls();
  updateHomeAway();

  matchFields.forEach(id => $(id).addEventListener('input', () => {
    if (id === 'matchType') return;
    saveState();
    invalidateScene();
    draw();
  }));

  $('matchType').addEventListener('change', () => {
    const type = $('matchType').value;
    const ownHome = sameTeam($('homeTeam').value, $('ownTeam').value);
    const ownAway = sameTeam($('awayTeam').value, $('ownTeam').value);
    if ((type === 'home' && ownAway && !ownHome) || (type === 'away' && ownHome && !ownAway)) {
      [$('homeTeam').value, $('awayTeam').value] = [$('awayTeam').value, $('homeTeam').value];
    }
    saveState();
    invalidateScene();
    draw();
  });

  $('captainSelect').addEventListener('change', e => {
    captain = e.target.value;
    if (libero && libero === captain) libero = players.find(p => p.selected && p.name !== captain)?.name || '';
    saveState();
    invalidateScene();
    renderRoleSelects();
    draw();
  });
  $('liberoSelect').addEventListener('change', e => {
    libero = e.target.value;
    if (libero && captain === libero) captain = players.find(p => p.selected && p.name !== libero)?.name || captain;
    saveState();
    invalidateScene();
    renderRoleSelects();
    draw();
  });
  $('addPlayerBtn').addEventListener('click', () => {
    players.push({ name: 'Neuer Spieler', number: 0, selected: true });
    saveState();
    invalidateScene();
    renderRosterControls();
    draw();
  });
  $('selectAllBtn').addEventListener('click', () => {
    players.forEach(p => p.selected = true);
    normalizeRoles();
    saveState();
    invalidateScene();
    renderRosterControls();
    draw();
  });
  $('selectNoneBtn').addEventListener('click', () => {
    players.forEach(p => p.selected = false);
    normalizeRoles();
    saveState();
    invalidateScene();
    renderRosterControls();
    draw();
  });

  const pngName=()=>storyMode==='result'?(previewMode==='match'?'01_resultat.png':'02_bilanz.png'):
    (previewMode==='match'?'01_matchdaten.png':'02_kader.png');
  $('exportPngBtn').addEventListener('click', async () => {
    stop();await draw();
    downloadBlob(await canvasBlob(), pngName());
  });
  $('sharePngBtn').addEventListener('click', async () => {
    stop();await draw();
    const blob = await canvasBlob();
    const name = pngName();
    try { await shareBlob(blob, name, 'Matchday'); } catch (err) { if(err.name!=='AbortError') downloadBlob(blob, name); }
  });
  $('renderVideoBtn').addEventListener('click', renderVideo);
  $('saveVideoBtn').addEventListener('click', () => {
    if (!renderedVideoBlob || !renderedVideoName) {
      $('renderStatus').textContent = 'Bitte zuerst ein Video erstellen.';
      return;
    }
    downloadBlob(renderedVideoBlob, renderedVideoName);
    $('renderStatus').textContent = 'Download gestartet. Schau in Chrome → Downloads oder Eigene Dateien → Downloads.';
  });
  $('shareVideoBtn').addEventListener('click', async () => {
    if (!renderedVideoBlob || !renderedVideoName) {
      $('renderStatus').textContent = 'Bitte zuerst ein Video erstellen.';
      return;
    }
    try {
      const file = new File([renderedVideoBlob], renderedVideoName, { type: renderedVideoBlob.type || 'application/octet-stream' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: 'Matchday Video', files: [file] });
        $('renderStatus').textContent = 'Teilen-Menü geöffnet.';
      } else {
        downloadBlob(renderedVideoBlob, renderedVideoName);
        $('renderStatus').textContent = 'Teilen wird nicht unterstützt – Download wurde gestartet.';
      }
    } catch (err) {
      if (err && err.name === 'AbortError') {
        $('renderStatus').textContent = 'Teilen abgebrochen. Das Video bleibt unten verfügbar.';
      } else {
        $('renderStatus').textContent = 'Teilen fehlgeschlagen. Tippe auf „Video speichern“.';
      }
    }
  });

  $('loadFeedBtn').addEventListener('click', attemptFeed);
  $('openFeedBtn').addEventListener('click', () => {
    const u = $('feedUrl').value.trim();
    if (u) window.open(u, '_blank', 'noopener');
  });
  $('parseIcsBtn').addEventListener('click', async () => {
    try {
      let text = $('icsText').value;
      const file = $('icsFile').files[0];
      if (file) text = await file.text();
      parsedEvents = Data.parseICS(text, projectData.timezone);
      selectedEventId = '';
      scheduleSource = { url: $('feedUrl').value.trim(), importedAt: new Date().toISOString() };
      populateEvents();
      persistEvents();
      $('dataStatus').textContent = 'Spielplan importiert. Exportiere die Daten für die gemeinsame Datei.';
    } catch (error) { $('dataStatus').textContent = error.message; }
  });
  $('eventSelect').addEventListener('change', e => applyEvent(e.target.value));

  $('saveEventBtn').addEventListener('click', () => {
    try { saveCurrentEvent(); }
    catch (error) { $('dataStatus').textContent = error.message; }
  });
  $('newEventBtn').addEventListener('click', () => {
    removePhoto();$('lineOne').value=$('lineTwo').value='';
    music.prefs.clear('');
    selectedEventId = '';
    $('eventSelect').value = '';
    ['homeTeam', 'awayTeam', 'date', 'time', 'venue', 'address'].forEach(key => { $(key).value = ''; });
    $('homeTeam').value = $('ownTeam').value;
    $('matchType').value = 'auto';
    $('competition').value = projectData.team.competition;
    saveState();
    localStorage.removeItem('md_selectedEventId');
    invalidateScene();
    draw();
  });
  $('deleteEventBtn').addEventListener('click', () => {
    if (!selectedEventId) { $('dataStatus').textContent = 'Bitte zuerst ein gespeichertes Spiel auswählen.'; return; }
    if(!confirm('Spiel auf diesem Gerät entfernen?'))return;
    parsedEvents = parsedEvents.filter(event => event.id !== selectedEventId);
    music.prefs.clear(selectedEventId);
    selectedEventId = '';
    populateEvents();
    persistEvents();
    $('dataStatus').textContent = 'Spiel auf diesem Gerät entfernt. Exportiere die Daten für die gemeinsame Datei.';
  });
  $('exportDataBtn').addEventListener('click', () => {
    try {
      const blob = new Blob([JSON.stringify(currentData(), null, 2) + '\n'], { type: 'application/json' });
      downloadBlob(blob, 'app-data.json');
      $('dataStatus').textContent = 'Datendatei exportiert: Spielplan, Kader und Teamangaben.';
    } catch (error) { $('dataStatus').textContent = error.message; }
  });
  $('importDataFile').addEventListener('change', async event => {
    try {
      const file = event.target.files[0];
      if (!file) return;
      useData(JSON.parse(await file.text()));
      $('dataStatus').textContent = `${parsedEvents.length} Spiele und ${players.length} Spieler aus der Datei übernommen.`;
    } catch (error) { $('dataStatus').textContent = 'Import fehlgeschlagen: ' + error.message; }
    finally { event.target.value = ''; }
  });
  $('loadProjectDataBtn').addEventListener('click', async () => {
    try { useData(await loadProjectData()); }
    catch (error) { $('dataStatus').textContent = error.message; }
  });

  $('homeLogo').addEventListener('change', async e => assignUploadedLogo(e.target.files[0], $('homeTeam').value));
  $('awayLogo').addEventListener('change', async e => assignUploadedLogo(e.target.files[0], $('awayTeam').value));
  $('resetLogosBtn').addEventListener('click', () => {
    customLogos = {};
    localStorage.removeItem('md_teamLogos');
    localStorage.removeItem('md_homeLogo');
    localStorage.removeItem('md_awayLogo');
    invalidateScene();
    draw();
    $('renderStatus').textContent = 'Eigene Logo-Zuordnungen gelöscht. Bekannte Gegnerlogos werden wieder automatisch verwendet.';
  });

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    installPrompt = e;
    $('installBtn').hidden = false;
  });
  $('installBtn').addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    $('installBtn').hidden = true;
  });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  await draw();
})();
