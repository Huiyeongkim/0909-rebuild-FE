<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ApiRequestError, createGroupBuy, deleteGroupBuy, listOwnGroupBuys, scheduleGroupBuy,
  requestMessage, updateGroupBuy } from '../../api'
import { isoFromKoreaHour, koreaHourSlot } from './groupBuyScheduleTime'
import OperatorOrdersPanel from './OperatorOrdersPanel.vue'
import { discountLabel } from './groupBuyDiscount'
import type { GroupBuy, GroupBuyInput, Product } from '../../types'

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
const screen = ref<'list' | 'detail' | 'form' | 'not-found'>('list')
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

function choose(item: GroupBuy, navigate = true) {
  screen.value = 'detail'
  window.scrollTo(0, 0)
  selectedId.value = item.id
  fillForm(item)
  error.value = ''
  success.value = ''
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
  if (navigate) emit('new-group-buy')
}

function editDraft() {
  if (!matchesRoute() || !selected.value || !['DRAFT', 'SCHEDULED'].includes(selected.value.status)
    || (selected.value.status === 'SCHEDULED' && new Date(selected.value.startsAt).getTime() <= Date.now())) return
  fillForm(selected.value)
  screen.value = 'form'
  window.scrollTo(0, 0)
  error.value = ''
  success.value = ''
  emit('edit-group-buy', selected.value.id)
}

function showNotFound() {
  selectedId.value = null
  screen.value = 'not-found'
  error.value = '공동구매를 찾을 수 없습니다.'
}

function matchesRoute(): boolean {
  return selectedId.value !== null && selectedId.value === props.initialGroupBuyId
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

async function load() {
  loading.value = true
  error.value = ''
  try {
    buys.value = await listOwnGroupBuys()
    if (props.initialGroupBuyId && selectedId.value === null) {
      const initial = buys.value.find((item) => item.id === props.initialGroupBuyId)
      if (initial) {
        choose(initial, false)
        if (props.initialScreen === 'edit') {
          if (editable(initial)) screen.value = 'form'
          else emit('open-group-buy', initial.id)
        }
      }
      else showNotFound()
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
  if (props.initialScreen === 'edit' && !matchesRoute()) return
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
  if (!matchesRoute() || !selected.value || !window.confirm('설정한 시작 시각에 공동구매를 자동 공개할까요?')) return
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
  if (!matchesRoute() || !selected.value || !['DRAFT', 'SCHEDULED'].includes(selected.value.status)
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
    choose(item, false)
    if (nextScreen === 'edit') {
      if (editable(item)) screen.value = 'form'
      else emit('open-group-buy', id)
    }
  }
  else {
    selectedId.value = null
    if (!loading.value) showNotFound()
    else screen.value = 'list'
  }
})
</script>

<template>
  <div class="dashboard group-buy-dashboard">
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <p v-if="success" class="notice success" role="status">{{ success }}</p>
    <section v-if="screen === 'not-found'">
      <button class="catalog-back" type="button" @click="showList">← 내 공동구매</button>
    </section>
    <section v-else-if="screen === 'list'">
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
      <OperatorOrdersPanel :key="selected.id" :group-buy-id="selected.id" :initial-order-id="initialOrderId"
        :can-settle="selected.status === 'SUCCEEDED'" @session-expired="emit('session-expired')" />
      <details class="group-buy-info">
        <summary>공동구매 기본 정보</summary>
        <dl>
          <div><dt>상품</dt><dd>{{ selected.productName }}</dd></div>
          <div><dt>개당 가격</dt><dd>{{ selected.unitPrice.toLocaleString() }}원</dd></div>
          <div><dt>모집 시작</dt><dd>{{ new Date(selected.startsAt).toLocaleString('ko-KR') }}</dd></div>
          <div><dt>모집 마감</dt><dd>{{ new Date(selected.endsAt).toLocaleString('ko-KR') }}</dd></div>
          <div><dt>최대 수량</dt><dd>{{ selected.maxQuantity }}개</dd></div>
          <div v-if="selected.availableQuantity !== undefined"><dt>재고·모집 한도 내 구매 가능</dt><dd>{{ selected.availableQuantity }}개</dd></div>
        </dl>
      </details>
    </template>
  </div>
</template>
