import { expect, it } from 'vitest'
import { isoFromKoreaHour, koreaHourSlot } from './groupBuyScheduleTime'

it('한국 시간의 정각을 API 시각으로 변환하고 다시 표시한다', () => {
  expect(isoFromKoreaHour('2026-12-29', '10')).toBe('2026-12-29T01:00:00.000Z')
  expect(koreaHourSlot('2026-12-28T15:00:00Z')).toEqual({ date: '2026-12-29', hour: '00' })
})

it('잘못된 날짜와 기존 분 단위 시각을 정각으로 바꾸지 않는다', () => {
  expect(isoFromKoreaHour('2026-02-30', '10')).toBeNull()
  expect(isoFromKoreaHour('2026-12-29', '24')).toBeNull()
  expect(koreaHourSlot('2026-12-29T01:30:00Z')).toEqual({ date: '2026-12-29', hour: '' })
})
