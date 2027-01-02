<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiRequestError, getMyOperatorApplication, listOperatorApplications, listProducts, demoLogin, listOperatorNotifications, login, logout, requestMessage, signup } from './api'
import type { DemoAccount } from './api'
import { resolveSession } from './features/auth/session'
import type { Session } from './features/auth/session'
import type { OperatorApplication, Product } from './types'
import AddressBookView from './features/account/AddressBookView.vue'
import AccountNavigation from './features/account/AccountNavigation.vue'
import type { AccountView } from './features/account/accountNavigation'
import AdminApplicationView from './features/admin/AdminApplicationView.vue'
import GroupBuyCatalogView from './features/catalog/GroupBuyCatalogView.vue'
import LoginForm from './features/auth/LoginForm.vue'
import MemberApplicationView from './features/account/MemberApplicationView.vue'
import ProductCatalogView from './features/catalog/ProductCatalogView.vue'
import OperatorOrdersPanel from './features/operator/OperatorOrdersPanel.vue'
import ProductDashboard from './features/operator/ProductDashboard.vue'
import OperatorGroupBuyView from './features/operator/OperatorGroupBuyView.vue'
import PointHistoryView from './features/account/PointHistoryView.vue'
import MyOrdersView from './features/orders/MyOrdersView.vue'
import OperatorNotificationsView from './features/operator/OperatorNotificationsView.vue'
import SignupForm from './features/auth/SignupForm.vue'
import TossResultView from './features/orders/TossResultView.vue'
import { parseTossRedirect } from './features/orders/toss'
import type { TossRedirect } from './features/orders/toss'

type View = 'loading' | 'guest' | 'signup' | 'member' | 'admin' | 'operator'
  | 'addresses' | 'catalog' | 'operator-buys' | 'operator-notifications'
  | 'products' | 'operator-direct-orders' | 'points' | 'orders' | 'toss-result' | 'not-found'

const accountViews: AccountView[] = [
  'orders', 'points', 'addresses', 'member', 'operator', 'operator-buys', 'operator-direct-orders', 'operator-notifications',
]
const accountLabels: Record<AccountView, string> = {
  orders: '주문 내역', points: '포인트', addresses: '배송지', member: '운영자 신청',
  'operator-direct-orders': '일반 구매 주문', operator: '상품 관리', 'operator-buys': '내 공동구매', 'operator-notifications': '운영 알림',
}

const route = useRoute()
const router = useRouter()
const sessionReady = ref(false)
const sessionLoading = ref(false)
const sessionError = ref('')
const accountDataLoading = ref(false)
const accountDataError = ref('')
let sessionRequest = 0
let accountDataRequest = 0
const sessionKind = ref<Session['kind']>('guest')
const catalogKey = ref(0)
const products = ref<Product[]>([])
const memberApplication = ref<OperatorApplication | null>(null)
const adminApplications = ref<OperatorApplication[]>([])
const loginBusy = ref(false)
const demoBusy = ref<DemoAccount | null>(null)
const loginError = ref('')
const signupBusy = ref(false)
const signupError = ref('')
const signupSuccess = ref('')
const pageError = ref('')
const tossRedirect = ref<TossRedirect | null>(null)
const unreadNotifications = ref<number | null>(null)
const publicProductId = computed(() => route.name === 'product-detail' ? Number(route.params.id) : undefined)
const catalogId = computed(() => route.name === 'catalog-detail' ? Number(route.params.id) : undefined)
const operatorProductId = computed(() => ['operator-product-detail', 'operator-product-edit'].includes(String(route.name))
  ? Number(route.params.id) : undefined)
const operatorBuyId = computed(() => ['operator-buy-detail', 'operator-buy-edit'].includes(String(route.name))
  ? Number(route.params.id) : undefined)
const operatorProductScreen = computed(() => route.name === 'operator-product-new' ? 'create'
  : route.name === 'operator-product-edit' ? 'edit' : route.name === 'operator-product-detail' ? 'detail' : 'list')
