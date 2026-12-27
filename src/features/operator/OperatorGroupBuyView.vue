<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ApiRequestError, approveOrderReturn, createGroupBuy, deleteGroupBuy, listOwnGroupBuys, scheduleGroupBuy,
  rejectOrderReturn, requestMessage, listOperatorOrders, listRefundExclusions,
  listSettlementCandidates, updateGroupBuy } from '../../api'
import { isoFromKoreaHour, koreaHourSlot } from './groupBuyScheduleTime'
import { discountLabel } from './groupBuyDiscount'
import type { GroupBuy, GroupBuyInput, OrderPage, OrderStatus, Product, SettlementCandidatePage,
  RefundExclusionPage, ShipmentStatus } from '../../types'

const props = defineProps<{
  products: Product[]; initialGroupBuyId?: number; initialOrderId?: number | null;
  initialScreen?: 'list' | 'new' | 'edit'
}>()
const emit = defineEmits<{
  'session-expired': []; 'open-group-buy': [id: number]; 'show-list': [];
  'new-group-buy': []; 'edit-group-buy': [id: number]
}>()
const buys = ref<GroupBuy[]>([])
const selectedId = ref<number | null>(null)
const selected = computed(() => buys.value.find((item) => item.id === selectedId.value) ?? null)
const screen = ref<'list' | 'detail' | 'form'>('list')
const groupBuyFilter = ref<'all' | 'draft' | 'scheduled' | 'open' | 'ended'>('all')
const filteredBuys = computed(() => buys.value.filter((item) => {
  if (groupBuyFilter.value === 'draft') return item.status === 'DRAFT'
  if (groupBuyFilter.value === 'scheduled') return item.status === 'SCHEDULED'
  if (groupBuyFilter.value === 'open') return item.status === 'OPEN' || item.status === 'CLOSING'
  if (groupBuyFilter.value === 'ended') return item.status === 'SUCCEEDED' || item.status === 'FAILED'
  return true
}))
const draftCount = computed(() => buys.value.filter((item) => item.status === 'DRAFT').length)
const scheduledCount = computed(() => buys.value.filter((item) => item.status === 'SCHEDULED').length)
const openCount = computed(() => buys.value.filter((item) => item.status === 'OPEN' || item.status === 'CLOSING').length)
const endedCount = computed(() => buys.value.filter((item) => item.status === 'SUCCEEDED' || item.status === 'FAILED').length)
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
const selectedProduct = computed(() => props.products.find((product) => product.id === productId.value) ?? null)
const title = ref('')
const unitPrice = ref<number | null>(null)
const discountPreview = computed(() => discountLabel(selectedProduct.value?.regularPrice ?? null, unitPrice.value))
const targetQuantity = ref<number | null>(null)
const maxQuantity = ref<number | null>(null)
const startDate = ref('')
const startHour = ref('')
const endDate = ref('')
const endHour = ref('')
const hourOptions = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'))
const schedulePreview = computed(() => startDate.value && startHour.value && endDate.value && endHour.value
  ? `${startDate.value} ${startHour.value}:00 공개 → ${endDate.value} ${endHour.value}:00 마감`
  : '')
const selectedTimesOnHour = computed(() => !!selected.value
  && !!koreaHourSlot(selected.value.startsAt).hour && !!koreaHourSlot(selected.value.endsAt).hour)

function statusText(status: GroupBuy['status']): string {
  return { DRAFT: '초안', SCHEDULED: '예약', OPEN: '모집 중', CLOSING: '마감 처리 중',
    SUCCEEDED: '성공', FAILED: '실패' }[status]
}

function orderStatusText(status: OrderStatus): string {
  return { PAYMENT_PENDING: '결제 대기', PAID: '결제 완료', EXPIRED: '결제 만료',
    CANCEL_REQUESTED: '취소 처리 중', CANCELLED: '취소 완료' }[status]
}

function shipmentText(status: ShipmentStatus): string {
  return { REQUESTED: '배송 요청', IN_TRANSIT: '배송 중', DELIVERED: '배송 완료',
    CANCELLED: '배송 취소', RETURNED: '반품 완료' }[status]
}

function fillForm(item: GroupBuy) {
  productId.value = item.productId
  title.value = item.title
  unitPrice.value = item.unitPrice
  targetQuantity.value = item.targetQuantity
  maxQuantity.value = item.maxQuantity
  const start = koreaHourSlot(item.startsAt)
  const end = koreaHourSlot(item.endsAt)
  startDate.value = start.date
  startHour.value = start.hour
  endDate.value = end.date
  endHour.value = end.hour
}

