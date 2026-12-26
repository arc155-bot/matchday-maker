const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const Media=global.Mediabunny=require('../vendor/mediabunny-1.61.3.min.js');
const {musicPackets,inspectMP4}=require('../video-export.js');
const {duration}=require('../story-renderer.js');
const classic=require('../classic-story.js');
const music=require('../music.js');
test('each fixture remembers its own soundtrack and silence, including drafts',()=>{
  const values=new Map();
  const storage={getItem:key=>values.get(key)??null,setItem:(key,v)=>values.set(key,v),removeItem:key=>values.delete(key)};
  const prefs=music.preferences(storage);
  assert.equal(prefs.get('first').id,'hallenlicht');
  values.set('md_music','arena');
  prefs.set('first','heimspiel');
  prefs.set('second','');
  assert.equal(music.preferences(storage).get('first').id,'heimspiel');
  assert.equal(prefs.get('second').id,'');
  assert.equal(prefs.get('third').id,'arena');
  prefs.set('','energie');
  prefs.saveDraft('manual-42');
  assert.equal(prefs.get('manual-42').id,'energie');
  assert.equal(prefs.get('').id,'arena');
  assert.equal(music.url(''),'');
  assert.equal(music.url('unknown'),'');
  assert.throws(()=>prefs.set('first','unknown'));
  assert.equal(prefs.get('first').id,'heimspiel');
});
test('the four new tracks are selectable individually without losing a saved choice',()=>{
  const values=new Map();
  const storage={getItem:key=>values.get(key)??null,setItem:(key,v)=>values.set(key,v)};
  const prefs=music.preferences(storage);
  const names=['Flutlicht','Nachtschicht','Satzball','Tie-Break'];
  prefs.set('existing','heimspiel');
  for(const name of names)prefs.set('match-'+name,name.toLowerCase());
  const restored=music.preferences(storage);
  for(const name of names){
    const track=restored.get('match-'+name);
    assert.equal(track.name,name);
    assert.equal(music.url(track.id),'assets/music/'+name.toLowerCase()+'.m4a');
  }
  assert.equal(restored.get('existing').id,'heimspiel');
  assert.equal(restored.get('new').id,'hallenlicht');
});
test('all nine soundtracks are available offline and leave five seconds for complete rosters',()=>{
  const cached=fs.readFileSync(require.resolve('../sw.js'),'utf8');
  const choices=music.tracks.filter(track=>track.id);
  assert.equal(choices.length,9);
  assert.equal(new Set(choices.map(track=>track.id)).size,choices.length);
  assert.equal(new Set(choices.map(track=>track.hits.join())).size,choices.length);
  for(const {id,hits,closing} of choices){
    assert.ok(cached.includes("'"+music.url(id)+"'"));
    assert.equal(hits.length,10);
    assert.ok(closing>8&&closing+.4<=duration);
    assert.ok(hits.every((v,i)=>Number.isFinite(v)&&(!i||v>hits[i-1])));
    for(const count of [1,5,10,12,14,21]){
      const cues=music.rowCues(id,count);
      assert.equal(cues.length,count);
      assert.ok(cues.every((v,i)=>hits.includes(v)&&(!i||v>=cues[i-1])));
      assert.ok(cues[0]-.04>=6.5&&cues.at(-1)+.16<=duration-5);
    }
  }
});
for(const {id:track} of music.tracks.filter(t=>t.id))test('AAC and H.264 include the full track with and without a silent ending: '+track,async t=>{
  const bytes=fs.readFileSync(require.resolve('../assets/music/'+track+'.m4a'));
  t.mock.method(global,'fetch',async()=>new Response(bytes));
  const music=await musicPackets(track,duration);
  assert.equal(music.packets[0].timestamp,0);
  const source=new Media.BufferSource(fs.readFileSync(require.resolve('./fixtures/complete-11.2s.mp4')));
  const input=new Media.Input({source,formats:[Media.MP4]});
  const v=await input.getPrimaryVideoTrack(), config=await v.getDecoderConfig();
  const packets=[];
  for await(const p of new Media.EncodedPacketSink(v).packets())packets.push(p);
  input.dispose();
  for(const seconds of [duration,classic.duration]){
    const buffer=await mux(seconds,music,packets,config);
    const options={fps:30,frameCount:seconds*30,duration:seconds,withMusic:true};
    const verified=await inspectMP4(buffer,{...options,musicDuration:duration});
    assert.equal(verified.frameCount,seconds===duration?390:405);
    if(seconds>duration)await assert.rejects(inspectMP4(buffer,options),/Tonspur/);
  }
});
async function mux(seconds,music,packets,config){
  const target=new Media.BufferTarget();
  const out=new Media.Output({target,format:new Media.Mp4OutputFormat({fastStart:'in-memory'})});
  const video=new Media.EncodedVideoPacketSource('avc'),audio=new Media.EncodedAudioPacketSource('aac');
  out.addVideoTrack(video,{frameRate:30});out.addAudioTrack(audio);
  await out.start();
  let j=0;
  for(let i=0;i<seconds*30;i++){
    const packet=packets[i%packets.length].clone({timestamp:i/30,duration:1/30});
    await video.add(packet,i?undefined:{decoderConfig:config});
    while(j<music.packets.length && music.packets[j].timestamp<(i+1)/30){
      await audio.add(music.packets[j],j?undefined:{decoderConfig:music.decoderConfig});j++;
    }
  }
  await out.finalize();
  return target.buffer;
}