const operatorBuyScreen = computed(() => route.name === 'operator-buy-new' ? 'new'
  : route.name === 'operator-buy-edit' ? 'edit' : 'list')
const notificationOrderId = computed(() => {
  const id = Number(route.query.orderId)
  return Number.isSafeInteger(id) && id > 0 ? id : null
})
const view = computed<View>(() => {
  if (!sessionReady.value && route.name !== 'catalog' && route.name !== 'catalog-detail'
    && route.name !== 'products' && route.name !== 'product-detail' && route.name !== 'guest' && route.name !== 'signup') return 'loading'
  if ((route.name === 'catalog-detail' && !validId(catalogId.value))
    || (['operator-product-detail', 'operator-product-edit'].includes(String(route.name))
      && !validId(operatorProductId.value))
    || (['operator-buy-detail', 'operator-buy-edit'].includes(String(route.name))
      && !validId(operatorBuyId.value))) return 'not-found'
  if (route.name === 'product-detail') return validId(publicProductId.value) ? 'products' : 'not-found'
  if (route.name === 'catalog-detail') return 'catalog'
  if (['operator-product-new', 'operator-product-detail', 'operator-product-edit'].includes(String(route.name))) return 'operator'
  if (['operator-buy-new', 'operator-buy-detail', 'operator-buy-edit'].includes(String(route.name))) return 'operator-buys'
  if (route.name === 'toss-result' && !tossRedirect.value) return 'not-found'
  return (route.name ?? 'not-found') as View
})
const accountView = computed(() => accountViews.find((candidate) => candidate === view.value) ?? null)
const accountSection = computed(() => accountView.value?.startsWith('operator') ? '판매 관리' : '마이페이지')

function validId(id: number | undefined): id is number {
  return Number.isSafeInteger(id) && Number(id) > 0
}

function redirectAfterLogin(): string {
  const target = route.query.redirect
  return typeof target === 'string' && target.startsWith('/') && !target.startsWith('//')
    ? target : '/orders'
}

watch(() => route.fullPath, () => {
  if (route.name !== 'toss-result') tossRedirect.value = null
  else tossRedirect.value = parseTossRedirect(window.location.search) ?? tossRedirect.value
})

watch([sessionReady, () => route.fullPath, sessionKind], () => {
  if (!sessionReady.value) return
  const name = route.name
  if (name === 'toss-result' && !tossRedirect.value && sessionKind.value !== 'guest') {
    void router.replace('/orders')
    return
  }
  if (['orders', 'points', 'addresses', 'member', 'operator', 'operator-product-new',
    'operator-product-detail', 'operator-product-edit', 'operator-buys', 'operator-buy-new',
    'operator-buy-detail', 'operator-buy-edit', 'operator-notifications', 'operator-direct-orders', 'admin', 'toss-result'].includes(String(name))) {
    if (sessionKind.value === 'guest') {
      void router.replace({ path: '/login', query: { redirect: route.fullPath } })
    } else if ((name === 'member' && sessionKind.value !== 'member')
      || (['operator', 'operator-product-new', 'operator-product-detail', 'operator-product-edit',
        'operator-buys', 'operator-buy-new', 'operator-buy-detail', 'operator-buy-edit',
        'operator-notifications', 'operator-direct-orders'].includes(String(name))
        && sessionKind.value !== 'operator')
      || (name === 'admin' && sessionKind.value !== 'admin')) {
      void router.replace('/orders')
    }
  }
}, { immediate: true })

async function refreshUnreadNotifications() {
  try {
    unreadNotifications.value = (await listOperatorNotifications(0, 1)).unreadCount
  } catch {
    unreadNotifications.value = null
  }
}

function openNotificationOrders(groupBuyId: number | null, orderId: number | null) {
  void router.push({ path: groupBuyId === null ? '/operator/direct-orders' : `/operator/group-buys/${groupBuyId}`,
    query: orderId === null ? {} : { orderId: String(orderId) } })
}

