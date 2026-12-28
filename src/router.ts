import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'

export const routes = [
  { path: '/', name: 'catalog', component: App },
  { path: '/products', name: 'products', component: App },
  { path: '/products/:id', name: 'product-detail', component: App },
  { path: '/operator/direct-orders', name: 'operator-direct-orders', component: App },
  { path: '/group-buys/:id', name: 'catalog-detail', component: App },
  { path: '/login', name: 'guest', component: App },
  { path: '/signup', name: 'signup', component: App },
  { path: '/orders', name: 'orders', component: App },
  { path: '/points', name: 'points', component: App },
  { path: '/addresses', name: 'addresses', component: App },
  { path: '/operator/apply', name: 'member', component: App },
  { path: '/operator/products', name: 'operator', component: App },
  { path: '/operator/products/new', name: 'operator-product-new', component: App },
  { path: '/operator/products/:id', name: 'operator-product-detail', component: App },
  { path: '/operator/products/:id/edit', name: 'operator-product-edit', component: App },
  { path: '/operator/group-buys', name: 'operator-buys', component: App },
  { path: '/operator/group-buys/new', name: 'operator-buy-new', component: App },
  { path: '/operator/group-buys/:id', name: 'operator-buy-detail', component: App },
  { path: '/operator/group-buys/:id/edit', name: 'operator-buy-edit', component: App },
  { path: '/operator/notifications', name: 'operator-notifications', component: App },
  { path: '/admin/applications', name: 'admin', component: App },
  { path: '/payment/result', name: 'toss-result', component: App },
  { path: '/:pathMatch(.*)*', name: 'not-found', component: App },
] as const

export function createAppRouter() {
  return createRouter({ history: createWebHistory(), routes: [...routes] })
}
