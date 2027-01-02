<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { ApiRequestError, configureProductInventory, configureProductSale, createProduct, deleteProduct, deleteProductImage, getProduct, listOwnGroupBuys, listProducts, productImageUrl,
  requestMessage, updateProduct, uploadProductImage } from '../../api'
import type { GroupBuy, Product, ProductImage, ProductInput } from '../../types'

const props = defineProps<{
  initialProducts: Product[]; initialProductId?: number; initialScreen?: 'list' | 'create' | 'detail' | 'edit'
}>()
const emit = defineEmits<{ 'session-expired': []; 'products-updated': [products: Product[]];
  'open-group-buy': [id: number]; 'open-product': [id: number]; 'new-product': [];
  'edit-product': [id: number]; 'show-list': [] }>()

const products = ref<Product[]>(props.initialProducts)
const buys = ref<GroupBuy[]>([])
const screen = ref<'list' | 'create' | 'detail' | 'edit'>('list')
const selectedId = ref<number | null>(null)
const selected = computed(() => products.value.find((product) => product.id === selectedId.value) ?? null)
const relatedBuys = computed(() => buys.value.filter((buy) => buy.productId === selectedId.value))
const hasPublishedBuy = computed(() => !!selected.value?.salePublishedAt || relatedBuys.value.some((buy) =>
  ['OPEN', 'CLOSING', 'SUCCEEDED', 'FAILED'].includes(buy.status)))
const hasUnfinishedBuy = computed(() => relatedBuys.value.some((buy) =>
  ['DRAFT', 'SCHEDULED', 'OPEN', 'CLOSING'].includes(buy.status)))
const canDelete = computed(() => !!selected.value && buysLoaded.value && !hasUnfinishedBuy.value && !selected.value.saleEnabled && !(selected.value.reservedQuantity ?? 0))
const canEdit = computed(() => !!selected.value && buysLoaded.value && !hasPublishedBuy.value)
const canRegisterLegacyPrice = computed(() => !!selected.value && buysLoaded.value
  && hasPublishedBuy.value && selected.value.regularPrice === null)
const busy = ref(false)
const detailsLoading = ref(false)
let detailRequest = 0
onUnmounted(() => { detailRequest++ })
const buysLoading = ref(true)
const buysLoaded = ref(false)
const error = ref('')
const success = ref('')

const salePrice = ref<number | null>(null)
const saleStock = ref<number | null>(0)
const saleEnabled = ref(false)

async function saveSale() {
  if (!selected.value) return
  if (salePrice.value === null || !Number.isSafeInteger(salePrice.value) || salePrice.value < 1) {
    error.value = '일반 판매가를 확인해 주세요.'
    return
  }
  const id = selected.value.id
  await perform(async () => {
    await configureProductSale(id, { salePrice: salePrice.value!, saleEnabled: saleEnabled.value })
    await refresh(id)
  }, '일반 판매 설정을 저장했습니다.')
}

async function saveInventory() {
  if (!selected.value) return
  if (saleStock.value === null || !Number.isSafeInteger(saleStock.value)
    || saleStock.value < (selected.value.reservedQuantity ?? 0) || saleStock.value > 2147483647) {
    error.value = '상품 재고는 결제 대기 확보 수량 이상의 정수여야 합니다.'
    return
  }
  const id = selected.value.id
  const stock = saleStock.value
  await perform(async () => {
    await configureProductInventory(id, stock)
    await refresh(id)
  }, '공통 상품 재고를 저장했습니다.')
}

const newName = ref('')
const newDescription = ref('')
const newCategory = ref('')
const newRegularPrice = ref<number | null>(null)
const editName = ref(selected.value?.name ?? '')
const editDescription = ref(selected.value?.description ?? '')
const editCategory = ref(selected.value?.category ?? '')
const editRegularPrice = ref<number | null>(selected.value?.regularPrice ?? null)
const imageKind = ref<ProductImage['kind']>('THUMBNAIL')
const imageFile = ref<File | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)

function setSelected(product: Product) {
  selectedId.value = product.id
  salePrice.value = product.salePrice ?? product.regularPrice
  saleStock.value = product.stockQuantity ?? 0
  saleEnabled.value = product.saleEnabled ?? false
  editName.value = product.name
  editDescription.value = product.description
  editCategory.value = product.category
  editRegularPrice.value = product.regularPrice
  error.value = ''
  success.value = ''
  screen.value = 'detail'
  window.scrollTo(0, 0)
}

