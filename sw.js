// Offline helper. Tries the internet first, so new versions you upload show up right away; after 1.5 seconds with no
// answer (weak signal) or with no connection it shows the last saved copy (net.js). Your data is never touched here.
importScripts('net.js');
const CACHE='big-juicy-v1';
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  // Sync traffic (Firebase sign-in and database, on googleapis.com) goes straight to the network, never the cache
  const r=e.request,h=new URL(r.url).hostname;if(r.method!=='GET'||(h.endsWith('googleapis.com')&&h!=='fonts.googleapis.com'))return;
  e.respondWith(netFirst(e,CACHE));
});
