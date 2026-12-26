const CACHE='matchday-mobile-v5-7-roster-lights';
const ASSETS=[
  './','index.html','styles.css','data-store.js','vendor/mediabunny-1.61.3.min.js','video-export.js','app.js','data/app-data.json','manifest.webmanifest','icon.svg',
  'assets/backgrounds/Halle.png','assets/backgrounds/base_match.png','assets/backgrounds/base_roster.png',
  'music.js','classic-story.js','story-renderer.js','results.js','result-scan.js','result-editor.js','data/standings.json',
  'assets/fonts/Oswald.ttf','assets/fonts/Bricolage.ttf','assets/fonts/Montserrat.woff','assets/fonts/OpenSans.ttf',
  'assets/music/hallenlicht.m4a','assets/music/heimspiel.m4a',
  'assets/music/flutlicht.m4a','assets/music/nachtschicht.m4a',
  'assets/music/satzball.m4a','assets/music/tie-break.m4a',
  'assets/music/arena.m4a','assets/music/energie.m4a','assets/music/spannung.m4a',
  'assets/logos/vbc_frauenfeld.png','assets/logos/wrapped_herren1.png',
  'assets/logos/volley_amriswil.png','assets/logos/volley_buetschwil.png',
  'assets/logos/stadtturnverein_wil.png','assets/logos/vbc_seuzach.png',
  'assets/logos/tv_felben_wellhausen.png','assets/logos/vbr_rickenbach.png',
  'assets/logos/vc_smash_winterthur.png','assets/logos/tv_warth_weiningen.png',
  'assets/logos/vbc_schaffhausen.png'
];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(Promise.all([self.clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('matchday-mobile-')&&k!==CACHE).map(k=>caches.delete(k))))])));
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==location.origin)return;
  // A media element may use Range requests. Do not replace complete AAC files
  // in the offline cache with a partial HTTP 206 response.
  if(req.headers.has('range')){
    event.respondWith(caches.match(req.url).then(async cached=>{
      if(!cached)return fetch(req);
      const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range'));
      if(!range)return fetch(req);
      const data=await cached.arrayBuffer(),start=Number(range[1]);
      const end=Math.min(data.byteLength-1,range[2]?Number(range[2]):Infinity);
      if(start>end)return new Response(null,{status:416});
      return new Response(data.slice(start,end+1),{status:206,headers:{
        'Content-Range':'bytes '+start+'-'+end+'/'+data.byteLength,
        'Content-Type':cached.headers.get('Content-Type')||'audio/mp4',
        'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'
      }});
    }));
    return;
  }
  event.respondWith((async()=>{
    const c=await caches.open(CACHE);
    if(url.pathname.includes('/assets/')){
      const hit=await c.match(req);if(hit)return hit;
    }
    try{
      const response=await fetch(req);
      if(response.ok)await c.put(req,response.clone()).catch(()=>{});
      return response;
    }catch(e){const copy=await c.match(req);if(copy)return copy;throw e}
  })());
});
