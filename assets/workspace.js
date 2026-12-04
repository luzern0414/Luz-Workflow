/* Business workspace UI: system tabs -> vertical business tabs -> live local registers. */
(() => {
 'use strict';
 const data=JSON.parse(document.getElementById('workspace-data').textContent);
 const store=createBusinessStore(data,localStorage);
 const $=id=>document.getElementById(id);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const money=v=>new Intl.NumberFormat('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(v)||0);
 const num=v=>new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(Number(v)||0);
 const icon=(name,cls='')=>`<svg class="ui-icon ${cls}" viewBox="0 0 24 24" data-icon="${name}" aria-hidden="true" focusable="false"><use href="#icon-${name}"></use></svg>`;
 const shortNames={erp:'企业资源',wms:'仓储',mes:'制造',qms:'质量',plm:'产品',srm:'供应商',crm:'客户',oms:'订单',tms:'运输',eam:'设备',hr:'人事',oa:'办公',pms:'项目',pos:'零售',bi:'经营'};
 const order=['erp','wms','mes','qms','plm','srm','crm','oms','tms','eam','hr','oa','pms','pos','bi'];
 const defaults={erp:'sales-02',wms:'inventory-stock',mes:'production-10',qms:'quality-01'};
 const storageUI='luz-business-navigation-v1';
 let ui={lists:{},lastPages:{}};try{ui={...ui,...JSON.parse(sessionStorage.getItem(storageUI)||'{}')};}catch(error){}
 let state={},selected=new Set(),noticeTimer,formVersion=0;
 const config=()=>data.pages[state.page];
 const canCreate=()=>!!config().new||store.flow.definition(config().table)?.page===state.page;
 const createLabel=()=>config().table==='sales'?'新建订单':config().table==='purchases'?'新建采购单':'新建'+(store.flow.definition(config().table)?.name||'记录');
 const system=()=>data.systems.find(s=>s.id===state.system);
 const defaultPage=id=>defaults[id]||data.groups.find(g=>g.system===id)?.pages[0];
 function listState(){return ui.lists[state.page]||(ui.lists[state.page]={query:'',status:'',owner:'',period:'',page:1,size:10,sort:'',direction:1});}
 function persistUI(){try{sessionStorage.setItem(storageUI,JSON.stringify(ui));}catch(error){}}
 function readRoute(){
  const p=new URLSearchParams(location.hash.slice(1));
  const sys=order.includes(p.get('system'))?p.get('system'):'erp';
  const pid=p.get('page')||p.get('feature');
  state={system:sys,page:data.pages[pid]?.system===sys?pid:defaultPage(sys),record:p.get('record')||'',mode:p.get('mode')==='form'?'form':'list',action:p.get('action')||''};
  if(state.mode==='form'&&!state.action)state.mode='list';
 }
 function writeRoute(replace=false){
  const p=new URLSearchParams({system:state.system,page:state.page});if(state.record)p.set('record',state.record);if(state.mode==='form'){p.set('mode','form');p.set('action',state.action);}
  history[replace?'replaceState':'pushState']({},'',location.pathname+location.search+'#'+p.toString());
 }
 function navigate(pageId,record='',mode='list',action='',replace=false){
  workflowControls.close();clearTimeout(noticeTimer);$('notice').hidden=true;
  if(!data.pages[pageId])return;
  if(config())listState().scroll=$('workspace').scrollTop;
  const target=data.pages[pageId];state={system:target.system,page:pageId,record,mode,action};ui.lastPages[target.system]=pageId;selected.clear();persistUI();writeRoute(replace);render();
  $('workspace').scrollTop=mode==='form'?0:listState().scroll||0;toggleSidebar(false);
 }
 function status(value){const v=String(value||'—');const tone=/不合格|差异|退回|隔离|需复|异常/.test(v)?'red':/待|草稿|关注|未开工/.test(v)?'amber':/已|合格|正常|有效|启用|可用|在职|在用|发布/.test(v)?'blue':'';return `<span class="status ${tone}">${esc(v)}</span>`;}
 function value(row,key){if(key==='available')return row.qty-row.reserved;if(key==='progress'&&config().table==='works')return Math.round(row.completed/row.qty*100);return row[key]??'—';}
 function cell(row,col){const v=value(row,col.key);if(col.type==='status')return status(v);if(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v))return esc(v.replaceAll('-','/'));if(col.type==='money')return '¥ '+money(v);if(col.type==='number')return num(v);if(col.type==='percent')return num(v)+'%';if(col.type==='progress')return `<span class="progress-cell"><span class="progress-track"><i style="width:${Math.max(0,Math.min(100,Number(v)||0))}%"></i></span>${num(v)}%</span>`;return esc(v);}
 function sourceRows(){const c=config();return store.all(c.table).filter(r=>!c.filter||Object.entries(c.filter).every(([k,v])=>r[k]===v));}
 function filteredRows(){
  const s=listState(),q=s.query.trim().toLocaleLowerCase(),words=q.split(/\s+/).filter(Boolean);
  let rows=sourceRows().filter(r=>words.every(w=>Object.values(r).join(' ').toLocaleLowerCase().includes(w))&&(!s.status||r.status===s.status)&&(!s.owner||r.owner===s.owner)&&(!s.period||r.date>=s.period));
  if(s.sort)rows.sort((a,b)=>{const av=value(a,s.sort),bv=value(b,s.sort);return (typeof av==='number'&&typeof bv==='number'?av-bv:String(av).localeCompare(String(bv),'zh-CN',{numeric:true}))*s.direction;});
  return rows;
 }
 function toast(text){clearTimeout(noticeTimer);$('notice').innerHTML=icon('check')+`<span>${esc(text)}</span>`;$('notice').hidden=false;noticeTimer=setTimeout(()=>$('notice').hidden=true,3200);}
 function error(text){const target=$('form-error')||$('page-error');target.textContent=text;target.hidden=false;target.scrollIntoView({block:'nearest'});}
 function clearError(){for(const id of ['form-error','page-error'])if($(id)){$(id).hidden=true;$(id).textContent='';}}
 function select(id,label,options,current){return `<label class="sr-only" for="${id}">${esc(label)}</label><select id="${id}" aria-label="${esc(label)}">${options.map(([v,t])=>`<option value="${esc(v)}"${String(v)===String(current)?' selected':''}>${esc(t)}</option>`).join('')}</select>`;}
 function bindTabKeys(container,vertical=false){container.onkeydown=e=>{const tabs=[...container.querySelectorAll('[role=tab]')],n=tabs.indexOf(e.target);if(n<0)return;const next=vertical?'ArrowDown':'ArrowRight',prev=vertical?'ArrowUp':'ArrowLeft';const i=e.key===next?(n+1)%tabs.length:e.key===prev?(n-1+tabs.length)%tabs.length:e.key==='Home'?0:e.key==='End'?tabs.length-1:-1;if(i<0)return;e.preventDefault();tabs[i].click();const id=tabs[i].id;$(id)?.focus({preventScroll:true});$(id)?.scrollIntoView({block:'nearest',inline:'nearest'});};}
 function navigation(){
  const tabScroll=$('system-tabs').scrollLeft,sideScroll=document.querySelector('.sidebar-navigation').scrollTop;
  $('system-tabs').innerHTML=order.map(id=>`<button id="system-${id}" role="tab" aria-controls="workspace" aria-selected="${id===state.system}" tabindex="${id===state.system?0:-1}" data-system="${id}">${icon('system-'+id)}<span>${id.toUpperCase()}</span><span class="system-name">${shortNames[id]}</span></button>`).join('');
  $('system-tabs').scrollLeft=tabScroll;
  $('sidebar-heading').innerHTML=icon('system-'+state.system)+`<span>${esc(system().full_name)}</span><button class="icon sidebar-close" data-ui="close-menu" aria-label="收起模块导航">${icon('close')}</button>`;
  $('module-tabs').innerHTML=data.groups.filter(g=>g.system===state.system).map(g=>`<div class="sidebar-group">${esc(g.title)}</div>${g.pages.map(pid=>{const p=data.pages[pid],count=store.all(p.table).filter(r=>!p.filter||Object.entries(p.filter).every(([k,v])=>r[k]===v)).length;return `<button id="page-${pid}" role="tab" aria-controls="workspace-content" aria-selected="${pid===state.page}" tabindex="${pid===state.page?0:-1}" data-page="${pid}">${icon('table-'+p.table)}<span>${esc(p.title)}</span><span class="nav-count">${count}</span></button>`;}).join('')}`).join('');
  document.querySelector('.sidebar-navigation').scrollTop=sideScroll;
  $('workspace').setAttribute('role','tabpanel');$('workspace').setAttribute('aria-labelledby','system-'+state.system);
  $('workspace-content').setAttribute('role','tabpanel');$('workspace-content').setAttribute('aria-labelledby','page-'+state.page);
  bindTabKeys($('system-tabs'));bindTabKeys($('module-tabs'),true);
 }
 function breadcrumb(){return `<div class="breadcrumb"><button class="mobile-menu" data-ui="menu" aria-label="展开模块导航" aria-expanded="false">${icon('menu')}<span>${esc(config().title)}</span>${icon('down')}</button><span class="desktop-context">${system().name}</span>${state.mode==='form'?icon('chevron')+'<span>'+esc(config().title)+'</span>':''}</div>`;}
 function metrics(){
  const rows=sourceRows(),table=config().table;
  let items=[['单据总数',rows.length,'笔','file'],['待处理',rows.filter(r=>/待|草稿|未开工/.test(r.status)).length,'笔','clock'],['处理中',rows.filter(r=>/中|部分/.test(r.status)).length,'笔','chart'],['已完成',rows.filter(r=>/已完成|已结清|已完工|已发料|已签收|合格|已上架|有效|在职|启用|正常|可用|已记账|已确认/.test(r.status)&&r.status!=='不合格').length,'笔','check']];
  if(table==='sales')items=[['订单总额',money(rows.reduce((s,r)=>s+r.amount,0)),'元','coin'],['待审核',rows.filter(r=>r.status==='待审核').length,'笔','clock'],['履约中',rows.filter(r=>['生产中','部分发货','已确认'].includes(r.status)).length,'笔','box'],['已交付',rows.filter(r=>r.status==='已完成').length,'笔','check']];
  if(table==='inventory')items=[['物料种类',new Set(rows.map(r=>r.product)).size,'种','box'],['库存数量',num(rows.reduce((n,r)=>n+r.qty,0)),'件','chart'],['已占用',num(rows.reduce((n,r)=>n+r.reserved,0)),'件','clock'],['可用数量',num(rows.reduce((n,r)=>n+r.qty-r.reserved,0)),'件','check']];
  if(table==='works')items=[['生产工单',rows.length,'笔','file'],['生产中',rows.filter(r=>r.status==='生产中').length,'笔','factory'],['计划产量',num(rows.reduce((n,r)=>n+r.qty,0)),'台 / 套','box'],['已报工',num(rows.reduce((n,r)=>n+r.completed,0)),'台 / 套','check']];
  if(table==='invoices')items=[['应收总额',money(rows.reduce((n,r)=>n+r.amount,0)),'元','coin'],['已收金额',money(rows.reduce((n,r)=>n+r.received,0)),'元','check'],['未收金额',money(rows.reduce((n,r)=>n+r.balance,0)),'元','clock'],['待收发票',rows.filter(r=>r.balance>0).length,'笔','file']];
  if(table==='inspections')items=[['检验单',rows.length,'笔','file'],['待检验',rows.filter(r=>/待/.test(r.status)).length,'笔','clock'],['合格',rows.filter(r=>r.status==='合格').length,'笔','check'],['不合格',rows.filter(r=>r.status==='不合格').length,'笔','box']];
  return `<section class="metrics" aria-label="业务汇总">${items.map(([label,v,unit,i])=>`<div class="metric"><div class="metric-label">${icon(i)}${esc(label)}</div><div class="metric-value"><span class="metric-number">${esc(v)}</span><span class="metric-unit">${esc(unit)}</span></div></div>`).join('')}</section>`;
 }
 function renderList(){
  const c=config(),s=listState(),rows=sourceRows();
  $('workspace-content').innerHTML=breadcrumb()+`<h1 class="sr-only">${esc(c.title)}</h1>`+metrics()+`<div id="page-error" class="page-error" role="alert" hidden></div><section class="table-panel" aria-label="${esc(c.title)}台账"><div class="filter-bar" tabindex="0" role="region" aria-label="${esc(c.title)}查询与操作"><div class="head-actions">${canCreate()?`<button class="primary" data-ui="new">${icon('plus')}${esc(createLabel())}</button>`:''}<button data-ui="export">${icon('download')}导出</button></div><div class="search-control">${icon('search')}<label for="record-search" class="sr-only">搜索${esc(c.title)}</label><input id="record-search" type="search" value="${esc(s.query)}" placeholder="搜索单号、名称"></div><div class="filter-controls"><div class="filter-field">${select('status-filter','状态筛选',[['','全部状态'],...Array.from(new Set(rows.map(r=>r.status))).map(v=>[v,v])],s.status)}</div><div class="filter-field">${select('owner-filter','负责人筛选',[['','全部负责人'],...Array.from(new Set(rows.map(r=>r.owner))).map(v=>[v,v])],s.owner)}</div><div class="filter-field">${select('period-filter','日期筛选',[['','全部日期'],['2026-11-21','最近 7 天'],['2026-11-27','2026/11/27']],s.period)}</div><button class="icon" data-ui="refresh" aria-label="刷新列表">${icon('refresh')}</button><button class="icon" data-ui="clear-filters" aria-label="清空筛选"${s.query||s.owner||s.period||s.status?'':' hidden'}>${icon('filter-clear')}</button></div></div><div id="table-area"></div></section>`;
  $('record-search').oninput=e=>{s.query=e.target.value;s.page=1;selected.clear();state.record='';writeRoute(true);renderTable();persistUI();document.querySelector('[data-ui=clear-filters]').hidden=!(s.query||s.owner||s.period||s.status);};
  for(const [id,key] of [['status-filter','status'],['owner-filter','owner'],['period-filter','period']])$(id).onchange=e=>{s[key]=e.target.value;s.page=1;selected.clear();state.record='';writeRoute(true);renderTable();persistUI();document.querySelector('[data-ui=clear-filters]').hidden=!(s.query||s.owner||s.period||s.status);};
  renderTable();if(store.error())error(store.error());
 }
 const fixedColumn=col=>['money','number','percent','progress','status'].includes(col.type)||['date','delivery','due','owner','type','unit','category'].includes(col.key);
 function tableColumns(c){
  const ctx=document.createElement('canvas').getContext('2d');ctx.font=getComputedStyle($('workspace')).font;
  const rows=sourceRows(),widths=c.columns.map(col=>{
   const values=rows.map(r=>{const v=value(r,col.key);return col.type==='money'?'¥ '+money(v):col.type==='number'?num(v):String(v);});
   const lengths=values.map(v=>ctx.measureText(v).width);
   const textWidth=lengths.length?Math.max(...lengths):0;
   return Math.ceil(Math.max(ctx.measureText(col.label).width+24,Math.min(textWidth,320))+24+(col.type==='status'?20:0));
  });
  return {width:widths.reduce((n,v)=>n+v,216),markup:'<colgroup><col style="width:40px">'+widths.map(w=>`<col style="width:${w}px">`).join('')+'<col style="width:136px"><col style="width:40px"></colgroup>'};
 }
 const tableResize=new ResizeObserver(entries=>{for(const e of entries)e.target.style.setProperty('--table-viewport',e.target.clientWidth+'px');});
 function measureTables(){tableResize.disconnect();for(const el of document.querySelectorAll('.table-scroll')){el.style.setProperty('--table-viewport',el.clientWidth+'px');tableResize.observe(el);}}
 function renderTable(){
  const c=config(),s=listState(),rows=filteredRows(),columns=tableColumns(c);tableResize.disconnect();s.page=Math.max(1,Math.min(s.page,Math.ceil(rows.length/s.size)||1));
  const first=(s.page-1)*s.size,visible=rows.slice(first,first+s.size),ids=new Set(rows.map(r=>r.id));selected=new Set([...selected].filter(id=>ids.has(id)));
  if(state.record&&!ids.has(state.record))state.record='';
  $('table-area').innerHTML=`<div class="table-results">${selected.size?`<div class="selection-bar"><span>已选 ${selected.size} 条</span><button class="text" data-ui="export">导出所选</button><button class="text" data-ui="clear-selection">取消选择</button></div>`:''}<div class="table-scroll" tabindex="0" role="region" aria-label="${esc(c.title)}数据表"><table class="records-table" style="width:${columns.width}px">${columns.markup}<thead><tr><th class="check-col"><input id="select-all" type="checkbox" aria-label="选择当前页全部记录"${visible.length&&visible.every(r=>selected.has(r.id))?' checked':''}${visible.length?'':' disabled'}></th>${c.columns.map(col=>`<th scope="col" class="${fixedColumn(col)?'fixed-value':''}" aria-sort="${s.sort===col.key?(s.direction===1?'ascending':'descending'):'none'}"><button data-sort="${col.key}">${esc(col.label)}${icon(s.sort===col.key?(s.direction===1?'sort-asc':'sort-desc'):'sort')}</button></th>`).join('')}<th class="row-actions-head">操作</th><th aria-label="详情"></th></tr></thead><tbody>${visible.length?visible.map((r,index)=>rowMarkup(r,c,index)).join(''):`<tr><td class="empty-cell" colspan="${c.columns.length+3}"><div class="empty-state">${icon('search')}<span>没有匹配的记录</span><button class="text" data-ui="clear-filters">清空筛选</button></div></td></tr>`}</tbody></table></div><div class="pagination"><span>共 ${rows.length} 条${rows.length?'，'+(first+1)+'–'+Math.min(first+s.size,rows.length):''}</span><div class="page-controls">${select('page-size','每页条数',[[10,'10 条 / 页'],[20,'20 条 / 页'],[50,'50 条 / 页']],s.size)}<button class="icon" data-ui="prev" aria-label="上一页"${s.page<=1?' disabled':''}>${icon('left')}</button><span class="current-page" aria-label="当前第 ${s.page} 页" aria-current="page">${s.page}</span><span>/ ${Math.ceil(rows.length/s.size)||1}</span><button class="icon" data-ui="next" aria-label="下一页"${first+s.size>=rows.length?' disabled':''}>${icon('right')}</button></div></div></div>`;
  $('select-all').onchange=e=>{visible.forEach(r=>e.target.checked?selected.add(r.id):selected.delete(r.id));renderTable();};
  $('page-size').onchange=e=>{s.size=Number(e.target.value);s.page=1;state.record='';renderTable();persistUI();};
  workflowControls.sync($('workspace-content'));measureTables();
 }
 function rowMarkup(r,c,index){return `<tr class="data-row${index%2?' striped':''}${state.record===r.id?' expanded':''}" data-record="${esc(r.id)}"><td class="check-col"><input type="checkbox" data-select-record="${esc(r.id)}" aria-label="选择 ${esc(r.id)}"${selected.has(r.id)?' checked':''}></td>${c.columns.map((col,i)=>`<td class="${i===0?'record-number ':''}${fixedColumn(col)?'fixed-value':''}">${i===0?`<button class="record-toggle" data-open-record="${esc(r.id)}" aria-expanded="${state.record===r.id}" aria-controls="detail-${esc(r.id)}">${cell(r,col)}</button>`:cell(r,col)}</td>`).join('')}<td class="row-actions">${rowAction(r)}</td><td class="row-chevron">${icon(state.record===r.id?'down':'chevron')}</td></tr>${state.record===r.id?`<tr class="detail-row${index%2?' striped':''}" id="detail-${esc(r.id)}"><td colspan="${c.columns.length+3}">${details(r)}</td></tr>`:''}`;}
 function actionButtons(r){return store.actions(config().table,r).map((a,i)=>`<button class="${i===0?'primary':''}" data-action="${a.id}" data-id="${esc(r.id)}">${icon(a.id==='edit'?'edit':a.id==='review'?'check':'file')}${esc(a.label)}</button>`).join('');}
 function rowAction(r){const a=store.actions(config().table,r)[0];return a?`<button class="text row-action" data-row-action="${a.id}" data-id="${esc(r.id)}">${esc(a.label)}</button>`:`<span class="muted">—</span>`;}
 function historyMarkup(table,id){const events=store.events(table,id);return events.length?`<section class="form-section"><h3 class="section-head">处理记录</h3><ul class="history">${events.map(e=>`<li>${icon('clock')}<span>${esc(e.at)}</span><span>${esc(e.owner)}</span><strong>${esc(e.description)}</strong>${e.to?status(e.to):''}${e.note?`<p class="history-note">${esc(e.note)}</p>`:''}</li>`).join('')}</ul></section>`:'';}
 function extraFacts(r){const labels={reason:'申请事由',submittedBy:'提交人',reviewer:'最近审批人',reviewNote:'审批意见',approvedAmount:'核准金额',paidAmount:'已付金额',paymentReference:'付款流水',account:'付款账户',stock:'库存批次编号',rejected:'拒收数量',receiver:'接收人',signedAt:'签收日期'};const columns=new Set(config().columns.map(c=>c.key));return `<dl class="details-grid flow-facts">${Object.entries(labels).filter(([key])=>r[key]!==undefined&&r[key]!==''&&!columns.has(key)).map(([key,label])=>`<div><dt>${label}</dt><dd>${['approvedAmount','paidAmount'].includes(key)?'¥ '+money(r[key]):esc(r[key])}</dd></div>`).join('')}</dl>`;}
 function relations(r){
  const table=config().table,links=[];
  const add=(t,p,predicate)=>store.all(t).filter(predicate).forEach(x=>links.push({p,id:x.id,status:x.status,label:data.pages[p].title}));
  if(table==='sales'){add('works','production-10',x=>x.sales===r.id);add('plans','production-01',x=>x.sales===r.id);add('shipments','warehouse-03',x=>x.sales===r.id);add('invoices','finance-03',x=>x.sales===r.id);}
  if(table==='works'){add('sales','sales-02',x=>x.id===r.sales);add('requests','warehouse-02',x=>x.work===r.id);add('reports','production-05',x=>x.work===r.id);add('inspections','quality-03',x=>x.work===r.id&&x.type==='成品检验');add('inbound','warehouse-08',x=>x.reference===r.id);}
  if(table==='requests'||table==='reports'){add('works','production-10',x=>x.id===r.work);}
  if(table==='inspections'){add('works','production-10',x=>x.id===r.work);add('inbound','warehouse-08',x=>x.inspection===r.id);}
  if(table==='inbound'){add('works','production-10',x=>x.id===r.reference);add('inventory','inventory-stock',x=>x.batch===r.batch&&x.product===r.product);}
  if(table==='shipments')add('sales','sales-02',x=>x.id===r.sales);
  if(table==='invoices'){add('sales','sales-02',x=>x.id===r.sales);add('payments','sales-04',x=>x.invoice===r.id);}
  if(table==='payments')add('invoices','finance-03',x=>x.id===r.invoice);
  if(table==='purchases')add('inbound','warehouse-01',x=>x.reference===r.id);
  if(table==='inbound'&&r.type==='采购入库')add('purchases','procurement-02',x=>x.id===r.reference);
  if(table==='counts'||table==='transfers')add('inventory','inventory-stock',x=>x.id===r.stock||(x.batch===r.batch&&x.product===r.product));
  if(table==='changes')add('projects','project-01',x=>x.id===r.project);
  return links.length?workflowOpenSourceUI.documentLinks('关联单据',links.map(x=>`<button class="related-item" data-link-page="${x.p}" data-link-record="${esc(x.id)}">${icon('link')}<span>${esc(x.label)}</span><span>${esc(x.id)}</span>${status(x.status)}</button>`).join('')):'';
 }
 function nativeContent(r){
  const t=config().table,F=workflowERPForms,p=store.get('products',r.product);
  if(t==='sales')return F.section('订单明细',F.facts('sales_order',{customer:r.customer,transaction_date:r.date,delivery_date:r.delivery,shipping_address:r.address,currency:'人民币',company:data.company})+F.grid('sales_order_item',['item_code','item_name','qty','uom','rate','amount'],[{item_code:r.product,item_name:r.item,qty:r.qty,uom:p?.unit||'台',rate:money(r.price),amount:money(r.amount)}],'订单商品明细'));
  if(t==='works'||t==='requests'){
   const w=t==='works'?r:store.get('works',r.work);if(!w)return '';
   const materials=Object.entries(data.bom[w.product]||{}).map(([code,n])=>({item_code:code,item_name:store.get('products',code)?.name||code,required_qty:n*w.qty,source_warehouse:'原料仓',transferred_qty:w.materialsReady?n*w.qty:0,consumed_qty:n*w.completed}));
   return F.section('物料明细',F.grid('work_order_item',['item_code','item_name','required_qty','transferred_qty','consumed_qty','source_warehouse'],materials,'工单物料明细'));
  }
  if(t==='inspections')return F.section('检验信息',F.facts('quality_inspection',{inspection_type:r.type,reference_name:r.reference,item_code:r.product,sample_size:r.sample,inspected_by:r.owner,status:r.status,remarks:r.notes||r.standard}));
  if(t==='invoices')return F.section('应收信息',F.facts('sales_invoice',{customer:r.customer,posting_date:r.date,due_date:r.due,currency:'人民币',grand_total:money(r.amount),outstanding_amount:money(r.balance)}));
  if(t==='payments')return F.section('收款信息',F.facts('payment_entry',{party:r.customer,received_amount:money(r.amount),reference_no:r.reference,paid_to:r.account,posting_date:r.date}));
  if(t==='inbound')return F.section('入库明细',F.grid('stock_entry_detail',['item_code','item_name','qty','uom','t_warehouse','batch_no'],[{item_code:r.product,item_name:r.item,qty:r.qty,uom:p?.unit||'台',t_warehouse:r.bin,batch_no:r.batch}],'入库物料'));
  if(t==='shipments')return F.section('配送信息',F.facts('delivery_note',{customer:r.customer,posting_date:r.date,shipping_address:r.address,transporter_name:r.carrier,lr_no:r.tracking,total_qty:r.qty}));
  return '';
 }
 function details(r){
  const c=config(),history=store.events(c.table,r.id);
  return `<div class="record-detail"><div class="detail-heading"><h2>${esc(r.id)}${status(r.status)}</h2><div class="action-row">${actionButtons(r)}</div></div><dl class="details-grid">${c.columns.filter(col=>!['id','status'].includes(col.key)).map(col=>`<div><dt>${esc(col.label)}</dt><dd>${cell(r,col)}</dd></div>`).join('')}</dl>${nativeContent(r)}${r.notes?`<p class="detail-notes"><span class="muted">备注：</span>${esc(r.notes)}</p>`:''}${relations(r)}${extraFacts(r)}${historyMarkup(c.table,r.id)}<div class="record-error" role="alert"></div></div>`;
 }
 function draftKey(){return `luz-business-draft:${state.page}:${state.record||'new'}:${state.action}`;}
 function field(name,label,value,options={}){
  const id='field-'+name,req=options.required!==false,type=options.type||'text';
  const native=options.native?` data-native-doctype="${esc(options.native[0])}" data-fieldname="${esc(options.native[1])}"`:'';
  let control=options.options?`<select id="${id}" name="${name}"${req?' required':''}${native}>${options.options.map(x=>{const [v,t]=Array.isArray(x)?x:[x,x];return `<option value="${esc(v)}"${String(v)===String(value)?' selected':''}>${esc(t)}</option>`;}).join('')}</select>`:options.multiline?`<textarea id="${id}" name="${name}"${req?' required':''}${native}>${esc(value)}</textarea>`:`<input id="${id}" name="${name}" type="${type}" value="${esc(value)}"${req?' required':''}${options.readonly?' readonly':''}${options.min!==undefined?' min="'+options.min+'"':''}${options.step?' step="'+options.step+'"':''}${type==='number'?' inputmode="decimal"':''}${native}>`;
  return `<div class="form-field${options.full?' full':''}${options.wide?' wide':''}"><label for="${id}">${esc(label)}${req&&!options.readonly?'<span class="required">*</span>':''}</label>${control}</div>`;
 }
 function renderForm(){
  const c=config(),r=state.record?store.get(c.table,state.record):null,action=state.action;
  if((!r&&action!=='new')||(action==='new'&&!canCreate())||(r&&!store.actions(c.table,r).some(a=>a.id===action))){state.mode='list';state.action='';writeRoute(true);renderList();error('该单据当前不可办理，请查看最新状态');return;}
  formVersion=r?.version||0;
  const workflowForm=store.flow.form(c.table,action,r);if(workflowForm){renderWorkflowForm(workflowForm,r);return;}
  const product=data.products[0];let values={};
  if(['edit','new'].includes(action))values={customer:data.customers[0],supplier:data.tables.suppliers[0].name,product:product.code,qty:5,price:product.price,delivery:'2026-11-30',address:'上海市浦东新区金科路 88 号',owner:'陈颖',notes:'',...r};
  if(action==='report')values={qty:r.qty-r.completed,hours:2,owner:r.owner};
  if(action==='inspect')values={sample:r.sample,result:'合格',owner:r.owner,notes:'外观、功能及包装检验合格'};
  if(action==='delivery')values={qty:Math.max(1,r.qty-r.shipped-store.all('shipments').filter(x=>x.sales===r.id&&x.status==='待发运').reduce((n,x)=>n+x.qty,0)),carrier:'顺丰速运',tracking:'SF261127'+String(store.all('shipments').length+1).padStart(5,'0')};
  if(action==='receive'){
   let suffix=store.all('payments').length+1;
   while(store.all('payments').some(p=>p.reference==='BNK-20261127-'+String(suffix).padStart(4,'0')))suffix++;
   values={amount:r.balance,reference:'BNK-20261127-'+String(suffix).padStart(4,'0'),account:'招商银行 · 0086'};
  }
  try{const draft=JSON.parse(sessionStorage.getItem(draftKey())||'null');if(draft?.version===formVersion)values={...values,...draft.values};}catch(error){}
  const title={new:c.table==='sales'?'新建销售订单':'新建采购订单',edit:c.table==='sales'?'编辑销售订单':'编辑采购订单',report:'登记报工',inspect:'录入检验结果',delivery:'新建出库单',receive:'登记收款'}[action];
  const F=workflowERPForms;let formBody='';
  if(['edit','new'].includes(action)){
   const isSales=c.table==='sales';
   const base=field(isSales?'customer':'supplier',isSales?F.field('sales_order','customer').label:'供应商',isSales?values.customer:values.supplier,{options:isSales?data.customers:data.tables.suppliers.map(x=>x.name),native:isSales?['Sales Order','customer']:null})+field('owner','经办人',values.owner,{options:data.people})+field('delivery',isSales?F.field('sales_order','delivery_date').label:'交货日期',values.delivery,{native:isSales?['Sales Order','delivery_date']:null})+(isSales?field('address','收货地址',values.address,{full:true,native:['Sales Order','shipping_address']}):'');
   const materials=field('product','物料',values.product,{options:store.all('products').filter(p=>!isSales||p.category==='成品').map(p=>[p.id,p.id+' · '+p.name]),native:['Sales Order Item','item_code']})+field('qty','数量',values.qty,{type:'number',min:1,step:1,native:['Sales Order Item','qty']})+field('price','单价',values.price,{type:'number',min:0.01,step:0.01,native:['Sales Order Item','rate']});
   formBody=F.section('基本信息','<div class="form-grid">'+base+'</div>')+F.section('商品明细','<div class="form-grid">'+materials+'</div><div class="form-total"><span>订单金额</span><strong id="draft-total">¥ '+money(values.qty*values.price)+'</strong></div>')+F.section('其他信息','<div class="form-grid">'+field('notes','备注',values.notes,{multiline:true,full:true,required:false})+'</div>');
  }else{
   let fields='';
   if(action==='report')fields=field('qty','本次报工数量',values.qty,{type:'number',min:1,step:1,native:['Job Card','for_quantity']})+field('hours','实际工时（小时）',values.hours,{type:'number',min:.01,step:.01})+field('owner','操作员',values.owner,{options:data.people,native:['Job Card','employee']});
   if(action==='inspect')fields=field('sample','抽样数量',values.sample,{type:'number',min:1,step:1,native:['Quality Inspection','sample_size']})+field('result','检验判定',values.result,{options:['合格','不合格'],native:['Quality Inspection','status']})+field('owner','检验员',values.owner,{options:data.people,native:['Quality Inspection','inspected_by']})+field('notes','检验记录',values.notes,{multiline:true,full:true,native:['Quality Inspection','remarks']});
   if(action==='delivery')fields=field('qty','本次出库数量',values.qty,{type:'number',min:1,step:1,native:['Delivery Note Item','qty']})+field('carrier','承运商',values.carrier,{options:['顺丰速运','德邦物流','客户自提'],native:['Delivery Note','transporter_name']})+field('tracking','运单号 / 提货单号',values.tracking,{native:['Delivery Note','lr_no']});
   if(action==='receive')fields=field('amount','本次收款金额',values.amount,{type:'number',min:.01,step:.01,native:['Payment Entry','received_amount']})+field('reference','银行流水号',values.reference,{native:['Payment Entry','reference_no']})+field('account','收款账户',values.account,{options:['招商银行 · 0086','工商银行 · 1028'],native:['Payment Entry','paid_to']});
   formBody=`<dl class="details-grid">${c.columns.filter(col=>!['status'].includes(col.key)).map(col=>`<div><dt>${esc(col.label)}</dt><dd>${cell(r,col)}</dd></div>`).join('')}</dl>`+F.section(title,'<div class="form-grid">'+fields+'</div>');
  }
  $('workspace-content').innerHTML=breadcrumb()+`<div class="form-page"><div class="page-head"><div class="heading-main"><button class="icon" data-ui="cancel-form" aria-label="返回${esc(c.title)}">${icon('back')}</button><h1>${esc(title)}</h1>${r?status(r.status):''}</div><span class="muted">${esc(r?.id||'新单据')}</span></div><form id="business-form" novalidate><div id="form-error" class="form-error" role="alert" hidden></div>${formBody}<div class="form-footer"><button type="button" data-ui="cancel-form">取消</button>${['new','edit'].includes(action)?'<button type="submit" data-submit-mode="submit" class="primary">提交审核</button>':''}<button type="submit" class="${['new','edit'].includes(action)?'':'primary'}">${['new','edit'].includes(action)?'保存草稿':action==='inspect'?'保存检验结果':action==='delivery'?'保存出库单':'确认登记'}</button></div></form></div>`;
  const form=$('business-form');
  function saveDraft(){const current=Object.fromEntries(new FormData(form));try{sessionStorage.setItem(draftKey(),JSON.stringify({version:formVersion,values:current}));}catch(error){}if($('draft-total'))$('draft-total').textContent='¥ '+money(Number(current.qty)*Number(current.price));}
  form.oninput=e=>{
   const input=e.target;
   if(input.getAttribute('aria-invalid')==='true'&&input.validity.valid){
    input.removeAttribute('aria-invalid');input.removeAttribute('aria-describedby');
    if(!form.querySelector('[aria-invalid=true]'))clearError();
   }
   saveDraft();
  };
  form.onchange=e=>{if(e.target.name==='product'){const p=store.get('products',e.target.value);if(p)$('field-price').value=p.price;}if(e.target.name==='result')$('field-notes').value=e.target.value==='合格'?'外观、功能及包装检验合格':'外观存在划伤，已隔离待处置';saveDraft();};
  form.onsubmit=e=>{
   e.preventDefault();clearError();for(const el of form.querySelectorAll('[aria-invalid]'))el.removeAttribute('aria-invalid');
   const invalid=[...form.elements].find(el=>el.willValidate&&!el.validity.valid);
   if(invalid){invalid.setAttribute('aria-invalid','true');invalid.setAttribute('aria-describedby','form-error');error('请检查'+(invalid.labels?.[0]?.textContent.replace('*','')||'必填字段'));workflowControls.focusControl(invalid).focus();return;}
   const values=Object.fromEntries(new FormData(form)),submit=e.submitter||form.querySelector('[type=submit]');for(const button of form.querySelectorAll('[type=submit]'))button.disabled=true;
   try{const saved=['edit','new'].includes(action)?store.save(c.table,r?.id||null,values,formVersion,submit.dataset.submitMode==='submit'):store.execute(c.table,r.id,action,values,formVersion);sessionStorage.removeItem(draftKey());const id=saved?.id||r?.id;const s=listState();s.query='';s.status='';s.owner='';s.period='';s.page=1;navigate(state.page,id,'list','',true);toast(['edit','new'].includes(action)?'单据已保存':title+'已完成');}
   catch(err){formError(err.message,form);for(const button of form.querySelectorAll('[type=submit]'))button.disabled=false;}
  };
  workflowControls.sync($('workspace-content'));
 }
 function formError(message,form){
  error(message);
  const candidates=[...form.querySelectorAll('input[name],select[name],textarea[name]')];
  const match=candidates.find(el=>message.includes((el.labels?.[0]?.textContent||'').replace('*','')))||candidates.find(el=>/金额|借贷/.test(message)&&['approvedAmount','amount','credit'].includes(el.name))||candidates.find(el=>/库存|批次/.test(message)&&el.name==='stock');
  if(match){match.setAttribute('aria-invalid','true');match.setAttribute('aria-describedby','form-error');workflowControls.focusControl(match).focus();}
 }
 function renderWorkflowForm(spec,r){
  const c=config(),action=state.action;let values={...spec.values};
  try{const draft=JSON.parse(sessionStorage.getItem(draftKey())||'null');if(draft?.version===formVersion)values={...values,...draft.values};}catch(err){}
  const summary=r&&!['edit','revision'].includes(action)?`<section class="form-section"><dl class="details-grid">${c.columns.filter(col=>col.key!=='status').map(col=>`<div><dt>${esc(col.label)}</dt><dd>${cell(r,col)}</dd></div>`).join('')}</dl>${extraFacts(r)}</section>`:'';
  const content=spec.fields.map(f=>field(f.name,f.label,values[f.name],f)).join('');
  const approval=spec.approval;
  $('workspace-content').innerHTML=breadcrumb()+`<div class="form-page workflow-form"><div class="page-head"><div class="heading-main"><button class="icon" data-ui="cancel-form" aria-label="返回${esc(c.title)}">${icon('back')}</button><h1 tabindex="-1">${esc(spec.title)}</h1>${r?status(r.status):''}</div><span class="muted">${esc(r?.id||'新单据')}</span></div>${summary}<form id="business-form" novalidate><div id="form-error" class="form-error" role="alert" hidden></div><section class="form-section"><h2 class="section-head">${approval?'审批处理':spec.save?'填写信息':'办理信息'}</h2><div class="form-grid">${content}</div><div id="flow-live-facts" class="flow-live-facts" aria-live="polite"></div></section><div class="form-footer"><button type="button" data-ui="cancel-form">返回</button>${spec.save&&spec.policy?.pending?'<button type="submit" data-submit-mode="draft">保存草稿</button>':''}<button type="submit" class="primary" data-submit-mode="${spec.save&&spec.policy?.pending?'submit':'save'}">${esc(spec.submit)}</button></div></form>${r?historyMarkup(c.table,r.id):''}</div>`;
  const form=$('business-form');
  function liveFacts(){
   const current=Object.fromEntries(new FormData(form)),items=[];
   if(current.stock){const stock=store.get('inventory',current.stock);if(stock){items.push(['账面数量',stock.qty],['已占用',stock.reserved],['可用数量',stock.qty-stock.reserved]);if(c.table==='counts')items.push(['盘点差异',Number(current.counted)-stock.qty]);}}
   if(c.table==='payroll'&&spec.save)items.push(['应发合计','¥ '+money(Number(current.base)+Number(current.bonus))]);
   if(c.table==='retail'&&spec.save)items.push(['应收金额','¥ '+money(Number(current.qty)*Number(current.price))]);
   if(action==='arrival'){const po=c.table==='purchases'?r:store.get('purchases',r.reference);items.push(['订单未收数量',po.qty-po.received]);}
   if(action==='pay')items.push(['本次登记金额','¥ '+money(c.table==='expenses'?(r.approvedAmount??r.amount):r.total)]);
   if(approval){const submit=form.querySelector('[type=submit].primary');submit.textContent=current.decision==='reject'?'确认退回':'确认通过';submit.classList.toggle('danger-action',current.decision==='reject');if($('field-approvedAmount'))$('field-approvedAmount').required=current.decision!=='reject';}
   $('flow-live-facts').innerHTML=items.length?`<dl class="details-grid">${items.map(([label,v])=>`<div><dt>${esc(label)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`:'';
   return current;
  }
  function draft(){try{sessionStorage.setItem(draftKey(),JSON.stringify({version:formVersion,values:liveFacts()}));}catch(err){}}
  form.oninput=e=>{if(e.target.validity?.valid){e.target.removeAttribute('aria-invalid');e.target.removeAttribute('aria-describedby');if(!form.querySelector('[aria-invalid=true]'))clearError();}draft();};
  form.onchange=e=>{
   if(e.target.name==='stock'&&c.table==='counts')$('field-counted').value=store.get('inventory',e.target.value)?.qty??0;
   if(e.target.name==='sku'&&$('field-price'))$('field-price').value=store.get('products',e.target.value)?.price||0;
   draft();
  };
  form.onsubmit=e=>{
   e.preventDefault();clearError();for(const el of form.querySelectorAll('[aria-invalid]')){el.removeAttribute('aria-invalid');el.removeAttribute('aria-describedby');}
   const invalid=[...form.elements].find(el=>el.willValidate&&!el.validity.valid);
   if(invalid){invalid.setAttribute('aria-invalid','true');invalid.setAttribute('aria-describedby','form-error');error('请填写有效的'+(invalid.labels?.[0]?.textContent.replace('*','')||'必填字段'));workflowControls.focusControl(invalid).focus();return;}
   const input={...values,...Object.fromEntries(new FormData(form))},buttons=[...form.querySelectorAll('[type=submit]')];buttons.forEach(b=>b.disabled=true);
   try{
    const saved=spec.save?store.save(c.table,action==='revision'?null:r?.id||null,input,action==='revision'?0:formVersion,e.submitter?.dataset.submitMode==='submit'):store.execute(c.table,r.id,action,input,formVersion);
    sessionStorage.removeItem(draftKey());const s=listState();s.query='';s.status='';s.owner='';s.period='';s.page=1;
    navigate(state.page,saved?.id||r?.id,'list','',true);toast(action==='review'?(input.decision==='reject'?'已退回修改':'审批已完成'):spec.save?'单据已保存':'办理已完成');
   }catch(err){formError(err.message,form);buttons.forEach(b=>b.disabled=false);}
  };
  workflowControls.sync($('workspace-content'));liveFacts();$('workspace-content').querySelector('h1').focus({preventScroll:true});
 }
 function render(){navigation();if(state.mode==='form')renderForm();else renderList();persistUI();}
 function toggleSidebar(open){
  const layout=document.querySelector('.workspace-layout'),wasOpen=layout.classList.contains('sidebar-open');
  layout.classList.toggle('sidebar-open',open);$('sidebar-scrim').hidden=!open;
  $('workspace').inert=open&&matchMedia('(max-width:767px)').matches;
  document.querySelector('[data-ui=menu]')?.setAttribute('aria-expanded',String(open));
  if(open){$('page-'+state.page)?.focus({preventScroll:true});$('page-'+state.page)?.scrollIntoView({block:'nearest'});}
  else if(wasOpen)document.querySelector('[data-ui=menu]')?.focus({preventScroll:true});
 }
 window.addEventListener('resize',()=>{if(innerWidth>=768)toggleSidebar(false);});
 function exportCSV(){
  const c=config();let rows=filteredRows();if(selected.size)rows=rows.filter(r=>selected.has(r.id));
  const encode=v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,'\t$&').replace(/"/g,'""')+'"';
  const text='\uFEFF'+[c.columns.map(x=>x.label),...rows.map(r=>c.columns.map(col=>value(r,col.key)))].map(row=>row.map(encode).join(',')).join('\r\n');
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8;'}));a.href=url;a.download=c.title+'-'+data.asOf+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);toast('已导出 '+rows.length+' 条记录');
 }
 document.addEventListener('change',e=>{if(e.target.matches('[data-select-record]')){const id=e.target.dataset.selectRecord;e.target.checked?selected.add(id):selected.delete(id);renderTable();}});
 document.addEventListener('click',e=>{
  const sys=e.target.closest('[data-system]');if(sys){const id=sys.dataset.system;navigate(ui.lastPages[id]||defaultPage(id));$('system-'+id)?.scrollIntoView({block:'nearest',inline:'nearest'});return;}
  const page=e.target.closest('[data-page]');if(page){navigate(page.dataset.page);return;}
  const link=e.target.closest('[data-link-page]');if(link){const p=link.dataset.linkPage;ui.lists[p]={...(ui.lists[p]||{}),query:link.dataset.linkRecord,status:'',owner:'',period:'',page:1,size:10,direction:1};navigate(p,link.dataset.linkRecord);return;}
  const action=e.target.closest('[data-action],[data-row-action]');
  if(action){const r=store.get(config().table,action.dataset.id),a=store.actions(config().table,r).find(x=>x.id===(action.dataset.action||action.dataset.rowAction));if(!a)return;
   if(a.form||a.id==='edit'){navigate(state.page,r.id,'form',a.id);return;}
   clearError();action.disabled=true;try{store.execute(config().table,r.id,a.id,{},r.version);render();toast(a.label+'已完成');}catch(err){const area=action.closest('.record-detail')?.querySelector('.record-error');if(area){area.className='record-error form-error';area.textContent=err.message;}else error(err.message);action.disabled=false;}return;
  }
  const sort=e.target.closest('[data-sort]');if(sort){const s=listState();s.direction=s.sort===sort.dataset.sort?-s.direction:1;s.sort=sort.dataset.sort;s.page=1;renderTable();persistUI();return;}
  const button=e.target.closest('[data-ui]');
  if(button){const command=button.dataset.ui,s=listState();
   if(command==='close-menu'){toggleSidebar(false);return;}
   if(command==='menu'){toggleSidebar(!document.querySelector('.workspace-layout').classList.contains('sidebar-open'));return;}
   if(command==='new'){navigate(state.page,'','form','new');return;}
   if(command==='cancel-form'){try{sessionStorage.removeItem(draftKey());}catch(error){}navigate(state.page,state.record,'list','',true);document.querySelector(`[data-open-record="${CSS.escape(state.record)}"]`)?.focus({preventScroll:true});return;}
   if(command==='export'){exportCSV();return;}
   if(command==='clear-filters'){s.query='';s.status='';s.owner='';s.period='';s.page=1;selected.clear();renderList();persistUI();return;}
   if(command==='clear-selection'){selected.clear();renderTable();return;}
   if(command==='refresh'){try{store.refresh();render();toast('列表已更新');}catch(err){error(err.message);}return;}
   if(command==='prev'||command==='next'){s.page+=command==='prev'?-1:1;state.record='';writeRoute(true);renderTable();persistUI();return;}
   if(command==='approve-selected'){let count=0;try{for(const id of [...selected]){const r=store.get(config().table,id);store.execute(config().table,id,'approve',{},r.version);count++;}selected.clear();render();toast('已审核 '+count+' 笔单据');}catch(err){render();error('已完成 '+count+' 笔，'+err.message);}return;}
  }
  const row=e.target.closest('tr[data-record]');if(row&&!e.target.closest('input,label,a,.row-action')){state.record=state.record===row.dataset.record?'':row.dataset.record;writeRoute();const id=row.dataset.record;renderTable();document.querySelector(`[data-open-record="${CSS.escape(id)}"]`)?.focus({preventScroll:true});}
 });
 $('sidebar-scrim').onclick=()=>toggleSidebar(false);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleSidebar(false);});
 window.addEventListener('popstate',()=>{readRoute();selected.clear();render();$('workspace').scrollTop=listState().scroll||0;});
 window.addEventListener('hashchange',()=>{readRoute();selected.clear();render();});
 window.addEventListener('storage',e=>{if(e.key==='luz-business-workspace-v1'&&state.mode!=='form'){try{store.refresh();render();}catch(err){error(err.message);}}});
 readRoute();writeRoute(true);render();
 window.businessWorkspace={store,config:data,navigate};
})();
