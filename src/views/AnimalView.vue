<script setup>
import { ref, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showConfirmDialog } from 'vant'
import { auth, isAdmin } from '../lib/auth'
import { getAnimal, updateTnrStage, canEditAnimal, uploadAnimalPhoto, photoUrl, reportSighting, getAnimalSightings, SIGHTING_CONDITION, getTnrTasks, openTnrCase, getAdoptions, registerAdoption, ADOPTION_STATUS } from '../lib/api'
import TnrSteps from '../components/TnrSteps.vue'
import { compressImage } from '../lib/image'
import { celebrate, ok, haptic } from '../lib/feedback'

const route = useRoute(), router = useRouter()
const a = ref(null), canEdit = ref(false), saving = ref(false)
const STAGES = ['未結紮', '誘捕中', '已手術', '術後照護', '已原地回置']
const STAGE_HINT = ['還沒開始安排', '已安排誘捕', '手術完成，起算為已結紮', '手術後觀察恢復中', '已放回原本的地方']
const SEX = { male: '公', female: '母', unknown: '未知' }
const SPECIES = { cat: '貓', dog: '狗', other: '其他' }
const STATUS = { missing: ['失蹤中', 'warning'], deceased: ['已過世', 'default'], adopted: ['已送養', 'primary'] }
// TNR 接力（FR-5.2）。tnr 是 null 表示資料庫還沒有這個功能
const tnr = ref(null)
async function startRelay() {
  try { await showConfirmDialog({ title: '發起 TNR 接力', message: `把「${a.value.name}」的誘捕、送醫、術後照顧、放回分成四個任務，讓大家分別認領。` }) } catch { return }
  try { await openTnrCase(a.value.id); ok('已發起，等大家認領'); await load() } catch (e) { showToast(e.message) }
}
// 領養陪伴（FR-5.4）。adoption 是 undefined 表示資料庫還沒有這個功能，null 表示還沒有人登記
const adoption = ref(undefined), showAdopt = ref(false), adoptedOn = ref(''), adoptNote = ref(''), adopting = ref(false)
const todayTw = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date())
function openAdopt() { adoptedOn.value = todayTw(); adoptNote.value = ''; showAdopt.value = true }
async function sendAdopt() {
  adopting.value = true
  try {
    await registerAdoption(a.value.id, adoptedOn.value, adoptNote.value.trim())
    showAdopt.value = false
    await load()
    ok(adoption.value?.status === 'active' ? '已登記，第 7、30、90 天會請你回報近況' : '已登記，等照顧者確認')
  } catch (e) { showToast(e.message) } finally { adopting.value = false }
}
// 哨兵（FR-4.2）：回報目擊。sightings 是 null 表示資料庫還沒有這個功能，整區不顯示
const sightings = ref(null), showSight = ref(false), cond = ref('normal'), note = ref(''), sending = ref(false)
const ago = (t) => {
  const h = Math.floor((Date.now() - new Date(t).getTime()) / 3600000)
  return h < 1 ? '不到 1 小時前' : h < 24 ? `${h} 小時前` : `${Math.floor(h / 24)} 天前`
}
const when = (t) => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
async function sendSighting() {
  sending.value = true
  try {
    const r = await reportSighting(a.value.id, cond.value, note.value.trim())
    showSight.value = false; cond.value = 'normal'; note.value = ''
    ok(r?.alert_id ? '已回報，並通知照顧者留意牠的健康' : r?.missing_resolved ? '已回報，失蹤提醒已解除' : '已回報，謝謝你')
    await load()
  } catch (e) { showToast(e.message) } finally { sending.value = false }
}

async function load() {
  try {
    a.value = await getAnimal(route.params.id)
    canEdit.value = await canEditAnimal(a.value, auth.user, isAdmin())
    sightings.value = auth.user ? await getAnimalSightings(a.value.id) : null
    tnr.value = auth.user ? await getTnrTasks(a.value.id) : null
    const ad = auth.user ? await getAdoptions(a.value.id) : null
    adoption.value = ad === null ? undefined : ad[0] || null
  } catch (e) { showToast(e.message) }
}
onMounted(load)
watch(() => [auth.user?.id, auth.profile?.role], () => { if (a.value) load() })

