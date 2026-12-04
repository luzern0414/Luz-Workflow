/* Offline business ledger. Synthetic fixtures, atomic local writes, no server I/O. */
'use strict';
function createBusinessStore(seed, storage) {
 const workflowFactory=typeof createWorkflowEngine==='function'?createWorkflowEngine:typeof require==='function'?require('./workspace-flows.js').createWorkflowEngine:null;
 const key='luz-business-workspace-v1';
 const clone=value=>JSON.parse(JSON.stringify(value));
 let db={version:1,revision:0,tables:clone(seed.tables),events:[]};
 let loadError='';
 function valid(value){return value?.version===1&&Number.isInteger(value.revision)&&value.tables&&Object.keys(seed.tables).every(k=>Array.isArray(value.tables[k]))&&Array.isArray(value.events);}
 try { const raw=storage.getItem(key);if(raw){const saved=JSON.parse(raw);if(!valid(saved))throw Error('账套格式不正确');db=saved;} }
 catch(error){loadError='本地账套读取失败，当前仅显示初始账套。请导出当前浏览器数据后再处理存储。';}
 function all(table){return clone(db.tables[table]||[]);}
 function get(table,id){return all(table).find(r=>r.id===id);}
 function refresh(){const raw=storage.getItem(key);if(!raw)return;const saved=JSON.parse(raw);if(!valid(saved))throw Error('本地账套格式不正确');db=saved;loadError='';}
 function nextId(t,prefix){let n=t.length+1;while(t.some(r=>r.id===`${prefix}-261127-${String(n).padStart(2,'0')}`))n++;return `${prefix}-261127-${String(n).padStart(2,'0')}`;}
 const integer=(v,label,min=1)=>{const n=Number(v);if(!Number.isSafeInteger(n)||n<min)throw Error(label+'须为不小于 '+min+' 的整数');return n;};
 const money=(v,label)=>{const str=String(v).trim();if(!/^\d+(\.\d{1,2})?$/.test(str))throw Error(label+'须为有效金额，最多两位小数');const n=Math.round(Number(str)*100);if(!Number.isSafeInteger(n)||n<=0||n>100000000000)throw Error(label+'超出有效范围');return n;};
 function required(value,label){const result=String(value??'').trim();if(!result)throw Error('请填写'+label);if(result.length>500)throw Error(label+'内容过长');return result;}
 function date(value){const s=required(value,'交货日期');if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s)throw Error('交货日期格式为 YYYY-MM-DD');return s;}
 const avail=(data,code)=>data.tables.inventory.filter(r=>r.product===code&&r.status==='可用').reduce((sum,r)=>sum+r.qty-r.reserved,0);
 function consume(data,code,qty){
  if(avail(data,code)<qty)throw Error(code+' 可用库存不足');
  let remaining=qty;
  for(const stock of data.tables.inventory.filter(r=>r.product===code&&r.status==='可用').sort((a,b)=>a.date.localeCompare(b.date))){
   const take=Math.min(remaining,stock.qty-stock.reserved);stock.qty-=take;stock.version++;remaining-=take;if(!remaining)break;
  }
 }
 function add(data,table,prefix,values){const row={id:nextId(data.tables[table],prefix),date:seed.asOf,owner:'陈颖',version:0,notes:'',...values};data.tables[table].unshift(row);return row;}
 function update(row,values){Object.assign(row,values);row.version=(row.version||0)+1;}
 const flows=workflowFactory({seed,all,get,add,update,integer,money,required,date,consume});
 function actions(table,r){
  if(!r)return [];
  const flowActions=flows.actions(table,r);if(flowActions)return flowActions;
  if(table==='works')return r.status==='未开工'?[{id:'start',label:'确认开工'}]:r.status==='生产中'&&r.completed<r.qty?[{id:'report',label:'登记报工',form:true}]:[];
  if(table==='requests'&&r.status==='待发料')return [{id:'issue',label:'确认发料'}];
  if(table==='inspections')return ['待检验','待复检'].includes(r.status)?[{id:'inspect',label:'录入检验结果',form:true}]:r.status==='不合格'?[{id:'recheck',label:'提交复检'}]:[];
  if(table==='inbound'&&r.status==='待上架')return [{id:'shelve',label:'确认上架',form:true}];
  if(table==='shipments')return r.status==='待发运'?[{id:'ship',label:'确认发运',form:true}]:r.status==='已发运'?[{id:'acknowledge',label:'登记签收',form:true}]:[];
  if(table==='invoices'&&r.balance>0)return [{id:'receive',label:'登记收款',form:true}];
  return [];
 }
 function transaction(table,id,expected,fn,description,meta={}){
  if(loadError)throw Error(loadError);
  let disk;
  try{disk=storage.getItem(key);}catch(error){throw Error('无法读取本地存储，请检查浏览器存储权限');}
  if(disk){let actual;try{actual=JSON.parse(disk);}catch(error){throw Error('本地账套读取失败，未提交任何更改');}if(!valid(actual))throw Error('本地账套格式不正确');if(actual.revision!==db.revision){db=actual;throw Error('账套已在其他窗口更新，请刷新列表后重试');}}
  else if(db.revision>0)throw Error('本地账套已在其他窗口移除，请重新打开页面');
  const draft=clone(db),row=id?draft.tables[table].find(r=>r.id===id):null;
  if(id&&(!row||row.version!==expected))throw Error('单据已发生变化，请刷新列表后重试');
  const previousStatus=row?.status||'',result=fn(draft,row);
  draft.revision++;draft.events.unshift({id:'EV-'+draft.revision,table,record:result?.id||id,description,at:new Date().toLocaleString('zh-CN',{hour12:false,timeZone:'Asia/Shanghai'}),owner:meta.owner||'陈颖',note:meta.note||'',from:previousStatus,to:(result||row)?.status||''});
  try{storage.setItem(key,JSON.stringify(draft));}catch(error){throw Error('本地保存失败，单据未提交；请检查存储空间或浏览器权限');}
  db=draft;return clone(result||row);
 }
 function save(table,id,values,expected,submitNow=false){
  if(!['sales','purchases'].includes(table))return transaction(table,id,expected,(d,r)=>flows.save(d,table,r,values,submitNow),submitNow?'填写并提交审核':id?'修改记录':'新建记录',{owner:values.owner,note:values.reason||values.notes});
  return transaction(table,id,expected,(d,r)=>{
   if(r&&!['草稿','已退回'].includes(r.status))throw Error('审核中或已审核单据不可修改，请先撤回');
   const p=d.tables.products.find(x=>x.id===values.product);if(!p)throw Error('请选择有效物料');
   const qty=integer(values.qty,'数量'),price=money(values.price,'单价')/100;
   if(qty>1000000)throw Error('单据数量不能大于 1000000');
   const amountCents=qty*Math.round(price*100);if(!Number.isSafeInteger(amountCents)||amountCents>100000000000)throw Error('单据总额超出有效范围');
   const common={product:p.id,item:p.name,spec:p.spec,qty,price,amount:amountCents/100,delivery:date(values.delivery),owner:required(values.owner,'经办人'),notes:String(values.notes||'').trim()};
   if(table==='sales')Object.assign(common,{customer:required(values.customer,'客户名称'),address:required(values.address,'收货地址')});
   else common.supplier=required(values.supplier,'供应商');
   if(r)update(r,common);else r=add(d,table,table==='sales'?'SO':'PO',{...common,status:'草稿',shipped:0,received:0,paid:0});
   if(submitNow)flows.submit(d,table,r);return r;
  },submitNow?'填写并提交审核':id?'修改单据':'新建单据',{owner:values.owner,note:values.notes});
 }
 function execute(table,id,action,values={},expected){
  const current=get(table,id);
  if(!current||!actions(table,current).some(a=>a.id===action&&a.id!=='edit'))throw Error('当前单据状态不支持该操作');
  return transaction(table,id,expected,(d,r)=>{
   const handled=flows.execute(d,table,r,action,values);if(handled)return handled===true?undefined:handled;
   if(action==='release'){
    if(d.tables.works.some(w=>w.sales===id))throw Error('销售订单已存在生产工单');
    const w=add(d,'works','MO',{sales:id,product:r.product,item:r.item,qty:r.qty,completed:0,station:'装配一线',bom:'BOM-'+r.product.replace('FG-','')+'-A3',delivery:r.delivery,materialsReady:false,status:'未开工'});
    add(d,'plans','PL',{sales:id,product:r.product,item:r.item,qty:r.qty,start:seed.asOf,delivery:r.delivery,status:'已下达'});
    add(d,'requests','MR',{work:w.id,product:r.product,item:r.item,qty:r.qty,warehouse:'原料仓',station:w.station,status:'待发料'});
    update(r,{status:'生产中'});return;
   }
   if(action==='issue'){
    const bom=seed.bom[r.product];if(!bom)throw Error('该产品尚未配置物料清单');
    for(const [code,n] of Object.entries(bom))consume(d,code,n*r.qty);
    const work=d.tables.works.find(w=>w.id===r.work);if(!work)throw Error('关联生产工单不存在');
    update(work,{materialsReady:true});update(r,{status:'已发料'});return;
   }
   if(action==='start'){if(!r.materialsReady)throw Error('领料单尚未发料，请先在 WMS 完成发料');update(r,{status:'生产中'});return;}
   if(action==='report'){
    const qty=integer(values.qty,'报工数量');if(qty>r.qty-r.completed)throw Error('报工数量不能超过剩余 '+(r.qty-r.completed)+' 台');
    const hours=Number(values.hours);if(!Number.isFinite(hours)||hours<=0||hours>744)throw Error('实际工时须在 0 到 744 小时之间');
    const operator=required(values.owner,'操作员');
    const report=add(d,'reports','JC',{work:id,product:r.product,item:r.item,qty,station:r.station,hours,owner:operator,status:'已报工'});
    add(d,'inspections','QI',{type:'成品检验',reference:id,work:id,report:report.id,product:r.product,item:r.item,qty,sample:Math.min(qty,8),standard:'成品出厂检验规范',status:'待检验',result:'待检验',owner:'林晓'});
    update(r,{completed:r.completed+qty,status:r.completed+qty===r.qty?'完工待检':'生产中'});return;
   }
   if(action==='inspect'){
    if(!['合格','不合格'].includes(values.result))throw Error('请选择检验判定');
    const inspector=required(values.owner,'检验员'),note=required(values.notes,'检验记录');
    const sample=integer(values.sample,'抽样数量');if(sample>r.qty)throw Error('抽样数量不能超过送检数量');
    update(r,{status:values.result,result:values.result,owner:inspector,notes:note,sample});
    if(values.result==='合格'&&r.type==='成品检验'){
     if(d.tables.inbound.some(x=>x.inspection===id))throw Error('该检验单已生成入库单');
     add(d,'inbound','IN',{reference:r.work||r.reference,inspection:id,product:r.product,item:r.item,qty:r.qty,warehouse:'成品仓',bin:'FG-A-01',batch:'LOT-'+id.replace('QI-',''),type:'成品入库',status:'待上架'});
     const work=d.tables.works.find(w=>w.id===r.work);
     if(work&&work.completed===work.qty&&d.tables.inspections.filter(x=>x.work===work.id&&x.type==='成品检验').every(x=>x.status==='合格'))update(work,{status:'完工待入库'});
    }
    return;
   }
   if(action==='recheck'){update(r,{status:'待复检'});return;}
   if(action==='shelve'){
    if(values.bin){const bin=d.tables.bins.find(x=>x.bin===values.bin&&x.status==='启用');if(!bin)throw Error('请选择有效上架库位');r.bin=bin.bin;r.warehouse=bin.warehouse;}
    if(values.owner)r.owner=required(values.owner,'上架人');if(values.notes)r.notes=String(values.notes);
    const stock=d.tables.inventory.find(x=>x.product===r.product&&x.batch===r.batch&&x.bin===r.bin);
    const product=d.tables.products.find(x=>x.id===r.product);
    if(stock)update(stock,{qty:stock.qty+r.qty});else add(d,'inventory','STK',{product:r.product,item:r.item,spec:product?.spec||'',warehouse:r.warehouse,bin:r.bin,batch:r.batch,qty:r.qty,reserved:0,unit:product?.unit||'台',price:product?.price||0,status:'可用'});
    update(r,{status:'已上架'});
    const work=d.tables.works.find(w=>w.id===r.reference);
    if(work&&work.completed===work.qty&&d.tables.inbound.filter(x=>x.reference===work.id&&x.status==='已上架').reduce((s,x)=>s+x.qty,0)>=work.qty)update(work,{status:'已完工'});
    return;
   }
   if(action==='delivery'){
    const qty=integer(values.qty,'发货数量');
    const pending=d.tables.shipments.filter(x=>x.sales===id&&x.status==='待发运').reduce((n,x)=>n+x.qty,0);
    if(qty>r.qty-r.shipped-pending)throw Error('发货数量超过订单未分配数量 '+(r.qty-r.shipped-pending));
    const allocated=d.tables.shipments.filter(x=>x.product===r.product&&x.status==='待发运').reduce((n,x)=>n+x.qty,0);
    if(qty>avail(d,r.product)-allocated)throw Error('成品可用库存不足');
    add(d,'shipments','DN',{sales:id,customer:r.customer,product:r.product,item:r.item,qty,warehouse:'成品仓',carrier:required(values.carrier,'承运商'),tracking:required(values.tracking,'运单号'),address:r.address,status:'待发运'});return;
   }
   if(action==='ship'){
    if(values.carrier)r.carrier=required(values.carrier,'承运商');if(values.tracking)r.tracking=required(values.tracking,'运单号');
    const sale=d.tables.sales.find(x=>x.id===r.sales);if(!sale||r.qty>sale.qty-sale.shipped)throw Error('发运数量超过订单未发数量');
    consume(d,r.product,r.qty);update(r,{status:'已发运'});update(sale,{shipped:sale.shipped+r.qty,status:sale.shipped+r.qty===sale.qty?'已发货':'部分发货'});return;
   }
   if(action==='acknowledge'){
    const proof={};if(values.receiver)proof.receiver=required(values.receiver,'签收人');if(values.signedAt)proof.signedAt=date(values.signedAt);if(values.notes)proof.notes=String(values.notes);
    update(r,{status:'已签收',...proof});const sale=d.tables.sales.find(x=>x.id===r.sales);
    if(sale&&sale.shipped===sale.qty&&d.tables.shipments.filter(x=>x.sales===sale.id).every(x=>x.status==='已签收'))update(sale,{status:'已完成'});return;
   }
   if(action==='invoice'){
    add(d,'invoices','SINV',{sales:id,customer:r.customer,amount:r.amount,received:0,balance:r.amount,due:'2026-12-27',status:'待收款'});update(r,{});return;
   }
   if(action==='receive'){
    const cents=money(values.amount,'收款金额'),balance=Math.round(r.balance*100);if(cents>balance)throw Error('收款金额不能超过未收金额 '+r.balance.toFixed(2));
    const reference=required(values.reference,'银行流水号');if(d.tables.payments.some(x=>x.reference.toUpperCase()===reference.toUpperCase()))throw Error('该银行流水已登记，请核对流水号');
    add(d,'payments','PAY',{invoice:id,customer:r.customer,amount:cents/100,reference,account:required(values.account,'收款账户'),status:'已核销'});
    update(r,{received:(Math.round(r.received*100)+cents)/100,balance:(balance-cents)/100,status:balance===cents?'已结清':'部分收款'});
    const sale=d.tables.sales.find(x=>x.id===r.sales);if(sale)update(sale,{paid:(Math.round(sale.paid*100)+cents)/100});return;
   }
   throw Error('未知业务操作');
  },action==='review'?(values.decision==='reject'?'退回修改':current.status==='待财务复核'?'财务复核通过':'审批通过'):actions(table,current).find(a=>a.id===action).label,{owner:values.reviewer||values.owner||values.receiver||current.owner,note:values.opinion||values.notes||values.reason});
 }
 return {all,get,save,execute,actions,refresh,flow:flows,snapshot:()=>clone(db),error:()=>loadError,events:(table,id)=>clone(db.events.filter(e=>e.table===table&&e.record===id))};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createBusinessStore};
