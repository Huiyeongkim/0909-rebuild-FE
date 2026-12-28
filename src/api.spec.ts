import { afterEach, expect, it, vi } from 'vitest'
import { ApiRequestError, createDirectOrder, getPublicProduct, configureProductInventory, configureProductSale, applyForOperator, approveOperatorApplication, approveOrderReturn, cancelOrder, createAddress, createProduct,
  confirmTossPayment, createGroupBuy, createOrder, deleteAddress, getGroupBuy, getOrder,
  getMyOperatorApplication, getPointBalance, getProduct, listAddresses, listMyOperatorApplications,
  listMyOrders, listOperatorApplications, listOperatorNotifications, listOperatorOrders, listOrderRecoveries,
  listRefundExclusions, listSettlementCandidates,
  listOwnGroupBuys,
  listPointTransactions, listProducts, login, demoLogin, openGroupBuy, readOperatorNotification,
  rejectOperatorApplication, rejectOrderReturn, requestOrderReturn, searchGroupBuys,
  listPublicProducts, signup, updateAddress, uploadProductImage } from './api'

afterEach(() => vi.unstubAllGlobals())

it('관리자 미해결 주문 페이지를 검증하고 잘못된 상태를 거부한다', async () => {
  const entry = { orderId: 7, groupBuyId: 3, status: 'CANCEL_REQUESTED',
    returnStatus: 'REFUND_PENDING', paymentExpiresAt: '2026-12-24T00:00:00Z',
    recoveryStartedAt: '2026-12-24T00:00:00Z', recoveryAttempts: 2,
    nextRecoveryAttemptAt: '2026-12-24T00:01:00Z',
    recoveryErrorCode: 'REMOTE_UNAVAILABLE', reviewRequired: true }
  const page = { content: [entry], totalElements: 1, totalPages: 1, number: 0 }
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(page), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ ...page,
      content: [{ ...entry, status: 'PAID' }] }), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)

  expect(await listOrderRecoveries()).toEqual(page)
  expect(fetchMock).toHaveBeenCalledWith('/api/admin/order-recovery?page=0',
    expect.objectContaining({ credentials: 'include' }))
  await expect(listOrderRecoveries()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})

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

it('체험 로그인도 계정 선택값과 CSRF 토큰을 보낸다', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'csrf-value' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetchMock)

  await demoLogin('MEMBER')

  expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/auth/csrf', { credentials: 'include' })
  const [url, options] = fetchMock.mock.calls[1] as [string, RequestInit]
  expect(url).toBe('/api/auth/demo-login')
  expect(options.credentials).toBe('include')
  expect(new Headers(options.headers).get('X-CSRF-TOKEN')).toBe('csrf-value')
  expect(JSON.parse(options.body as string)).toEqual({ account: 'MEMBER' })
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
    id: 1, name: '컵', description: '설명', category: '생활', regularPrice: 15000,
    thumbnailUrl: null, detailImageUrls: [], createdAt: '2026-12-24T00:00:00Z',
    updatedAt: '2026-12-24T00:00:00Z',
  }
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify([product]), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify([{ ...product, id: 'wrong' }]), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify([{ ...product, regularPrice: -1 }]), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ code: 'FORBIDDEN', message: '접근할 수 없습니다.' }),
      { status: 403 }))
  vi.stubGlobal('fetch', fetchMock)

  expect(await listProducts()).toEqual([product])
  await expect(listProducts()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  await expect(listProducts()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  await expect(listProducts()).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' })
})

it('선택한 상품의 단건 상세를 조회한다', async () => {
  const product = {
    id: 2, name: '컵', description: '설명', category: '생활', regularPrice: null,
    thumbnailUrl: null, detailImageUrls: [], createdAt: '2026-12-24T00:00:00Z',
    updatedAt: '2026-12-24T00:00:00Z',
  }
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(product), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)

  expect(await getProduct(2)).toEqual(product)
  expect(fetchMock).toHaveBeenCalledWith('/api/operator/products/2',
    expect.objectContaining({ credentials: 'include' }))
})

