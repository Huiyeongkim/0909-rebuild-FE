<script setup lang="ts">
import { computed, ref } from 'vue'
import { ApiRequestError, approveOperatorApplication, listOperatorApplications, rejectOperatorApplication,
  requestMessage } from '../../api'
import type { OperatorApplication } from '../../types'
import AdminOrderRecoveryView from './AdminOrderRecoveryView.vue'

const props = defineProps<{ initialApplications: OperatorApplication[] }>()
const emit = defineEmits<{
  back: []; logout: []; 'session-expired': [];
  'applications-updated': [applications: OperatorApplication[]]
}>()

const applications = ref(props.initialApplications)
const pendingCount = computed(() => applications.value.filter((item) => item.status === 'PENDING').length)
const busyId = ref<number | null>(null)
const busyAction = ref<'approve' | 'reject' | null>(null)
const rejectingId = ref<number | null>(null)
const rejectionReason = ref('')
const refreshing = ref(false)
const error = ref('')
const success = ref('')

async function refresh() {
  refreshing.value = true
  error.value = ''
  try {
    applications.value = await listOperatorApplications()
    emit('applications-updated', applications.value)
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
  busyAction.value = 'approve'
  error.value = ''
  success.value = ''
  try {
    const approved = await approveOperatorApplication(id)
    applications.value = applications.value.map((item) => item.id === id ? approved : item)
    emit('applications-updated', applications.value)
    if (rejectingId.value === id) cancelReject()
    success.value = '운영자 신청을 승인했습니다. 회원은 다시 로그인해야 합니다.'
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) {
      emit('session-expired')
    } else {
      error.value = requestMessage(cause)
    }
  } finally {
    busyId.value = null
    busyAction.value = null
  }
}

function startReject(id: number) {
  rejectingId.value = id
  rejectionReason.value = ''
  error.value = ''
}

function cancelReject() {
  rejectingId.value = null
  rejectionReason.value = ''
}

async function reject(id: number) {
  const reason = rejectionReason.value.trim()
  if (!reason || reason.length > 500) {
    error.value = '반려 사유를 1~500자로 입력해 주세요.'
    return
  }
  busyId.value = id
  busyAction.value = 'reject'
  error.value = ''
  success.value = ''
  try {
    const rejected = await rejectOperatorApplication(id, reason)
    applications.value = applications.value.map((item) => item.id === id ? rejected : item)
    emit('applications-updated', applications.value)
    cancelReject()
    success.value = '운영자 신청을 반려했습니다.'
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) {
      emit('session-expired')
    } else {
      error.value = requestMessage(cause)
    }
  } finally {
    busyId.value = null
    busyAction.value = null
  }
}

function statusLabel(status: OperatorApplication['status']) {
  if (status === 'PENDING') return '승인 대기'
  if (status === 'APPROVED') return '승인 완료'
  return '반려'
}
</script>

<template>
  <div class="dashboard">
    <button class="catalog-back" type="button" @click="emit('back')">← 마이페이지</button>
    <div class="page-heading">
      <div>
        <p class="eyebrow">관리자 공간</p>
        <h1>운영자 신청 관리</h1>
        <p class="muted">대기 중인 신청을 승인하거나 사유를 적어 반려할 수 있습니다.</p>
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
        <li v-for="application in applications" :key="application.id" class="application-card"
          :class="{ 'with-rejection-form': rejectingId === application.id }">
          <div>
            <strong>{{ application.memberEmail }}</strong>
            <p class="muted">신청 #{{ application.id }} · {{ new Date(application.createdAt).toLocaleString('ko-KR') }}</p>
            <p v-if="application.rejectionReason" class="muted">반려 사유: {{ application.rejectionReason }}</p>
          </div>
          <div class="application-actions">
            <span class="status-badge" :class="{ approved: application.status === 'APPROVED' }">
              {{ statusLabel(application.status) }}
            </span>
            <button v-if="application.status === 'PENDING'" class="button" type="button"
              :disabled="refreshing || busyId !== null" @click="approve(application.id)">
              {{ busyId === application.id && busyAction === 'approve' ? '승인 중...' : '승인' }}
            </button>
            <button v-if="application.status === 'PENDING' && rejectingId !== application.id"
              class="button secondary" type="button" :disabled="refreshing || busyId !== null"
              @click="startReject(application.id)">반려</button>
          </div>
          <form v-if="application.status === 'PENDING' && rejectingId === application.id"
            class="rejection-form" @submit.prevent="reject(application.id)">
            <label :for="`rejection-reason-${application.id}`">반려 사유</label>
            <textarea :id="`rejection-reason-${application.id}`" v-model="rejectionReason" rows="3"
              maxlength="500" required :disabled="busyId !== null" />
            <div class="application-actions">
              <button class="button" type="submit" :disabled="busyId !== null">
                {{ busyId === application.id && busyAction === 'reject' ? '반려 중...' : '반려 확정' }}
              </button>
              <button class="button secondary" type="button" :disabled="busyId !== null"
                @click="cancelReject">취소</button>
            </div>
          </form>
        </li>
      </ul>
    </section>
    <AdminOrderRecoveryView @session-expired="emit('session-expired')" />
  </div>
</template>
