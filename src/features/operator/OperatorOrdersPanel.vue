<script setup lang="ts">
import { ref, watch } from 'vue'
import { ApiRequestError, approveOrderReturn, rejectOrderReturn, requestMessage, listOperatorOrders,
  listSettlementCandidates, listRefundExclusions } from '../../api'
import type { OrderPage, OrderStatus, ShipmentStatus, SettlementCandidatePage, RefundExclusionPage } from '../../types'
const props = defineProps<{ groupBuyId: number | null; initialOrderId?: number | null; canSettle: boolean }>()
const emit = defineEmits<{ 'session-expired': [] }>()
const orders = ref<OrderPage | null>(null)
const ordersLoading = ref(false)
const ordersError = ref('')
const ordersNotice = ref('')
const candidates = ref<SettlementCandidatePage | null>(null)
const candidatesLoading = ref(false)
const candidatesError = ref('')
const refundExclusions = ref<RefundExclusionPage | null>(null)
const refundExclusionsLoading = ref(false)
const refundExclusionsError = ref('')
const returnBusyId = ref<number | null>(null)
const returnRejectId = ref<number | null>(null)
const returnRejectReason = ref('')
const orderIdFilter = ref('')
const orderStatusFilter = ref<OrderStatus | ''>('')

function orderStatusText(status: OrderStatus): string {
  return { PAYMENT_PENDING: '결제 대기', PAID: '결제 완료', EXPIRED: '결제 만료',
    CANCEL_REQUESTED: '취소 처리 중', CANCELLED: '취소 완료' }[status]
}

function shipmentText(status: ShipmentStatus): string {
  return { REQUESTED: '배송 요청', IN_TRANSIT: '배송 중', DELIVERED: '배송 완료',
    CANCELLED: '배송 취소', RETURNED: '반품 완료' }[status]
}

async function loadOrders(page = 0) {
  const groupBuyId = props.groupBuyId
  const id = orderIdFilter.value.trim()
  if (id && (!Number.isSafeInteger(Number(id)) || Number(id) < 1)) {
    ordersError.value = '주문번호는 양의 정수로 입력해 주세요.'
    return
  }
  ordersLoading.value = true
  ordersError.value = ''
  try {
    const result = await listOperatorOrders(groupBuyId, page,
      id ? Number(id) : undefined, orderStatusFilter.value || undefined)
    if (props.groupBuyId === groupBuyId) orders.value = result
  } catch (cause) {
    if (props.groupBuyId === groupBuyId) {
      if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
      else ordersError.value = requestMessage(cause)
    }
  } finally {
    if (props.groupBuyId === groupBuyId) ordersLoading.value = false
  }
}

async function loadCandidates(page = 0) {
  const groupBuyId = props.groupBuyId
  candidatesLoading.value = true
  candidatesError.value = ''
  try {
    const result = await listSettlementCandidates(groupBuyId, page)
    if (props.groupBuyId === groupBuyId) candidates.value = result
  } catch (cause) {
    if (props.groupBuyId === groupBuyId) {
      if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
      else candidatesError.value = requestMessage(cause)
    }
  } finally {
    if (props.groupBuyId === groupBuyId) candidatesLoading.value = false
  }
}

async function loadRefundExclusions(page = 0) {
  const groupBuyId = props.groupBuyId
  refundExclusionsLoading.value = true
  refundExclusionsError.value = ''
  try {
    const result = await listRefundExclusions(groupBuyId, page)
    if (props.groupBuyId === groupBuyId) refundExclusions.value = result
  } catch (cause) {
    if (props.groupBuyId === groupBuyId) {
      if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
      else refundExclusionsError.value = requestMessage(cause)
    }
  } finally {
    if (props.groupBuyId === groupBuyId) refundExclusionsLoading.value = false
  }
}

