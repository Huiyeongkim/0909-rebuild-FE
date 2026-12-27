import { createApp, h } from 'vue'
import { RouterView } from 'vue-router'
import './style.css'
import { createAppRouter } from './router'

createApp({ render: () => h(RouterView) }).use(createAppRouter()).mount('#app')
