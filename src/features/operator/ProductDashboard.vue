<script setup lang="ts">
import { computed, ref } from 'vue'
import { ApiRequestError, createProduct, deleteProductImage, getProduct, listProducts, productImageUrl,
  requestMessage, updateProduct, uploadProductImage } from '../../api'
import type { Product, ProductImage, ProductInput } from '../../types'

const props = defineProps<{ initialProducts: Product[] }>()
const emit = defineEmits<{ back: []; logout: []; 'session-expired': []; 'products-updated': [products: Product[]] }>()

const products = ref<Product[]>(props.initialProducts)
const selectedId = ref<number | null>(props.initialProducts[0]?.id ?? null)
const selected = computed(() => products.value.find((product) => product.id === selectedId.value) ?? null)
const busy = ref(false)
const detailsLoading = ref(false)
const error = ref('')
const success = ref('')

const newName = ref('')
const newDescription = ref('')
const newCategory = ref('')
const editName = ref(selected.value?.name ?? '')
const editDescription = ref(selected.value?.description ?? '')
const editCategory = ref(selected.value?.category ?? '')
const imageKind = ref<ProductImage['kind']>('THUMBNAIL')
const imageFile = ref<File | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)

function setSelected(product: Product) {
  selectedId.value = product.id
  editName.value = product.name
  editDescription.value = product.description
  editCategory.value = product.category
  error.value = ''
  success.value = ''
}

async function selectProduct(product: Product) {
  if (busy.value || detailsLoading.value) return
  detailsLoading.value = true
  error.value = ''
  try {
    const latest = await getProduct(product.id)
    products.value = products.value.map((item) => item.id === latest.id ? latest : item)
    setSelected(latest)
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) {
      emit('session-expired')
    } else {
      error.value = requestMessage(cause)
    }
  } finally {
    detailsLoading.value = false
  }
}

async function refresh(selectedProductId: number | null = selectedId.value) {
  products.value = await listProducts()
  emit('products-updated', products.value)
  const next = products.value.find((product) => product.id === selectedProductId)
  if (next) {
    setSelected(next)
  }
}

function validInput(name: string, description: string, category: string): ProductInput | null {
  const input = { name: name.trim(), description: description.trim(), category: category.trim() }
  if (!input.name || !input.description || !input.category
    || input.name.length > 120 || input.description.length > 2000 || input.category.length > 60) {
    error.value = '이름·설명·카테고리를 입력하고 글자 수를 확인해 주세요.'
    return null
  }
  return input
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
  const input = validInput(newName.value, newDescription.value, newCategory.value)
  if (!input) return
  await perform(async () => {
    const product = await createProduct(input)
    await refresh(product.id)
    newName.value = ''
    newDescription.value = ''
    newCategory.value = ''
  }, '상품을 등록했습니다.')
}

async function save() {
  if (!selected.value) return
  const input = validInput(editName.value, editDescription.value, editCategory.value)
  if (!input) return
  const id = selected.value.id
  await perform(async () => {
    await updateProduct(id, input)
    await refresh(id)
  }, '상품 정보를 수정했습니다.')
}

function onFileChange(event: Event) {
  imageFile.value = (event.target as HTMLInputElement).files?.[0] ?? null
}

