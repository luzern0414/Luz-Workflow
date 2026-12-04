/* Manufacturing walkthrough. All records and mutations use training.guide. */
'use strict';
function createWorkflowWalkthrough(training, panel, escapeHTML) {
 const api=training.guide,esc=escapeHTML;
 const uiKey='luz-workflow-order-ui-v2';
 let ui={receipt:null,query:'',expanded:'',ledger:false,history:false,sources:false,phases:{},steps:{}};
 try{ui={...ui,...JSON.parse(localStorage.getItem(uiKey)||'{}')};}catch{}
 const saveUI=()=>{try{localStorage.setItem(uiKey,JSON.stringify(ui));}catch{}};
 const money=cents=>new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY'}).format(cents/100);
 const qty=n=>n+' 台';
 const textField=(name,label,example,extra={})=>({name,label,example,type:'text',...extra});
 const phases=['接单与排产','备料与开工','生产与质检','入库与交付','结算与归档'];
 const getSum=(items,key)=>items.reduce((total,item)=>total+item[key],0);
 const fieldLabels={customer:'客户',delivery:'交期',address:'收货地址',unit_price:'单价',planned_date:'计划开工日',planner:'计划员',station:'生产工位',operator:'操作员',requester:'申请人',picker:'发料复核人',confirmedQty:'确认数量',recipient:'收料人',inspector:'检验员',verdict:'判定',note:'检验记录',qty:'本次数量',minutes:'工时（分钟）',location:'上架库位',carrier:'承运方',tracking:'物流单号',receiver:'客户签收人',accountant:'成本会计',issuer:'应收会计',amount:'收款金额',bank_reference:'银行流水',keeper:'归档人'};
 const fieldValue=(key,value)=>key==='verdict'?({passed:'合格',hold:'不合格'}[value]||value):value;
 const metricLabels={produced:'已报工',submitted:'已交检',stored:'累计上架',shipped:'累计发运',acknowledged:'客户签收',paidCents:'已核销收款',outstandingCents:'待收金额'};
 function getSteps(snapshot){
  const {run:r,sample:s,metrics:m}=snapshot;
  const unsubmitted=m.produced-m.submitted;
  const pending=r.lots.find(l=>l.inspection!=='passed');
  const toReceive=r.lots.find(l=>l.inspection==='passed'&&!l.received);
  const toShelve=r.lots.find(l=>l.received&&!l.shelved);
  const lastLot=r.lots.at(-1);
  const inspectFields=[textField('inspector','检验员','李质检'),{name:'verdict',label:'检验判定',type:'select',example:'passed',options:[['passed','合格，允许流转'],['hold','不合格，暂停流转']]},textField('note','检验记录','通电、型号、外观符合本次演练要求。',{type:'textarea',wide:true})];
  return [
   {id:'approve',phase:0,title:'填写销售订单',system:'ERP',role:'销售内勤',doc:'sales',incoming:[],done:r.approved,
    lead:'收到客户的采购需求，确认交期、地址和单价后提交订单。',action:'审核订单',
    imported:[['需求商品',s.product],['客户需求量',qty(s.quantity)],['客户询价单','RFQ-261127-01'],['下游接手','生产计划员']],
    fields:[textField('customer','客户名称','示例科技有限公司'),textField('delivery','约定交期',s.delivery,{type:'date'}),textField('unit_price','单价（元）',4200,{type:'number',min:0.01,max:10000000,step:'0.01'}),textField('address','收货地址','上海市示例路 100 号收货处',{wide:true})]},
   {id:'release',phase:0,title:'下达生产计划',system:'ERP',role:'生产计划员',doc:'plan',incoming:['sales','routing'],done:r.released,
    lead:'从已审核订单带入产品、数量和物料清单，确认生产安排。',action:'审核并下达',
    imported:[['来源订单',s.sales],['计划数量',qty(s.quantity)],['物料清单',s.bom],['目标工单',s.order]],
    fields:[textField('planned_date','计划开工日','2026-11-27',{type:'date'}),textField('planner','计划员','陈计划')]},
   {id:'dispatch',phase:1,title:'接单并派工',system:'MES',role:'装配班组长',doc:'work',incoming:['plan','routing'],done:r.dispatched,
    lead:'车间接到生产任务，把工序交给具体工位和操作员。',action:'确认派工',
    imported:[['生产工单',s.order],['工序',s.operation],['计划量',qty(s.quantity)],['物料要求','齐套后开工']],
    fields:[textField('station','生产工位',s.station),textField('operator','操作员','张装配')]},
   {id:'request',phase:1,title:'申请工单用料',system:'MES',role:'装配班组长',doc:'request',incoming:['work'],done:r.requested,
    lead:'按工单用料清单申请 5 套材料，仓库接收同一个申请编号。',action:'提交领料申请',
    imported:[['工单',s.order],['领料申请',s.request],['申请套数','5 套'],['接手岗位','仓库拣料员']],
    fields:[textField('requester','申请人','王班组长')]},
   {id:'issue',phase:1,title:'拣配并确认发料',system:'WMS',role:'仓库复核员',doc:'issue',incoming:['request','purchase-receipt'],done:r.issued,
    lead:'核对物料、来源批次与数量。发料转出原料仓，签收前为在途；签收后进入工位暂存，尚未计入实耗。',action:'确认发料',stock:true,
    imported:[['领料申请',s.request],['原料仓','原料仓 RM'],['目标工位',s.station],['本次要求','每种物料 5 件，共 5 套']],
    fields:[textField('confirmedQty','实发套数',5,{type:'number',min:5,max:5,step:1}),textField('picker','发料复核人','赵仓管')]},
   {id:'sign',phase:1,title:'签收工位物料',system:'MES',role:'线边收料员',doc:'signoff',incoming:['issue'],done:r.signed,
    lead:'工位按发料单核对实物，签收数量与发料数量一致后再开工。',action:'确认工位签收',
    imported:[['发料单',s.issue],['工位',s.station],['已发套数',r.issued?5:0],['接手岗位','装配操作员']],
    fields:[textField('confirmedQty','实收套数',5,{type:'number',min:5,max:5,step:1}),textField('recipient','收料人','张装配')]},
   {id:'start',phase:1,title:'登记工序开工',system:'MES',role:'装配操作员',doc:'execution',incoming:['work','signoff'],done:r.started,
    lead:'物料已签收，登记开工。批量报工前先完成首件检验。',action:'登记开工',
    imported:[['工单',s.order],['生产工位',s.station],['已签收','5 套'],['下一关口','首件检验']],fields:[textField('operator','开工操作员',r.assignment?.operator||'张装配')]},
   {id:'first',command:'first-pass',phase:2,title:r.first==='hold'?'首件复检':'登记首件检验',system:'QMS',role:'首件检验员',doc:'first',incoming:['execution'],done:r.first==='passed',
    lead:r.first==='hold'?'上次不合格记录保留。整改后记录复检结果，合格才可报工。':'先核对一台首件的通电、型号和外观。这里的项目与标准均为演练设定。',action:'保存检验结果',
    imported:[['工单',s.order],['检验单',s.first],['样本量','1 台'],['当前状态',r.first==='hold'?'不合格，暂停生产':'待检验']],fields:inspectFields},
   {id:'report',phase:2,title:'登记生产报工',system:'MES',role:'装配操作员',doc:'execution',incoming:['work','signoff','first'],done:m.produced===s.quantity,
    lead:'录入本次完成数量和实际工时。可分批报工，每批继续交检、入库和交付。',action:'提交本次报工',stock:true,
    imported:[['计划数量',qty(s.quantity)],['累计报工',qty(m.produced)],['本次最多',qty(s.quantity-m.produced)],['工时费率','60 元／小时（演示）']],
    fields:[textField('qty','本次完成数量',Math.max(1,s.quantity-m.produced),{type:'number',min:1,max:s.quantity-m.produced,step:1}),textField('minutes','本次工时（分钟）',Math.max(1,s.quantity-m.produced)*15,{type:'number',min:1,max:1440,step:1})]},
   {id:'finish',phase:2,title:'提交本批完工交检',system:'MES',role:'装配班组长',doc:'completion',incoming:['execution'],done:m.submitted===s.quantity,
    lead:'把已报工数量组成交检批次。报工数量不直接变为可发货库存。',action:'提交本批终检',
    imported:[['工单',s.order],['已报工',qty(m.produced)],['已交检',qty(m.submitted)],['可交检',qty(unsubmitted)]],
    fields:[textField('qty','本批交检数量',Math.max(1,unsubmitted),{type:'number',min:1,max:unsubmitted,step:1})]},
   {id:'final',command:'final-pass',phase:2,title:pending?.inspection==='hold'?'成品批次复检':'登记成品终检',system:'QMS',role:'成品检验员',doc:'final-'+(pending||lastLot)?.id,lot:(pending||lastLot)?.id,incoming:['finish-'+(pending||lastLot)?.id],done:m.submitted===s.quantity&&r.lots.every(l=>l.inspection==='passed'),
    lead:'按当前批次核对质量。登记不合格后，仓库无法接收该批；整改复检会保留原记录。',action:'保存检验结果',
    imported:[['成品批次',batch((pending||lastLot)?.id)],['批次数量',qty((pending||lastLot)?.qty||0)],['检验项目','通电、序列号、包装'],['接手岗位','成品收货员']],fields:inspectFields},
   {id:'receive',phase:3,title:'确认本批实收',system:'WMS',role:'成品收货员',doc:'inbound-'+(toReceive||lastLot)?.id,lot:(toReceive||lastLot)?.id,incoming:['final-'+(toReceive||lastLot)?.id],done:m.submitted===s.quantity&&r.lots.every(l=>l.received),
    lead:'核对已放行批次的实物和数量。实收后仍需上架才进入可拣库存。',action:'确认实收',
    imported:[['放行批次',batch((toReceive||lastLot)?.id)],['放行量',qty((toReceive||lastLot)?.qty||0)],['收货区','成品收货区'],['接手岗位','上架员']],
    fields:[textField('confirmedQty','实收数量',(toReceive||lastLot)?.qty||1,{type:'number',min:(toReceive||lastLot)?.qty||1,max:(toReceive||lastLot)?.qty||1,step:1})]},
   {id:'shelve',phase:3,title:'确认成品上架',system:'WMS',role:'成品上架员',doc:'inbound-'+(toShelve||lastLot)?.id,lot:(toShelve||lastLot)?.id,incoming:['inbound-'+(toShelve||lastLot)?.id],done:m.stored===s.quantity,
    lead:'记录实际库位，上架后才增加可分配、可发运的成品数量。',action:'确认上架',
    imported:[['成品批次',batch((toShelve||lastLot)?.id)],['上架数量',qty((toShelve||lastLot)?.qty||0)],['来源单据','本批成品入库单'],['接手岗位','发运复核员']],fields:[textField('location','上架库位',s.location)]},
   {id:'ship',phase:3,title:'登记本次发运',system:'WMS',role:'发运复核员',doc:'shipment',incoming:['sales',...r.lots.filter(l=>l.shelved).map(l=>'inbound-'+l.id)],done:m.shipped===s.quantity,
    lead:'选择已上架的可用数量，核对客户和物流信息。允许分批发运。',action:'确认本次发运',
    imported:[['客户',s.customer],['收货地址',s.address],['可发库存',qty(m.stored-m.shipped)],['已发数量',qty(m.shipped)]],
    fields:[textField('qty','本次发运数量',Math.max(1,m.stored-m.shipped),{type:'number',min:1,max:m.stored-m.shipped,step:1}),textField('carrier','承运方','示例物流'),textField('tracking','物流单号','WL-261127-'+String(r.deliveries.length+1).padStart(2,'0'))]},
   {id:'acknowledge',phase:3,title:'登记客户签收',system:'ERP',role:'交付跟单员',doc:'acknowledgement',incoming:['shipment'],done:m.acknowledged===s.quantity,
    lead:'根据客户回执登记实际签收；仓库发运和客户签收分别留痕。',action:'保存签收回执',
    imported:[['客户',s.customer],['已发数量',qty(m.shipped)],['已签收',qty(m.acknowledged)],['本次最多',qty(m.shipped-m.acknowledged)]],
    fields:[textField('qty','本次签收数量',Math.max(1,m.shipped-m.acknowledged),{type:'number',min:1,max:m.shipped-m.acknowledged,step:1}),textField('receiver','客户签收人','刘收货')]},
   {id:'close',phase:4,title:'核对并结转工单成本',system:'ERP',role:'成本会计',doc:'cost',incoming:['execution',...r.lots.map(l=>'inbound-'+l.id)],done:r.closed,
    lead:'材料按已报工实耗计价，人工按录入工时计算；发料不重复计入实耗。',action:'结转工单成本',
    imported:[['材料实耗',money(s.materials.reduce((a,i)=>a+i.unit_cost*m.produced*100,0))],['人工成本',money(getSum(r.reports,'minutes')*s.hourly_rate/60*100)],['入库数量',qty(m.stored)],['线边余料',qty(s.quantity-m.produced)]],fields:[textField('accountant','成本会计','周会计')]},
   {id:'invoice',phase:4,title:'确认销售应收',system:'ERP',role:'应收会计',doc:'invoice',incoming:['sales','acknowledgement'],done:Boolean(r.invoice),
    lead:'从已交付订单生成演示应收单。这里只演示应收确认，不办理税务开票。',action:'确认应收',
    imported:[['客户签收',qty(m.acknowledged)],['约定单价',money(Math.round(s.unit_price*100))],['本单应收',money(m.totalCents)],['应收单号','AR-261127-01']],fields:[textField('issuer','应收会计','周会计')]},
   {id:'pay',phase:4,title:'登记收款并核销',system:'ERP',role:'出纳／应收会计',doc:'payment',incoming:['invoice'],done:Boolean(r.invoice)&&m.paidCents===r.invoice.amountCents,
    lead:'将银行到账流水分配给本张应收单。可以分次收款，核销减少未收金额。',action:'登记并核销收款',
    imported:[['应收单','AR-261127-01'],['应收总额',money(r.invoice?.amountCents||0)],['累计收款',money(m.paidCents)],['尚未收款',money(m.outstandingCents)]],
    fields:[textField('amount','本次收款金额（元）',m.outstandingCents/100,{type:'number',min:0.01,max:m.outstandingCents/100,step:'0.01'}),textField('bank_reference','银行到账流水','BANK-261127-'+String(r.payments.length+1).padStart(2,'0'))]},
   {id:'archive',phase:4,title:'核对闭环并归档',system:'ERP',role:'档案管理员',doc:'archive',incoming:['sales','acknowledgement','invoice','payment','cost','trace'],done:Boolean(r.archive),
    lead:'交付、成本和收款全部结清后，封存本次订单的关联单据与操作历史。',action:'确认闭环归档',
    imported:[['交付结清',m.acknowledged===s.quantity?'5 台已签收':'待交付'],['成本结转',r.closed?'已完成':'待结转'],['待收金额',money(m.outstandingCents)],['归档编号','ARC-261127-01']],fields:[textField('keeper','归档人','孙档案')]}
  ];
 }
 function batch(id){return id?'FG-261127-'+String(id).padStart(2,'0'):'待生成';}
 function currentStep(snapshot,steps){
  const {run:r,metrics:m,sample:s}=snapshot;
  if(r.archive)return null;
  for(const id of ['approve','release','dispatch','request','issue','sign','start','first']){const step=steps.find(x=>x.id===id);if(!step.done)return step;}
  let id;
  if(r.lots.some(l=>l.inspection!=='passed'))id='final';
  else if(r.lots.some(l=>!l.received))id='receive';
  else if(r.lots.some(l=>!l.shelved))id='shelve';
  else if(m.stored>m.shipped)id='ship';
  else if(m.shipped>m.acknowledged)id='acknowledge';
  else if(m.produced>m.submitted)id='finish';
  else if(m.produced<s.quantity)id='report';
  else id=steps.find(x=>!x.done)?.id;
  return steps.find(x=>x.id===id);
 }
 const dataList=rows=>`<dl class="guide-data">${rows.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`;
 function docLinks(keys,docs){return keys.map(key=>docs.find(d=>d.key===key)).filter(Boolean).map(doc=>`<button type="button" class="text-button guide-source-doc" data-guide-doc="${esc(doc.key)}"><strong>${esc(doc.number)} · ${esc(doc.status)}</strong><small>${esc(doc.object)} · ${esc(doc.actor)}</small></button>`).join('');}
 function stock(snapshot){
  const {sample:s,run:r,metrics:m}=snapshot;
  const rows=s.materials.map(item=>({part_detail:{name:item.name},batch:item.lot,location_detail:{name:r.signed?s.station:r.issued?'配送至 '+s.station:item.location},in_stock:r.issued?0:s.quantity,in_transit:r.issued&&!r.signed?s.quantity:0,allocated:r.signed?s.quantity-m.produced:0,consumed:m.produced}));
  const read=(obj,path)=>path.split('.').reduce((v,key)=>v?.[key],obj);
  return `<details class="guide-details"><summary>查看用料台账</summary><div class="table-scroll guide-table" tabindex="0" role="region" aria-label="用料台账"><table><thead><tr>${workflowOpenSourceUI.stockColumns.map(c=>`<th scope="col">${esc(c.title)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${workflowOpenSourceUI.stockColumns.map(c=>`<td>${esc(read(row,c.accessor))}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="guide-footnote">本例原料已于前日采购、检验并上架；本次从销售接单开始演示。</p></details>`;
 }
 function sidebar(snapshot,step,docs){
  const {metrics:m}=snapshot;
  return `<aside class="guide-side" aria-label="接入数据与订单进度">${workflowOpenSourceUI.documentLinks('数据从哪里来',step?.incoming.length?docLinks(step.incoming,docs):'<p>客户采购需求</p><p class="guide-muted">办公电脑 5 台，约定 11 月 30 日交付。</p>')}
   <section><h3>订单进度</h3><dl>${[['已报工',qty(m.produced)],['已上架',qty(m.stored)],['在库可发',qty(m.stored-m.shipped)],['已发运',qty(m.shipped)],['客户签收',qty(m.acknowledged)],['累计收款',money(m.paidCents)]].map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>
   <p class="guide-footnote">示例数据仅在当前浏览器保存，可暂停后继续。归档后可下载完整单据册。</p></aside>`;
 }
 function fieldsMarkup(step,snapshot,preview=false){
  const values=snapshot.run.drafts[step.id]||{};
  return step.fields.map(f=>{
   const value=values[f.name]??f.example;
   const id=(preview?'preview-'+step.id+'-':'guide-field-')+f.name;
   const native=workflowERPForms.bind(step.id,f.name);
   const attrs=`id="${id}" name="${f.name}" ${preview?'disabled':'required aria-describedby="guide-error"'}${native?` data-native-doctype="${esc(native.doctype)}" data-fieldname="${esc(native.fieldname)}"`:''}${f.min!==undefined?` min="${f.min}"`:''}${f.max!==undefined?` max="${f.max}"`:''}${f.step!==undefined?` step="${f.step}"`:''}`;
   const control=f.type==='select'?`<select ${attrs}><option value="">请选择</option>${f.options.map(([val,label])=>`<option value="${val}" ${val===value?'selected':''}>${label}</option>`).join('')}</select>`:f.type==='textarea'?`<textarea ${attrs} maxlength="500">${esc(value)}</textarea>`:`<input ${attrs} type="${f.type}" value="${esc(value)}"${f.type==='text'?' maxlength="160"':''}${f.type==='number'?' inputmode="decimal"':''}>`;
   return `<div class="guide-field${f.wide?' wide':''}"><label for="${id}">${esc(f.label)}</label>${control}</div>`;
  }).join('');
 }
 function changes(entry){
  const rows=Object.entries(metricLabels).filter(([key])=>entry.before[key]!==entry.after[key]).map(([key,label])=>{
   const format=value=>key.endsWith('Cents')?money(value):qty(value);
   return `<li><span>${label}</span><span>${esc(format(entry.before[key]))} → <b>${esc(format(entry.after[key]))}</b></span></li>`;
  });
  if(!rows.length)rows.push(`<li><span>单据处理</span><b>${esc(entry.label)}</b></li>`);
  return `<ul class="guide-change-list">${rows.join('')}</ul>`;
 }
 function formMarkup(snapshot,step,steps,docs){
  const sections=phases.map((name,index)=>{
   const phaseSteps=steps.filter(s=>s.phase===index),done=phaseSteps.filter(s=>s.done).length;
   const current=step?.phase===index;
   const open=ui.phases[index]??current;
   return `<details class="order-phase" data-order-phase="${index}"${open?' open':''}><summary><span class="order-phase-number">${index+1}</span><span>${esc(name)}</span><small>${done===phaseSteps.length?'已完成':current?'正在办理':done?done+' 项已完成':'待办理'}</small></summary><div class="order-phase-body">${phaseSteps.map(s=>{
    const active=step?.id===s.id,doc=docs.find(d=>d.key===s.doc);
    const opened=ui.steps[s.id]??active;
    return `<details class="order-step" data-order-step="${s.id}" data-current="${active}"${opened?' open':''}><summary><span class="order-step-marker" aria-hidden="true">${s.done?'<svg viewBox="0 0 20 20"><path d="m4 10 4 4 8-8"/></svg>':active?'<svg viewBox="0 0 20 20"><circle class="is-current" cx="10" cy="10" r="4"/></svg>':'<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="4"/></svg>'}</span><span>${esc(s.title)}</span><span class="order-system">${s.system}</span><small>${s.done?'已办理':active?'待提交':'待前序完成'}</small></summary><div class="order-step-body">${active?activeForm(snapshot,s,steps,docs):s.done?`<p class="order-context">${esc(s.role)} · ${esc(workflowERPForms.source(s))}</p>${doc?recordDetail(doc):'<p>办理结果已计入本单。</p>'}`:`<p class="order-wait">完成「${esc(step?.title||'当前办理')}」后按顺序办理。以下为同一订单的单据预览。</p>${workflowERPForms.content(s,snapshot)}<div class="guide-field-grid order-preview">${fieldsMarkup(s,snapshot,true)}</div>`}</div></details>`;
   }).join('')}</div></details>`;
  }).join('');
  return `${inlineReceipt(snapshot)}${snapshot.run.archive?archiveMarkup(snapshot,docs):''}<div class="order-workspace"><div class="order-main">${sections}</div>${orderSidebar(snapshot,step)}</div>`;
 }
 function inlineReceipt(snapshot){
  const entry=snapshot.run.journal.find(e=>e.id===ui.receipt?.id);if(!entry)return '';
  return `<div class="order-receipt" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg><div><strong id="guide-result-title">${esc(entry.label)}</strong><span>${esc(ui.receipt.summary)}</span>${changes(entry)}</div></div>`;
 }
 function activeForm(snapshot,step,steps,docs){
  const doc=docs.find(d=>d.key===step.doc),next=steps[steps.indexOf(step)+1];
  const incoming=step.incoming.map(key=>docs.find(d=>d.key===key)).filter(Boolean);
  return `<div class="guide-step-heading"><div><span class="guide-eyebrow">${esc(workflowERPForms.source(step))} · ${esc(step.role)}</span><h3 id="guide-step-title" tabindex="-1">${esc(step.title)}</h3></div><span class="record-status" data-tone="active">${esc(doc?.number&&doc.number!=='—'?doc.number:snapshot.sample.sales)}</span></div><p class="order-instruction">${esc(step.lead)}</p><div class="order-flow-line"><span>接入：${esc(incoming.length?incoming.map(d=>d.number).join('、'):'客户采购需求 RFQ-261127-01')}</span><span>交给：${esc(next?next.system+' · '+next.role:'订单档案')}</span></div>
  <form id="guide-form" class="guide-form" data-step="${step.id}" data-revision="${snapshot.run.revision}"><div id="native-form-data">${workflowERPForms.content(step,snapshot)}</div>${workflowERPForms.section('本次办理',`<div class="guide-field-grid">${fieldsMarkup(step,snapshot)}</div>`,'operation')}<p class="guide-error" id="guide-error" role="alert" tabindex="-1"></p><div class="guide-submit"><span>示例已预填，可直接核对或修改</span><button class="button-primary" type="submit">${esc(step.action)}</button></div></form>${step.stock?stock(snapshot):''}${['first','final'].includes(step.id)&&snapshot.run.inspectionHistory.length?'<details class="guide-details"><summary>检验与复检记录</summary>'+inspectionHistory(snapshot)+'</details>':''}`;
 }
 function orderSidebar(snapshot,step){
  const {sample:s,run:r,metrics:m}=snapshot;
  const rows=[['销售订单',s.sales],['生产工单',s.order],['生产进度',m.produced+' / '+s.quantity+' 台'],['已入库',m.stored+' 台'],['已发运',m.shipped+' 台'],['客户签收',m.acknowledged+' 台'],['待收金额',r.invoice?money(m.outstandingCents):'尚未确认应收']];
  return `<aside class="order-sidebar"><h3>同一笔订单</h3><dl>${rows.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl><h3>接力顺序</h3><ol class="order-route"><li><b>ERP</b><span>接单、排产</span></li><li><b>MES ↔ WMS</b><span>派工、领料、签收</span></li><li><b>MES ↔ QMS</b><span>报工、质检、复检</span></li><li><b>WMS → ERP</b><span>入库、发货、签收</span></li><li><b>ERP / 财务</b><span>成本、应收、核销、归档</span></li></ol>${step?`<p class="order-current-owner">当前经办<br><strong>${esc(step.role)}</strong></p>`:''}<small>演练数据自动保存在当前浏览器。</small></aside>`;
 }
 function inspectionHistory(snapshot){return snapshot.run.inspectionHistory.map(h=>`<p>${esc(h.target==='first'?'首件':batch(Number(h.target.split('-')[1])))} · ${h.result==='hold'?'不合格，暂停流转':'合格，放行'} · ${esc(h.inspector)}<br>${esc(h.reason)}<br><small>${esc(h.at)}</small></p>`).join('')||'<p>暂无检验记录。</p>';}
 function recordDetail(doc){return dataList(doc.fields)+doc.tables.map(t=>`<h4>${esc(t.title)}</h4><div class="table-scroll guide-table" tabindex="0" role="region" aria-label="${esc(t.title)}"><table><thead><tr>${t.columns.map(c=>`<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.length?t.rows.map(row=>'<tr>'+row.map(c=>`<td>${esc(c)}</td>`).join('')+'</tr>').join(''):`<tr><td colspan="${t.columns.length}">暂无记录</td></tr>`}</tbody></table></div>`).join('');}
 function recordsMarkup(docs){
  const matches=docs.filter(d=>[d.number,d.object,d.status,d.actor,...d.fields.flat()].join(' ').toLowerCase().includes(ui.query.toLowerCase()));
  return `<div class="guide-ledger-filter"><label for="guide-search">查单据</label><input id="guide-search" type="search" placeholder="单号、状态或经办岗位" value="${esc(ui.query)}"><span>${matches.length} 张单据</span></div><div class="table-scroll guide-table" tabindex="0" role="region" aria-label="演示单据台账"><table><thead><tr><th>单据号</th><th>业务对象</th><th>数量</th><th>状态</th><th>经办岗位</th></tr></thead><tbody>${matches.length?matches.map(d=>`<tr><th scope="row"><button type="button" class="text-button" data-guide-expand="${esc(d.key)}" aria-expanded="${ui.expanded===d.key}" aria-controls="guide-row-${esc(d.key)}">${esc(d.number==='—'?d.object:d.number)}</button></th><td>${esc(d.object)}</td><td>${esc(d.qty)}</td><td>${esc(d.status)}</td><td>${esc(d.actor)}</td></tr><tr class="guide-ledger-detail" id="guide-row-${esc(d.key)}" ${ui.expanded===d.key?'':'hidden'}><td colspan="5">${ui.expanded===d.key?recordDetail(d)+`<button class="button-secondary" type="button" data-feature="${esc(d.feature)}" data-record="${esc(d.key)}" data-guide-system>在系统中查看</button>`:''}</td></tr>`).join(''):'<tr><td colspan="5">没有匹配单据，请调整关键词。</td></tr>'}</tbody></table></div>`;
 }
 function historyMarkup(snapshot){return snapshot.run.journal.length?`<ol class="guide-journal">${[...snapshot.run.journal].reverse().map(e=>`<li><strong>${esc(e.label)}</strong> <time>${esc(e.at)}</time><p>${Object.entries(e.fields).map(([key,value])=>esc(fieldLabels[key]||key)+'：'+esc(fieldValue(key,value))).join(' · ')}</p>${changes(e)}</li>`).join('')}</ol>`:'<p class="guide-muted">还没有提交记录。订单审核后，所有状态变化会按时间保存在这里。</p>';}
 function sourcesMarkup(){
  return `<div class="guide-source-grid"><section><h3>ERPNext</h3><p>直接接入销售订单、生产计划、工单、库存单、检验单、交货单、销售应收、收款核销等 17 份原生单据及子表定义。字段和表头由固定源码读取，按本例中文化。</p><p><a href="https://github.com/frappe/erpnext/tree/e00581586c35213a2d9efa8f0ad1acc9c5d6b85e" target="_blank" rel="noopener noreferrer">查看固定版本源码 ↗</a></p><small>许可证：GPL-3.0</small></section><section><h3>Frappe</h3><p>改编原生表单分区、列与关联单据结构，支持同一单据的字段录入、明细表和回读。</p><p><a href="https://github.com/frappe/frappe/tree/91843840c709c5875578c0f95ccad5316965a58a" target="_blank" rel="noopener noreferrer">查看固定版本源码 ↗</a></p><small>许可证：MIT</small></section><section><h3>InvenTree</h3><p>补充库存与生产管理。适配库存表的物料、批次、库位和库存状态字段，区分原料在库、工位暂存与生产实耗。</p><p><a href="https://github.com/inventree/InvenTree/tree/b686d7cb64e0b09644d9e9afb0ce4997dfde0c1d" target="_blank" rel="noopener noreferrer">查看固定版本源码 ↗</a></p><small>许可证：MIT</small></section></div><details class="guide-details"><summary>流程依据与采用范围</summary><p>本次阅读 10 篇官方流程手册，覆盖销售排产、生产报工、库存交付、质检异常、收款核销和生产结案。</p><ul><li>ERPNext：销售订单、生产计划、生产工单、工序卡、库存单、交货单、销售发票、收款单。</li><li>Odoo：质量检验与不合格处理。</li><li>Microsoft Dynamics 365：生产生命周期与成本结算。</li></ul><p>签收回执、五阶段单页、中文示例与归档册是本次组合设计；未安装上述项目的后台服务，也未连接企业生产账套。采购来料作为已完成的场景前提，演示从销售接单开始。</p><p>各岗位均为演练角色，未模拟账号权限。数量、单价、工时和检验标准均为示例。</p></details><details class="guide-details"><summary>开源许可证与修改说明</summary><p>此 HTML 包含 ERPNext 的改编代码，按 GPL-3.0 提供；Frappe 与 InvenTree 的 MIT 原始版权声明保留。原始源码、固定提交与复用映射随项目保存。源码中的英文许可证原文保留。</p><pre style="white-space:pre-wrap">${esc(document.getElementById('open-source-notices')?.textContent||'详见 assets/third-party/。')}</pre></details>`;
 }
 function archiveMarkup(snapshot,docs){
  const {run:r,metrics:m,sample:s}=snapshot;
  return `<section class="guide-finished"><span class="guide-eyebrow">${esc(r.archive.number)} · ${esc(r.archive.at)}</span><h3>这笔订单已闭环归档</h3><p>${esc(s.customer)}的 5 台办公电脑已交付，工单成本已结转，收款已全部核销。</p>${dataList([['订购／签收','5／'+m.acknowledged+' 台'],['已核销收款',money(m.paidCents)],['待收金额',money(m.outstandingCents)],['成品余量',qty(m.stored-m.shipped)],['操作记录',r.journal.length+' 条'],['归档人',r.archive.keeper]])}<div class="guide-tools"><button type="button" class="button-primary" data-guide-download="html">下载中文归档册</button><button type="button" class="button-secondary" data-guide-download="json">导出单据数据</button><button type="button" class="button-secondary" data-guide-open-view="records">回看关联单据</button></div><details class="guide-details"><summary>查看检验与复检记录</summary>${inspectionHistory(snapshot)}</details><p class="guide-footnote">归档册包含单据字段、批次、报工、发运、签收、收款和全部流转记录，可离线打开。</p></section>`;
 }
 function archiveHTML(payload){
  const scope=payload.documents.filter(d=>!['count','move','wave'].includes(d.key));
  return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>订单闭环归档册</title><style>body{font:16px/1.7 system-ui,"Microsoft YaHei",sans-serif;color:#202124;background:#fff;margin:24px auto;max-width:1100px;padding:0 20px}h1{font-size:28px}h2{font-size:22px;margin:40px 0 12px}h3,h4{font-size:18px}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid #dadce0;padding:8px;text-align:left}dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}dt{color:#5f6368}dd{margin:0}section{break-inside:avoid}.table-scroll{overflow:auto}.guide-change-list{list-style:none;padding:0}.guide-change-list li{display:flex;gap:16px}time{color:#5f6368}@media print{body{margin:0;max-width:none}h2{break-before:auto}}@media(max-width:600px){dl{grid-template-columns:1fr}}</style><body><h1>订单闭环归档册</h1><p>示例业务 · '+esc(payload.sample.sales)+' · '+esc(payload.run.archive.number)+'</p><p>客户：'+esc(payload.sample.customer)+'；归档人：'+esc(payload.run.archive.keeper)+'；归档时间：'+esc(payload.run.archive.at)+'</p>'+dataList([['交付数量',qty(payload.metrics.acknowledged)],['累计收款',money(payload.metrics.paidCents)],['待收金额',money(payload.metrics.outstandingCents)],['成品余量',qty(payload.metrics.stored-payload.metrics.shipped)]])+'<h2>关联单据</h2>'+scope.map(d=>`<section><h3>${esc(d.number)} · ${esc(d.object)} · ${esc(d.status)}</h3>${recordDetail(d)}</section>`).join('')+'<h2>检验与复检记录</h2>'+inspectionHistory(payload)+'<h2>完整流转记录</h2>'+historyMarkup(payload)+'<p>本归档册来自中文离线流程演示，所有名称、数量、金额及标准为示例。</p></body></html>';
 }
 function download(kind){
  const payload=api.export();if(!payload.run.archive)return;
  const content=kind==='html'?archiveHTML(payload):JSON.stringify(payload,null,2);
  const blob=new Blob([content],{type:kind==='html'?'text/html;charset=utf-8':'application/json;charset=utf-8'});
  const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='订单闭环归档册-'+payload.sample.sales+'.'+kind;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function render(focus=''){
  api.activate();const snapshot=api.snapshot(),steps=getSteps(snapshot),step=currentStep(snapshot,steps),docs=api.documents();
  const s=snapshot.sample,draft=snapshot.run.drafts.approve||{};
  const customer=draft.customer??(snapshot.run.approved?s.customer:'示例科技有限公司');
  panel.innerHTML=`<div class="order-heading"><div><strong>${esc(s.sales)}</strong><span>${esc(s.product)} · ${s.quantity} 台</span><span>ERPNext / InvenTree · 离线演练</span></div><details class="order-more"><summary aria-label="订单更多操作"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg></summary><button type="button" class="button-secondary" data-guide-reset>重新演示</button></details></div><div class="order-overview"><div><small>客户</small><span data-order-customer>${esc(customer)}</span></div><div><small>订单金额</small><span data-order-total>${money(Math.round(Number(draft.unit_price??s.unit_price)*100)*s.quantity)}</span></div><div><small>交货日期</small><span data-order-delivery>${esc(draft.delivery??s.delivery)}</span></div><div><small>进度</small><span>${step?esc(phases[step.phase]):'已归档'}</span></div></div>${!snapshot.storageAvailable?'<p class="guide-notice">浏览器限制了本地保存；请保持页面打开并下载归档册。</p>':''}<section id="guide-content" aria-label="订单办理">${formMarkup(snapshot,step,steps,docs)}</section><details id="order-ledger" class="order-support"${ui.ledger?' open':''}><summary>关联单据 <span>${docs.length} 张</span></summary><div id="order-ledger-body">${recordsMarkup(docs)}</div></details><details id="order-history" class="order-support"${ui.history?' open':''}><summary>操作记录 <span>${snapshot.run.journal.length} 条</span></summary>${historyMarkup(snapshot)}</details><details id="order-sources" class="order-support"${ui.sources?' open':''}><summary>接入系统与来源</summary><p>ERPNext 的 17 份原生单据及子表字段已接入本页。中文单据采用固定源码，操作写入当前浏览器的演练状态。</p>${sourcesMarkup()}</details><dialog id="guide-reset-dialog" aria-labelledby="guide-reset-title"><h3 id="guide-reset-title">重新开始这笔演练？</h3><p>将清除本次填写、单据状态和流转记录。已下载的归档册不受影响。</p><div class="guide-tools"><button class="button-secondary" type="button" data-guide-reset-cancel autofocus>取消</button><button class="button-primary" type="button" data-guide-reset-confirm>清空并重新开始</button></div></dialog>`;
  saveUI();
  panel.onclick=event=>{
   const b=event.target.closest('button,[data-guide-open-view]');if(!b)return;
   if(b.hasAttribute('data-guide-open-view')){event.preventDefault();ui.ledger=true;render();panel.querySelector('#order-ledger').scrollIntoView({block:'start'});}
   else if(b.hasAttribute('data-guide-doc')){ui.query='';ui.expanded=b.dataset.guideDoc;ui.ledger=true;render();panel.querySelector(`[data-guide-expand="${ui.expanded}"]`)?.focus();}
   else if(b.hasAttribute('data-guide-expand')){ui.expanded=ui.expanded===b.dataset.guideExpand?'':b.dataset.guideExpand;render();panel.querySelector(`[data-guide-expand="${b.dataset.guideExpand}"]`)?.focus({preventScroll:true});}
   else if(b.hasAttribute('data-guide-system'))api.activate();
   else if(b.hasAttribute('data-guide-reset'))panel.querySelector('#guide-reset-dialog').showModal();
   else if(b.hasAttribute('data-guide-reset-cancel')){panel.querySelector('#guide-reset-dialog').close();panel.querySelector('[data-guide-reset]').focus();}
   else if(b.hasAttribute('data-guide-reset-confirm')){api.reset();ui={receipt:null,query:'',expanded:'',ledger:false,history:false,sources:false,phases:{},steps:{}};render('guide-step-title');}
   else if(b.hasAttribute('data-guide-download'))download(b.dataset.guideDownload);
  };
  panel.querySelector('#guide-reset-dialog').addEventListener('cancel',()=>panel.querySelector('[data-guide-reset]').focus());
  bindForm(panel,snapshot,step,()=>render('guide-step-title'));
  const search=panel.querySelector('#guide-search');search.oninput=()=>{const position=search.selectionStart;ui.query=search.value;render('guide-search');panel.querySelector('#guide-search').setSelectionRange(position,position);};
  for(const detail of panel.querySelectorAll('[data-order-phase],[data-order-step],.order-support')){
   // Listen after insertion; do not let a removed render's queued toggle overwrite state.
   detail.addEventListener('toggle',()=>{if(!detail.isConnected)return;if(detail.hasAttribute('data-order-phase'))ui.phases[detail.dataset.orderPhase]=detail.open;else if(detail.hasAttribute('data-order-step'))ui.steps[detail.dataset.orderStep]=detail.open;else ui[{'order-ledger':'ledger','order-history':'history','order-sources':'sources'}[detail.id]]=detail.open;saveUI();});
  }
  if(focus)panel.querySelector('#'+focus)?.focus({preventScroll:true});
 }
 function bindForm(root,snapshot,step,after){
  const form=root.querySelector('#guide-form');if(!form||!step)return;
  const error=()=>root.querySelector('#guide-error');
  form.addEventListener('input',event=>{
   const values=Object.fromEntries(new FormData(form));api.draft(step.id,values);error().textContent='';event.target.removeAttribute('aria-invalid');
   root.querySelector('#native-form-data').innerHTML=workflowERPForms.content(step,snapshot,values);
   if(step.id==='approve'){
    const valuesBySelector={'[data-order-customer]':values.customer,'[data-order-delivery]':values.delivery,'[data-order-total]':money(Math.round(Number(values.unit_price||0)*100)*snapshot.sample.quantity)};
    for(const [selector,value]of Object.entries(valuesBySelector)){const node=root.querySelector(selector);if(node)node.textContent=value;}
   }
  });
  form.addEventListener('invalid',event=>{event.target.setAttribute('aria-invalid','true');error().textContent='请填写必填项，并核对数量、日期和金额范围。';},true);
  form.onsubmit=event=>{
   event.preventDefault();const fields=Object.fromEntries(new FormData(form));
   if(step.fields.some(f=>!String(fields[f.name]??'').trim())){error().textContent='必填项不能只填空格。';error().focus();return;}
   if(step.id==='release'&&fields.planned_date>snapshot.sample.delivery){error().textContent='计划开工日不能晚于订单交期。';error().focus();return;}
   const command=['first','final'].includes(step.id)?step.id+'-'+(fields.verdict==='hold'?'hold':'pass'):step.command||step.id;
   const result=api.commit(command,fields,step.lot,Number(form.dataset.revision));
   if(!result.ok){error().textContent=result.error;error().focus();return;}
   api.draft(step.id,{});
   const updated=api.snapshot(),next=currentStep(updated,getSteps(updated));
   ui.receipt={id:result.entry.id,summary:fields.verdict==='hold'?'不合格结果已保留，完成整改后在本单登记复检。':next?'已保存。接手：'+next.system+' · '+next.role+'，'+next.title+'。':'单据已封存，可下载归档册。'};
   ui.steps[step.id]=false;
   if(next){ui.steps[next.id]=true;ui.phases[step.phase]=next.phase===step.phase;ui.phases[next.phase]=true;}
   saveUI();after();
  };
 }
 function mountSystem(ft,target,doc){
  if(!api.isActive()||!doc)return;
  const snapshot=api.snapshot(),steps=getSteps(snapshot),active=currentStep(snapshot,steps),selected=steps.find(s=>s.doc===doc.key);
  if(!selected)return;
  const detail=target.querySelector('#training-record-detail');if(!detail)return;
  const existing=detail.innerHTML;
  if(active?.doc===doc.key){
   detail.innerHTML=`<div class="order-system-work">${inlineReceipt(snapshot)}${activeForm(snapshot,active,steps,api.documents())}</div><details class="order-support"><summary>单据状态与关联记录</summary>${existing}</details>`;
   bindForm(detail,snapshot,active,()=>{training.renderFeature(ft,target);target.querySelector('#guide-step-title')?.focus({preventScroll:true});});
  }else{
   const native=workflowERPForms.content(selected,snapshot);
   const nextDoc=api.documents().find(d=>d.key===active?.doc);
   detail.insertAdjacentHTML('afterbegin',`<div class="order-system-work">${inlineReceipt(snapshot)}<p class="order-context">${esc(workflowERPForms.source(selected))} · 同一订单 ${esc(snapshot.sample.sales)}</p>${native}${nextDoc?`<p class="order-wait">当前办理：<button class="text-button" type="button" data-feature="${esc(nextDoc.feature)}" data-record="${esc(nextDoc.key)}">${esc(active.title)} · ${esc(active.system)}</button></p>`:''}</div>`);
  }
 }
 training.setOrderAdapter(mountSystem);
 return {render};
}
