<script setup lang="ts">
defineProps<{ showOperatorApplication: boolean }>()
const emit = defineEmits<{ orders: []; points: []; addresses: []; application: [] }>()
</script>

<template>
  <section class="navigation-home">
    <div class="page-heading">
      <div>
        <p class="eyebrow">내 계정</p>
        <h1>마이페이지</h1>
        <p class="muted">주문과 계정 정보를 확인하세요.</p>
      </div>
    </div>

    <nav class="navigation-grid" aria-label="마이페이지 메뉴">
      <button class="navigation-card" type="button" @click="emit('orders')">
        <strong>주문 내역</strong>
        <span>주문 상태와 취소·반품 내역을 확인하세요.</span>
      </button>
      <button class="navigation-card" type="button" @click="emit('points')">
        <strong>포인트</strong>
        <span>잔액과 사용·적립 내역을 확인하세요.</span>
      </button>
      <button class="navigation-card" type="button" @click="emit('addresses')">
        <strong>배송지</strong>
        <span>주문에 사용할 배송지를 관리하세요.</span>
      </button>
      <button v-if="showOperatorApplication" class="navigation-card" type="button" @click="emit('application')">
        <strong>운영자 신청</strong>
        <span>신청 상태와 지난 이력을 확인하세요.</span>
      </button>
    </nav>
  </section>
</template>
