import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { expect, it } from 'vitest'
import MyPageView from './MyPageView.vue'

it('일반 회원의 마이페이지에 주문·포인트·배송지와 운영자 신청을 보여준다', async () => {
  const html = await renderToString(createSSRApp(MyPageView, { showOperatorApplication: true }))

  expect(html).toContain('주문 내역')
  expect(html).toContain('포인트')
  expect(html).toContain('배송지')
  expect(html).toContain('운영자 신청')
})

it('운영자와 관리자의 마이페이지에는 운영자 신청을 보여주지 않는다', async () => {
  const html = await renderToString(createSSRApp(MyPageView, { showOperatorApplication: false }))

  expect(html).toContain('주문 내역')
  expect(html).not.toContain('운영자 신청')
})
