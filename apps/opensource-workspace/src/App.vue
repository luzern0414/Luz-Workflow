<script setup lang="ts">
import { systems, pages } from './catalog'
import { resetDemo } from './demo-api'
import { ElMessageBox } from 'element-plus'
import avatar from '../public/workspace-avatar.svg?inline'
const route=useRoute(), router=useRouter()
const active=computed(()=>String(route.meta.system||'ERP'))
const system=computed(()=>systems.find(s=>s.id===active.value)!)
const current=computed(()=>pages.find(p=>p.path===route.path))
const sourceOpen=ref(false), mobileMenu=ref(false)
const last:Record<string,string>={}
watch(()=>route.path,()=>{if(current.value)last[active.value]=route.path;mobileMenu.value=false})
function select(id:string){router.push(last[id]||pages.find(p=>p.system===id)!.path)}
async function reset(){await ElMessageBox.confirm('清除本地修改，恢复中文示例数据？','重置演示',{type:'warning'});resetDemo();location.reload()}
const sourceFile=computed(()=>current.value?.file||String(route.meta.sourceFile||''))
const sourceUrl=computed(()=>current.value?.source==='adminium-pos'?'https://github.com/Adminiumjs/point-of-sale/tree/73539e0fa19e8a36aa52c7932bcfaf649f15de79':'https://github.com/yudaocode/yudao-ui-admin-vue3/blob/b9aba47ce7083bd1c86b543a07d65efa4612e2a6/src/views/'+sourceFile.value)
</script>
<template>
 <div class="workspace" data-ui-surface="web">
  <header class="host-header"><img :src="avatar" alt=""/><strong>企业业务工作台</strong><span class="demo-tag">本地演示</span><div class="header-actions"><el-button text @click="sourceOpen=true">页面来源</el-button><el-button text @click="reset">重置数据</el-button></div></header>
  <nav class="system-tabs" aria-label="系统"><button v-for="s in systems" :key="s.id" :class="{active:active===s.id}" @click="select(s.id)"><span>{{s.id}}</span>{{s.label}}</button></nav>
  <div class="workspace-body">
   <aside :class="{open:mobileMenu}"><div class="side-title">{{system.label}}</div><nav aria-label="业务模块"><router-link v-for="p in pages.filter(p=>p.system===active)" :key="p.path" :to="p.path" :class="{selected:route.path===p.path}">{{p.label}}</router-link></nav><div class="side-scope" v-if="system.scope">{{system.scope}}</div></aside>
   <main><div class="page-bar"><el-button class="mobile-menu" text @click="mobileMenu=!mobileMenu">模块</el-button><span>{{route.meta.title}}</span><span class="page-source">{{active==='POS'?'Adminium POS':'芋道 Vue 3'}}</span></div><div class="upstream-page"><router-view v-slot="{Component}"><component :is="Component" :key="route.fullPath"/></router-view></div></main>
  </div>
  <el-dialog v-model="sourceOpen" title="页面来源" width="680px"><el-descriptions :column="1" border><el-descriptions-item label="项目">{{active==='POS'?'Adminiumjs/point-of-sale':'yudaocode/yudao-ui-admin-vue3'}}</el-descriptions-item><el-descriptions-item label="原版页面"><a :href="sourceUrl" target="_blank" rel="noreferrer">{{sourceFile||'原项目页面'}}</a></el-descriptions-item><el-descriptions-item label="复用方式">直接编译上游页面、表单、组件和样式。宿主提供系统导航与本地演示数据。</el-descriptions-item><el-descriptions-item label="许可">{{active==='POS'?'AGPL-3.0-only':'MIT'}} · 完整源码和许可证随项目保留</el-descriptions-item><el-descriptions-item label="数据">中文示例数据保存在当前浏览器。没有连接企业服务端。</el-descriptions-item></el-descriptions></el-dialog>
 </div>
</template>
