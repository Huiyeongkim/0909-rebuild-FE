// @vitest-environment happy-dom
import { createApp, h, nextTick, reactive, type App, type Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { getGroupBuy, getPublicProduct, listPublicProducts, searchGroupBuys } from '../../api'
import type { GroupBuy, GroupBuyPage, Product } from '../../types'
import GroupBuyCatalogView from './GroupBuyCatalogView.vue'
import ProductCatalogView from './ProductCatalogView.vue'
import ProductGroupBuyHistory from './ProductGroupBuyHistory.vue'

vi.mock('../../api', async (original) => ({ ...await original<typeof import('../../api')>(),
  getGroupBuy: vi.fn(), getPublicProduct: vi.fn(), listPublicProducts: vi.fn(), searchGroupBuys: vi.fn(),
}))
const buy: GroupBuy = { id: 1, productId: 2, productName: '수세미', productDescription: '설명', category: '생활',
  title: '수세미 공구', unitPrice: 7900, targetQuantity: 3, maxQuantity: 10, paidQuantity: 0,
  finalPaidQuantity: null, startsAt: '2099-01-01T00:00:00Z', endsAt: '2099-01-02T00:00:00Z',
  status: 'SCHEDULED', thumbnailUrl: null, detailImageUrls: [], createdAt: '', updatedAt: '' }
const product: Product = { id: 2, name: '수세미', description: '설명', category: '생활', regularPrice: 12900, salePrice: 9900,
  saleEnabled: true, stockQuantity: 0, reservedQuantity: 0, thumbnailUrl: null, detailImageUrls: [], createdAt: '', updatedAt: '' }
const result = (content: GroupBuy[] = [buy], number = 0, totalPages = 1): GroupBuyPage =>
  ({ content, number, totalPages, totalElements: content.length })
const apps: App[] = []
const flush = async () => { await new Promise((resolve) => setTimeout(resolve, 0)); await nextTick() }
async function mount(component: Component, props: Record<string, unknown> = { canPurchase: false }) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }] })
  await router.push('/')
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render: () => h(component, props) }).use(router)
  apps.push(app); app.mount(root); await flush()
  return root
}
function button(root: HTMLElement, label: string) {
  const target = [...root.querySelectorAll('button')].find((item) => item.textContent?.trim() === label)
  if (!target) throw new Error(`Missing button: ${label}`)
  return target
}
beforeEach(() => {
  vi.mocked(searchGroupBuys).mockResolvedValue(result())
  vi.mocked(getGroupBuy).mockResolvedValue(buy)
  vi.mocked(getPublicProduct).mockResolvedValue(product)
  vi.mocked(listPublicProducts).mockResolvedValue({ content: [product], totalElements: 1, totalPages: 1, number: 0 })
})
afterEach(() => { apps.splice(0).forEach((app) => app.unmount()); document.body.replaceChildren(); vi.resetAllMocks() })

it('공구 필터는 검색어와 함께 적용되고 페이지 이동·상세 복귀에도 유지된다', async () => {
  const props = reactive<{ canPurchase: boolean; groupBuyId?: number }>({ canPurchase: false })
  const root = await mount(GroupBuyCatalogView, props)
  const field = root.querySelector('input')!
  field.value = ' 수세미 '; field.dispatchEvent(new Event('input', { bubbles: true }))
  root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flush()
  vi.mocked(searchGroupBuys).mockResolvedValueOnce(result([buy], 0, 2))
  button(root, '시작 전').click(); await flush()
  expect(searchGroupBuys).toHaveBeenLastCalledWith('수세미', 0, undefined, 'UPCOMING')
  expect(button(root, '시작 전').getAttribute('aria-pressed')).toBe('true')
  vi.mocked(searchGroupBuys).mockResolvedValueOnce(result([buy], 1, 2))
  button(root, '다음').click(); await flush()
  expect(searchGroupBuys).toHaveBeenLastCalledWith('수세미', 1, undefined, 'UPCOMING')
  props.groupBuyId = 1; await flush()
  expect(root.querySelector('[aria-label="공동구매 상태"]')).toBeNull()
  props.groupBuyId = undefined; await flush()
  expect(searchGroupBuys).toHaveBeenLastCalledWith('수세미', 1, undefined, 'UPCOMING')
  button(root, '마감').click(); await flush()
  expect(searchGroupBuys).toHaveBeenLastCalledWith('수세미', 0, undefined, 'CLOSED')
})

