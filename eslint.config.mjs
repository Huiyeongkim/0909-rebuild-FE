import pluginVue from 'eslint-plugin-vue'
import { withVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'

export default [
  { ignores: ['dist/**', 'node_modules/**', 'coverage/**'] },
  ...(await withVueTs(pluginVue.configs['flat/essential'], vueTsConfigs.recommended)),
]
