import { afterEach, expect, it, vi } from 'vitest'
import { resolveSession } from './session'

afterEach(() => vi.unstubAllGlobals())
function response(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status })
}
it('미로그인 응답만 guest로 판별한다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(401, { code: 'UNAUTHORIZED' })))
  expect(await resolveSession()).toEqual({ kind: 'guest' })
})
it.each(['MEMBER', 'OPERATOR', 'ADMIN'] as const)('%s 세션을 업무 API 호출 없이 확인한다', async (role) => {
  const fetchMock = vi.fn().mockResolvedValue(response(200, { role }))
  vi.stubGlobal('fetch', fetchMock)
  expect(await resolveSession()).toEqual({ kind: role.toLowerCase() })
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(fetchMock).toHaveBeenCalledWith('/api/auth/me', expect.objectContaining({ credentials: 'include' }))
})
it.each([403, 500])('인증 조회 %s 오류를 비로그인으로 숨기지 않는다', async (status) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(status, { code: 'REQUEST_FAILED' })))
  await expect(resolveSession()).rejects.toMatchObject({ status })
})
it('네트워크 오류를 비로그인으로 숨기지 않는다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
  await expect(resolveSession()).rejects.toThrow('offline')
})
it.each([{}, { role: 'UNKNOWN' }, { role: null }])('잘못된 인증 응답은 거부한다: %j', async (body) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(200, body)))
  await expect(resolveSession()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})
