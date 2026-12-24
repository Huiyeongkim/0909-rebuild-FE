import { ApiRequestError, getMyOperatorApplication, listOperatorApplications, listProducts } from '../../api'
import type { OperatorApplication, Product } from '../../types'

export type Session =
  | { kind: 'guest' }
  | { kind: 'member'; application: OperatorApplication | null }
  | { kind: 'admin'; applications: OperatorApplication[] }
  | { kind: 'operator'; products: Product[] }

function hasStatus(error: unknown, status: number): boolean {
  return error instanceof ApiRequestError && error.status === status
}

export async function resolveSession(): Promise<Session> {
  try {
    return { kind: 'operator', products: await listProducts() }
  } catch (error) {
    if (hasStatus(error, 401)) return { kind: 'guest' }
    if (!hasStatus(error, 403)) throw error
  }

  try {
    return { kind: 'admin', applications: await listOperatorApplications() }
  } catch (error) {
    if (hasStatus(error, 401)) return { kind: 'guest' }
    if (!hasStatus(error, 403)) throw error
  }

  try {
    return { kind: 'member', application: await getMyOperatorApplication() }
  } catch (error) {
    if (hasStatus(error, 401)) return { kind: 'guest' }
    if (hasStatus(error, 404)) return { kind: 'member', application: null }
    throw error
  }
}