async function approveReturn(orderId: number) {
  if (!window.confirm(`주문 #${orderId}의 반품을 승인하고 전액 환불할까요?`)) return
  returnBusyId.value = orderId
  ordersError.value = ''
  ordersNotice.value = ''
  try {
    const result = await approveOrderReturn(props.groupBuyId, orderId)
    await loadOrders(orders.value?.number ?? 0)
    if (candidates.value) await loadCandidates(candidates.value.number)
    if (refundExclusions.value) await loadRefundExclusions(refundExclusions.value.number)
    ordersNotice.value = result.returnStatus === 'REFUND_PENDING'
      ? '반품을 승인했습니다. Toss 취소 확인 후 환불이 완료됩니다.' : '반품 환불을 완료했습니다.'
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
    else ordersError.value = requestMessage(cause)
  } finally {
    returnBusyId.value = null
  }
}

async function rejectReturn(orderId: number) {
  const reason = returnRejectReason.value.trim()
  if (!reason || reason.length > 500) {
    ordersError.value = '반려 사유를 1~500자로 입력해 주세요.'
    return
  }
  returnBusyId.value = orderId
  ordersError.value = ''
  ordersNotice.value = ''
  try {
    await rejectOrderReturn(props.groupBuyId, orderId, reason)
    returnRejectId.value = null
    returnRejectReason.value = ''
    await loadOrders(orders.value?.number ?? 0)
    if (candidates.value) await loadCandidates(candidates.value.number)
    ordersNotice.value = '반품 요청을 반려했습니다.'
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
    else ordersError.value = requestMessage(cause)
  } finally {
    returnBusyId.value = null
  }
}


