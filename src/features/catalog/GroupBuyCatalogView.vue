<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getGroupBuy, productImageUrl, requestMessage, searchGroupBuys } from '../../api'
import type { GroupBuy, GroupBuyPage } from '../../types'
import CheckoutPanel from './CheckoutPanel.vue'

defineProps<{ canPurchase: boolean }>()
const emit = defineEmits<{ 'login-required': []; 'session-expired': [] }>()
const keyword = ref('')
const appliedKeyword = ref('')
const page = ref<GroupBuyPage | null>(null)
const selected = ref<GroupBuy | null>(null)
const loading = ref(false)
const error = ref('')
const unavailableImageIds = ref(new Set<number>())

function markImageUnavailable(id: number) {
  unavailableImageIds.value = new Set([...unavailableImageIds.value, id])
}

function checkImage(event: Event, id: number) {
  const image = event.target as HTMLImageElement
  if (image.naturalWidth <= 1 || image.naturalHeight <= 1) markImageUnavailable(id)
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
  loading.value = true
  error.value = ''
  try {
    selected.value = await getGroupBuy(id)
  } catch (cause) {
    error.value = requestMessage(cause)
  } finally {
    loading.value = false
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

function statusText(status: GroupBuy['status']): string {
  return { DRAFT: '초안', OPEN: '모집 중', CLOSING: '마감 처리 중',
    SUCCEEDED: '성공', FAILED: '실패' }[status]
}

onMounted(() => { void search() })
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
      <button class="catalog-back" type="button" @click="selected = null">← 목록으로</button>
      <article class="panel catalog-detail" :class="{ 'no-image': !selected.thumbnailUrl || unavailableImageIds.has(selected.id) }">
        <div v-if="selected.thumbnailUrl && !unavailableImageIds.has(selected.id)" class="catalog-detail-image">
          <img :src="productImageUrl(selected.thumbnailUrl)" :alt="`${selected.productName} 대표 이미지`"
            @load="checkImage($event, selected.id)" @error="markImageUnavailable(selected.id)" />
        </div>
        <div>
          <span class="catalog-detail-category">{{ selected.category }} · {{ statusText(selected.status) }}</span>
          <h2>{{ selected.title }}</h2>
          <p class="catalog-price">{{ selected.unitPrice.toLocaleString() }}원</p>
          <p>{{ selected.productDescription }}</p>
          <p>결제 완료 {{ selected.paidQuantity }}개 / 목표 {{ selected.targetQuantity }}개 · 최대 {{ selected.maxQuantity }}개</p>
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
      <CheckoutPanel v-if="canPurchase && selected.status === 'OPEN'
        && Date.now() < new Date(selected.endsAt).getTime()" :key="selected.id"
        :group-buy="selected" @paid="refreshSelected" @session-expired="emit('session-expired')" />
      <div v-else-if="!canPurchase && selected.status === 'OPEN'" class="catalog-login-hint">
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
          <button class="catalog-card" :class="{ 'no-image': !item.thumbnailUrl || unavailableImageIds.has(item.id) }"
            type="button" :disabled="loading" @click="select(item.id)">
            <span v-if="item.thumbnailUrl && !unavailableImageIds.has(item.id)" class="catalog-card-image">
              <img :src="productImageUrl(item.thumbnailUrl)" :alt="`${item.productName} 대표 이미지`"
                @load="checkImage($event, item.id)" @error="markImageUnavailable(item.id)" />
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
