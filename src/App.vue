<script setup>
import { useRoute } from 'vue-router'
import AppTabbar from './components/AppTabbar.vue'
import CelebrateLayer from './components/CelebrateLayer.vue'
import { nav } from './router'

const route = useRoute()
</script>

<template>
  <div class="shell" :class="{ 'has-tab': route.meta.tab }">
    <div v-if="nav.loading" class="pl-topbar" aria-hidden="true" />
    <!-- 換頁動畫：前進從右滑入、返回從左、分頁之間淡入（樣式在 style.css 的 .pl-fwd／.pl-back／.pl-fade） -->
    <router-view v-slot="{ Component }">
      <Transition :name="nav.transition" mode="out-in">
        <div :key="route.path" class="pl-page"><component :is="Component" /></div>
      </Transition>
    </router-view>
    <AppTabbar v-if="route.meta.tab" />
    <CelebrateLayer />
  </div>
</template>

<style>
.shell { min-height: 100%; box-sizing: border-box; }
.shell.has-tab { --pl-tabbar-h: calc(58px + env(safe-area-inset-bottom)); padding-bottom: var(--pl-tabbar-h); }
</style>
