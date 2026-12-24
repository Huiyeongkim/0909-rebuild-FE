<script setup lang="ts">
import { computed, ref } from 'vue'
import { ApiRequestError, approveOperatorApplication, listOperatorApplications, requestMessage } from '../../api'
import type { OperatorApplication } from '../../types'

const props = defineProps<{ initialApplications: OperatorApplication[] }>()
const emit = defineEmits<{ logout: []; 'session-expired': [] }>()

const applications = ref(props.initialApplications)
const pendingCount = computed(() => applications.value.filter((item) => item.status === 'PENDING').length)
const busyId = ref<number | null>(null)
const refreshing = ref(false)
const error = ref('')
const success = ref('')

async function refresh() {
  refreshing.value = true
  error.value = ''
  try {
    applications.value = await listOperatorApplications()
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) {
      emit('session-expired')
    } else {
      error.value = requestMessage(cause)
    }
  } finally {
    refreshing.value = false
  }
}

async function approve(id: number) {
  if (!window.confirm('이 회원의 운영자 신청을 승인할까요?')) return
  busyId.value = id
  error.value = ''
  success.value = ''
  try {
    const approved = await approveOperatorApplication(id)
    applications.value = applications.value.map((item) => item.id === id ? approved : item)
    success.value = '운영자 신청을 승인했습니다. 회원은 다시 로그인해야 합니다.'
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) {
      emit('session-expired')
    } else {
      error.value = requestMessage(cause)
    }
  } finally {
    busyId.value = null
  }
}
</script>

<template>
  <div class="dashboard">
    <div class="page-heading">
      <div>
        <p class="eyebrow">관리자 공간</p>
        <h1>운영자 신청 관리</h1>
        <p class="muted">대기 중인 신청을 확인하고 승인할 수 있습니다.</p>
      </div>
      <button class="button secondary" type="button" @click="emit('logout')">로그아웃</button>
    </div>

    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <p v-if="success" class="notice success" role="status">{{ success }}</p>

    <section class="panel">
      <div class="list-heading admin-list-heading">
        <h2>신청 목록</h2>
        <span>전체 {{ applications.length }}건 · 대기 {{ pendingCount }}건</span>
      </div>
      <button class="button secondary refresh-button" type="button" :disabled="refreshing || busyId !== null"
        @click="refresh">{{ refreshing ? '조회 중...' : '목록 새로고침' }}</button>

      <p v-if="applications.length === 0" class="empty-state">운영자 신청이 없습니다.</p>
      <ul v-else class="application-list">
        <li v-for="application in applications" :key="application.id" class="application-card">
          <div>
            <strong>{{ application.memberEmail }}</strong>
            <p class="muted">신청 #{{ application.id }} · {{ new Date(application.createdAt).toLocaleString('ko-KR') }}</p>
          </div>
          <div class="application-actions">
            <span class="status-badge" :class="{ approved: application.status === 'APPROVED' }">
              {{ application.status === 'PENDING' ? '승인 대기' : '승인 완료' }}
            </span>
            <button v-if="application.status === 'PENDING'" class="button" type="button"
              :disabled="refreshing || busyId !== null" @click="approve(application.id)">
              {{ busyId === application.id ? '승인 중...' : '승인' }}
            </button>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>
