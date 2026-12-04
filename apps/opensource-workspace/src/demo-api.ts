/** Browser-only API seam for unmodified upstream API modules. No network transport. */
import fixtures from './fixtures.json'
import { ElMessage } from 'element-plus'
type Row=Record<string,any>
type Options={url:string;params?:Row;data?:any}
const KEY='luz-upstream-demo-v1'
const clone=<T>(v:T):T=>JSON.parse(JSON.stringify(v))
let changes:Record<string,Row[]>={}
try {changes=JSON.parse(localStorage.getItem(KEY)||'{}')}catch{}
const db:Record<string,Row[]>={...clone(fixtures.data),...changes}
const requests:Row[]=[]
const journal:Row[]=[]
;(window as any).__demo={requests,journal,db}
export function resetDemo(){localStorage.removeItem(KEY);localStorage.removeItem('pos-locale')}
function commit(prefix:string,rows:Row[]){
 const next={...changes,[prefix]:rows}
 localStorage.setItem(KEY,JSON.stringify(next))
 changes=next;db[prefix]=rows
}
function unsupported(url:string):never{const message='此操作需要服务端，当前演示未接入：'+url;ElMessage.warning(message);throw new Error(message)}
function parse(o:Options){const u=new URL(o.url,'http://demo.local');return {path:u.pathname,params:{...Object.fromEntries(u.searchParams),...o.params},prefix:u.pathname.slice(0,u.pathname.lastIndexOf('/')),action:u.pathname.split('/').pop()!}}
function filter(rows:Row[],p:Row){
 return rows.filter(r=>Object.entries(p).every(([k,v])=>{
  if(v===undefined||v===null||v===''||['pageNo','pageSize','sceneType','sortingFields','orderBy','limit','tabs'].includes(k)||!(k in r))return true
  if(Array.isArray(v)){if(v.length===2&&/Time|Date/.test(k))return +new Date(r[k])>=+new Date(v[0])&&+new Date(r[k])<=+new Date(v[1]);return true}
  if(typeof v==='string'&&!/Id$|status|type/i.test(k))return String(r[k]??'').includes(v)
  return String(r[k])===String(v)
 }))
}
function stats(path:string,p:Row):any{
 if(/^\/erp\/(sale|purchase)-statistics\//.test(path)){
  const rows=db[path.includes('sale-')?'/erp/sale-order':'/erp/purchase-order']||[]
  if(path.endsWith('/time-summary'))return rows.map(r=>({time:new Date(r.orderTime).toISOString().slice(0,10),price:r.totalPrice}))
  const sum=rows.reduce((n,r)=>n+r.totalPrice,0)
  return {todayPrice:rows[0]?.totalPrice||0,yesterdayPrice:rows[1]?.totalPrice||0,monthPrice:sum,yearPrice:sum}
 }
 if(path==='/wms/home-statistics/order-summary')return ['receipt','shipment','movement','check'].map((type,i)=>({type:i+1,total:(db[`/wms/${type}-order`]||[]).length,statuses:[0,4,5].map(status=>({status,count:db[`/wms/${type}-order`]?.filter(r=>r.status===status).length||0}))}))
 if(path==='/wms/home-statistics/order-trend')return Array.from({length:7},(_,i)=>({time:`2026-11-${22+i}`,receiptCount:i?1:0,shipmentCount:i?1:0,movementCount:i?1:0,checkCount:i?1:0}))
 if(path==='/wms/home-statistics/inventory-summary'){
  const rows=db['/wms/inventory']||[]
  return {totalQuantity:rows.reduce((n,r)=>n+r.quantity,0),goodsShareList:rows.map(r=>({id:r.itemId,name:r.itemName,quantity:r.quantity})),warehouseDistributionList:[{id:1,name:'原材料仓',quantity:rows.reduce((n,r)=>n+r.quantity,0)}]}
 }
 if(path.startsWith('/crm/statistics-customer/'))return Array.from({length:6},(_,i)=>({time:`2026-11-${23+i}`,customerCreateCount:1,customerDealCount:i%2,ownerUserName:db['/system/user']?.[i]?.nickname,customerName:db['/crm/customer']?.[i]?.name,contractName:db['/crm/contract']?.[i]?.name,contractPrice:12000+i*5000,totalPrice:12000+i*5000,receivablePrice:6000+i*2500,followUpRecordCount:2,followUpCustomerCount:1,followupRecordCount:2,followupCustomerCount:1,followUpType:'电话',customerPutCount:0,customerTakeCount:1,customerDealCycle:10+i,areaName:'江苏省',productName:db['/erp/product']?.[i]?.name}))
 if(path.startsWith('/crm/statistics-performance/')){
  const year=+(p.year||String(p.times?.[0]||'2026').slice(0,4))
  const inScope=(r:Row)=>{
   const userId=p.userId??p.ownerUserId
   if(userId&&String(r.ownerUserId)!==String(userId))return false
   return !p.deptId||(db['/system/user']||[]).some(u=>u.id===r.ownerUserId&&String(u.deptId)===String(p.deptId))
  }
  const contracts=(db['/crm/contract']||[]).filter(inScope),receipts=(db['/crm/receivable']||[]).filter(inScope)
  const monthly=(y:number,m:number)=>{
   const date=new Date(y,m,1),inMonth=(r:Row,key:string)=>{const d=new Date(r[key]);return d.getFullYear()===date.getFullYear()&&d.getMonth()===date.getMonth()}
   const selected=contracts.filter(r=>inMonth(r,'orderDate'))
   const contractPrice=selected.reduce((n,r)=>n+ +(r.totalPrice||0),0)
   const receivablePrice=receipts.filter(r=>inMonth(r,'returnTime')).reduce((n,r)=>n+ +(r.price||0),0)
   return {contractCount:selected.length,contractPrice,receivablePrice,unreceivedPrice:Math.max(0,contractPrice-receivablePrice)}
  }
  const metric=path.includes('contract-count')?'contractCount':path.includes('receivable-price')?'receivablePrice':'contractPrice'
  return Array.from({length:12},(_,i)=>({time:`${i+1}月`,...monthly(year,i),currentMonthCount:monthly(year,i)[metric],lastMonthCount:monthly(year,i-1)[metric],lastYearCount:monthly(year-1,i)[metric]}))
 }
 return undefined
}
async function get(o:Options){
 const {path,params:p,prefix,action}=parse(o)
 requests.push({method:'GET',path,params:p});if(requests.length>1000)requests.shift()
 if(path==='/system/dict-data/simple-list')return clone(fixtures.dictionaries)
 if(path==='/system/auth/get-permission-info')return {user:{id:1,nickname:'林晓',deptId:1},roles:['super_admin'],permissions:['*:*:*'],menus:[]}
 if(path.includes('/area/'))return [{id:320000,name:'江苏省',children:[{id:320500,name:'苏州市',children:[{id:320571,name:'工业园区'}]}]}]
 if(path==='/system/tenant/get-by-id')return {id:1,name:'演示企业'}
 const s=stats(path,p);if(s!==undefined)return clone(s)
 if(path==='/mes/pro/workrecord/get-my')return clone(db['/demo/workrecord']?.[0]||null)
 if(path==='/hrm/attendance/statistics/month-daily-page')return {list:(db['/hrm/employee']||[]).map(r=>({...r,employeeId:r.id,employeeName:r.name,year:+p.year,month:+p.month,dailyClockMap:Object.fromEntries(Array.from({length:28},(_,i)=>[`${p.year}-${String(p.month).padStart(2,'0')}-${String(i+1).padStart(2,'0')}`,{clocks:[],attendanceResult:'正常',overviews:[{type:'上班',time:'08:55',status:'正常'},{type:'下班',time:'18:02',status:'正常'}]}]))})),total:(db['/hrm/employee']||[]).length}
 if(path==='/hrm/attendance/statistics/daily-detail'){const r=db['/hrm/employee']?.find(r=>r.id===+p.employeeId);return {...r,employeeId:r?.id,employeeName:r?.name,attendanceTime:p.attendanceTime,shiftName:'日班',scheduled:true,requiredClockCount:2,scheduledMinutes:480,lateCount:0,earlyCount:0,attendanceResult:'正常',clockList:[{id:1,type:1,clockTime:p.attendanceTime+' 08:55:00',status:1},{id:2,type:2,clockTime:p.attendanceTime+' 18:02:00',status:1}]}}
 if(path==='/hrm/employee/status-count')return [1,2,3,4,5,6,7,8,11,12,13,14,15].map(status=>({status,count:status===11||status===12?(db[prefix]||[]).filter(r=>r.entryStatus===1).length:(db[prefix]||[]).filter(r=>r.status===status).length}))
 if(path.endsWith('/status-count'))return [0,1,2,3,4].map(status=>({status,count:(db[prefix]||[]).filter(r=>r.status===status).length}))
 if(path.endsWith('/dept-statistics'))return (db['/system/dept']||[]).map(r=>({deptId:r.id,activeCount:1,fullTimeCount:1,nonFullTimeCount:0}))
 if(path.endsWith('/bound-user-id-list'))return []
 if(path.includes('/stock/get-stock-count'))return 300
 if(path.includes('/auto-code/'))return 'DEMO'+Date.now().toString().slice(-9)
 if(path.includes('/business-status/get-by-type-id'))return [{id:1,name:'初步洽谈',percent:20},{id:2,name:'方案报价',percent:50},{id:3,name:'商务谈判',percent:80}]
 if(path.includes('/permission/')&&path.includes('list'))return [{id:1,userId:1,nickname:'林晓',level:3}]
 if(path.includes('/follow-up-record/')&&path.includes('page'))return {list:[],total:0}
 if(path.includes('/business-type/')&&path.includes('list'))return [{id:1,name:'设备销售',status:0}]
 if(path.includes('/pms/pm/project-group/'))return []
 if(path.includes('/pms/pm/project-template/'))return action.includes('page')?{list:[],total:0}:[]
 if(path.endsWith('/get-overview')||path==='/pms/pm/project/overview')return {totalCount:12,pendingCount:5,processingCount:4,completedCount:3,typeCountMap:{1:5,2:4,3:3},completedTrends:Array.from({length:14},(_,i)=>({date:`2026-11-${15+i}`,count:i%3})),assignedWorkItems:[]}
 if(path==='/pms/pm/work-item/board')return clone((db['/pms/pm/work-item-status']||[]).map(status=>({id:status.id,name:status.name,statuses:[status],items:filter(db['/pms/pm/work-item']||[],p).filter(r=>r.statusId===status.id)})))
 if(path==='/pms/kb/folder/tree'){
  const documents=filter(db['/pms/kb/document']||[],p)
  const nodes=(parentId:number)=>documents.filter(d=>(d.parentId||0)===parentId).map(d=>({...d,children:nodes(d.id)}))
  return clone({libraryId:+p.libraryId,writeStatus:true,manageStatus:true,folders:[],documents:nodes(0)})
 }
 if(path==='/trade/order/summary')return {orderCount:(db['/trade/order']||[]).length,orderPayPrice:72000,afterSaleCount:0,afterSalePrice:0}
 if(path==='/trade/order/get-express-track-list')return []
 if(path==='/pms/pm/project/favorite-list')return clone((db[prefix]||[]).filter(r=>r.favorite))
 if(path.includes('/bpm/'))return unsupported(path)
 // Detail children use the same stored order lines, so edits remain visible after reopen.
 const detail=prefix.match(/^\/wms\/(receipt|shipment|movement|check)-order-detail$/)
 if(detail&&action.startsWith('list'))return clone(db[`/wms/${detail[1]}-order`]?.find(r=>String(r.id)===String(p.orderId))?.details||[])
 let rows=db[prefix]
 if(!rows&&prefix==='/wms/item-sku')rows=db['/wms/item/sku']
 if(!rows&&prefix==='/system/user')rows=db['/system/user']
 if(!rows&&prefix.endsWith('/simple'))rows=db[prefix.slice(0,-7)]
 if(!rows)return unsupported(path)
 if(action.includes('page')){const selected=filter(rows,p);const n=+(p.pageNo||1),size=+(p.pageSize||10);return clone({list:selected.slice((n-1)*size,n*size),total:selected.length})}
 if(action.includes('list')||action==='tree')return clone(filter(rows,p))
 if(action==='get'||action==='get-detail'||action.startsWith('get-by')){
  const row=rows.find(r=>String(r.id)===String(p.id||p.userId||p.projectId||p.employeeId||p.itemId||1))
  if(!row)throw new Error('记录已不存在，请刷新列表')
  if(prefix==='/trade/after-sale')return clone({...row,order:db['/trade/order'].find(r=>r.id===row.orderId),orderItem:db['/trade/order'].find(r=>r.id===row.orderId)?.items[0]})
  return clone(row)
 }
 return unsupported(path)
}
function enrich(prefix:string,input:Row){
 const r={...input}
 for(const [field,resource,target] of [['customerId','/erp/customer','customerName'],['supplierId','/erp/supplier','supplierName'],['warehouseId','/wms/warehouse','warehouseName'],['merchantId','/wms/merchant','merchantName'],['productId','/mes/md/item','productName'],['itemId','/mes/md/item','itemName'],['deptId','/system/dept','deptName']] as string[][]){
  const linked=db[resource]?.find(x=>x.id===r[field]);if(linked)r[target]=linked.name
 }
 if(prefix.startsWith('/erp/')&&Array.isArray(r.items)){
  r.items=r.items.map((line:Row)=>{const product=db['/erp/product']?.find(x=>x.id===line.productId);const count=+(line.count||0),price=+(line.productPrice||0);return {...line,productName:product?.name||line.productName,productUnitName:product?.unitName||'件',taxPrice:+(price*count*+(line.taxPercent||0)/100).toFixed(2),totalPrice:+(price*count*(1+ +(line.taxPercent||0)/100)).toFixed(2)}})
  r.totalCount=r.items.reduce((s:number,x:Row)=>s+x.count,0);r.totalProductPrice=r.items.reduce((s:number,x:Row)=>s+x.totalPrice,0);r.discountPrice=+(r.totalProductPrice*+(r.discountPercent||0)/100).toFixed(2);r.totalPrice=r.totalProductPrice-r.discountPrice+ +(r.otherPrice||0)
 }
 if(prefix.startsWith('/wms/')&&Array.isArray(r.details)){r.totalQuantity=r.details.reduce((s:number,x:Row)=>s+ +(x.quantity||0),0);r.totalPrice=r.details.reduce((s:number,x:Row)=>s+ +(x.quantity||0)* +(x.price||0),0)}
 return r
}
async function write(method:string,o:Options){
 const {path,prefix,action,params}=parse(o);const data={...params,...o.data}
 requests.push({method,path,data:clone(data)})
 if(prefix==='/mes/pro/workrecord'&&['clock-in','clock-out'].includes(action)){
  const ws=db['/mes/md-workstation']?.find(r=>r.id===+data.workstationId)
  if(action==='clock-in'&&!ws)throw new Error('请选择工作站')
  commit('/demo/workrecord',action==='clock-out'?[]:[{userId:1,userNickname:'林晓',workstationId:ws!.id,workstationCode:ws!.code,workstationName:ws!.name,type:1,clockInTime:Date.now()}]);return true
 }
 const rows=db[prefix];if(!rows)return unsupported(path)
 if(method==='POST'&&action==='create'){
  const id=Math.max(0,...rows.map(r=>+r.id))+1
  const defaultStatus=/^\/erp\/(sale-|purchase-|finance-)/.test(prefix)?10:0
  const r=enrich(prefix,{createTime:Date.now(),creator:'1',creatorName:'林晓',...data,status:data.status??defaultStatus,id})
  if(!r.no&&('no' in (rows[0]||{})))r.no=prefix.split('/').pop()!.toUpperCase()+String(Date.now()).slice(-9)
  commit(prefix,[r,...rows]);journal.push({path,id,action});return id
 }
 const ids=String(data.ids??data.id??data.employeeId??'').split(',').map(Number)
 const index=rows.findIndex(r=>ids.includes(+r.id));if(index<0)throw new Error('请选择有效记录')
 const r=clone(rows[index]);const next=clone(rows)
 if(method==='DELETE'){
  if((prefix.startsWith('/erp/')&&r.status===20)||(prefix.startsWith('/wms/')&&r.status===4))throw new Error('已完成的单据不能删除')
  commit(prefix,rows.filter(r=>!ids.includes(+r.id)));return true
 }
 if(action==='update'){
  if((prefix.startsWith('/erp/')&&r.status===20)||(prefix.startsWith('/wms/')&&r.status===4))throw new Error('请先撤销审核，或使用未完成单据')
  next[index]=enrich(prefix,{...r,...data,updateTime:Date.now()})
 }else if(action==='update-status'){
  if(prefix==='/pms/pm/work-item'){const status=db['/pms/pm/work-item-status'].find(s=>s.id===data.statusId);if(!status)throw new Error('状态无效');next[index]={...r,statusId:status.id,status:status.statusType,statusName:status.name}}
  else {if(!Number.isFinite(+data.status))throw new Error('状态无效');next[index]={...r,status:+data.status}}
 }
 else if(prefix==='/oa/supply-item'&&action==='stock-in'){if(!(data.quantity>0))throw new Error('入库数量须大于零');next[index]={...r,stockQuantity:r.stockQuantity+ +data.quantity}}
 else if(prefix==='/oa/supply-issue'&&['issue','return'].includes(action)){
  if(action==='issue'){if(r.status!==0)throw new Error('记录已发放');if(!(data.issuedQuantity>0)||data.issuedQuantity>r.applyQuantity)throw new Error('发放数量超出申请范围');next[index]={...r,...data,status:1,issueTime:Date.now(),issueUserName:'林晓'}}
  else {if(!(data.quantity>0)||data.quantity>r.issuedQuantity-r.returnedQuantity)throw new Error('归还数量超出范围');next[index]={...r,returnedQuantity:r.returnedQuantity+ +data.quantity,status:2}}
 }
 else if(prefix==='/trade/order'&&action==='update-remark')next[index]={...r,remark:data.remark}
 else if(prefix==='/trade/order'&&action==='delivery'){if(r.status!==10)throw new Error('仅待发货订单可以发货');next[index]={...r,status:20,deliveryTime:Date.now(),logisticsId:data.logisticsId,logisticsNo:data.logisticsNo}}
 else if(prefix.startsWith('/wms/')&&(action==='complete'||action==='cancel')){
  if(action==='complete'&&/\/(movement|check)-order$/.test(prefix))return unsupported(path)
  if(r.status!==0)throw new Error('仅草稿单据可以完成或作废，不能重复执行')
  next[index]={...r,status:action==='complete'?4:5}
  if(action==='complete'&&/\/(receipt|shipment)-order$/.test(prefix)){
   const inventory=clone(db['/wms/inventory']||[]);const sign=prefix.includes('receipt')?1:-1
   for(const line of r.details||[]){const inv=inventory.find(x=>x.itemId===line.itemId&&x.warehouseId===r.warehouseId);if(!inv)throw new Error('本地演示库存缺少该商品与仓库');if(inv.quantity+sign*line.quantity<0)throw new Error('库存不足');inv.quantity+=sign*line.quantity;inv.availableQuantity=inv.quantity}
   // Persist inventory and document together to avoid partial browser storage updates.
   const saved={...changes,'/wms/inventory':inventory,[prefix]:next};localStorage.setItem(KEY,JSON.stringify(saved));changes=saved;db['/wms/inventory']=inventory;db[prefix]=next;journal.push({path,id:r.id,action});return true
  }
 }else if(prefix==='/mes/pro/work-order'&&['confirm','finish','cancel'].includes(action)){
  if(action==='confirm'?r.status!==0:r.status!==1)throw new Error('当前工单状态不允许此操作')
  const target={confirm:1,finish:2,cancel:3}[action]!;next[index]={...r,status:target}
 }else if(['archive','recycle','restore'].includes(action)&&prefix.startsWith('/pms/'))next[index]={...r,status:{archive:2,recycle:3,restore:1}[action]}
 else if(action==='update-follow-up-status'||action==='update-deal-status'||action==='update-lock-status')next[index]={...r,...data}
 else return unsupported(path)
 commit(prefix,next);journal.push({path,id:r.id,action});return true
}
const request={
 get, post:(o:Options)=>write('POST',o),put:(o:Options)=>write('PUT',o),delete:(o:Options)=>write('DELETE',o),
 postOriginal:async(o:Options)=>({data:await write('POST',o)}),
 download:async(o:Options)=>{
  const {prefix,params}=parse(o);const rows=filter(db[prefix]||[],params)
  const keys=Object.keys(rows[0]||{}).filter(k=>!rows.some(r=>r[k]&&typeof r[k]==='object'))
  const escape=(v:any)=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const table=[keys,...rows.map(r=>keys.map(k=>r[k]))].map(row=>'<Row>'+row.map(v=>'<Cell><Data ss:Type="String">'+escape(v)+'</Data></Cell>').join('')+'</Row>').join('')
  return new Blob(['<?xml version="1.0" encoding="UTF-8"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="演示数据"><Table>'+table+'</Table></Worksheet></Workbook>'],{type:'application/vnd.ms-excel'})
 },upload:async(o:Options)=>{
  const file=o.data instanceof FormData?o.data.get('file'):o.data?.file
  if(!(file instanceof File))throw new Error('请选择文件')
  if(file.size>2*1024*1024)throw new Error('本地演示附件最大 2 MB')
  const dataUrl=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(file)})
  return {data:dataUrl,code:0}
 },
 cancelRequest:()=>{},cancelAllRequest:()=>{}
}
export default request
