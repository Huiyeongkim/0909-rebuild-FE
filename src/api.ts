import type { Address, AddressInput, GroupBuy, GroupBuyInput, GroupBuyPage, GroupBuyStatus,
  NotificationPage, OperatorApplication, OperatorNotification, Order, OrderInput, OrderPage,
  OrderRecoveryPage, RefundExclusionPage,
  OrderStatus, OrderReturnStatus, PaymentStatus, PointBalance, SettlementCandidatePage,
  PointTransactionPage, Product, ProductImage, ProductInput, ShipmentStatus, SignupResponse } from './types'
import type { GroupBuyPhase, ProductPage, ProductSaleInput, ProductSaleStatus } from './types'

const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

export class ApiRequestError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function invalidResponse(): never {
  throw new ApiRequestError(0, 'INVALID_RESPONSE', '서버 응답을 확인할 수 없습니다.')
}

function validSaleFields(value: Record<string, unknown>): boolean {
  if (value.saleEnabled === undefined) return value.salePrice === undefined && value.stockQuantity === undefined
    && value.reservedQuantity === undefined && value.salePublishedAt === undefined
  return typeof value.saleEnabled === 'boolean'
    && (value.salePrice === null || (typeof value.salePrice === 'number' && Number.isSafeInteger(value.salePrice) && value.salePrice > 0))
    && typeof value.stockQuantity === 'number' && Number.isSafeInteger(value.stockQuantity) && value.stockQuantity >= 0
    && typeof value.reservedQuantity === 'number' && Number.isSafeInteger(value.reservedQuantity)
    && value.reservedQuantity >= 0 && value.reservedQuantity <= value.stockQuantity
    && (value.salePublishedAt === null || typeof value.salePublishedAt === 'string')
}

function validOrderSource(value: Record<string, unknown>): boolean {
  if (value.orderType === undefined) return typeof value.groupBuyId === 'number'
  return typeof value.productId === 'number' && Number.isSafeInteger(value.productId) && value.productId > 0
    && ((value.orderType === 'DIRECT' && value.groupBuyId === null)
      || (value.orderType === 'GROUP_BUY' && typeof value.groupBuyId === 'number'))
}

function parseProduct(value: unknown): Product {
  if (!isObject(value) || !validSaleFields(value) || typeof value.id !== 'number' || typeof value.name !== 'string'
    || typeof value.description !== 'string' || typeof value.category !== 'string'
    || !(value.regularPrice === null || (typeof value.regularPrice === 'number'
      && Number.isSafeInteger(value.regularPrice) && value.regularPrice > 0))
    || !(value.thumbnailUrl === null || typeof value.thumbnailUrl === 'string')
    || !Array.isArray(value.detailImageUrls)
    || !value.detailImageUrls.every((url) => typeof url === 'string')
    || typeof value.createdAt !== 'string' || typeof value.updatedAt !== 'string') {
    return invalidResponse()
  }
  return value as unknown as Product
}

function parseImage(value: unknown): ProductImage {
  if (!isObject(value) || typeof value.id !== 'number' || typeof value.productId !== 'number'
    || (value.kind !== 'THUMBNAIL' && value.kind !== 'DETAIL')
    || typeof value.mimeType !== 'string' || typeof value.sizeBytes !== 'number'
    || typeof value.url !== 'string') {
    return invalidResponse()
  }
  return value as unknown as ProductImage
}

function parseSignup(value: unknown): SignupResponse {
  if (!isObject(value) || typeof value.id !== 'number' || typeof value.email !== 'string'
    || typeof value.signupPoints !== 'number') {
    return invalidResponse()
  }
  return value as unknown as SignupResponse
}

function parseOperatorApplication(value: unknown): OperatorApplication {
  if (!isObject(value) || typeof value.id !== 'number' || typeof value.memberId !== 'number'
    || typeof value.memberEmail !== 'string'
    || (value.status !== 'PENDING' && value.status !== 'APPROVED' && value.status !== 'REJECTED')
    || (value.status === 'REJECTED'
      ? typeof value.rejectionReason !== 'string' || !value.rejectionReason.trim()
      : value.rejectionReason !== null)
    || typeof value.createdAt !== 'string' || typeof value.updatedAt !== 'string') {
    return invalidResponse()
  }
  return value as unknown as OperatorApplication
}