it('운영자 신청과 관리자 승인에 CSRF 토큰을 보내고 응답을 검증한다', async () => {
  const pending = { id: 3, memberId: 5, memberEmail: 'user@example.com', status: 'PENDING',
    rejectionReason: null, createdAt: '2026-12-24T00:00:00Z', updatedAt: '2026-12-24T00:00:00Z' }
  const approved = { ...pending, status: 'APPROVED' }
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'apply-token' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify(pending), { status: 201 }))
    .mockResolvedValueOnce(new Response(JSON.stringify(pending), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify([pending]), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'approve-token' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify(approved), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)

  expect(await applyForOperator()).toEqual(pending)
  expect(await getMyOperatorApplication()).toEqual(pending)
  expect(await listOperatorApplications()).toEqual([pending])
  expect(await approveOperatorApplication(3)).toEqual(approved)

  const [applyUrl, applyOptions] = fetchMock.mock.calls[1] as [string, RequestInit]
  const [approveUrl, approveOptions] = fetchMock.mock.calls[5] as [string, RequestInit]
  expect(applyUrl).toBe('/api/operator-applications')
  expect(approveUrl).toBe('/api/admin/operator-applications/3/approval')
  expect(applyOptions.credentials).toBe('include')
  expect(approveOptions.credentials).toBe('include')
  expect(new Headers(applyOptions.headers).get('X-CSRF-TOKEN')).toBe('apply-token')
  expect(new Headers(approveOptions.headers).get('X-CSRF-TOKEN')).toBe('approve-token')
})

it('운영자 신청 응답의 상태와 필드를 검증한다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
    id: 3, memberId: 5, memberEmail: 'user@example.com', status: 'UNKNOWN',
    createdAt: '2026-12-24T00:00:00Z', updatedAt: '2026-12-24T00:00:00Z',
  }), { status: 200 })))

  await expect(getMyOperatorApplication()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})

it('반려 사유와 신청 이력을 검증하고 CSRF 토큰으로 반려 요청을 보낸다', async () => {
  const rejected = { id: 3, memberId: 5, memberEmail: 'user@example.com', status: 'REJECTED',
    rejectionReason: '정보 보완 필요', createdAt: '2026-12-24T00:00:00Z',
    updatedAt: '2026-12-24T00:00:00Z' }
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify([rejected]), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'reject-token' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify(rejected), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify([{ ...rejected, rejectionReason: 42 }]),
      { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)

  expect(await listMyOperatorApplications()).toEqual([rejected])
  expect(await rejectOperatorApplication(3, '정보 보완 필요')).toEqual(rejected)
  const [url, options] = fetchMock.mock.calls[2] as [string, RequestInit]
  expect(url).toBe('/api/admin/operator-applications/3/rejection')
  expect(JSON.parse(options.body as string)).toEqual({ reason: '정보 보완 필요' })
  expect(new Headers(options.headers).get('X-CSRF-TOKEN')).toBe('reject-token')
  await expect(listMyOperatorApplications()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})

it('배송지 등록·조회·수정·삭제에 세션과 CSRF 토큰을 사용한다', async () => {
  const address = { id: 4, recipientName: '김회원', phone: '01012345678', postalCode: '12345',
    addressLine1: '서울시', addressLine2: null, isDefault: true,
    createdAt: '2026-12-24T00:00:00Z', updatedAt: '2026-12-24T00:00:00Z' }
  const input = { recipientName: '김회원', phone: '01012345678', postalCode: '12345',
    addressLine1: '서울시', addressLine2: '', isDefault: false }
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'create' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify(address), { status: 201 }))
    .mockResolvedValueOnce(new Response(JSON.stringify([address]), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'update' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify(address), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'delete' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetchMock)

  expect(await createAddress(input)).toEqual(address)
  expect(await listAddresses()).toEqual([address])
  expect(await updateAddress(4, { isDefault: true })).toEqual(address)
  await deleteAddress(4)

  expect(fetchMock.mock.calls[1][0]).toBe('/api/me/addresses')
  expect(fetchMock.mock.calls[2][0]).toBe('/api/me/addresses')
  expect(fetchMock.mock.calls[4][0]).toBe('/api/me/addresses/4')
  expect(fetchMock.mock.calls[6][0]).toBe('/api/me/addresses/4')
  for (const [index, token] of [[1, 'create'], [4, 'update'], [6, 'delete']] as const) {
    const options = fetchMock.mock.calls[index][1] as RequestInit
    expect(options.credentials).toBe('include')
    expect(new Headers(options.headers).get('X-CSRF-TOKEN')).toBe(token)
  }
})

