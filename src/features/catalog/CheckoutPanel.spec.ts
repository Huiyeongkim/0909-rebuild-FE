import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { expect, it } from 'vitest'
import CheckoutPanel from './CheckoutPanel.vue'

it('일반 구매도 동일 결제 입력 패널에 배송지와 포인트를 불러온다', async () => {
  const html = await renderToString(createSSRApp(CheckoutPanel, { product: {
    id: 1, name: '컵', description: '설명', category: '생활', regularPrice: 1000,
    salePrice: 900, saleEnabled: true, stockQuantity: 2, reservedQuantity: 0,
    salePublishedAt: '2026-12-28T00:00:00Z', thumbnailUrl: null, detailImageUrls: [],
    createdAt: '2026-12-28T00:00:00Z', updatedAt: '2026-12-28T00:00:00Z',
  } }))
  expect(html).toContain('<h2>바로 구매</h2>')
  expect(html).toContain('배송지와 포인트를 불러오는 중입니다.')
  expect(html).not.toContain('공동구매 참여')
})
