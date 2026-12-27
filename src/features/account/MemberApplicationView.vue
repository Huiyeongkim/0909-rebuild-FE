<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ApiRequestError, applyForOperator, getMyOperatorApplication, listMyOperatorApplications,
  requestMessage } from '../../api'
import type { OperatorApplication } from '../../types'

const props = defineProps<{ initialApplication: OperatorApplication | null }>()
const emit = defineEmits<{
  back: []; logout: []; 'session-expired': [];
  'application-updated': [application: OperatorApplication | null]
}>()

const application = ref(props.initialApplication)
const history = ref<OperatorApplication[]>(props.initialApplication ? [props.initialApplication] : [])
const pastApplications = computed(() => history.value.filter((item) => item.id !== application.value?.id))
const busy = ref(false)
const historyLoading = ref(false)
const error = ref('')
const historyError = ref('')
const success = ref('')

async function loadHistory() {
  historyLoading.value = true
  historyError.value = ''
  try {
    history.value = await listMyOperatorApplications()
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) {
      emit('session-expired')
    } else {
      historyError.value = requestMessage(cause)
    }
  } finally {
    historyLoading.value = false
  }
}

onMounted(() => { void loadHistory() })

async function refresh() {
  busy.value = true
  error.value = ''
  try {
    application.value = await getMyOperatorApplication()
    emit('application-updated', application.value)
    await loadHistory()
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 404) {
      application.value = null
      emit('application-updated', null)
      history.value = []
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
    const reapplying = application.value?.status === 'REJECTED'
    const submitted = await applyForOperator()
    application.value = submitted
    emit('application-updated', submitted)
    history.value = [submitted, ...history.value.filter((item) => item.id !== submitted.id)]
    success.value = reapplying ? '운영자 재신청이 접수되었습니다.' : '운영자 신청이 접수되었습니다.'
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
    <button class="catalog-back" type="button" @click="emit('back')">← 마이페이지</button>
    <div class="page-heading">
      <div>
        <p class="eyebrow">마이페이지</p>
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
      <p v-else-if="application.status === 'APPROVED'" class="status-badge approved">승인 완료</p>
      <p v-else class="status-badge">반려</p>
      <p v-if="application.status === 'APPROVED'" class="muted">
        운영자 권한을 적용하려면 로그아웃한 뒤 다시 로그인해 주세요.
      </p>
      <template v-else-if="application.status === 'REJECTED'">
        <p class="muted">반려 사유: {{ application.rejectionReason }}</p>
        <button class="button" type="button" :disabled="busy || historyLoading" @click="apply">
          {{ busy ? '처리 중...' : '다시 신청하기' }}
        </button>
      </template>
      <p v-else class="muted">관리자 승인을 기다리고 있습니다.</p>
    </div>
    <div v-else class="application-status">
      <h2>아직 신청하지 않았습니다</h2>
      <p class="muted">운영자 자격을 신청하면 관리자 승인 후 상품을 관리할 수 있습니다.</p>
      <button class="button" type="button" :disabled="busy || historyLoading" @click="apply">
        {{ busy ? '처리 중...' : '운영자 신청하기' }}
      </button>
    </div>

    <section v-if="historyLoading || historyError || pastApplications.length" class="application-status application-history">
      <h2>지난 신청 이력</h2>
      <p v-if="historyLoading" class="muted" role="status">이력을 불러오는 중입니다.</p>
      <p v-if="historyError" class="notice error" role="alert">{{ historyError }}</p>
      <ul v-if="pastApplications.length" class="application-list">
        <li v-for="item in pastApplications" :key="item.id" class="application-card">
          <div>
            <strong>{{ item.status === 'REJECTED' ? '반려' : item.status === 'APPROVED' ? '승인 완료' : '승인 대기' }}</strong>
            <p class="muted">신청 #{{ item.id }} · {{ new Date(item.createdAt).toLocaleString('ko-KR') }}</p>
            <p v-if="item.rejectionReason" class="muted">반려 사유: {{ item.rejectionReason }}</p>
          </div>
        </li>
      </ul>
    </section>

    <button class="button secondary refresh-button" type="button" :disabled="busy" @click="refresh">
      {{ busy ? '조회 중...' : '신청 상태 새로고침' }}
    </button>
  </section>
</template>
