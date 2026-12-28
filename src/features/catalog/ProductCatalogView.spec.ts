// @vitest-environment happy-dom
import { createApp, h, nextTick, reactive, type App, type Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ApiRequestError, createDirectOrder, getPointBalance, getPublicProduct, listAddresses, searchGroupBuys } from '../../api'
import type { GroupBuy, GroupBuyPage, Order, Product } from '../../types'
import ProductCatalogView from './ProductCatalogView.vue'
import ProductGroupBuyHistory from './ProductGroupBuyHistory.vue'
import CheckoutPanel from './CheckoutPanel.vue'

vi.mock('../../api', async (original) => ({ ...await original<typeof import('../../api')>(),
  getPublicProduct: vi.fn(), searchGroupBuys: vi.fn(), listAddresses: vi.fn(),
  getPointBalance: vi.fn(), createDirectOrder: vi.fn(),
}))

const product: Product = { id: 2, name: '주방 수세미 세트', description: '설거지용 수세미', category: '생활용품',
  regularPrice: 12900, salePrice: 9900, saleEnabled: true, stockQuantity: 120, reservedQuantity: 5,
  salePublishedAt: '2026-12-28T00:00:00Z', thumbnailUrl: '/products/2/images/1', detailImageUrls: [],
  createdAt: '2026-12-28T00:00:00Z', updatedAt: '2026-12-28T00:00:00Z' }
const buy: GroupBuy = { id: 48, productId: 2, productName: product.name, productDescription: product.description,
  category: product.category, title: '수세미 공동구매', unitPrice: 7900, targetQuantity: 3, maxQuantity: 10,
  paidQuantity: 0, finalPaidQuantity: null, startsAt: '2026-01-01T00:00:00Z', endsAt: '2099-01-26T00:00:00Z', status: 'OPEN',
  thumbnailUrl: null, detailImageUrls: [], createdAt: '2026-12-28T00:00:00Z', updatedAt: '2026-12-28T00:00:00Z' }
const history = (content: GroupBuy[] = [buy], number = 0, totalPages = 1): GroupBuyPage =>
  ({ content, number, totalPages, totalElements: content.length })
const apps: App[] = []
const flush = async () => { await new Promise((resolve) => setTimeout(resolve, 0)); await nextTick() }

async function mount(component: Component, props: Record<string, unknown>) {
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/', component: { template: '<div />' } },
    { path: '/group-buys/:id', component: { template: '<div />' } },
  ] })
  await router.push('/')
  await router.isReady()
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render: () => h(component, props) }).use(router)
  apps.push(app)
  app.mount(root)
  await flush()
  return root
}
function button(root: HTMLElement, text: string) {
  const found = [...root.querySelectorAll('button')].find((item) => item.textContent === text)
  if (!found) throw new Error(`Missing button: ${text}`)
  return found
}
function input(root: HTMLElement, selector: string, value: number) {
  const field = root.querySelector<HTMLInputElement>(selector)!
  field.value = String(value)
  field.dispatchEvent(new Event('input', { bubbles: true }))
}

beforeEach(() => {
  vi.mocked(getPublicProduct).mockResolvedValue({ ...product })
  vi.mocked(searchGroupBuys).mockResolvedValue(history())
  vi.mocked(listAddresses).mockResolvedValue([{ id: 1, recipientName: '테스트', phone: '01000000000',
    postalCode: '00000', addressLine1: '테스트 주소', addressLine2: null, isDefault: true,
    createdAt: '', updatedAt: '' }])
  vi.mocked(getPointBalance).mockResolvedValue({ balance: 1000000, availablePoints: 1000000, reservedPoints: 0 })
})
afterEach(() => {
  for (const app of apps.splice(0)) app.unmount()
  document.body.replaceChildren()
  vi.resetAllMocks()
})

it('판매가만 표시하고 재고·할인을 숨기며 동일 상품의 공구 상세로 연결한다', async () => {
  const loginRequired = vi.fn()
  const root = await mount(ProductCatalogView, { productId: 2, canPurchase: false, onLoginRequired: loginRequired })
  expect(root.querySelector('.catalog-detail-price')?.textContent).toBe('9,900원')
  expect(root.textContent).not.toMatch(/12,900|23%|할인|115|120|구매 가능 수량/)
  expect(root.textContent).toContain('결제 완료 후 가상 배송 시작')
  expect(searchGroupBuys).toHaveBeenCalledWith('', 0, 2)
  expect(root.querySelector('a')?.getAttribute('href')).toBe('/group-buys/48')
  expect(root.textContent).toContain('모집 중')
  button(root, '바로 구매').click()
  expect(loginRequired).toHaveBeenCalledOnce()
  expect(listAddresses).not.toHaveBeenCalled()
})

it.each([
  { saleEnabled: true, stockQuantity: 5, reservedQuantity: 5, label: '품절' },
  { saleEnabled: false, stockQuantity: 120, reservedQuantity: 5, label: '판매 중지' },
])('$label 상품의 구매 버튼을 비활성화하고 공구 내역은 유지한다', async ({ label, ...changes }) => {
  vi.mocked(getPublicProduct).mockResolvedValue({ ...product, ...changes })
  const root = await mount(ProductCatalogView, { productId: 2, canPurchase: true })
  expect(button(root, label).disabled).toBe(true)
  expect(root.querySelector('a')?.getAttribute('href')).toBe('/group-buys/48')
  expect(root.textContent).not.toContain('구매 가능 수량')
})

