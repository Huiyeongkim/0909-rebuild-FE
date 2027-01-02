// @vitest-environment happy-dom
import { createApp, h, nextTick, reactive, type App, type Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { deleteGroupBuy, getGroupBuy, getProduct, listOwnGroupBuys, searchGroupBuys } from './api'
import type { GroupBuy, Product } from './types'
import GroupBuyCatalogView from './features/catalog/GroupBuyCatalogView.vue'
import ProductDashboard from './features/operator/ProductDashboard.vue'
import OperatorGroupBuyView from './features/operator/OperatorGroupBuyView.vue'
vi.mock('./features/operator/OperatorOrdersPanel.vue', () => ({ default: { template: '<div />' } }))
vi.mock('./api', async (original) => ({ ...await original<typeof import('./api')>(),
  deleteGroupBuy: vi.fn(), getGroupBuy: vi.fn(), getProduct: vi.fn(), listOwnGroupBuys: vi.fn(), searchGroupBuys: vi.fn(),
}))
const buy: GroupBuy = { id: 1, productId: 2, productName: '상품 A', productDescription: '설명', category: '생활',
  title: '공구 A', unitPrice: 7900, targetQuantity: 3, maxQuantity: 10, paidQuantity: 0,
  finalPaidQuantity: null, startsAt: '2099-01-01T00:00:00Z', endsAt: '2099-01-02T00:00:00Z',
  status: 'SCHEDULED', thumbnailUrl: null, detailImageUrls: [], createdAt: '', updatedAt: '' }
const product: Product = { id: 1, name: '상품 A', description: '설명', category: '생활', regularPrice: 12900,
  thumbnailUrl: null, detailImageUrls: [], createdAt: '', updatedAt: '' }
const apps: App[] = []
const flush = async () => { await new Promise((resolve) => setTimeout(resolve, 0)); await nextTick() }
async function mount(component: Component, props: Record<string, unknown>) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }] })
  await router.push('/')
  const root = document.createElement('div'); document.body.append(root)
  const app = createApp({ render: () => h(component, props) }).use(router)
  apps.push(app); app.mount(root); await flush(); return root
}
beforeEach(() => {
  vi.mocked(getGroupBuy).mockResolvedValue(buy)
  vi.mocked(getProduct).mockResolvedValue(product)
  vi.mocked(listOwnGroupBuys).mockResolvedValue([])
  vi.mocked(searchGroupBuys).mockResolvedValue({ content: [], number: 0, totalElements: 0, totalPages: 0 })
})
afterEach(() => { apps.splice(0).forEach((app) => app.unmount()); document.body.replaceChildren(); vi.resetAllMocks() })
it('목록으로 이동한 뒤 이전 공구 새로고침 응답이 상세를 되살리면 안 된다', async () => {
  const props = reactive<{ canPurchase: boolean; groupBuyId?: number }>({ canPurchase: false, groupBuyId: 1 })
  const root = await mount(GroupBuyCatalogView, props)
  let complete!: (value: GroupBuy) => void
  vi.mocked(getGroupBuy).mockReturnValueOnce(new Promise(resolve => { complete = resolve }))
  ;[...root.querySelectorAll('button')].find(b => b.textContent?.trim() === '모집 상태 새로고침')!.click()
  await flush(); props.groupBuyId = undefined; await flush()
  complete(buy); await flush()
  expect(root.querySelector('.catalog-detail')).toBeNull()
})
it('상품 A 조회 중 B 주소로 전환하면 B도 조회해야 한다', async () => {
  let complete!: (value: Product) => void
  vi.mocked(getProduct).mockReturnValueOnce(new Promise(resolve => { complete = resolve }))
  const props = reactive({ initialProducts: [product], initialProductId: 1, initialScreen: 'detail' })
  const root = await mount(ProductDashboard, props)
  vi.mocked(getProduct).mockResolvedValue({ ...product, id: 2, name: '상품 B' })
  props.initialProductId = 2; await flush(); complete(product); await flush()
  expect(getProduct).toHaveBeenCalledWith(2)
  expect(root.querySelector('h1')?.textContent).toBe('상품 B')
})
it('없는 공구 주소에서 이전 공구의 상세와 관리 버튼을 유지하면 안 된다', async () => {
  vi.mocked(listOwnGroupBuys).mockResolvedValue([buy])
  const props = reactive({ products: [product], initialGroupBuyId: 1, initialScreen: 'list' })
  const root = await mount(OperatorGroupBuyView, props)
  props.initialGroupBuyId = 999; await flush()
  expect(root.textContent).toContain('공동구매를 찾을 수 없습니다.')
  expect(root.textContent).not.toContain('공구 A')
  expect(root.textContent).not.toContain('공동구매 삭제')
  expect(root.textContent).not.toContain('공동구매 수정')
  expect(deleteGroupBuy).not.toHaveBeenCalled()
})

