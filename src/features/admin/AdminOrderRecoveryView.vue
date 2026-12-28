<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ApiRequestError, listOrderRecoveries, requestMessage } from '../../api'
import type { OrderRecoveryPage } from '../../types'

const emit = defineEmits<{ 'session-expired': [] }>()
const page = ref(0)
const recoveries = ref<OrderRecoveryPage | null>(null)
const loading = ref(false)
const error = ref('')

async function load(nextPage = page.value) {
  loading.value = true
  error.value = ''
  try {
    recoveries.value = await listOrderRecoveries(nextPage)
    page.value = nextPage
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
    else error.value = requestMessage(cause)
  } finally {
    loading.value = false
  }
}

function statusLabel(status: 'PAYMENT_PENDING' | 'CANCEL_REQUESTED') {
  return status === 'PAYMENT_PENDING' ? '결제 확인 대기' : '취소·환불 처리 중'
}

function errorLabel(code: string | null) {
  if (code === 'REMOTE_UNAVAILABLE') return '결제 서비스 일시 장애'
  if (code === 'REMOTE_STATE_CONFLICT') return '결제 상태 확인 필요'
  if (code === 'PROCESSING_ERROR') return '서버 처리 오류'
  return '없음'
}

onMounted(() => { void load() })
</script>

<template>
  <section class="panel" aria-labelledby="order-recovery-heading">
    <div class="list-heading admin-list-heading">
      <h2 id="order-recovery-heading">결제·환불 미해결 주문</h2>
      <span v-if="recoveries">전체 {{ recoveries.totalElements }}건</span>
    </div>
    <p class="muted">자동 복구 중인 주문입니다. 확인 필요 표시는 장기 대기 또는 반복 실패를 뜻합니다.</p>
    <button class="button secondary refresh-button" type="button" :disabled="loading" @click="load(0)">
      {{ loading ? '조회 중...' : '목록 새로고침' }}
    </button>
    <p v-if="loading && !recoveries" class="muted" aria-live="polite">미해결 주문을 불러오는 중입니다.</p>
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <p v-if="!loading && recoveries?.totalElements === 0" class="empty-state">미해결 주문이 없습니다.</p>
    <p v-else-if="!loading && recoveries?.content.length === 0" class="empty-state">
      현재 페이지에 미해결 주문이 없습니다. 이전 페이지를 확인해 주세요.
    </p>
    <ul v-else-if="recoveries?.content.length" class="application-list">
      <li v-for="item in recoveries.content" :key="item.orderId" class="application-card">
        <div>
          <strong>주문 #{{ item.orderId }}</strong>
          <p class="muted">{{ item.groupBuyId === null ? '일반 상품 #' + item.productId : '공동구매 #' + item.groupBuyId }} · {{ statusLabel(item.status) }}</p>
          <p class="muted">실패 {{ item.recoveryAttempts }}회 · 최근 오류: {{ errorLabel(item.recoveryErrorCode) }}</p>
          <p v-if="item.nextRecoveryAttemptAt" class="muted">
            다음 확인: {{ new Date(item.nextRecoveryAttemptAt).toLocaleString('ko-KR') }}
          </p>
        </div>
        <span v-if="item.reviewRequired" class="status-badge">확인 필요</span>
      </li>
    </ul>
    <div v-if="recoveries && recoveries.totalPages > 1" class="recovery-pagination">
      <button class="button secondary" type="button" :disabled="loading || page === 0"
        @click="load(page - 1)">이전</button>
      <span>{{ page + 1 }} / {{ recoveries.totalPages }}</span>
      <button class="button secondary" type="button"
        :disabled="loading || page + 1 >= recoveries.totalPages" @click="load(page + 1)">다음</button>
    </div>
  </section>
</template>
