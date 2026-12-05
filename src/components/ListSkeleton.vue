<script setup>
// 清單載入中的骨架：跟卡片清單同樣的形狀，資料到了再換成真的內容，畫面不會先空白再跳出來
defineProps({ rows: { type: Number, default: 4 }, avatar: Boolean, inset: { type: Boolean, default: true } })
</script>

<template>
  <div class="sk" :class="{ inset }" aria-busy="true" aria-label="載入中">
    <div v-for="i in rows" :key="i" class="row" :style="{ '--d': (i - 1) * 90 + 'ms' }">
      <i v-if="avatar" class="pl-shimmer ava" />
      <div class="lines">
        <i class="pl-shimmer l1" :style="{ width: 46 + ((i * 17) % 30) + '%' }" />
        <i class="pl-shimmer l2" :style="{ width: 70 + ((i * 11) % 22) + '%' }" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.sk { margin-top: 12px; background: var(--pl-card); }
.sk.inset { margin: 12px 16px 0; border-radius: var(--pl-radius); box-shadow: var(--pl-shadow); overflow: hidden; }
.row { display: flex; align-items: center; gap: 12px; padding: 15px 16px; animation: pl-rise .35s ease-out var(--d) both; }
.row + .row { border-top: 1px solid var(--pl-line); }
.ava { flex: none; width: 40px; height: 40px; border-radius: 50%; }
.lines { flex: 1; display: flex; flex-direction: column; gap: 9px; }
.l1 { height: 14px; border-radius: 7px; }
.l2 { height: 11px; border-radius: 6px; }
</style>
