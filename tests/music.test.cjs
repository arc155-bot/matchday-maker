const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const Media=global.Mediabunny=require('../vendor/mediabunny-1.61.3.min.js');
const {musicPackets,inspectMP4}=require('../video-export.js');
const {duration}=require('../story-renderer.js');
for(const track of ['arena','spannung','energie'])test('AAC music and H.264 stay on one complete timeline: '+track,async t=>{
  const bytes=fs.readFileSync(require.resolve('../assets/music/'+track+'.m4a'));
  t.mock.method(global,'fetch',async()=>new Response(bytes));
  const music=await musicPackets(track,duration);
  assert.equal(music.packets[0].timestamp,0);
  const source=new Media.BufferSource(fs.readFileSync(require.resolve('./fixtures/complete-11.2s.mp4')));
  const input=new Media.Input({source,formats:[Media.MP4]});
  const v=await input.getPrimaryVideoTrack(), config=await v.getDecoderConfig();
  const target=new Media.BufferTarget();
  const out=new Media.Output({target,format:new Media.Mp4OutputFormat({fastStart:'in-memory'})});
  const video=new Media.EncodedVideoPacketSource('avc'),audio=new Media.EncodedAudioPacketSource('aac');
  out.addVideoTrack(video,{frameRate:30});out.addAudioTrack(audio);
  await out.start();
  const packets=[];
  for await(const p of new Media.EncodedPacketSink(v).packets())packets.push(p);
  let j=0;
  for(let i=0;i<duration*30;i++){
    const packet=packets[i%packets.length].clone({timestamp:i/30,duration:1/30});
    await video.add(packet,i?undefined:{decoderConfig:config});
    while(j<music.packets.length && music.packets[j].timestamp<(i+1)/30){
      await audio.add(music.packets[j],j?undefined:{decoderConfig:music.decoderConfig});j++;
    }
  }
  await out.finalize();
  const verified=await inspectMP4(target.buffer,{fps:30,frameCount:duration*30,duration,withMusic:true});
  assert.equal(verified.frameCount,390);
  input.dispose();
});