function statusText(status: GroupBuy['status']): string {
  return { DRAFT: '초안', SCHEDULED: '예약', OPEN: '모집 중', CLOSING: '마감 처리 중',
    SUCCEEDED: '성공', FAILED: '실패' }[status]
}

async function loadBuys() {
  buysLoading.value = true
  try {
    buys.value = await listOwnGroupBuys()
    buysLoaded.value = true
    if (props.initialScreen === 'edit' && selected.value
      && !canEdit.value && !canRegisterLegacyPrice.value) {
      screen.value = 'detail'
      emit('open-product', selected.value.id)
    }
  } catch (cause) {
    buysLoaded.value = false
    if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
    else error.value = requestMessage(cause)
  } finally {
    buysLoading.value = false
  }
}

onMounted(() => {
  if (props.initialProductId) void selectProduct(props.initialProductId, false)
  else {
    if (props.initialScreen === 'create') showCreate(false)
    void loadBuys()
  }
})

async function selectProduct(productId: number, navigate = true) {
  if (navigate && (busy.value || detailsLoading.value)) return
  const current = ++detailRequest
  selectedId.value = null
  detailsLoading.value = true
  error.value = ''
  try {
    const latest = await getProduct(productId)
    if (current !== detailRequest || (!navigate && props.initialProductId !== productId)) return
    products.value = products.value.some((item) => item.id === latest.id)
      ? products.value.map((item) => item.id === latest.id ? latest : item) : [...products.value, latest]
    setSelected(latest)
    if (props.initialScreen === 'edit' && !navigate) screen.value = 'edit'
    if (navigate) emit('open-product', productId)
    if (!buysLoaded.value) await loadBuys()
  } catch (cause) {
    if (current !== detailRequest) return
    if (cause instanceof ApiRequestError && cause.status === 401) {
      emit('session-expired')
    } else {
      error.value = requestMessage(cause)
    }
  } finally {
    if (current === detailRequest) detailsLoading.value = false
  }
}

async function refresh(selectedProductId: number | null = selectedId.value) {
  products.value = await listProducts()
  buys.value = await listOwnGroupBuys()
  buysLoaded.value = true
  emit('products-updated', products.value)
  const next = products.value.find((product) => product.id === selectedProductId)
  if (next) {
    setSelected(next)
  } else {
    selectedId.value = null
    screen.value = 'list'
  }
}

function showList(navigate = true) {
  detailRequest++
  detailsLoading.value = false
  screen.value = 'list'
  error.value = ''
  success.value = ''
  window.scrollTo(0, 0)
  if (navigate) emit('show-list')
}

function showCreate(navigate = true) {
  detailRequest++
  detailsLoading.value = false
  screen.value = 'create'
  error.value = ''
  success.value = ''
  window.scrollTo(0, 0)
  if (navigate) emit('new-product')
}

function showDetail() {
  screen.value = 'detail'
  if (selectedId.value !== null) emit('open-product', selectedId.value)
}

function showEdit() {
  if (selectedId.value === null) return
  screen.value = 'edit'
  emit('edit-product', selectedId.value)
}

function validInput(name: string, description: string, category: string,
  regularPrice: number | null): ProductInput | null {
  const input = { name: name.trim(), description: description.trim(), category: category.trim(), regularPrice }
  if (!input.name || !input.description || !input.category
    || input.name.length > 120 || input.description.length > 2000 || input.category.length > 60
    || !Number.isSafeInteger(input.regularPrice) || input.regularPrice === null || input.regularPrice < 1) {
    error.value = '이름·설명·카테고리와 1원 이상의 정가를 확인해 주세요.'
    return null
  }
  return { ...input, regularPrice: input.regularPrice }
}

async function perform(action: () => Promise<void>, message: string) {
  busy.value = true
  error.value = ''
  success.value = ''
  try {
    await action()
    success.value = message
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) {
      emit('session-expired')
    } else {
      error.value = requestMessage(cause)
    }
  } finally {
    busy.value = false
  }
}

async function create() {
  const input = validInput(newName.value, newDescription.value, newCategory.value, newRegularPrice.value)
  if (!input) return
  await perform(async () => {
    const product = await createProduct(input)
    await refresh(product.id)
    emit('open-product', product.id)
    newName.value = ''
    newDescription.value = ''
    newCategory.value = ''
    newRegularPrice.value = null
  }, '상품을 등록했습니다.')
}