function parseAddress(value: unknown): Address {
  if (!isObject(value) || typeof value.id !== 'number' || typeof value.recipientName !== 'string'
    || typeof value.phone !== 'string' || typeof value.postalCode !== 'string'
    || typeof value.addressLine1 !== 'string'
    || !(value.addressLine2 === null || typeof value.addressLine2 === 'string')
    || typeof value.isDefault !== 'boolean'
    || typeof value.createdAt !== 'string' || typeof value.updatedAt !== 'string') {
    return invalidResponse()
  }
  return value as unknown as Address
}

function parseGroupBuy(value: unknown): GroupBuy {
  const statuses: GroupBuyStatus[] = ['DRAFT', 'SCHEDULED', 'OPEN', 'CLOSING', 'SUCCEEDED', 'FAILED']
  if (!isObject(value) || typeof value.id !== 'number' || typeof value.productId !== 'number'
    || typeof value.productName !== 'string' || typeof value.productDescription !== 'string'
    || typeof value.category !== 'string' || typeof value.title !== 'string'
    || typeof value.unitPrice !== 'number' || !Number.isSafeInteger(value.unitPrice) || value.unitPrice <= 0
    || !(value.regularPrice == null || (typeof value.regularPrice === 'number'
      && Number.isSafeInteger(value.regularPrice) && value.regularPrice > 0))
    || !(value.salePrice == null || (typeof value.salePrice === 'number'
      && Number.isSafeInteger(value.salePrice) && value.salePrice > 0))
    || !(value.productDetailAvailable === undefined || typeof value.productDetailAvailable === 'boolean')
    || typeof value.targetQuantity !== 'number'
    || typeof value.maxQuantity !== 'number' || typeof value.paidQuantity !== 'number'
    || !(value.availableQuantity === undefined || (typeof value.availableQuantity === 'number'
      && Number.isSafeInteger(value.availableQuantity) && value.availableQuantity >= 0))
    || !(value.finalPaidQuantity === null || typeof value.finalPaidQuantity === 'number')
    || typeof value.startsAt !== 'string' || typeof value.endsAt !== 'string'
    || !statuses.includes(value.status as GroupBuyStatus)
    || !(value.thumbnailUrl === null || typeof value.thumbnailUrl === 'string')
    || !Array.isArray(value.detailImageUrls)
    || !value.detailImageUrls.every((url) => typeof url === 'string')
    || typeof value.createdAt !== 'string' || typeof value.updatedAt !== 'string') {
    return invalidResponse()
  }
  return value as unknown as GroupBuy
}

function parseGroupBuyPage(value: unknown): GroupBuyPage {
  if (!isObject(value) || !Array.isArray(value.content) || typeof value.totalElements !== 'number'
    || typeof value.totalPages !== 'number' || typeof value.number !== 'number') {
    return invalidResponse()
  }
  return { content: value.content.map(parseGroupBuy), totalElements: value.totalElements,
    totalPages: value.totalPages, number: value.number }
}