function choose(item: GroupBuy, initialOrderId: number | null = null, navigate = true) {
  screen.value = 'detail'
  window.scrollTo(0, 0)
  selectedId.value = item.id
  fillForm(item)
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
  if (navigate) emit('open-group-buy', item.id)
}

function newDraft(navigate = true) {
  screen.value = 'form'
  window.scrollTo(0, 0)
  selectedId.value = null
  productId.value = props.products[0]?.id ?? 0
  title.value = ''
  unitPrice.value = null
  targetQuantity.value = null
  maxQuantity.value = null
  startDate.value = ''
  startHour.value = ''
  endDate.value = ''
  endHour.value = ''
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
  if (navigate) emit('new-group-buy')
}

function editDraft() {
  if (!selected.value || !['DRAFT', 'SCHEDULED'].includes(selected.value.status)
    || (selected.value.status === 'SCHEDULED' && new Date(selected.value.startsAt).getTime() <= Date.now())) return
  fillForm(selected.value)
  screen.value = 'form'
  window.scrollTo(0, 0)
  error.value = ''
  success.value = ''
  emit('edit-group-buy', selected.value.id)
}

function editable(item: GroupBuy): boolean {
  return item.status === 'DRAFT'
    || (item.status === 'SCHEDULED' && new Date(item.startsAt).getTime() > Date.now())
}

function showDetail() {
  screen.value = 'detail'
  if (selectedId.value !== null) emit('open-group-buy', selectedId.value)
}

function showList() {
  screen.value = 'list'
  window.scrollTo(0, 0)
  error.value = ''
  success.value = ''
  emit('show-list')
}

async function loadOrders(page = 0) {
  if (selectedId.value === null) return
  const groupBuyId = selectedId.value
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
    if (selectedId.value === groupBuyId) orders.value = result
  } catch (cause) {
    if (selectedId.value === groupBuyId) {
      if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
      else ordersError.value = requestMessage(cause)
    }
  } finally {
    if (selectedId.value === groupBuyId) ordersLoading.value = false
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
      if (initial) {
        choose(initial, props.initialOrderId ?? null, false)
        if (props.initialScreen === 'edit') {
          if (editable(initial)) screen.value = 'form'
          else emit('open-group-buy', initial.id)
        }
      }
      else error.value = '공동구매를 찾을 수 없습니다.'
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
  const start = isoFromKoreaHour(startDate.value, startHour.value)
  const end = isoFromKoreaHour(endDate.value, endHour.value)
  if (!selectedProduct.value || selectedProduct.value.regularPrice === null) {
    error.value = '선택한 상품의 정가를 상품 관리에서 먼저 등록해 주세요.'
    return null
  }
  if (!productId.value || !title.value.trim() || title.value.trim().length > 120
    || !Number.isSafeInteger(price) || price === null || price < 1
    || !Number.isSafeInteger(target) || target === null || target < 1
    || !Number.isSafeInteger(max) || max === null || max < target
    || !start || !end || new Date(start).getTime() <= Date.now()
    || new Date(end).getTime() <= new Date(start).getTime()) {
    error.value = '상품·제목·가격·수량·모집 기간을 확인해 주세요. 시작은 미래의 정각이어야 합니다.'
    return null
  }
  return { productId: productId.value, title: title.value.trim(), unitPrice: price,
    targetQuantity: target, maxQuantity: max,
    startsAt: start, endsAt: end }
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
    success.value = '공동구매를 저장했습니다.'
  } catch (cause) {
    handleError(cause)
  } finally {
    busy.value = false
  }
}

async function schedule() {
  if (!selected.value || !window.confirm('설정한 시작 시각에 공동구매를 자동 공개할까요?')) return
  busy.value = true
  error.value = ''
  success.value = ''
  try {
    const result = await scheduleGroupBuy(selected.value.id)
    await load()
    const latest = buys.value.find((item) => item.id === result.id)
    if (latest) choose(latest)
    success.value = '공동구매 공개를 예약했습니다.'
  } catch (cause) {
    handleError(cause)
  } finally {
    busy.value = false
  }
}