async function save() {
  if (!selected.value || (!canEdit.value && !canRegisterLegacyPrice.value)) return
  const input = validInput(editName.value, editDescription.value, editCategory.value, editRegularPrice.value)
  if (!input) return
  const id = selected.value.id
  const priceOnly = canRegisterLegacyPrice.value
  await perform(async () => {
    await updateProduct(id, priceOnly ? { regularPrice: input.regularPrice } : input)
    await refresh(id)
    screen.value = 'detail'
    emit('open-product', id)
  }, priceOnly ? '정가를 등록했습니다.' : '상품 정보를 수정했습니다.')
}

async function removeProduct() {
  if (!selected.value || !canDelete.value) return
  const id = selected.value.id
  const message = relatedBuys.value.length === 0 && !selected.value.salePublishedAt
    ? '이 상품을 영구 삭제할까요?' : '이 상품을 판매 목록에서 보관할까요? 종료된 공동구매 이력은 유지됩니다.'
  if (!window.confirm(message)) return
  const wasLinked = relatedBuys.value.length > 0 || !!selected.value.salePublishedAt
  await perform(async () => {
    await deleteProduct(id)
    await refresh(null)
    emit('show-list')
  }, wasLinked ? '상품을 보관했습니다.' : '상품을 삭제했습니다.')
}

function onFileChange(event: Event) {
  imageFile.value = (event.target as HTMLInputElement).files?.[0] ?? null
}

async function upload() {
  if (!selected.value || !canEdit.value || !imageFile.value) {
    error.value = '이미지 파일을 선택해 주세요.'
    return
  }
  if (imageFile.value.size > 5 * 1024 * 1024) {
    error.value = '이미지 파일은 5MB 이하로 선택해 주세요.'
    return
  }
  const id = selected.value.id
  const file = imageFile.value
  await perform(async () => {
    await uploadProductImage(id, imageKind.value, file)
    await refresh(id)
    imageFile.value = null
    if (fileInput.value) fileInput.value.value = ''
  }, '이미지를 추가했습니다.')
}

async function removeImage(url: string) {
  if (!selected.value || !canEdit.value) return
  const match = url.match(/\/(\d+)$/)
  if (!match || !window.confirm('이미지를 삭제할까요?')) return
  const id = selected.value.id
  await perform(async () => {
    await deleteProductImage(id, Number(match[1]))
    await refresh(id)
  }, '이미지를 삭제했습니다.')
}

watch([() => props.initialProductId, () => props.initialScreen], ([id, nextScreen]) => {
  if (nextScreen === 'create' || !id) {
    detailRequest++
    detailsLoading.value = false
  }
  if (nextScreen === 'create') {
    if (screen.value !== 'create') showCreate(false)
  } else if (!id) {
    if (screen.value !== 'list') showList(false)
  } else if (selectedId.value === id) {
    screen.value = nextScreen === 'edit' ? 'edit' : 'detail'
  } else {
    void selectProduct(id, false)
  }
})
</script>

