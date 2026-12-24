export interface Product {
  id: number
  name: string
  description: string
  category: string
  thumbnailUrl: string | null
  detailImageUrls: string[]
  createdAt: string
  updatedAt: string
}

export interface ProductInput {
  name: string
  description: string
  category: string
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
  status: 'PENDING' | 'APPROVED'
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

export type GroupBuyStatus = 'DRAFT' | 'OPEN' | 'CLOSING' | 'SUCCEEDED' | 'FAILED'

export interface GroupBuy {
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
