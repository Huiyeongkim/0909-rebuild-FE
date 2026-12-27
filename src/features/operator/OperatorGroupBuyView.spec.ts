import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { expect, it } from 'vitest'
import OperatorGroupBuyView from './OperatorGroupBuyView.vue'

it('내 공동구매 진입 시 목록을 먼저 보여주고 초안 입력 폼은 숨긴다', async () => {
  const html = await renderToString(createSSRApp(OperatorGroupBuyView, { products: [] }))

  expect(html).toContain('<h1>내 공동구매</h1>')
  expect(html).toContain('등록한 공동구매')
  expect(html).toContain('새 공동구매 만들기')
  expect(html).toContain('공동구매 상태 필터')
  expect(html).not.toContain('id="buy-title"')
  expect(html).not.toContain('공동구매 기본 정보')
})
