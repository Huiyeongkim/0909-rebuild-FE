import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { expect, it } from 'vitest'
import App from './App.vue'

it('공구공구 시작 화면을 렌더링한다', async () => {
  const html = await renderToString(createSSRApp(App))

  expect(html).toContain('함께 사는 즐거움')
})