it('배송지 응답 필드를 검증한다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify([{ id: 1 }]),
    { status: 200 })))
  await expect(listAddresses()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})

it('상품과 이미지 변경 요청에 각각 CSRF 토큰을 보낸다', async () => {
  const product = {
    id: 2, name: '컵', description: '설명', category: '생활', regularPrice: 15000,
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

  await createProduct({ name: '컵', description: '설명', category: '생활', regularPrice: 15000 })
  await uploadProductImage(2, 'THUMBNAIL', new File(['data'], 'cup.png', { type: 'image/png' }))

  const [, createOptions] = fetchMock.mock.calls[1] as [string, RequestInit]
  const [, uploadOptions] = fetchMock.mock.calls[3] as [string, RequestInit]
  expect(new Headers(createOptions.headers).get('X-CSRF-TOKEN')).toBe('first')
  expect(JSON.parse(createOptions.body as string).regularPrice).toBe(15000)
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

it('공개 공동구매 검색·상세와 운영자 초안·공개 요청을 구분한다', async () => {
  const buy = { id: 7, productId: 2, productName: '컵', productDescription: '설명', category: '생활',
    title: '컵 공동구매', unitPrice: 10000, targetQuantity: 2, maxQuantity: 5, paidQuantity: 0,
    finalPaidQuantity: null, startsAt: '2026-12-24T00:00:00Z', endsAt: '2026-12-25T00:00:00Z',
    status: 'OPEN', thumbnailUrl: '/group-buys/7/images/1', detailImageUrls: [],
    createdAt: '2026-12-24T00:00:00Z', updatedAt: '2026-12-24T00:00:00Z' }
  const draft = { ...buy, status: 'DRAFT' }
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ content: [buy], totalElements: 1,
      totalPages: 1, number: 0 }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify(buy), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify([draft]), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'create-token' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify(draft), { status: 201 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'open-token' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify(buy), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)

  expect((await searchGroupBuys(' 컵 ', 0)).content).toEqual([buy])
  expect(await getGroupBuy(7)).toEqual(buy)
  expect(await listOwnGroupBuys()).toEqual([draft])
  const input = { productId: 2, title: '컵 공동구매', unitPrice: 10000, targetQuantity: 2,
    maxQuantity: 5, startsAt: buy.startsAt, endsAt: buy.endsAt }
  expect(await createGroupBuy(input)).toEqual(draft)
  expect(await openGroupBuy(7)).toEqual(buy)

  expect(fetchMock.mock.calls[0][0]).toBe('/api/group-buys?page=0&q=%EC%BB%B5')
  expect(fetchMock.mock.calls[1][0]).toBe('/api/group-buys/7')
  expect(fetchMock.mock.calls[2][0]).toBe('/api/operator/group-buys')
  expect(new Headers((fetchMock.mock.calls[4][1] as RequestInit).headers).get('X-CSRF-TOKEN'))
    .toBe('create-token')
  expect(new Headers((fetchMock.mock.calls[6][1] as RequestInit).headers).get('X-CSRF-TOKEN'))
    .toBe('open-token')
})

it('공동구매 응답의 필수 필드와 상태를 검사한다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
    content: [{ id: 1, status: 'UNKNOWN' }], totalElements: 1, totalPages: 1, number: 0,
  }), { status: 200 })))
  await expect(searchGroupBuys()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})