it('빠른 공구 필터 전환 후 늦게 도착한 이전 응답을 무시한다', async () => {
  const root = await mount(GroupBuyCatalogView)
  let complete!: (page: GroupBuyPage) => void
  vi.mocked(searchGroupBuys).mockReturnValueOnce(new Promise((resolve) => { complete = resolve }))
    .mockResolvedValueOnce(result([]))
  button(root, '진행 중').click(); await nextTick()
  button(root, '마감').click(); await flush()
  complete(result([{ ...buy, title: '이전 응답' }])); await flush()
  expect(root.textContent).toContain('마감 공동구매가 없습니다.')
  expect(root.textContent).not.toContain('이전 응답')
})

it('필터 오류 후 같은 조건으로 재시도하며 지난 OPEN은 마감으로 안내한다', async () => {
  const root = await mount(GroupBuyCatalogView)
  vi.mocked(searchGroupBuys).mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(result([{ ...buy, status: 'OPEN', endsAt: '2000-01-01T00:00:00Z' }]))
  button(root, '마감').click(); await flush()
  expect(root.querySelector('[role="alert"]')).not.toBeNull()
  expect(root.querySelector('.catalog-grid')).toBeNull()
  button(root, '다시 불러오기').click(); await flush()
  expect(searchGroupBuys).toHaveBeenLastCalledWith('', 0, undefined, 'CLOSED')
  expect(root.textContent).toContain('마감 확인 중')
})

it.each([false, true])('예약 공구는 시작 전과 시작 시각을 보여주고 구매·로그인을 유도하지 않는다 (%s)', async (canPurchase) => {
  const root = await mount(GroupBuyCatalogView, { groupBuyId: 1, canPurchase })
  expect(button(root, '시작 전').disabled).toBe(true)
  expect(root.textContent).toContain('모집 시작')
  expect(root.textContent).toContain('2099.01.01')
  expect(root.querySelector('.checkout-panel')).toBeNull()
  expect(root.textContent).not.toContain('로그인')
})

it('상품 필터는 페이지 이동·상세 복귀·재시도에도 유지되고 새 필터는 첫 페이지부터 조회한다', async () => {
  const props = reactive<{ canPurchase: boolean; productId?: number }>({ canPurchase: false })
  const root = await mount(ProductCatalogView, props)
  vi.mocked(listPublicProducts).mockResolvedValueOnce({ content: [product], totalElements: 21, totalPages: 2, number: 0 })
  button(root, '품절').click(); await flush()
  expect(listPublicProducts).toHaveBeenLastCalledWith(0, 'SOLD_OUT')
  button(root, '다음').click(); await flush()
  expect(listPublicProducts).toHaveBeenLastCalledWith(1, 'SOLD_OUT')
  props.productId = 2; await flush()
  props.productId = undefined; await flush()
  expect(listPublicProducts).toHaveBeenLastCalledWith(1, 'SOLD_OUT')
  vi.mocked(listPublicProducts).mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ content: [], totalElements: 0, totalPages: 0, number: 0 })
  button(root, '판매 중지').click(); await flush()
  expect(listPublicProducts).toHaveBeenLastCalledWith(0, 'PAUSED')
  expect(root.querySelector('[role="alert"]')).not.toBeNull()
  button(root, '다시 불러오기').click(); await flush()
  expect(root.textContent).toContain('판매 중지 상품이 없습니다.')
})

it('상품 필터 전환의 이전 응답이 최신 결과를 덮어쓰지 않는다', async () => {
  const root = await mount(ProductCatalogView)
  let complete!: (page: Awaited<ReturnType<typeof listPublicProducts>>) => void
  vi.mocked(listPublicProducts).mockReturnValueOnce(new Promise((resolve) => { complete = resolve }))
    .mockResolvedValueOnce({ content: [], number: 0, totalElements: 0, totalPages: 0 })
  button(root, '품절').click(); await nextTick()
  button(root, '판매 중').click(); await flush()
  complete({ content: [product], number: 0, totalElements: 1, totalPages: 1 }); await flush()
  expect(root.textContent).toContain('판매 중 상품이 없습니다.')
  expect(root.querySelector('.direct-product-card')).toBeNull()
})

it('상품의 공구 내역에서도 예약을 시작 전으로 표시한다', async () => {
  const root = await mount(ProductGroupBuyHistory, { productId: 2 })
  expect(root.querySelector('.product-group-history-status')?.textContent).toBe('시작 전')
  expect(root.textContent).toContain('2099.01.01 시작 예정')
})