async function setStage(stage) {
  if (!canEdit.value || saving.value || stage === a.value.tnr_stage) return
  try { await showConfirmDialog({ title: '更新結紮進度', message: `把「${a.value.name}」的進度改為「${STAGES[stage - 1]}」？` }) } catch { return }
  saving.value = true
  const wasSterilized = a.value.is_sterilized
  try {
    await updateTnrStage(a.value.id, stage)
    await load()
    if (a.value.is_sterilized && !wasSterilized) celebrate({ icon: 'check', title: `「${a.value.name}」已結紮`, sub: '謝謝你，牠不會再有流浪的下一代了' })
    else ok(`已更新為「${STAGES[stage - 1]}」`)
  } catch (e) { haptic('warning'); showToast('無法更新：' + e.message) } finally { saving.value = false }
}
async function addPhoto(it) {
  try { await uploadAnimalPhoto(a.value.id, await compressImage(it.file)); await load(); ok('已新增照片') } catch (e) { showToast(e.message) }
}
</script>

<template>
  <van-nav-bar title="動物身分檔" left-arrow @click-left="router.back()" />
  <div v-if="!a" class="wrap" aria-busy="true" aria-label="載入中">
    <i class="pl-shimmer sk-photo" />
    <i class="pl-shimmer sk-name" />
    <i class="pl-shimmer sk-tag" />
    <i class="pl-shimmer sk-card" />
    <i class="pl-shimmer sk-list" />
  </div>
  <div v-else class="wrap">
    <van-swipe v-if="a.animal_photos.length" class="photos" :autoplay="0">
      <van-swipe-item v-for="p in a.animal_photos" :key="p.id"><img :src="photoUrl(p.storage_path)" :alt="`${a.name} 的照片`" /></van-swipe-item>
    </van-swipe>
    <div v-else class="nophoto"><span>{{ a.species === 'dog' ? '🐶' : a.species === 'cat' ? '🐱' : '🐾' }}</span><small>還沒有照片</small></div>
    <div class="head">
      <h2>{{ a.name }}</h2>
      <div class="chips">
        <van-tag size="large">{{ SPECIES[a.species] }}・{{ SEX[a.sex] }}</van-tag>
        <van-tag v-if="a.ear_tipped" size="large">剪耳</van-tag>
        <van-tag v-if="STATUS[a.status]" :type="STATUS[a.status][1]" size="large">{{ STATUS[a.status][0] }}</van-tag>
      </div>
    </div>
    <!-- 已結紮標記：一眼看得出結紮了沒，可編輯的人能直接推到下一階段 -->
    <div class="ster-card" :class="a.is_sterilized ? 'ok' : 'no'" data-test="ster-card">
      <span :key="a.is_sterilized" class="big pl-pop" aria-hidden="true"><van-icon :name="a.is_sterilized ? 'success' : 'clock-o'" /></span>
      <div class="txt">
        <b :key="a.is_sterilized" class="pl-pop">{{ a.is_sterilized ? '已結紮' : '尚未結紮' }}</b>
        <span>目前階段：{{ STAGES[a.tnr_stage - 1] }}（{{ a.tnr_stage }}/5）</span>
      </div>
      <van-button v-if="canEdit && a.tnr_stage < 5" size="small" round type="primary" :loading="saving" data-test="next-stage" @click="setStage(a.tnr_stage + 1)">標記「{{ STAGES[a.tnr_stage] }}」</van-button>
    </div>
    <van-cell-group inset>
      <van-cell v-if="a.coat" title="毛色" :value="a.coat" />
      <van-cell v-if="a.features" title="特徵" :label="a.features" />
      <van-cell v-if="a.last_seen_at" title="最後出現" :value="ago(a.last_seen_at)" />
    </van-cell-group>
    <template v-if="sightings">
      <div class="sight-head">
        <h4>目擊紀錄</h4>
        <van-button round size="small" type="primary" icon="eye-o" @click="showSight = true">回報目擊</van-button>
      </div>
      <van-cell-group v-if="sightings.length" inset>
        <van-cell v-for="g in sightings" :key="g.id" :title="when(g.seen_at)" :label="[g.spot_name, g.reporter_name, g.note].filter(Boolean).join('・')">
          <template #value><van-tag :type="g.condition === 'normal' ? 'success' : 'danger'" plain>{{ SIGHTING_CONDITION[g.condition] }}</van-tag></template>
        </van-cell>
      </van-cell-group>
      <p class="tip">看到牠就回報一下。太久沒人看到，或有人回報受傷，系統會提醒照顧者。</p>
    </template>
    <h4 class="sec">結紮（TNR）進度</h4>
    <van-cell-group inset class="stages">
      <van-cell v-for="(s, i) in STAGES" :key="s" :title="s" :label="STAGE_HINT[i]" :clickable="canEdit && i + 1 !== a.tnr_stage" :class="{ done: i + 1 < a.tnr_stage, now: i + 1 === a.tnr_stage }" @click="setStage(i + 1)">
        <template #icon><span class="dot"><van-icon v-if="i + 1 < a.tnr_stage" name="success" /><template v-else>{{ i + 1 }}</template></span></template>
        <template #value><span v-if="i + 1 === a.tnr_stage" class="cur">目前</span><span v-else-if="canEdit" class="set" :class="{ back: i + 1 < a.tnr_stage }">{{ i + 1 < a.tnr_stage ? '改回這裡' : '設為此階段' }}</span></template>
      </van-cell>
    </van-cell-group>
    <p v-if="canEdit" class="tip">點任一階段即可更新；「已手術」起會自動標記已結紮。每隻動物一天只能改一次，改之前請先確認。</p>
    <p v-else-if="auth.user" class="tip">只有建立者或該餵食點的照顧者可以更新進度。到餵食點面板按「成為照顧者」即可。</p>
    <p v-else class="tip">登入後，建立者或照顧者可以更新進度。</p>
    <template v-if="tnr">
      <div class="sight-head">
        <h4>TNR 接力</h4>
        <van-button v-if="canEdit && a.tnr_stage < 5 && !(tnr.length && tnr[0].case_status === 'open')" round size="small" type="primary" icon="exchange" @click="startRelay">發起接力</van-button>
      </div>
      <TnrSteps v-if="tnr.length" :tasks="tnr" @changed="load" />
      <p v-else class="tip">還沒有人發起。發起後，誘捕、送醫、術後照顧、放回可以由不同的人認領，每完成一步，上面的結紮進度會自動更新。</p>
    </template>
    <template v-if="adoption !== undefined && (adoption || a.status !== 'deceased')">
      <div class="sight-head">
        <h4>領養陪伴</h4>
        <van-button v-if="!adoption" round size="small" type="primary" icon="like-o" @click="openAdopt">我領養了牠</van-button>
      </div>
      <van-cell-group v-if="adoption" inset>
        <van-cell :title="`${adoption.adopter_name || '會員'} 領養`" :label="`${adoption.adopted_on} 起${adoption.buddy_name ? '・陪伴者 ' + adoption.buddy_name : ''}`"
                  :is-link="adoption.my_role !== 'viewer'" @click="adoption.my_role !== 'viewer' && router.push({ name: 'adoptions' })">
          <template #value><van-tag :type="ADOPTION_STATUS[adoption.status][1]">{{ ADOPTION_STATUS[adoption.status][0] }}</van-tag></template>
        </van-cell>
      </van-cell-group>
      <p v-if="!adoption" class="tip">把牠帶回家了嗎？登記後由照顧者確認，之後第 7、30、90 天會請你回報牠的近況。</p>
      <p v-else-if="adoption.my_role === 'caretaker' && adoption.status === 'pending'" class="tip">這筆登記在等你確認，點上面那一列處理。</p>
    </template>
    <van-uploader v-if="canEdit" :after-read="addPhoto" class="up">
      <van-button size="small" round plain icon="photograph">新增照片</van-button>
    </van-uploader>
  </div>
  <van-popup v-model:show="showAdopt" position="bottom" round closeable>
    <div v-if="a" class="sheet">
      <h4>我領養了「{{ a.name }}」</h4>
      <van-field v-model="adoptedOn" type="date" label="領養日期" :max="todayTw()" class="note" />
      <van-field v-model="adoptNote" type="textarea" rows="2" maxlength="200" show-word-limit class="note" style="margin-top:10px" placeholder="備註（選填），例：已帶去醫院做過健檢" />
      <van-button block round type="primary" :loading="adopting" style="margin-top:14px" @click="sendAdopt">登記領養</van-button>
      <p class="tip" style="margin:10px 0 0">登記後這隻動物會標成「已送養」，不再出現在失蹤提醒裡。</p>
    </div>
  </van-popup>
  <van-popup v-model:show="showSight" position="bottom" round closeable>
    <div v-if="a" class="sheet">
      <h4>我看到「{{ a.name }}」了</h4>
      <van-radio-group v-model="cond" class="conds">
        <van-radio v-for="(label, k) in SIGHTING_CONDITION" :key="k" :name="k">{{ label }}</van-radio>
      </van-radio-group>
      <van-field v-model="note" type="textarea" rows="2" maxlength="200" show-word-limit class="note" placeholder="備註（選填），例：左後腳不敢著地" />
      <van-button block round type="primary" :loading="sending" style="margin-top:14px" @click="sendSighting">送出</van-button>
      <p v-if="cond !== 'normal'" class="tip" style="margin:10px 0 0">送出後會立刻通知這隻動物的照顧者。</p>
    </div>
  </van-popup>
