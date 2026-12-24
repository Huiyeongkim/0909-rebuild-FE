<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ApiRequestError, createGroupBuy, listOwnGroupBuys, openGroupBuy, requestMessage,
  updateGroupBuy } from '../api'
import type { GroupBuy, GroupBuyInput, Product } from '../types'

const props = defineProps<{ products: Product[] }>()
const emit = defineEmits<{ back: []; 'session-expired': [] }>()
const buys = ref<GroupBuy[]>([])
const selectedId = ref<number | null>(null)
const selected = computed(() => buys.value.find((item) => item.id === selectedId.value) ?? null)
const busy = ref(false)
const loading = ref(true)
const error = ref('')
const success = ref('')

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

function choose(item: GroupBuy) {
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
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    buys.value = await listOwnGroupBuys()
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
              <span class="product-category">{{ item.status }}</span>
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
          <p>상태: <strong>{{ selected.status }}</strong></p>
          <p>결제 완료 {{ selected.paidQuantity }}개 / 목표 {{ selected.targetQuantity }}개</p>
          <button v-if="selected.status === 'DRAFT'" class="button secondary" type="button"
            :disabled="busy" @click="publish">공동구매 공개</button>
        </template>
        <p v-if="products.length === 0" class="empty-state">먼저 상품을 등록해 주세요.</p>
      </section>
    </div>
  </div>
</template>
