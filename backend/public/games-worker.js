const version='wamo-offline-games-2'
const files=['/offline/','/offline/play.js','/games.js','/selects.css','/selects.js','/style.css','/design.css','/assets/fonts/georgianMain.ttf']
self.addEventListener('install',event=>event.waitUntil(caches.open(version).then(cache=>cache.addAll(files))))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(event.request.method!=='GET'||url.origin!==self.location.origin||url.search||!files.includes(url.pathname))return
 event.respondWith(fetch(event.request).catch(async()=> (await caches.open(version)).match(url.pathname)))
})
