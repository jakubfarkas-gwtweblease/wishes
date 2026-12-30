const APP_VERSION='2.0.2'
const VERSION='wishes-weekly-v'+APP_VERSION
self.addEventListener('message',event=>{
 if(event.data?.type==='wishes:version')event.ports[0]?.postMessage(APP_VERSION)
})
const root=new URL('./',self.location.href).href
const PREFIX='wishes-'+root
const CACHE=PREFIX+VERSION
const files=['index.html','app.webmanifest','style.css','icons.js','core.js','app.js',
 ...['DMSans_700Bold.woff','Inter_400Regular.woff','Inter_700Bold.woff','icon-192.png','icon-512.png','icon-180.png'].map(f=>'assets/'+f)]
const resources=new Set(files.map(x=>new URL(x,root).href))
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE)
 await cache.addAll([...resources].map(path=>new Request(path,{cache:'reload',credentials:'same-origin'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return
 const url=new URL(event.request.url)
 url.search='';url.hash=''
 const key=url.href===root?root+'index.html':url.href
 if(!resources.has(key))return
 event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(key))||fetch(event.request)))
})
