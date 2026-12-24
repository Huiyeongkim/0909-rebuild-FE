import { afterEach, expect, it, vi } from 'vitest'
import { ApiRequestError, createProduct, listProducts, login, signup, uploadProductImage } from './api'

afterEach(() => vi.unstubAllGlobals())

it('로그인 전에 CSRF 토큰을 받고 세션 쿠키를 포함한다', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'csrf-value' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetchMock)

  await login('operator@example.com', 'password123')

  expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/auth/csrf', { credentials: 'include' })
  const [url, options] = fetchMock.mock.calls[1] as [string, RequestInit]
  expect(url).toBe('/api/auth/login')
  expect(options.credentials).toBe('include')
  expect(new Headers(options.headers).get('X-CSRF-TOKEN')).toBe('csrf-value')
  expect(JSON.parse(options.body as string)).toEqual({
    email: 'operator@example.com', password: 'password123',
  })
})

it('회원가입에 CSRF 토큰과 세션 쿠키를 보내고 지급 포인트를 확인한다', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'csrf-value' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ id: 1, email: 'user@example.com', signupPoints: 3000 }),
      { status: 201 }))
  vi.stubGlobal('fetch', fetchMock)

  expect(await signup('user@example.com', 'password123')).toEqual({
    id: 1, email: 'user@example.com', signupPoints: 3000,
  })
  expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/auth/csrf', { credentials: 'include' })
  const [url, options] = fetchMock.mock.calls[1] as [string, RequestInit]
  expect(url).toBe('/api/auth/signup')
  expect(options.credentials).toBe('include')
  expect(new Headers(options.headers).get('X-CSRF-TOKEN')).toBe('csrf-value')
  expect(JSON.parse(options.body as string)).toEqual({
    email: 'user@example.com', password: 'password123',
  })
})

it('회원가입 중복 이메일과 잘못된 응답을 구분한다', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'first' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ code: 'EMAIL_ALREADY_EXISTS',
      message: '이미 가입된 이메일입니다.' }), { status: 409 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'second' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ id: 1, email: 'user@example.com' }),
      { status: 201 }))
  vi.stubGlobal('fetch', fetchMock)

  await expect(signup('user@example.com', 'password123'))
    .rejects.toMatchObject({ status: 409, code: 'EMAIL_ALREADY_EXISTS' })
  await expect(signup('user@example.com', 'password123'))
    .rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})

it('상품 응답을 확인하고 서버 오류를 전달한다', async () => {
  const product = {
    id: 1, name: '컵', description: '설명', category: '생활',
    thumbnailUrl: null, detailImageUrls: [], createdAt: '2026-12-24T00:00:00Z',
    updatedAt: '2026-12-24T00:00:00Z',
  }
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify([product]), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify([{ ...product, id: 'wrong' }]), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ code: 'FORBIDDEN', message: '접근할 수 없습니다.' }),
      { status: 403 }))
  vi.stubGlobal('fetch', fetchMock)

  expect(await listProducts()).toEqual([product])
  await expect(listProducts()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  await expect(listProducts()).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' })
})

it('상품과 이미지 변경 요청에 각각 CSRF 토큰을 보낸다', async () => {
  const product = {
    id: 2, name: '컵', description: '설명', category: '생활',
    thumbnailUrl: null, detailImageUrls: [], createdAt: '2026-12-24T00:00:00Z',
    updatedAt: '2026-12-24T00:00:00Z',
  }
  const image = { id: 3, productId: 2, kind: 'THUMBNAIL', mimeType: 'image/png',
    sizeBytes: 4, url: '/operator/products/2/images/3' }
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'first' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify(product), { status: 201 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'second' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify(image), { status: 201 }))
  vi.stubGlobal('fetch', fetchMock)

  await createProduct({ name: '컵', description: '설명', category: '생활' })
  await uploadProductImage(2, 'THUMBNAIL', new File(['data'], 'cup.png', { type: 'image/png' }))

  const [, createOptions] = fetchMock.mock.calls[1] as [string, RequestInit]
  const [, uploadOptions] = fetchMock.mock.calls[3] as [string, RequestInit]
  expect(new Headers(createOptions.headers).get('X-CSRF-TOKEN')).toBe('first')
  expect(new Headers(uploadOptions.headers).get('X-CSRF-TOKEN')).toBe('second')
  expect(uploadOptions.body).toBeInstanceOf(FormData)
  expect((uploadOptions.body as FormData).get('kind')).toBe('THUMBNAIL')
})

it('인증 실패는 상태 코드가 있는 오류로 구분한다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ code: 'UNAUTHORIZED', message: '로그인이 필요합니다.' }), { status: 401 }),
  ))

  await expect(listProducts()).rejects.toBeInstanceOf(ApiRequestError)
})
