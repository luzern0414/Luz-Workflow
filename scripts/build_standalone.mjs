/** Reproducible Chinese, self-contained distribution. Vendor checkouts stay untouched. */
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const work=path.resolve(process.argv[2]||'E:/Skill输出/Luz-Design/206-企业业务流程图册/raw/standalone-zh')
const app=path.join(root,'apps/opensource-workspace'), pos=path.join(root,'vendor/adminium-pos')
await fs.mkdir(work,{recursive:true})
const requirePos=createRequire(path.join(pos,'package.json'))
const ts=requirePos('typescript')
const translations=JSON.parse(await fs.readFile(path.join(root,'scripts/pos-zh.json'),'utf8'))
// The upstream already provides reviewed Chinese product names. Reuse those words.
const names=ts.createSourceFile('sample-names.ts',await fs.readFile(path.join(pos,'src/data/sample-names.ts'),'utf8'),ts.ScriptTarget.Latest,true)
function collect(n){if(ts.isCallExpression(n)&&n.expression.getText(names)==='n'&&n.arguments.length===8&&n.arguments.every(ts.isStringLiteral)){translations[n.arguments[0].text]=n.arguments[6].text}ts.forEachChild(n,collect)}
collect(names)
// Values used as IDs or option keys are kept intact; their displayed names are translated separately.
const protectedWords=new Set(['Whole','Oat','Almond','Skim','Extra shot','Vanilla','Caramel','Hazelnut','Decaf','Window','Patio','Bar','Main'])
const translated=[]
function translateLiterals(code,id){
 const ast=ts.createSourceFile(id,code,ts.ScriptTarget.Latest,true,id.endsWith('x')?ts.ScriptKind.TSX:ts.ScriptKind.TS), edits=[]
 function walk(n){if(ts.isStringLiteral(n)&&translations[n.text]&&!protectedWords.has(n.text))edits.push({start:n.getStart(ast),end:n.getEnd(),old:n.text,text:JSON.stringify(translations[n.text])});ts.forEachChild(n,walk)}
 walk(ast)
 for(const e of edits.reverse())code=code.slice(0,e.start)+e.text+code.slice(e.end)
 if(edits.length)translated.push({file:path.relative(pos,id).replaceAll('\\','/'),count:edits.length,values:[...new Set(edits.map(e=>e.old))]})
 return code
}
const posPlugin={name:'luz-chinese-distribution',enforce:'pre',transform(code,id){
 const clean=id.replaceAll('\\','/').split('?')[0]
 if(!clean.startsWith(pos.replaceAll('\\','/')+'/src/'))return
 if(clean.endsWith('/i18n/index.tsx'))code=code.replace('let hostLocale: LocaleTag | null = null;',"let hostLocale: LocaleTag | null = 'zh-CN';")
 if(clean.endsWith('/i18n/locales.ts'))code=code.replace("export const DEFAULT_LOCALE: LocaleTag = 'en-US';","export const DEFAULT_LOCALE: LocaleTag = 'zh-CN';")
 if(clean.endsWith('/state/store.ts'))code=code.replaceAll("mode: 'restaurant',","mode: 'retail',")
 if(clean.endsWith('/demoBridge.ts'))code=code.replace("if (typeof window === 'undefined' || window.parent === window) return () => {};",`applyDemoMessage({type:'adminium:demo:init',dv:1,locale:'zh-CN',theme:'light',mode:'retail',screen:'register'}); return () => {};\n  /* The same original demo init, without cross-window messaging on a file URL. */`)
 if(clean.includes('/data/')&&/\.[jt]sx?$/.test(clean)&&!clean.endsWith('/sample-names.ts')){
  code=translateLiterals(code,clean)
  if(clean.endsWith('/demo.ts')){
   code=code.replace("name: t('mod.milkSuffix', { milk: o.v })","name: ({Whole:'全脂奶',Oat:'燕麦奶',Almond:'杏仁奶',Skim:'脱脂奶'} as Record<string,string>)[o.v] || o.v")
   code=code.replace('name: o.v, delta: extraDeltaOf(o.v)',"name: ({'Extra shot':'加浓',Vanilla:'香草',Caramel:'焦糖',Hazelnut:'榛果',Decaf:'低因'} as Record<string,string>)[o.v] || o.v, delta: extraDeltaOf(o.v)")
  }
 }
 return {code,map:null}
}}
const hash=s=>createHash('sha256').update(s).digest('hex')
const before=Object.fromEntries(['yudao-ui-admin-vue3','adminium-pos'].map(name=>[name,{commit:execFileSync('git',['-C',path.join(root,'vendor',name),'rev-parse','HEAD'],{encoding:'utf8'}).trim(),status:execFileSync('git',['-C',path.join(root,'vendor',name),'status','--porcelain'],{encoding:'utf8'})}]))
async function bundle(dir,label,plugins=[]){
 const req=createRequire(path.join(dir,'package.json'))
 const {build}=await import(pathToFileURL(req.resolve('vite')).href)
 console.log('Building '+label)
 const result=await build({root:dir,configFile:path.join(dir,'vite.config.ts'),base:'./',plugins,publicDir:false,build:{write:false,target:'esnext',assetsInlineLimit:100000000,cssCodeSplit:false,modulePreload:false,reportCompressedSize:false,rollupOptions:{output:{inlineDynamicImports:true}}}})
 const outputs=Array.isArray(result)?result.flatMap(r=>r.output):result.output
 const chunks=outputs.filter(o=>o.type==='chunk')
 if(chunks.length!==1)throw new Error(label+': expected one executable chunk, got '+chunks.length)
 const html=String(outputs.find(o=>o.fileName==='index.html')?.source||'')
 let css=outputs.filter(o=>o.fileName.endsWith('.css')).map(o=>String(o.source)).join('\n')
 let js=chunks[0].code
 for(const match of [...css.matchAll(/url\((['"]?)(\/fonts\/[^)'"\s]+)\1\)/g)]){
  const font=await fs.readFile(path.join(dir,'public',match[2]))
  css=css.replace(match[0],'url(data:font/woff2;base64,'+font.toString('base64')+')')
 }
 const liveCss=css.replace(/\/\*[\s\S]*?\*\//g,'')
 const remoteFonts=[...new Set([...liveCss.matchAll(/url\((['"]?)(https:\/\/[^)'"\s]+)\1\)/g)].map(m=>m[2]))]
 await fs.mkdir(path.join(work,'fonts'),{recursive:true})
 for(const url of remoteFonts){
  const cached=path.join(work,'fonts',hash(url)+'.font')
  let bytes
  try{bytes=await fs.readFile(cached)}catch{
   const response=await fetch(url,{signal:AbortSignal.timeout(30000)})
   if(!response.ok)throw new Error('Font download failed: '+response.status+' '+url)
   bytes=Buffer.from(await response.arrayBuffer());await fs.writeFile(cached,bytes)
  }
  const mime=url.endsWith('.ttf')?'font/ttf':'font/woff2'
  css=css.split(url).join('data:'+mime+';base64,'+bytes.toString('base64'))
 }
 // Inline any assets the bundler emits despite assetsInlineLimit (e.g. LFS placeholders).
 for(const o of outputs.filter(o=>o.type==='asset'&&!o.fileName.endsWith('.html')&&!o.fileName.endsWith('.css'))){
  const mime={'.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf'}[path.extname(o.fileName)]||'application/octet-stream'
  const uri='data:'+mime+';base64,'+Buffer.from(o.source).toString('base64')
  css=css.split('./'+path.basename(o.fileName)).join(uri).split('./'+o.fileName).join(uri)
  js=js.split('./'+o.fileName).join(uri)
 }
 await fs.writeFile(path.join(work,label+'-bundle.js'),js)
 return {js,css,html,modules:Object.keys(chunks[0].modules).length}
}
const retail=await bundle(pos,'pos',[posPlugin])
// Freeze product photography into the output; no CDN is needed when the HTML is opened.
const demo=await fs.readFile(path.join(pos,'src/data/demo.ts'),'utf8')
const photos=[...new Set([...demo.matchAll(/img\('([^']+)'\)/g)].map(m=>m[1]))]
const images={}
await fs.mkdir(path.join(work,'photos'),{recursive:true})
for(const id of photos){
 const dest=path.join(work,'photos',id+'.jpg')
 let bytes
 try{bytes=await fs.readFile(dest)}catch{
  const response=await fetch('https://images.unsplash.com/photo-'+id+'?w=600&q=75&auto=format&fit=crop',{signal:AbortSignal.timeout(30000)})
  if(!response.ok)throw new Error('Photo '+id+': HTTP '+response.status)
  bytes=Buffer.from(await response.arrayBuffer());await fs.writeFile(dest,bytes)
 }
 images[id]='data:image/jpeg;base64,'+bytes.toString('base64')
}
// Only replaces the photo helper's return value, without changing catalogue IDs or UI.
let posJs=retail.js
const photoHelper=/([A-Za-z_$][\w$]*)="https:\/\/images\.unsplash\.com\/photo-",([A-Za-z_$][\w$]*)="\?w=600&q=75&auto=format&fit=crop",([A-Za-z_$][\w$]*)=([A-Za-z_$][\w$]*)=>\1\+\4\+\2/
const match=posJs.match(photoHelper)
if(!match)throw new Error('Could not locate upstream product photo helper')
posJs=posJs.replace(photoHelper,(whole,a,b,fn,arg)=>`${a}="",${b}="",${fn}=${arg}=>(${JSON.stringify(images)})[${arg}]`)
const safeScript=s=>s.replace(/<\/script/gi,'<\\/script')
const safeStyle=s=>s.replace(/<\/style/gi,'<\\/style')
const posHtml='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>收银台</title><style>'+safeStyle(retail.css)+'</style></head><body><div id="root"></div><script type="module">'+safeScript(posJs)+'</script></body></html>'
await fs.writeFile(path.join(work,'pos-中文版.html'),posHtml)
const host=await bundle(app,'workspace')
const icon='data:image/svg+xml;base64,'+(await fs.readFile(path.join(app,'public/workspace-avatar.svg'))).toString('base64')
const licenses=await Promise.all(['yudao-ui-admin-vue3','adminium-pos'].map(async name=>({name,...before[name],license:await fs.readFile(path.join(root,'vendor',name,'LICENSE'),'utf8')})))
let html='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>企业业务工作台 · 中文版</title><link rel="icon" href="'+icon+'"><style>'+safeStyle(host.css)+'</style></head><body><div id="app"></div><script>window.__LUZ_POS_HTML__='+JSON.stringify(posHtml).replaceAll('<','\\u003c')+';</script><script type="module">'+safeScript(host.js)+'</script><script type="application/json" id="open-source-notices">'+JSON.stringify(licenses).replaceAll('<','\\u003c')+'</script></body></html>'
const out=path.join(work,'企业业务工作台-中文版.html')
await fs.writeFile(out,html)
for(const [name,info] of Object.entries(before)){if(execFileSync('git',['-C',path.join(root,'vendor',name),'status','--porcelain'],{encoding:'utf8'})!==info.status)throw new Error('Vendor changed: '+name)}
await fs.writeFile(path.join(work,'build-record.json'),JSON.stringify({command:'node scripts/build_standalone.mjs',date:new Date().toISOString(),output:out,sha256:hash(html),bytes:Buffer.byteLength(html),modules:{pos:retail.modules,workspace:host.modules},photos:photos.length,repositories:before,translations:translated},null,2))
console.log(JSON.stringify({output:out,bytes:Buffer.byteLength(html),sha256:hash(html),photos:photos.length}))
