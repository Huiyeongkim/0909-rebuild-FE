<script setup lang="ts">
import { ref } from 'vue'
import { validateSignupPassword } from '../signupValidation'

defineProps<{ busy: boolean; error: string }>()
const emit = defineEmits<{ signup: [email: string, password: string]; login: [] }>()

const email = ref('')
const password = ref('')
const confirmation = ref('')
const validationError = ref('')

function submit() {
  validationError.value = validateSignupPassword(password.value, confirmation.value) ?? ''
  if (validationError.value) return
  emit('signup', email.value.trim(), password.value)
}
</script>

<template>
  <section class="login-panel">
    <p class="eyebrow">공구공구 시작하기</p>
    <h1>회원가입</h1>
    <p class="muted">가입 후 로그인할 수 있습니다. 상품 관리는 운영자 승인 후 이용할 수 있습니다.</p>

    <form class="form-stack" @submit.prevent="submit">
      <label for="signup-email">이메일</label>
      <input id="signup-email" v-model="email" type="email" autocomplete="email" maxlength="320" required
        placeholder="name@example.com" />

      <label for="signup-password">비밀번호</label>
      <input id="signup-password" v-model="password" type="password" autocomplete="new-password"
        minlength="8" maxlength="72" required aria-describedby="password-rule" />
      <p id="password-rule" class="field-hint">8~72자, UTF-8 기준 72바이트 이하</p>

      <label for="signup-confirmation">비밀번호 확인</label>
      <input id="signup-confirmation" v-model="confirmation" type="password" autocomplete="new-password"
        minlength="8" maxlength="72" required />

      <p v-if="validationError" class="notice error" role="alert">{{ validationError }}</p>
      <p v-if="error" class="notice error" role="alert">{{ error }}</p>
      <button class="button" type="submit" :disabled="busy">{{ busy ? '가입 중...' : '가입하기' }}</button>
    </form>
    <p class="auth-switch">이미 계정이 있나요?
      <button class="text-link" type="button" :disabled="busy" @click="emit('login')">로그인</button>
    </p>
  </section>
</template>
