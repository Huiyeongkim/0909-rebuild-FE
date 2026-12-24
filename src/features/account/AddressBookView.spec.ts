import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { expect, it } from 'vitest'
import AddressBookView from './AddressBookView.vue'

it('배송지 화면에 등록 폼과 로딩 상태를 보여준다', async () => {
  const html = await renderToString(createSSRApp(AddressBookView))
  expect(html).toContain('배송지 등록')
  expect(html).toContain('배송지를 불러오는 중입니다')
  expect(html).toContain('기본 배송지로 지정')
})
