<script setup lang="ts">
const frame=ref<HTMLIFrameElement>()
const embeddedHtml=(window as any).__LUZ_POS_HTML__ as string|undefined
function init(){
 if(embeddedHtml)return
 frame.value?.contentWindow?.postMessage({type:'adminium:demo:init',dv:1,locale:'zh-CN',theme:'light',mode:'retail',screen:'register'},location.origin==='null'?'*':location.origin)
}
function receive(event:MessageEvent){if(event.source===frame.value?.contentWindow&&event.data?.type==='adminium:demo:hello')init()}
onMounted(()=>window.addEventListener('message',receive))
onUnmounted(()=>window.removeEventListener('message',receive))
</script>
<template><iframe ref="frame" title="POS 收银台" :src="embeddedHtml?undefined:'./pos/index.html'" :srcdoc="embeddedHtml" @load="init" class="pos-frame" /></template>
