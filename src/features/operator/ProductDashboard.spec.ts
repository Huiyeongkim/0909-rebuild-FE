import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { expect, it } from 'vitest'
import ProductDashboard from './ProductDashboard.vue'

it('상품 관리 진입 시 상품과 연결 공동구매 수를 보여주고 등록 폼은 숨긴다', async () => {
  const html = await renderToString(createSSRApp(ProductDashboard, { initialProducts: [{
    id: 7, name: '독서등', description: '책상용', category: '생활', regularPrice: 15000, thumbnailUrl: null,
    detailImageUrls: [], createdAt: '2026-12-27T00:00:00Z', updatedAt: '2026-12-27T00:00:00Z',
  }] }))

  expect(html).toContain('<h1>상품 관리</h1>')
  expect(html).toContain('독서등')
  expect(html).toContain('연결된 공동구매')
  expect(html).not.toContain('id="new-name"')
  expect(html).not.toContain('로그아웃')
  expect(html).not.toContain('대표 이미지 있음')
})
