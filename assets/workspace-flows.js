/* Business form definitions and transitions for the explicitly local example ledger. */
'use strict';
function createWorkflowEngine(ctx) {
 const {seed,all,get,add,update,integer,money,required,date,consume}=ctx;
 const f=(name,label,type='text',extra={})=>({name,label,type,...extra});
 const opt=(name,label,options,extra={})=>f(name,label,'text',{options,...extra});
 const n=(name,label,min=0,step=1)=>f(name,label,'number',{min,step});
 const memo=(name='reason',label='申请事由')=>f(name,label,'text',{multiline:true,full:true});
 const people=seed.people,departments=['销售部','采购部','生产部','仓储部','财务部','人事部'];
 const employee=()=>opt('name','申请人',people);
 const department=()=>opt('department','部门',departments);
 const owner=()=>opt('owner','经办人',people);
 const product=()=>opt('product','物料',all('products').map(r=>[r.id,r.id+' · '+r.name]));
 const stockOptions=()=>all('inventory').filter(r=>r.status==='可用').map(r=>[r.id,`${r.item} · ${r.bin} · ${r.batch}`]);
 const binOptions=()=>all('bins').filter(r=>r.status==='启用').map(r=>[r.bin,r.bin+' · '+r.warehouse]);
 const stockField=()=>opt('stock','库存批次',stockOptions(),{full:true});
 const defs={
  sales:{name:'销售订单',prefix:'SO',page:'sales-02',pending:['待审核'],approved:'已确认'},
  purchases:{name:'采购订单',prefix:'PO',page:'procurement-02',pending:['待审核','待财务复核'],approved:'待到货',threshold:50000},
  customers:{name:'客户',prefix:'CUS',page:'ops-01',master:true,initial:'正常',fields:()=>[f('name','客户名称'),f('contact','联系人'),f('region','所在地区'),opt('terms','结算方式',['月结30天','月结60天','款到发货']),n('limit','信用额度',0,.01),owner()],defaults:{name:'启明智能科技有限公司',contact:'李明',region:'上海',terms:'月结30天',limit:100000,balance:0}},
  products:{name:'物料',prefix:'ITEM',page:'ops-09',master:true,initial:'启用',fields:()=>[f('name','物料名称'),f('spec','规格型号'),opt('category','物料分类',['成品','半成品','原材料']),opt('unit','库存单位',['台','套','件','个']),n('price','参考单价',.01,.01),owner()],defaults:{name:'办公电脑扩展套装',spec:'标准型',category:'成品',unit:'套',price:199}},
  suppliers:{name:'供应商',prefix:'SUP',page:'procurement-01',pending:['待审核'],approved:'合格',fields:()=>[f('name','供应商名称'),opt('category','供应类别',['电子元件','结构件','包装材料','物流服务']),f('contact','联系人'),opt('rating','评估等级',['A级','B级','C级']),opt('terms','结算方式',['月结30天','月结60天','款到发货']),memo('reason','准入说明'),owner()],defaults:{name:'华联电子有限公司',category:'电子元件',contact:'李明',rating:'B级',terms:'月结30天',reason:'资质及样品已完成初审'}},
  bins:{name:'库位',prefix:'BIN',page:'warehouse-11',master:true,initial:'启用',fields:()=>[opt('warehouse','所属仓库',['成品仓','原料仓','三方仓']),f('bin','库位编码'),f('zone','存储分区'),n('capacity','容量',1),owner()],defaults:{warehouse:'成品仓',bin:'FG-D-01',zone:'成品存储区',capacity:500,occupied:0}},
  employees:{name:'员工',prefix:'EMP',page:'hr-01',master:true,initial:'在职',fields:()=>[f('name','姓名'),department(),f('job','岗位'),f('joined','入职日期'),opt('employment','用工类型',['全职','兼职','劳务']),owner()],defaults:{name:'李明',department:'生产部',job:'装配技师',joined:seed.asOf,employment:'全职'}},
  assets:{name:'资产',prefix:'AST',page:'maintenance-02',master:true,initial:'在用',fields:()=>[f('name','资产名称'),opt('category','资产类别',['生产设备','办公设备','运输设备']),f('location','所在位置'),opt('custodian','保管人',people),n('cost','原值',.01,.01),owner()],defaults:{name:'扭矩检测仪',category:'生产设备',location:'装配一线',custodian:'赵磊',cost:8000,net:8000}},
  counts:{name:'盘点单',prefix:'IC',page:'warehouse-04',pending:['待复核'],editable:['盘点中'],approved:'已完成',fields:()=>[stockField(),n('counted','实盘数量'),memo('reason','差异原因'),owner()],defaults:{counted:24,reason:'实物复盘确认'}},
  transfers:{name:'移库单',prefix:'TR',page:'warehouse-05',pending:['待审核'],approved:'待执行',fields:()=>[stockField(),n('qty','移库数量',1),opt('to','目标库位',binOptions()),memo('reason','移库原因'),owner()],defaults:{qty:2,to:'FG-A-03',reason:'库位整理'}},
  leave:{name:'请假申请',prefix:'LV',page:'hr-04',pending:['待审批'],approved:'已批准',fields:()=>[employee(),department(),opt('type','申请类型',['年假','事假','病假','加班']),f('start','开始时间'),n('hours','时长（小时）',.5,.5),memo(),owner()],defaults:{name:'陈颖',department:'销售部',type:'年假',start:'2026-12-01 09:00',hours:8,reason:'家庭事务'}},
  expenses:{name:'报销单',prefix:'EXP',page:'admin-02',pending:['待审批','待财务复核'],approved:'待付款',threshold:5000,fields:()=>[employee(),department(),opt('category','费用类别',['差旅费','交通费','办公费','业务招待费']),n('amount','申请金额',.01,.01),n('receipts','票据张数',1),memo('reason','费用事由'),owner()],defaults:{name:'陈颖',department:'销售部',category:'差旅费',amount:2680,receipts:3,reason:'客户项目现场交付差旅'}},
  changes:{name:'项目变更',prefix:'CR',page:'project-02',pending:['待审批'],approved:'已批准',fields:()=>[opt('project','所属项目',all('projects').map(r=>[r.id,r.name])),f('subject','变更主题'),n('amount','追加预算',0,.01),n('days','延期天数'),opt('applicant','申请人',people),memo('reason','变更原因'),owner()],defaults:{project:'PRJ-2611-001',subject:'增加终端数量',amount:42000,days:3,applicant:'陈颖',reason:'客户追加采购需求'}},
  journals:{name:'会计凭证',prefix:'GL',page:'finance-04',pending:['待审核'],approved:'已记账',fields:()=>[f('subject','摘要'),f('account','会计科目'),n('debit','借方金额',.01,.01),n('credit','贷方金额',.01,.01),f('source','来源单据'),owner()],defaults:{subject:'销售收入确认',account:'主营业务收入',debit:21000,credit:21000,source:'SINV-261127-01'}},
  payroll:{name:'薪资单',prefix:'SAL',page:'hr-02',pending:['待审核'],editable:['待核对'],approved:'待发放',fields:()=>[employee(),department(),n('attendance','计薪天数'),n('base','基本工资',.01,.01),n('bonus','绩效奖金',0,.01),owner()],defaults:{name:'陈颖',department:'销售部',attendance:22,base:6000,bonus:1200}},
  budgets:{name:'预算申请',prefix:'BUD',page:'finance-11',pending:['待审核'],approved:'执行中',fields:()=>[department(),f('item','预算项目'),n('budget','预算金额',.01,.01),memo(),owner()],defaults:{department:'销售部',item:'市场推广',budget:360000,actual:0,reason:'年度经营预算'}},
  boms:{name:'版本申请',prefix:'BOM',page:'engineering-01',pending:['待审核'],approved:'已发布',fields:()=>[product(),f('revision','版本号'),n('components','组件数量',1),f('effective','生效日期'),memo('reason','版本变更说明'),owner()],defaults:{product:'FG-PC01',revision:'A.4',components:5,effective:'2026-12-01',reason:'更新工艺文件及物料版本'}},
  supplier_delivery:{name:'送货通知',prefix:'ASN',page:'procurement-06',pending:['待确认'],approved:'运输中',fields:()=>[opt('reference','采购订单',all('purchases').filter(r=>['待到货','部分收货'].includes(r.status)).map(r=>[r.id,r.id+' · '+r.supplier])),n('qty','计划送货数量',1),f('eta','预计到货日期'),owner()],defaults:{qty:10,eta:'2026-11-30'}},
  opportunities:{name:'商机',prefix:'OPP',page:'sales-01',master:true,initial:'需求沟通',fields:()=>[opt('customer','客户',all('customers').map(r=>r.name)),f('subject','商机名称'),n('amount','预计金额',.01,.01),n('probability','赢单概率',0),f('closing','预计签约日期'),owner()],defaults:{customer:seed.customers[0],subject:'办公设备更新',amount:84000,probability:60,closing:'2026-12-10'}},
  maintenance:{name:'维修单',prefix:'WO',page:'maintenance-01',master:true,initial:'待派修',fields:()=>[opt('asset','设备',all('assets').map(r=>[r.id,r.name])),f('fault','故障现象'),opt('priority','优先级',['普通','高','紧急']),owner()],defaults:{asset:'AST-2611-001',fault:'扭矩偏低',priority:'高',hours:0}},
  services:{name:'服务工单',prefix:'SR',page:'service-01',master:true,initial:'待分配',fields:()=>[opt('customer','客户',all('customers').map(r=>r.name)),f('subject','服务事项'),opt('priority','优先级',['普通','高','紧急']),opt('assignee','处理人',people),f('due','完成期限'),owner()],defaults:{customer:seed.customers[0],subject:'现场安装',priority:'普通',assignee:'张敏',due:'2026-12-01'}},
  projects:{name:'项目',prefix:'PRJ',page:'project-01',master:true,initial:'执行中',fields:()=>[f('name','项目名称'),opt('customer','客户',all('customers').map(r=>r.name)),n('budget','合同预算',.01,.01),f('due','交付日期'),owner()],defaults:{name:'智慧办公二期',customer:seed.customers[0],budget:120000,spent:0,progress:0,due:'2026-12-20'}},
  handovers:{name:'交接单',prefix:'HO',page:'admin-03',master:true,initial:'待交接',fields:()=>[employee(),opt('type','交接类型',['入职领用','岗位交接','离职交接']),f('items','交接物品','text',{full:true}),opt('receiver','接收人',people),f('due','截止日期'),owner()],defaults:{name:'陈颖',type:'岗位交接',items:'客户合同及项目资料',receiver:'周凯',due:'2026-12-01'}},
  nonconformance:{name:'不合格品单',prefix:'NCR',page:'quality-04',master:true,initial:'待处置',fields:()=>[opt('reference','检验单',all('inspections').map(r=>[r.id,r.id+' · '+r.item])),n('qty','不合格数量',1),f('defect','缺陷描述'),owner()],defaults:{reference:'QI-261127-01',qty:1,defect:'外壳划伤',disposition:'待判定'}},
  retail:{name:'销售小票',prefix:'POS',page:'ops-08',initial:'草稿',fields:()=>[opt('store','门店',['上海直营店','苏州体验店']),opt('sku','商品',all('products').filter(r=>r.category==='成品').map(r=>[r.id,r.name])),n('qty','销售数量',1),n('price','销售单价',.01,.01),owner()],defaults:{store:'上海直营店',sku:'FG-PC01',qty:1,price:4200,method:'待收款'}}
 };
 const definition=t=>defs[t];
 const pending=(t,r)=>!!r&&!!defs[t]?.pending?.includes(r.status);
 const editable=(t,r)=>!!defs[t]&&(!r||((defs[t].master&&!['已完成','已关闭','已赢单'].includes(r.status))||['草稿','已退回',...(defs[t].editable||[])].includes(r.status)));
 const formAction=(id,label)=>({id,label,form:true});
 function actions(t,r) {
  if(!r)return [];
  const d=defs[t];
  if(!d)return null;
  const result=[];
  if(pending(t,r))return [formAction('review',r.status==='待财务复核'?'财务复核':'审核'),formAction('withdraw','撤回修改')];
  if(editable(t,r))result.push(formAction('edit',t==='counts'?'录入盘点':'编辑'));
  if(!d.master&&['草稿','已退回',...(d.editable||[])].includes(r.status)&&d.pending)result.push({id:'submit',label:'提交审核'});
  if(t==='sales'){
   if(r.status==='已确认')result.push({id:'release',label:'下达生产'});
   if(['已确认','生产中','部分发货'].includes(r.status)&&r.shipped<r.qty)result.push(formAction('delivery','新建出库单'));
   if(r.shipped>0&&!all('invoices').some(i=>i.sales===r.id))result.push({id:'invoice',label:'登记应收'});
  }
  if(t==='purchases'&&['待到货','部分收货'].includes(r.status)&&r.received<r.qty)result.push(formAction('arrival','登记收货'));
  if(t==='transfers'&&r.status==='待执行')result.push(formAction('move','执行移库'));
  if(t==='expenses'&&r.status==='待付款')result.push(formAction('pay','登记付款'));
  if(t==='payroll'&&['待发放','已核对'].includes(r.status))result.push(formAction('pay','登记发放'));
  if(t==='supplier_delivery'&&r.status==='运输中')result.push(formAction('arrival','登记到货'));
  if(t==='opportunities'&&!['已赢单','已失单'].includes(r.status))result.unshift(formAction('followup','登记跟进'));
  if(t==='maintenance'){
   if(r.status==='待派修')result.unshift(formAction('assign','派修'));
   if(r.status==='维修中')result.unshift(formAction('repair','登记维修'));
   if(r.status==='待复机')result.unshift(formAction('restore','复机验收'));
  }
  if(t==='services'&&r.status!=='已完成')result.unshift(formAction(r.status==='待分配'?'assign':'service-result',r.status==='待分配'?'分配工单':'登记处理'));
  if(t==='projects'&&r.status!=='已完成')result.unshift(formAction('progress','更新进度'));
  if(t==='handovers'&&r.status!=='已完成')result.unshift(formAction('handover','确认交接'));
  if(t==='nonconformance'&&r.status!=='已关闭')result.unshift(formAction('disposition',r.status==='待处置'?'填写处置':'登记结果'));
  if(t==='retail'&&r.status==='草稿')result.push(formAction('settle','登记收银'));
  if(t==='budgets'&&r.status==='执行中')result.push(formAction('adjust','申请调增'));
  if(t==='boms'&&r.status==='已发布')result.push(formAction('revision','新建修订'));
  if(t==='changes'&&r.status==='已批准')result.push(formAction('complete-change','登记实施'));
  return result;
 }
 function reviewers(t,r){
  let list=r.status==='待财务复核'||['journals','payroll','budgets'].includes(t)?['徐静','王宁']:['counts','transfers'].includes(t)?['赵磊','林晓']:['周凯','林晓'];
  return list.filter(x=>x!==applicant(t,r));
 }
 const applicant=(t,r)=>['expenses','leave','payroll'].includes(t)?r.name:t==='changes'?r.applicant:r.owner;
 function form(t,action,r) {
  const d=defs[t];let fields=[],values={},title='',submit='确认登记',save=false;
  if(['new','edit','revision'].includes(action)&&d?.fields){
   fields=d.fields();values={owner:'陈颖',...d.defaults,...(r||{})};title=(action==='new'?'新建':action==='revision'?'新建修订':'编辑')+d.name;save=true;submit=d.pending?'提交审核':'保存';
   if(action==='revision'){values.revisionOf=r.id;values.sourceVersion=r.version;values.revision=r.revision+'.1';delete values.id;}
   for(const field of fields)if(field.options&&values[field.name]===undefined)values[field.name]=Array.isArray(field.options[0])?field.options[0][0]:field.options[0];
   if(t==='counts'||t==='transfers'){
    const stock=get('inventory',values.stock)||all('inventory').find(s=>s.item===r?.item&&s.bin===(r?.bin||r?.from))||all('inventory')[0];
    values.stock=stock.id;if(!r&&t==='counts')values.counted=stock.qty;
   }
  }else if(action==='review'&&pending(t,r)){
   title=r.status==='待财务复核'?'财务复核':'审核'+d.name;
   fields=[opt('reviewer','审批人',reviewers(t,r)),opt('decision','审批决定',[['approve','通过'],['reject','退回修改']]),memo('opinion','审批意见')];
   values={reviewer:reviewers(t,r)[0],decision:'approve',opinion:''};submit='确认通过';
   if(t==='expenses'){fields.splice(2,0,n('approvedAmount','核准金额',.01,.01));values.approvedAmount=r.approvedAmount??r.amount;}
  }else if(action==='withdraw'){title='撤回修改';fields=[memo('opinion','撤回原因'),owner()];values={opinion:'',owner:r.owner};submit='确认撤回';
  }else if(action==='arrival'){
   const po=t==='purchases'?r:get('purchases',r.reference);if(!po)return null;
   title='登记采购收货';fields=[n('qty','本次合格数量',1),n('rejected','拒收数量'),f('batch','批次号'),opt('bin','收货库位',binOptions()),owner(),memo('notes','收货备注')];fields.at(-1).required=false;
   values={qty:Math.min(t==='purchases'?10:r.qty,Math.max(1,po.qty-po.received)),rejected:0,batch:'LOT-'+seed.asOf.replaceAll('-','')+'-'+String(all('inbound').length+1).padStart(3,'0'),bin:all('bins').find(b=>b.warehouse==='原料仓')?.bin||'RM-A-01',owner:'赵磊',notes:''};submit='确认收货';
  }else if(action==='move'){title='执行移库';fields=[owner(),memo('notes','执行记录')];values={owner:'赵磊',notes:''};submit='确认移库';
  }else if(action==='pay'){title=t==='expenses'?'登记报销付款':'登记薪资发放';fields=[opt('account','付款账户',['招商银行 · 0086','工商银行 · 1028']),f('reference','银行流水号'),owner()];values={account:'招商银行 · 0086',reference:'',owner:'徐静'};submit='确认登记';
  }else if(action==='followup'){title='登记商机跟进';fields=[opt('stage','商机阶段',['需求沟通','方案报价','商务谈判','已赢单','已失单']),n('probability','赢单概率',0),f('closing','预计签约日期'),memo('notes','跟进内容'),owner()];values={stage:r.status,probability:r.probability,closing:r.closing,notes:'',owner:r.owner};
  }else if(action==='assign'){title=t==='maintenance'?'维修派工':'工单分配';fields=[opt('assignee','处理人',people),f('due','计划完成日期'),memo('notes','派工事项')];values={assignee:'张敏',due:'2026-11-30',notes:''};submit='确认派工';
  }else if(action==='repair'){title='登记维修结果';fields=[n('hours','维修工时',.01,.01),memo('notes','维修内容'),owner()];values={hours:2,notes:'',owner:r.assignee||r.owner};submit='提交复机验收';
  }else if(action==='restore'){title='复机验收';fields=[opt('result','验收结果',['通过','返修']),memo('notes','验收记录'),owner()];values={result:'通过',notes:'',owner:r.owner};submit='确认验收';
  }else if(action==='service-result'){title='登记服务结果';fields=[opt('result','处理结果',['处理中','待验收','已完成']),memo('notes','处理内容'),owner()];values={result:'待验收',notes:'',owner:r.assignee||r.owner};
  }else if(action==='progress'){title='更新项目进度';fields=[n('progress','完成进度（%）'),n('spent','累计支出',0,.01),memo('notes','进度记录'),owner()];values={progress:r.progress,spent:r.spent,notes:'',owner:r.owner};
  }else if(action==='handover'){title='确认交接';fields=[opt('receiver','接收人',people),memo('notes','交接确认记录')];values={receiver:r.receiver,notes:''};submit='确认接收';
  }else if(action==='disposition'){title='不合格品处置';fields=[opt('disposition','处置方式',['返工','报废','让步接收','退供应商']),opt('result','处理状态',['处理中','已关闭']),memo('notes','处置记录'),owner()];values={disposition:r.disposition==='待判定'?'返工':r.disposition,result:r.status==='待处置'?'处理中':'已关闭',notes:'',owner:r.owner};
  }else if(action==='settle'){title='登记收银';fields=[opt('method','收款方式',['微信支付','支付宝','银行卡','现金']),f('reference','收款凭据号'),owner()];values={method:'微信支付',reference:'',owner:r.owner};submit='确认收银';
  }else if(action==='adjust'){title='申请预算调增';fields=[n('increase','调增金额',.01,.01),memo(),owner()];values={increase:10000,reason:'',owner:r.owner};submit='提交审核';
  }else if(action==='complete-change'){title='登记变更实施';fields=[memo('notes','实施记录'),owner()];values={notes:'',owner:r.owner};submit='确认实施';
  }else if(action==='shelve'){title='确认上架';fields=[opt('bin','上架库位',binOptions()),owner(),memo('notes','上架记录')];fields.at(-1).required=false;values={bin:r.bin,owner:'赵磊',notes:''};submit='确认上架';
  }else if(action==='ship'){title='确认发运';fields=[opt('carrier','承运商',['顺丰速运','德邦物流','客户自提']),f('tracking','运单号 / 提货单号'),owner()];values={carrier:r.carrier,tracking:r.tracking,owner:r.owner};submit='确认发运';
  }else if(action==='acknowledge'){title='登记签收';fields=[f('receiver','签收人'),f('signedAt','签收日期'),memo('notes','签收记录')];values={receiver:'',signedAt:seed.asOf,notes:''};submit='确认签收';
  }else return null;
  return {title,fields,values,submit,save,approval:action==='review',policy:d||null};
 }
 function validateFields(fields,values){
  const output={};
  for(const field of fields){
   const raw=values[field.name];
   if(field.type==='number'){
    const number=Number(raw);if(raw===''||raw===undefined||!Number.isFinite(number)||number<(field.min??0)||number>1000000000||(field.step===1&&!Number.isSafeInteger(number)))throw Error('请检查'+field.label);
    if(field.step===.01&&Math.abs(number*100-Math.round(number*100))>1e-6)throw Error(field.label+'最多两位小数');
    output[field.name]=number;
   }else{
    const text=field.required===false?String(raw??'').trim():required(raw,field.label);
    if(field.options&&!field.options.some(o=>String(Array.isArray(o)?o[0]:o)===text))throw Error('请选择有效的'+field.label);
    output[field.name]=text;
   }
  }
  return output;
 }
 function stockFor(data,row){return data.tables.inventory.find(s=>s.id===row.stock)||data.tables.inventory.find(s=>s.item===row.item&&s.bin===(row.bin||row.from)&&(!row.warehouse||s.warehouse===row.warehouse));}
 function verifyRecord(t,row,data){
  if(t==='journals'&&Math.round(row.debit*100)!==Math.round(row.credit*100))throw Error('凭证借贷金额必须相等');
  if(t==='counts'&&row.counted<0)throw Error('实盘数量不能小于 0');
  if(t==='changes'&&!data.tables.projects.some(p=>p.id===row.project))throw Error('关联项目不存在');
  if(t==='opportunities'&&row.probability>100)throw Error('赢单概率不能超过 100%');
  if(t==='leave'){
   if(!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(row.start)||!Number.isFinite(Date.parse(row.start.replace(' ','T'))))throw Error('开始时间格式为 YYYY-MM-DD HH:mm');
   date(row.start.slice(0,10));if(row.hours>744)throw Error('申请时长不能超过 744 小时');
   const begin=Date.parse(row.start.replace(' ','T')),end=begin+row.hours*3600000;
   if(data.tables.leave.some(x=>x.id!==row.id&&x.name===row.name&&['待审批','已批准'].includes(x.status)&&Date.parse(x.start.replace(' ','T'))<end&&Date.parse(x.start.replace(' ','T'))+x.hours*3600000>begin))throw Error('与该员工已有的请假或加班时间重叠');
  }
  for(const key of ['effective','closing','joined','due','eta'])if(row[key])date(row[key]);
 }
 function save(data,t,r,values,submitNow=false){
  const d=defs[t];if(!d?.fields)throw Error('该台账不支持直接填写');
  if(!editable(t,r))throw Error('当前单据不可修改，请先撤回');
  const clean=validateFields(d.fields(),values);
  const common={...(!r?d.defaults:{}),...clean};
  if(t==='expenses'&&r)delete r.approvedAmount;
  if(t==='counts'||t==='transfers'){
   const stock=data.tables.inventory.find(s=>s.id===clean.stock&&s.status==='可用');if(!stock)throw Error('库存批次不存在');
   Object.assign(common,{stock:stock.id,product:stock.product,item:stock.item,batch:stock.batch,warehouse:stock.warehouse,stockVersion:stock.version,book:stock.qty});
   if(t==='counts')Object.assign(common,{bin:stock.bin,difference:common.counted-stock.qty});
   else{common.from=stock.bin;if(common.to===stock.bin)throw Error('目标库位不能与来源库位相同');if(common.qty>stock.qty-stock.reserved)throw Error('移库数量超过可用库存');}
  }
  if(t==='supplier_delivery'){
   const po=data.tables.purchases.find(p=>p.id===common.reference);if(!po||!['待到货','部分收货'].includes(po.status))throw Error('采购单尚未审核通过或已收完');
   if(common.qty>po.qty-po.received)throw Error('送货数量不能超过订单未收数量');Object.assign(common,{supplier:po.supplier,product:po.product,item:po.item});
  }
  if(t==='boms'){const p=data.tables.products.find(p=>p.id===common.product);common.item=p.name;
   if(data.tables.boms.some(b=>b.id!==r?.id&&b.product===common.product&&b.revision===common.revision))throw Error('该物料版本号已存在');
   if(values.revisionOf){const source=data.tables.boms.find(b=>b.id===values.revisionOf);if(!source||source.status!=='已发布'||source.version!==values.sourceVersion)throw Error('来源版本已变化，请重新打开修订');common.revisionOf=source.id;}
  }
  if(t==='bins'&&data.tables.bins.some(b=>b.id!==r?.id&&b.bin===common.bin))throw Error('库位编码已存在');
  if(t==='payroll')common.total=Math.round((common.base+common.bonus)*100)/100;
  if(t==='budgets')common.remaining=Math.round((common.budget-(r?.actual||0))*100)/100;
  if(t==='budgets'&&r?.adjusts){const base=data.tables.budgets.find(b=>b.id===r.adjusts);if(!base||common.budget<=base.budget)throw Error('调增后预算必须高于当前预算');common.increase=Math.round((common.budget-base.budget)*100)/100;common.sourceVersion=base.version;}
  if(t==='retail'){const p=data.tables.products.find(x=>x.id===common.sku);common.product=p.name;common.amount=Math.round(common.qty*common.price*100)/100;}
  if(t==='maintenance')common.name=data.tables.assets.find(a=>a.id===common.asset)?.name||r?.name;
  if(t==='nonconformance'){const inspection=data.tables.inspections.find(i=>i.id===common.reference);if(!inspection||common.qty>inspection.qty)throw Error('不合格数量不能超过送检数量');common.item=inspection.item;}
  verifyRecord(t,{...r,...common},data);
  if(r){update(r,common);}else r=add(data,t,d.prefix,{...common,status:d.initial||'草稿'});
  if(submitNow&&d.pending)submit(data,t,r);
  return r;
 }
 function submit(data,t,r){const d=defs[t];if(!d?.pending)throw Error('该记录不需要审批');if(!['草稿','已退回',...(d.editable||[])].includes(r.status))throw Error('当前单据不能提交审核');verifyRecord(t,r,data);update(r,{status:d.pending[0],submittedBy:applicant(t,r),submittedAt:new Date().toISOString()});}
 function review(data,t,r,v){
  const d=defs[t];if(!pending(t,r))throw Error('当前单据状态不支持审核');
  const reviewer=required(v.reviewer,'审批人'),opinion=required(v.opinion,'审批意见');
  if(reviewer===applicant(t,r))throw Error('申请人本人不能审批');
  if(!reviewers(t,r).includes(reviewer))throw Error('请选择当前审批环节的审批人');
  if(!['approve','reject'].includes(v.decision))throw Error('请选择审批决定');
  if(v.decision==='reject'){update(r,{status:'已退回',reviewer,reviewNote:opinion});return;}
  verifyRecord(t,r,data);
  if(t==='expenses'){
   const sanctioned=money(v.approvedAmount,'核准金额')/100;if(sanctioned>(r.approvedAmount??r.amount)||sanctioned>r.amount)throw Error('核准金额不能超过本环节待核准金额');r.approvedAmount=sanctioned;
  }
  if(d.threshold&&r.amount>d.threshold&&r.status!=='待财务复核'){update(r,{status:'待财务复核',reviewer,reviewNote:opinion});return;}
  if(t==='counts'){
   const stock=stockFor(data,r);if(!stock)throw Error('盘点库存批次不存在，请撤回重新录入');
   if(stock.qty!==r.book||(r.stockVersion!==undefined&&r.stockVersion!==stock.version))throw Error('盘点后库存已变化，请撤回并重新盘点');
   if(r.counted<stock.reserved)throw Error('实盘数量不能低于已占用库存 '+stock.reserved);
   update(stock,{qty:r.counted});r.stock=stock.id;r.difference=r.counted-r.book;
  }
  if(t==='changes'){
   const p=data.tables.projects.find(p=>p.id===r.project);if(r.applied)throw Error('变更已生效');
   const due=new Date(p.due+'T00:00:00Z');due.setUTCDate(due.getUTCDate()+r.days);
   update(p,{budget:Math.round((p.budget+r.amount)*100)/100,due:due.toISOString().slice(0,10)});r.applied=true;
  }
  if(t==='budgets'&&r.adjusts){const original=data.tables.budgets.find(x=>x.id===r.adjusts);if(!original||original.version!==r.sourceVersion)throw Error('原预算已变化，请退回后重新申请');update(original,{budget:original.budget+r.increase,remaining:original.remaining+r.increase});}
  if(t==='boms')for(const old of data.tables.boms.filter(x=>x.id!==r.id&&x.product===r.product&&x.status==='已发布'))update(old,{status:'已停用'});
  update(r,{status:t==='budgets'&&r.adjusts?'已生效':d.approved,reviewer,reviewNote:opinion});
 }
 function receive(data,t,r,v){
  const po=t==='purchases'?r:data.tables.purchases.find(x=>x.id===r.reference);
  if(!po||!['待到货','部分收货'].includes(po.status))throw Error('采购单不可收货');
  const qty=integer(v.qty,'合格数量'),rejected=integer(v.rejected||0,'拒收数量',0);
  if(qty+rejected>po.qty-po.received)throw Error('本次到货数量不能超过订单未收数量 '+(po.qty-po.received));
  if(t==='supplier_delivery'&&qty+rejected>r.qty)throw Error('到货数量不能超过送货通知数量');
  const bin=data.tables.bins.find(b=>b.bin===v.bin&&b.status==='启用');if(!bin)throw Error('请选择有效收货库位');
  const batch=required(v.batch,'批次号'),receiver=required(v.owner,'收货人');
  add(data,'inbound','IN',{reference:po.id,product:po.product,item:po.item,qty,rejected,warehouse:bin.warehouse,bin:bin.bin,batch,type:'采购入库',owner:receiver,status:'待上架',notes:String(v.notes||'')});
  update(po,{received:po.received+qty,status:po.received+qty===po.qty?'已收货':'部分收货'});
  if(t!=='purchases')update(r,{status:'已到货',received:qty,rejected});
 }
 function execute(data,t,r,action,v){
  if(action==='submit'&&defs[t]?.pending){submit(data,t,r);return true;}
  if(action==='review'){review(data,t,r,v);return true;}
  if(action==='withdraw'){update(r,{status:'草稿',reviewNote:required(v.opinion,'撤回原因')});return true;}
  if(action==='arrival'){receive(data,t,r,v);return true;}
  if(action==='move'){
   const stock=stockFor(data,r);if(!stock||stock.qty-stock.reserved<r.qty)throw Error('来源批次可用库存不足');
   const target=data.tables.bins.find(b=>b.bin===r.to&&b.status==='启用');if(!target||target.bin===stock.bin)throw Error('目标库位不可用');
   const operator=required(v.owner,'执行人'),note=required(v.notes,'执行记录');
   const dest=data.tables.inventory.find(s=>s.product===stock.product&&s.batch===stock.batch&&s.bin===target.bin);
   update(stock,{qty:stock.qty-r.qty});if(dest)update(dest,{qty:dest.qty+r.qty});else add(data,'inventory','STK',{product:stock.product,item:stock.item,spec:stock.spec,warehouse:target.warehouse,bin:target.bin,batch:stock.batch,qty:r.qty,reserved:0,unit:stock.unit,price:stock.price,status:'可用'});
   update(r,{status:'已完成',owner:operator,notes:note});return true;
  }
  if(action==='pay'){
   const reference=required(v.reference,'银行流水号');if(['expenses','payroll'].some(table=>data.tables[table].some(x=>x.paymentReference?.toUpperCase()===reference.toUpperCase()))||data.tables.payments.some(x=>x.reference?.toUpperCase()===reference.toUpperCase()))throw Error('该银行流水已登记');
   update(r,{status:t==='expenses'?'已支付':'已发放',paidAmount:t==='expenses'?(r.approvedAmount??r.amount):r.total,paymentReference:reference,account:required(v.account,'付款账户'),paidBy:required(v.owner,'付款人')});return true;
  }
  if(action==='adjust'){
   const increase=money(v.increase,'调增金额')/100;update(r,{});return add(data,'budgets','BUD',{department:r.department,item:r.item,budget:r.budget+increase,actual:0,remaining:r.budget+increase,adjusts:r.id,sourceVersion:r.version,increase,reason:required(v.reason,'申请事由'),owner:required(v.owner,'经办人'),status:'待审核'});
  }
  const spec=form(t,action,r);
  if(!spec||['new','edit','review','shelve','ship','acknowledge'].includes(action))return false;
  const x=validateFields(spec.fields,v);
  if(action==='followup'){if(x.probability>100)throw Error('赢单概率不能超过 100%');date(x.closing);update(r,{...x,status:x.stage});}
  else if(action==='assign'){date(x.due);update(r,{...x,status:t==='maintenance'?'维修中':'处理中'});}
  else if(action==='repair'){if(x.hours>744)throw Error('工时不能超过 744 小时');update(r,{...x,status:'待复机'});}
  else if(action==='restore')update(r,{...x,status:x.result==='通过'?'已完成':'维修中'});
  else if(action==='service-result')update(r,{...x,status:x.result});
  else if(action==='progress'){if(x.progress>100)throw Error('进度不能超过 100%');update(r,{...x,status:x.progress===100?'待验收':'执行中'});}
  else if(action==='handover')update(r,{...x,status:'已完成'});
  else if(action==='disposition')update(r,{...x,status:x.result});
  else if(action==='complete-change')update(r,{...x,status:'已实施'});
  else if(action==='settle'){
   if(data.tables.retail.some(s=>s.id!==r.id&&s.reference===x.reference))throw Error('该收款凭据已登记');consume(data,r.sku,r.qty);update(r,{...x,status:'已完成'});
  }else return false;
  return true;
 }
 return {definition,actions,form,editable,pending,save,submit,execute,validateFields};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createWorkflowEngine};
