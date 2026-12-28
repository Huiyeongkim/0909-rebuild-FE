<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ApiRequestError, getPublicProduct, listPublicProducts, productImageUrl, requestMessage } from '../../api'
import type { Product, ProductPage } from '../../types'
import CheckoutPanel from './CheckoutPanel.vue'
const props = defineProps<{ productId?: number; canPurchase: boolean }>()
const emit = defineEmits<{ 'open-product': [id: number]; 'show-list': []; 'login-required': []; 'session-expired': [] }>()
const page = ref<ProductPage | null>(null)
const selected = ref<Product | null>(null)
const loading = ref(false)
const error = ref('')
const checkout = ref(false)
const available = computed(() => Math.max(0, (selected.value?.stockQuantity ?? 0) - (selected.value?.reservedQuantity ?? 0)))
let request = 0
async function load(number = 0) {
  const current = ++request
  loading.value = true
  error.value = ''
  try {
    if (props.productId) {
      const product = await getPublicProduct(props.productId)
      if (current === request) selected.value = product
    } else {
      const result = await listPublicProducts(number)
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
watch(() => props.productId, () => { selected.value = null; checkout.value = false; void load() }, { immediate: true })
</script>

<template>
  <div class="dashboard">
    <p v-if="loading" class="muted" aria-live="polite">상품을 불러오는 중입니다.</p>
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <button v-if="error" class="button secondary" type="button" @click="load()">다시 불러오기</button>
    <template v-if="productId">
      <button class="catalog-back" type="button" @click="emit('show-list')">← 일반 상품</button>
      <article v-if="selected" class="direct-product-detail">
        <img v-if="selected.thumbnailUrl" class="direct-product-photo" :src="productImageUrl(selected.thumbnailUrl)" :alt="selected.name" />
        <div>
          <p class="eyebrow">{{ selected.category }} · 일반 구매</p>
          <h1>{{ selected.name }}</h1>
          <p class="direct-product-price">{{ selected.salePrice?.toLocaleString() }}원</p>
          <p class="product-description">{{ selected.description }}</p>
          <p>{{ !selected.saleEnabled ? '판매 중지' : available === 0 ? '품절' : `구매 가능 ${available}개` }}</p>
          <p class="muted">결제 완료 후 가상 배송이 시작됩니다.</p>
          <button v-if="!checkout" class="button" type="button"
            :disabled="loading || !selected.saleEnabled || available === 0"
            @click="canPurchase ? checkout = true : emit('login-required')">바로 구매</button>
          <CheckoutPanel v-if="checkout && canPurchase" :key="selected.id" :product="selected"
            @session-expired="emit('session-expired')" @paid="load()" />
        </div>
        <div class="direct-product-images">
          <img v-for="(url, index) in selected.detailImageUrls" :key="url" :src="productImageUrl(url)"
            :alt="`${selected.name} 상세 ${index + 1}`" />
        </div>
      </article>
    </template>
    <template v-else>
      <div class="page-heading"><div><p class="eyebrow">기다림 없이 바로 구매</p><h1>일반 상품</h1>
        <p class="muted">상품 하나를 선택하고 수량과 배송지를 입력하세요.</p></div></div>
      <p v-if="!loading && !error && page?.content.length === 0" class="empty-state">등록된 일반 판매 상품이 없습니다.</p>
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
