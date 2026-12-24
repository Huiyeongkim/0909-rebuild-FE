<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getGroupBuy, productImageUrl, requestMessage, searchGroupBuys } from '../../api'
import type { GroupBuy, GroupBuyPage } from '../../types'
import CheckoutPanel from './CheckoutPanel.vue'

defineProps<{ canPurchase: boolean }>()
const emit = defineEmits<{ back: []; 'session-expired': [] }>()
const keyword = ref('')
const appliedKeyword = ref('')
const page = ref<GroupBuyPage | null>(null)
const selected = ref<GroupBuy | null>(null)
const loading = ref(false)
const error = ref('')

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
    <div class="page-heading">
      <div>
        <p class="eyebrow">공동구매</p>
        <h1>진행 중인 공구를 찾아보세요</h1>
        <p class="muted">원하는 공구를 검색하고 모집 현황을 확인할 수 있습니다.</p>
      </div>
      <button class="button secondary" type="button" @click="emit('back')">돌아가기</button>
    </div>

    <form class="catalog-search" role="search" @submit.prevent="submitSearch">
      <label for="group-buy-keyword">공동구매 제목 검색</label>
      <div class="catalog-search-row">
        <input id="group-buy-keyword" v-model="keyword" maxlength="120" placeholder="예: 휴대용 컵" />
        <button class="button" type="submit" :disabled="loading">검색</button>
      </div>
    </form>
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <p v-if="loading" class="muted" aria-live="polite">공동구매를 불러오는 중입니다.</p>

    <template v-if="selected">
      <button class="button secondary catalog-back" type="button" @click="selected = null">목록으로</button>
      <article class="panel catalog-detail">
        <div v-if="selected.thumbnailUrl" class="catalog-detail-image">
          <img :src="productImageUrl(selected.thumbnailUrl)" :alt="`${selected.productName} 대표 이미지`" />
        </div>
        <div>
          <span class="status-badge approved">{{ statusText(selected.status) }}</span>
          <h2>{{ selected.title }}</h2>
          <p class="muted">{{ selected.category }} · {{ selected.productName }}</p>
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
      <p v-else-if="!canPurchase && selected.status === 'OPEN'" class="muted catalog-login-hint">
        공동구매에 참여하려면 로그인해 주세요.
      </p>
      <button class="button secondary refresh-button" type="button" :disabled="loading"
        @click="refreshSelected">모집 상태 새로고침</button>
    </template>

    <template v-else-if="page">
      <p class="muted">{{ page.totalElements }}개의 공동구매</p>
      <p v-if="page.content.length === 0" class="empty-state">검색 결과가 없습니다.</p>
      <ul v-else class="catalog-grid">
        <li v-for="item in page.content" :key="item.id">
          <button class="catalog-card" type="button" :disabled="loading" @click="select(item.id)">
            <img v-if="item.thumbnailUrl" :src="productImageUrl(item.thumbnailUrl)"
              :alt="`${item.productName} 대표 이미지`" />
            <span class="catalog-card-content">
              <span class="status-badge approved">{{ statusText(item.status) }}</span>
              <strong>{{ item.title }}</strong>
              <span class="muted">{{ item.productName }}</span>
              <span class="catalog-price">{{ item.unitPrice.toLocaleString() }}원</span>
              <span class="muted">{{ item.finalPaidQuantity ?? item.paidQuantity }} / {{ item.targetQuantity }}개 {{ item.finalPaidQuantity === null ? '결제 완료' : '성립 판정' }}</span>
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
