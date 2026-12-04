/*
 * 中文离线适配，2026-11-27。
 * ERPNext job_card.js get_job_steps_html, GPL-3.0 (copyright its contributors).
 * Frappe form_dashboard.html, MIT. InvenTree StockItemTable.tsx, MIT.
 * 固定版本、原始文件与许可证见 assets/third-party/，映射见 references/开源组件复用.md。
 * This adapted file and the combined HTML are provided under GPL-3.0.
 */
'use strict';
const workflowOpenSourceUI = (() => {
 const escape = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 // Adapted from ERPNext get_job_steps_html: preserve first-undone selection and pill sequence.
 function stepsMarkup(steps, selected) {
  const current = steps.find(step => !step.done);
  const pills = steps.map((step, idx) => {
   const state = step.done ? 'done' : step === current ? 'current' : 'pending';
   const mark = step.done ? '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-8"/></svg>' : `<span>${idx+1}</span>`;
   return `<button type="button" class="indicator-pill no-indicator-dot" data-state="${state}" data-guide-phase="${idx}" aria-pressed="${idx===selected}"${step===current?' aria-current="step"':''}>${mark}<span>${escape(step.label)}</span></button>`;
  }).join('<span class="step-chevron" aria-hidden="true">›</span>');
  return `<nav class="job-steps" aria-label="订单办理阶段">${pills}</nav>`;
 }
 // Frappe's form dashboard / form links structure, rendered with Chinese labels.
 function documentLinks(title,content){
  return `<div class="form-dashboard-wrapper"><div class="form-links form-dashboard-section"><h3 class="section-head">${escape(title)}</h3><div class="transactions">${content}</div></div></div>`;
 }
 // InvenTree stock table accessors and state filters, adapted for the local fixture.
 const stockColumns=[
  {accessor:'part_detail.name',title:'物料'},
  {accessor:'batch',title:'批次'},
  {accessor:'location_detail.name',title:'库位'},
  {accessor:'in_stock',title:'原料在库'},
  {accessor:'in_transit',title:'在途待签'},
  {accessor:'allocated',title:'工位暂存'},
  {accessor:'consumed',title:'生产实耗'}
 ];
 const stockStates={available:'可用',allocated:'已分配',consumed:'已消耗',installed:'已装配',in_stock:'在库',sent_to_customer:'已发客户'};
 return {stepsMarkup,documentLinks,stockColumns,stockStates};
})();