it('내 포인트 잔액과 거래 이력을 세션으로 조회한다', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ balance: 3000, availablePoints: 3000,
      reservedPoints: 0 }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ content: [{ id: 1, type: 'SIGNUP_BONUS',
      amount: 3000, createdAt: '2026-12-24T00:00:00Z' }], totalElements: 1, totalPages: 1,
    number: 0 }), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)

  expect((await getPointBalance()).availablePoints).toBe(3000)
  expect((await listPointTransactions(0)).content[0]?.type).toBe('SIGNUP_BONUS')
  expect(fetchMock.mock.calls[0][0]).toBe('/api/me/points')
  expect(fetchMock.mock.calls[1][0]).toBe('/api/me/point-transactions?page=0')
  expect((fetchMock.mock.calls[0][1] as RequestInit).credentials).toBe('include')
})

it('잘못된 포인트 응답은 화면에 전달하지 않는다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ balance: 'wrong' }),
    { status: 200 })))
  await expect(getPointBalance()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})

it('주문 생성의 멱등키와 Toss 서버 승인에 CSRF 토큰을 보낸다', async () => {
  const order = { id: 10, groupBuyId: 7, productName: '컵', productThumbnailUrl: null,
    unitPrice: 10000, quantity: 1, totalPrice: 10000, pointAmount: 3000, tossAmount: 7000,
    tossOrderId: 'gonggu-order-10', status: 'PAYMENT_PENDING', paymentStatus: 'PENDING',
    paymentExpiresAt: '2026-12-24T00:10:00Z', cancellable: true, shipmentStatus: null,
    deliveredAt: null, returnable: false, returnStatus: null, returnReason: null,
    returnRejectionReason: null, returnRequestedAt: null,
    cancellationReason: null, cancellationRequestedAt: null, cancellationCompletedAt: null,
    refundPolicyId: null, refundPointAmount: null, refundTossAmount: null,
    nextShipmentTransitionAt: null, shippingAddress: { recipientName: '구매자', phone: '01012345678',
      postalCode: '12345', addressLine1: '서울시', addressLine2: null },
    createdAt: '2026-12-24T00:00:00Z', updatedAt: '2026-12-24T00:00:00Z' }
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'order-token' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify(order), { status: 201 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'confirm-token' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ ...order, status: 'PAID', paymentStatus: 'PAID' }),
      { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ content: [{ ...order,
      cancellationReason: undefined, cancellationRequestedAt: undefined,
      cancellationCompletedAt: undefined, refundPolicyId: undefined,
      refundPointAmount: undefined, refundTossAmount: undefined }], totalElements: 1,
      totalPages: 1, number: 0 }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ content: [order], totalElements: 1,
      totalPages: 1, number: 0 }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'cancel-token' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ ...order, status: 'CANCEL_REQUESTED',
      paymentStatus: 'CANCEL_PENDING', cancellable: false }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'return-token' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ ...order, returnable: false,
      returnStatus: 'REQUESTED', returnReason: '불량', returnRequestedAt: '2026-12-24T00:00:00Z' }),
      { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'approval-token' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ ...order, returnStatus: 'REFUND_PENDING',
      returnReason: '불량', returnRequestedAt: '2026-12-24T00:00:00Z' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'rejection-token' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ ...order, returnStatus: 'REJECTED',
      returnReason: '불량', returnRejectionReason: '기준 미충족',
      returnRequestedAt: '2026-12-24T00:00:00Z' }), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)

  expect(await createOrder(7, { quantity: 1, pointAmount: 3000, addressId: 2 }, 'retry-key-123'))
    .toEqual(order)
  expect((await confirmTossPayment(10, 'payment-1', order.tossOrderId, 7000)).status).toBe('PAID')
  expect((await listMyOrders()).content).toEqual([order])
  expect((await listOperatorOrders(7, 0, 10, 'PAYMENT_PENDING')).content).toEqual([order])
  expect((await cancelOrder(10)).status).toBe('CANCEL_REQUESTED')
  expect((await requestOrderReturn(10, '불량')).returnStatus).toBe('REQUESTED')
  expect((await approveOrderReturn(7, 10)).returnStatus).toBe('REFUND_PENDING')
  expect((await rejectOrderReturn(7, 10, '기준 미충족')).returnStatus).toBe('REJECTED')
  const [createPath, createInit] = fetchMock.mock.calls[1] as [string, RequestInit]
  const [confirmPath, confirmInit] = fetchMock.mock.calls[3] as [string, RequestInit]
  expect(createPath).toBe('/api/group-buys/7/orders')
  expect(new Headers(createInit.headers).get('X-CSRF-TOKEN')).toBe('order-token')
  expect(new Headers(createInit.headers).get('X-Idempotency-Key')).toBe('retry-key-123')
  expect(confirmPath).toBe('/api/orders/10/toss-confirmation')
  expect(new Headers(confirmInit.headers).get('X-CSRF-TOKEN')).toBe('confirm-token')
  expect(JSON.parse(confirmInit.body as string)).toEqual({ paymentKey: 'payment-1',
    tossOrderId: order.tossOrderId, amount: 7000 })
  expect(fetchMock.mock.calls[5][0]).toBe('/api/operator/group-buys/7/orders?page=0&orderId=10&status=PAYMENT_PENDING')
  expect(fetchMock.mock.calls[7][0]).toBe('/api/orders/10/cancellation')
  expect(new Headers((fetchMock.mock.calls[7][1] as RequestInit).headers).get('X-CSRF-TOKEN'))
    .toBe('cancel-token')
  expect(fetchMock.mock.calls[9][0]).toBe('/api/orders/10/return')
  expect(JSON.parse((fetchMock.mock.calls[9][1] as RequestInit).body as string)).toEqual({ reason: '불량' })
  expect(fetchMock.mock.calls[11][0]).toBe('/api/operator/group-buys/7/orders/10/return/approval')
  expect(fetchMock.mock.calls[13][0]).toBe('/api/operator/group-buys/7/orders/10/return/rejection')
  expect(JSON.parse((fetchMock.mock.calls[13][1] as RequestInit).body as string))
    .toEqual({ reason: '기준 미충족' })

  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ ...order,
    shipmentStatus: 'UNKNOWN' }), { status: 200 })))
  await expect(getOrder(10)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})