async function remove() {
  if (!selected.value || !['DRAFT', 'SCHEDULED'].includes(selected.value.status)
    || !window.confirm('이 공동구매를 삭제할까요?')) return
  busy.value = true
  error.value = ''
  try {
    await deleteGroupBuy(selected.value.id)
    selectedId.value = null
    await load()
    showList()
    success.value = '공동구매를 삭제했습니다.'
  } catch (cause) {
    handleError(cause)
  } finally {
    busy.value = false
  }
}

onMounted(() => {
  if (props.initialScreen === 'new') newDraft(false)
  void load()
})

watch([() => props.initialGroupBuyId, () => props.initialScreen], ([id, nextScreen]) => {
  if (nextScreen === 'new') {
    if (screen.value !== 'form' || selectedId.value !== null) newDraft(false)
    return
  }
  if (!id) {
    screen.value = 'list'
    return
  }
  if (selectedId.value === id) {
    screen.value = nextScreen === 'edit' && selected.value && editable(selected.value) ? 'form' : 'detail'
    if (nextScreen === 'edit' && screen.value !== 'form') emit('open-group-buy', id)
    return
  }
  const item = buys.value.find((buy) => buy.id === id)
  if (item) {
    choose(item, props.initialOrderId ?? null, false)
    if (nextScreen === 'edit') {
      if (editable(item)) screen.value = 'form'
      else emit('open-group-buy', id)
    }
  }
  else if (!loading.value) error.value = '공동구매를 찾을 수 없습니다.'
})
</script>

