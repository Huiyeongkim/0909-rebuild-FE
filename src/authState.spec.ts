// @vitest-environment happy-dom
import { createApp, nextTick, type App } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { routes } from './router'
import { ApiRequestError, getSession, login, listProducts, listOperatorApplications, listOperatorNotifications } from './api'

vi.mock('./api', async (original) => ({ ...await original<typeof import('./api')>(),
  getSession: vi.fn(), login: vi.fn(), listProducts: vi.fn(), listOperatorApplications: vi.fn(), listOperatorNotifications: vi.fn(),
}))
vi.mock('./features/operator/ProductDashboard.vue', () => ({ default: { template: '<div>상품 관리 화면</div>' } }))
vi.mock('./features/admin/AdminApplicationView.vue', () => ({ default: { template: '<div>신청 관리 화면</div>' } }))
vi.mock('./features/account/PointHistoryView.vue', () => ({ default: {
  emits: ['session-expired'],
  template: `<button @click="$emit('session-expired')">인증 재확인</button>`,
} }))
const apps: App[] = []
const flush = async () => { await new Promise(resolve => setTimeout(resolve, 0)); await nextTick() }
async function mount(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: [...routes] })
  await router.push(path)
  const root = document.createElement('div'); document.body.append(root)
  const app = createApp(RouterView).use(router); apps.push(app); app.mount(root)
  await flush(); return { root, router }
}
function click(root: HTMLElement, label: string) {
  const button = [...root.querySelectorAll('button')].find(item => item.textContent?.trim() === label)
  expect(button, label).toBeDefined(); button!.click()
}
beforeEach(() => {
  vi.mocked(login).mockResolvedValue(undefined)
  vi.mocked(getSession).mockResolvedValue({ role: 'OPERATOR' })
  vi.mocked(listProducts).mockResolvedValue([])
  vi.mocked(listOperatorNotifications).mockResolvedValue({ unreadCount: 0,
    notifications: { content: [], number: 0, totalPages: 0, totalElements: 0 } })
})
afterEach(() => { apps.splice(0).forEach(app => app.unmount()); document.body.replaceChildren(); vi.resetAllMocks() })
it.each(['server', 'unavailable', 'network'])('최초 인증 %s 오류는 로그인으로 보내지 않고 재시도한다', async (kind) => {
  vi.mocked(getSession).mockRejectedValueOnce(kind !== 'network'
    ? new ApiRequestError(kind === 'unavailable' ? 503 : 500, 'SERVER_ERROR', '서버 오류') : new Error('offline'))
  const { root, router } = await mount('/operator/products')
  expect(router.currentRoute.value.path).toBe('/operator/products')
  expect(root.textContent).toContain('로그인 상태를 확인하지 못했습니다.')
  expect(root.textContent).not.toContain('상품 관리 화면')
  expect(listProducts).not.toHaveBeenCalled()
  click(root, '로그인 상태 다시 확인'); await flush()
  expect(root.textContent).toContain('상품 관리 화면')
  expect(root.textContent).toContain('로그아웃')
})
it.each(['operator', 'admin'])('%s 업무 조회 장애가 인증 상태를 지우지 않는다', async (kind) => {
  const isAdmin = kind === 'admin'
  vi.mocked(getSession).mockResolvedValue({ role: isAdmin ? 'ADMIN' : 'OPERATOR' })
  const load = vi.mocked(isAdmin ? listOperatorApplications : listProducts)
  load.mockRejectedValueOnce(new ApiRequestError(500, 'SERVER_ERROR', '업무 조회 오류')).mockResolvedValue([])
  const path = isAdmin ? '/admin/applications' : '/operator/products'
  const { root, router } = await mount(path)
  expect(router.currentRoute.value.path).toBe(path)
  expect(root.textContent).toContain('로그아웃')
  expect(root.textContent).toContain('업무 조회 오류')
  expect(root.textContent).not.toContain(isAdmin ? '신청 관리 화면' : '상품 관리 화면')
  click(root, '화면 데이터 다시 불러오기'); await flush()
  expect(root.textContent).toContain(isAdmin ? '신청 관리 화면' : '상품 관리 화면')
})
it('재확인 오류 동안 기존 인증을 보존하고 실제 401일 때 로그인으로 이동한다', async () => {
  vi.mocked(listProducts).mockRejectedValue(new Error('offline'))
  const { root, router } = await mount('/operator/products')
  vi.mocked(getSession).mockRejectedValueOnce(new ApiRequestError(500, 'SERVER_ERROR', '서버 오류'))
  click(root, '화면 데이터 다시 불러오기'); await flush()
  expect(root.textContent).toContain('로그아웃')
  expect(router.currentRoute.value.path).toBe('/operator/products')
  vi.mocked(getSession).mockRejectedValueOnce(new ApiRequestError(401, 'UNAUTHORIZED', '로그인이 필요합니다.'))
  click(root, '로그인 상태 다시 확인'); await flush()
  expect(router.currentRoute.value.path).toBe('/login')
  expect(router.currentRoute.value.query.redirect).toBe('/operator/products')
})

it('인증 재확인 실패가 진행 중인 업무 조회의 완료를 막지 않는다', async () => {
  let resolveProducts!: (value: Awaited<ReturnType<typeof listProducts>>) => void
  vi.mocked(listProducts).mockReturnValueOnce(new Promise(resolve => { resolveProducts = resolve }))
  const { root, router } = await mount('/points')
  vi.mocked(getSession).mockRejectedValueOnce(new ApiRequestError(500, 'SERVER_ERROR', '서버 오류'))
  click(root, '인증 재확인'); await flush()
  expect(root.textContent).toContain('로그인 상태를 확인하지 못했습니다.')
  resolveProducts([]); await flush()
  await router.push('/operator/products'); await flush()
  expect(root.textContent).toContain('상품 관리 화면')
  expect(root.textContent).not.toContain('화면 데이터를 불러오는 중입니다.')
})

it('로그인 성공 후 인증 확인이 실패해도 재시도로 원래 목적지에 진입한다', async () => {
  vi.mocked(getSession).mockRejectedValueOnce(new ApiRequestError(401, 'UNAUTHORIZED', '로그인 필요'))
    .mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ role: 'OPERATOR' })
  const { root, router } = await mount('/login?redirect=/operator/products')
  const email = root.querySelector<HTMLInputElement>('#login-email')!
  const password = root.querySelector<HTMLInputElement>('#login-password')!
  email.value = 'operator@example.com'; email.dispatchEvent(new Event('input', { bubbles: true }))
  password.value = 'test-password'; password.dispatchEvent(new Event('input', { bubbles: true }))
  root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flush()
  expect(login).toHaveBeenCalledWith('operator@example.com', 'test-password')
  expect(router.currentRoute.value.path).toBe('/login')
  expect(root.textContent).toContain('로그인 상태를 확인하지 못했습니다.')
  expect(listProducts).not.toHaveBeenCalled()
  click(root, '로그인 상태 다시 확인'); await flush()
  expect(router.currentRoute.value.path).toBe('/operator/products')
  expect(root.textContent).toContain('상품 관리 화면')
})
