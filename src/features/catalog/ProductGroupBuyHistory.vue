<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { requestMessage, searchGroupBuys } from '../../api'
import type { GroupBuy, GroupBuyPage } from '../../types'

const props = defineProps<{ productId: number }>()
const page = ref<GroupBuyPage | null>(null)
const loading = ref(false)
const error = ref('')
const requestedPage = ref(0)
let request = 0

async function load(number = 0) {
  const current = ++request
  requestedPage.value = number
  loading.value = true
  error.value = ''
  try {
    const result = await searchGroupBuys('', number, props.productId)
    if (current === request) page.value = result
  } catch (cause) {
    if (current === request) error.value = requestMessage(cause)
  } finally {
    if (current === request) loading.value = false
  }
}

function statusText(item: GroupBuy): string {
  if (item.status === 'OPEN' && Date.now() >= new Date(item.endsAt).getTime()) return '마감 확인 중'
  return { DRAFT: '초안', SCHEDULED: '시작 전', OPEN: '모집 중', CLOSING: '마감 처리 중',
    SUCCEEDED: '성공', FAILED: '실패' }[item.status]
}

function deadline(item: GroupBuy): string {
  const date = new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit',
    timeZone: 'Asia/Seoul' }).format(new Date(item.status === 'SCHEDULED' ? item.startsAt : item.endsAt)).replace(/\.\s*/g, '.').replace(/\.$/, '')
  return `${date} ${item.status === 'SCHEDULED' ? '시작 예정' : item.status === 'SUCCEEDED' || item.status === 'FAILED' ? '종료' : '마감'}`
}

watch(() => props.productId, () => { page.value = null; void load() }, { immediate: true })
onUnmounted(() => { request++ })
</script>

<template>
  <section class="product-group-history" aria-labelledby="product-group-history-title" :aria-busy="loading">
    <div class="product-group-history-heading">
      <h2 id="product-group-history-title">이 상품의 공동구매</h2>
      <p class="muted">시작 전·진행 중인 공구와 지난 내역을 확인하세요.</p>
    </div>
    <p v-if="loading" class="muted" role="status">공동구매 내역을 불러오는 중입니다.</p>
    <div v-else-if="error" class="product-group-history-error">
      <p class="notice error" role="alert">{{ error }}</p>
      <button class="button secondary" type="button" @click="load(requestedPage)">공동구매 내역 다시 불러오기</button>
    </div>
    <template v-else-if="page">
      <p v-if="page.content.length === 0" class="empty-state">아직 공개된 공동구매가 없습니다.</p>
      <ul v-else class="product-group-history-list">
        <li v-for="item in page.content" :key="item.id" class="product-group-history-row">
          <span class="product-group-history-status" :class="{ active: statusText(item) === '모집 중' }">{{ statusText(item) }}</span>
          <div class="product-group-history-info">
            <h3>{{ item.title }}</h3>
            <p>{{ deadline(item) }}</p>
          </div>
          <strong class="product-group-history-price">{{ item.unitPrice.toLocaleString() }}원</strong>
          <RouterLink :to="`/group-buys/${item.id}`" :aria-label="`${item.title} 공구 보기`">
            공구 보기 <span aria-hidden="true">→</span>
          </RouterLink>
        </li>
      </ul>
      <nav v-if="page.totalPages > 1" class="catalog-pagination" aria-label="상품 공동구매 내역 페이지">
        <button class="button secondary" type="button" :disabled="page.number === 0" @click="load(page.number - 1)">이전</button>
        <span>{{ page.number + 1 }} / {{ page.totalPages }}</span>
        <button class="button secondary" type="button" :disabled="page.number + 1 >= page.totalPages" @click="load(page.number + 1)">다음</button>
      </nav>
    </template>
  </section>
</template>