function parseOrder(value: unknown): Order {
  const statuses: OrderStatus[] = ['PAYMENT_PENDING', 'PAID', 'EXPIRED', 'CANCEL_REQUESTED', 'CANCELLED']
  const paymentStatuses: PaymentStatus[] = ['PENDING', 'PAID', 'EXPIRED', 'CANCEL_PENDING', 'CANCELLED']
  const shipmentStatuses: ShipmentStatus[] = ['REQUESTED', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED', 'RETURNED']
  const returnStatuses: OrderReturnStatus[] = ['REQUESTED', 'REJECTED', 'REFUND_PENDING', 'REFUNDED']
  const cancellationReasons = ['CUSTOMER_REQUEST', 'GROUP_BUY_FAILED', 'RETURN_APPROVED']
  if (!isObject(value) || !validOrderSource(value) || typeof value.id !== 'number'
    || typeof value.productName !== 'string'
    || !(value.productThumbnailUrl === null || typeof value.productThumbnailUrl === 'string')
    || typeof value.unitPrice !== 'number' || typeof value.quantity !== 'number'
    || typeof value.totalPrice !== 'number' || typeof value.pointAmount !== 'number'
    || typeof value.tossAmount !== 'number' || typeof value.tossOrderId !== 'string'
    || !statuses.includes(value.status as OrderStatus)
    || !paymentStatuses.includes(value.paymentStatus as PaymentStatus)
    || typeof value.paymentExpiresAt !== 'string'
    || typeof value.cancellable !== 'boolean'
    || !(value.shipmentStatus === null || shipmentStatuses.includes(value.shipmentStatus as ShipmentStatus))
    || !(value.nextShipmentTransitionAt === null || typeof value.nextShipmentTransitionAt === 'string')
    || !(value.deliveredAt === null || typeof value.deliveredAt === 'string')
    || typeof value.returnable !== 'boolean'
    || !(value.returnStatus === null || returnStatuses.includes(value.returnStatus as OrderReturnStatus))
    || !(value.returnReason === null || typeof value.returnReason === 'string')
    || !(value.returnRejectionReason === null || typeof value.returnRejectionReason === 'string')
    || !(value.returnRequestedAt === null || typeof value.returnRequestedAt === 'string')
    || !(value.cancellationReason === null || value.cancellationReason === undefined
      || cancellationReasons.includes(value.cancellationReason as string))
    || !(value.cancellationRequestedAt === null || value.cancellationRequestedAt === undefined
      || typeof value.cancellationRequestedAt === 'string')
    || !(value.cancellationCompletedAt === null || value.cancellationCompletedAt === undefined
      || typeof value.cancellationCompletedAt === 'string')
    || !(value.refundPolicyId === null || value.refundPolicyId === undefined
      || value.refundPolicyId === 'FULL_REFUND_V1'
      || value.refundPolicyId === 'NO_PAYMENT_V1')
    || !(value.refundPointAmount === null || value.refundPointAmount === undefined
      || typeof value.refundPointAmount === 'number')
    || !(value.refundTossAmount === null || value.refundTossAmount === undefined
      || typeof value.refundTossAmount === 'number')
    || !isObject(value.shippingAddress)
    || typeof value.shippingAddress.recipientName !== 'string'
    || typeof value.shippingAddress.phone !== 'string'
    || typeof value.shippingAddress.postalCode !== 'string'
    || typeof value.shippingAddress.addressLine1 !== 'string'
    || !(value.shippingAddress.addressLine2 === null || typeof value.shippingAddress.addressLine2 === 'string')
    || typeof value.createdAt !== 'string' || typeof value.updatedAt !== 'string') {
    return invalidResponse()
  }
  return { ...value,
    cancellationReason: value.cancellationReason ?? null,
    cancellationRequestedAt: value.cancellationRequestedAt ?? null,
    cancellationCompletedAt: value.cancellationCompletedAt ?? null,
    refundPolicyId: value.refundPolicyId ?? null,
    refundPointAmount: value.refundPointAmount ?? null,
    refundTossAmount: value.refundTossAmount ?? null } as unknown as Order
}

function parseOrderPage(value: unknown): OrderPage {
  if (!isObject(value) || !Array.isArray(value.content) || typeof value.totalElements !== 'number'
    || typeof value.totalPages !== 'number' || typeof value.number !== 'number') {
    return invalidResponse()
  }
  return { content: value.content.map(parseOrder), totalElements: value.totalElements,
    totalPages: value.totalPages, number: value.number }
}

function parseSettlementCandidatePage(value: unknown): SettlementCandidatePage {
  if (!isObject(value) || !Array.isArray(value.content) || typeof value.totalElements !== 'number'
    || typeof value.totalPages !== 'number' || typeof value.number !== 'number'
    || !value.content.every((item) => isObject(item) && typeof item.orderId === 'number'
      && validOrderSource(item) && typeof item.deliveredAt === 'string'
      && typeof item.grossOrderAmount === 'number' && typeof item.pointAmount === 'number'
      && typeof item.tossAmount === 'number' && item.platformFeeRatePercent === 5
      && typeof item.platformFeeAmount === 'number'
      && typeof item.estimatedSellerAmount === 'number')) return invalidResponse()
  return value as unknown as SettlementCandidatePage
}

function parseRefundExclusionPage(value: unknown): RefundExclusionPage {
  const reasons = ['CUSTOMER_REQUEST', 'GROUP_BUY_FAILED', 'RETURN_APPROVED']
  if (!isObject(value) || !Array.isArray(value.content) || typeof value.totalElements !== 'number'
    || typeof value.totalPages !== 'number' || typeof value.number !== 'number'
    || !value.content.every((item) => isObject(item) && typeof item.orderId === 'number'
      && validOrderSource(item) && reasons.includes(item.cancellationReason as string)
      && typeof item.cancellationCompletedAt === 'string'
      && typeof item.refundPointAmount === 'number'
      && typeof item.refundTossAmount === 'number'
      && typeof item.totalRefundAmount === 'number')) return invalidResponse()
  return value as unknown as RefundExclusionPage
}

function parseOrderRecoveryPage(value: unknown): OrderRecoveryPage {
  const statuses = ['PAYMENT_PENDING', 'CANCEL_REQUESTED']
  const returnStatuses = ['REQUESTED', 'REJECTED', 'REFUND_PENDING', 'REFUNDED']
  const errorCodes = ['REMOTE_UNAVAILABLE', 'REMOTE_STATE_CONFLICT', 'PROCESSING_ERROR']
  if (!isObject(value) || !Array.isArray(value.content) || typeof value.totalElements !== 'number'
    || typeof value.totalPages !== 'number' || typeof value.number !== 'number'
    || !value.content.every((item) => isObject(item) && typeof item.orderId === 'number'
      && validOrderSource(item) && statuses.includes(item.status as string)
      && (item.returnStatus === null || returnStatuses.includes(item.returnStatus as string))
      && typeof item.paymentExpiresAt === 'string'
      && (item.recoveryStartedAt === null || typeof item.recoveryStartedAt === 'string')
      && typeof item.recoveryAttempts === 'number'
      && (item.nextRecoveryAttemptAt === null || typeof item.nextRecoveryAttemptAt === 'string')
      && (item.recoveryErrorCode === null || errorCodes.includes(item.recoveryErrorCode as string))
      && typeof item.reviewRequired === 'boolean')) return invalidResponse()
  return value as unknown as OrderRecoveryPage
}

function parseOperatorNotification(value: unknown): OperatorNotification {
  if (!isObject(value) || typeof value.id !== 'number'
    || !(typeof value.groupBuyId === 'number' || (value.groupBuyId === null && typeof value.productId === 'number' && value.type === 'ORDER_PAID'))
    || (value.type !== 'ORDER_PAID' && value.type !== 'TARGET_REACHED')
    || !(value.orderId === null || typeof value.orderId === 'number')
    || !(value.quantity === null || typeof value.quantity === 'number')
    || !(value.paidQuantity === null || typeof value.paidQuantity === 'number')
    || !(value.targetQuantity === null || typeof value.targetQuantity === 'number')
    || typeof value.createdAt !== 'string'
    || !(value.readAt === null || typeof value.readAt === 'string')) {
    return invalidResponse()
  }
  return value as unknown as OperatorNotification
}

function parseNotificationPage(value: unknown): NotificationPage {
  if (!isObject(value) || !isObject(value.notifications)
    || !Array.isArray(value.notifications.content)
    || typeof value.notifications.totalElements !== 'number'
    || typeof value.notifications.totalPages !== 'number'
    || typeof value.notifications.number !== 'number'
    || typeof value.unreadCount !== 'number') {
    return invalidResponse()
  }
  return { notifications: {
    content: value.notifications.content.map(parseOperatorNotification),
    totalElements: value.notifications.totalElements,
    totalPages: value.notifications.totalPages,
    number: value.notifications.number,
  }, unreadCount: value.unreadCount }
}

async function csrfToken(): Promise<string> {
  const response = await fetch(`${apiBase}/auth/csrf`, { credentials: 'include' })
  if (!response.ok) {
    throw new ApiRequestError(response.status, 'CSRF_UNAVAILABLE', '인증 정보를 가져올 수 없습니다.')
  }
  const body: unknown = await response.json().catch(() => invalidResponse())
  if (!isObject(body) || typeof body.token !== 'string') {
    return invalidResponse()
  }
  return body.token
}

async function send(path: string, init: RequestInit = {}, changing = false): Promise<unknown> {
  const headers = new Headers(init.headers)
  if (changing) {
    headers.set('X-CSRF-TOKEN', await csrfToken())
  }
  const response = await fetch(`${apiBase}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  })
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null)
    const code = isObject(body) && typeof body.code === 'string' ? body.code : 'REQUEST_FAILED'
    const message = isObject(body) && typeof body.message === 'string'
      ? body.message : '요청을 처리하지 못했습니다.'
    throw new ApiRequestError(response.status, code, message)
  }
  if (response.status === 204) {
    return null
  }
  return response.json().catch(() => invalidResponse())
}

function jsonBody(value: unknown): RequestInit {
  return {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
  }
}

export async function getSession(): Promise<{ role: 'MEMBER' | 'OPERATOR' | 'ADMIN' }> {
  const value = await send('/auth/me')
  if (!isObject(value) || (value.role !== 'MEMBER' && value.role !== 'OPERATOR' && value.role !== 'ADMIN')) {
    return invalidResponse()
  }
  return { role: value.role }
}

export async function login(email: string, password: string): Promise<void> {
  await send('/auth/login', { method: 'POST', ...jsonBody({ email, password }) }, true)
}

export type DemoAccount = 'OPERATOR' | 'MEMBER'

export async function demoLogin(account: DemoAccount): Promise<void> {
  await send('/auth/demo-login', { method: 'POST', ...jsonBody({ account }) }, true)
}

export async function signup(email: string, password: string): Promise<SignupResponse> {
  return parseSignup(await send('/auth/signup',
    { method: 'POST', ...jsonBody({ email, password }) }, true))
}

export async function logout(): Promise<void> {
  await send('/auth/logout', { method: 'POST' }, true)
}

export async function listProducts(): Promise<Product[]> {
  const body = await send('/operator/products')
  if (!Array.isArray(body)) {
    return invalidResponse()
  }
  return body.map(parseProduct)
}

export async function getProduct(id: number): Promise<Product> {
  return parseProduct(await send(`/operator/products/${id}`))
}

export async function getMyOperatorApplication(): Promise<OperatorApplication> {
  return parseOperatorApplication(await send('/operator-applications/me'))
}

export async function listMyOperatorApplications(): Promise<OperatorApplication[]> {
  const body = await send('/operator-applications/me/history')
  if (!Array.isArray(body)) return invalidResponse()
  return body.map(parseOperatorApplication)
}

export async function applyForOperator(): Promise<OperatorApplication> {
  return parseOperatorApplication(await send('/operator-applications', { method: 'POST' }, true))
}

export async function listOperatorApplications(): Promise<OperatorApplication[]> {
  const body = await send('/admin/operator-applications')
  if (!Array.isArray(body)) {
    return invalidResponse()
  }
  return body.map(parseOperatorApplication)
}

export async function listOrderRecoveries(page = 0): Promise<OrderRecoveryPage> {
  return parseOrderRecoveryPage(await send(`/admin/order-recovery?page=${page}`))
}

export async function approveOperatorApplication(id: number): Promise<OperatorApplication> {
  return parseOperatorApplication(await send(`/admin/operator-applications/${id}/approval`,
    { method: 'POST' }, true))
}

export async function rejectOperatorApplication(id: number, reason: string): Promise<OperatorApplication> {
  return parseOperatorApplication(await send(`/admin/operator-applications/${id}/rejection`,
    { method: 'POST', ...jsonBody({ reason }) }, true))
}

export async function listAddresses(): Promise<Address[]> {
  const body = await send('/me/addresses')
  if (!Array.isArray(body)) return invalidResponse()
  return body.map(parseAddress)
}

export async function createAddress(input: AddressInput): Promise<Address> {
  return parseAddress(await send('/me/addresses', { method: 'POST', ...jsonBody(input) }, true))
}

export async function updateAddress(id: number, input: Partial<AddressInput>): Promise<Address> {
  return parseAddress(await send(`/me/addresses/${id}`,
    { method: 'PATCH', ...jsonBody(input) }, true))
}

export async function deleteAddress(id: number): Promise<void> {
  await send(`/me/addresses/${id}`, { method: 'DELETE' }, true)
}

export async function createProduct(input: ProductInput): Promise<Product> {
  return parseProduct(await send('/operator/products', { method: 'POST', ...jsonBody(input) }, true))
}

export async function updateProduct(id: number, input: Partial<ProductInput>): Promise<Product> {
  return parseProduct(await send(`/operator/products/${id}`,
    { method: 'PATCH', ...jsonBody(input) }, true))
}

export async function deleteProduct(id: number): Promise<void> {
  await send(`/operator/products/${id}`, { method: 'DELETE' }, true)
}

export async function uploadProductImage(id: number, kind: ProductImage['kind'], file: File): Promise<ProductImage> {
  const form = new FormData()
  form.append('kind', kind)
  form.append('file', file)
  return parseImage(await send(`/operator/products/${id}/images`,
    { method: 'POST', body: form }, true))
}

export async function deleteProductImage(productId: number, imageId: number): Promise<void> {
  await send(`/operator/products/${productId}/images/${imageId}`, { method: 'DELETE' }, true)
}

export function productImageUrl(path: string): string {
  return `${apiBase}${path}`
}

export async function searchGroupBuys(q = '', page = 0, productId?: number, phase?: GroupBuyPhase): Promise<GroupBuyPage> {
  const params = new URLSearchParams({ page: String(page) })
  if (q.trim()) params.set('q', q.trim())
  if (productId !== undefined) params.set('productId', String(productId))
  if (phase) params.set('phase', phase)
  const result = parseGroupBuyPage(await send(`/group-buys?${params}`))
  if (result.content.some((item) => item.status === 'DRAFT'
    || (productId !== undefined && item.productId !== productId))) return invalidResponse()
  return result
}

export async function getGroupBuy(id: number): Promise<GroupBuy> {
  return parseGroupBuy(await send(`/group-buys/${id}`))
}

export async function listOwnGroupBuys(): Promise<GroupBuy[]> {
  const body = await send('/operator/group-buys')
  if (!Array.isArray(body)) return invalidResponse()
  return body.map(parseGroupBuy)
}

export async function createGroupBuy(input: GroupBuyInput): Promise<GroupBuy> {
  return parseGroupBuy(await send('/operator/group-buys',
    { method: 'POST', ...jsonBody(input) }, true))
}

export async function updateGroupBuy(id: number, input: Omit<GroupBuyInput, 'productId'>): Promise<GroupBuy> {
  return parseGroupBuy(await send(`/operator/group-buys/${id}`,
    { method: 'PATCH', ...jsonBody(input) }, true))
}

export async function openGroupBuy(id: number): Promise<GroupBuy> {
  return parseGroupBuy(await send(`/operator/group-buys/${id}/open`, { method: 'POST' }, true))
}

export async function scheduleGroupBuy(id: number): Promise<GroupBuy> {
  return parseGroupBuy(await send(`/operator/group-buys/${id}/schedule`, { method: 'POST' }, true))
}

export async function deleteGroupBuy(id: number): Promise<void> {
  await send(`/operator/group-buys/${id}`, { method: 'DELETE' }, true)
}

export async function getPointBalance(): Promise<PointBalance> {
  const value = await send('/me/points')
  if (!isObject(value) || typeof value.balance !== 'number'
    || typeof value.availablePoints !== 'number' || typeof value.reservedPoints !== 'number') {
    return invalidResponse()
  }
  return value as unknown as PointBalance
}

export async function listPointTransactions(page = 0): Promise<PointTransactionPage> {
  const value = await send(`/me/point-transactions?page=${page}`)
  if (!isObject(value) || !Array.isArray(value.content) || typeof value.totalElements !== 'number'
    || typeof value.totalPages !== 'number' || typeof value.number !== 'number'
    || !value.content.every((item) => isObject(item) && typeof item.id === 'number'
      && typeof item.type === 'string' && typeof item.amount === 'number'
      && typeof item.createdAt === 'string')) {
    return invalidResponse()
  }
  return value as unknown as PointTransactionPage
}

export async function createOrder(groupBuyId: number, input: OrderInput, idempotencyKey: string): Promise<Order> {
  return parseOrder(await send(`/group-buys/${groupBuyId}/orders`, {
    method: 'POST', ...jsonBody(input), headers: {
      'Content-Type': 'application/json', 'X-Idempotency-Key': idempotencyKey,
    },
  }, true))
}

export async function getOrder(id: number): Promise<Order> {
  return parseOrder(await send(`/orders/${id}`))
}

export async function listMyOrders(page = 0): Promise<OrderPage> {
  return parseOrderPage(await send(`/me/orders?page=${page}`))
}

export async function listOperatorOrders(groupBuyId: number | null, page = 0,
  orderId?: number, status?: OrderStatus): Promise<OrderPage> {
  const params = new URLSearchParams({ page: String(page) })
  if (orderId) params.set('orderId', String(orderId))
  if (status) params.set('status', status)
  return parseOrderPage(await send(`${operatorOrdersPath(groupBuyId)}?${params}`))
}

export async function listSettlementCandidates(groupBuyId: number | null, page = 0): Promise<SettlementCandidatePage> {
  return parseSettlementCandidatePage(
    await send(`${operatorOrdersPath(groupBuyId)}/settlement-candidates?page=${page}`))
}

export async function listRefundExclusions(groupBuyId: number | null, page = 0): Promise<RefundExclusionPage> {
  return parseRefundExclusionPage(
    await send(`${operatorOrdersPath(groupBuyId)}/refund-exclusions?page=${page}`))
}

export async function confirmTossPayment(id: number, paymentKey: string,
  tossOrderId: string, amount: number): Promise<Order> {
  return parseOrder(await send(`/orders/${id}/toss-confirmation`,
    { method: 'POST', ...jsonBody({ paymentKey, tossOrderId, amount }) }, true))
}

export async function cancelOrder(id: number): Promise<Order> {
  return parseOrder(await send(`/orders/${id}/cancellation`, { method: 'POST' }, true))
}

export async function requestOrderReturn(id: number, reason: string): Promise<Order> {
  return parseOrder(await send(`/orders/${id}/return`,
    { method: 'POST', ...jsonBody({ reason }) }, true))
}

export async function approveOrderReturn(groupBuyId: number | null, orderId: number): Promise<Order> {
  return parseOrder(await send(`${operatorOrdersPath(groupBuyId)}/${orderId}/return/approval`,
    { method: 'POST' }, true))
}

export async function rejectOrderReturn(groupBuyId: number | null, orderId: number, reason: string): Promise<Order> {
  return parseOrder(await send(`${operatorOrdersPath(groupBuyId)}/${orderId}/return/rejection`,
    { method: 'POST', ...jsonBody({ reason }) }, true))
}

export async function listOperatorNotifications(page = 0, size = 20): Promise<NotificationPage> {
  return parseNotificationPage(await send(`/operator/notifications?page=${page}&size=${size}`))
}

export async function readOperatorNotification(id: number): Promise<OperatorNotification> {
  return parseOperatorNotification(await send(`/operator/notifications/${id}`,
    { method: 'PATCH' }, true))
}

export function requestMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    return error.message
  }
  return '서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.'
}

function operatorOrdersPath(groupBuyId: number | null): string {
  return groupBuyId === null ? '/operator/direct-orders' : `/operator/group-buys/${groupBuyId}/orders`
}

export async function configureProductInventory(id: number, stockQuantity: number): Promise<Product> {
  return parseProduct(await send(`/operator/products/${id}/inventory`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stockQuantity }),
  }, true))
}

export async function configureProductSale(id: number, input: ProductSaleInput): Promise<Product> {
  return parseProduct(await send(`/operator/products/${id}/sale`, { method: 'PATCH', ...jsonBody(input) }, true))
}

export async function listPublicProducts(page = 0, saleStatus?: ProductSaleStatus): Promise<ProductPage> {
  const params = new URLSearchParams({ page: String(page) })
  if (saleStatus) params.set('saleStatus', saleStatus)
  const value = await send(`/products?${params}`)
  if (!isObject(value) || !Array.isArray(value.content) || typeof value.totalElements !== 'number'
    || typeof value.totalPages !== 'number' || typeof value.number !== 'number') return invalidResponse()
  return { content: value.content.map(parseProduct), totalElements: value.totalElements,
    totalPages: value.totalPages, number: value.number }
}

export async function getPublicProduct(id: number): Promise<Product> {
  return parseProduct(await send(`/products/${id}`))
}

export async function createDirectOrder(productId: number, input: OrderInput, idempotencyKey: string): Promise<Order> {
  return parseOrder(await send(`/products/${productId}/orders`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Idempotency-Key': idempotencyKey },
    body: JSON.stringify(input),
  }, true))
}