it('공구 A 새로고침 응답이 공구 B 상세를 덮지 않는다', async () => {
  const props = reactive({ canPurchase: false, groupBuyId: 1 })
  const root = await mount(GroupBuyCatalogView, props)
  let complete!: (value: GroupBuy) => void
  vi.mocked(getGroupBuy).mockReturnValueOnce(new Promise(resolve => { complete = resolve }))
    .mockResolvedValueOnce({ ...buy, id: 2, productName: '상품 B' })
  ;[...root.querySelectorAll('button')].find(b => b.textContent?.trim() === '모집 상태 새로고침')!.click()
  await flush(); props.groupBuyId = 2; await flush(); complete(buy); await flush()
  expect(root.querySelector('h1')?.textContent).toBe('상품 B')
})
it('이전 상품 조회 오류가 새 상품의 정상 상세를 덮지 않는다', async () => {
  let fail!: (error: Error) => void
  vi.mocked(getProduct).mockReturnValueOnce(new Promise((_, reject) => { fail = reject }))
    .mockResolvedValueOnce({ ...product, id: 2, name: '상품 B' })
  const props = reactive({ initialProducts: [product], initialProductId: 1, initialScreen: 'detail' })
  const root = await mount(ProductDashboard, props)
  props.initialProductId = 2; await flush(); fail(new Error('old failure')); await flush()
  expect(root.querySelector('h1')?.textContent).toBe('상품 B')
  expect(root.querySelector('[role="alert"]')).toBeNull()
  props.initialProductId = 1; await flush()
  expect(root.querySelector('h1')?.textContent).toBe('상품 A')
})
it('상품 조회 중 목록으로 이동하면 늦은 응답을 무시한다', async () => {
  let complete!: (value: Product) => void
  vi.mocked(getProduct).mockReturnValueOnce(new Promise(resolve => { complete = resolve }))
  const props = reactive<{ initialProducts: Product[]; initialProductId?: number; initialScreen: string }>({
    initialProducts: [product], initialProductId: 1, initialScreen: 'detail',
  })
  const root = await mount(ProductDashboard, props)
  props.initialProductId = undefined; props.initialScreen = 'list'; await flush()
  complete(product); await flush()
  expect(root.querySelector('h1')?.textContent).toBe('상품 관리')
  expect(root.querySelector('.product-detail-heading')).toBeNull()
})

it('새 상품 조회가 실패하면 이전 상품의 관리 화면을 표시하지 않는다', async () => {
  const props = reactive({ initialProducts: [product], initialProductId: 1, initialScreen: 'detail' })
  const root = await mount(ProductDashboard, props)
  expect(root.querySelector('h1')?.textContent).toBe('상품 A')
  vi.mocked(getProduct).mockRejectedValueOnce(new Error('offline'))
  props.initialProductId = 2; await flush()
  expect(root.querySelector('[role="alert"]')).not.toBeNull()
  expect(root.querySelector('.product-detail-heading')).toBeNull()
})

it('이전 공구 새로고침 오류가 새 공구의 정상 상세를 덮지 않는다', async () => {
  const props = reactive({ canPurchase: false, groupBuyId: 1 })
  const root = await mount(GroupBuyCatalogView, props)
  let fail!: (error: Error) => void
  vi.mocked(getGroupBuy).mockReturnValueOnce(new Promise((_, reject) => { fail = reject }))
    .mockResolvedValueOnce({ ...buy, id: 2, productName: '상품 B' })
  ;[...root.querySelectorAll('button')].find(b => b.textContent?.trim() === '모집 상태 새로고침')!.click()
  await flush(); props.groupBuyId = 2; await flush()
  fail(new Error('이전 공구의 늦은 장애')); await flush()
  expect(root.querySelector('h1')?.textContent).toBe('상품 B')
  expect(root.querySelector('[role="alert"]')).toBeNull()
})

it('이전 상품 응답이 끝나도 최신 상품의 로딩을 끝내지 않는다', async () => {
  let completeA!: (value: Product) => void
  let completeB!: (value: Product) => void
  vi.mocked(getProduct).mockReturnValueOnce(new Promise(resolve => { completeA = resolve }))
    .mockReturnValueOnce(new Promise(resolve => { completeB = resolve }))
  const props = reactive({ initialProducts: [product], initialProductId: 1, initialScreen: 'detail' })
  const root = await mount(ProductDashboard, props)
  props.initialProductId = 2; await flush()
  completeA(product); await flush()
  expect(root.textContent).toContain('상품 정보를 불러오는 중입니다.')
  expect(root.querySelector('.product-detail-heading')).toBeNull()
  completeB({ ...product, id: 2, name: '상품 B' }); await flush()
  expect(root.querySelector('h1')?.textContent).toBe('상품 B')
  expect(root.textContent).not.toContain('상품 정보를 불러오는 중입니다.')
})
