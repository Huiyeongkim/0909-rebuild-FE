import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { expect, it } from 'vitest'
import AccountNavigation from './AccountNavigation.vue'

it('운영자에게 마이페이지와 판매 관리 메뉴를 함께 보여준다', async () => {
  const html = await renderToString(createSSRApp(AccountNavigation, {
    view: 'operator-notifications', role: 'operator', unreadNotifications: 2,
  }))

  expect(html).toContain('주문 내역')
  expect(html).toContain('포인트')
  expect(html).toContain('배송지')
  expect(html).toContain('판매 관리')
  expect(html.indexOf('판매 관리')).toBeLessThan(html.indexOf('마이페이지'))
  expect(html).toContain('상품 관리')
  expect(html).toContain('내 공동구매')
  expect(html).toMatch(/aria-current="page"[^>]*>\s*운영 알림<span> \(2\)<\/span><\/button>/)
  expect(html).not.toContain('운영자 신청')
})
