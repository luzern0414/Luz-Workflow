import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import UnoCSS from 'unocss/vite'
import uno from '../../vendor/yudao-ui-admin-vue3/uno.config'
const upstream = resolve(__dirname, '../../vendor/yudao-ui-admin-vue3').replaceAll('\\', '/')
const local = (file: string) => resolve(__dirname, 'src', file)
export default defineConfig({
  base: './',
  plugins: [vue(), vueJsx(), UnoCSS(uno),
    AutoImport({dts:false, imports:['vue','vue-router',{
      '@/hooks/web/useI18n':['useI18n'], '@/hooks/web/useMessage':['useMessage'],
      '@/hooks/web/useTable':['useTable'], '@/utils/formRules':['required'], '@/utils/dict':['DICT_TYPE']
    }], resolvers:[ElementPlusResolver({importStyle:false})]}),
    Components({dts:false, globs:[upstream+'/src/components/**/*.{vue,md}','!'+upstream+'/src/components/DiyEditor/components/mobile/**'], resolvers:[ElementPlusResolver({importStyle:false})]})
  ],
  resolve:{alias:[
    {find:/^@\/config\/axios$/,replacement:local('demo-api.ts')},
    {find:/^@\/store\/modules\/user$/,replacement:local('demo-user.ts')},
    {find:/^@\/hooks\/web\/useTagsView$/,replacement:local('demo-tags.ts')},
    {find:/^@\/plugins\/svgIcon$/,replacement:local('icons.ts')},
    {find:/^@\/router$/,replacement:local('router.ts')},
    {find:'@',replacement:upstream+'/src'}
  ],dedupe:['vue','vue-router','pinia','element-plus']},
  css:{preprocessorOptions:{scss:{additionalData:(source:string,filename:string)=>
    /(variables\.scss|global\.module\.scss)$/.test(filename)?source:`@use "${upstream}/src/styles/variables.scss" as *;\n${source}`}}},
  define:{__INTLIFY_PROD_DEVTOOLS__:false, __VUE_I18N_FULL_INSTALL__:true, __VUE_I18N_LEGACY_API__:false,
    'import.meta.env.VITE_APP_TITLE':JSON.stringify('企业业务工作台'),
    'import.meta.env.VITE_BASE_URL':JSON.stringify(''),
    'import.meta.env.VITE_API_URL':JSON.stringify(''),
    'import.meta.env.VITE_UPLOAD_TYPE':JSON.stringify('server')},
  server:{host:'127.0.0.1',port:5188,strictPort:true,fs:{allow:[resolve(__dirname,'../..')]}},
  build:{outDir:'dist',chunkSizeWarningLimit:2200, sourcemap:false,cssMinify:false}
})
