<script setup lang="ts">
import { ref } from 'vue'
import { ApiRequestError, applyForOperator, getMyOperatorApplication, requestMessage } from '../../api'
import type { OperatorApplication } from '../../types'

const props = defineProps<{ initialApplication: OperatorApplication | null }>()
const emit = defineEmits<{ logout: []; 'session-expired': [] }>()

const application = ref(props.initialApplication)
const busy = ref(false)
const error = ref('')
const success = ref('')

async function refresh() {
  busy.value = true
  error.value = ''
  try {
    application.value = await getMyOperatorApplication()
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 404) {
      application.value = null
    } else if (cause instanceof ApiRequestError && cause.status === 401) {
      emit('session-expired')
    } else {
      error.value = requestMessage(cause)
    }
  } finally {
    busy.value = false
  }
}

async function apply() {
  busy.value = true
  error.value = ''
  success.value = ''
  try {
    application.value = await applyForOperator()
    success.value = '운영자 신청이 접수되었습니다.'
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
</script>

<template>
  <section class="member-panel panel">
    <div class="page-heading">
      <div>
        <p class="eyebrow">내 계정</p>
        <h1>운영자 신청</h1>
        <p class="muted">관리자가 승인하면 상품을 등록하고 관리할 수 있습니다.</p>
      </div>
      <button class="button secondary" type="button" @click="emit('logout')">로그아웃</button>
    </div>

    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <p v-if="success" class="notice success" role="status">{{ success }}</p>

    <div v-if="application" class="application-status">
      <h2>내 신청 상태</h2>
      <p v-if="application.status === 'PENDING'" class="status-badge">승인 대기 중</p>
      <p v-else class="status-badge approved">승인 완료</p>
      <p v-if="application.status === 'APPROVED'" class="muted">
        운영자 권한을 적용하려면 로그아웃한 뒤 다시 로그인해 주세요.
      </p>
      <p v-else class="muted">관리자 승인을 기다리고 있습니다.</p>
    </div>
    <div v-else class="application-status">
      <h2>아직 신청하지 않았습니다</h2>
      <p class="muted">운영자 자격을 신청하면 관리자 승인 후 상품을 관리할 수 있습니다.</p>
      <button class="button" type="button" :disabled="busy" @click="apply">
        {{ busy ? '처리 중...' : '운영자 신청하기' }}
      </button>
    </div>

    <button class="button secondary refresh-button" type="button" :disabled="busy" @click="refresh">
      {{ busy ? '조회 중...' : '신청 상태 새로고침' }}
    </button>
  </section>
</template>