function showCatalog() {
  catalogKey.value += 1
  void router.push('/')
}

function showMyPage() {
  void router.push('/orders')
}

function showSalesHome() {
  void router.push('/operator/products')
}

function selectAccountView(destination: AccountView) {
  const paths: Record<AccountView, string> = {
    orders: '/orders', points: '/points', addresses: '/addresses', member: '/operator/apply',
    operator: '/operator/products', 'operator-buys': '/operator/group-buys',
    'operator-notifications': '/operator/notifications', 'operator-direct-orders': '/operator/direct-orders',
  }
  void router.push(paths[destination])
}

function showSignup() {
  signupError.value = ''
  signupSuccess.value = ''
  void router.push({ path: '/signup', query: route.query.redirect ? { redirect: route.query.redirect } : {} })
}

function showLogin() {
  signupError.value = ''
  loginError.value = ''
  const redirect = ['catalog-detail', 'product-detail'].includes(String(route.name)) ? route.fullPath : route.query.redirect
  void router.push({ path: '/login', query: redirect ? { redirect: String(redirect) } : {} })
}

async function signUp(email: string, password: string) {
  signupBusy.value = true
  signupError.value = ''
  try {
    const result = await signup(email, password)
    signupSuccess.value = `회원가입이 완료되었습니다. ${result.signupPoints.toLocaleString()}포인트가 지급되었습니다. 로그인해 주세요.`
    void router.replace({ path: '/login', query: route.query.redirect ? { redirect: route.query.redirect } : {} })
  } catch (error) {
    signupError.value = requestMessage(error)
  } finally {
    signupBusy.value = false
  }
}

async function loadAccountData(kind: Session['kind']) {
  const current = ++accountDataRequest
  accountDataLoading.value = true
  accountDataError.value = ''
  products.value = []
  memberApplication.value = null
  adminApplications.value = []
  try {
    if (kind === 'operator') {
      const result = await listProducts()
      if (current === accountDataRequest) products.value = result
    } else if (kind === 'admin') {
      const result = await listOperatorApplications()
      if (current === accountDataRequest) adminApplications.value = result
    } else if (kind === 'member') {
      const result = await getMyOperatorApplication().catch((error: unknown) => {
        if (error instanceof ApiRequestError && error.status === 404) return null
        throw error
      })
      if (current === accountDataRequest) memberApplication.value = result
    }
  } catch (error) {
    if (current === accountDataRequest) accountDataError.value = requestMessage(error)
  } finally {
    if (current === accountDataRequest) accountDataLoading.value = false
  }
}

async function loadSession(): Promise<boolean> {
  const current = ++sessionRequest
  sessionLoading.value = true
  sessionError.value = ''
  try {
    const session = await resolveSession()
    if (current !== sessionRequest) return false
    sessionKind.value = session.kind
    void loadAccountData(session.kind)
    if (session.kind === 'operator') void refreshUnreadNotifications()
    else unreadNotifications.value = null
    sessionReady.value = true
    return true
  } catch (error) {
    if (current === sessionRequest) sessionError.value = requestMessage(error)
    return false
  } finally {
    if (current === sessionRequest) sessionLoading.value = false
  }
}

async function retrySession() {
  if (await loadSession() && route.name === 'guest' && sessionKind.value !== 'guest') {
    await router.replace(redirectAfterLogin())
  }
}

async function signIn(email: string, password: string) {
  loginBusy.value = true
  loginError.value = ''
  signupSuccess.value = ''
  try {
    await login(email, password)
    const destination = redirectAfterLogin()
    sessionReady.value = false
    sessionKind.value = 'guest'
    if (await loadSession()) await router.replace(destination)
  } catch (error) {
    loginError.value = requestMessage(error)
  } finally {
    loginBusy.value = false
  }
}

