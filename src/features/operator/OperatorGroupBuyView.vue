<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ApiRequestError, approveOrderReturn, createGroupBuy, listOwnGroupBuys, openGroupBuy,
  rejectOrderReturn, requestMessage, listOperatorOrders, listRefundExclusions,
  listSettlementCandidates, updateGroupBuy } from '../../api'
import type { GroupBuy, GroupBuyInput, OrderPage, OrderStatus, Product, SettlementCandidatePage,
  RefundExclusionPage, ShipmentStatus } from '../../types'

const props = defineProps<{ products: Product[]; initialGroupBuyId?: number; initialOrderId?: number | null }>()
const emit = defineEmits<{ back: []; 'session-expired': [] }>()
const buys = ref<GroupBuy[]>([])
const selectedId = ref<number | null>(null)
const selected = computed(() => buys.value.find((item) => item.id === selectedId.value) ?? null)
const busy = ref(false)
const loading = ref(true)
const error = ref('')
const success = ref('')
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

const productId = ref(props.products[0]?.id ?? 0)
const title = ref('')
const unitPrice = ref<number | null>(null)
const targetQuantity = ref<number | null>(null)
const maxQuantity = ref<number | null>(null)
const startsAt = ref('')
const endsAt = ref('')

function localDateTime(value: string): string {
  const date = new Date(value)
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

function statusText(status: GroupBuy['status']): string {
  return { DRAFT: '초안', OPEN: '모집 중', CLOSING: '마감 처리 중',
    SUCCEEDED: '성공', FAILED: '실패' }[status]
}

function shipmentText(status: ShipmentStatus): string {
  return { REQUESTED: '배송 요청', IN_TRANSIT: '배송 중', DELIVERED: '배송 완료',
    CANCELLED: '배송 취소', RETURNED: '반품 완료' }[status]
}

function choose(item: GroupBuy, initialOrderId: number | null = null) {
  selectedId.value = item.id
  productId.value = item.productId
  title.value = item.title
  unitPrice.value = item.unitPrice
  targetQuantity.value = item.targetQuantity
  maxQuantity.value = item.maxQuantity
  startsAt.value = localDateTime(item.startsAt)
  endsAt.value = localDateTime(item.endsAt)
  error.value = ''
  success.value = ''
  orders.value = null
  candidates.value = null
  candidatesLoading.value = false
  candidatesError.value = ''
  refundExclusions.value = null
  refundExclusionsLoading.value = false
  refundExclusionsError.value = ''
  ordersNotice.value = ''
  returnRejectId.value = null
  returnRejectReason.value = ''
  orderIdFilter.value = initialOrderId === null ? '' : String(initialOrderId)
  orderStatusFilter.value = ''
  void loadOrders()
}

function newDraft() {
  selectedId.value = null
  productId.value = props.products[0]?.id ?? 0
  title.value = ''
  unitPrice.value = null
  targetQuantity.value = null
  maxQuantity.value = null
  startsAt.value = ''
  endsAt.value = ''
  error.value = ''
  success.value = ''
  orders.value = null
  candidates.value = null
  candidatesLoading.value = false
  candidatesError.value = ''
  refundExclusions.value = null
  refundExclusionsLoading.value = false
  refundExclusionsError.value = ''
  ordersNotice.value = ''
  returnRejectId.value = null
  returnRejectReason.value = ''
}

async function loadOrders(page = 0) {
  if (selectedId.value === null) return
  const id = orderIdFilter.value.trim()
  if (id && (!Number.isSafeInteger(Number(id)) || Number(id) < 1)) {
    ordersError.value = '주문번호는 양의 정수로 입력해 주세요.'
    return
  }
  ordersLoading.value = true
  ordersError.value = ''
  try {
    orders.value = await listOperatorOrders(selectedId.value, page,
      id ? Number(id) : undefined, orderStatusFilter.value || undefined)
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
    else ordersError.value = requestMessage(cause)
  } finally {
    ordersLoading.value = false
  }
}

async function loadCandidates(page = 0) {
  if (selectedId.value === null) return
  const groupBuyId = selectedId.value
  candidatesLoading.value = true
  candidatesError.value = ''
  try {
    const result = await listSettlementCandidates(groupBuyId, page)
    if (selectedId.value === groupBuyId) candidates.value = result
  } catch (cause) {
    if (selectedId.value === groupBuyId) {
      if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
      else candidatesError.value = requestMessage(cause)
    }
  } finally {
    if (selectedId.value === groupBuyId) candidatesLoading.value = false
  }
}

async function loadRefundExclusions(page = 0) {
  if (selectedId.value === null) return
  const groupBuyId = selectedId.value
  refundExclusionsLoading.value = true
  refundExclusionsError.value = ''
  try {
    const result = await listRefundExclusions(groupBuyId, page)
    if (selectedId.value === groupBuyId) refundExclusions.value = result
  } catch (cause) {
    if (selectedId.value === groupBuyId) {
      if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
      else refundExclusionsError.value = requestMessage(cause)
    }
  } finally {
    if (selectedId.value === groupBuyId) refundExclusionsLoading.value = false
  }
}

async function approveReturn(orderId: number) {
  if (selectedId.value === null || !window.confirm(`주문 #${orderId}의 반품을 승인하고 전액 환불할까요?`)) return
  returnBusyId.value = orderId
  ordersError.value = ''
  ordersNotice.value = ''
  try {
    const result = await approveOrderReturn(selectedId.value, orderId)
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
  if (selectedId.value === null) return
  const reason = returnRejectReason.value.trim()
  if (!reason || reason.length > 500) {
    ordersError.value = '반려 사유를 1~500자로 입력해 주세요.'
    return
  }
  returnBusyId.value = orderId
  ordersError.value = ''
  ordersNotice.value = ''
  try {
    await rejectOrderReturn(selectedId.value, orderId, reason)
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

async function load() {
  loading.value = true
  error.value = ''
  try {
    buys.value = await listOwnGroupBuys()
    if (props.initialGroupBuyId && selectedId.value === null) {
      const initial = buys.value.find((item) => item.id === props.initialGroupBuyId)
      if (initial) choose(initial, props.initialOrderId ?? null)
    }
  } catch (cause) {
    handleError(cause)
  } finally {
    loading.value = false
  }
}

function handleError(cause: unknown) {
  if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
  else error.value = requestMessage(cause)
}

function input(): GroupBuyInput | null {
  const price = unitPrice.value
  const target = targetQuantity.value
  const max = maxQuantity.value
  const start = new Date(startsAt.value).getTime()
  const end = new Date(endsAt.value).getTime()
  if (!productId.value || !title.value.trim() || title.value.trim().length > 120
    || !Number.isSafeInteger(price) || price === null || price < 1
    || !Number.isSafeInteger(target) || target === null || target < 1
    || !Number.isSafeInteger(max) || max === null || max < target
    || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    error.value = '상품·제목·가격·수량·모집 기간을 확인해 주세요.'
    return null
  }
  return { productId: productId.value, title: title.value.trim(), unitPrice: price,
    targetQuantity: target, maxQuantity: max,
    startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString() }
}

async function save() {
  const value = input()
  if (!value) return
  busy.value = true
  error.value = ''
  success.value = ''
  try {
    const result = selected.value
      ? await updateGroupBuy(selected.value.id, value) : await createGroupBuy(value)
    await load()
    const latest = buys.value.find((item) => item.id === result.id)
    if (latest) choose(latest)
    success.value = '초안을 저장했습니다.'
  } catch (cause) {
    handleError(cause)
  } finally {
    busy.value = false
  }
}

async function publish() {
  if (!selected.value || !window.confirm('이 공동구매를 공개할까요? 공개 후에는 상품과 공동구매를 수정할 수 없습니다.')) return
  busy.value = true
  error.value = ''
  success.value = ''
  try {
    const result = await openGroupBuy(selected.value.id)
    await load()
    const latest = buys.value.find((item) => item.id === result.id)
    if (latest) choose(latest)
    success.value = '공동구매를 공개했습니다.'
  } catch (cause) {
    handleError(cause)
  } finally {
    busy.value = false
  }
}

onMounted(() => { void load() })
</script>

<template>
  <div class="dashboard">
    <div class="page-heading">
      <div>
        <p class="eyebrow">운영자 공간</p>
        <h1>내 공동구매</h1>
        <p class="muted">상품과 대표 이미지를 준비한 뒤 초안을 만들고 공개하세요.</p>
      </div>
      <button class="button secondary" type="button" @click="emit('back')">내 상품으로</button>
    </div>
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <p v-if="success" class="notice success" role="status">{{ success }}</p>
    <p v-if="loading" class="muted" aria-live="polite">공동구매를 불러오는 중입니다.</p>
    <div class="dashboard-grid">
      <section class="panel">
        <div class="list-heading catalog-list-heading">
          <h2>등록한 공동구매</h2>
          <button class="button secondary" type="button" @click="newDraft">새 초안</button>
        </div>
        <p v-if="!loading && buys.length === 0" class="empty-state">등록한 공동구매가 없습니다.</p>
        <ul class="product-list">
          <li v-for="item in buys" :key="item.id">
            <button class="product-item" :class="{ active: selectedId === item.id }" type="button" @click="choose(item)">
              <span class="product-name">{{ item.title }}</span>
              <span class="product-category">{{ statusText(item.status) }}</span>
            </button>
          </li>
        </ul>
      </section>
      <section class="panel">
        <h2>{{ selected ? '공동구매 정보' : '공동구매 초안 만들기' }}</h2>
        <form class="form-stack" @submit.prevent="save">
          <label for="buy-product">상품</label>
          <select id="buy-product" v-model.number="productId" :disabled="!!selected" required>
            <option v-for="product in products" :key="product.id" :value="product.id">{{ product.name }}</option>
          </select>
          <label for="buy-title">제목</label>
          <input id="buy-title" v-model="title" maxlength="120" :disabled="selected?.status !== undefined && selected.status !== 'DRAFT'" required />
          <label for="buy-price">개당 가격(원)</label>
          <input id="buy-price" v-model.number="unitPrice" type="number" min="1" step="1" :disabled="selected?.status !== undefined && selected.status !== 'DRAFT'" required />
          <label for="buy-target">목표 수량</label>
          <input id="buy-target" v-model.number="targetQuantity" type="number" min="1" step="1" :disabled="selected?.status !== undefined && selected.status !== 'DRAFT'" required />
          <label for="buy-max">최대 수량</label>
          <input id="buy-max" v-model.number="maxQuantity" type="number" min="1" step="1" :disabled="selected?.status !== undefined && selected.status !== 'DRAFT'" required />
          <label for="buy-start">모집 시작</label>
          <input id="buy-start" v-model="startsAt" type="datetime-local" :disabled="selected?.status !== undefined && selected.status !== 'DRAFT'" required />
          <label for="buy-end">모집 마감</label>
          <input id="buy-end" v-model="endsAt" type="datetime-local" :disabled="selected?.status !== undefined && selected.status !== 'DRAFT'" required />
          <button v-if="!selected || selected.status === 'DRAFT'" class="button" type="submit"
            :disabled="busy || products.length === 0">{{ selected ? '초안 수정' : '초안 생성' }}</button>
        </form>
        <template v-if="selected">
          <div class="section-divider"></div>
          <p>상태: <strong>{{ statusText(selected.status) }}</strong></p>
          <p>결제 완료 {{ selected.paidQuantity }}개 / 목표 {{ selected.targetQuantity }}개</p>
          <p v-if="selected.finalPaidQuantity !== null">
            성립 판정 당시 결제 완료 {{ selected.finalPaidQuantity }}개
          </p>
          <p v-if="selected.status === 'CLOSING'" class="muted">
            결제 대기 주문을 정리한 뒤 성공 여부가 확정됩니다.
          </p>
          <p v-if="selected.status === 'FAILED'" class="muted">
            결제 완료 주문의 취소·포인트 복원을 처리하고 있습니다. 아래 주문 상태를 확인해 주세요.
          </p>
          <button v-if="selected.status === 'DRAFT'" class="button secondary" type="button"
            :disabled="busy" @click="publish">공동구매 공개</button>
          <button class="button secondary refresh-button" type="button" :disabled="loading"
            @click="load(); loadOrders(orders?.number ?? 0)">상태 새로고침</button>
        </template>
        <p v-if="products.length === 0" class="empty-state">먼저 상품을 등록해 주세요.</p>
      </section>
    </div>
    <section v-if="selected" class="panel operator-orders">
      <h2>이 공동구매의 주문</h2>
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
      <ul v-if="orders?.content.length" class="operator-order-list">
        <li v-for="order in orders.content" :key="order.id">
          <strong>#{{ order.id }} · {{ order.status }}</strong>
          <span>{{ order.quantity }}개 · {{ order.totalPrice.toLocaleString() }}원</span>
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
          <div v-if="order.returnStatus === 'REQUESTED'" class="return-review">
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
          <span class="muted">{{ new Date(order.createdAt).toLocaleString('ko-KR') }}</span>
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
    <section v-if="selected?.status === 'SUCCEEDED'" class="panel operator-orders">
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
