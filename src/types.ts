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
