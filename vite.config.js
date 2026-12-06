import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { VantResolver } from 'unplugin-vue-components/resolvers'
import { VitePWA } from 'vite-plugin-pwa'

// 顯示在「我的」頁最下面的版本字樣：部署時的 commit 與建置時間，方便確認手機上是不是最新版
const sha = (process.env.VERCEL_GIT_COMMIT_SHA || 'dev').slice(0, 7)
const builtAt = new Date().toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

/**
 * 在 index.html 預先連線到 Supabase 與 OSM 圖磚伺服器：
 * 瀏覽器一拿到網頁就先做 DNS／TLS 握手，等地圖頁程式載好要查資料、抓圖磚時不用再從頭連線（台灣實測冷連線要 1～2 秒）。
 * 圖磚與 API 都以 CORS 請求，preconnect 要加 crossorigin 才用得到同一條連線。
 */
function preconnect(env) {
  const hosts = ['https://tile.openstreetmap.org']
  if (env.VITE_SUPABASE_URL) hosts.unshift(new URL(env.VITE_SUPABASE_URL).origin)
  return {
    name: 'pawlink-preconnect',
    transformIndexHtml: () => hosts.map((href) => ({ tag: 'link', attrs: { rel: 'preconnect', href, crossorigin: '' }, injectTo: 'head-prepend' })),
  }
}

/**
 * 大多數人一打開就是地圖頁：讓地圖頁的程式（含 Leaflet、叢集外掛）和主程式一起開始下載，
 * 不用等主程式跑起來、路由決定要去哪一頁才開始抓。
 */
function preloadMap() {
  return {
    name: 'pawlink-preload-map',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        if (!bundle) return []
        const chunks = Object.values(bundle).filter((c) => c.type === 'chunk')
        const entry = chunks.find((c) => c.facadeModuleId?.endsWith('/src/views/MapView.vue'))
        const cluster = chunks.find((c) => c.facadeModuleId?.includes('leaflet.markercluster'))
        if (!entry) return []
        const isEntry = (f) => bundle[f]?.isEntry
        const files = new Set([entry.fileName, ...entry.imports, cluster?.fileName].filter((f) => f && !isEntry(f) && !html.includes(`/${f}"`)))
        const tags = [...files].map((f) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: '', href: `/${f}` }, injectTo: 'head' }))
        for (const css of entry.viteMetadata?.importedCss || []) tags.push({ tag: 'link', attrs: { rel: 'preload', as: 'style', crossorigin: '', href: `/${css}` }, injectTo: 'head' })
        return tags
      },
    },
  }
}

export default defineConfig(({ mode }) => ({
  define: { __APP_VERSION__: JSON.stringify(`${sha}（${builtAt}）`) },
  build: {
    rollupOptions: {
      // Geoman 只有管理員畫熱區才用到，獨立成一包，不預先快取到所有人的手機
      output: { manualChunks: (id) => (id.includes('leaflet-geoman') ? 'geoman' : undefined) },
    },
  },
  plugins: [
    preconnect(loadEnv(mode, process.cwd(), 'VITE_')),
    preloadMap(),
    vue(),
    Components({ resolvers: [VantResolver()] }),
    // PWA（NFR-2）：可加入主畫面；離線時仍能開啟 App 外殼，餵食紀錄先存在手機（見 src/lib/offlineQueue.js）
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      manifest: {
        name: '流浪動物資訊共享與保育警示平台',
        short_name: 'PawLink',
        description: '餵食點地圖、餵食與清理紀錄、結紮進度與保育警示',
        lang: 'zh-Hant',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#2f9e6b',
        background_color: '#ffffff',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        globIgnores: ['**/geoman-*'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // 看過的地圖圖磚留在手機，離線時還看得到附近的地圖
            urlPattern: /^https:\/\/tile\.openstreetmap\.org\/.*/i,
            handler: 'CacheFirst',
            options: {
              // 名稱帶版本：舊的 osm-tiles 裡有改成 CORS 之前存的不透明回應，拿來回應 CORS 請求會讓圖磚載入失敗
              cacheName: 'osm-tiles-v2',
              expiration: { maxEntries: 400, maxAgeSeconds: 7 * 24 * 3600 },
              // 圖磚以 CORS 載入（tileLayer 的 crossOrigin），只快取看得到狀態的回應；
              // 不透明回應在 Chrome 每筆會以數 MB 計入配額，會擠壓離線紀錄的空間
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // 動物照片
            urlPattern: /\/storage\/v1\/object\/public\/animal-photos\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'animal-photos', expiration: { maxEntries: 120, maxAgeSeconds: 30 * 24 * 3600 } },
          },
          // Supabase 的 API 不經 service worker 快取：權限相關的資料不留在共用快取裡
        ],
      },
    }),
  ],
}))