</template>

<style scoped>
.wrap { padding-bottom: 40px; max-width: 720px; margin: 0 auto; }
.photos { margin: 4px 16px 0; border-radius: 20px; overflow: hidden; box-shadow: var(--pl-shadow); }
.photos img { display: block; width: 100%; height: 260px; object-fit: cover; }
.nophoto { margin: 4px 16px 0; height: 132px; border-radius: 20px; background: linear-gradient(135deg, #e6f3ec, #f3ecd6); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; }
.nophoto span { font-size: 52px; line-height: 1.1; }
.nophoto small { color: var(--pl-sub); font-size: 12px; }
.head { padding: 16px 20px 0; }
.head h2 { margin: 0 0 8px; font-size: 26px; line-height: 1.2; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }

.ster-card { display: flex; align-items: center; gap: 12px; margin: 14px 16px 16px; padding: 14px; border-radius: 18px; transition: background-color .45s var(--pl-ease), color .45s, box-shadow .45s; }
.sk-photo { margin: 4px 16px 0; height: 132px; border-radius: 20px; }
.sk-name { margin: 18px 20px 0; height: 28px; width: 34%; border-radius: 9px; }
.sk-tag { margin: 10px 20px 0; height: 22px; width: 22%; border-radius: 8px; }
.sk-card { margin: 16px 16px 0; height: 72px; border-radius: 18px; }
.sk-list { margin: 16px 16px 0; height: 110px; border-radius: 16px; }
.ster-card.ok { background: var(--pl-green); color: #fff; box-shadow: 0 4px 14px rgba(31, 132, 89, .3); }
.ster-card.no { background: var(--pl-amber-soft); color: var(--pl-amber-ink); }
.ster-card .big { flex: none; width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 24px; background: rgba(255, 255, 255, .22); }
.ster-card.no .big { background: rgba(227, 155, 0, .22); }
.ster-card .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ster-card b { font-size: 20px; line-height: 1.25; }
.ster-card .txt span { font-size: 13px; opacity: .92; }
.ster-card .van-button { flex: none; }
.ster-card.ok .van-button { background: #fff; color: var(--pl-green-dark); border-color: #fff; box-shadow: none; }

.sec { margin: 22px 20px 0; font-size: 16px; }
.stages { margin-top: 10px; }
.stages :deep(.van-cell) { align-items: center; }
.stages :deep(.van-cell__value) { flex: none; }
.dot { flex: none; width: 26px; height: 26px; margin-right: 12px; border-radius: 50%; background: #eceae2; color: var(--pl-muted); font-size: 13px; font-weight: 700; display: flex; align-items: center; justify-content: center; transition: background-color .35s, color .35s, box-shadow .35s; }
.done .dot { background: var(--pl-green-soft); color: var(--pl-green-dark); }
.now .dot { background: var(--pl-green); color: #fff; box-shadow: 0 0 0 4px var(--pl-green-soft); }
.now { background: #f4faf6; }
.now .dot { animation: pl-pop .45s var(--pl-spring); }
.stages :deep(.van-cell) { transition: background-color .3s; }
.now :deep(.van-cell__title) { font-weight: 700; color: var(--pl-green-dark); }
.cur { background: var(--pl-green); color: #fff; font-size: 12px; font-weight: 700; padding: 2px 9px; border-radius: 10px; }
.set { color: var(--pl-green); font-size: 13px; font-weight: 600; }
.set.back { color: var(--pl-muted); font-weight: 500; }
.tip { margin: 8px 20px; color: var(--pl-muted); font-size: 12px; line-height: 1.6; }
.sight-head { display: flex; align-items: center; justify-content: space-between; margin: 22px 20px 10px; }
.sight-head h4 { margin: 0; font-size: 16px; }
.up { margin: 16px 20px 0; }
.sheet { padding: 22px 16px calc(24px + env(safe-area-inset-bottom)); }
.sheet h4 { margin: 0 32px 14px 0; font-size: 17px; }
.conds { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px; }
.note { background: #f3f1ea; border-radius: 12px; }
</style>