it('공구 내역 오류가 구매를 막지 않고 재시도 후 빈 내역을 표시한다', async () => {
  vi.mocked(searchGroupBuys).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(history([]))
  const root = await mount(ProductCatalogView, { productId: 2, canPurchase: true })
  expect(root.querySelector('[role="alert"]')).not.toBeNull()
  expect(button(root, '바로 구매').disabled).toBe(false)
  button(root, '공동구매 내역 다시 불러오기').click()
  await flush()
  expect(root.textContent).toContain('아직 공개된 공동구매가 없습니다.')
  expect(root.querySelector('[role="alert"]')).toBeNull()
})

it('내역 페이지를 이동하고 종료 상태·날짜를 표시한다', async () => {
  vi.mocked(searchGroupBuys).mockResolvedValueOnce(history([buy], 0, 2))
    .mockResolvedValueOnce(history([{ ...buy, id: 49, status: 'SUCCEEDED', endsAt: '2026-12-25T03:42:00Z' }], 1, 2))
  const root = await mount(ProductGroupBuyHistory, { productId: 2 })
  expect(button(root, '이전').disabled).toBe(true)
  button(root, '다음').click()
  await flush()
  expect(searchGroupBuys).toHaveBeenLastCalledWith('', 1, 2)
  expect(root.textContent).toContain('성공')
  expect(root.textContent).toContain('2026.12.25 종료')
  expect(button(root, '다음').disabled).toBe(true)
  expect(button(root, '이전').disabled).toBe(false)
})

it('상품 전환 뒤 늦게 도착한 이전 상품 공구 응답을 무시한다', async () => {
  let complete!: (page: GroupBuyPage) => void
  vi.mocked(searchGroupBuys).mockReturnValueOnce(new Promise((resolve) => { complete = resolve }))
    .mockResolvedValueOnce(history([{ ...buy, productId: 3, title: '다른 상품 공구' }]))
  const props = reactive({ productId: 2 })
  const root = await mount(ProductGroupBuyHistory, props)
  expect(root.textContent).toContain('공동구매 내역을 불러오는 중입니다.')
  props.productId = 3
  await flush()
  complete(history())
  await flush()
  expect(root.textContent).toContain('다른 상품 공구')
  expect(root.textContent).not.toContain('수세미 공동구매')
})

it('기간이 지난 OPEN은 모집 중으로 안내하지 않는다', async () => {
  vi.mocked(searchGroupBuys).mockResolvedValue(history([{ ...buy, endsAt: '2000-01-01T00:00:00Z' }]))
  const root = await mount(ProductGroupBuyHistory, { productId: 2 })
  expect(root.querySelector('.product-group-history-status')?.textContent).toBe('마감 확인 중')
  expect(root.querySelector('.product-group-history-status.active')).toBeNull()
})

it('상품 조회 오류를 재시도하고 대표 이미지 로딩 실패 시 대체 표시한다', async () => {
  vi.mocked(getPublicProduct).mockRejectedValueOnce(new ApiRequestError(404, 'NOT_FOUND', '상품을 찾을 수 없습니다.'))
  const root = await mount(ProductCatalogView, { productId: 2, canPurchase: true })
  expect(searchGroupBuys).not.toHaveBeenCalled()
  button(root, '다시 불러오기').click()
  await flush()
  root.querySelector('img')!.dispatchEvent(new Event('error'))
  await nextTick()
  expect(root.textContent).toContain('이미지 준비 중')
  expect(button(root, '바로 구매').disabled).toBe(false)
})

it('바로 구매에서 가용 재고를 수량 상한으로 적용하고 초과 주문을 전송하지 않는다', async () => {
  const root = await mount(ProductCatalogView, { productId: 2, canPurchase: true })
  button(root, '바로 구매').click()
  await flush()
  expect(root.querySelector<HTMLInputElement>('#checkout-quantity')?.max).toBe('115')
  input(root, '#checkout-quantity', 116)
  await nextTick()
  root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flush()
  expect(root.textContent).toContain('선택한 수량은 현재 구매할 수 없습니다.')
  expect(createDirectOrder).not.toHaveBeenCalled()

  vi.mocked(createDirectOrder).mockResolvedValue({ id: 100, status: 'PAID', tossAmount: 0 } as Order)
  input(root, '#checkout-quantity', 2)
  input(root, '#checkout-points', 19800)
  await nextTick()
  root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flush()
  expect(createDirectOrder).toHaveBeenCalledWith(2, { quantity: 2, pointAmount: 19800, addressId: 1 }, expect.any(String))
  expect(root.textContent).toContain('결제가 완료되었습니다.')
})

it('공동구매 결제에는 일반 상품 수량 상한을 적용하지 않는다', async () => {
  const root = await mount(CheckoutPanel, { groupBuy: buy })
  expect(root.querySelector<HTMLInputElement>('#checkout-quantity')?.hasAttribute('max')).toBe(false)
  expect(root.textContent).toContain('공동구매 참여')
})
