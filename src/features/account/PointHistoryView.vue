<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ApiRequestError, getPointBalance, listPointTransactions, requestMessage } from '../../api'
import type { PointBalance, PointTransactionPage } from '../../types'

const emit = defineEmits<{ 'session-expired': [] }>()
const balance = ref<PointBalance | null>(null)
const history = ref<PointTransactionPage | null>(null)
const loading = ref(true)
const error = ref('')

async function load(page = 0) {
  loading.value = true
  error.value = ''
  try {
    const [nextBalance, nextHistory] = await Promise.all([getPointBalance(), listPointTransactions(page)])
    balance.value = nextBalance
    history.value = nextHistory
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
    else error.value = requestMessage(cause)
  } finally {
    loading.value = false
  }
}

function typeText(type: string): string {
  return { SIGNUP_BONUS: '가입 적립', ORDER_SPEND: '포인트 사용', ORDER_REFUND: '포인트 반환',
    PURCHASE_REWARD: '구매 적립', PURCHASE_REWARD_REVERSAL: '구매 적립 회수' }[type] ?? '기타 포인트 변동'
}

onMounted(() => { void load() })
</script>

<template>
  <div class="member-panel">
    <div class="page-heading">
      <div>
        <p class="eyebrow">마이페이지</p>
        <h1>내 포인트</h1>
        <p class="muted">포인트 잔액과 거래 내역을 확인하세요.</p>
      </div>
    </div>
    <p v-if="loading" class="muted" aria-live="polite">포인트를 불러오는 중입니다.</p>
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <section v-if="balance" class="panel">
      <h2>포인트 잔액</h2>
      <p class="catalog-price">사용 가능 {{ balance.availablePoints.toLocaleString() }}P</p>
      <p class="muted">총 잔액 {{ balance.balance.toLocaleString() }}P · 확보 중 {{ balance.reservedPoints.toLocaleString() }}P</p>
    </section>
    <section v-if="history" class="panel point-history">
      <h2>거래 내역</h2>
      <p v-if="history.content.length === 0" class="empty-state">포인트 거래 내역이 없습니다.</p>
      <ul v-else class="point-list">
        <li v-for="item in history.content" :key="item.id">
          <div>
            <strong>{{ typeText(item.type) }}</strong>
            <span class="muted">{{ new Date(item.createdAt).toLocaleString('ko-KR') }}</span>
          </div>
          <strong :class="item.amount >= 0 ? 'point-positive' : 'point-negative'">
            {{ item.amount >= 0 ? '+' : '' }}{{ item.amount.toLocaleString() }}P
          </strong>
        </li>
      </ul>
      <div v-if="history.totalPages > 1" class="catalog-pagination">
        <button class="button secondary" type="button" :disabled="loading || history.number === 0"
          @click="load(history.number - 1)">이전</button>
        <span>{{ history.number + 1 }} / {{ history.totalPages }}</span>
        <button class="button secondary" type="button"
          :disabled="loading || history.number + 1 >= history.totalPages"
          @click="load(history.number + 1)">다음</button>
      </div>
    </section>
    <button v-if="error" class="button secondary refresh-button" type="button" @click="load()">다시 시도</button>
  </div>
</template>