async function signInDemo(account: DemoAccount) {
  demoBusy.value = account
  pageError.value = ''
  try {
    await demoLogin(account)
    const destination = redirectAfterLogin()
    sessionReady.value = false
    sessionKind.value = 'guest'
    if (await loadSession()) await router.replace(destination)
  } catch (error) {
    pageError.value = requestMessage(error)
  } finally {
    demoBusy.value = null
  }
}

async function signOut() {
  pageError.value = ''
  try {
    await logout()
    sessionRequest++
    accountDataRequest++
    sessionLoading.value = false
    sessionError.value = ''
    accountDataLoading.value = false
    accountDataError.value = ''
    products.value = []
    memberApplication.value = null
    adminApplications.value = []
    tossRedirect.value = null
    unreadNotifications.value = null
    sessionReady.value = false
    sessionKind.value = 'guest'
    await router.replace('/')
    sessionReady.value = true
  } catch (error) {
    pageError.value = requestMessage(error)
  }
}

onMounted(() => {
  if (route.name === 'catalog' && parseTossRedirect(window.location.search)) {
    void router.replace({ path: '/payment/result', query: route.query })
  }
  tossRedirect.value = route.name === 'toss-result' ? parseTossRedirect(window.location.search) : null
  void loadSession()
})

function showOrders() {
  tossRedirect.value = null
  void router.replace('/orders')
}
</script>

