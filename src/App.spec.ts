import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { expect, it } from 'vitest'
import App from './App.vue'

it('계정 정보를 불러오는 동안 상태를 알린다', async () => {
  const html = await renderToString(createSSRApp(App))

  expect(html).toContain('공구공구')
  expect(html).toContain('계정 정보를 불러오는 중입니다.')
})
