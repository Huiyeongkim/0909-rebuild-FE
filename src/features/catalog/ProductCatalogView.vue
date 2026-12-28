<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { ApiRequestError, getPublicProduct, listPublicProducts, productImageUrl, requestMessage } from '../../api'
import type { Product, ProductPage, ProductSaleStatus } from '../../types'
import CheckoutPanel from './CheckoutPanel.vue'
import ProductGroupBuyHistory from './ProductGroupBuyHistory.vue'
const props = defineProps<{ productId?: number; canPurchase: boolean }>()
const emit = defineEmits<{ 'open-product': [id: number]; 'show-list': []; 'login-required': []; 'session-expired': [] }>()
const page = ref<ProductPage | null>(null)
const selected = ref<Product | null>(null)
const loading = ref(false)
const error = ref('')
const checkout = ref(false)
const imageFailed = ref(false)
const saleStatus = ref<ProductSaleStatus | undefined>()
const filters: { value: ProductSaleStatus | undefined; label: string }[] = [
  { value: undefined, label: '전체' }, { value: 'SELLING', label: '판매 중' },
  { value: 'SOLD_OUT', label: '품절' }, { value: 'PAUSED', label: '판매 중지' },
]
const filterLabel = computed(() => filters.find((item) => item.value === saleStatus.value)!.label)
const requestedPage = ref(0)
function changeFilter(value: ProductSaleStatus | undefined) {
  if (saleStatus.value === value) return
  saleStatus.value = value
  void load()
}
const available = computed(() => Math.max(0, (selected.value?.stockQuantity ?? 0) - (selected.value?.reservedQuantity ?? 0)))
const purchaseLabel = computed(() => !selected.value?.saleEnabled ? '판매 중지' : available.value === 0 ? '품절' : '바로 구매')
let request = 0
async function load(number = 0) {
  const current = ++request
  if (!props.productId) {
    requestedPage.value = number
    page.value = null
  }
  loading.value = true
  error.value = ''
  try {
    if (props.productId) {
      const product = await getPublicProduct(props.productId)
      if (current === request) selected.value = product
    } else {
      const result = await listPublicProducts(number, saleStatus.value)
      if (current === request) page.value = result
    }
  } catch (cause) {
    if (current !== request) return
    if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
    error.value = requestMessage(cause)
  } finally {
    if (current === request) loading.value = false
  }
}
watch(() => props.productId, () => { selected.value = null; checkout.value = false; imageFailed.value = false; void load(requestedPage.value) }, { immediate: true })
onUnmounted(() => { request++ })
</script>

<template>
  <div class="dashboard">
    <p v-if="loading" class="muted" aria-live="polite">상품을 불러오는 중입니다.</p>
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <button v-if="error" class="button secondary" type="button" @click="load(requestedPage)">다시 불러오기</button>
    <template v-if="productId">
      <button class="catalog-back" type="button" @click="emit('show-list')">← 일반 상품</button>
      <article v-if="selected" class="catalog-detail direct-product-detail">
        <div class="catalog-detail-image">
          <img v-if="selected.thumbnailUrl && !imageFailed" :src="productImageUrl(selected.thumbnailUrl)"
            :alt="`${selected.name} 대표 이미지`" @error="imageFailed = true" />
          <span v-else class="catalog-image-fallback">이미지 준비 중</span>
        </div>
        <div class="catalog-detail-info">
          <div class="catalog-detail-meta">
            <span class="catalog-detail-category">{{ selected.category }}</span>
            <span class="catalog-detail-status">일반 구매</span>
          </div>
          <h1 class="catalog-detail-title">{{ selected.name }}</h1>
          <p class="catalog-detail-price">{{ selected.salePrice?.toLocaleString() }}<span>원</span></p>
          <p class="catalog-detail-description">{{ selected.description }}</p>
          <dl class="catalog-detail-facts direct-product-facts">
            <div><dt>배송 안내</dt><dd>결제 완료 후 가상 배송 시작</dd></div>
          </dl>
          <div v-if="!checkout" class="direct-product-purchase">
            <button class="button direct-product-buy" type="button"
              :disabled="loading || !selected.saleEnabled || available === 0"
              @click="canPurchase ? checkout = true : emit('login-required')">{{ purchaseLabel }}</button>
            <p class="direct-product-hint">{{ purchaseLabel === '바로 구매'
              ? '수량과 배송지는 다음 단계에서 선택해요.'
              : purchaseLabel === '품절' ? '현재 품절된 상품입니다.' : '현재 일반 판매가 중지된 상품입니다.' }}</p>
          </div>
          <CheckoutPanel v-if="checkout && canPurchase" :key="selected.id" :product="selected"
            @session-expired="emit('session-expired')" @paid="load()" />
        </div>
        <ProductGroupBuyHistory :key="selected.id" :product-id="selected.id" />
        <div v-if="selected.detailImageUrls.length" class="catalog-detail-images">
          <img v-for="(url, index) in selected.detailImageUrls" :key="url" :src="productImageUrl(url)"
            :alt="`${selected.name} 상세 ${index + 1}`" />
        </div>
      </article>
    </template>
    <template v-else>
      <div class="page-heading"><div><p class="eyebrow">기다림 없이 바로 구매</p><h1>일반 상품</h1>
        <p class="muted">상품 하나를 선택하고 수량과 배송지를 입력하세요.</p></div></div>
      <div class="catalog-status-filters" role="group" aria-label="일반 상품 판매 상태">
        <button v-for="filter in filters" :key="filter.label" type="button"
          :aria-pressed="saleStatus === filter.value" @click="changeFilter(filter.value)">{{ filter.label }}</button>
      </div>
      <p v-if="!loading && !error && page?.content.length === 0" class="empty-state">{{ saleStatus ? `${filterLabel} 상품이 없습니다.` : '등록된 일반 판매 상품이 없습니다.' }}</p>
      <ul v-if="page" class="direct-product-grid">
        <li v-for="product in page.content" :key="product.id">
          <button class="direct-product-card" type="button" @click="emit('open-product', product.id)">
            <img v-if="product.thumbnailUrl" :src="productImageUrl(product.thumbnailUrl)" :alt="product.name" />
            <span class="eyebrow">{{ product.category }}</span><strong>{{ product.name }}</strong>
            <span>{{ product.salePrice?.toLocaleString() }}원</span>
            <span class="muted">{{ !product.saleEnabled ? '판매 중지'
              : (product.stockQuantity ?? 0) - (product.reservedQuantity ?? 0) <= 0 ? '품절' : '바로 구매 가능' }}</span>
          </button>
        </li>
      </ul>
      <div v-if="page && page.totalPages > 1" class="catalog-pagination">
        <button class="button secondary" :disabled="loading || page.number === 0" @click="load(page.number - 1)">이전</button>
        <span>{{ page.number + 1 }} / {{ page.totalPages }}</span>
        <button class="button secondary" :disabled="loading || page.number + 1 >= page.totalPages" @click="load(page.number + 1)">다음</button>
      </div>
    </template>
  </div>
</template>
