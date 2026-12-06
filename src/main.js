import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
// Vant 元件的樣式由 unplugin-vue-components 按需載入；不經元件、直接呼叫的 Toast 與 Dialog 要自己帶樣式。
// 以前整包載入 vant/lib/index.css（228 KB），開 App 時要先下載完才畫得出畫面
import 'vant/es/toast/style'
import 'vant/es/dialog/style'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'
import './style.css'
import { showToast, Locale } from 'vant'
import zhTW from 'vant/es/locale/lang/zh-TW'

Locale.use('zh-TW', zhTW) // Vant 預設是簡體中文

import { initOfflineQueue } from './lib/offlineQueue'
import { initUpdates, isChunkError } from './lib/update'
import { initFeedback } from './lib/feedback'

// 開在地圖頁時，地圖頁的程式和登入狀態檢查同時下載，不用等路由守衛跑完才開始
if (location.pathname === '/') import('./views/MapView.vue').catch(() => {})

const app = createApp(App)
// 避免任何錯誤造成整頁白畫面：顯示訊息並留在原頁
app.config.errorHandler = (err) => { console.error(err); showToast('發生錯誤：' + (err?.message || err)) }
window.addEventListener('unhandledrejection', (e) => {
  console.error(e.reason)
  if (isChunkError(e.reason)) return // 新版上線後舊頁面載不到分頁程式：由 router.onError 重新整理（見 lib/update.js）
  showToast('發生錯誤：' + (e.reason?.message || e.reason))
})
app.use(router).mount('#app')
initOfflineQueue()
initUpdates()
initFeedback()
// Android／桌面 Chrome 的安裝事件可能在安裝教學頁載入前就觸發，先留著
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__pwaPrompt = e })
