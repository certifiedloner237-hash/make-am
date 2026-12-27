const CACHE='make-am-v26';
const CORE=['./','./manifest.webmanifest','./icon-192.png','./icon-512.png'];

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(CORE);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;

  event.respondWith((async()=>{
    try{
      const response=await fetch(request);
      if(response.ok){
        const cache=await caches.open(CACHE);
        // drop ?m=... so shared messages do not pile up in the cache
        await cache.put(url.origin+url.pathname,response.clone());
      }
      return response;
    }catch(error){
      const cached=await caches.match(request,{ignoreSearch:true});
      if(cached)return cached;
      if(request.mode==='navigate'){
        return (await caches.match('./'))||new Response('You are offline. Reconnect to open Make Am.',{
          status:503,
          headers:{'Content-Type':'text/plain; charset=utf-8'}
        });
      }
      return new Response('',{status:504,statusText:'Offline'});
    }
  })());
});
