import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { expect, it } from 'vitest'
import App from './App.vue'

it('로그인 전에도 공동구매 화면과 검색을 먼저 보여준다', async () => {
  const html = await renderToString(createSSRApp(App))

  expect(html).toContain('공구공구')
  expect(html).toContain('<h1>공동구매</h1>')
  expect(html).toContain('공동구매 제목 검색')
  expect(html).toContain('로그인')
  expect(html).toContain('멤버 체험')
  expect(html).toContain('운영자 체험')
  expect(html).not.toContain('공구공구에 로그인')
})