<template>
  <div class="dashboard product-dashboard">
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <p v-if="success" class="notice success" role="status">{{ success }}</p>
    <p v-if="busy" class="muted" aria-live="polite">처리 중입니다.</p>
    <p v-if="detailsLoading" class="muted" role="status">상품 정보를 불러오는 중입니다.</p>

    <section v-if="screen === 'list'">
      <div class="page-heading product-list-heading">
        <div>
          <p class="eyebrow">판매 관리</p>
          <h1>상품 관리</h1>
          <p class="muted">상품과 연결된 공동구매를 확인하고 관리하세요.</p>
        </div>
        <button class="button" type="button" @click="showCreate()">+ 상품 등록</button>
      </div>
      <div class="group-buy-list-title"><h2>내 상품</h2><span>{{ products.length }}개</span></div>
      <p v-if="buysLoading" class="muted" aria-live="polite">공동구매를 불러오는 중입니다.</p>
      <div class="product-table-head" aria-hidden="true">
        <span>상품</span><span>카테고리</span><span>연결된 공동구매</span><span></span>
      </div>
      <p v-if="products.length === 0" class="empty-state">등록한 상품이 없습니다.</p>
      <ul v-else class="product-management-list">
        <li v-for="product in products" :key="product.id">
          <button class="product-management-row" type="button" :disabled="busy || detailsLoading"
            @click="selectProduct(product.id)">
            <strong>{{ product.name }}</strong>
            <span>{{ product.category }}</span>
            <span>{{ buys.filter((buy) => buy.productId === product.id).length }}건</span>
            <span class="group-buy-row-arrow" aria-hidden="true">›</span>
          </button>
        </li>
      </ul>
    </section>

    <section v-else-if="screen === 'create'">
      <button class="catalog-back" type="button" @click="showList()">← 상품 관리</button>
      <div class="page-heading"><div><h1>상품 등록</h1>
        <p class="muted">상품 정보를 등록한 뒤 이미지와 공동구매를 추가할 수 있습니다.</p></div></div>
      <form class="form-stack product-edit-form" @submit.prevent="create">
        <label for="new-name">이름</label>
        <input id="new-name" v-model="newName" maxlength="120" required placeholder="상품 이름" />
        <label for="new-category">카테고리</label>
        <input id="new-category" v-model="newCategory" maxlength="60" required placeholder="예: 생활" />
        <label for="new-regular-price">정가(원)</label>
        <input id="new-regular-price" v-model.number="newRegularPrice" type="number" min="1" step="1" required />
        <label for="new-description">설명</label>
        <textarea id="new-description" v-model="newDescription" maxlength="2000" rows="4"
          required placeholder="상품을 소개해 주세요."></textarea>
        <button class="button" type="submit" :disabled="busy">상품 등록</button>
      </form>
    </section>

    <section v-else-if="selected">
        <button class="catalog-back" type="button" @click="screen === 'edit' ? showDetail() : showList()">
        {{ screen === 'edit' ? '← 상품 상세' : '← 상품 관리' }}</button>
      <template v-if="screen === 'edit'">
        <div class="page-heading"><div><h1>{{ canRegisterLegacyPrice ? '정가 등록' : '상품 수정' }}</h1>
          <p class="muted">{{ canRegisterLegacyPrice
            ? '기존 공개 상품의 빠진 정가를 한 번 등록할 수 있습니다.'
            : '공동구매 공개 전까지 상품 정보를 변경할 수 있습니다.' }}</p></div></div>
        <form class="form-stack product-edit-form" @submit.prevent="save">
          <template v-if="canEdit">
            <label for="edit-name">이름</label>
            <input id="edit-name" v-model="editName" maxlength="120" required />
            <label for="edit-category">카테고리</label>
            <input id="edit-category" v-model="editCategory" maxlength="60" required />
            <label for="edit-description">설명</label>
            <textarea id="edit-description" v-model="editDescription" maxlength="2000" rows="4" required></textarea>
          </template>
          <label for="edit-regular-price">정가(원)</label>
          <input id="edit-regular-price" v-model.number="editRegularPrice" type="number"
            min="1" step="1" required />
          <button class="button" type="submit" :disabled="busy || (!canEdit && !canRegisterLegacyPrice)">
            {{ canRegisterLegacyPrice ? '정가 등록' : '변경 저장' }}</button>
        </form>
      </template>

      <template v-else>
        <div class="page-heading product-detail-heading">
          <div><p class="eyebrow">{{ selected.category }}</p><h1>{{ selected.name }}</h1>
            <p class="muted">상품 #{{ selected.id }}</p></div>
          <div class="product-actions">
            <button v-if="canEdit" class="button secondary" type="button" :disabled="busy"
              @click="showEdit">상품 수정</button>
            <button v-else-if="canRegisterLegacyPrice" class="button secondary" type="button" :disabled="busy"
              @click="showEdit">정가 등록</button>
            <button v-if="canDelete" class="button secondary" type="button" :disabled="busy"
              @click="removeProduct">{{ relatedBuys.length || selected.salePublishedAt ? '상품 보관' : '상품 삭제' }}</button>
          </div>
        </div>
        <p v-if="hasUnfinishedBuy" class="muted">초안·예약·진행 중인 공동구매를 먼저 정리해야 상품을 삭제할 수 있습니다.</p>
        <p v-if="hasPublishedBuy" class="muted">판매 공개 이력이 있어 상품 정보와 이미지는 수정할 수 없습니다. 일반 판매 설정과 공통 재고는 변경할 수 있습니다.</p>
        <section class="product-detail-section">
          <div class="product-section-heading"><h2>공통 상품 재고</h2></div>
          <p class="muted">일반 구매와 모든 공동구매가 같은 재고를 사용합니다. 공구 최대 수량은 별도의 모집 한도입니다.</p>
          <p>결제 대기 확보 {{ selected.reservedQuantity ?? 0 }}개 · 현재 구매 가능 {{ (selected.stockQuantity ?? 0) - (selected.reservedQuantity ?? 0) }}개</p>
          <form class="form-stack product-edit-form" @submit.prevent="saveInventory">
            <label for="sale-stock">남은 상품 재고(두 구매 방식의 결제 대기 수량 포함)</label>
            <input id="sale-stock" v-model.number="saleStock" type="number" :min="selected.reservedQuantity ?? 0" max="2147483647" step="1" required />
            <button class="button" type="submit" :disabled="busy">상품 재고 저장</button>
          </form>
        </section>
        <section class="product-detail-section">
          <div class="product-section-heading"><h2>일반 판매 설정</h2></div>
          <p class="muted">일반 판매 중지는 공동구매에 영향을 주지 않습니다. 판매를 시작하면 상품 정보와 이미지는 고정됩니다.</p>
          <form class="form-stack product-edit-form" @submit.prevent="saveSale">
            <label for="sale-price">일반 판매가(원)</label>
            <input id="sale-price" v-model.number="salePrice" type="number" min="1" step="1" required />
            <label for="sale-enabled">일반 판매 상태</label>
            <select id="sale-enabled" v-model="saleEnabled"><option :value="false">판매 중지</option><option :value="true">판매 중</option></select>
            <button class="button" type="submit" :disabled="busy">일반 판매 설정 저장</button>
          </form>
        </section>
        <section class="product-detail-section">
          <div class="product-section-heading"><h2>연결된 공동구매</h2><span>{{ relatedBuys.length }}건</span></div>
          <p v-if="buysLoading" class="muted">공동구매를 불러오는 중입니다.</p>
          <p v-else-if="relatedBuys.length === 0" class="empty-state">연결된 공동구매가 없습니다.</p>
          <ul v-else class="product-related-list">
            <li v-for="buy in relatedBuys" :key="buy.id">
              <button type="button" @click="emit('open-group-buy', buy.id)">
                <strong>{{ buy.title }}</strong>
                <span class="status-badge">{{ statusText(buy.status) }}</span>
                <span>{{ new Date(buy.startsAt).toLocaleDateString('ko-KR') }} ~
                  {{ new Date(buy.endsAt).toLocaleDateString('ko-KR') }}</span>
                <span class="group-buy-row-arrow" aria-hidden="true">›</span>
              </button>
            </li>
          </ul>
        </section>
        <section class="product-detail-section">
          <div class="product-section-heading"><h2>상품 정보</h2></div>
          <p class="product-description">정가: {{ selected.regularPrice === null
            ? '미등록' : `${selected.regularPrice.toLocaleString()}원` }}</p>
          <p class="product-description">{{ selected.description }}</p>
        </section>
        <section class="product-detail-section">
          <div class="product-section-heading"><h2>이미지</h2></div>
          <p v-if="canEdit" class="muted">JPEG·PNG·WebP, 파일당 최대 5MB. 대표 이미지는 1개만 등록할 수 있습니다.</p>
          <form v-if="canEdit" class="form-stack image-form" @submit.prevent="upload">
            <label for="image-kind">이미지 용도</label>
            <select id="image-kind" v-model="imageKind">
              <option value="THUMBNAIL">대표 이미지</option>
              <option value="DETAIL">상세 이미지</option>
            </select>
            <label for="image-file">파일</label>
            <input id="image-file" ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp"
              @change="onFileChange" />
            <button class="button secondary" type="submit" :disabled="busy">이미지 추가</button>
          </form>
          <div class="image-grid">
            <div v-if="selected.thumbnailUrl" class="image-card">
              <img :src="productImageUrl(selected.thumbnailUrl)" :alt="selected.name + ' 대표 이미지'" />
              <div><span>대표 이미지</span>
                <button v-if="canEdit && !relatedBuys.some((buy) => buy.status === 'SCHEDULED')"
                  type="button" class="text-button" :disabled="busy"
                  @click="removeImage(selected.thumbnailUrl)">삭제</button></div>
            </div>
            <div v-for="(url, index) in selected.detailImageUrls" :key="url" class="image-card">
              <img :src="productImageUrl(url)" :alt="selected.name + ' 상세 이미지 ' + (index + 1)" />
              <div><span>상세 이미지 {{ index + 1 }}</span>
                <button v-if="canEdit" type="button" class="text-button" :disabled="busy"
                  @click="removeImage(url)">삭제</button></div>
            </div>
          </div>
          <p v-if="!selected.thumbnailUrl && selected.detailImageUrls.length === 0"
            class="empty-state">등록된 이미지가 없습니다.</p>
        </section>
      </template>
    </section>
  </div>
</template>