watch(() => props.initialOrderId, (id) => {
  orderIdFilter.value = id ? String(id) : ''
  void loadOrders()
}, { immediate: true })
</script>
<template>
<div>
      <section class="group-buy-orders-section">
        <div class="group-buy-section-heading"><h2>주문 내역</h2>
          <button class="button secondary" type="button" :disabled="ordersLoading"
            @click="loadOrders(orders?.number ?? 0)">상태 새로고침</button></div>
      <form class="operator-order-search" @submit.prevent="loadOrders()">
        <label for="operator-order-id">주문번호</label>
        <input id="operator-order-id" v-model="orderIdFilter" inputmode="numeric" placeholder="전체" />
        <label for="operator-order-status">상태</label>
        <select id="operator-order-status" v-model="orderStatusFilter">
          <option value="">전체</option>
          <option value="PAYMENT_PENDING">결제 대기</option>
          <option value="PAID">결제 완료</option>
          <option value="EXPIRED">결제 만료</option>
          <option value="CANCEL_REQUESTED">취소 처리 중</option>
          <option value="CANCELLED">취소 완료</option>
        </select>
        <button class="button secondary" type="submit" :disabled="ordersLoading">검색</button>
      </form>
      <p v-if="ordersLoading" class="muted" aria-live="polite">주문을 불러오는 중입니다.</p>
      <p v-if="ordersError" class="notice error" role="alert">{{ ordersError }}</p>
      <p v-if="ordersNotice" class="notice success" role="status">{{ ordersNotice }}</p>
      <p v-if="orders && orders.content.length === 0" class="empty-state">해당하는 주문이 없습니다.</p>
      <div v-if="orders?.content.length" class="group-buy-order-head" aria-hidden="true">
        <span>주문번호</span><span>상태</span><span>수량 · 금액</span><span>주문 시각</span>
      </div>
      <ul v-if="orders?.content.length" class="operator-order-list group-buy-order-list">
        <li v-for="order in orders.content" :key="order.id">
          <div class="group-buy-order-summary">
            <strong>#{{ order.id }} · {{ order.productName }}</strong>
            <span>{{ orderStatusText(order.status) }}</span>
            <span>{{ order.quantity }}개 · {{ order.totalPrice.toLocaleString() }}원</span>
            <span>{{ new Date(order.createdAt).toLocaleString('ko-KR') }}</span>
          </div>
          <div v-if="order.shipmentStatus || order.returnStatus || order.cancellationReason"
            class="group-buy-order-extra">
            <span v-if="order.shipmentStatus">{{ shipmentText(order.shipmentStatus) }}</span>
            <span v-if="order.returnStatus">반품:
              {{ { REQUESTED: '심사 대기', REJECTED: '반려', REFUND_PENDING: '환불 처리 중',
                REFUNDED: '환불 완료' }[order.returnStatus] }}</span>
            <span v-if="order.returnReason" class="muted">반품 사유: {{ order.returnReason }}</span>
            <span v-if="order.cancellationReason" class="muted">
              취소 사유: {{ { CUSTOMER_REQUEST: '고객 요청', GROUP_BUY_FAILED: '공동구매 실패',
                RETURN_APPROVED: '반품 승인' }[order.cancellationReason] }}
              <template v-if="order.cancellationRequestedAt"> ·
                {{ new Date(order.cancellationRequestedAt).toLocaleString('ko-KR') }}</template>
            </span>
            <span v-if="order.returnRejectionReason" class="muted">
              반려 사유: {{ order.returnRejectionReason }}</span>
          </div>
          <div v-if="order.returnStatus === 'REQUESTED'" class="return-review group-buy-order-review">
            <div class="form-actions">
              <button class="button" type="button" :disabled="returnBusyId !== null"
                @click="approveReturn(order.id)">
                {{ returnBusyId === order.id ? '처리 중...' : '반품 승인' }}
              </button>
              <button v-if="returnRejectId !== order.id" class="button secondary" type="button"
                :disabled="returnBusyId !== null"
                @click="returnRejectId = order.id; returnRejectReason = ''">반려</button>
            </div>
            <form v-if="returnRejectId === order.id" class="form-stack return-form"
              @submit.prevent="rejectReturn(order.id)">
              <label :for="`return-reject-${order.id}`">반려 사유</label>
              <textarea :id="`return-reject-${order.id}`" v-model="returnRejectReason" rows="3"
                maxlength="500" required :disabled="returnBusyId !== null" />
              <div class="form-actions">
                <button class="button" type="submit" :disabled="returnBusyId !== null">반려 확정</button>
                <button class="button secondary" type="button" :disabled="returnBusyId !== null"
                  @click="returnRejectId = null; returnRejectReason = ''">닫기</button>
              </div>
            </form>
          </div>
        </li>
      </ul>
      <div v-if="orders && orders.totalPages > 1" class="catalog-pagination">
        <button class="button secondary" type="button" :disabled="ordersLoading || orders.number === 0"
          @click="loadOrders(orders.number - 1)">이전</button>
        <span>{{ orders.number + 1 }} / {{ orders.totalPages }}</span>
        <button class="button secondary" type="button"
          :disabled="ordersLoading || orders.number + 1 >= orders.totalPages"
          @click="loadOrders(orders.number + 1)">다음</button>
      </div>
      </section>
    <section v-if="canSettle" class="group-buy-settlement-section">
      <h2>정산 예상 명세</h2>
      <p class="muted">가상 배송 완료 후 14일이 지난 주문입니다. 주문 총액의 판매수수료 5%를 제외한 시연용 예상액이며 실제 지급 가능 금액은 아닙니다. 공통 포인트와 PG 비용은 플랫폼 부담입니다.</p>
      <button class="button secondary" type="button" :disabled="candidatesLoading"
        @click="loadCandidates(candidates?.number ?? 0)">
        {{ candidates ? '후보 새로고침' : '후보 조회' }}</button>
      <p v-if="candidatesLoading" class="muted" aria-live="polite">정산 대상 후보를 불러오는 중입니다.</p>
      <p v-if="candidatesError" class="notice error" role="alert">{{ candidatesError }}</p>
      <p v-if="candidates && candidates.content.length === 0" class="empty-state">현재 정산 대상 후보가 없습니다.</p>
      <ul v-if="candidates?.content.length" class="operator-order-list">
        <li v-for="candidate in candidates.content" :key="candidate.orderId">
          <strong>주문 #{{ candidate.orderId }}</strong>
          <span>주문 총액 {{ candidate.grossOrderAmount.toLocaleString() }}원</span>
          <span class="muted">포인트 {{ candidate.pointAmount.toLocaleString() }}P ·
            Toss {{ candidate.tossAmount.toLocaleString() }}원</span>
          <span>판매수수료 {{ candidate.platformFeeRatePercent }}% ·
            {{ candidate.platformFeeAmount.toLocaleString() }}원</span>
          <strong>예상 판매자 정산액 {{ candidate.estimatedSellerAmount.toLocaleString() }}원</strong>
          <span class="muted">배송 완료 {{ new Date(candidate.deliveredAt).toLocaleString('ko-KR') }}</span>
        </li>
      </ul>
      <div v-if="candidates && candidates.totalPages > 1" class="catalog-pagination">
        <button class="button secondary" type="button"
          :disabled="candidatesLoading || candidates.number === 0"
          @click="loadCandidates(candidates.number - 1)">이전</button>
        <span>{{ candidates.number + 1 }} / {{ candidates.totalPages }}</span>
        <button class="button secondary" type="button"
          :disabled="candidatesLoading || candidates.number + 1 >= candidates.totalPages"
          @click="loadCandidates(candidates.number + 1)">다음</button>
      </div>
      <h3>환불 제외 내역</h3>
      <p class="muted">환불이 완료되어 정산 예상 대상에서 빠진 주문입니다. 판매자 잔액 차감 내역은 아닙니다.</p>
      <button class="button secondary" type="button" :disabled="refundExclusionsLoading"
        @click="loadRefundExclusions(refundExclusions?.number ?? 0)">
        {{ refundExclusions ? '내역 새로고침' : '내역 조회' }}</button>
      <p v-if="refundExclusionsLoading" class="muted" aria-live="polite">환불 제외 내역을 불러오는 중입니다.</p>
      <p v-if="refundExclusionsError" class="notice error" role="alert">{{ refundExclusionsError }}</p>
      <p v-if="refundExclusions && refundExclusions.content.length === 0" class="empty-state">환불 제외 내역이 없습니다.</p>
      <ul v-if="refundExclusions?.content.length" class="operator-order-list">
        <li v-for="item in refundExclusions.content" :key="item.orderId">
          <strong>주문 #{{ item.orderId }}</strong>
          <span>환불 총액 {{ item.totalRefundAmount.toLocaleString() }}원</span>
          <span class="muted">포인트 {{ item.refundPointAmount.toLocaleString() }}P ·
            Toss {{ item.refundTossAmount.toLocaleString() }}원</span>
          <span class="muted">{{ { CUSTOMER_REQUEST: '고객 요청', GROUP_BUY_FAILED: '공동구매 실패',
            RETURN_APPROVED: '반품 승인' }[item.cancellationReason] }} ·
            {{ new Date(item.cancellationCompletedAt).toLocaleString('ko-KR') }}</span>
        </li>
      </ul>
      <div v-if="refundExclusions && refundExclusions.totalPages > 1" class="catalog-pagination">
        <button class="button secondary" type="button"
          :disabled="refundExclusionsLoading || refundExclusions.number === 0"
          @click="loadRefundExclusions(refundExclusions.number - 1)">이전</button>
        <span>{{ refundExclusions.number + 1 }} / {{ refundExclusions.totalPages }}</span>
        <button class="button secondary" type="button"
          :disabled="refundExclusionsLoading || refundExclusions.number + 1 >= refundExclusions.totalPages"
          @click="loadRefundExclusions(refundExclusions.number + 1)">다음</button>
      </div>
    </section>
</div>
</template>
