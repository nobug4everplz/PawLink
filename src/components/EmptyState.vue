<script setup>
// 空狀態：插圖（emoji 在柔和的圓裡輕輕浮動）＋說明＋選填的行動按鈕（預設插槽）
defineProps({ icon: { type: String, default: '🐾' }, title: String, description: String, tone: { type: String, default: 'green' } })
</script>

<template>
  <div class="empty" :class="tone">
    <div class="art" aria-hidden="true">
      <span class="blob" /><span class="emo">{{ icon }}</span>
    </div>
    <b v-if="title" class="t">{{ title }}</b>
    <p v-if="description" class="d">{{ description }}</p>
    <div v-if="$slots.default" class="act"><slot /></div>
  </div>
</template>

<style scoped>
.empty { padding: 44px 32px 28px; text-align: center; animation: pl-rise .4s ease-out both; }
.art { position: relative; width: 112px; height: 112px; margin: 0 auto 16px; display: flex; align-items: center; justify-content: center; }
.blob { position: absolute; inset: 0; border-radius: 46% 54% 52% 48% / 52% 46% 54% 48%; background: linear-gradient(140deg, var(--pl-green-soft), #f3ecd6); }
.amber .blob { background: linear-gradient(140deg, var(--pl-amber-soft), #f6efe0); }
.emo { position: relative; font-size: 50px; line-height: 1; animation: pl-float 3.2s ease-in-out infinite; }
.t { display: block; font-size: 17px; color: var(--pl-ink); margin-bottom: 6px; }
.d { margin: 0 auto; max-width: 300px; font-size: 14px; line-height: 1.7; color: var(--pl-sub); }
.act { margin-top: 18px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
.act :deep(p) { margin: 0; color: var(--pl-muted); font-size: 13px; line-height: 1.6; }
@keyframes pl-float { 0%, 100% { transform: translateY(0) rotate(-3deg); } 50% { transform: translateY(-6px) rotate(3deg); } }
</style>
