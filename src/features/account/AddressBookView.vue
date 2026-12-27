<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ApiRequestError, createAddress, deleteAddress, listAddresses, requestMessage,
  updateAddress } from '../../api'
import type { Address, AddressInput } from '../../types'

const emit = defineEmits<{ back: []; 'session-expired': [] }>()

const addresses = ref<Address[]>([])
const loading = ref(true)
const busy = ref(false)
const error = ref('')
const success = ref('')
const editingId = ref<number | null>(null)
const form = ref<AddressInput>(emptyForm())

function emptyForm(): AddressInput {
  return { recipientName: '', phone: '', postalCode: '', addressLine1: '',
    addressLine2: '', isDefault: false }
}

function handleError(cause: unknown) {
  if (cause instanceof ApiRequestError && cause.status === 401) {
    emit('session-expired')
  } else {
    error.value = requestMessage(cause)
  }
}

async function refresh() {
  loading.value = true
  error.value = ''
  try {
    addresses.value = await listAddresses()
  } catch (cause) {
    handleError(cause)
  } finally {
    loading.value = false
  }
}

function edit(address: Address) {
  editingId.value = address.id
  form.value = { recipientName: address.recipientName, phone: address.phone,
    postalCode: address.postalCode, addressLine1: address.addressLine1,
    addressLine2: address.addressLine2 ?? '', isDefault: address.isDefault }
  error.value = ''
  success.value = ''
}

function cancelEdit() {
  editingId.value = null
  form.value = emptyForm()
}

async function save() {
  const input = { recipientName: form.value.recipientName.trim(), phone: form.value.phone.trim(),
    postalCode: form.value.postalCode.trim(), addressLine1: form.value.addressLine1.trim(),
    addressLine2: form.value.addressLine2.trim(), isDefault: editingId.value === null && form.value.isDefault }
  if (!input.recipientName || !input.phone || !input.postalCode || !input.addressLine1) {
    error.value = '수령인·연락처·우편번호·기본 주소를 입력해 주세요.'
    return
  }
  busy.value = true
  error.value = ''
  success.value = ''
  try {
    if (editingId.value === null) {
      await createAddress(input)
      success.value = '배송지를 등록했습니다.'
    } else {
      await updateAddress(editingId.value, input)
      success.value = '배송지를 수정했습니다.'
    }
    cancelEdit()
    await refresh()
  } catch (cause) {
    handleError(cause)
  } finally {
    busy.value = false
  }
}

async function makeDefault(id: number) {
  busy.value = true
  error.value = ''
  success.value = ''
  try {
    await updateAddress(id, { isDefault: true })
    await refresh()
    success.value = '기본 배송지를 변경했습니다.'
  } catch (cause) {
    handleError(cause)
  } finally {
    busy.value = false
  }
}

async function remove(id: number) {
  if (!window.confirm('배송지를 삭제할까요?')) return
  busy.value = true
  error.value = ''
  success.value = ''
  try {
    await deleteAddress(id)
    if (editingId.value === id) cancelEdit()
    await refresh()
    success.value = '배송지를 삭제했습니다.'
  } catch (cause) {
    handleError(cause)
  } finally {
    busy.value = false
  }
}

onMounted(() => { void refresh() })
</script>

<template>
  <div class="dashboard">
    <div class="page-heading">
      <div>
        <p class="eyebrow">마이페이지</p>
        <h1>배송지 관리</h1>
        <p class="muted">주문에 사용할 배송지를 미리 등록해 주세요.</p>
      </div>
      <button class="button secondary" type="button" @click="emit('back')">이전 화면</button>
    </div>

    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <p v-if="success" class="notice success" role="status">{{ success }}</p>

    <div class="dashboard-grid">
      <section class="panel">
        <h2>{{ editingId === null ? '배송지 등록' : '배송지 수정' }}</h2>
        <form class="form-stack" @submit.prevent="save">
          <label for="address-recipient">수령인</label>
          <input id="address-recipient" v-model="form.recipientName" maxlength="100" required />
          <label for="address-phone">연락처</label>
          <input id="address-phone" v-model="form.phone" type="tel" maxlength="30" required />
          <label for="address-postal">우편번호</label>
          <input id="address-postal" v-model="form.postalCode" maxlength="20" required />
          <label for="address-line1">기본 주소</label>
          <input id="address-line1" v-model="form.addressLine1" maxlength="255" required />
          <label for="address-line2">상세 주소</label>
          <input id="address-line2" v-model="form.addressLine2" maxlength="255" />
          <label v-if="editingId === null" class="checkbox-label" for="address-default">
            <input id="address-default" v-model="form.isDefault" type="checkbox" />
            기본 배송지로 지정
          </label>
          <button class="button" type="submit" :disabled="busy">
            {{ busy ? '처리 중...' : editingId === null ? '배송지 등록' : '변경 저장' }}
          </button>
          <button v-if="editingId !== null" class="button secondary" type="button" :disabled="busy"
            @click="cancelEdit">수정 취소</button>
        </form>
      </section>

      <section class="panel">
        <div class="list-heading address-list-heading">
          <h2>내 배송지</h2><span>{{ addresses.length }}개</span>
        </div>
        <p v-if="loading" class="muted" aria-live="polite">배송지를 불러오는 중입니다.</p>
        <p v-else-if="addresses.length === 0" class="empty-state">등록된 배송지가 없습니다.</p>
        <ul v-else class="address-list">
          <li v-for="address in addresses" :key="address.id" class="address-card">
            <div class="address-card-heading">
              <strong>{{ address.recipientName }}</strong>
              <span v-if="address.isDefault" class="status-badge approved">기본 배송지</span>
            </div>
            <p>{{ address.phone }} · {{ address.postalCode }}</p>
            <p>{{ address.addressLine1 }} {{ address.addressLine2 }}</p>
            <div class="address-actions">
              <button v-if="!address.isDefault" class="button secondary" type="button" :disabled="busy"
                @click="makeDefault(address.id)">기본으로 지정</button>
              <button class="button secondary" type="button" :disabled="busy" @click="edit(address)">수정</button>
              <button class="text-button" type="button" :disabled="busy" @click="remove(address.id)">삭제</button>
            </div>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
