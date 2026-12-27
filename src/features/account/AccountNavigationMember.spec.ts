import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { expect, it } from 'vitest'
import AccountNavigation from './AccountNavigation.vue'

it('멤버에게 주문·포인트·배송지·운영자 신청 메뉴만 보여준다', async () => {
  const html = await renderToString(createSSRApp(AccountNavigation, {
    view: 'orders', role: 'member', unreadNotifications: null,
  }))

  expect(html).toContain('aria-label="계정 메뉴"')
  expect(html).toContain('aria-controls="account-menu"')
  expect(html).toContain('aria-expanded="false"')
  expect(html).toMatch(/aria-current="page"[^>]*>주문 내역<\/button>/)
  expect(html).toContain('포인트')
  expect(html).toContain('배송지')
  expect(html).toContain('운영자 신청')
  expect(html).not.toContain('판매 관리')
  expect(html).not.toContain('상품 관리')
})

it('관리자에게는 운영자 신청과 판매 관리 메뉴를 보여주지 않는다', async () => {
  const html = await renderToString(createSSRApp(AccountNavigation, {
    view: 'orders', role: 'admin', unreadNotifications: null,
  }))

  expect(html).toContain('주문 내역')
  expect(html).not.toContain('운영자 신청')
  expect(html).not.toContain('판매 관리')
})
