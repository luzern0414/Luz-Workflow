/* ERPNext DocTypes (GPL-3.0) + Frappe Section/Column structure (MIT).
 * Original files, immutable commits and hashes: erp-form-manifest.json.
 * Local adapter: renders a Chinese subset of native fields against training.guide.
 * This is an offline form adapter, not a Frappe server/client installation.
 */
'use strict';
const workflowERPForms = (() => {
 const schema=JSON.parse(document.getElementById('erp-form-schema').textContent);
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function field(type,name){
  const result=schema.forms[type]?.fields.find(f=>f.fieldname===name);
  if(!result)throw new Error('未绑定的原生单据字段：'+type+'.'+name);
  return result;
 }
 // Adapted from Frappe Section.make / make_head and Column: same form-section,
 // section-head, section-body and form-column ownership; native DOM replaces jQuery.
 function section(title,body,name='details'){
  return `<section class="form-section card-section" data-fieldname="${esc(name)}"><h4 class="section-head">${esc(title)}</h4><div class="section-body"><div class="form-column">${body}</div></div></section>`;
 }
 function facts(type,values){
  return `<dl class="native-fields" data-native-doctype="${esc(schema.forms[type].doctype)}">${Object.entries(values).map(([name,value])=>`<div data-fieldname="${esc(name)}"><dt>${esc(field(type,name).label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`;
 }
 function grid(type,names,rows,title){
  return `<div class="table-scroll guide-table native-grid" tabindex="0" role="region" aria-label="${esc(title)}" data-native-doctype="${esc(schema.forms[type].doctype)}"><table><thead><tr>${names.map(name=>`<th scope="col" data-fieldname="${esc(name)}">${esc(field(type,name).label)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${names.map(name=>`<td data-fieldname="${esc(name)}"${['qty','rate','amount','planned_qty','required_qty','transferred_qty','consumed_qty','outstanding_amount','allocated_amount','total_amount'].includes(name)?' class="native-number"':''}>${esc(row[name])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
 }
 const types={approve:'sales_order',release:'production_plan',dispatch:'work_order',request:'work_order',issue:'stock_entry',sign:'stock_entry',start:'job_card',first:'quality_inspection',report:'job_card',finish:'job_card',final:'quality_inspection',receive:'stock_entry',shelve:'stock_entry',ship:'delivery_note',acknowledge:'delivery_note',close:'work_order',invoice:'sales_invoice',pay:'payment_entry'};
 const bindings={approve:{customer:['sales_order','customer'],delivery:['sales_order','delivery_date'],unit_price:['sales_order_item','rate'],address:['sales_order','shipping_address']},release:{planned_date:['production_plan_item','planned_start_date']},dispatch:{station:['job_card','workstation'],operator:['job_card','employee']},start:{operator:['job_card','employee']},first:{inspector:['quality_inspection','inspected_by'],verdict:['quality_inspection','status'],note:['quality_inspection','remarks']},final:{inspector:['quality_inspection','inspected_by'],verdict:['quality_inspection','status'],note:['quality_inspection','remarks']},finish:{qty:['job_card','for_quantity']},ship:{qty:['delivery_note_item','qty'],carrier:['delivery_note','transporter_name'],tracking:['delivery_note','lr_no']},pay:{amount:['payment_entry','received_amount'],bank_reference:['payment_entry','reference_no']}};
 function bind(step,name){const pair=bindings[step]?.[name];return pair?{...field(...pair),doctype:schema.forms[pair[0]].doctype}:null;}
 function content(step,snapshot,overrides={}){
  const {sample:s,run:r,metrics:m}=snapshot;
  const values={...(r.drafts[step.id]||{}),...overrides};
  const price=Number(values.unit_price??s.unit_price);
  const money=n=>new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY'}).format(n);
  const amount=Number.isFinite(price)?price*s.quantity:s.unit_price*s.quantity;
  const product={item_code:s.sku,item_name:s.product,qty:s.quantity,uom:s.unit||'台',rate:money(price),amount:money(amount),delivery_date:values.delivery||s.delivery};
  const materials=s.materials.map(item=>({item_code:item.code,item_name:item.name,required_qty:s.quantity,source_warehouse:item.location,transferred_qty:r.issued?s.quantity:0,consumed_qty:m.produced,qty:s.quantity,uom:item.unit||'件',s_warehouse:item.location,t_warehouse:s.station,batch_no:item.lot}));
  let body='';
  if(step.id==='approve')body=facts('sales_order',{company:'示例制造有限公司',transaction_date:'2026-11-27',po_no:'RFQ-261127-01',currency:'人民币'})+grid('sales_order_item',['item_code','item_name','qty','uom','rate','amount'],[product],'订单商品明细');
  else if(step.id==='release')body=facts('production_plan',{company:'示例制造有限公司',get_items_from:'销售订单',total_planned_qty:s.quantity})+grid('production_plan_item',['sales_order','item_code','bom_no','planned_qty','warehouse'],[{sales_order:s.sales,item_code:product.item_code,bom_no:s.bom,planned_qty:s.quantity,warehouse:'成品仓 FG'}],'生产计划明细');
  else if(['dispatch','request','close'].includes(step.id))body=facts('work_order',{production_item:s.product,bom_no:s.bom,sales_order:s.sales,qty:s.quantity,wip_warehouse:s.station,fg_warehouse:'成品仓 FG'})+grid('work_order_item',['item_code','item_name','required_qty','source_warehouse','transferred_qty','consumed_qty'],materials,'工单用料明细');
  else if(['issue','sign'].includes(step.id))body=facts('stock_entry',{stock_entry_type:'生产领料',work_order:s.order,from_warehouse:'原料仓 RM',to_warehouse:s.station})+grid('stock_entry_detail',['item_code','item_name','batch_no','qty','s_warehouse','t_warehouse'],materials,'批次领料明细');
  else if(['start','report','finish'].includes(step.id))body=facts('job_card',{work_order:s.order,operation:s.operation,workstation:s.station,for_quantity:s.quantity,total_completed_qty:m.produced,total_time_in_mins:r.reports.reduce((n,v)=>n+v.minutes,0)});
  else if(['first','final'].includes(step.id))body=facts('quality_inspection',{inspection_type:'制程检验',reference_type:'生产工单',reference_name:s.order,item_code:product.item_code,sample_size:step.id==='first'?1:r.lots.find(l=>l.id===step.lot)?.qty||0})+grid('quality_inspection_reading',['specification','value','reading_value'],[{specification:'通电检查',value:'能正常启动',reading_value:'待本次确认'},{specification:step.id==='first'?'型号与外观':'序列号与包装',value:'与工单一致、无破损',reading_value:'待本次确认'}],'质量检验项目');
  else if(['receive','shelve'].includes(step.id)){const lot=r.lots.find(l=>l.id===step.lot);body=facts('stock_entry',{stock_entry_type:'生产入库',work_order:s.order,fg_completed_qty:lot?.qty||0,to_warehouse:'成品仓 FG'})+grid('stock_entry_detail',['item_code','item_name','batch_no','qty','t_warehouse'],[{...product,batch_no:lot?'FG-261127-'+String(lot.id).padStart(2,'0'):'待生成',qty:lot?.qty||0,t_warehouse:values.location||s.location}],'本批入库明细');}
  else if(['ship','acknowledge'].includes(step.id))body=facts('delivery_note',{customer:s.customer,set_warehouse:'成品仓 FG',shipping_address:s.address,total_qty:step.id==='ship'?m.stored-m.shipped:m.shipped-m.acknowledged})+grid('delivery_note_item',['item_code','item_name','qty','against_sales_order','warehouse'],[{...product,qty:values.qty??(step.id==='ship'?m.stored-m.shipped:m.shipped-m.acknowledged),against_sales_order:s.sales,warehouse:s.location}],'本次交付明细');
  else if(step.id==='invoice')body=facts('sales_invoice',{customer:s.customer,currency:'人民币',grand_total:money(m.totalCents/100),outstanding_amount:money(m.outstandingCents/100),update_stock:'否，发运已登记库存'})+grid('sales_invoice_item',['item_code','item_name','qty','rate','amount','sales_order'],[{...product,sales_order:s.sales}],'应收商品明细');
  else if(step.id==='pay')body=facts('payment_entry',{payment_type:'收款',party_type:'客户',party:s.customer,paid_to:'示例银行账户',posting_date:'2026-11-27'})+grid('payment_entry_reference',['reference_name','total_amount','outstanding_amount','allocated_amount'],[{reference_name:'AR-261127-01',total_amount:money((r.invoice?.amountCents||m.totalCents)/100),outstanding_amount:money(m.outstandingCents/100),allocated_amount:money(Number(values.amount??m.outstandingCents/100))}],'本次收款核销');
  return body?section('单据明细',body,types[step.id]):'';
 }
 function label(step){return types[step.id]?schema.forms[types[step.id]].label:'闭环归档';}
 function source(step){const type=types[step.id];return type?`ERPNext · ${schema.forms[type].label}`:'订单归档';}
 function scope(){return Object.values(schema.forms).map(f=>f.label).join('、');}
 return {field,section,facts,grid,bind,content,label,source,scope,types,schema};
})();
