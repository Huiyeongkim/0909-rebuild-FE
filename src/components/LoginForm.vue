<script setup lang="ts">
import { ref } from 'vue'

defineProps<{ busy: boolean; error: string; success: string }>()
const emit = defineEmits<{ login: [email: string, password: string]; signup: [] }>()

const email = ref('')
const password = ref('')

function submit() {
  emit('login', email.value.trim(), password.value)
}
</script>

<template>
  <section class="login-panel">
    <p class="eyebrow">운영자 공간</p>
    <h1>상품을 함께 준비해요</h1>
    <p class="muted">승인된 운영자 계정으로 로그인하면 상품을 관리할 수 있습니다.</p>

    <form class="form-stack" @submit.prevent="submit">
      <label for="login-email">이메일</label>
      <input id="login-email" v-model="email" type="email" autocomplete="username" required
        placeholder="name@example.com" />

      <label for="login-password">비밀번호</label>
      <input id="login-password" v-model="password" type="password" autocomplete="current-password"
        required placeholder="비밀번호" />

      <p v-if="success" class="notice success" role="status">{{ success }}</p>
      <p v-if="error" class="notice error" role="alert">{{ error }}</p>
      <button class="button" type="submit" :disabled="busy">{{ busy ? '로그인 중...' : '로그인' }}</button>
    </form>
    <p class="auth-switch">계정이 없나요?
      <button class="text-link" type="button" :disabled="busy" @click="emit('signup')">회원가입</button>
    </p>
  </section>
</template>
