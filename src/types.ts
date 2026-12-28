export interface ProductSaleInput {
  salePrice: number
  stockQuantity?: number
  saleEnabled: boolean
}

export interface ProductPage {
  content: Product[]
  totalElements: number
  totalPages: number
  number: number
}

export interface Product {
  id: number
  name: string
  description: string
  category: string
  regularPrice: number | null
  salePrice?: number | null
  saleEnabled?: boolean
  stockQuantity?: number
  reservedQuantity?: number
  salePublishedAt?: string | null
  thumbnailUrl: string | null
  detailImageUrls: string[]
  createdAt: string
  updatedAt: string
}

export interface ProductInput {
  name: string
  description: string
  category: string
  regularPrice: number
}

export interface ProductImage {
  id: number
  productId: number
  kind: 'THUMBNAIL' | 'DETAIL'
  mimeType: string
  sizeBytes: number
  url: string
}

export interface SignupResponse {
  id: number
  email: string
  signupPoints: number
}

export interface OperatorApplication {
  id: number
  memberId: number
  memberEmail: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  rejectionReason: string | null
  createdAt: string
  updatedAt: string
}

export interface Address {
  id: number
  recipientName: string
  phone: string
  postalCode: string
  addressLine1: string
  addressLine2: string | null
  isDefault: boolean
  createdAt: string
  updatedAt: string
}

export interface AddressInput {
  recipientName: string
  phone: string
  postalCode: string
  addressLine1: string
  addressLine2: string
  isDefault: boolean
}

export type GroupBuyStatus = 'DRAFT' | 'SCHEDULED' | 'OPEN' | 'CLOSING' | 'SUCCEEDED' | 'FAILED'

export interface GroupBuy {
  regularPrice?: number | null
  salePrice?: number | null
  productDetailAvailable?: boolean
  id: number
  productId: number
  productName: string
  productDescription: string
  category: string
  title: string
  unitPrice: number
  targetQuantity: number
  maxQuantity: number
  paidQuantity: number
  availableQuantity?: number
  finalPaidQuantity: number | null
  startsAt: string
  endsAt: string
  status: GroupBuyStatus
  thumbnailUrl: string | null
  detailImageUrls: string[]
  createdAt: string
  updatedAt: string
}

export interface GroupBuyInput {
  productId: number
  title: string
  unitPrice: number
  targetQuantity: number
  maxQuantity: number
  startsAt: string
  endsAt: string
}

export interface GroupBuyPage {
  content: GroupBuy[]
  totalElements: number
  totalPages: number
  number: number
}

export interface PointBalance {
  balance: number
  availablePoints: number
  reservedPoints: number
}

export interface PointTransaction {
  id: number
  type: string
  amount: number
  createdAt: string
}

export interface PointTransactionPage {
  content: PointTransaction[]
  totalElements: number
  totalPages: number
  number: number
}

export type OrderStatus = 'PAYMENT_PENDING' | 'PAID' | 'EXPIRED' | 'CANCEL_REQUESTED' | 'CANCELLED'
export type PaymentStatus = 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCEL_PENDING' | 'CANCELLED'
export type ShipmentStatus = 'REQUESTED' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED' | 'RETURNED'
export type OrderReturnStatus = 'REQUESTED' | 'REJECTED' | 'REFUND_PENDING' | 'REFUNDED'
export type CancellationReason = 'CUSTOMER_REQUEST' | 'GROUP_BUY_FAILED' | 'RETURN_APPROVED'

export interface SettlementCandidate {
  orderId: number
  groupBuyId: number | null
  productId?: number
  orderType?: 'DIRECT' | 'GROUP_BUY'
  deliveredAt: string
  grossOrderAmount: number
  pointAmount: number
  tossAmount: number
  platformFeeRatePercent: number
  platformFeeAmount: number
  estimatedSellerAmount: number
}

export interface SettlementCandidatePage {
  content: SettlementCandidate[]
  totalElements: number
  totalPages: number
  number: number
}

export interface RefundExclusion {
  orderId: number
  groupBuyId: number | null
  productId?: number
  orderType?: 'DIRECT' | 'GROUP_BUY'
  cancellationReason: CancellationReason
  cancellationCompletedAt: string
  refundPointAmount: number
  refundTossAmount: number
  totalRefundAmount: number
}

export interface RefundExclusionPage {
  content: RefundExclusion[]
  totalElements: number
  totalPages: number
  number: number
}

export interface OrderRecovery {
  orderId: number
  groupBuyId: number | null
  productId?: number
  orderType?: 'DIRECT' | 'GROUP_BUY'
  status: 'PAYMENT_PENDING' | 'CANCEL_REQUESTED'
  returnStatus: OrderReturnStatus | null
  paymentExpiresAt: string
  recoveryStartedAt: string | null
  recoveryAttempts: number
  nextRecoveryAttemptAt: string | null
  recoveryErrorCode: 'REMOTE_UNAVAILABLE' | 'REMOTE_STATE_CONFLICT' | 'PROCESSING_ERROR' | null
  reviewRequired: boolean
}

export interface OrderRecoveryPage {
  content: OrderRecovery[]
  totalElements: number
  totalPages: number
  number: number
}

export interface ShippingAddress {
  recipientName: string
  phone: string
  postalCode: string
  addressLine1: string
  addressLine2: string | null
}

export interface Order {
  id: number
  groupBuyId: number | null
  productId?: number
  orderType?: 'DIRECT' | 'GROUP_BUY'
  productName: string
  productThumbnailUrl: string | null
  unitPrice: number
  quantity: number
  totalPrice: number
  pointAmount: number
  tossAmount: number
  tossOrderId: string
  status: OrderStatus
  paymentStatus: PaymentStatus
  paymentExpiresAt: string
  cancellable: boolean
  shipmentStatus: ShipmentStatus | null
  nextShipmentTransitionAt: string | null
  deliveredAt: string | null
  returnable: boolean
  returnStatus: OrderReturnStatus | null
  returnReason: string | null
  returnRejectionReason: string | null
  returnRequestedAt: string | null
  cancellationReason: CancellationReason | null
  cancellationRequestedAt: string | null
  cancellationCompletedAt: string | null
  refundPolicyId: 'FULL_REFUND_V1' | 'NO_PAYMENT_V1' | null
  refundPointAmount: number | null
  refundTossAmount: number | null
  shippingAddress: ShippingAddress
  createdAt: string
  updatedAt: string
}

export interface OrderInput {
  quantity: number
  pointAmount: number
  addressId: number
}

export type NotificationType = 'ORDER_PAID' | 'TARGET_REACHED'

export interface OperatorNotification {
  id: number
  type: NotificationType
  groupBuyId: number | null
  productId?: number
  orderType?: 'DIRECT' | 'GROUP_BUY'
  orderId: number | null
  quantity: number | null
  paidQuantity: number | null
  targetQuantity: number | null
  createdAt: string
  readAt: string | null
}

export interface NotificationPage {
  notifications: {
    content: OperatorNotification[]
    totalElements: number
    totalPages: number
    number: number
  }
  unreadCount: number
}

export interface OrderPage {
  content: Order[]
  totalElements: number
  totalPages: number
  number: number
}

export type GroupBuyPhase = 'ONGOING' | 'UPCOMING' | 'CLOSED'
export type ProductSaleStatus = 'SELLING' | 'SOLD_OUT' | 'PAUSED'
