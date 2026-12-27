<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ApiRequestError, listOperatorNotifications, readOperatorNotification, requestMessage } from '../../api'
import type { NotificationPage, OperatorNotification } from '../../types'

const emit = defineEmits<{
  back: []
  'session-expired': []
  'unread-changed': [count: number]
  'open-orders': [groupBuyId: number, orderId: number | null]
}>()
const page = ref<NotificationPage | null>(null)
const loading = ref(true)
const readingId = ref<number | null>(null)
const error = ref('')

function handleError(cause: unknown) {
  if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
  else error.value = requestMessage(cause)
}

async function load(number = 0) {
  loading.value = true
  error.value = ''
  try {
    page.value = await listOperatorNotifications(number)
    emit('unread-changed', page.value.unreadCount)
  } catch (cause) {
    handleError(cause)
  } finally {
    loading.value = false
  }
}

async function markRead(notification: OperatorNotification) {
  if (notification.readAt || readingId.value !== null) return
  readingId.value = notification.id
  error.value = ''
  try {
    const updated = await readOperatorNotification(notification.id)
    if (page.value) {
      page.value.notifications.content = page.value.notifications.content.map((item) =>
        item.id === updated.id ? updated : item)
      page.value.unreadCount = Math.max(0, page.value.unreadCount - 1)
      emit('unread-changed', page.value.unreadCount)
    }
  } catch (cause) {
    handleError(cause)
  } finally {
    readingId.value = null
  }
}

function description(notification: OperatorNotification): string {
  return notification.type === 'ORDER_PAID'
    ? `주문 #${notification.orderId} · ${notification.quantity}개 결제 완료`
    : `현재 목표 수량 도달 · ${notification.paidQuantity}/${notification.targetQuantity}개`
}

onMounted(() => { void load() })
</script>

<template>
  <div class="dashboard">
    <div class="page-heading">
      <div>
        <p class="eyebrow">운영자 공간</p>
        <h1>운영 알림</h1>
        <p class="muted">결제 완료와 현재 목표 수량 도달 내역을 확인하세요.</p>
      </div>
      <button class="button secondary" type="button" @click="emit('back')">판매 관리로</button>
    </div>
    <p v-if="loading" class="muted" aria-live="polite">알림을 불러오는 중입니다.</p>
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <p v-if="page && page.notifications.content.length === 0" class="empty-state">알림이 없습니다.</p>
    <ul v-if="page?.notifications.content.length" class="notification-list">
      <li v-for="notification in page.notifications.content" :key="notification.id" class="panel">
        <div>
          <span class="status-badge" :class="{ approved: !!notification.readAt }">
            {{ notification.readAt ? '읽음' : '새 알림' }}
          </span>
          <h2>{{ description(notification) }}</h2>
          <p class="muted">공동구매 #{{ notification.groupBuyId }} ·
            {{ new Date(notification.createdAt).toLocaleString('ko-KR') }}</p>
        </div>
        <div class="notification-actions">
          <button v-if="!notification.readAt" class="button secondary" type="button"
            :disabled="readingId !== null" @click="markRead(notification)">읽음 처리</button>
          <button class="button secondary" type="button"
            @click="emit('open-orders', notification.groupBuyId, notification.orderId)">
            공동구매 주문 보기
          </button>
        </div>
      </li>
    </ul>
    <div v-if="page && page.notifications.totalPages > 1" class="catalog-pagination">
      <button class="button secondary" type="button"
        :disabled="loading || page.notifications.number === 0"
        @click="load(page.notifications.number - 1)">이전</button>
      <span>{{ page.notifications.number + 1 }} / {{ page.notifications.totalPages }}</span>
      <button class="button secondary" type="button"
        :disabled="loading || page.notifications.number + 1 >= page.notifications.totalPages"
        @click="load(page.notifications.number + 1)">다음</button>
    </div>
    <button class="button secondary refresh-button" type="button" :disabled="loading"
      @click="load(page?.notifications.number ?? 0)">알림 새로고침</button>
  </div>
</template>
