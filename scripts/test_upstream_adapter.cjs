const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const root=path.resolve(__dirname,'..')
const app=path.join(root,'apps/opensource-workspace')
const ts=require(path.join(app,'node_modules/typescript'))
const fixtures=JSON.parse(fs.readFileSync(path.join(app,'src/fixtures.json'),'utf8'))
const code=ts.transpileModule(fs.readFileSync(path.join(app,'src/demo-api.ts'),'utf8').replace(/^import .*$/gm,''),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
function boot(storage=new Map()){
 const ctx={exports:{},fixtures,ElMessage:{warning(){}},window:{},URL,FormData,File,Blob,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}}
 vm.runInNewContext(code,ctx)
 return {api:ctx.exports.default,db:ctx.window.__demo.db,storage}
}
test('original route catalog has 65 unique paths and names across 15 Tabs',()=>{
 const pages=JSON.parse(fs.readFileSync(path.join(app,'source-pages.json'),'utf8'))
 assert.equal(pages.length,65); assert.equal(new Set(pages.map(x=>x.system)).size,15)
 assert.equal(new Set(pages.map(x=>x.name)).size,65); assert.equal(new Set(pages.map(x=>x.path)).size,65)
 for(const p of pages)assert.ok(fs.existsSync(path.join(root,'vendor',p.source,p.source.startsWith('yudao')?'src/views':'',p.file)))
})
test('created master data persists and defaults to enabled status',async()=>{
 const s=boot();const id=await s.api.post({url:'/erp/supplier/create',data:{name:'验收供应商',status:undefined}})
 const saved=await boot(s.storage).api.get({url:'/erp/supplier/get',params:{id}})
 assert.equal(saved.name,'验收供应商');assert.equal(saved.status,0)
})
test('approved ERP orders reject editing until approval is reversed',async()=>{
 const {api}=boot();await api.put({url:'/erp/sale-order/update-status',data:{id:1,status:20}})
 await assert.rejects(api.put({url:'/erp/sale-order/update',data:{id:1,remark:'invalid'}}),/撤销审核/)
 await api.put({url:'/erp/sale-order/update-status',data:{id:1,status:10}})
 await api.put({url:'/erp/sale-order/update',data:{id:1,remark:'approved flow checked'}})
 assert.equal((await api.get({url:'/erp/sale-order/get?id=1'})).remark,'approved flow checked')
})
test('receipt completion persists inventory exactly once',async()=>{
 const s=boot();const quantity=s.db['/wms/inventory'][0].quantity;const delta=s.db['/wms/receipt-order'][0].details[0].quantity
 await s.api.put({url:'/wms/receipt-order/complete?id=1'})
 const recovered=boot(s.storage);assert.equal(recovered.db['/wms/inventory'][0].quantity,quantity+delta)
 assert.equal(recovered.db['/wms/receipt-order'][0].status,4)
 await assert.rejects(recovered.api.put({url:'/wms/receipt-order/complete?id=1'}),/重复/)
 assert.equal(recovered.db['/wms/inventory'][0].quantity,quantity+delta)
})
test('shipment shortage leaves inventory and document unchanged',async()=>{
 const s=boot();const order=structuredClone(s.db['/wms/shipment-order'][0]);order.details[0].quantity=99999
 await s.api.put({url:'/wms/shipment-order/update',data:order});const before=JSON.stringify(s.db['/wms/inventory'])
 await assert.rejects(s.api.put({url:'/wms/shipment-order/complete?id=1'}),/库存不足/)
 assert.equal(JSON.stringify(s.db['/wms/inventory']),before);assert.equal(s.db['/wms/shipment-order'][0].status,0)
})
test('unadapted stock adjustments reject without pretending to complete',async()=>{
 const s=boot();await assert.rejects(s.api.put({url:'/wms/movement-order/complete?id=1'}),/未接入/)
 assert.equal(s.db['/wms/movement-order'][0].status,0)
})
test('work order state transition and board data respect original contracts',async()=>{
 const s=boot();await assert.rejects(s.api.put({url:'/mes/pro/work-order/finish?id=1'}),/状态/)
 await s.api.put({url:'/mes/pro/work-order/confirm?id=1'});assert.equal(s.db['/mes/pro/work-order'][0].status,1)
 const board=await s.api.get({url:'/pms/pm/work-item/board',params:{projectId:1,type:3}})
 assert.equal(board.length,3);assert.equal(board.flatMap(x=>x.items).length,6)
 assert.equal((await s.api.get({url:'/pms/pm/work-item/board',params:{projectId:2,type:3}})).flatMap(x=>x.items).length,0)
})

test('sales performance uses contract counts separately from monetary totals',async()=>{
 const s=boot()
 const counts=await s.api.get({url:'/crm/statistics-performance/get-contract-count-performance',params:{year:2026}})
 const amounts=await s.api.get({url:'/crm/statistics-performance/get-contract-price-performance',params:{year:2026}})
 assert.equal(counts[10].currentMonthCount,6)
 assert.equal(amounts[10].currentMonthCount,s.db['/crm/contract'].reduce((n,r)=>n+r.totalPrice,0))
 s.db['/crm/contract'][0].ownerUserId=2
 const filtered=await s.api.get({url:'/crm/statistics-performance/get-contract-count-performance',params:{times:['2026-01-01','2026-12-31'],userId:2,deptId:2}})
 assert.equal(filtered[10].currentMonthCount,1)
 const prior=await s.api.get({url:'/crm/statistics-performance/get-contract-count-performance',params:{times:['2025-01-01','2025-12-31']}})
 assert.equal(prior.reduce((n,r)=>n+r.currentMonthCount,0),0)
})