it('정산 대상 후보 페이지의 금액과 필수 필드를 검증한다', async () => {
  const candidate = { orderId: 10, groupBuyId: 7, deliveredAt: '2026-12-01T00:00:00Z',
    grossOrderAmount: 10000, pointAmount: 3000, tossAmount: 7000,
    platformFeeRatePercent: 5, platformFeeAmount: 500, estimatedSellerAmount: 9500 }
  const page = { content: [candidate], totalElements: 1, totalPages: 1, number: 0 }
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(page), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ ...page,
      content: [{ ...candidate, grossOrderAmount: '10000' }] }), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)

  expect(await listSettlementCandidates(7)).toEqual(page)
  expect(fetchMock.mock.calls[0][0]).toBe('/api/operator/group-buys/7/orders/settlement-candidates?page=0')
  await expect(listSettlementCandidates(7)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})

it('환불 제외 내역의 사유와 수단별 금액을 검증한다', async () => {
  const refund = { orderId: 11, groupBuyId: 7, cancellationReason: 'RETURN_APPROVED',
    cancellationCompletedAt: '2026-12-25T00:00:00Z', refundPointAmount: 3000,
    refundTossAmount: 7000, totalRefundAmount: 10000 }
  const page = { content: [refund], totalElements: 1, totalPages: 1, number: 0 }
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(page), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ ...page,
      content: [{ ...refund, cancellationReason: 'INVALID' }] }), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)

  expect(await listRefundExclusions(7)).toEqual(page)
  expect(fetchMock.mock.calls[0][0]).toBe('/api/operator/group-buys/7/orders/refund-exclusions?page=0')
  await expect(listRefundExclusions(7)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})

