<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ApiRequestError, confirmTossPayment, requestMessage } from '../../api'
import type { TossRedirect } from './toss'

const props = defineProps<{ redirect: TossRedirect }>()
const router = useRouter()
const emit = defineEmits<{ 'session-expired': []; completed: [] }>()
const loading = ref(false)
const success = ref(false)
const error = ref('')

async function confirm() {
  if (props.redirect.kind !== 'success') return
  loading.value = true
  error.value = ''
  try {
    const result = await confirmTossPayment(props.redirect.internalOrderId,
      props.redirect.paymentKey, props.redirect.tossOrderId, props.redirect.amount)
    if (result.status !== 'PAID') {
      error.value = '결제 상태를 다시 확인해 주세요.'
      return
    }
    success.value = true
    void router.replace('/payment/result')
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
    else error.value = requestMessage(cause)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  if (props.redirect.kind === 'success') void confirm()
  else {
    error.value = '결제가 완료되지 않았습니다. 내 주문에서 다시 시도할 수 있습니다.'
    void router.replace('/payment/result')
  }
})
</script>

<template>
  <div class="center-panel">
    <h1>결제 결과</h1>
    <p v-if="loading" class="muted" aria-live="polite">Toss 결제를 확인하는 중입니다.</p>
    <p v-if="success" class="notice success" role="status">결제가 완료되었습니다.</p>
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <button v-if="error && redirect.kind === 'success'" class="button secondary" type="button"
      :disabled="loading" @click="confirm">결제 상태 다시 확인</button>
    <button class="button" type="button" :disabled="loading" @click="emit('completed')">내 주문 보기</button>
  </div>
</template>
