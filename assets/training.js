'use strict';

function createWorkflowTraining(data, escapeHTML, featureAddress, onRecordChange) {
 const fixture=data.training;
 if(!fixture)return null;
 const sample=fixture.case;
 const orderQuantity=sample.quantity;
 const storageKey='luz-workflow-training-v1';
 const initialRun=fromOrder=>{
  const ready=!fromOrder;
  return {
   approved:ready,released:ready,dispatched:ready,requested:ready,issued:ready,signed:ready,started:ready,
   first:ready?'passed':'pending',reports:ready?[{...sample.sample_report}]:[],lots:[],shipped:0,closed:false,
   orderData:{customer:sample.customer,delivery:sample.delivery,address:'上海市示例路 100 号收货处',unit_price:4200},
   deliveries:[],receipts:[],payments:[],inspectionHistory:[],journal:[],drafts:{},revision:0,invoice:null,archive:null
  };
 };
 let state={mode:'execution',runs:{execution:initialRun(false),order:initialRun(true)}};
 try{
  const saved=JSON.parse(localStorage.getItem(storageKey)||sessionStorage.getItem(storageKey));
  if(saved?.runs?.execution&&saved?.runs?.order&&Object.hasOwn(saved.runs,saved.mode))state=saved;
 }catch{}
 for(const mode of ['order','execution'])state.runs[mode]={...initialRun(mode==='order'),...state.runs[mode]};
 let storageAvailable=true;
 const save=()=>{
  const payload=JSON.stringify(state);
  try{localStorage.setItem(storageKey,payload);storageAvailable=true;}catch{storageAvailable=false;}
  try{sessionStorage.setItem(storageKey,payload);}catch{}
 };
 const currentRun=()=>state.runs[state.mode];
 const sum=(items,field)=>items.reduce((total,item)=>total+item[field],0);
 const quantity=(value)=>value+' '+sample.unit;
 const money=value=>new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY'}).format(value);
 const when=()=>new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Shanghai'}).format(new Date());
 const lotNumber=(id,prefix)=>prefix+'-261127-'+String(id).padStart(2,'0');
 const inspectionStatus=status=>({pending:'待检验',passed:'已放行',hold:'待复检'})[status];
 const selected=new Map(), filters=new Map();
 const titles={
  'sales-02':'销售订单','finance-03':'销售应收与收款','production-01':'物料计划与工单下达','procurement-02':'采购订单',
  'finance-06':'工单成本','production-06':'工单成本','production-10':'工单派工','production-02':'生产任务',
  'production-03':'工单领料','production-04':'线边余料','production-05':'完工交检','production-08':'工艺版本',
  'warehouse-01':'采购收货','warehouse-02':'备料发料','warehouse-03':'发运出库','warehouse-04':'库存盘点',
  'warehouse-05':'库存移动','warehouse-06':'波次拣选','warehouse-07':'线边余料','warehouse-08':'成品入库',
  'quality-01':'来料检验','quality-02':'首件检验','quality-03':'成品终检','quality-04':'批次追溯'
 };
 let editing='', activeFeature, activePanel, orderAdapter;

 const simpleAction=(label,field,condition,need)=>({
  label,need,available:run=>condition(run)&&!run[field],commit:run=>{run[field]=true;}
 });
 const passed=(label,field,requested)=>({
  label,need:'待生成检验单',
  available:(run,lot)=>requested(run,lot)&&(lot||run)[field]!=='passed',
  commit:(run,lot)=>{(lot||run)[field]='passed';}
 });
 const held=(label,field,requested)=>({
  label,need:'待生成检验单',
  available:(run,lot)=>requested(run,lot)&&(lot||run)[field]!=='passed',
  commit:(run,lot)=>{(lot||run)[field]='hold';}
 });
 const assembled=run=>sum(run.reports,'qty');
 const stored=run=>sum(run.lots.filter(lot=>lot.shelved),'qty');
 const unsubmitted=run=>assembled(run)-sum(run.lots,'qty');
 const acknowledged=run=>sum(run.receipts,'qty');
 const paid=run=>sum(run.payments,'amountCents');
 const orderTotal=run=>Math.round(run.orderData.unit_price*100)*orderQuantity;
 const actions={
  approve:simpleAction('审核订单','approved',()=>true,''),
  release:simpleAction('审核并下达','released',run=>run.approved,'待销售订单审核'),
  dispatch:simpleAction('确认接单并派工','dispatched',run=>run.released,'待 ERP 下达工单'),
  request:simpleAction('提交领料申请','requested',run=>run.dispatched,'待 MES 派工'),
  issue:simpleAction('确认拣配发料','issued',run=>run.requested,'待接收领料申请'),
  sign:simpleAction('确认工位签收','signed',run=>run.issued,'待 WMS 发料'),
  start:simpleAction('登记开工','started',run=>run.signed,'待工位签收与齐套'),
  'first-pass':passed('首件放行','first',run=>run.started),
  'first-hold':held('登记不合格','first',run=>run.started),
  report:{
   label:'登记报工',need:'待首件放行',
   available:run=>run.first==='passed'&&assembled(run)<orderQuantity,
   fields:run=>[['qty','本次合格数量',1,orderQuantity-assembled(run)],['minutes','本次工时（分钟）',1,1440]],
   commit:(run,lot,fields)=>{run.reports.push({qty:fields.qty,minutes:fields.minutes,at:when()});}
  },
  finish:{
   label:'提交本批终检',need:'待合格报工',
   available:run=>unsubmitted(run)>0,
   fields:run=>[['qty','本批交检数量',1,unsubmitted(run)]],
   commit:(run,lot,fields)=>{
    run.lots.push({id:run.lots.length+1,qty:fields.qty,inspection:'pending',received:false,shelved:false,at:when()});
   }
  },
  'final-pass':passed('终检放行','inspection',(_,lot)=>Boolean(lot)),
  'final-hold':held('登记不合格','inspection',(_,lot)=>Boolean(lot)),
  receive:{
   label:'确认实收',need:'待 QMS 放行',
   available:(_,lot)=>lot?.inspection==='passed'&&!lot.received,
   commit:(_,lot)=>{lot.received=true;}
  },
  shelve:{
   label:'确认上架',need:'待仓库实收',
   available:(_,lot)=>lot?.received&&!lot.shelved,
   commit:(_,lot)=>{lot.shelved=true;}
  },
  ship:{
   label:'确认本次发运',need:'待合格可用库存',
   available:run=>stored(run)>run.shipped,
   commit:(run,lot,fields)=>{
    const qty=fields.qty||stored(run)-run.shipped;
    run.deliveries.push({id:run.deliveries.length+1,qty,carrier:fields.carrier||'示例物流',tracking:fields.tracking||lotNumber(run.deliveries.length+1,'WL'),at:when()});
    run.shipped+=qty;
   }
  },
  close:simpleAction('结转工单成本','closed',run=>stored(run)===orderQuantity,'待本工单全部入库'),
  acknowledge:{label:'登记客户签收',need:'待实际发运',available:run=>run.shipped>acknowledged(run),
   commit:(run,lot,fields)=>run.receipts.push({id:run.receipts.length+1,qty:fields.qty,receiver:fields.receiver,at:when()})},
  invoice:{label:'确认应收',need:'待全部交付签收',available:run=>acknowledged(run)===orderQuantity&&!run.invoice,
   commit:run=>{run.invoice={number:'AR-261127-01',amountCents:orderTotal(run),at:when()};}},
  pay:{label:'登记并核销收款',need:'待确认应收',available:run=>Boolean(run.invoice)&&paid(run)<run.invoice.amountCents,
   commit:(run,lot,fields)=>run.payments.push({number:lotNumber(run.payments.length+1,'PAY'),amountCents:Math.round(Number(fields.amount)*100),bank_reference:fields.bank_reference,at:when()})},
  archive:{label:'确认闭环归档',need:'待交付、成本和收款全部结清',available:run=>!run.archive&&run.closed&&acknowledged(run)===orderQuantity&&run.invoice&&paid(run)===run.invoice.amountCents,
   commit:(run,lot,fields)=>{run.archive={number:'ARC-261127-01',keeper:fields.keeper||'档案管理员',at:when()};}}
 };

 function metrics(run){return {produced:assembled(run),submitted:sum(run.lots,'qty'),stored:stored(run),shipped:run.shipped,acknowledged:acknowledged(run),paidCents:paid(run),totalCents:orderTotal(run),outstandingCents:run.invoice?run.invoice.amountCents-paid(run):0};}
 function execute(key,fields={},lotId,expectedRevision){
  const run=currentRun(),action=actions[key],lot=run.lots.find(item=>item.id===Number(lotId));
  if(expectedRevision!==undefined&&expectedRevision!==run.revision)return {ok:false,error:'单据已经更新，请重新打开当前步骤。'};
  if(run.archive)return {ok:false,error:'本次演练已归档，原始记录已封存。'};
  if(!action||!action.available(run,lot))return {ok:false,error:action?.need||'当前步骤不可提交。'};
  if(action.fields&&action.fields(run).some(([id,,min,max])=>!Number.isInteger(Number(fields[id]))||Number(fields[id])<min||Number(fields[id])>max))return {ok:false,error:'数量或工时超出可提交范围。'};
  const nonempty=id=>typeof fields[id]==='string'&&fields[id].trim().length>0;
  if(key==='approve'&&Object.keys(fields).length){
   const price=Number(fields.unit_price);
   if(!nonempty('customer')||!nonempty('address')||!/^\d{4}-\d{2}-\d{2}$/.test(fields.delivery)||Number.isNaN(Date.parse(fields.delivery))||!Number.isFinite(price)||price<=0||price>10000000||Math.abs(price*100-Math.round(price*100))>0.00001)return {ok:false,error:'请填写客户、收货地址、交期和最多两位小数的有效单价。'};
  }
  if(key==='ship'&&fields.qty!==undefined&&(!Number.isInteger(Number(fields.qty))||Number(fields.qty)<1||Number(fields.qty)>stored(run)-run.shipped))return {ok:false,error:'发运数量不能超过已上架的可用库存。'};
  if(key==='acknowledge'&&(!Number.isInteger(Number(fields.qty))||Number(fields.qty)<1||Number(fields.qty)>run.shipped-acknowledged(run)||!nonempty('receiver')))return {ok:false,error:'请核对签收人和实际发运未签收数量。'};
  if(key==='pay'){
   const amount=Number(fields.amount),cents=Math.round(amount*100);
   if(!Number.isFinite(amount)||cents<=0||Math.abs(amount*100-cents)>0.00001||cents>run.invoice.amountCents-paid(run)||!nonempty('bank_reference'))return {ok:false,error:'请填写有效流水号，收款金额最多两位小数且不能超过未收金额。'};
   if(run.payments.some(p=>p.bank_reference===fields.bank_reference.trim()))return {ok:false,error:'该银行流水已经登记，不能重复核销。'};
  }
  if((key==='sign'||key==='issue')&&fields.confirmedQty!==undefined&&Number(fields.confirmedQty)!==orderQuantity)return {ok:false,error:'本次需确认完整的 5 套物料；数量不符请先核对，不能直接确认。'};
  if(key==='receive'&&fields.confirmedQty!==undefined&&Number(fields.confirmedQty)!==lot.qty)return {ok:false,error:'实收数量与本批放行数量不符，请核对当前批次。'};
  const before=metrics(run),clean={...fields};
  for(const field of ['qty','minutes','unit_price','confirmedQty'])if(clean[field]!==undefined)clean[field]=Number(clean[field]);
  if(clean.bank_reference)clean.bank_reference=clean.bank_reference.trim();
  if(key==='approve'&&Object.keys(fields).length)run.orderData={...run.orderData,...clean};
  if(key==='release')run.planData=clean;
  if(key==='dispatch')run.assignment=clean;
  if(key==='shelve'&&clean.location)lot.location=clean.location;
  const previous=lot?.inspection||run.first;
  action.commit(run,lot,clean);
  if(/^(first|final)-(pass|hold)$/.test(key))run.inspectionHistory.push({target:lot?'final-'+lot.id:'first',previous,result:key.endsWith('hold')?'hold':'passed',reason:clean.note||'按演练项目登记',inspector:clean.inspector||'检验员',at:when()});
  run.revision++;
  const entry={id:run.revision,action:key,label:action.label,lot:lot?.id||null,fields:clean,before,after:metrics(run),at:when()};
  run.journal.push(entry);save();
  return {ok:true,entry};
 }

 function buildRecords(){
  const run=currentRun();
  const sample={...fixture.case,...run.orderData,station:run.assignment?.station||fixture.case.station};
  const docs=new Map();
  const done=assembled(run);
  const finished=stored(run);
  const batches=sum(run.lots,'qty');
  const totalMinutes=sum(run.reports,'minutes');
  const materialCost=sample.materials.reduce((total,item)=>total+item.unit_cost*done,0);
  const orderStatus=run.dispatched?'已派工':run.released?'待接单':'待下达';
  const productionStatus=done===orderQuantity?'报工完成':run.first==='hold'?'暂停 · 待复检':run.first==='passed'?'生产中':run.started?'待首件':'待开工';
  const build=(key,feature,number,object,status,actor,qty,options={})=>{
   docs.set(key,{key,feature,number,object,status,actor,qty,fields:[],input:[],output:[],actions:[],tables:[],...options});
  };
  const materials=[
   '物料编码','物料','来源批次','拣料库位','需求','发料','签收','实耗','工位余量','单位'
  ];
  const materialRows=sample.materials.map(item=>[
   item.code,item.name,item.lot,item.location,orderQuantity,run.issued?orderQuantity:0,
   run.signed?orderQuantity:0,done,run.signed?orderQuantity-done:0,item.unit
  ]);
  const materialTable={title:'工单用料',columns:materials,rows:materialRows};
  const reportTable={title:'工序报工记录',columns:['报工单','工序','合格数','工时（分钟）','记录时间'],rows:run.reports.map((r,index)=>[
   lotNumber(index+1,'RP'),sample.operation,r.qty,r.minutes,r.at.replace(/(\d{4})-(\d{2})-(\d{2})/g,'$1/$2/$3')
  ])};

  build('sales','sales-02',sample.sales,sample.product,run.approved?'已审核':'待审核','销售内勤',orderQuantity,{
   fields:[['客户',sample.customer],['物料',sample.sku],['需求数量',quantity(orderQuantity)],['约定交期',sample.delivery],['收货地址',sample.address],['订单金额',money(orderTotal(run)/100)]],
   output:['plan','shipment','invoice'],actions:run.approved?[]:['approve']
  });
  build('plan','production-01',sample.plan,sample.product,run.released?'已下达':run.approved?'待评审':'待需求','生产计划员',orderQuantity,{
   fields:[['需求单',sample.sales],['BOM',sample.bom],['计划量',quantity(orderQuantity)],['工单',sample.order]],
   input:['sales','routing'],output:['work','purchase'],actions:run.released?[]:['release'],tables:[materialTable]
  });
  build('purchase','procurement-02',sample.purchase,'装配外购件','已收货','采购员',orderQuantity,{
   fields:[['供应商','供应商 A'],['需求单',sample.plan],['用途','整机装配'],['到货批次',sample.materials[1].lot]],
   input:['plan'],output:['purchase-receipt'],tables:[materialTable]
  });
  build('purchase-receipt','warehouse-01','GR-261126-01','装配外购件','已上架','仓库收货员',orderQuantity,{
   fields:[['采购单',sample.purchase],['收货区','RM-IN'],['检验单','IQC-261126-01'],['库存状态','合格可用']],
   input:['purchase','incoming-inspection'],output:['issue'],tables:[materialTable]
  });
  build('incoming-inspection','quality-01','IQC-261126-01','装配外购件','已放行','来料检验员',orderQuantity,{
   fields:[['送检来源','GR-261126-01'],['检验项目','标识、外观、型号'],['判定','合格'],['批准数量',quantity(orderQuantity)]],
   input:['purchase'],output:['purchase-receipt'],tables:[materialTable]
  });
  build('routing','production-08',sample.route,sample.product,'已生效','工艺工程师',orderQuantity,{
   fields:[['工艺版本','A.3'],['用料版本',sample.bom],['有效工位',sample.station],['使用工单',sample.order]],
   output:['plan','work'],tables:[{title:'工序路线',columns:['工序','岗位','工位','质量关口'],rows:[
    [sample.operation,'装配操作员',sample.station,'首件及过程检验'],['OP20 · 终检','成品检验员','QA-01','终检放行']
   ]}]
  });
  build('work','production-10',sample.order,sample.product,orderStatus,'装配班组长',orderQuantity,{
   fields:[['来源订单',sample.sales],['工序',sample.operation],['指派工位',sample.station],['生产交期',sample.delivery],['已报工',quantity(done)],['待完成',quantity(orderQuantity-done)]],
   input:['plan','routing'],output:['request','execution'],actions:run.dispatched?[]:['dispatch']
  });
  build('request','production-03',sample.request,sample.operation,run.requested?'已提交':'待申请','装配班组长',orderQuantity,{
   fields:[['工单',sample.order],['申请工位',sample.station],['BOM',sample.bom],['需求套数',orderQuantity]],
   input:['work'],output:['issue'],actions:run.requested?[]:['request'],tables:[materialTable]
  });
  build('issue','warehouse-02',sample.issue,sample.operation,run.issued?'已发料':run.requested?'待拣配':'待申请','拣料员／仓库复核员',run.issued?orderQuantity:0,{
   fields:[['申请单',sample.request],['物料仓','RM · 原料库'],['交货点',sample.station],['调拨确认',run.issued?'已过账':'待确认']],
   input:['request','purchase-receipt'],output:['signoff'],actions:run.issued?[]:['issue'],tables:[materialTable]
  });
  build('signoff','production-03',sample.signoff,sample.station,run.signed?'已签收':'待签收','线边收料员',run.signed?orderQuantity:0,{
   fields:[['发料单',sample.issue],['工单',sample.order],['接收套数',run.signed?orderQuantity:0],['未耗套数',run.signed?orderQuantity-done:0]],
   input:['issue'],output:['execution'],actions:run.signed?[]:['sign'],tables:[materialTable]
  });
  build('line-balance','production-04','WB-261127-01',sample.station,run.closed?'已清尾':run.signed?'线边暂存':'待发料','线边收料员／仓库退料员',run.signed?orderQuantity-done:0,{
   fields:[['工单',sample.order],['签收套数',run.signed?orderQuantity:0],['已耗套数',done],['余料套数',run.signed?orderQuantity-done:0]],
   input:['signoff','execution'],output:['cost'],tables:[materialTable]
  });
  build('execution','production-02',sample.order,sample.operation,productionStatus,'装配操作员',done,{
   columns:['工单号','工序','工位','计划','合格','待完成','状态','经办'],
   values:[sample.order,sample.operation,sample.station,orderQuantity,done,orderQuantity-done,productionStatus,'装配操作员'],
   fields:[['物料',sample.sku+' · '+sample.product],['销售订单',sample.sales],['工艺版本',sample.route],['物料清单',sample.bom],['累计工时',totalMinutes+' 分钟'],['首件结果',run.started?inspectionStatus(run.first):'待建单']],
   input:['work','signoff','first'],output:['completion','cost','line-balance'],
   actions:!run.started?['start']:done<orderQuantity?['report']:[],tables:[reportTable,materialTable]
  });
  build('first','quality-02',sample.first,sample.operation,run.started?inspectionStatus(run.first):'待开工','首件检验员',run.started?1:0,{
   fields:[['工单',sample.order],['工序',sample.operation],['检验项','通电／型号／外观'],['样本',run.started?'1 台':'待送检'],['判定',run.first==='hold'?'不合格':run.first==='passed'?'合格':'待录入']],
   input:['execution'],output:['execution'],actions:run.first==='passed'?[]:run.first==='hold'?['first-pass']:['first-pass','first-hold']
  });
  build('completion','production-05','FG-261127',sample.product,batches===orderQuantity?'已全部交检':batches?'部分交检':'待交检','装配班组长',batches,{
   fields:[['工单',sample.order],['合格报工',quantity(done)],['已交检',quantity(batches)],['待交检',quantity(unsubmitted(run))]],
   input:['execution'],output:run.lots.length?run.lots.map(lot=>'final-'+lot.id):['final-pending'],
   actions:batches===orderQuantity?[]:['finish'],tables:[reportTable]
  });
  if(!run.lots.length){
   build('final-pending','quality-03','—',sample.product,'待交检','成品检验员',0,{input:['completion']});
   build('inbound-pending','warehouse-08','—',sample.product,'待放行','成品收货员',0,{input:['final-pending']});
  }
  for(const lot of run.lots){
   const batch=lotNumber(lot.id,'FG');
   const finish='finish-'+lot.id, final='final-'+lot.id, inbound='inbound-'+lot.id;
   const detail=[['工单',sample.order],['成品批次',batch],['数量',quantity(lot.qty)],['交检时间',lot.at]];
   build(finish,'production-05',batch,sample.product,inspectionStatus(lot.inspection),'装配班组长',lot.qty,{
    lot:lot.id,fields:detail,input:['execution'],output:[final]
   });
   build(final,'quality-03',lotNumber(lot.id,'FQC'),sample.product,inspectionStatus(lot.inspection),'成品检验员',lot.qty,{
    lot:lot.id,fields:[...detail,['样本','1 台'],['检验项目','通电、序列号、包装']],input:[finish],output:[inbound],
    actions:lot.inspection==='passed'?[]:lot.inspection==='hold'?['final-pass']:['final-pass','final-hold']
   });
   build(inbound,'warehouse-08',lotNumber(lot.id,'GR'),sample.product,lot.shelved?'已上架':lot.received?'待上架':lot.inspection==='passed'?'待收货':'待放行','成品收货员／上架员',lot.received?lot.qty:0,{
    lot:lot.id,fields:[...detail,['实收数量',quantity(lot.received?lot.qty:0)],['上架库位',lot.location||sample.location],['已上架数量',quantity(lot.shelved?lot.qty:0)]],
    input:[final,finish],output:['shipment','cost','count'],actions:lot.shelved?[]:[lot.received?'shelve':'receive']
   });
  }
  build('shipment','warehouse-03',sample.shipment,sample.product,run.shipped===orderQuantity?'已发运':run.shipped?'部分发运':'待发运','发运复核员',run.shipped,{
   fields:[['销售订单',sample.sales],['收货方',sample.customer],['待发数量',quantity(orderQuantity-run.shipped)],['可拣数量',quantity(finished-run.shipped)],['实发数量',quantity(run.shipped)]],
   input:['sales',...run.lots.map(lot=>'inbound-'+lot.id)],output:['trace','acknowledgement'],
   actions:run.shipped===orderQuantity?[]:['ship'],tables:[{title:'逐次发运记录',columns:['发运批次','数量','承运方','物流单号','发运时间'],rows:run.deliveries.map(d=>[d.id,d.qty,d.carrier,d.tracking,d.at])}]
  });
  build('count','warehouse-04','CC-261127-01',sample.sku,'待盘点','盘点员',finished-run.shipped,{
   fields:[['库位',sample.location],['在库数量',quantity(finished-run.shipped)],['实盘数量','—'],['差异','—']],
   input:run.lots.map(lot=>'inbound-'+lot.id)
  });
  build('move','warehouse-05','MV-261127-01',sample.sku,'待审核','库存管理员',finished-run.shipped,{
   fields:[['源库位',sample.location],['目标库位','FG-A-02'],['可移数量',quantity(finished-run.shipped)],['确认数量','—']],
   input:['count'],output:['count']
  });
  build('wave','warehouse-06','WV-261127-01',sample.sku,finished>run.shipped?'待拣货':'待可用库存','仓库调度员',orderQuantity-run.shipped,{
   fields:[['出库单',sample.shipment],['需求数量',quantity(orderQuantity-run.shipped)],['可分配库存',quantity(finished-run.shipped)],['短缺',quantity(orderQuantity-finished)]],
   input:['shipment'],output:['shipment']
  });
  build('trace','quality-04','TR-261127-01',sample.sku,run.first==='hold'||run.lots.some(l=>l.inspection==='hold')?'待处置':'可追溯','质量工程师',done,{
   fields:[['来源工单',sample.order],['投入批次',sample.materials.map(item=>item.lot).join(' · ')],['成品批次',run.lots.map(lot=>lotNumber(lot.id,'FG')).join(' · ')||'—'],['发运单',run.shipped?sample.shipment:'—']],
   input:['purchase-receipt','execution',...run.lots.flatMap(lot=>['final-'+lot.id,'inbound-'+lot.id])],output:['shipment'],tables:[materialTable]
  });
  const labor=totalMinutes*sample.hourly_rate/60;
  build('cost','finance-06',sample.cost,sample.product,run.closed?'已结转':'待结转','成本会计',finished,{
   fields:[['工单',sample.order],['本次入库',quantity(finished)],['材料实耗',money(materialCost)],['直接人工',money(labor)],['合计',money(materialCost+labor)],['单位成本',run.closed?money((materialCost+labor)/finished):'—']],
   input:['execution',...run.lots.map(lot=>'inbound-'+lot.id)],actions:run.closed?[]:['close']
  });
  build('acknowledgement','warehouse-03','POD-261127-01',sample.customer,acknowledged(run)===orderQuantity?'全部签收':acknowledged(run)?'部分签收':'待客户签收','交付跟单员',acknowledged(run),{
   fields:[['实发数量',quantity(run.shipped)],['客户签收',quantity(acknowledged(run))],['待签收',quantity(run.shipped-acknowledged(run))]],input:['shipment'],output:['invoice'],
   tables:[{title:'客户签收回执',columns:['回执','数量','签收人','时间'],rows:run.receipts.map(r=>[r.id,r.qty,r.receiver,r.at])}]
  });
  build('invoice','finance-03','AR-261127-01',sample.customer,!run.invoice?'待确认应收':paid(run)===run.invoice.amountCents?'已结清':paid(run)?'部分收款':'待收款','应收会计',orderQuantity,{
   fields:[['销售订单',sample.sales],['应收金额',run.invoice?money(run.invoice.amountCents/100):'待确认'],['已收金额',money(paid(run)/100)],['未收金额',run.invoice?money((run.invoice.amountCents-paid(run))/100):'待确认'],['凭证说明','演示应收单，不代表税务发票']],input:['sales','acknowledgement'],output:['payment','archive']
  });
  build('payment','finance-03','PAY-261127',sample.customer,run.payments.length?'已登记':'待收款','出纳／应收会计',run.payments.length,{
   fields:[['核销应收单','AR-261127-01'],['已收金额',money(paid(run)/100)]],input:['invoice'],output:['archive'],
   tables:[{title:'收款核销明细',columns:['收款单','银行流水','核销金额','登记时间'],rows:run.payments.map(p=>[p.number,p.bank_reference,money(p.amountCents/100),p.at])}]
  });
  build('archive','sales-02','ARC-261127-01',sample.sales,run.archive?'已归档':'待结清','档案管理员',orderQuantity,{
   fields:[['归档时间',run.archive?.at||'—'],['归档人',run.archive?.keeper||'—'],['交付数量',quantity(acknowledged(run))],['成本结转',run.closed?'已完成':'待完成'],['收款金额',money(paid(run)/100)]],input:['sales','acknowledgement','invoice','payment','cost','trace']
  });
  // Manual form values remain readable in the same business records and exports.
  const extraFields={
   sales:[['approve','unit_price','订单单价']],
   plan:[['release','planned_date','计划开工日'],['release','planner','计划员']],
   work:[['dispatch','operator','操作员']],
   request:[['request','requester','申请人']],
   issue:[['issue','picker','发料复核人']],
   signoff:[['sign','recipient','收料人']],
   execution:[['start','operator','开工操作员']],
   cost:[['close','accountant','成本会计']],
   invoice:[['invoice','issuer','应收会计']]
  };
  for(const [key,fields] of Object.entries(extraFields))for(const [action,field,label] of fields){
   const entry=[...run.journal].reverse().find(e=>e.action===action&&e.fields[field]!==undefined);
   if(entry)docs.get(key).fields.push([label,field==='unit_price'?money(entry.fields[field]):entry.fields[field]]);
  }
  for(const doc of docs.values())if(doc.key==='first'||doc.key.startsWith('final-')){
   const entries=run.inspectionHistory.filter(h=>h.target===doc.key);
   if(entries.length)doc.tables.push({title:'检验与复检记录',columns:['时间','判定','检验员','检验记录'],rows:entries.map(h=>[h.at,h.result==='hold'?'不合格':'合格',h.inspector,h.reason])});
  }
  return docs;
 }

 function recordsFor(ft,docs){
  const configured=fixture.workspaces[ft.id];
  if(configured){
   const expand={
    'finish-lots':'finish-','inspection-lots':'final-','inbound-lots':'inbound-'
   };
   return configured.flatMap(key=>expand[key]
    ? [...docs.values()].filter(doc=>doc.key.startsWith(expand[key]))
    : [docs.get(key)]);
  }
  const process=data.flows.find(flow=>flow.id===ft.flow);
  return ft.work.own_node_ids.map(id=>{
   const n=process.nodes.find(node=>node.id===id);
   return {
    key:n.id,number:n.id,object:n.title,status:'',actor:n.role,actions:[],input:[],output:[],
    columns:['节点编号','作业','办理位置','经办'],
    values:[n.id,n.title,n.system,n.role],
    fields:[['接入数据',n.inputs],['输出与去向',n.destination],['完成凭证',n.evidence]],
    tables:[{title:'岗位操作',columns:['办理岗位','操作'],rows:n.manual.map(action=>[n.role,action])}]
   };
  });
 }
 const standardColumns=['单据号','业务对象','数量','状态','经办'];
 const fixedColumns=new Set(['工单号','单据号','节点编号','报工单','物料编码','来源批次','拣料库位','方向','系统','类型','数量','状态','计划','合格','待完成','需求','发料','签收','实耗','工位余量','单位','合格数','工时（分钟）','记录时间']);
 const cellClass=header=>fixedColumns.has(header)?'fixed-value':'';
 const rowValues=doc=>doc.values||[doc.number,doc.object,doc.qty,doc.status,doc.actor];
 const statusMarkup=value=>{
  const tone=/复检|暂停|处置/.test(value)?'alert':/^(已|报工完成)/.test(value)?'done':/生产中|部分/.test(value)?'active':'neutral';
  return `<span class="record-status" data-tone="${tone}">${escapeHTML(value)}</span>`;
 };
 function table(title,headers,body,extra=''){
  return `<div class="table-scroll record-table ${extra}" tabindex="0" role="region" aria-label="${escapeHTML(title)}">
   <table><caption class="sr-only">${escapeHTML(title)}</caption>
   <thead><tr>${headers.map(label=>`<th scope="col">${escapeHTML(label)}</th>`).join('')}</tr></thead>
   <tbody>${body||`<tr><td colspan="${headers.length}">暂无记录</td></tr>`}</tbody></table></div>`;
 }
 function miniTable({title,columns,rows}){
  return `<section class="record-section"><h3>${escapeHTML(title)}</h3>${table(title,columns,rows.map(row=>`<tr>${row.map((value,index)=>index===0?`<th scope="row" class="${cellClass(columns[index])}">${escapeHTML(value)}</th>`:`<td class="${cellClass(columns[index])}">${escapeHTML(value)}</td>`).join('')}</tr>`).join(''),'small-table')}</section>`;
 }
 function link(doc,label=doc.number,area){
  const ft=data.features.find(feature=>feature.id===doc.feature);
  const href=featureAddress(ft,ft.work.own_node_ids[0],'functions')+'&record='+encodeURIComponent(doc.key);
  return `<a id="training-link-${area}-${doc.key}" href="${escapeHTML(href)}" data-feature="${ft.id}" data-record="${doc.key}">${escapeHTML(label)}</a>`;
 }
 function connections(ft,doc,docs,area){
  if(!fixture.workspaces[ft.id]){
   const edges=data.function_handoffs.filter(edge=>edge.to_feature===ft.id||edge.from_feature===ft.id);
   return edges.map(edge=>{
    const inbound=edge.to_feature===ft.id;
    const next=data.features.find(feature=>feature.id===(inbound?edge.from_feature:edge.to_feature));
    const node=inbound?edge.from_node:edge.to_node;
    const href=featureAddress(next,node,'functions');
    const kind={normal:'正常',review:'审核',conditional:'条件',return:'退回'};
    return [inbound?'输入':'输出',next.system.toUpperCase(),`<a href="${escapeHTML(href)}" data-feature="${next.id}" data-start="${node}">${escapeHTML(next.title)} →</a>`,edge.data,kind[edge.kind],edge.receipt];
   });
  }
  return [['输入',doc.input],['输出',doc.output]].flatMap(([direction,keys])=>keys
   .map(key=>docs.get(key)).filter(Boolean).map(next=>{
    const target=data.features.find(feature=>feature.id===next.feature);
    return [direction,target.system.toUpperCase(),link(next,next.number==='—'?next.object:next.number,area+'-'+(direction==='输入'?'in':'out')),next.qty,next.status,next.actor];
   }));
 }
 function connectedTable(ft,doc,docs,area){
  const columns=fixture.workspaces[ft.id]
   ?['方向','系统','单据号','数量','状态','责任岗']
   :['方向','系统','功能','交接数据','类型','接收回执'];
  const rows=connections(ft,doc,docs,area);
  return table('业务数据流转',columns,rows.map(row=>`<tr>${row.map((value,index)=>`<td class="${cellClass(columns[index])}">${index===2?value:escapeHTML(value)}</td>`).join('')}</tr>`).join(''),'small-table');
 }
 function actionLabel(key,doc,run){
  const lot=run.lots.find(item=>item.id===doc.lot);
  if((key==='first-pass'&&run.first==='hold')||(key==='final-pass'&&lot?.inspection==='hold'))return '复检放行';
  return actions[key].label;
 }
 function actionControls(doc,run){
  if(state.mode==='order'&&orderAdapter&&(['sales','plan','work','request','issue','signoff','execution','first','completion','shipment','acknowledgement','cost','invoice','payment','archive'].includes(doc.key)||/^(finish|final|inbound)-/.test(doc.key)))return '';
  const lot=run.lots.find(item=>item.id===doc.lot);
  const controls=doc.actions.map((key,index)=>{
   const action=actions[key],enabled=!run.archive&&action.available(run,lot);
   return `<button class="${index===0?'button-primary':'button-secondary'}" type="button" data-training-command="${key}" ${enabled?'':'disabled'}>${actionLabel(key,doc,run)}</button>`;
  });
  const pending=doc.actions.find(key=>!actions[key].available(run,lot));
  return controls.length?`<div class="record-actions">${controls.join('')}${pending?`<span class="aux">${escapeHTML(actions[pending].need)}</span>`:''}</div>`:'';
 }
 function wheelValues(id,min,max){
  return id==='minutes'?[1,5,10,15,20,30,45,60,90,120,180,240]:Array.from({length:max-min+1},(_,index)=>min+index);
 }
 function editForm(doc,run){
  if(!editing)return '';
  if(editing==='reset'){
   return `<dialog class="record-dialog" id="training-dialog" aria-labelledby="training-dialog-title">
    <form id="training-editor">
     <h3 id="training-dialog-title">重置演练</h3>
     <dl class="record-fields"><div><dt>演练单据</dt><dd>${escapeHTML(sample.order)}</dd></div><div><dt>恢复到</dt><dd>${state.mode==='order'?'订单待审':'生产中'}</dd></div></dl>
     <div class="register-actions"><button class="button-secondary" type="button" data-training-cancel autofocus>取消</button><button class="button-primary" type="submit">重置</button></div>
    </form></dialog>`;
  }
  const action=actions[editing];
  const title=actionLabel(editing,doc,run);
  const inputs=action.fields(run).map(([id,label,min,max],index)=>{
   const values=wheelValues(id,min,max);
   return `<div class="field number-wheel" data-values="${values.join(',')}">
    <label for="training-field-${id}">${label}</label>
    <div class="wheel-field">
     <div class="wheel-frame" aria-hidden="true"><div class="wheel-options">
      <div class="wheel-space"></div>${values.map(value=>`<div data-wheel="${value}">${value}</div>`).join('')}<div class="wheel-space"></div>
     </div><span></span></div>
     <input id="training-field-${id}" name="${id}" type="number" min="${min}" max="${max}" step="1" value="${id==='minutes'?30:min}" required inputmode="numeric" ${index===0?'autofocus':''}>
    </div>
   </div>`;
  }).join('');
  return `<dialog class="record-dialog" id="training-dialog" aria-labelledby="training-dialog-title">
   <form id="training-editor">
    <h3 id="training-dialog-title">${title}</h3>
    ${inputs}
    <div class="aux" role="alert" id="training-error"></div>
    <div class="register-actions">
     <button class="button-secondary" type="button" data-training-cancel>取消</button>
     <button class="button-primary" type="submit">${title}</button>
    </div>
   </form>
  </dialog>`;
 }
 function recordDetail(ft,doc,docs,run){
  const actions=actionControls(doc,run);
  return `<section class="record-detail" id="training-record-detail">
    <div class="record-detail-head"><h3>${escapeHTML(doc.number+' · '+doc.object)}</h3>${doc.status?statusMarkup(doc.status):''}${actions}</div>
    ${editForm(doc,run)}
    <dl class="record-fields">${doc.fields.map(([label,value])=>`<div><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(value)}</dd></div>`).join('')}</dl>
    ${doc.tables.map(miniTable).join('')}
    <section class="record-section"><h3>关联单据</h3>${connectedTable(ft,doc,docs,'detail')}</section>
   </section>`;
 }
 function activeRecord(ft,docs){
  const records=recordsFor(ft,docs);
  return records.find(doc=>doc.key===selected.get(ft.id))||records[0];
 }
 function renderFeature(ft,panel,preserveFocus=''){
  if(activeFeature!==ft.id||activePanel!==panel)editing='';
  activeFeature=ft.id;
  activePanel=panel;
  const docs=buildRecords();
  const records=recordsFor(ft,docs);
  const showCase=Boolean(fixture.workspaces[ft.id]);
  const filter=filters.get(ft.id)||{query:'',status:''};
  const states=[...new Set(records.map(doc=>doc.status).filter(Boolean))];
  if(!states.includes(filter.status))filter.status='';
  const results=records.filter(doc=>
   (!filter.status||doc.status===filter.status)&&
   (rowValues(doc).join(' ')+' '+doc.fields.flat().join(' ')).toLowerCase().includes(filter.query.trim().toLowerCase())
  );
  const doc=results.find(item=>item.key===selected.get(ft.id))||results[0];
  if(doc)selected.set(ft.id,doc.key);
  const headers=records[0]?.columns||standardColumns;
  const displayRows=results.map(row=>`<tr data-record-row="${row.key}" ${row.key===doc?.key?'class="record-selected"':''}>
    <th scope="row" class="${cellClass(headers[0])}"><button class="record-pick" type="button" data-training-record="${row.key}" aria-pressed="${row.key===doc?.key}">${escapeHTML(row.number)}</button></th>
    ${rowValues(row).slice(1).map((value,index)=>`<td class="${cellClass(headers[index+1])}">${headers[index+1]==='状态'?statusMarkup(value):escapeHTML(value)}</td>`).join('')}
   </tr>`).join('');
  panel.innerHTML=`<div class="register-toolbar">
    <div class="register-filter">
     <div class="field"><label class="sr-only" for="training-search">搜索业务单据</label><input id="training-search" type="search" placeholder="${showCase?'搜索单据号、工位或物料':'搜索办理节点'}" value="${escapeHTML(filter.query)}"></div>
     ${states.length?`<div class="field"><label class="sr-only" for="training-status">筛选单据状态</label><select id="training-status"><option value="">全部状态</option>${states.map(item=>`<option value="${escapeHTML(item)}" ${item===filter.status?'selected':''}>${escapeHTML(item)}</option>`).join('')}</select></div>`:''}
    </div>
    ${showCase?`<div class="register-session"><label class="sr-only" for="training-mode">演练起点</label><select id="training-mode">
     <option value="execution" ${state.mode==='execution'?'selected':''}>演练 · 生产中</option><option value="order" ${state.mode==='order'?'selected':''}>演练 · 订单待审</option>
    </select><button id="training-reset" class="button-secondary" type="button">重置</button></div>`:''}
   </div>
   ${table(showCase?'业务单据':'办理节点',headers,displayRows)}
   ${doc?recordDetail(ft,doc,docs,currentRun()):editing==='reset'?editForm(null,currentRun()):''}`;
  workflowControls.sync(panel);
  const refresh=(focus='')=>onRecordChange(renderFeature(ft,panel,focus));
  const search=panel.querySelector('#training-search');
  search.oninput=()=>{
   filter.query=search.value;filters.set(ft.id,filter);editing='';refresh('training-search');
  };
  const status=panel.querySelector('#training-status');
  if(status)status.onchange=()=>{filter.status=status.value;filters.set(ft.id,filter);editing='';refresh('training-status');};
  const mode=panel.querySelector('#training-mode');
  if(mode)mode.onchange=()=>{
   state.mode=mode.value;editing='';selected.clear();filters.clear();save();refresh('training-mode');
  };
  const reset=panel.querySelector('#training-reset');
  if(reset)reset.onclick=()=>{editing='reset';refresh();};
  const cancel=()=>{
   const trigger=editing;
   editing='';refresh(trigger==='reset'?'training-reset':'');
   if(trigger!=='reset')panel.querySelector(`[data-training-command="${trigger}"]`)?.focus({preventScroll:true});
  };
  panel.onclick=event=>{
   const choice=event.target.closest('[data-training-record]');
   const row=event.target.closest('[data-record-row]');
   const rowKey=row&&!event.target.closest('a,button,input,select')?row.dataset.recordRow:'';
   if(choice||rowKey){
    selected.set(ft.id,choice?.dataset.trainingRecord||rowKey);editing='';refresh();
    panel.querySelector('[data-training-record][aria-pressed=true]')?.focus({preventScroll:true});
   }
   if(event.target.closest('[data-training-cancel]')){cancel();return;}
   const start=event.target.closest('[data-training-command]');
   if(!start||start.disabled||!doc)return;
   const key=start.dataset.trainingCommand;
   if(actions[key].fields){
    editing=key;refresh();
   }else commit(key,doc,{},refresh);
  };
  const editor=panel.querySelector('#training-editor');
  if(editor){
   const dialog=panel.querySelector('#training-dialog');
   dialog.oncancel=event=>{event.preventDefault();cancel();};
   dialog.showModal();
   const syncWheels=[...editor.querySelectorAll('.number-wheel')].map(wheel=>
    workflowControls.mountWheel(wheel,wheel.querySelector('input'),wheel.dataset.values.split(',').map(Number)));
   editor.onsubmit=event=>{
    event.preventDefault();
    if(editing==='reset'){
     state.runs[state.mode]=initialRun(state.mode==='order');
     editing='';selected.clear();filters.clear();save();refresh('training-reset');return;
    }
    syncWheels.forEach(sync=>sync());
    const fields=Object.fromEntries([...new FormData(editor)].map(([key,value])=>[key,Number(value)]));
    commit(editing,doc,fields,refresh);
   };
  }
  if(preserveFocus){
   const control=panel.querySelector('#'+preserveFocus);
   workflowControls.focusControl(control)?.focus({preventScroll:true});
   if(control instanceof HTMLInputElement)control.setSelectionRange(control.value.length,control.value.length);
  }
  if(orderAdapter)orderAdapter(ft,panel,doc);
  return doc?.key||'';
 }
 function commit(key,doc,fields,refresh){
  const run=currentRun();
  const lot=run.lots.find(item=>item.id===doc.lot);
  const action=actions[key];
  if(!action.available(run,lot))return;
  if(action.fields&&action.fields(run).some(([id,,min,max])=>!Number.isInteger(fields[id])||fields[id]<min||fields[id]>max)){
   activePanel.querySelector('#training-error').textContent='数量或工时超出可提交范围。';
   return;
  }
  const result=execute(key,fields,doc.lot);
  if(!result.ok){const error=activePanel.querySelector('#training-error');if(error)error.textContent=result.error;return;}
  editing='';refresh();
  activePanel.querySelector('#training-record-detail h3')?.setAttribute('tabindex','-1');
  activePanel.querySelector('#training-record-detail h3')?.focus({preventScroll:true});
 }
 function renderTransfers(ft,panel){
  const docs=buildRecords();
  const doc=activeRecord(ft,docs);
  if(!doc)return;
  const useCase=Boolean(fixture.workspaces[ft.id]);
  const flowPath=useCase?fixture.path.flatMap(key=>{
   if(key==='inspection-lots')return [...docs.values()].filter(d=>d.key.startsWith('final-'));
   if(key==='inbound-lots')return [...docs.values()].filter(d=>d.key.startsWith('inbound-'));
   return [docs.get(key)];
  }):[];
  panel.innerHTML=`<h3>${escapeHTML(doc.number+' · '+doc.object)}</h3>${connectedTable(ft,doc,docs,'transfer')}
   ${flowPath.length?`<section class="record-section"><h3>制造单据链</h3>
   <ol class="trace-records">${flowPath.map(item=>`<li>
    <span>${escapeHTML(data.features.find(feature=>feature.id===item.feature).system.toUpperCase())}</span>
    ${link(item,item.number==='—'?item.object:item.number,'path')}
    ${statusMarkup(item.status)}
    <small>${escapeHTML(item.actor)}</small>
   </li>`).join('')}</ol></section>`:''}`;
 }
 function renderExceptions(ft,panel){
  const process=data.flows.find(flow=>flow.id===ft.flow);
  const branches=process.branches.filter(branch=>ft.node_ids.includes(branch.from_id));
  panel.innerHTML=miniTable({title:'异常处理',columns:['触发条件','责任岗位','办理动作','接手节点'],
   rows:branches.map(branch=>[
    branch.condition,branch.role,branch.action,
    branch.to_id?process.nodes.find(node=>node.id===branch.to_id).title:
     branch.external_flow?data.flows.find(flow=>flow.id===branch.external_flow).title:'结清'
   ])
  });
 }
 function renderManuals(ft,panel){
  const body=ft.product_refs.map(id=>{
   const product=data.product_functions.find(item=>item.id===id);
   const source=data.sources.find(item=>item.id===product.source);
   return `<tr><th scope="row">${escapeHTML(product.product)}</th><td>${escapeHTML(product.name)}</td>
    <td>${escapeHTML(product.locator)}</td><td><a href="${escapeHTML(source.url)}" target="_blank" rel="noopener noreferrer">原文 ↗</a></td></tr>`;
  }).join('');
  panel.innerHTML=table('产品手册',['产品','功能名称','章节','来源'],body,'small-table');
 }
 return {renderFeature,renderTransfers,renderExceptions,renderManuals,title:ft=>titles[ft.id]||ft.title,setOrderAdapter:fn=>{orderAdapter=fn;},
  guide:{
   isActive(){return state.mode==='order';},
   activate(){state.mode='order';save();},
   snapshot(){const run=state.runs.order;return JSON.parse(JSON.stringify({run,sample:{...sample,...run.orderData,station:run.assignment?.station||sample.station},metrics:metrics(run),storageAvailable}));},
   documents(){const previous=state.mode;state.mode='order';const docs=[...buildRecords().values()];state.mode=previous;return docs;},
   commit(key,fields,lot,revision){state.mode='order';return execute(key,fields,lot,revision);},
   draft(key,fields){if(state.runs.order.archive)return;state.runs.order.drafts[key]={...fields};save();},
   reset(){state.runs.order=initialRun(true);state.mode='order';selected.clear();filters.clear();save();},
   export(){return {format:'luz-workflow-archive/1',demo:true,exportedAt:new Date().toISOString(),...this.snapshot(),documents:this.documents()};}
  },
  select(featureId,key){if(key)selected.set(featureId,key);}
 };
}
