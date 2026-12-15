const NOME_CACHE = "patrimonioti-v15";
const ARQUIVOS_BASE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./imagens/icone.svg",
  "./estilos/variaveis.css?v=15",
  "./estilos/layout.css?v=15",
  "./estilos/componentes.css?v=15",
  "./estilos/leitor_camera.css?v=15",
  "./vendor/supabase.min.js",
  "./vendor/xlsx.full.min.js",
  "./vendor/zxing-reader.js",
  "./vendor/zxing_reader.wasm"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(NOME_CACHE).then((cache) => cache.addAll(ARQUIVOS_BASE)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((chaves) =>
      Promise.all(chaves.filter((c) => c !== NOME_CACHE).map((c) => caches.delete(c)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((resposta) => {
        const copia = resposta.clone();
        caches.open(NOME_CACHE).then((cache) => cache.put(event.request, copia)).catch(() => {});
        return resposta;
      })
      .catch(() => caches.match(event.request))
  );
});
