import { ApiRequestError, getSession } from '../../api'

export type Session = { kind: 'guest' | 'member' | 'admin' | 'operator' }

export async function resolveSession(): Promise<Session> {
  try {
    const { role } = await getSession()
    const kinds = { MEMBER: 'member', OPERATOR: 'operator', ADMIN: 'admin' } as const
    return { kind: kinds[role] }
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) return { kind: 'guest' }
    throw error
  }
}
