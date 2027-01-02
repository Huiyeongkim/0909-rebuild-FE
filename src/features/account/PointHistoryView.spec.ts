// @vitest-environment happy-dom
import { createApp, nextTick } from 'vue'
import { afterEach, expect, it, vi } from 'vitest'
import { getPointBalance, listPointTransactions } from '../../api'
import PointHistoryView from './PointHistoryView.vue'
vi.mock('../../api', async (original) => ({ ...await original<typeof import('../../api')>(),
  getPointBalance: vi.fn(), listPointTransactions: vi.fn(),
}))
afterEach(() => { vi.resetAllMocks(); document.body.replaceChildren() })
it('실제 포인트 거래의 금액과 부호를 유지하면서 사용자용 유형을 표시한다', async () => {
  vi.mocked(getPointBalance).mockResolvedValue({ balance: 3000, reservedPoints: 0, availablePoints: 3000 })
  const types = ['SIGNUP_BONUS', 'ORDER_SPEND', 'ORDER_REFUND', 'PURCHASE_REWARD', 'PURCHASE_REWARD_REVERSAL', 'FUTURE_TYPE']
  vi.mocked(listPointTransactions).mockResolvedValue({ content: types.map((type, id) => ({
    id, type, amount: id % 2 ? -100 : 100, createdAt: '2026-12-28T00:00:00Z',
  })), number: 0, totalPages: 1, totalElements: types.length })
  const root = document.createElement('div'); document.body.append(root)
  const app = createApp(PointHistoryView); app.mount(root)
  try {
    await new Promise(resolve => setTimeout(resolve, 0)); await nextTick()
    for (const label of ['가입 적립', '포인트 사용', '포인트 반환', '구매 적립', '구매 적립 회수', '기타 포인트 변동']) {
      expect(root.textContent).toContain(label)
    }
    for (const type of types) expect(root.textContent).not.toContain(type)
    expect(root.textContent).toContain('+100P')
    expect(root.textContent).toContain('-100P')
  } finally { app.unmount() }
})

it.each([
  { type: 'PURCHASE_REWARD', label: '구매 적립', amount: 1234, text: '+1,234P', className: 'point-positive' },
  { type: 'PURCHASE_REWARD_REVERSAL', label: '구매 적립 회수', amount: -1234, text: '-1,234P', className: 'point-negative' },
])('$type 내역의 유형·부호·금액·색상 클래스를 같은 행에 표시한다', async (item) => {
  vi.mocked(getPointBalance).mockResolvedValue({ balance: 3000, reservedPoints: 0, availablePoints: 3000 })
  vi.mocked(listPointTransactions).mockResolvedValue({
    content: [{ id: 1, type: item.type, amount: item.amount, createdAt: '2027-01-02T00:00:00Z' }],
    number: 0, totalPages: 1, totalElements: 1,
  })
  const root = document.createElement('div'); document.body.append(root)
  const app = createApp(PointHistoryView); app.mount(root)
  try {
    await new Promise(resolve => setTimeout(resolve, 0)); await nextTick()
    const row = root.querySelector('.point-list li')!
    expect(row.querySelector('div strong')?.textContent).toBe(item.label)
    expect(row.querySelector(`.${item.className}`)?.textContent?.trim()).toBe(item.text)
    expect(row.textContent).not.toContain(item.type)
    expect(root.querySelector('[role="alert"]')).toBeNull()
  } finally { app.unmount() }
})
