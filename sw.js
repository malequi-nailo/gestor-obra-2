var CACHE = "gestaoobras-v1";
var arquivos = [
  "./index.html",
  "./script.js",
  "./style.css"
];

self.addEventListener("install", function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(cache){
      return cache.addAll(arquivos);
    })
  );
});

self.addEventListener("fetch", function(e){
  e.respondWith(
    caches.match(e.request).then(function(resp){
      return resp || fetch(e.request);
    })
  );
});