async function upload() {
  if (!selected.value || !imageFile.value) {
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
  if (!selected.value) return
  const match = url.match(/\/(\d+)$/)
  if (!match || !window.confirm('이미지를 삭제할까요?')) return
  const id = selected.value.id
  await perform(async () => {
    await deleteProductImage(id, Number(match[1]))
    await refresh(id)
  }, '이미지를 삭제했습니다.')
}
</script>

<template>
  <div class="dashboard">
    <button class="catalog-back" type="button" @click="emit('back')">← 판매 관리</button>
    <div class="page-heading">
      <div>
        <p class="eyebrow">운영자 공간</p>
        <h1>내 상품</h1>
        <p class="muted">공동구매를 열기 전에 상품과 이미지를 준비하세요.</p>
      </div>
      <button class="button secondary" type="button" @click="emit('logout')">로그아웃</button>
    </div>

    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <p v-if="success" class="notice success" role="status">{{ success }}</p>
    <p v-if="busy" class="muted" aria-live="polite">처리 중입니다.</p>
    <p v-if="detailsLoading" class="muted" aria-live="polite">상품 상세를 불러오는 중입니다.</p>

    <div class="dashboard-grid">
      <section class="panel">
        <h2>상품 등록</h2>
        <form class="form-stack" @submit.prevent="create">
          <label for="new-name">이름</label>
          <input id="new-name" v-model="newName" maxlength="120" required placeholder="상품 이름" />
          <label for="new-category">카테고리</label>
          <input id="new-category" v-model="newCategory" maxlength="60" required placeholder="예: 생활" />
          <label for="new-description">설명</label>
          <textarea id="new-description" v-model="newDescription" maxlength="2000" rows="4"
            required placeholder="상품을 소개해 주세요."></textarea>
          <button class="button" type="submit" :disabled="busy">상품 등록</button>
        </form>

        <div class="list-heading">
          <h2>등록한 상품</h2>
          <span>{{ products.length }}개</span>
        </div>
        <p v-if="products.length === 0" class="empty-state">등록한 상품이 없습니다.</p>
        <ul v-else class="product-list">
          <li v-for="product in products" :key="product.id">
            <button type="button" class="product-item" :disabled="busy || detailsLoading"
              :class="{ active: product.id === selectedId }"
              @click="selectProduct(product)">
              <span class="product-name">{{ product.name }}</span>
              <span class="product-category">{{ product.category }}</span>
            </button>
          </li>
        </ul>
      </section>

      <section class="panel details-panel">
        <template v-if="selected">
          <div class="list-heading">
            <h2>상품 정보</h2>
            <span>#{{ selected.id }}</span>
          </div>
          <form class="form-stack" @submit.prevent="save">
            <label for="edit-name">이름</label>
            <input id="edit-name" v-model="editName" maxlength="120" required />
            <label for="edit-category">카테고리</label>
            <input id="edit-category" v-model="editCategory" maxlength="60" required />
            <label for="edit-description">설명</label>
            <textarea id="edit-description" v-model="editDescription" maxlength="2000" rows="4" required></textarea>
            <button class="button secondary" type="submit" :disabled="busy">정보 저장</button>
          </form>

          <div class="section-divider"></div>
          <h2>이미지</h2>
          <p class="muted">JPEG·PNG·WebP, 파일당 최대 5MB. 대표 이미지는 1개만 등록할 수 있습니다.</p>
          <form class="form-stack image-form" @submit.prevent="upload">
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
              <img :src="productImageUrl(selected.thumbnailUrl)" :alt="`${selected.name} 대표 이미지`" />
              <div><span>대표 이미지</span>
                <button type="button" class="text-button" :disabled="busy"
                  @click="removeImage(selected.thumbnailUrl)">삭제</button>
              </div>
            </div>
            <div v-for="(url, index) in selected.detailImageUrls" :key="url" class="image-card">
              <img :src="productImageUrl(url)" :alt="`${selected.name} 상세 이미지 ${index + 1}`" />
              <div><span>상세 이미지 {{ index + 1 }}</span>
                <button type="button" class="text-button" :disabled="busy" @click="removeImage(url)">삭제</button>
              </div>
            </div>
          </div>
          <p v-if="!selected.thumbnailUrl && selected.detailImageUrls.length === 0" class="empty-state">
            등록된 이미지가 없습니다.
          </p>
        </template>
        <p v-else class="empty-state">왼쪽에서 상품을 선택하거나 새 상품을 등록해 주세요.</p>
      </section>
    </div>
  </div>
</template>
