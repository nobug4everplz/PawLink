// 互動回饋：觸覺震動、按鈕漣漪、成功慶祝畫面與成功提示
// - haptic()：Android 用 navigator.vibrate；iPhone Safari 不支援 vibrate，改用 iOS 18 起
//   <input type="checkbox" switch> 被點時會輕震一下的特性（只在使用者手勢裡有效，做不到就安靜略過）
// - 漣漪：按下 .van-button 或 .pl-ripple 時從手指位置擴散一圈淡色圓
// - celebrate()：已餵食／已結紮這類重要動作完成時，畫面中央跳出打勾動畫（CelebrateLayer.vue 負責畫）
// 使用者在系統開了「減少動態效果」時，漣漪與慶祝動畫都會簡化（CSS 也有對應設定）
import { reactive } from 'vue'
import { showToast } from 'vant'

const reduce = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

// ---------- 觸覺 ----------
const PATTERN = { light: 8, medium: 16, success: [12, 70, 24], warning: [30, 50, 30] }
let iosLabel = null
function iosTick() {
  if (!iosLabel) {
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    input.id = 'pl-haptic'
    input.tabIndex = -1
    input.setAttribute('aria-hidden', 'true')
    iosLabel = document.createElement('label')
    iosLabel.htmlFor = 'pl-haptic'
    iosLabel.setAttribute('aria-hidden', 'true')
    iosLabel.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;left:-9px;top:-9px'
    iosLabel.appendChild(input)
    document.body.appendChild(iosLabel)
  }
  iosLabel.click()
}
const isIOS = typeof navigator !== 'undefined' && /iP(hone|ad|od)/.test(navigator.userAgent)

/** 觸覺回饋。kind：light（一般按鈕）、medium、success（完成）、warning（被擋下） */
export function haptic(kind = 'light') {
  try {
    if (navigator.vibrate) { navigator.vibrate(PATTERN[kind] ?? 8); return }
    if (isIOS) {
      iosTick()
      if (kind === 'success' || kind === 'warning') setTimeout(iosTick, 90)
    }
  } catch { /* 不支援就算了 */ }
}

// ---------- 按下的漣漪與輕震 ----------
function ripple(e) {
  const el = e.target.closest?.('.van-button:not(.van-button--disabled):not(.van-button--loading), .pl-ripple')
  if (!el) return
  if (el.matches('.van-button--primary, .van-button--success, .van-button--danger, .van-button--warning, [data-haptic]')) haptic('light')
  if (reduce()) return
  const r = el.getBoundingClientRect()
  const size = Math.max(r.width, r.height) * 2.2
  const dot = document.createElement('span')
  dot.className = 'pl-ripple-dot'
  dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`
  el.appendChild(dot)
  dot.addEventListener('animationend', () => dot.remove(), { once: true })
  setTimeout(() => dot.remove(), 900)
}

export function initFeedback() {
  // iOS Safari 預設不觸發 :active，掛一個空的 touchstart 就會
  document.addEventListener('touchstart', () => {}, { passive: true })
  document.addEventListener('pointerdown', ripple, { passive: true })
}

// ---------- 成功慶祝 ----------
export const celebration = reactive({ show: false, seq: 0, icon: 'check', title: '', sub: '', tone: 'green' })
let hideTimer
/**
 * 重要動作完成的全畫面回饋（約 1.8 秒自動消失，點一下也會關）。
 * icon：check | paw | scissors；tone：green | amber
 */
export function celebrate({ title, sub = '', icon = 'check', tone = 'green', duration = 1900 }) {
  Object.assign(celebration, { show: true, seq: celebration.seq + 1, title, sub, icon, tone })
  haptic(tone === 'amber' ? 'warning' : 'success')
  clearTimeout(hideTimer)
  hideTimer = setTimeout(() => { celebration.show = false }, reduce() ? Math.min(duration, 1400) : duration)
}
export function dismissCelebration() { clearTimeout(hideTimer); celebration.show = false }

/** 一般的成功提示：打勾圖示＋輕震 */
export function ok(message) {
  haptic('success')
  showToast({ message, icon: 'success', wordBreak: 'break-word' })
}