it('잘못된 주문 상태 응답을 거부한다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ content: [{ id: 1,
    status: 'INVALID' }], totalElements: 1, totalPages: 1, number: 0 }), { status: 200 })))
  await expect(listMyOrders()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})

it('운영자 알림과 미읽음 수를 조회하고 CSRF 토큰으로 읽음 처리한다', async () => {
  const notification = { id: 5, type: 'ORDER_PAID', groupBuyId: 7, orderId: 10,
    quantity: 1, paidQuantity: null, targetQuantity: null,
    createdAt: '2026-12-24T00:00:00Z', readAt: null }
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ notifications: {
      content: [notification], totalElements: 1, totalPages: 1, number: 0,
    }, unreadCount: 1 }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'read-token' }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ ...notification,
      readAt: '2026-12-24T01:00:00Z' }), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)

  expect((await listOperatorNotifications()).unreadCount).toBe(1)
  expect((await readOperatorNotification(5)).readAt).toBe('2026-12-24T01:00:00Z')
  expect(fetchMock.mock.calls[0][0]).toBe('/api/operator/notifications?page=0&size=20')
  expect(fetchMock.mock.calls[2][0]).toBe('/api/operator/notifications/5')
  expect(new Headers((fetchMock.mock.calls[2][1] as RequestInit).headers).get('X-CSRF-TOKEN'))
    .toBe('read-token')
})

it('잘못된 운영자 알림 응답을 거부한다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ notifications: {
    content: [{ id: 1, type: 'UNKNOWN' }], totalElements: 1, totalPages: 1, number: 0,
  }, unreadCount: 1 }), { status: 200 })))
  await expect(listOperatorNotifications()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})

it('일반 주문은 공구 없이 생성하고 공통 주문 조회로 검증한다', async () => {
  const order = { id: 10, groupBuyId: null, productId: 5, orderType: 'DIRECT', productName: '컵', productThumbnailUrl: null,
    unitPrice: 10000, quantity: 1, totalPrice: 10000, pointAmount: 3000, tossAmount: 7000,
    tossOrderId: 'gonggu-order-10', status: 'PAYMENT_PENDING', paymentStatus: 'PENDING',
    paymentExpiresAt: '2026-12-24T00:10:00Z', cancellable: true, shipmentStatus: null,
    deliveredAt: null, returnable: false, returnStatus: null, returnReason: null,
    returnRejectionReason: null, returnRequestedAt: null,
    cancellationReason: null, cancellationRequestedAt: null, cancellationCompletedAt: null,
    refundPolicyId: null, refundPointAmount: null, refundTossAmount: null,
    nextShipmentTransitionAt: null, shippingAddress: { recipientName: '구매자', phone: '01012345678',
      postalCode: '12345', addressLine1: '서울시', addressLine2: null },
    createdAt: '2026-12-24T00:00:00Z', updatedAt: '2026-12-24T00:00:00Z' }
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'direct-csrf' })))
    .mockResolvedValueOnce(new Response(JSON.stringify(order), { status: 201 }))
    .mockResolvedValueOnce(new Response(JSON.stringify(order)))
    .mockResolvedValueOnce(new Response(JSON.stringify({ ...order, groupBuyId: 7 })))
  vi.stubGlobal('fetch', fetchMock)
  expect(await createDirectOrder(5, { quantity: 1, pointAmount: 3000, addressId: 2 }, 'direct-order-key')).toMatchObject({ orderType: 'DIRECT', groupBuyId: null })
  const [url, options] = fetchMock.mock.calls[1] as [string, RequestInit]
  expect(url).toBe('/api/products/5/orders')
  expect(new Headers(options.headers).get('X-Idempotency-Key')).toBe('direct-order-key')
  expect(new Headers(options.headers).get('X-CSRF-TOKEN')).toBe('direct-csrf')
  expect(await getOrder(10)).toMatchObject({ productId: 5 })
  await expect(getOrder(10)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})

