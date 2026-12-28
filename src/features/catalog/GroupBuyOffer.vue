<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { GroupBuy } from '../../types'

const props = defineProps<{ groupBuy: Pick<GroupBuy,
  'productId' | 'productName' | 'productDescription' | 'unitPrice' | 'regularPrice' | 'salePrice' | 'productDetailAvailable'> }>()

const discount = computed(() => {
  const { regularPrice, unitPrice } = props.groupBuy
  if (regularPrice == null || !Number.isSafeInteger(regularPrice) || !Number.isSafeInteger(unitPrice)
    || unitPrice <= 0 || regularPrice <= unitPrice) return null
  const amount = regularPrice - unitPrice
  // Integer arithmetic keeps the advertised percentage rounded down, including large valid prices.
  const percent = Number(BigInt(amount) * 100n / BigInt(regularPrice))
  return { regularPrice, amount, percent }
})
</script>

<template>
  <div class="catalog-detail-offer">
    <p v-if="discount" class="catalog-detail-regular-price">
      정가 <s>{{ discount.regularPrice.toLocaleString() }}원</s>
    </p>
    <div class="catalog-detail-price-row">
      <strong v-if="discount && discount.percent > 0" class="catalog-detail-discount">
        {{ discount.percent }}%<span class="sr-only"> 정가 대비 할인</span>
      </strong>
      <p class="catalog-detail-price">{{ groupBuy.unitPrice.toLocaleString() }}<span>원</span></p>
    </div>
    <p v-if="discount" class="catalog-detail-savings">정가 대비 {{ discount.amount.toLocaleString() }}원 할인</p>
    <p class="catalog-detail-description">{{ groupBuy.productDescription }}</p>

    <div v-if="groupBuy.productDetailAvailable" class="catalog-related-product">
      <div class="catalog-related-product-name">
        <span>연결 상품</span>
        <strong>{{ groupBuy.productName }}</strong>
      </div>
      <div class="catalog-related-product-link">
        <span v-if="groupBuy.salePrice != null">일반 판매가 {{ groupBuy.salePrice.toLocaleString() }}원</span>
        <RouterLink :to="`/products/${groupBuy.productId}`" :aria-label="`${groupBuy.productName} 일반 상품 보기`">
          상품 보기 <span aria-hidden="true">→</span>
        </RouterLink>
      </div>
    </div>
  </div>
</template>
