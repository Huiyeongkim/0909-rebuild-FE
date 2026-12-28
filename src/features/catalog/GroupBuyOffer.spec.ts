import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'
import { expect, it } from 'vitest'
import GroupBuyOffer from './GroupBuyOffer.vue'

const offer = { productId: 2, productName: '주방 수세미 세트', productDescription: '설거지용 수세미입니다.',
  unitPrice: 7900, regularPrice: 12900, salePrice: 9900, productDetailAvailable: true }

async function render(overrides: Partial<Omit<typeof offer, 'regularPrice'>> & { regularPrice?: number | null } = {}) {
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/', component: { template: '<div />' } },
    { path: '/products/:id', component: { template: '<div />' } },
  ] })
  await router.push('/')
  await router.isReady()
  return renderToString(createSSRApp(GroupBuyOffer, { groupBuy: { ...offer, ...overrides } }).use(router))
}

it('일반 판매가와 별개로 정가 대비 할인율을 내림하고 연결 상품으로 이동한다', async () => {
  const html = await render()
  expect(html).toContain('<s>12,900원</s>')
  expect(html).toContain('38%')
  expect(html).not.toContain('39%')
  expect(html).toContain('정가 대비 5,000원 할인')
  expect(html).toContain('일반 판매가 9,900원')
  expect(html).toContain('href="/products/2"')
  expect(html).toContain('aria-label="주방 수세미 세트 일반 상품 보기"')
})

it.each([undefined, null, 7900, 6900])('정가 %s이면 할인 표시 없이 공구가를 유지한다', async (regularPrice) => {
  const html = await render({ regularPrice })
  expect(html).toContain('7,900')
  expect(html).not.toContain('<s>')
  expect(html).not.toContain('정가 대비')
  expect(html).toContain('href="/products/2"')
})

it('1% 미만 차이는 할인 금액만 표시하여 0% 할인을 광고하지 않는다', async () => {
  const html = await render({ regularPrice: 10000, unitPrice: 9999 })
  expect(html).toContain('정가 대비 1원 할인')
  expect(html).not.toContain('0%')
})

it('안전 정수 범위의 큰 가격도 할인율을 과장하지 않는다', async () => {
  const html = await render({ regularPrice: Number.MAX_SAFE_INTEGER, unitPrice: 1 })
  expect(html).toContain('99%')
  expect(html).not.toContain('100%')
})

it.each([false, undefined])('상품 공개 여부 %s이면 일반 판매가와 이동 링크를 숨긴다', async (productDetailAvailable) => {
  const html = await render({ productDetailAvailable })
  expect(html).not.toContain('연결 상품')
  expect(html).not.toContain('일반 판매가')
  expect(html).not.toContain('href=')
  expect(html).toContain('정가 대비 5,000원 할인')
})