it('일반 판매 설정과 공개 상품의 재고 응답을 검증한다', async () => {
  const product = { id: 5, name: '컵', description: '설명', category: '생활', regularPrice: 15000,
    thumbnailUrl: '/products/5/images/1', detailImageUrls: [], createdAt: '2026-12-28T00:00:00Z',
    updatedAt: '2026-12-28T00:00:00Z', salePrice: 10000, saleEnabled: true, stockQuantity: 5,
    reservedQuantity: 1, salePublishedAt: '2026-12-28T00:00:00Z' }
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'sale-csrf' })))
    .mockResolvedValueOnce(new Response(JSON.stringify(product)))
    .mockResolvedValueOnce(new Response(JSON.stringify(product)))
    .mockResolvedValueOnce(new Response(JSON.stringify({ ...product, reservedQuantity: 6 })))
  vi.stubGlobal('fetch', fetchMock)
  await configureProductSale(5, { salePrice: 10000, saleEnabled: true })
  expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/operator/products/5/sale')
  expect(JSON.parse((fetchMock.mock.calls[1]?.[1] as RequestInit).body as string)).toEqual({ salePrice: 10000, saleEnabled: true })
  expect(await getPublicProduct(5)).toEqual(product)
  await expect(getPublicProduct(5)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})

it('일반 주문 정산 조회는 공구 경로를 사용하지 않는다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ content: [], totalElements: 0, totalPages: 0, number: 0 }))))
  await listSettlementCandidates(null)
  expect(fetch).toHaveBeenCalledWith('/api/operator/direct-orders/settlement-candidates?page=0', expect.anything())
})

it('일반 판매가 없는 상품도 CSRF를 포함해 공통 재고만 변경한다', async () => {
  const product = { id: 5, name: '컵', description: '설명', category: '생활', regularPrice: 15000,
    thumbnailUrl: null, detailImageUrls: [], createdAt: '2026-12-28T00:00:00Z',
    updatedAt: '2026-12-28T00:00:00Z', salePrice: null, saleEnabled: false, stockQuantity: 5,
    reservedQuantity: 2, salePublishedAt: null }
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'inventory-csrf' })))
    .mockResolvedValueOnce(new Response(JSON.stringify(product)))
  vi.stubGlobal('fetch', fetchMock)
  expect(await configureProductInventory(5, 5)).toEqual(product)
  const [url, options] = fetchMock.mock.calls[1] as [string, RequestInit]
  expect(url).toBe('/api/operator/products/5/inventory')
  expect(JSON.parse(options.body as string)).toEqual({ stockQuantity: 5 })
  expect(new Headers(options.headers).get('X-CSRF-TOKEN')).toBe('inventory-csrf')
})

it('공구의 구매 가능 수량은 0을 허용하고 음수·소수는 거절한다', async () => {
  const buy = { id: 7, productId: 2, productName: '컵', productDescription: '설명', category: '생활',
    title: '공구', unitPrice: 1000, targetQuantity: 2, maxQuantity: 5, paidQuantity: 0,
    availableQuantity: 0, finalPaidQuantity: null, startsAt: '2026-12-28T00:00:00Z',
    endsAt: '2026-12-29T00:00:00Z', status: 'OPEN', thumbnailUrl: null, detailImageUrls: [],
    createdAt: '2026-12-28T00:00:00Z', updatedAt: '2026-12-28T00:00:00Z' }
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(buy)))
    .mockResolvedValueOnce(new Response(JSON.stringify({ ...buy, availableQuantity: -1 })))
    .mockResolvedValueOnce(new Response(JSON.stringify({ ...buy, availableQuantity: 0.5 }))))
  expect(await getGroupBuy(7)).toMatchObject({ availableQuantity: 0 })
  await expect(getGroupBuy(7)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  await expect(getGroupBuy(7)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})


