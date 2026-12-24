<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ApiRequestError, listProducts, login, logout, requestMessage, signup } from './api'
import type { Product } from './types'
import LoginForm from './components/LoginForm.vue'
import ProductDashboard from './components/ProductDashboard.vue'
import SignupForm from './components/SignupForm.vue'

type View = 'loading' | 'guest' | 'signup' | 'operator' | 'forbidden' | 'error'

const view = ref<View>('loading')
const products = ref<Product[]>([])
const loginBusy = ref(false)
const loginError = ref('')
const signupBusy = ref(false)
const signupError = ref('')
const signupSuccess = ref('')
const pageError = ref('')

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

async function loadProducts() {
  view.value = 'loading'
  pageError.value = ''
  try {
    products.value = await listProducts()
    view.value = 'operator'
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) {
      view.value = 'guest'
    } else if (error instanceof ApiRequestError && error.status === 403) {
      view.value = 'forbidden'
    } else {
      pageError.value = requestMessage(error)
      view.value = 'error'
    }
  }
}

async function signIn(email: string, password: string) {
  loginBusy.value = true
  loginError.value = ''
  signupSuccess.value = ''
  try {
    await login(email, password)
    await loadProducts()
  } catch (error) {
    loginError.value = requestMessage(error)
  } finally {
    loginBusy.value = false
  }
}

async function signOut() {
  pageError.value = ''
  try {
    await logout()
    products.value = []
    view.value = 'guest'
  } catch (error) {
    pageError.value = requestMessage(error)
  }
}

onMounted(() => { void loadProducts() })
</script>

<template>
  <div class="app-frame">
    <header class="site-header">
      <span class="brand">공구공구</span>
      <span class="header-caption">운영자 상품 관리</span>
    </header>

    <main class="page-content">
      <p v-if="pageError" class="notice error" role="alert">{{ pageError }}</p>

      <div v-if="view === 'loading'" class="center-panel" aria-live="polite">
        <p>상품 정보를 불러오는 중입니다.</p>
      </div>
      <LoginForm v-else-if="view === 'guest'" :busy="loginBusy" :error="loginError"
        :success="signupSuccess" @login="signIn" @signup="showSignup" />
      <SignupForm v-else-if="view === 'signup'" :busy="signupBusy" :error="signupError"
        @signup="signUp" @login="showLogin" />
      <ProductDashboard v-else-if="view === 'operator'" :initial-products="products"
        @logout="signOut" @session-expired="loadProducts" />
      <div v-else-if="view === 'forbidden'" class="center-panel">
        <h1>운영자 권한이 필요합니다</h1>
        <p>현재 상품 관리 화면은 승인된 운영자만 사용할 수 있습니다. 승인 후 다시 로그인해 주세요.</p>
        <button class="button secondary" type="button" @click="signOut">로그아웃</button>
      </div>
      <div v-else class="center-panel">
        <h1>서비스에 연결할 수 없습니다</h1>
        <p>백엔드 실행 상태를 확인한 뒤 다시 시도해 주세요.</p>
        <button class="button" type="button" @click="loadProducts">다시 시도</button>
      </div>
    </main>
  </div>
</template>
