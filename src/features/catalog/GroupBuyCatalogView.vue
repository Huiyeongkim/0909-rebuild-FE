<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { getGroupBuy, productImageUrl, requestMessage, searchGroupBuys } from '../../api'
import type { GroupBuy, GroupBuyPage, GroupBuyPhase } from '../../types'
import CheckoutPanel from './CheckoutPanel.vue'
import GroupBuyOffer from './GroupBuyOffer.vue'

const props = defineProps<{ canPurchase: boolean; groupBuyId?: number }>()
const emit = defineEmits<{
  'login-required': []; 'session-expired': []; 'open-group-buy': [id: number]; 'show-list': []
}>()
const keyword = ref('')
const appliedKeyword = ref('')
const phase = ref<GroupBuyPhase | undefined>()
const filters: { value: GroupBuyPhase | undefined; label: string }[] = [
  { value: undefined, label: '전체' }, { value: 'ONGOING', label: '진행 중' },
  { value: 'UPCOMING', label: '시작 전' }, { value: 'CLOSED', label: '마감' },
]
const filterLabel = computed(() => filters.find((item) => item.value === phase.value)!.label)
const requestedPage = ref(0)
let request = 0
const page = ref<GroupBuyPage | null>(null)
const selected = ref<GroupBuy | null>(null)
const loading = ref(false)
const error = ref('')
const purchaseCompleted = ref(false)
const failedImageIds = ref(new Set<number>())
const progressQuantity = computed(() => selected.value?.finalPaidQuantity ?? selected.value?.paidQuantity ?? 0)
const progressPercent = computed(() => selected.value && selected.value.targetQuantity > 0
  ? Math.round(progressQuantity.value / selected.value.targetQuantity * 100) : 0)
const progressLabel = computed(() => selected.value?.finalPaidQuantity != null ? '성립 판정 당시 수량' : '결제 완료 수량')
const detailNotice = computed(() => {
  const item = selected.value
  if (!item) return ''
  if (item.status === 'SCHEDULED') return '아직 모집이 시작되지 않았습니다. 모집 시작 후 참여할 수 있어요.'
  if (item.status === 'SUCCEEDED') return '모집이 종료된 공동구매입니다.'
  if (item.status === 'FAILED') return '목표 수량에 도달하지 못해 종료되었습니다.'
  if (item.status === 'CLOSING') return '남은 결제 대기 주문을 확인한 뒤 성공 여부가 확정됩니다.'
  if (item.status === 'OPEN' && Date.now() >= new Date(item.endsAt).getTime()) return '모집 기간이 종료되었습니다. 마감 결과를 확인하고 있습니다.'
  if (item.status === 'OPEN' && item.availableQuantity === 0) return '현재 구매 가능한 수량이 없습니다.'
  return ''
})

