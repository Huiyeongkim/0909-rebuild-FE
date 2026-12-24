import { afterEach, expect, it, vi } from 'vitest'
import { resolveSession } from './session'

afterEach(() => vi.unstubAllGlobals())

function response(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status })
}

const application = {
  id: 3, memberId: 5, memberEmail: 'user@example.com', status: 'PENDING',
  rejectionReason: null,
  createdAt: '2026-12-24T00:00:00Z', updatedAt: '2026-12-24T00:00:00Z',
}

it('미로그인 사용자는 로그인 화면으로 보낸다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(401, { code: 'UNAUTHORIZED' })))
  expect(await resolveSession()).toEqual({ kind: 'guest' })
})

it('운영자는 상품 화면으로 보낸다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(200, [])))
  expect(await resolveSession()).toEqual({ kind: 'operator', products: [] })
})

it('관리자는 신청 목록 화면으로 보낸다', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(response(403, { code: 'FORBIDDEN' }))
    .mockResolvedValueOnce(response(200, [application]))
  vi.stubGlobal('fetch', fetchMock)
  expect(await resolveSession()).toEqual({ kind: 'admin', applications: [application] })
})

it('일반 회원은 신청 여부에 따라 신청 화면으로 보낸다', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(response(403, { code: 'FORBIDDEN' }))
    .mockResolvedValueOnce(response(403, { code: 'FORBIDDEN' }))
    .mockResolvedValueOnce(response(404, { code: 'OPERATOR_APPLICATION_NOT_FOUND' }))
    .mockResolvedValueOnce(response(403, { code: 'FORBIDDEN' }))
    .mockResolvedValueOnce(response(403, { code: 'FORBIDDEN' }))
    .mockResolvedValueOnce(response(200, application))
  vi.stubGlobal('fetch', fetchMock)

  expect(await resolveSession()).toEqual({ kind: 'member', application: null })
  expect(await resolveSession()).toEqual({ kind: 'member', application })
})

it('권한 판별 중 서버 오류는 숨기지 않는다', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(response(403, { code: 'FORBIDDEN' }))
    .mockResolvedValueOnce(response(500, { code: 'SERVER_ERROR', message: '서버 오류' }))
  vi.stubGlobal('fetch', fetchMock)
  await expect(resolveSession()).rejects.toMatchObject({ status: 500, code: 'SERVER_ERROR' })
})
