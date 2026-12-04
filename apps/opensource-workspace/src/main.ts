import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import VueDOMPurifyHTML from 'vue-dompurify-html'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import 'virtual:uno.css'
import '@/styles/index.scss'
import { setupStore } from '@/store'
import { setupI18n } from '@/plugins/vueI18n'
import { setupGlobCom } from '@/components'
import { useDictStoreWithOut } from '@/store/modules/dict'
import './icons'
import router from './router'
import App from './App.vue'
import './host.css'
import { ElMessage } from 'element-plus'
const app=createApp(App)
setupStore(app)
setupI18n(app)
setupGlobCom(app)
app.use(ElementPlus,{locale:zhCn})
app.use(VueDOMPurifyHTML)
app.directive('hasPermi',()=>{})
app.directive('hasRole',()=>{})
app.directive('focus',{mounted(el){el.querySelector('input')?.focus()}})
app.config.errorHandler=(err:any)=>{console.error(err);ElMessage.error(err?.message||'页面加载失败')}
await useDictStoreWithOut().setDictMap()
app.use(router)
await router.isReady()
app.mount('#app')
