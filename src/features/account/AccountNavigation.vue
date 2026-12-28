<script setup lang="ts">
import { ref } from 'vue'
import type { Session } from '../auth/session'
import type { AccountView } from './accountNavigation'

const props = defineProps<{
  view: AccountView
  role: Session['kind']
  unreadNotifications: number | null
}>()
const emit = defineEmits<{ select: [view: AccountView] }>()
const menuOpen = ref(false)

function select(view: AccountView) {
  menuOpen.value = false
  emit('select', view)
}

function active(view: AccountView) {
  return props.view === view
}
</script>

<template>
  <aside class="account-sidebar">
    <button class="account-menu-trigger" type="button" aria-controls="account-menu"
      :aria-expanded="menuOpen" @click="menuOpen = !menuOpen">
      메뉴 선택 <span aria-hidden="true">{{ menuOpen ? '▴' : '▾' }}</span>
    </button>
    <nav id="account-menu" class="account-menu" :class="{ open: menuOpen }" aria-label="계정 메뉴">
      <template v-if="role === 'operator'">
        <p class="account-menu-heading">판매 관리</p>
        <button class="account-menu-link" :class="{ active: active('operator') }" type="button"
          :aria-current="active('operator') ? 'page' : undefined" @click="select('operator')">상품 관리</button>
        <button class="account-menu-link" :class="{ active: active('operator-buys') }" type="button"
          :aria-current="active('operator-buys') ? 'page' : undefined"
          @click="select('operator-buys')">내 공동구매</button>
        <button class="account-menu-link" :class="{ active: active('operator-direct-orders') }" type="button"
          :aria-current="active('operator-direct-orders') ? 'page' : undefined"
          @click="select('operator-direct-orders')">일반 구매 주문</button>
        <button class="account-menu-link" :class="{ active: active('operator-notifications') }"
          type="button" :aria-current="active('operator-notifications') ? 'page' : undefined"
          @click="select('operator-notifications')">
          운영 알림<span v-if="unreadNotifications"> ({{ unreadNotifications }})</span>
        </button>
      </template>
      <p class="account-menu-heading" :class="{ 'account-menu-heading-spaced': role === 'operator' }">마이페이지</p>
      <button class="account-menu-link" :class="{ active: active('orders') }" type="button"
        :aria-current="active('orders') ? 'page' : undefined" @click="select('orders')">주문 내역</button>
      <button class="account-menu-link" :class="{ active: active('points') }" type="button"
        :aria-current="active('points') ? 'page' : undefined" @click="select('points')">포인트</button>
      <button class="account-menu-link" :class="{ active: active('addresses') }" type="button"
        :aria-current="active('addresses') ? 'page' : undefined" @click="select('addresses')">배송지</button>
      <button v-if="role === 'member'" class="account-menu-link" :class="{ active: active('member') }"
        type="button" :aria-current="active('member') ? 'page' : undefined"
        @click="select('member')">운영자 신청</button>

    </nav>
  </aside>
</template>
