<script setup lang="ts">
defineProps<{ unreadNotifications: number | null }>()
const emit = defineEmits<{ products: []; 'group-buys': []; notifications: [] }>()
</script>

<template>
  <section class="navigation-home">
    <div class="page-heading">
      <div>
        <p class="eyebrow">운영자 공간</p>
        <h1>판매 관리</h1>
        <p class="muted">상품과 공동구매를 관리하고 알림을 확인하세요.</p>
      </div>
    </div>

    <nav class="navigation-grid" aria-label="판매 관리 메뉴">
      <button class="navigation-card" type="button" @click="emit('products')">
        <strong>상품 관리</strong>
        <span>상품 정보와 이미지를 등록·수정하세요.</span>
      </button>
      <button class="navigation-card" type="button" @click="emit('group-buys')">
        <strong>내 공동구매</strong>
        <span>모집과 주문, 정산 예상 내역을 확인하세요.</span>
      </button>
      <button class="navigation-card" type="button" @click="emit('notifications')">
        <strong>운영 알림{{ unreadNotifications ? ` (${unreadNotifications})` : '' }}</strong>
        <span>결제와 모집 현황 알림을 확인하세요.</span>
      </button>
    </nav>
  </section>
</template>
