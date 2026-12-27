import { expect, it } from 'vitest'
import config from '../vercel.json'

it('Vercel에서 API 프록시를 우선 적용하고 화면 URL은 앱으로 전달한다', () => {
  expect(config.rewrites[0].source).toBe('/api/:path*')
  expect(config.rewrites[1]).toEqual({ source: '/(.*)', destination: '/index.html' })
})
