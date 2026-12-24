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
    <div v-if="!selected" class="catalog-hero">
      <div class="catalog-hero-copy">
        <p class="eyebrow">GONGGU GONGGU · GROUP BUY</p>
        <h1>같이 고르고,<br /><em>함께 삽니다.</em></h1>
        <p>필요한 물건을 둘러보고, 마음에 드는 공동구매의<br class="desktop-break" /> 모집 현황을 확인해 보세요.</p>
        <a class="hero-anchor" href="#catalog-list">진행 중인 공동구매 보기 <span aria-hidden="true">↘</span></a>
      </div>
      <div class="catalog-hero-aside" aria-hidden="true">
        <span class="hero-asterisk">✳</span>
        <span>좋은 구매는<br />함께 시작됩니다.</span>
        <span class="hero-index">01 / GONGGU</span>
      </div>
    </div>

    <div id="catalog-list" class="catalog-section-heading">
      <div>
        <p class="eyebrow">THE GROUP BUYS</p>
        <h2>{{ selected ? '공동구매 상세' : '지금 둘러보기' }}</h2>
      </div>
      <span v-if="page && !selected" class="catalog-count">{{ page.totalElements }}개의 공동구매</span>
    </div>
    <form v-if="!selected" class="catalog-search" role="search" @submit.prevent="submitSearch">
      <label class="sr-only" for="group-buy-keyword">공동구매 제목 검색</label>
      <div class="catalog-search-row">
        <input id="group-buy-keyword" v-model="keyword" maxlength="120" placeholder="어떤 물건을 찾으세요?" />
        <button class="button" type="submit" :disabled="loading">검색 <span aria-hidden="true">↗</span></button>
      </div>
    </form>
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <p v-if="loading" class="muted" aria-live="polite">공동구매를 불러오는 중입니다.</p>

    <template v-if="selected">
      <button class="catalog-back" type="button" @click="selected = null">← 전체 공동구매</button>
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
      <div v-else-if="!canPurchase && selected.status === 'OPEN'" class="catalog-login-hint">
        <div><strong>함께 구매할까요?</strong><p>로그인하면 이 공동구매에 참여할 수 있습니다.</p></div>
        <button class="button" type="button" @click="emit('login-required')">로그인하고 참여하기</button>
      </div>
      <button class="button secondary refresh-button" type="button" :disabled="loading"
        @click="refreshSelected">모집 상태 새로고침</button>
    </template>

    <template v-else-if="page">
      <p v-if="page.content.length === 0" class="empty-state">{{ appliedKeyword ? '검색 결과가 없습니다. 다른 검색어로 찾아보세요.' : '아직 공개된 공동구매가 없습니다.' }}</p>
      <ul v-else class="catalog-grid">
        <li v-for="item in page.content" :key="item.id">
          <button class="catalog-card" type="button" :disabled="loading" @click="select(item.id)">
            <span class="catalog-card-image">
              <img v-if="item.thumbnailUrl" :src="productImageUrl(item.thumbnailUrl)"
                :alt="`${item.productName} 대표 이미지`" />
              <span v-else class="catalog-image-placeholder" aria-hidden="true">공구공구<span>✳</span></span>
            </span>
            <span class="catalog-card-content">
              <span class="catalog-card-meta"><span>{{ item.category }}</span><span>{{ statusText(item.status) }}</span></span>
              <strong>{{ item.title }}</strong>
              <span class="catalog-product-name">{{ item.productName }}</span>
              <span class="catalog-price">{{ item.unitPrice.toLocaleString() }}원</span>
              <span class="catalog-progress"><span :style="{ width: `${Math.min(100, (item.finalPaidQuantity ?? item.paidQuantity) / item.targetQuantity * 100)}%` }"></span></span>
              <span class="catalog-progress-label">{{ item.finalPaidQuantity ?? item.paidQuantity }} / {{ item.targetQuantity }}개 {{ item.finalPaidQuantity === null ? '결제 완료' : '성립 판정' }}</span>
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
