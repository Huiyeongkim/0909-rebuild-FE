import { loadTossPayments } from '@tosspayments/tosspayments-sdk'
import type { Order } from '../../types'

const clientKey = import.meta.env.VITE_TOSS_CLIENT_KEY || ''

export function tossConfigured(): boolean {
  return clientKey.startsWith('test_ck_')
}

export async function openTossPayment(order: Order): Promise<void> {
  if (!tossConfigured() || order.tossAmount < 1 || order.status !== 'PAYMENT_PENDING') {
    throw new Error('Toss 테스트 결제를 시작할 수 없습니다.')
  }
  const toss = await loadTossPayments(clientKey)
  const payment = toss.payment({ customerKey: crypto.randomUUID() })
  const success = new URL('/payment/result', window.location.origin)
  success.searchParams.set('tossResult', 'success')
  success.searchParams.set('internalOrderId', String(order.id))
  const failure = new URL('/payment/result', window.location.origin)
  failure.searchParams.set('tossResult', 'fail')
  failure.searchParams.set('internalOrderId', String(order.id))
  await payment.requestPayment({
    method: 'CARD',
    amount: { currency: 'KRW', value: order.tossAmount },
    orderId: order.tossOrderId,
    orderName: order.productName.slice(0, 100),
    successUrl: success.toString(),
    failUrl: failure.toString(),
  })
}

export type TossRedirect = {
  kind: 'success'
  internalOrderId: number
  paymentKey: string
  tossOrderId: string
  amount: number
} | {
  kind: 'fail'
  internalOrderId: number
}

export function parseTossRedirect(search: string): TossRedirect | null {
  const params = new URLSearchParams(search)
  const kind = params.get('tossResult')
  const internalOrderId = Number(params.get('internalOrderId'))
  if (!Number.isSafeInteger(internalOrderId) || internalOrderId < 1) return null
  if (kind === 'fail') return { kind, internalOrderId }
  if (kind !== 'success') return null
  const paymentKey = params.get('paymentKey')
  const tossOrderId = params.get('orderId')
  const amount = Number(params.get('amount'))
  if (!paymentKey || !tossOrderId || !Number.isSafeInteger(amount) || amount < 1) return null
  return { kind, internalOrderId, paymentKey, tossOrderId, amount }
}
