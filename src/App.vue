<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { demoLogin, listOperatorNotifications, login, logout, requestMessage, signup } from './api'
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
  | 'points' | 'orders' | 'toss-result' | 'error'

const accountViews: AccountView[] = [
  'orders', 'points', 'addresses', 'member', 'operator', 'operator-buys', 'operator-notifications',
]
const accountLabels: Record<AccountView, string> = {
  orders: '주문 내역', points: '포인트', addresses: '배송지', member: '운영자 신청',
  operator: '상품 관리', 'operator-buys': '내 공동구매', 'operator-notifications': '운영 알림',
}

const view = ref<View>('catalog')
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
const notificationDestination = ref<{ groupBuyId: number; orderId: number | null } | null>(null)
const accountView = computed(() => accountViews.find((candidate) => candidate === view.value) ?? null)
const accountSection = computed(() => accountView.value?.startsWith('operator') ? '판매 관리' : '마이페이지')

async function refreshUnreadNotifications() {
  try {
    unreadNotifications.value = (await listOperatorNotifications(0, 1)).unreadCount
  } catch {
    unreadNotifications.value = null
  }
}

function openNotificationOrders(groupBuyId: number, orderId: number | null) {
  notificationDestination.value = { groupBuyId, orderId }
  view.value = 'operator-buys'
}

function showCatalog() {
  catalogKey.value += 1
  view.value = 'catalog'
}

function showMyPage() {
  view.value = 'orders'
}

function showSalesHome() {
  notificationDestination.value = null
  view.value = 'operator'
}

function selectAccountView(destination: AccountView) {
  if (destination === 'operator-buys') notificationDestination.value = null
  view.value = destination
}

function showSignup() {
  signupError.value = ''
  signupSuccess.value = ''
  view.value = 'signup'
}

function showLogin() {
  signupError.value = ''
  loginError.value = ''
  view.value = 'guest'
}

async function signUp(email: string, password: string) {
  signupBusy.value = true
  signupError.value = ''
  try {
    const result = await signup(email, password)
    signupSuccess.value = `회원가입이 완료되었습니다. ${result.signupPoints.toLocaleString()}포인트가 지급되었습니다. 로그인해 주세요.`
    view.value = 'guest'
  } catch (error) {
    signupError.value = requestMessage(error)
  } finally {
    signupBusy.value = false
  }
}

async function loadSession(destination: 'catalog' | 'account' = 'catalog') {
  if (destination === 'account') view.value = 'loading'
  pageError.value = ''
  try {
    const session = await resolveSession()
    sessionKind.value = session.kind
    view.value = destination === 'account'
      ? (session.kind === 'guest' ? 'guest' : 'orders') : 'catalog'
    if (session.kind === 'operator') products.value = session.products
    if (session.kind === 'operator') void refreshUnreadNotifications()
    else unreadNotifications.value = null
    if (session.kind === 'member') memberApplication.value = session.application
    if (session.kind === 'admin') adminApplications.value = session.applications
  } catch (error) {
    pageError.value = requestMessage(error)
    sessionKind.value = 'guest'
    view.value = 'catalog'
  }
}

async function signIn(email: string, password: string) {
  loginBusy.value = true
  loginError.value = ''
  signupSuccess.value = ''
  try {
    await login(email, password)
    await loadSession('account')
    if (tossRedirect.value) view.value = 'toss-result'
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
    await loadSession('account')
    if (tossRedirect.value) view.value = 'toss-result'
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
    products.value = []
    memberApplication.value = null
    adminApplications.value = []
    tossRedirect.value = null
    unreadNotifications.value = null
    sessionKind.value = 'guest'
    view.value = 'catalog'
  } catch (error) {
    pageError.value = requestMessage(error)
  }
}

onMounted(() => {
  tossRedirect.value = parseTossRedirect(window.location.search)
  if (tossRedirect.value) view.value = 'toss-result'
  else void loadSession()
})

function showOrders() {
  tossRedirect.value = null
  view.value = 'orders'
}
</script>

<template>
  <div class="app-frame">
    <header class="site-header">
      <button class="brand" type="button" @click="showCatalog">공구공구</button>
      <nav class="header-actions" aria-label="주 메뉴">
        <button class="header-link" type="button" @click="showCatalog">공동구매</button>
        <button v-if="sessionKind !== 'guest'" class="header-link" type="button" @click="showMyPage">마이페이지</button>
        <button v-if="sessionKind === 'operator'" class="header-link" type="button" @click="showSalesHome">
          판매 관리<span v-if="unreadNotifications"> ({{ unreadNotifications }})</span>
        </button>
        <button v-if="sessionKind === 'admin'" class="header-link" type="button" @click="view = 'admin'">관리자</button>
        <button v-if="sessionKind === 'guest'" class="button secondary header-demo" type="button"
          :disabled="demoBusy !== null || loginBusy" @click="signInDemo('MEMBER')">
          {{ demoBusy === 'MEMBER' ? '체험 로그인 중...' : '멤버 체험' }}
        </button>
        <button v-if="sessionKind === 'guest'" class="button secondary header-demo" type="button"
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

      <div v-if="view === 'loading'" class="center-panel" aria-live="polite">
        <p>계정 정보를 불러오는 중입니다.</p>
      </div>
      <LoginForm v-else-if="view === 'guest'" :busy="loginBusy" :error="loginError"
        :success="signupSuccess" @login="signIn" @signup="showSignup" />
      <SignupForm v-else-if="view === 'signup'" :busy="signupBusy" :error="signupError"
        @signup="signUp" @login="showLogin" />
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
          <OperatorGroupBuyView v-else-if="view === 'operator-buys'" :products="products"
            :initial-group-buy-id="notificationDestination?.groupBuyId"
            :initial-order-id="notificationDestination?.orderId" @session-expired="loadSession" />
          <MemberApplicationView v-else-if="view === 'member'" :initial-application="memberApplication"
            @logout="signOut" @session-expired="loadSession"
            @application-updated="memberApplication = $event" />
          <ProductDashboard v-else-if="view === 'operator'" :initial-products="products"
            @logout="signOut" @session-expired="loadSession"
            @products-updated="products = $event" />
        </div>
      </div>
      <TossResultView v-else-if="view === 'toss-result' && tossRedirect" :redirect="tossRedirect"
        @session-expired="loadSession" @completed="showOrders" />
      <GroupBuyCatalogView v-else-if="view === 'catalog'" :key="catalogKey"
        :can-purchase="sessionKind !== 'guest'"
        @login-required="showLogin" @session-expired="loadSession" />
      <AdminApplicationView v-else-if="view === 'admin'" :initial-applications="adminApplications"
        @back="showMyPage" @logout="signOut" @session-expired="loadSession"
        @applications-updated="adminApplications = $event" />
      <div v-else class="center-panel">
        <h1>서비스에 연결할 수 없습니다</h1>
        <p>백엔드 실행 상태를 확인한 뒤 다시 시도해 주세요.</p>
        <button class="button" type="button" @click="loadSession()">다시 시도</button>
      </div>
    </main>
  </div>
</template>
