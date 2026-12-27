<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ApiRequestError, cancelOrder, getOrder, listMyOrders, productImageUrl, requestMessage, requestOrderReturn } from '../../api'
import { openTossPayment, tossConfigured } from './toss'
import type { Order, OrderPage } from '../../types'

const emit = defineEmits<{ back: []; 'session-expired': [] }>()
const orders = ref<OrderPage | null>(null)
const loading = ref(true)
const payingId = ref<number | null>(null)
const cancellingId = ref<number | null>(null)
const returnFormId = ref<number | null>(null)
const returnReason = ref('')
const returningId = ref<number | null>(null)
const error = ref('')
const notice = ref('')

async function load(page = 0) {
  loading.value = true
  error.value = ''
  try {
    orders.value = await listMyOrders(page)
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
    else error.value = requestMessage(cause)
  } finally {
    loading.value = false
  }
}

async function continuePayment(id: number) {
  payingId.value = id
  error.value = ''
  try {
    const latest = await getOrder(id)
    if (latest.status !== 'PAYMENT_PENDING'
      || Date.now() >= new Date(latest.paymentExpiresAt).getTime()) {
      await load(orders.value?.number ?? 0)
      error.value = '이 주문의 결제 대기 시간이 지났습니다. 주문 상태를 새로 확인해 주세요.'
      return
    }
    await openTossPayment(latest)
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
    else error.value = '결제창을 열지 못했습니다. 잠시 후 다시 시도해 주세요.'
  } finally {
    payingId.value = null
  }
}

async function cancel(id: number) {
  if (!window.confirm(`주문 #${id}을 취소할까요?`)) return
  cancellingId.value = id
  error.value = ''
  notice.value = ''
  try {
    const result = await cancelOrder(id)
    await load(orders.value?.number ?? 0)
    notice.value = result.status === 'CANCEL_REQUESTED'
      ? '취소를 접수했습니다. Toss 결제 취소 확인 후 사용 포인트가 복원됩니다.'
      : '주문 취소가 완료되었습니다.'
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
    else error.value = requestMessage(cause)
  } finally {
    cancellingId.value = null
  }
}

async function requestReturn(id: number) {
  const reason = returnReason.value.trim()
  if (!reason || reason.length > 500) {
    error.value = '반품 사유를 1~500자로 입력해 주세요.'
    return
  }
  returningId.value = id
  error.value = ''
  notice.value = ''
  try {
    await requestOrderReturn(id, reason)
    returnFormId.value = null
    returnReason.value = ''
    await load(orders.value?.number ?? 0)
    notice.value = '반품 요청을 접수했습니다. 운영자 심사를 기다려 주세요.'
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
    else error.value = requestMessage(cause)
  } finally {
    returningId.value = null
  }
}

function statusText(order: Order): string {
  return { PAYMENT_PENDING: '결제 대기', PAID: '결제 완료', EXPIRED: '결제 만료',
    CANCEL_REQUESTED: order.returnStatus ? '반품 환불 처리 중' : '취소 처리 중',
    CANCELLED: order.returnStatus === 'REFUNDED' ? '반품 환불 완료' : '취소 완료' }[order.status]
}

function shipmentText(order: Order): string {
  return { REQUESTED: '배송 요청', IN_TRANSIT: '배송 중', DELIVERED: '배송 완료',
    CANCELLED: '배송 취소', RETURNED: '반품 완료' }[order.shipmentStatus ?? 'REQUESTED']
}

onMounted(() => { void load() })
</script>

