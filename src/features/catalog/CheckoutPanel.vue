<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ApiRequestError, createOrder, createDirectOrder, getPointBalance, listAddresses, requestMessage } from '../../api'
import { openTossPayment, tossConfigured } from '../orders/toss'
import type { Address, GroupBuy, Order, PointBalance, Product } from '../../types'

const props = defineProps<{ groupBuy?: GroupBuy; product?: Product }>()
const directStock = computed(() => props.product
  ? Math.max(0, (props.product.stockQuantity ?? 0) - (props.product.reservedQuantity ?? 0)) : undefined)
const price = computed(() => props.groupBuy?.unitPrice ?? props.product?.salePrice ?? 0)
const emit = defineEmits<{ 'session-expired': []; paid: [] }>()
const addresses = ref<Address[]>([])
const balance = ref<PointBalance | null>(null)
const addressId = ref(0)
const quantity = ref(1)
const pointAmount = ref(0)
const order = ref<Order | null>(null)
const pendingKey = ref<string | null>(null)
const loading = ref(true)
const busy = ref(false)
const openingToss = ref(false)
const error = ref('')
const success = ref('')
const totalPrice = computed(() => price.value * quantity.value)
const tossAmount = computed(() => Math.max(0, totalPrice.value - pointAmount.value))

watch([addressId, quantity, pointAmount], () => { pendingKey.value = null })

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [nextAddresses, nextBalance] = await Promise.all([listAddresses(), getPointBalance()])
    addresses.value = nextAddresses
    balance.value = nextBalance
    addressId.value = nextAddresses.find((item) => item.isDefault)?.id ?? nextAddresses[0]?.id ?? 0
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
    else error.value = requestMessage(cause)
  } finally {
    loading.value = false
  }
}

async function payWithToss(created: Order) {
  openingToss.value = true
  try {
    await openTossPayment(created)
  } catch {
    error.value = '결제창을 열지 못했습니다. 내 주문에서 결제를 다시 시도할 수 있습니다.'
  } finally {
    openingToss.value = false
  }
}

async function submit() {
  if (!props.groupBuy && !props.product) return
  if (directStock.value !== undefined && quantity.value > directStock.value) {
    error.value = '선택한 수량은 현재 구매할 수 없습니다. 수량을 줄이거나 상품을 새로고침해 주세요.'
    return
  }
  const available = balance.value?.availablePoints ?? 0
  if (!Number.isSafeInteger(quantity.value) || quantity.value < 1
    || !Number.isSafeInteger(totalPrice.value) || totalPrice.value < 1
    || !Number.isSafeInteger(pointAmount.value) || pointAmount.value < 0
    || pointAmount.value > totalPrice.value || pointAmount.value > available || !addressId.value) {
    error.value = '수량, 포인트와 배송지를 확인해 주세요.'
    return
  }
  if (tossAmount.value > 0 && !tossConfigured()) {
    error.value = 'Toss 테스트 결제가 설정되지 않았습니다. 포인트 전액 결제를 선택해 주세요.'
    return
  }
  busy.value = true
  error.value = ''
  success.value = ''
  try {
    pendingKey.value ??= crypto.randomUUID()
    const input = { quantity: quantity.value, pointAmount: pointAmount.value, addressId: addressId.value }
    const created = props.groupBuy
      ? await createOrder(props.groupBuy.id, input, pendingKey.value)
      : await createDirectOrder(props.product!.id, input, pendingKey.value)
    order.value = created
    pendingKey.value = null
    if (created.status === 'PAID') {
      success.value = '결제가 완료되었습니다.'
      emit('paid')
    } else if (created.tossAmount > 0) {
      await payWithToss(created)
    }
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) emit('session-expired')
    else error.value = requestMessage(cause)
  } finally {
    busy.value = false
  }
}

onMounted(() => { void load() })
</script>

<template>
  <section class="panel checkout-panel">
    <h2>{{ groupBuy ? '공동구매 참여' : '바로 구매' }}</h2>
    <p v-if="loading" class="muted" aria-live="polite">배송지와 포인트를 불러오는 중입니다.</p>
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <p v-if="success" class="notice success" role="status">{{ success }}</p>
    <template v-if="order">
      <p>주문 #{{ order.id }} · {{ order.status === 'PAID' ? '결제 완료' : '결제 대기' }}</p>
      <p v-if="order.status === 'PAYMENT_PENDING'" class="muted">
        {{ new Date(order.paymentExpiresAt).toLocaleString('ko-KR') }}까지 결제를 완료해 주세요.
      </p>
      <button v-if="order.status === 'PAYMENT_PENDING' && order.tossAmount > 0"
        class="button" type="button" :disabled="busy || openingToss"
        @click="payWithToss(order)">Toss 결제 다시 열기</button>
    </template>
    <p v-else-if="!loading && addresses.length === 0" class="empty-state">
      배송지를 먼저 등록해 주세요.
    </p>
    <form v-else-if="!loading" class="form-stack" @submit.prevent="submit">
      <label for="checkout-address">배송지</label>
      <select id="checkout-address" v-model.number="addressId" required>
        <option v-for="address in addresses" :key="address.id" :value="address.id">
          {{ address.recipientName }} · {{ address.addressLine1 }} {{ address.addressLine2 ?? '' }}
        </option>
      </select>
      <label for="checkout-quantity">수량</label>
      <input id="checkout-quantity" v-model.number="quantity" type="number" min="1" step="1" :max="directStock" required />
      <p class="muted">주문 금액 {{ Number.isFinite(totalPrice) ? totalPrice.toLocaleString() : '-' }}원</p>
      <label for="checkout-points">사용 포인트</label>
      <input id="checkout-points" v-model.number="pointAmount" type="number" min="0" step="1"
        :max="Math.min(totalPrice, balance?.availablePoints ?? 0)" required />
      <p class="muted">사용 가능 {{ balance?.availablePoints.toLocaleString() ?? '0' }}P · Toss 결제 {{ tossAmount.toLocaleString() }}원</p>
      <button class="button" type="submit" :disabled="busy">{{ busy ? '처리 중' : '주문하고 결제하기' }}</button>
    </form>
    <button v-if="error && !order" class="button secondary refresh-button" type="button" @click="load">다시 불러오기</button>
  </section>
</template>
