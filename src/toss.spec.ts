import { expect, it } from 'vitest'
import { parseTossRedirect } from './toss'

it('Toss 성공 리다이렉트의 주문번호·금액·결제 키를 읽는다', () => {
  expect(parseTossRedirect('?tossResult=success&internalOrderId=10&orderId=gonggu-10&amount=7000&paymentKey=key-1'))
    .toEqual({ kind: 'success', internalOrderId: 10, tossOrderId: 'gonggu-10', amount: 7000,
      paymentKey: 'key-1' })
  expect(parseTossRedirect('?tossResult=success&internalOrderId=10&orderId=gonggu-10&amount=1'))
    .toBeNull()
  expect(parseTossRedirect('?tossResult=success&internalOrderId=10&orderId=gonggu-10&amount=-1&paymentKey=k'))
    .toBeNull()
})

it('Toss 실패 리다이렉트를 주문에 연결한다', () => {
  expect(parseTossRedirect('?tossResult=fail&internalOrderId=10'))
    .toEqual({ kind: 'fail', internalOrderId: 10 })
  expect(parseTossRedirect('?tossResult=fail&internalOrderId=0')).toBeNull()
})
