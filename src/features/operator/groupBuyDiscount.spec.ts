import { expect, it } from 'vitest'
import { discountLabel } from './groupBuyDiscount'

it('정가와 공동구매 가격을 비교해 할인율을 보여준다', () => {
  expect(discountLabel(15000, 12000)).toBe('20% 할인')
  expect(discountLabel(15000, 12500)).toBe('16.7% 할인')
  expect(discountLabel(10000, 10000)).toBe('할인 없음')
  expect(discountLabel(10000, 11000)).toBe('정가보다 높은 가격입니다.')
})

it('정가 미등록이나 유효하지 않은 가격에는 할인율을 표시하지 않는다', () => {
  expect(discountLabel(null, 12000)).toBe('')
  expect(discountLabel(15000, null)).toBe('')
  expect(discountLabel(15000, 0)).toBe('')
})
