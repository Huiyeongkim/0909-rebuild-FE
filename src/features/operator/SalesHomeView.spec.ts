import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { expect, it } from 'vitest'
import SalesHomeView from './SalesHomeView.vue'

it('판매 관리에서 상품·공동구매·알림으로 이동할 수 있게 보여준다', async () => {
  const html = await renderToString(createSSRApp(SalesHomeView, { unreadNotifications: 2 }))

  expect(html).toContain('상품 관리')
  expect(html).toContain('내 공동구매')
  expect(html).toContain('운영 알림 (2)')
})
