import { expect, it } from 'vitest'
import { validateSignupPassword } from './signupValidation'

it('비밀번호의 문자 수와 UTF-8 바이트 제한을 검사한다', () => {
  expect(validateSignupPassword('1234567', '1234567')).toContain('8~72자')
  expect(validateSignupPassword('a'.repeat(73), 'a'.repeat(73))).toContain('8~72자')
  expect(validateSignupPassword('가'.repeat(25), '가'.repeat(25))).toContain('72바이트')
  expect(validateSignupPassword('password123', 'password123')).toBeNull()
})

it('비밀번호 확인 불일치를 검사한다', () => {
  expect(validateSignupPassword('password123', 'different123')).toBe('비밀번호 확인이 일치하지 않습니다.')
})