const linkedProductBuy = { id: 48, productId: 2, productName: '수세미', productDescription: '설명', category: '생활',
  title: '수세미 공동구매', unitPrice: 7900, targetQuantity: 3, maxQuantity: 10, paidQuantity: 5,
  finalPaidQuantity: 5, startsAt: '2026-12-01T00:00:00Z', endsAt: '2026-12-25T00:00:00Z',
  status: 'SUCCEEDED', thumbnailUrl: null, detailImageUrls: [],
  createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-25T00:00:00Z',
  regularPrice: 12900, salePrice: 9900, productDetailAvailable: true }

it('공구의 등록 정가와 공개 상품 가격을 받으며 구버전·미공개 응답도 허용한다', async () => {
  const legacy = { ...linkedProductBuy, regularPrice: undefined, salePrice: undefined, productDetailAvailable: undefined }
  const unpublished = { ...linkedProductBuy, regularPrice: null, salePrice: null, productDetailAvailable: false }
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(linkedProductBuy)))
    .mockResolvedValueOnce(new Response(JSON.stringify(legacy)))
    .mockResolvedValueOnce(new Response(JSON.stringify(unpublished))))
  expect(await getGroupBuy(48)).toEqual(linkedProductBuy)
  expect(await getGroupBuy(48)).toMatchObject({ id: 48, unitPrice: 7900 })
  expect(await getGroupBuy(48)).toEqual(unpublished)
})

it.each([
  { regularPrice: -1 }, { regularPrice: 0 }, { regularPrice: '12900' },
  { regularPrice: 12900.5 }, { regularPrice: Number.MAX_SAFE_INTEGER + 1 },
  { salePrice: -1 }, { salePrice: 0 }, { salePrice: '9900' }, { salePrice: 9900.5 },
  { salePrice: Number.MAX_SAFE_INTEGER + 1 },
  { productDetailAvailable: 'true' }, { productDetailAvailable: null },
  { unitPrice: 0 }, { unitPrice: 7900.5 }, { unitPrice: Number.MAX_SAFE_INTEGER + 1 },
])('잘못된 공구 가격·상품 공개 정보 %j를 거절한다', async (invalid) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ ...linkedProductBuy, ...invalid }))))
  await expect(getGroupBuy(48)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})


it('공동구매 내역은 상품 ID와 페이지로 요청하고 다른 상품·비공개 결과를 거부한다', async () => {
  const page = { content: [linkedProductBuy], totalElements: 21, totalPages: 2, number: 1 }
  const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(page), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  expect(await searchGroupBuys('', 1, 2)).toEqual(page)
  expect(fetchMock).toHaveBeenCalledWith('/api/group-buys?page=1&productId=2',
    expect.objectContaining({ credentials: 'include' }))
  for (const changes of [{ productId: 3 }, { status: 'DRAFT' }]) {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ ...page,
      content: [{ ...linkedProductBuy, ...changes }] }), { status: 200 }))
    await expect(searchGroupBuys('', 1, 2)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  }
})


it('공구 상태 필터와 상품 필터를 서버에 전달하고 공개 예약 공구를 허용한다', async () => {
  const scheduled = { ...linkedProductBuy, status: 'SCHEDULED' }
  const page = { content: [scheduled], number: 2, totalElements: 41, totalPages: 3 }
  const products = { content: [], number: 1, totalElements: 0, totalPages: 0 }
  const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(page), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify(products), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  expect(await searchGroupBuys(' 컵 ', 2, 2, 'UPCOMING')).toEqual(page)
  expect(fetchMock.mock.calls[0][0]).toBe('/api/group-buys?page=2&q=%EC%BB%B5&productId=2&phase=UPCOMING')
  expect(await listPublicProducts(1, 'SOLD_OUT')).toEqual(products)
  expect(fetchMock.mock.calls[1][0]).toBe('/api/products?page=1&saleStatus=SOLD_OUT')
})