<template>
  <div class="app-frame">
    <header class="site-header">
      <button class="brand" type="button" @click="showCatalog">공구공구</button>
      <nav class="header-actions" aria-label="주 메뉴">
        <button class="header-link" type="button" @click="showCatalog">공동구매</button>
        <button class="header-link" type="button" @click="router.push('/products')">일반 상품</button>
        <button v-if="sessionKind === 'operator'" class="header-link" type="button" @click="showSalesHome">
          판매 관리
        </button>
        <button v-if="sessionKind !== 'guest'" class="header-link" type="button" @click="showMyPage">마이페이지</button>
        <button v-if="sessionKind === 'admin'" class="header-link" type="button"
          @click="router.push('/admin/applications')">관리자</button>
        <button v-if="sessionKind === 'guest'" class="header-demo" type="button"
          :disabled="demoBusy !== null || loginBusy" @click="signInDemo('MEMBER')">
          {{ demoBusy === 'MEMBER' ? '체험 로그인 중...' : '멤버 체험' }}
        </button>
        <button v-if="sessionKind === 'guest'" class="header-demo" type="button"
          :disabled="demoBusy !== null || loginBusy" @click="signInDemo('OPERATOR')">
          {{ demoBusy === 'OPERATOR' ? '체험 로그인 중...' : '운영자 체험' }}
        </button>
        <button v-if="sessionKind === 'guest'" class="button header-login" type="button"
          :disabled="demoBusy !== null" @click="showLogin">로그인</button>
        <button v-else class="header-link" type="button" @click="signOut">로그아웃</button>
      </nav>
    </header>

    <main class="page-content">
      <p v-if="pageError" class="notice error" role="alert">{{ pageError }}</p>
      <div v-if="sessionError" role="alert">
        <p class="notice error">로그인 상태를 확인하지 못했습니다. {{ sessionError }}</p>
        <button class="button secondary" type="button" :disabled="sessionLoading" @click="retrySession">
          로그인 상태 다시 확인</button>
      </div>

      <div v-if="view === 'loading'" class="center-panel" aria-live="polite">
        <p>{{ sessionError ? '인증 상태를 다시 확인해 주세요.' : '계정 정보를 불러오는 중입니다.' }}</p>
      </div>
      <LoginForm v-else-if="view === 'guest'" :busy="loginBusy" :error="loginError"
        :success="signupSuccess" @login="signIn" @signup="showSignup" />
      <SignupForm v-else-if="view === 'signup'" :busy="signupBusy" :error="signupError"
        @signup="signUp" @login="showLogin" />
      <div v-else-if="['operator', 'operator-buys', 'member', 'admin'].includes(view)
        && (accountDataLoading || accountDataError)" class="center-panel">
        <p v-if="accountDataLoading" role="status">화면 데이터를 불러오는 중입니다.</p>
        <template v-else>
          <p class="notice error" role="alert">{{ accountDataError }}</p>
          <button class="button secondary" type="button" :disabled="sessionLoading" @click="loadSession">
            화면 데이터 다시 불러오기</button>
        </template>
      </div>
      <div v-else-if="accountView" class="account-layout">
        <AccountNavigation :view="accountView" :role="sessionKind"
          :unread-notifications="unreadNotifications" @select="selectAccountView" />
        <div class="account-content">
          <p class="account-breadcrumb">{{ accountSection }} / {{ accountLabels[accountView] }}</p>
          <AddressBookView v-if="view === 'addresses'" @session-expired="loadSession" />
          <PointHistoryView v-else-if="view === 'points'" @session-expired="loadSession" />
          <MyOrdersView v-else-if="view === 'orders'" @session-expired="loadSession" />
          <OperatorNotificationsView v-else-if="view === 'operator-notifications'"
            @session-expired="loadSession" @unread-changed="unreadNotifications = $event"
            @open-orders="openNotificationOrders" />
          <div v-else-if="view === 'operator-direct-orders'">
            <div class="page-heading"><h1>일반 구매 주문</h1></div>
            <OperatorOrdersPanel :group-buy-id="null" :initial-order-id="notificationOrderId" :can-settle="true" @session-expired="loadSession" />
          </div>
          <OperatorGroupBuyView v-else-if="view === 'operator-buys'" :products="products"
            :initial-group-buy-id="operatorBuyId" :initial-order-id="notificationOrderId"
            :initial-screen="operatorBuyScreen"
            @open-group-buy="openNotificationOrders($event, null)"
            @new-group-buy="router.push('/operator/group-buys/new')"
            @edit-group-buy="router.push(`/operator/group-buys/${$event}/edit`)"
            @show-list="router.push('/operator/group-buys')" @session-expired="loadSession" />
          <MemberApplicationView v-else-if="view === 'member'" :initial-application="memberApplication"
            @logout="signOut" @session-expired="loadSession"
            @application-updated="memberApplication = $event" />
          <ProductDashboard v-else-if="view === 'operator'" :initial-products="products"
            :initial-product-id="operatorProductId" :initial-screen="operatorProductScreen"
            @session-expired="loadSession" @open-group-buy="openNotificationOrders($event, null)"
            @open-product="router.push(`/operator/products/${$event}`)"
            @new-product="router.push('/operator/products/new')"
            @edit-product="router.push(`/operator/products/${$event}/edit`)"
            @show-list="router.push('/operator/products')"
            @products-updated="products = $event" />
        </div>
      </div>
      <TossResultView v-else-if="view === 'toss-result' && tossRedirect" :redirect="tossRedirect"
        @session-expired="loadSession" @completed="showOrders" />
      <ProductCatalogView v-else-if="view === 'products'" :product-id="publicProductId" :can-purchase="sessionKind !== 'guest'"
        @open-product="router.push(`/products/${$event}`)" @show-list="router.push('/products')"
        @login-required="showLogin" @session-expired="loadSession" />
      <GroupBuyCatalogView v-else-if="view === 'catalog'" :key="catalogKey"
        :can-purchase="sessionKind !== 'guest'" :group-buy-id="catalogId"
        @open-group-buy="router.push(`/group-buys/${$event}`)" @show-list="router.push('/')"
        @login-required="showLogin" @session-expired="loadSession" />
      <AdminApplicationView v-else-if="view === 'admin'" :initial-applications="adminApplications"
        @back="showMyPage" @logout="signOut" @session-expired="loadSession"
        @applications-updated="adminApplications = $event" />
      <div v-else class="center-panel">
        <h1>페이지를 찾을 수 없습니다</h1>
        <button class="button" type="button" @click="showCatalog">공동구매로 이동</button>
      </div>
    </main>
  </div>
</template>