function formatDeadline(value: string): string {
  const date = new Date(value)
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function markImageFailed(id: number) {
  failedImageIds.value = new Set([...failedImageIds.value, id])
}

async function search(pageNumber = 0) {
  const current = ++request
  requestedPage.value = pageNumber
  page.value = null
  loading.value = true
  error.value = ''
  selected.value = null
  try {
    const result = await searchGroupBuys(appliedKeyword.value, pageNumber, undefined, phase.value)
    if (current === request) page.value = result
  } catch (cause) {
    if (current === request) error.value = requestMessage(cause)
  } finally {
    if (current === request) loading.value = false
  }
}

function changeFilter(value: GroupBuyPhase | undefined) {
  if (phase.value === value) return
  phase.value = value
  void search()
}

function submitSearch() {
  appliedKeyword.value = keyword.value.trim()
  void search()
}

async function select(id: number) {
  const current = ++request
  purchaseCompleted.value = false
  loading.value = true
  error.value = ''
  selected.value = null
  try {
    const item = await getGroupBuy(id)
    if (current === request && props.groupBuyId === id) selected.value = item
  } catch (cause) {
    if (current === request && props.groupBuyId === id) error.value = requestMessage(cause)
  } finally {
    if (current === request && props.groupBuyId === id) loading.value = false
  }
}

async function refreshSelected() {
  if (!selected.value) return
  const id = selected.value.id
  const current = ++request
  loading.value = true
  error.value = ''
  try {
    const item = await getGroupBuy(id)
    if (current === request && props.groupBuyId === id) selected.value = item
  } catch (cause) {
    if (current === request && props.groupBuyId === id) error.value = requestMessage(cause)
  } finally {
    if (current === request && props.groupBuyId === id) loading.value = false
  }
}

async function onPaid() {
  purchaseCompleted.value = true
  await refreshSelected()
}

function statusText(item: GroupBuy): string {
  if (item.status === 'OPEN' && Date.now() >= new Date(item.endsAt).getTime()) return '마감 확인 중'
  return { DRAFT: '초안', SCHEDULED: '시작 전', OPEN: '모집 중', CLOSING: '마감 처리 중',
    SUCCEEDED: '성공', FAILED: '실패' }[item.status]
}

onMounted(() => {
  if (props.groupBuyId) void select(props.groupBuyId)
  else void search()
})

watch(() => props.groupBuyId, (id) => {
  if (id) void select(id)
  else {
    void search(requestedPage.value)
  }
})
onUnmounted(() => { request++ })
</script>

<template>
  <div class="catalog-view">
    <div v-if="!groupBuyId" class="catalog-toolbar">
      <div>
        <h1>공동구매</h1>
        <p class="muted">상품별 가격과 모집 현황을 확인해 보세요.</p>
      </div>
      <form class="catalog-search" role="search" @submit.prevent="submitSearch">
        <label class="sr-only" for="group-buy-keyword">공동구매 제목 검색</label>
        <div class="catalog-search-row">
          <input id="group-buy-keyword" v-model="keyword" maxlength="120" placeholder="상품명 검색" />
          <button class="button" type="submit" :disabled="loading">검색</button>
        </div>
      </form>
    </div>
    <div v-if="!groupBuyId" class="catalog-status-filters" role="group" aria-label="공동구매 상태">
      <button v-for="filter in filters" :key="filter.label" type="button"
        :aria-pressed="phase === filter.value" @click="changeFilter(filter.value)">{{ filter.label }}</button>
    </div>
    <div v-if="page && !groupBuyId" class="catalog-list-heading">
      <h2>{{ phase ? filterLabel : '전체 상품' }}</h2>
      <span>{{ page.totalElements }}개</span>
    </div>
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <button v-if="error && !groupBuyId" class="button secondary" type="button" @click="search(requestedPage)">다시 불러오기</button>
    <p v-if="loading" class="muted" aria-live="polite">공동구매를 불러오는 중입니다.</p>

    <template v-if="selected">
      <button class="catalog-back" type="button" @click="emit('show-list')">← 목록으로</button>
      <article class="catalog-detail">
        <div class="catalog-detail-image">
          <img v-if="selected.thumbnailUrl && !failedImageIds.has(selected.id)"
            :src="productImageUrl(selected.thumbnailUrl)" :alt="`${selected.productName} 대표 이미지`"
            @error="markImageFailed(selected.id)" />
          <span v-else class="catalog-image-fallback">이미지 준비 중</span>
        </div>
        <div class="catalog-detail-info">
          <div class="catalog-detail-meta">
            <span class="catalog-detail-category">{{ selected.category }}</span>
            <span class="catalog-detail-status">
              <span v-if="selected.status === 'SUCCEEDED'" aria-hidden="true">✓</span>
              {{ selected.status === 'SUCCEEDED' ? '공구 성공' : statusText(selected) }}
            </span>
          </div>
          <h1 class="catalog-detail-title">{{ selected.productName }}</h1>
          <p class="catalog-detail-campaign">{{ selected.title }}</p>
          <GroupBuyOffer :group-buy="selected" />

          <section class="catalog-detail-progress" aria-labelledby="detail-progress-label">
            <div class="catalog-detail-progress-heading">
              <h2 id="detail-progress-label">목표 달성률</h2>
              <strong>{{ progressPercent.toLocaleString() }}%</strong>
            </div>
            <div class="catalog-detail-progress-track" role="progressbar" aria-label="목표 수량 달성률"
              :aria-valuenow="Math.min(100, progressPercent)" :aria-valuemin="0" :aria-valuemax="100"
              :aria-valuetext="`${progressLabel} ${progressQuantity}개, 목표 ${selected.targetQuantity}개, 달성률 ${progressPercent}%`">
              <span :style="{ width: `${Math.min(100, progressPercent)}%` }"></span>
            </div>
            <div class="catalog-detail-progress-caption">
              <span>{{ selected.finalPaidQuantity !== null ? '성립 수량' : '결제 완료' }} {{ progressQuantity.toLocaleString() }}개 / 목표 {{ selected.targetQuantity.toLocaleString() }}개</span>
              <span>최대 {{ selected.maxQuantity.toLocaleString() }}개</span>
            </div>
          </section>

          <dl class="catalog-detail-facts">
            <div><dt>현재 결제 수량</dt><dd>{{ selected.paidQuantity.toLocaleString() }}개</dd></div>
            <div v-if="selected.status === 'OPEN' && selected.availableQuantity !== undefined">
              <dt>현재 구매 가능</dt><dd>{{ selected.availableQuantity.toLocaleString() }}개</dd>
            </div>
            <div v-if="selected.status === 'SCHEDULED'"><dt>모집 시작</dt><dd><time :datetime="selected.startsAt">{{ formatDeadline(selected.startsAt) }}</time></dd></div>
            <div><dt>모집 마감</dt><dd><time :datetime="selected.endsAt">{{ formatDeadline(selected.endsAt) }}</time></dd></div>
          </dl>
          <p v-if="detailNotice" class="catalog-detail-notice" role="status">{{ detailNotice }}</p>
          <div class="catalog-detail-actions">
            <button v-if="selected.status === 'SCHEDULED'" class="button" type="button" disabled>시작 전</button>
            <button class="button secondary" type="button" :disabled="loading"
              @click="refreshSelected">모집 상태 새로고침</button>
          </div>
        </div>
        <div v-if="selected.detailImageUrls.length" class="catalog-detail-images">
          <img v-for="(url, index) in selected.detailImageUrls" :key="url"
            :src="productImageUrl(url)" :alt="`${selected.productName} 상세 이미지 ${index + 1}`" />
        </div>
      </article>
      <p v-if="purchaseCompleted && selected.availableQuantity === 0" class="notice success" role="status">
        결제가 완료되었습니다. 내 주문에서 주문 내역을 확인할 수 있습니다.
      </p>
      <CheckoutPanel v-if="canPurchase && selected.status === 'OPEN' && selected.availableQuantity !== 0
        && Date.now() < new Date(selected.endsAt).getTime()" :key="selected.id"
        :group-buy="selected" @paid="onPaid" @session-expired="emit('session-expired')" />
      <div v-else-if="!canPurchase && selected.status === 'OPEN' && selected.availableQuantity !== 0
        && Date.now() < new Date(selected.endsAt).getTime()" class="catalog-login-hint">
        <p>참여하려면 로그인이 필요합니다.</p>
        <button class="button" type="button" @click="emit('login-required')">로그인</button>
      </div>
    </template>

    <template v-else-if="page && !groupBuyId && !error">
      <p v-if="page.content.length === 0" class="empty-state">{{ appliedKeyword ? '선택한 상태에 맞는 검색 결과가 없습니다. 다른 검색어로 찾아보세요.' : phase ? `${filterLabel} 공동구매가 없습니다.` : '아직 공개된 공동구매가 없습니다.' }}</p>
      <ul v-else class="catalog-grid">
        <li v-for="item in page.content" :key="item.id">
          <button class="catalog-card" type="button" :disabled="loading" @click="emit('open-group-buy', item.id)">
            <span class="catalog-card-image">
              <img v-if="item.thumbnailUrl && !failedImageIds.has(item.id)"
                :src="productImageUrl(item.thumbnailUrl)" :alt="`${item.productName} 대표 이미지`"
                @error="markImageFailed(item.id)" />
              <span v-else class="catalog-image-fallback">이미지 준비 중</span>
            </span>
            <span class="catalog-card-content">
              <span class="catalog-card-meta">{{ item.category }} · {{ statusText(item) }}</span>
              <strong>{{ item.title }}</strong>
              <span class="catalog-price">{{ item.unitPrice.toLocaleString() }}원</span>
              <span class="catalog-progress"><span :style="{ width: `${Math.min(100, (item.finalPaidQuantity ?? item.paidQuantity) / item.targetQuantity * 100)}%` }"></span></span>
              <span class="catalog-progress-label">{{ item.finalPaidQuantity ?? item.paidQuantity }}개 참여 · 목표 {{ item.targetQuantity }}개</span>
            </span>
          </button>
        </li>
      </ul>
      <div v-if="page.totalPages > 1" class="catalog-pagination">
        <button class="button secondary" type="button" :disabled="loading || page.number === 0"
          @click="search(page.number - 1)">이전</button>
        <span>{{ page.number + 1 }} / {{ page.totalPages }}</span>
        <button class="button secondary" type="button" :disabled="loading || page.number + 1 >= page.totalPages"
          @click="search(page.number + 1)">다음</button>
      </div>
    </template>
  </div>
</template>
