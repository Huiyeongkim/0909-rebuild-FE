<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { getGroupBuy, productImageUrl, requestMessage, searchGroupBuys } from '../../api'
import type { GroupBuy, GroupBuyPage } from '../../types'
import CheckoutPanel from './CheckoutPanel.vue'

const props = defineProps<{ canPurchase: boolean; groupBuyId?: number }>()
const emit = defineEmits<{
  'login-required': []; 'session-expired': []; 'open-group-buy': [id: number]; 'show-list': []
}>()
const keyword = ref('')
const appliedKeyword = ref('')
const page = ref<GroupBuyPage | null>(null)
const selected = ref<GroupBuy | null>(null)
const loading = ref(false)
const error = ref('')
const purchaseCompleted = ref(false)
const failedImageIds = ref(new Set<number>())

function markImageFailed(id: number) {
  failedImageIds.value = new Set([...failedImageIds.value, id])
}

async function search(pageNumber = 0) {
  loading.value = true
  error.value = ''
  selected.value = null
  try {
    page.value = await searchGroupBuys(appliedKeyword.value, pageNumber)
  } catch (cause) {
    error.value = requestMessage(cause)
  } finally {
    loading.value = false
  }
}

function submitSearch() {
  appliedKeyword.value = keyword.value.trim()
  void search()
}

async function select(id: number) {
  purchaseCompleted.value = false
  loading.value = true
  error.value = ''
  selected.value = null
  try {
    const item = await getGroupBuy(id)
    if (props.groupBuyId === id) selected.value = item
  } catch (cause) {
    if (props.groupBuyId === id) error.value = requestMessage(cause)
  } finally {
    if (props.groupBuyId === id) loading.value = false
  }
}

async function refreshSelected() {
  if (!selected.value) return
  try {
    selected.value = await getGroupBuy(selected.value.id)
  } catch (cause) {
    error.value = requestMessage(cause)
  }
}

async function onPaid() {
  purchaseCompleted.value = true
  await refreshSelected()
}

function statusText(status: GroupBuy['status']): string {
  return { DRAFT: '초안', SCHEDULED: '예약', OPEN: '모집 중', CLOSING: '마감 처리 중',
    SUCCEEDED: '성공', FAILED: '실패' }[status]
}

onMounted(() => {
  if (props.groupBuyId) void select(props.groupBuyId)
  else void search()
})

watch(() => props.groupBuyId, (id) => {
  if (id) void select(id)
  else {
    selected.value = null
    if (!page.value) void search()
  }
})
</script>

<template>
  <div class="catalog-view">
    <div v-if="!selected" class="catalog-toolbar">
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
    <div v-if="page && !selected" class="catalog-list-heading">
      <h2>전체 상품</h2>
      <span>{{ page.totalElements }}개</span>
    </div>
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <p v-if="loading" class="muted" aria-live="polite">공동구매를 불러오는 중입니다.</p>

    <template v-if="selected">
      <button class="catalog-back" type="button" @click="emit('show-list')">← 목록으로</button>
      <article class="panel catalog-detail">
        <div class="catalog-detail-image">
          <img v-if="selected.thumbnailUrl && !failedImageIds.has(selected.id)"
            :src="productImageUrl(selected.thumbnailUrl)" :alt="`${selected.productName} 대표 이미지`"
            @error="markImageFailed(selected.id)" />
          <span v-else class="catalog-image-fallback">이미지 준비 중</span>
        </div>
        <div>
          <span class="catalog-detail-category">{{ selected.category }} · {{ statusText(selected.status) }}</span>
          <h2>{{ selected.title }}</h2>
          <p class="catalog-price">{{ selected.unitPrice.toLocaleString() }}원</p>
          <p>{{ selected.productDescription }}</p>
          <p>결제 완료 {{ selected.paidQuantity }}개 / 목표 {{ selected.targetQuantity }}개 · 최대 {{ selected.maxQuantity }}개</p>
          <p v-if="selected.status === 'OPEN' && selected.availableQuantity !== undefined">
            {{ selected.availableQuantity === 0 ? '현재 구매 가능한 수량이 없습니다.' : `현재 구매 가능 ${selected.availableQuantity}개` }}
          </p>
          <p v-if="selected.finalPaidQuantity !== null">
            성립 판정 당시 {{ selected.finalPaidQuantity }}개 · {{ statusText(selected.status) }}
          </p>
          <p v-if="selected.status === 'CLOSING'" class="muted">
            남은 결제 대기 주문을 확인한 뒤 성공 여부가 확정됩니다.
          </p>
          <p class="muted">모집 마감 {{ new Date(selected.endsAt).toLocaleString('ko-KR') }}</p>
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
      <div v-else-if="!canPurchase && selected.status === 'OPEN' && selected.availableQuantity !== 0" class="catalog-login-hint">
        <p>참여하려면 로그인이 필요합니다.</p>
        <button class="button" type="button" @click="emit('login-required')">로그인</button>
      </div>
      <button class="button secondary refresh-button" type="button" :disabled="loading"
        @click="refreshSelected">모집 상태 새로고침</button>
    </template>

    <template v-else-if="page">
      <p v-if="page.content.length === 0" class="empty-state">{{ appliedKeyword ? '검색 결과가 없습니다. 다른 검색어로 찾아보세요.' : '아직 공개된 공동구매가 없습니다.' }}</p>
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
              <span class="catalog-card-meta">{{ item.category }} · {{ statusText(item.status) }}</span>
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
