import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { expect, it } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { routes } from './router'

it('로그인 전에도 공동구매 화면과 검색을 먼저 보여준다', async () => {
  const router = createRouter({ history: createMemoryHistory(), routes: [...routes] })
  await router.push('/')
  await router.isReady()
  const app = createSSRApp(RouterView)
  app.use(router)
  const html = await renderToString(app)

  expect(html).toContain('공구공구')
  expect(html).toContain('<h1>공동구매</h1>')
  expect(html).toContain('공동구매 제목 검색')
  expect(html).toContain('로그인')
  expect(html).toContain('멤버 체험')
  expect(html).toContain('운영자 체험')
  expect(html).not.toContain('공구공구에 로그인')
})

it('공동구매 상세 주소를 직접 열 수 있고 뒤로 가면 목록 주소로 돌아온다', async () => {
  const router = createRouter({ history: createMemoryHistory(), routes: [...routes] })
  await router.push('/')
  await router.push('/group-buys/42')
  expect(router.currentRoute.value.name).toBe('catalog-detail')
  expect(router.currentRoute.value.params.id).toBe('42')

  const back = new Promise<void>((resolve) => router.afterEach(() => resolve()))
  router.back()
  await back
  expect(router.currentRoute.value.fullPath).toBe('/')
})

it('운영자 등록 주소를 상세 ID로 오인하지 않고 직접 연다', async () => {
  const router = createRouter({ history: createMemoryHistory(), routes: [...routes] })
  await router.push('/operator/products/new')
  expect(router.currentRoute.value.name).toBe('operator-product-new')
  await router.push('/operator/group-buys/new')
  expect(router.currentRoute.value.name).toBe('operator-buy-new')
})

it('일반 상품 상세와 운영자 일반 주문 주소를 구분한다', async () => {
  const router = createRouter({ history: createMemoryHistory(), routes: [...routes] })
  await router.push('/products/5')
  expect(router.currentRoute.value.name).toBe('product-detail')
  await router.push('/operator/direct-orders')
  expect(router.currentRoute.value.name).toBe('operator-direct-orders')
})
