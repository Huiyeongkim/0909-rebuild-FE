export function discountLabel(regularPrice: number | null, unitPrice: number | null): string {
  if (regularPrice === null || unitPrice === null
    || !Number.isSafeInteger(regularPrice) || regularPrice < 1
    || !Number.isSafeInteger(unitPrice) || unitPrice < 1) return ''
  if (unitPrice === regularPrice) return '할인 없음'
  if (unitPrice > regularPrice) return '정가보다 높은 가격입니다.'
  const percent = (regularPrice - unitPrice) / regularPrice * 100
  if (percent < 0.05) return '0.1% 미만 할인'
  return `${new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 }).format(percent)}% 할인`
}
