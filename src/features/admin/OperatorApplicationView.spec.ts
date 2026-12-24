import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { expect, it } from 'vitest'
import AdminApplicationView from './AdminApplicationView.vue'
import MemberApplicationView from '../account/MemberApplicationView.vue'

const pending = {
  id: 3, memberId: 5, memberEmail: 'user@example.com', status: 'PENDING' as const,
  rejectionReason: null,
  createdAt: '2026-12-24T00:00:00Z', updatedAt: '2026-12-24T00:00:00Z',
}

it('신청 이력이 없는 회원에게 신청 버튼을 보여준다', async () => {
  const html = await renderToString(createSSRApp(MemberApplicationView, { initialApplication: null }))
  expect(html).toContain('운영자 신청하기')
})

it('승인 대기 및 승인 완료 상태를 구분한다', async () => {
  const waiting = await renderToString(createSSRApp(MemberApplicationView, { initialApplication: pending }))
  const approved = await renderToString(createSSRApp(MemberApplicationView, {
    initialApplication: { ...pending, status: 'APPROVED' },
  }))

  expect(waiting).toContain('승인 대기 중')
  expect(waiting).not.toContain('운영자 신청하기')
  expect(approved).toContain('다시 로그인해 주세요')
})

it('관리자에게 대기 신청과 승인 동작을 보여준다', async () => {
  const empty = await renderToString(createSSRApp(AdminApplicationView, { initialApplications: [] }))
  const pendingList = await renderToString(createSSRApp(AdminApplicationView, {
    initialApplications: [pending],
  }))

  expect(empty).toContain('운영자 신청이 없습니다')
  expect(pendingList).toContain('user@example.com')
  expect(pendingList).toContain('승인</button>')
  expect(pendingList).toContain('반려</button>')
  expect(pendingList).toContain('결제·환불 미해결 주문')
})

it('반려된 회원에게 사유와 재신청 버튼을 보여준다', async () => {
  const rejected = await renderToString(createSSRApp(MemberApplicationView, {
    initialApplication: { ...pending, status: 'REJECTED', rejectionReason: '정보 보완 필요' },
  }))
  const admin = await renderToString(createSSRApp(AdminApplicationView, {
    initialApplications: [{ ...pending, status: 'REJECTED', rejectionReason: '정보 보완 필요' }],
  }))

  expect(rejected).toContain('정보 보완 필요')
  expect(rejected).toContain('다시 신청하기')
  expect(admin).toContain('반려 사유: 정보 보완 필요')
})
