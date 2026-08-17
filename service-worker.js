/* ==================================================================
   SERVICE WORKER
   ------------------------------------------------------------------
   Un "service worker" es un script que el navegador ejecuta en
   segundo plano, incluso sin internet. Su trabajo aqui es guardar
   una copia de los archivos de la app para que abra rapido y
   funcione aunque no tengas señal (la traduccion si necesita
   internet, pero la interfaz cargara igual).
=================================================================== */

const NOMBRE_CACHE = "mentor-v1"; // si cambias la app, sube este numero

// Lista de archivos que queremos guardar en la "cache" (memoria local)
const ARCHIVOS_A_GUARDAR = [
  "index.html",
  "styles.css",
  "app.js",
  "llm.js",
  "manifest.json",
  "icon-192.png",
  "icon-512.png",
];

// Se ejecuta UNA vez, cuando el navegador instala el service worker
self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(NOMBRE_CACHE).then((cache) => cache.addAll(ARCHIVOS_A_GUARDAR))
  );
});

// Se ejecuta cada vez que la app pide un archivo (html, css, js, etc.)
self.addEventListener("fetch", (evento) => {
  evento.respondWith(
    // Primero busca en la cache local; si no esta, lo pide a internet
    caches.match(evento.request).then((respuestaGuardada) => {
      return respuestaGuardada || fetch(evento.request);
    })
  );
});