<template>
  <div class="dashboard group-buy-dashboard">
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <p v-if="success" class="notice success" role="status">{{ success }}</p>
    <section v-if="screen === 'list'">
      <div class="page-heading group-buy-list-heading">
        <div>
          <h1>내 공동구매</h1>
          <p class="muted">모집 상태와 주문 현황을 한눈에 확인하세요.</p>
        </div>
        <button class="button" type="button" @click="newDraft()">+ 새 공동구매 만들기</button>
      </div>
      <p v-if="loading" class="muted" aria-live="polite">공동구매를 불러오는 중입니다.</p>
      <div class="group-buy-list-title"><h2>등록한 공동구매</h2><span>{{ buys.length }}건</span></div>
      <div class="group-buy-filters" aria-label="공동구매 상태 필터">
        <button type="button" :class="{ active: groupBuyFilter === 'all' }"
          :aria-pressed="groupBuyFilter === 'all'" @click="groupBuyFilter = 'all'">전체 {{ buys.length }}</button>
        <button type="button" :class="{ active: groupBuyFilter === 'draft' }"
          :aria-pressed="groupBuyFilter === 'draft'" @click="groupBuyFilter = 'draft'">초안 {{ draftCount }}</button>
        <button type="button" :class="{ active: groupBuyFilter === 'scheduled' }"
          :aria-pressed="groupBuyFilter === 'scheduled'" @click="groupBuyFilter = 'scheduled'">예약 {{ scheduledCount }}</button>
        <button type="button" :class="{ active: groupBuyFilter === 'open' }"
          :aria-pressed="groupBuyFilter === 'open'" @click="groupBuyFilter = 'open'">진행 중 {{ openCount }}</button>
        <button type="button" :class="{ active: groupBuyFilter === 'ended' }"
          :aria-pressed="groupBuyFilter === 'ended'" @click="groupBuyFilter = 'ended'">종료 {{ endedCount }}</button>
      </div>
      <div class="group-buy-table-head" aria-hidden="true"><span>공동구매</span><span>상태</span>
        <span>결제 완료 / 목표</span><span>모집 마감</span><span></span></div>
      <p v-if="!loading && !error && buys.length === 0" class="empty-state">등록한 공동구매가 없습니다.</p>
      <p v-else-if="!loading && !error && filteredBuys.length === 0" class="empty-state">
        해당 상태의 공동구매가 없습니다.</p>
      <ul class="group-buy-list">
        <li v-for="item in filteredBuys" :key="item.id">
          <button class="group-buy-row" type="button" @click="choose(item)">
            <strong class="group-buy-row-title">{{ item.title }}</strong>
            <span class="status-badge">{{ statusText(item.status) }}</span>
            <span class="group-buy-row-progress">{{ item.paidQuantity }}개 / {{ item.targetQuantity }}개</span>
            <span class="group-buy-row-end">{{ new Date(item.endsAt).toLocaleDateString('ko-KR') }}</span>
            <span class="group-buy-row-arrow" aria-hidden="true">›</span>
          </button>
        </li>
      </ul>
    </section>

    <section v-if="screen === 'form'">
      <button class="catalog-back" type="button" @click="selected ? showDetail() : showList()">
        {{ selected ? '← 공동구매 상세' : '← 내 공동구매' }}</button>
      <div class="page-heading">
        <div>
          <h1>{{ selected ? '공동구매 수정' : '새 공동구매 만들기' }}</h1>
          <p class="muted">모집 날짜와 매시 정각의 시작·마감 시각을 선택하세요.</p>
        </div>
      </div>
      <p v-if="products.length === 0" class="empty-state">먼저 상품을 등록해 주세요.</p>
      <form class="group-buy-form" @submit.prevent="save">
        <div class="group-buy-form-field wide"><label for="buy-product">상품</label>
          <select id="buy-product" v-model.number="productId" :disabled="!!selected" required>
            <option v-for="product in products" :key="product.id" :value="product.id">{{ product.name }}</option>
          </select></div>
        <div class="group-buy-form-field wide"><label for="buy-title">제목</label>
          <input id="buy-title" v-model="title" maxlength="120" required /></div>
        <div class="group-buy-form-field"><label for="buy-regular-price">상품 정가</label>
          <output id="buy-regular-price" class="group-buy-regular-price">{{ selectedProduct?.regularPrice === null || !selectedProduct
            ? '정가 미등록' : `${selectedProduct.regularPrice.toLocaleString()}원` }}</output></div>
        <div class="group-buy-form-field"><label for="buy-price">공동구매 가격(원)</label>
          <input id="buy-price" v-model.number="unitPrice" type="number" min="1" step="1" required /></div>
        <p v-if="selectedProduct && selectedProduct.regularPrice === null" class="group-buy-price-hint">
          상품 관리에서 이 상품의 정가를 등록한 뒤 공동구매를 만들어 주세요.</p>
        <p v-else-if="discountPreview" class="group-buy-price-hint" aria-live="polite">{{ discountPreview }}</p>
        <div class="group-buy-form-field"><label for="buy-target">목표 수량</label>
          <input id="buy-target" v-model.number="targetQuantity" type="number" min="1" step="1" required /></div>
        <div class="group-buy-form-field wide"><label for="buy-max">최대 수량</label>
          <input id="buy-max" v-model.number="maxQuantity" type="number" min="1" step="1" required /></div>
        <div class="group-buy-time-section">
          <div class="group-buy-time-heading"><h2>모집 기간</h2><span>한국 시간 (KST) · 매시 정각</span></div>
          <div class="group-buy-time-grid">
            <div class="group-buy-form-field">
              <span class="group-buy-time-label">모집 시작</span>
              <div class="group-buy-time-inputs">
                <label class="sr-only" for="buy-start-date">모집 시작 날짜</label>
                <input id="buy-start-date" v-model="startDate" type="date" required />
                <label class="sr-only" for="buy-start-hour">모집 시작 시각</label>
                <select id="buy-start-hour" v-model="startHour" required>
                  <option disabled value="">시각 선택</option>
                  <option v-for="hour in hourOptions" :key="hour" :value="hour">{{ hour }}:00</option>
                </select>
              </div>
            </div>
            <div class="group-buy-form-field">
              <span class="group-buy-time-label">모집 마감</span>
              <div class="group-buy-time-inputs">
                <label class="sr-only" for="buy-end-date">모집 마감 날짜</label>
                <input id="buy-end-date" v-model="endDate" type="date" required />
                <label class="sr-only" for="buy-end-hour">모집 마감 시각</label>
                <select id="buy-end-hour" v-model="endHour" required>
                  <option disabled value="">시각 선택</option>
                  <option v-for="hour in hourOptions" :key="hour" :value="hour">{{ hour }}:00</option>
                </select>
              </div>
            </div>
          </div>
          <p v-if="selected && (!startHour || !endHour)" class="group-buy-time-hint">
            기존 시각이 정각이 아닙니다. 시작·마감 시각을 다시 선택해 주세요.</p>
          <p v-else class="group-buy-time-hint">시작은 미래의 정각, 마감은 시작보다 늦은 정각으로 선택해 주세요.</p>
          <p v-if="schedulePreview" class="group-buy-time-preview">예약 시 자동 진행 · {{ schedulePreview }}</p>
        </div>
        <button class="button group-buy-form-submit" type="submit"
          :disabled="busy || !selectedProduct || selectedProduct.regularPrice === null">
          {{ busy ? '저장 중...' : selected ? '변경 저장' : '공동구매 만들기' }}</button>
      </form>
    </section>

    <template v-if="screen === 'detail' && selected">
      <button class="catalog-back" type="button" @click="showList()">← 내 공동구매</button>
      <div class="page-heading group-buy-detail-heading">
        <div>
          <h1>{{ selected.title }}</h1>
          <p class="muted">선택한 공동구매의 모집과 주문 상태를 확인하세요.</p>
        </div>
        <span class="status-badge">{{ statusText(selected.status) }}</span>
      </div>
      <div class="group-buy-overview">
        <div><span>결제 완료</span><strong>{{ selected.paidQuantity }}개</strong></div>
        <div><span>목표 수량</span><strong>{{ selected.targetQuantity }}개</strong></div>
        <div><span>모집 마감</span><strong>{{ new Date(selected.endsAt).toLocaleDateString('ko-KR') }}</strong></div>
      </div>
      <p v-if="selected.finalPaidQuantity !== null" class="muted">
        성립 판정 당시 결제 완료 {{ selected.finalPaidQuantity }}개
      </p>
      <p v-if="selected.status === 'CLOSING'" class="muted">
        결제 대기 주문을 정리한 뒤 성공 여부가 확정됩니다.</p>
      <p v-if="selected.status === 'FAILED'" class="muted">
        결제 완료 주문의 취소·포인트 복원을 처리하고 있습니다. 아래 주문 상태를 확인해 주세요.</p>
      <div v-if="selected.status === 'DRAFT' || selected.status === 'SCHEDULED'" class="group-buy-detail-actions">
        <button v-if="selected.status === 'DRAFT' || new Date(selected.startsAt).getTime() > Date.now()"
          class="button secondary" type="button" :disabled="busy" @click="editDraft">공동구매 수정</button>
        <button v-if="selected.status === 'DRAFT'" class="button" type="button"
          :disabled="busy || !selected.thumbnailUrl || !selectedTimesOnHour
            || Date.now() >= new Date(selected.startsAt).getTime()
            || Date.now() >= new Date(selected.endsAt).getTime()"
          @click="schedule">자동 공개 예약</button>
        <button class="button secondary" type="button" :disabled="busy" @click="remove">공동구매 삭제</button>
      </div>
      <p v-if="selected.status === 'DRAFT' && !selected.thumbnailUrl" class="muted">
        예약하려면 상품에 대표 이미지를 등록해 주세요.</p>
      <p v-if="selected.status === 'DRAFT' && !selectedTimesOnHour" class="muted">
        예약하려면 시작·마감 시각을 매시 정각으로 수정해 주세요.</p>
      <p v-if="selected.status === 'DRAFT' && Date.now() >= new Date(selected.startsAt).getTime()"
        class="muted">모집 시작 시각이 지났습니다. 미래의 정각으로 수정한 뒤 예약해 주세요.</p>
      <p v-if="selected.status === 'DRAFT' && Date.now() >= new Date(selected.endsAt).getTime()"
        class="muted">모집 마감 시각이 지났습니다. 기간을 수정한 뒤 예약해 주세요.</p>
      <p v-if="selected.status === 'SCHEDULED'" class="muted">
        {{ new Date(selected.startsAt).toLocaleString('ko-KR') }}에 자동 공개됩니다.</p>
      <section class="group-buy-orders-section">
        <div class="group-buy-section-heading"><h2>주문 내역</h2>
          <button class="button secondary" type="button" :disabled="loading"
            @click="load(); loadOrders(orders?.number ?? 0)">상태 새로고침</button></div>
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
            <strong>#{{ order.id }}</strong>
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
      <details class="group-buy-info">
        <summary>공동구매 기본 정보</summary>
        <dl>
          <div><dt>상품</dt><dd>{{ selected.productName }}</dd></div>
          <div><dt>개당 가격</dt><dd>{{ selected.unitPrice.toLocaleString() }}원</dd></div>
          <div><dt>모집 시작</dt><dd>{{ new Date(selected.startsAt).toLocaleString('ko-KR') }}</dd></div>
          <div><dt>모집 마감</dt><dd>{{ new Date(selected.endsAt).toLocaleString('ko-KR') }}</dd></div>
          <div><dt>최대 수량</dt><dd>{{ selected.maxQuantity }}개</dd></div>
        </dl>
      </details>
    <section v-if="selected.status === 'SUCCEEDED'" class="group-buy-settlement-section">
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
    </template>
  </div>
</template>
