<script setup>
// 重要動作（已餵食、已結紮）完成時的慶祝畫面：打勾圓圈畫出來、腳印往外散開。由 lib/feedback.js 的 celebrate() 叫出來
import { celebration, dismissCelebration } from '../lib/feedback'

// 八個往外飛的小腳印：角度與距離固定，看起來散得自然
const BURST = [0, 45, 90, 135, 180, 225, 270, 315].map((deg, i) => ({ deg: deg + (i % 2 ? 12 : -8), dist: i % 2 ? 88 : 108, delay: (i % 3) * 30, size: i % 2 ? 14 : 18 }))
</script>

<template>
  <Transition name="pl-cele">
    <div v-if="celebration.show" :key="celebration.seq" class="cele" :class="celebration.tone" role="status" aria-live="polite" @click="dismissCelebration">
      <div class="card">
        <div class="badge">
          <i v-for="(b, i) in BURST" :key="i" class="bit" :style="{ '--deg': b.deg + 'deg', '--dist': b.dist + 'px', '--delay': b.delay + 'ms', '--s': b.size + 'px' }" aria-hidden="true">
            <svg viewBox="0 0 24 24"><ellipse cx="5" cy="10.5" rx="2.3" ry="3"/><ellipse cx="9.6" cy="5.6" rx="2.3" ry="3.1"/><ellipse cx="14.4" cy="5.6" rx="2.3" ry="3.1"/><ellipse cx="19" cy="10.5" rx="2.3" ry="3"/><path d="M12 11.2c-3.2 0-6 3.3-6 6 0 1.9 1.5 2.8 3.1 2.8 1.2 0 1.9-.6 2.9-.6s1.7.6 2.9.6c1.6 0 3.1-.9 3.1-2.8 0-2.7-2.8-6-6-6z"/></svg>
          </i>
          <span class="ring" aria-hidden="true" />
          <svg class="circle" viewBox="0 0 88 88" aria-hidden="true">
            <circle class="bg" cx="44" cy="44" r="40" />
            <path v-if="celebration.icon === 'check'" class="mark" d="M27 45 l11 11 l23 -24" />
            <g v-else-if="celebration.icon === 'paw'" class="glyph"><g transform="translate(20 21) scale(2)"><ellipse cx="5" cy="10.5" rx="2.3" ry="3"/><ellipse cx="9.6" cy="5.6" rx="2.3" ry="3.1"/><ellipse cx="14.4" cy="5.6" rx="2.3" ry="3.1"/><ellipse cx="19" cy="10.5" rx="2.3" ry="3"/><path d="M12 11.2c-3.2 0-6 3.3-6 6 0 1.9 1.5 2.8 3.1 2.8 1.2 0 1.9-.6 2.9-.6s1.7.6 2.9.6c1.6 0 3.1-.9 3.1-2.8 0-2.7-2.8-6-6-6z"/></g></g>
            <path v-else class="mark" d="M27 45 l11 11 l23 -24" />
          </svg>
        </div>
        <b class="title">{{ celebration.title }}</b>
        <p v-if="celebration.sub" class="sub">{{ celebration.sub }}</p>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.cele { position: fixed; inset: 0; z-index: 3000; display: flex; align-items: center; justify-content: center; padding: 24px; background: rgba(31, 42, 36, .28); -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px); --c: var(--pl-green); --soft: var(--pl-green-soft); }
.cele.amber { --c: var(--pl-amber); --soft: var(--pl-amber-soft); }
.card { width: min(300px, 100%); box-sizing: border-box; padding: 30px 22px 24px; border-radius: 26px; background: #fff; box-shadow: 0 18px 50px rgba(31, 42, 36, .25); text-align: center; animation: pl-card-in .46s var(--pl-spring) both; }
.badge { position: relative; width: 96px; height: 96px; margin: 0 auto 14px; }
.circle { position: relative; width: 96px; height: 96px; display: block; }
.circle .bg { fill: var(--c); transform-origin: center; animation: pl-badge-in .5s var(--pl-spring) .05s both; }
.circle .mark { fill: none; stroke: #fff; stroke-width: 7; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 60; stroke-dashoffset: 60; animation: pl-draw .38s ease-out .32s forwards; }
.circle .glyph { fill: #fff; transform-origin: 44px 44px; animation: pl-badge-in .5s var(--pl-spring) .25s both; }
.ring { position: absolute; inset: 0; border-radius: 50%; border: 3px solid var(--c); opacity: 0; animation: pl-ring .8s ease-out .2s; }
.bit { position: absolute; left: 50%; top: 50%; width: var(--s); height: var(--s); margin: calc(var(--s) / -2) 0 0 calc(var(--s) / -2); opacity: 0; animation: pl-burst .9s cubic-bezier(.15, .7, .3, 1) calc(.28s + var(--delay)) both; }
.bit svg { width: 100%; height: 100%; fill: var(--c); display: block; }
.title { display: block; font-size: 21px; line-height: 1.35; color: var(--pl-ink); animation: pl-rise-in .4s ease-out .2s both; }
.sub { margin: 6px 0 0; font-size: 14px; line-height: 1.6; color: var(--pl-sub); animation: pl-rise-in .4s ease-out .28s both; }

@keyframes pl-card-in { from { opacity: 0; transform: scale(.86) translateY(10px); } }
@keyframes pl-badge-in { from { transform: scale(0); } }
@keyframes pl-draw { to { stroke-dashoffset: 0; } }
@keyframes pl-ring { 0% { opacity: .6; transform: scale(.9); } 100% { opacity: 0; transform: scale(1.7); } }
@keyframes pl-burst {
  0% { opacity: 0; transform: rotate(var(--deg)) translateY(0) rotate(calc(-1 * var(--deg))) scale(.4); }
  25% { opacity: 1; }
  100% { opacity: 0; transform: rotate(var(--deg)) translateY(calc(-1 * var(--dist))) rotate(calc(-1 * var(--deg))) scale(1); }
}
@keyframes pl-rise-in { from { opacity: 0; transform: translateY(6px); } }

.pl-cele-enter-active { transition: opacity .2s ease-out; }
.pl-cele-leave-active { transition: opacity .22s ease-in; }
.pl-cele-leave-active .card { transition: transform .22s ease-in; transform: scale(.94); }
.pl-cele-enter-from, .pl-cele-leave-to { opacity: 0; }

@media (prefers-reduced-motion: reduce) {
  .bit, .ring { display: none; }
  .circle .mark { stroke-dashoffset: 0; animation: none; }
}
</style>