<template>
  <div class="dashboard">
    <div class="page-heading">
      <div>
        <p class="eyebrow">마이페이지</p>
        <h1>내 주문</h1>
        <p class="muted">주문과 결제 상태를 확인하세요.</p>
      </div>
      <button class="button secondary" type="button" @click="emit('back')">돌아가기</button>
    </div>
    <p v-if="loading" class="muted" aria-live="polite">주문을 불러오는 중입니다.</p>
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <p v-if="notice" class="notice success" role="status">{{ notice }}</p>
    <p v-if="orders && orders.content.length === 0" class="empty-state">아직 주문이 없습니다.</p>
    <ul v-if="orders?.content.length" class="order-list">
      <li v-for="order in orders.content" :key="order.id" class="panel">
        <img v-if="order.productThumbnailUrl" :src="productImageUrl(order.productThumbnailUrl)"
          :alt="`${order.productName} 대표 이미지`" />
        <div class="order-details">
          <span class="status-badge" :class="{ approved: order.status === 'PAID' }">{{ statusText(order) }}</span>
          <h2>{{ order.productName }}</h2>
          <p>주문 #{{ order.id }} · {{ order.quantity }}개 · {{ order.totalPrice.toLocaleString() }}원</p>
          <p class="muted">포인트 {{ order.pointAmount.toLocaleString() }}P · Toss {{ order.tossAmount.toLocaleString() }}원</p>
          <p class="muted">{{ order.shippingAddress.recipientName }} · {{ order.shippingAddress.addressLine1 }}</p>
          <p v-if="order.status === 'PAYMENT_PENDING'" class="muted">
            {{ new Date(order.paymentExpiresAt).toLocaleString('ko-KR') }}까지 결제
          </p>
          <p v-if="order.status === 'CANCEL_REQUESTED' && !order.returnStatus" class="muted">
            Toss 결제 취소를 확인하고 있습니다. 완료 후 포인트가 복원됩니다.
          </p>
          <div v-if="order.cancellationReason" class="return-summary">
            <p>취소 사유: {{ { CUSTOMER_REQUEST: '고객 요청', GROUP_BUY_FAILED: '공동구매 실패',
              RETURN_APPROVED: '반품 승인' }[order.cancellationReason] }}</p>
            <p v-if="order.cancellationRequestedAt" class="muted">
              취소 접수: {{ new Date(order.cancellationRequestedAt).toLocaleString('ko-KR') }}</p>
            <p v-if="order.cancellationCompletedAt" class="muted">
              환불 처리 완료: {{ new Date(order.cancellationCompletedAt).toLocaleString('ko-KR') }}</p>
            <p v-if="order.refundPolicyId" class="muted">
              {{ order.refundPolicyId === 'NO_PAYMENT_V1' ? '결제 전 취소' : '전액 환불' }} ·
              포인트 {{ (order.refundPointAmount ?? 0).toLocaleString() }}P ·
              Toss {{ (order.refundTossAmount ?? 0).toLocaleString() }}원
            </p>
          </div>
          <p v-if="order.shipmentStatus" class="muted">
            {{ shipmentText(order) }}
            <template v-if="order.nextShipmentTransitionAt"> · 다음 상태 변경 예정
              {{ new Date(order.nextShipmentTransitionAt).toLocaleString('ko-KR') }}</template>
          </p>
          <p v-if="order.shipmentStatus === 'DELIVERED' && !order.returnStatus" class="muted">
            구매 적립 포인트는 내 포인트에서 확인할 수 있습니다.
          </p>
          <div v-if="order.returnStatus" class="return-summary">
            <p>반품 상태: {{ { REQUESTED: '운영자 심사 중', REJECTED: '반려',
              REFUND_PENDING: '환불 처리 중', REFUNDED: '환불 완료' }[order.returnStatus] }}</p>
            <p class="muted">요청 사유: {{ order.returnReason }}</p>
            <p v-if="order.returnRejectionReason" class="muted">반려 사유: {{ order.returnRejectionReason }}</p>
            <p v-if="order.returnStatus === 'REFUND_PENDING'" class="muted">
              Toss 결제 취소를 확인한 뒤 포인트가 정리됩니다.
            </p>
          </div>
          <button v-if="order.status === 'PAYMENT_PENDING' && order.tossAmount > 0 && tossConfigured()"
            class="button secondary" type="button" :disabled="payingId !== null || cancellingId !== null"
            @click="continuePayment(order.id)">Toss 결제 계속하기</button>
          <button v-if="order.cancellable" class="button secondary" type="button"
            :disabled="cancellingId !== null || payingId !== null" @click="cancel(order.id)">
            {{ cancellingId === order.id ? '취소 접수 중' : '주문 취소' }}
          </button>
          <button v-if="order.returnable && returnFormId !== order.id" class="button secondary"
            type="button" :disabled="returningId !== null || cancellingId !== null"
            @click="returnFormId = order.id; returnReason = ''">반품 요청</button>
          <form v-if="order.returnable && returnFormId === order.id" class="form-stack return-form"
            @submit.prevent="requestReturn(order.id)">
            <label :for="`return-reason-${order.id}`">반품 사유</label>
            <textarea :id="`return-reason-${order.id}`" v-model="returnReason" rows="3" maxlength="500"
              required :disabled="returningId !== null" />
            <p class="muted">배송 중이거나 배송 완료 후 14일 이내인 주문만 한 번 요청할 수 있습니다.</p>
            <div class="form-actions">
              <button class="button" type="submit" :disabled="returningId !== null">
                {{ returningId === order.id ? '접수 중...' : '반품 요청 확정' }}
              </button>
              <button class="button secondary" type="button" :disabled="returningId !== null"
                @click="returnFormId = null; returnReason = ''">닫기</button>
            </div>
          </form>
        </div>
      </li>
    </ul>
    <div v-if="orders && orders.totalPages > 1" class="catalog-pagination">
      <button class="button secondary" type="button" :disabled="loading || orders.number === 0"
        @click="load(orders.number - 1)">이전</button>
      <span>{{ orders.number + 1 }} / {{ orders.totalPages }}</span>
      <button class="button secondary" type="button"
        :disabled="loading || orders.number + 1 >= orders.totalPages"
        @click="load(orders.number + 1)">다음</button>
    </div>
    <button class="button secondary refresh-button" type="button" :disabled="loading"
      @click="load(orders?.number ?? 0)">주문 상태 새로고침</button>
  </div>
</template>
