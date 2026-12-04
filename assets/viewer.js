(() => {
 'use strict';
 const data=JSON.parse(document.getElementById('workflow-data').textContent);
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const list=xs=>'<ul>'+xs.map(s=>`<li>${esc(s)}</li>`).join('')+'</ul>';
 const source=id=>data.sources.find(s=>s.id===id);
 const flow=id=>data.flows.find(f=>f.id===id);
 const cases=data.cases||[];
 const product=id=>data.product_functions.find(p=>p.id===id);
 const productLink=id=>{const p=product(id);return `<a href="${esc(source(p.source).url)}" target="_blank" rel="noopener noreferrer">${esc(p.name)}</a>`;};
 const caseButton=(example,location)=>`<button id="case-open-${location}-${example.id}" type="button" class="text-button" data-case="${esc(example.id)}">${esc(example.title)} →</button>`;
 const viewOptions=[['functions','功能说明'],['diagram','操作流程图'],['handoff','数据与交接'],['control','异常与控制'],['sources','采用条件与来源'],['case','实操案例']];
 const workbenchViews=[['functions','业务单据'],['handoff','数据流转'],['diagram','流程图'],['control','异常处理'],['sources','产品手册']];
 const caseForView=s=>s.perspective==='industry'?cases.find(example=>example.flow===s.flow&&example.industry===s.industry):null;
 const nextNode=(f,n)=>n.normal_end?null:f.nodes.find(x=>x.id===n.normal_next)||f.nodes[f.nodes.indexOf(n)+1]||null;
 const nextDescription=(f,n)=>n.normal_end?'本路径结束：'+n.normal_end:nextNode(f,n)?(n.next_label||'完成并交接')+' → '+nextNode(f,n).title:f.end;
 const feature=id=>data.features.find(x=>x.id===id);
 const system=id=>data.systems.find(x=>x.id===id);
 const coreSystems=['mes','wms','erp','qms'];
 const systems=[...coreSystems.map(system).filter(Boolean),...data.systems.filter(s=>!coreSystems.includes(s.id))];
 const modules=data.system_modules||systems.map(s=>({
  system:s.id,id:'all',title:'全部功能',summary:s.scope,objects:'',checkpoint:s.boundary,sources:[],
  features:data.features.filter(ft=>ft.system===s.id).map(ft=>ft.id)
 }));
 const moduleByFeature=new Map(modules.flatMap(m=>m.features.map(id=>[id,m])));
 const defaultSystem=systems[0].id, defaultIndustry=data.industries[0].id;
 const defaults={perspective:'system',system:defaultSystem,module:'',feature:'',record:'',industry:defaultIndustry,sector:'all',contract:'',stage:'',flow:'',node:'',view:'functions',query:'',detour:false,caseOpen:''};
 const defaultIndustryRoute=id=>({...defaults,perspective:'industry',industry:id,flow:data.industries.find(i=>i.id===id).default_flow,view:'diagram'});
 const storageKey='luz-workflow-atlas-v4';
 const compact=matchMedia('(max-width: 767px)');
 let state={...defaults};
 let lastIndustry=defaultIndustry, trail=[], memories={}, renderedHash='';
 const training=createWorkflowTraining(data,esc,featureAddress,key=>{state.record=key;saveHash();});
 const walkthrough=createWorkflowWalkthrough(training,$('walkthrough-panel'),esc);
 const isIndustry=()=>state.perspective==='industry';
 const routeKey=s=>s.perspective==='guide'?'guide':s.perspective==='industry'?'industry:'+s.industry:'system:'+s.system;
 const firstNode=ft=>ft.work.own_node_ids[0]||ft.node_ids[0];
 const screenTitle=ft=>training?.title(ft)||ft.title;
 const featureTitle=()=>{
  const ft=feature(state.feature);
  return !isIndustry()&&!state.detour&&ft?screenTitle(ft):flow(state.flow)?.title;
 };
 const inIndustry=(f,id)=>id==='all'||f.industries.includes('all')||f.industries.includes(id);
 function available(){return data.flows.filter(f=>inIndustry(f,isIndustry()?state.industry:state.sector));}
 function matches(value){return state.query.trim().toLowerCase().split(/\s+/).every(word=>value.toLowerCase().includes(word));}
 function filtered(){return available().filter(f=>matches(JSON.stringify(f)));}
 function matchingModules(){
  return modules.filter(m=>m.system===state.system).map(module=>{
   const features=module.features.map(feature).filter(ft=>{
    const f=flow(ft.flow);
    const ownNodes=f.nodes.filter(n=>ft.work.own_node_ids.includes(n.id));
    const searchable=[module.title,ft.title,screenTitle(ft),data.departments[ft.department],ft.rule,ft.work.locate,ft.work.entry,...ownNodes.flatMap(n=>[n.title,n.inputs,...n.manual])];
    return inIndustry(f,state.sector)&&matches(searchable.join(' '));
   });
   return {module,features};
  }).filter(item=>item.features.length);
 }
 function resetContext(){state.detour=false;state.query='';trail=[];}
 function tabMarkup(id,label,selected,prefix,labelSuffix=''){
  return `<button id="${prefix}-${id}" type="button" role="tab" aria-selected="${selected}" tabindex="${selected?0:-1}" data-value="${id}"${labelSuffix?' aria-label="'+esc(label+' '+labelSuffix)+'"':''}>${esc(label)}${labelSuffix?'<span class="tab-name" aria-hidden="true">'+esc(labelSuffix)+'</span>':''}</button>`;
 }
 function tabPanel(id,labelledBy){
  const panel=$(id);
  if(labelledBy){
   panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',labelledBy);
  }else{
   panel.removeAttribute('role');panel.removeAttribute('aria-labelledby');
  }
 }
 function revealTab(tab){
  const rail=tab?.closest('#perspective-tabs')||tab?.parentElement;
  if(!rail||rail.scrollWidth<=rail.clientWidth)return;
  const viewport=rail.getBoundingClientRect(), position=tab.getBoundingClientRect();
  if(position.left<viewport.left)rail.scrollLeft+=position.left-viewport.left-3;
  if(position.right>viewport.right)rail.scrollLeft+=position.right-viewport.right+3;
 }
 function focusTab(tab){
  if(!tab)return;
  tab.focus({preventScroll:true});revealTab(tab);
 }
 function bindTabs(el,fn){
  el.onclick=e=>{
   const button=e.target.closest('[role=tab]');
   if(!button)return;
   fn(button.dataset.value);
   focusTab($(button.id));
  };
  el.onkeydown=e=>{
   const tabs=[...el.querySelectorAll('[role=tab]')], index=tabs.indexOf(e.target);
   if(index<0)return;
   const vertical=el.getAttribute('aria-orientation')==='vertical';
   const previous=vertical?'ArrowUp':'ArrowLeft', next=vertical?'ArrowDown':'ArrowRight';
   const target=e.key===next?(index+1)%tabs.length:e.key===previous?(index+tabs.length-1)%tabs.length:e.key==='Home'?0:e.key==='End'?tabs.length-1:-1;
   if(target<0)return;
   e.preventDefault();
   tabs.forEach((button,i)=>{button.tabIndex=i===target?0:-1;});
   focusTab(tabs[target]);
  };
  el.onfocusout=e=>{
   if(el.contains(e.relatedTarget))return;
   el.querySelectorAll('[role=tab]').forEach(button=>{button.tabIndex=button.getAttribute('aria-selected')==='true'?0:-1;});
  };
 }
 function saveHash(mode='replace'){
  const p=new URLSearchParams();
  const keys=state.perspective==='guide'?[]:isIndustry()?['industry','contract','stage']:['system','module','sector','feature','record','contract'];
  for(const k of ['perspective',...keys,'flow','node','view','query'])if(state[k])p.set(k,state[k]);
  if(state.view==='case'&&state.caseOpen)p.set('caseOpen',state.caseOpen);
  if(state.detour)p.set('detour','1');
  renderedHash='#'+p;
  if(mode==='push')history.pushState({atlasTrail:trail},'',renderedHash);
  else history.replaceState({...history.state,atlasTrail:trail},'',renderedHash);
  memories[routeKey(state)]={...state};
  if(isIndustry())lastIndustry=state.industry;
  try{sessionStorage.setItem(storageKey,JSON.stringify({memories,lastIndustry}));}catch{}
 }
 function applyHash(){
  const p=new URLSearchParams(location.hash.slice(1));
  if(!p.size||p.get('perspective')==='guide'){state={...defaults,perspective:'guide'};return;}
  const industry=data.industries.find(i=>i.id===p.get('industry'));
  const ft=feature(p.get('feature'));
  const legacy=data.features.find(x=>p.get('perspective')==='department'&&x.department===p.get('dept'));
  const selectedSystem=ft?.system||system(p.get('system'))?.id||legacy?.system||defaultSystem;
  state=p.get('perspective')==='industry'?defaultIndustryRoute(industry?.id||defaultIndustry):{...defaults,system:selectedSystem};
  if(data.industries.some(i=>i.id===p.get('sector')))state.sector=p.get('sector');
  state.feature=ft?.id||'';
  state.record=p.get('record')||'';
  state.module=moduleByFeature.get(ft?.id)?.id||p.get('module')||'';
  state.contract=feature(p.get('contract'))?.id||'';
  state.query=p.get('query')||'';
  state.stage=p.get('stage')||'';
  const candidate=flow(p.get('flow'));
  if(candidate&&available().includes(candidate)){
   state.flow=candidate.id;
   state.node=candidate.nodes.find(n=>n.id===p.get('node'))?.id||'';
   state.detour=p.get('detour')==='1';
  }
  if(viewOptions.some(([id])=>id===p.get('view')))state.view=p.get('view');
  state.caseOpen=p.get('caseOpen')||'';
 }
 function recordOrigin(trigger){
  if(state.view==='case')rememberOpenSteps();
  const disclosure=trigger?.closest('details');
  const restore={top:window.scrollY,element:trigger?.id,disclosure:disclosure?.id};
  history.replaceState({...history.state,atlasRestore:restore},'');
  trail=[...trail,caseForView(state)&&state.view==='case'?caseForView(state).title:featureTitle()||'原流程'];
 }
 function focusContent(id='flow-title'){
  const target=$(id);
  target?.focus({preventScroll:true});target?.scrollIntoView({block:'start'});
 }
 function jumpFlow(id,node,trigger){
  const f=flow(id);if(!f||!available().includes(f))return;
  recordOrigin(trigger);
  state.flow=id;state.node=f.nodes.some(n=>n.id===node)?node:f.nodes[0].id;state.view='diagram';state.query='';state.detour=true;
  renderNavigation('push');focusContent();
 }
 function jumpFeature(id,node,view='functions',trigger){
  const ft=feature(id);if(!ft)return;
  recordOrigin(trigger);
  const sector=isIndustry()?state.industry:state.sector;
  state={...defaults,system:ft.system,module:moduleByFeature.get(ft.id)?.id||'',sector:inIndustry(flow(ft.flow),sector)?sector:'all',feature:id,record:trigger?.dataset.record||'',contract:id,flow:ft.flow,node:ft.node_ids.includes(node)?node:firstNode(ft),view};
  training?.select(state.feature,state.record);
  renderNavigation('push');
  focusContent(view==='diagram'?'node-title':'flow-title');
 }
 function jumpCase(id,trigger){
  const example=cases.find(item=>item.id===id);
  if(!example)return;
  if(state.view!=='case'||caseForView(state)?.id!==id){
   recordOrigin(trigger);
   state={...defaultIndustryRoute(example.industry),flow:example.flow,view:'case'};
   renderNavigation('push');
  }
  focusContent('case-title');
 }
 function renderJourney(){
  const ind=data.industries.find(x=>x.id===state.industry),journey=data.journeys.find(x=>x.industry===state.industry);
  $('industry-tabs').innerHTML=data.industries.map(i=>tabMarkup(i.id,i.name,i.id===state.industry,'industry')).join('');
  $('industry-panel').setAttribute('aria-labelledby','industry-'+state.industry);$('industry-note').textContent=ind.note;
  const industryCases=cases.filter(example=>example.industry===state.industry);
  $('industry-case').hidden=industryCases.length===0;
  $('industry-case').innerHTML=industryCases.map(example=>caseButton(example,'industry')).join('');
  $('journey-chain').innerHTML=journey.stages.map((s,i)=>`<li><button type="button" data-stage="${s.id}" ${s.id===state.stage?'aria-current="step"':''}><strong>${i+1}. ${esc(s.title)}</strong><span>${esc(s.owner)}</span><span>${esc(s.objects)}</span></button></li>`).join('');
  const selected=journey.stages.find(x=>x.id===state.stage);
  $('stage-context').innerHTML=selected?`<strong>${esc(selected.title)}</strong><div class="inline-actions">${selected.related.filter(id=>available().includes(flow(id))).map(id=>`<button class="text-button" type="button" data-flow="${id}">${esc(flow(id).title)} →</button>`).join('')}</div><details><summary>本阶段的部门功能与承接</summary><div class="inline-actions">${selected.feature_ids.map(feature).map(ft=>`<button type="button" class="text-button" data-feature="${ft.id}">${esc(data.departments[ft.department]+' · '+ft.title)} →</button>`).join('')}</div></details>`:'';
  $('journey-conditional').innerHTML=journey.conditional.map(x=>`<button type="button" class="text-button" data-flow="${x.flow}">${esc(x.title)} · ${esc(x.condition)} →</button>`).join('');
  $('journey-support').innerHTML=journey.support.map(id=>`<button type="button" class="text-button" data-flow="${id}">${esc(flow(id).title)} →</button>`).join('');
 }
 function renderModuleSummary(module){
  const region=$('module-summary');
  region.hidden=!module;
  if(!module)return;
  const citations=module.sources.map(source).map(s=>`<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a></li>`).join('');
  region.innerHTML=`<p>${esc(module.summary)}</p>
   <dl class="function-basics">${module.objects?`<dt>业务对象</dt><dd>${esc(module.objects)}</dd>`:''}
   <dt>关键核对</dt><dd>${esc(module.checkpoint)}</dd></dl>
   ${citations?`<details><summary>模块参考手册</summary><ul>${citations}</ul></details>`:''}`;
 }
 function renderSystemNavigation(){
  const current=system(state.system);
  $('system-heading').textContent=current.full_name;
  if($('catalog-search').value!==state.query)$('catalog-search').value=state.query;
  $('catalog-search').placeholder='搜索 '+current.name+' 功能';
  $('catalog-clear').hidden=!state.query;
  $('sector-picker').value=state.sector;
  const choices=matchingModules();
  const selected=choices.find(item=>item.module.id===state.module)||choices[0];
  const ft=selected?.features.find(item=>item.id===state.feature)||selected?.features[0];
  if(selected)state.module=selected.module.id;
  if(!state.detour){
   if(ft&&(state.feature!==ft.id||state.flow!==ft.flow||!state.node))state.node=firstNode(ft);
   if(ft&&state.feature!==ft.id)state.record='';
   state.flow=ft?.flow||'';
   if(ft)state.feature=ft.id;
  }
  $('module-tabs').innerHTML=choices.map(({module})=>tabMarkup(module.id,module.title,module.id===state.module,'module')).join('');
  tabPanel('module-panel',selected?'module-'+state.module:null);
  const hasChoices=selected?.features.length>1;
  $('feature-tabs').hidden=!hasChoices;
  $('feature-tabs').innerHTML=hasChoices?selected.features.map(item=>tabMarkup(item.id,screenTitle(item),item.id===ft.id,'feature')).join(''):'';
  tabPanel('feature-panel',hasChoices?'feature-'+ft.id:null);
  renderModuleSummary(training?null:selected?.module);
  revealTab($('module-'+state.module));
  if(hasChoices)revealTab($('feature-'+ft.id));
 }
 function renderIndustryNavigation(){
  renderJourney();
  if($('flow-search').value!==state.query)$('flow-search').value=state.query;
  const defaultFlow=data.industries.find(x=>x.id===state.industry).default_flow;
  const options=filtered().sort((a,b)=>Number(b.id===defaultFlow)-Number(a.id===defaultFlow));
  if(state.detour&&flow(state.flow))options.unshift({id:'handoff',title:'交接流程 · '+flow(state.flow).title});
  if(!state.detour&&!options.some(option=>option.id===state.flow)){
   state.flow=options[0]?.id||'';state.node='';
  }
  $('flow-picker').innerHTML=options.length?options.map(o=>`<option value="${o.id}">${esc(o.title)}</option>`).join(''):'<option value="">没有匹配流程</option>';
  $('flow-picker').value=state.detour?'handoff':state.flow;
  $('flow-picker').disabled=!options.length;
  revealTab($('industry-'+state.industry));
 }
 function renderNavigation(mode='replace'){
  const industry=isIndustry(),guide=state.perspective==='guide',activeTab='top-'+(guide?'guide':industry?'industry':state.system);
  for(const button of $('perspective-tabs').querySelectorAll('[role=tab]')){
   const selected=button.id===activeTab;
   button.setAttribute('aria-selected',selected);button.tabIndex=selected?0:-1;
  }
  $('perspective-panel').setAttribute('aria-labelledby',activeTab);
  $('walkthrough-panel').hidden=!guide;
  $('atlas-layout').hidden=guide;
  if(guide){$('functions-content').replaceChildren();walkthrough.render();saveHash(mode);workflowControls.sync($('perspective-tabs'));return;}
  $('walkthrough-panel').replaceChildren();
  $('atlas-layout').dataset.mode=industry?'industry':'system';
  $('industry-controls').hidden=!industry;$('industry-picker').hidden=!industry;
  $('system-sidebar').hidden=industry;$('catalog-tools').hidden=industry;
  if(industry){
   $('module-summary').hidden=true;$('feature-tabs').hidden=true;
   tabPanel('module-panel',null);tabPanel('feature-panel',null);
   renderIndustryNavigation();
  }else renderSystemNavigation();
  if(!industry)revealTab($(activeTab));
  const back=trail.at(-1);
  $('back-context').hidden=!back;
  $('back-context').setAttribute('aria-label',back?'返回 '+back:'返回原流程');
  $('selection-context').hidden=!state.detour;$('selection-context').textContent=state.detour?'当前交接：'+flow(state.flow).title:'';
  renderFlow(mode);
 }
 function renderFlow(mode='replace'){
  const f=flow(state.flow);$('flow-content').hidden=!f;$('no-results').hidden=!!f;
  if(!f){
   const message=isIndustry()?'本行业没有匹配流程。调整关键词或清空搜索后查看。':'当前系统没有匹配功能。调整关键词或适用行业后查看。';
   $('no-results').textContent=message;$('live-status').textContent=message;
   $('print-content').innerHTML='<p>'+esc(message)+'</p>';
   workflowControls.sync();saveHash(mode);return;
  }
  if(!f.nodes.some(n=>n.id===state.node))state.node=f.nodes[0].id;
  $('flow-title').textContent=featureTitle()||f.title;
  $('trigger').textContent=f.trigger;$('finish').textContent=f.end;
  $('flow-note').textContent=f.notes;
  $('source-inline').innerHTML='依据：'+f.sources.map(id=>`<a href="#source-${id}" data-source="${id}">${id.replace('SRC-','S')}</a>`).join(' · ');
  const example=caseForView(state);
  if(!example&&state.view==='case')state.view='diagram';
  const viewingCase=example&&state.view==='case';
  const ft=!isIndustry()&&!state.detour?feature(state.feature):null;
  const live=!!(training&&ft);
  const viewingFunction=ft&&state.view==='functions';
  $('flow-context').hidden=isIndustry()||state.detour||viewingFunction||live;
  $('flow-context').textContent=f.title;
  $('flow-scope').hidden=!!viewingCase||!!viewingFunction||live;$('source-inline').hidden=!!viewingCase||!!viewingFunction||live;
  $('flow-note').hidden=!!viewingCase||!!viewingFunction||live||!f.notes;
  const views=live?workbenchViews:isIndustry()?[viewOptions[1],['functions','功能与承接'],...viewOptions.slice(2)]:viewOptions;
  $('view-tabs').innerHTML=views.filter(([id])=>id!=='case'||example).map(([id,title])=>tabMarkup(id,title,id===state.view,'view')).join('');
  revealTab($('view-'+state.view));
  viewOptions.forEach(([id])=>{$(id+'-panel').hidden=id!==state.view;});
  for(const view of ['handoff','controls','manuals']){
   $('training-'+view).hidden=!live;$('process-'+view).hidden=live;
  }
  if(state.view==='diagram'){renderGraph(f);renderNode(f);}
  if(state.view==='functions'){
   if(live){
    state.record=training.renderFeature(ft,$('functions-content'));
   }else{
    $('functions-content').onclick=null;
    renderFunctions(f);
   }
  }
  if(state.view==='handoff'){
   if(live)training.renderTransfers(ft,$('training-handoff'));
   else renderHandoff(f);
  }
  if(state.view==='control'){
   if(live)training.renderExceptions(ft,$('training-controls'));
   else renderControls(f);
  }
  if(live&&state.view==='sources')training.renderManuals(ft,$('training-manuals'));
  renderSources(f);renderRelated(f);
  if(live)$('related-section').hidden=true;
  if(viewingCase){
   $('case-panel').innerHTML=caseHTML(example);
   $('print-content').innerHTML=`<h1>企业业务流程图册</h1><h2>制造工厂</h2>${caseHTML(example,true)}`;
   $('related-section').hidden=true;
  }else{
   $('case-panel').replaceChildren();
   renderPrint(f);
  }
  workflowControls.sync();saveHash(mode);
  $('live-status').textContent=(isIndustry()?data.industries.find(i=>i.id===state.industry).name:system(state.system).name)+'，'+$('flow-title').textContent;
 }
 function caseTable(caption,headers,rows){
  return `<div class="table-scroll case-table" tabindex="0" role="region" aria-label="${esc(caption)}"><table><caption>${esc(caption)}</caption><thead><tr>${headers.map(header=>`<th scope="col">${esc(header)}</th>`).join('')}</tr></thead><tbody>${rows.map(([head,...values])=>`<tr><th scope="row">${esc(head)}</th>${values.map(value=>`<td>${esc(value)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
 }
 function caseHTML(example,printing=false){
  const links=refs=>`<p class="case-sources">产品依据 ${refs.map(productLink).join(' ')}</p>`;
  const openSteps=new Set(state.caseOpen.split(','));
  const stepHTML=step=>`<details class="case-step" ${printing?'':`id="case-step-${esc(step.id)}"`} data-case-step="${esc(step.id)}" ${printing||openSteps.has(step.id)?'open':''}><summary>${esc(step.title)}<span class="case-step-doc">${esc(step.document)}</span></summary><p><strong>岗位</strong> ${esc(step.role)}</p><p><strong>人员操作</strong> ${esc(step.manual)}</p><p><strong>系统处理</strong> ${esc(step.automatic)}</p><p><strong>数据与交接</strong> ${esc(step.result)}</p>${links(step.refs)}${printing?'':`<button id="case-jump-${esc(step.id)}" type="button" class="text-button" data-feature="${esc(step.feature)}" data-start="${esc(step.node)}" data-open-view="diagram">${esc(feature(step.feature).title)} →</button>`}</details>`;
  const stepsHTML=steps=>`<div class="case-steps">${steps.map(stepHTML).join('')}</div>`;
  const lanes=example.lanes.map(lane=>`<section><h4>${esc(lane.title)}</h4>${stepsHTML(lane.steps)}<p class="case-track-end">${esc(lane.handoff)}</p></section>`).join('');
  const variant=example.variant;
  return `<h3 ${printing?'':'id="case-title" tabindex="-1"'}>${esc(example.title)}</h3>
   <div class="case-intro"><p>${esc(example.scope)}</p><p>${esc(example.premise)}</p></div>
   ${caseTable('两级物料清单',['层级','物料','供给方式','需求量','用料关系'],example.bom)}
   <h4>接单和计划投放</h4>${stepsHTML(example.start)}
   <h4>采购、委外和自制</h4><p class="case-dependency">${esc(example.dependencies.execution)}</p><div class="case-lanes">${lanes}</div>
   <h4>成本、出库和毛利</h4><p class="case-dependency">${esc(example.dependencies.cost)}</p>${stepsHTML(example.finish)}
   <div class="case-intro"><p>${esc(example.numerical)}</p></div>
   <h4>${esc(variant.title)}</h4>${caseTable('两种生产方式的业务处理',['步骤','按单生产','计划生产'],variant.rows)}<div class="case-intro"><p>${esc(variant.example)}</p><p>${esc(variant.scope)}</p></div>${links(variant.refs)}
   <h4>变更、缺料与成本差异</h4><div class="case-control">${list(example.controls)}</div>`;
 }
 function rememberOpenSteps(){
  if(state.view!=='case')return;
  const openSteps=[...$('case-panel').querySelectorAll('[data-case-step][open]')].map(step=>step.dataset.caseStep).join(',');
  if(openSteps!==state.caseOpen){state.caseOpen=openSteps;saveHash();}
 }
 $('case-panel').addEventListener('toggle',rememberOpenSteps,true);
 function wrap(s,max){let out=[];let chars=Array.from(s);while(chars.length)out.push(chars.splice(0,max).join(''));return out;}
 function txt(s,x,y,max=18,cls='svg-title'){return `<text x="${x}" y="${y}" class="${cls}">${wrap(s,max).map((t,i)=>`<tspan x="${x}" dy="${i?20:0}">${esc(t)}</tspan>`).join('')}</text>`;}
 function renderGraph(f){
  const nodes=f.nodes; const pos={};let y=44;
  for(const n of nodes){pos[n.id]=y;y+=Math.max(n.normal_end?176:146,f.branches.filter(b=>b.from_id===n.id).length*96+44);}
  let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="680" height="${y+40}" viewBox="0 0 680 ${y+40}" aria-labelledby="graph-name"><title id="graph-name">${esc(f.title)}。左侧为主线，右侧为条件分支；可点击或键盘选取节点。</title><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path class="graph-arrow" d="M0 0 L10 5 L0 10z"/></marker></defs>`;
  svg+=txt('正常主线',26,22,20,'svg-caption')+txt('条件与异常回程',410,22,20,'svg-caption');
  for(let i=0;i<nodes.length;i++){
   const n=nodes[i],ny=pos[n.id];const targetNode=nextNode(f,n);const ni=targetNode?nodes.indexOf(targetNode):-1;
   if(ni<nodes.length&&ni>=0){const target=nodes[ni];const label=n.next_label||'完成并交接';
    const path=ni===i+1?`M170 ${ny+96} L170 ${pos[target.id]-10}`:`M26 ${ny+48} H12 V${pos[target.id]+48} H26`;
    svg+=`<path d="${path}" class="main-edge" marker-end="url(#arrow)"/>`;
    svg+=txt(label,184,ny+120,18,'svg-caption');
   }
   if(n.normal_end)svg+=txt('本路径结束 · '+n.normal_end,42,ny+122,22,'svg-caption');
   svg+=`<g role="button" tabindex="0" aria-label="第${i+1}步 ${esc(n.title)}，${esc(n.role)}" aria-pressed="${n.id===state.node}" data-node="${n.id}" class="graph-node ${n.id===state.node?'selected':''}"><rect x="26" y="${ny}" width="290" height="96" rx="8"/>${txt(String(i+1).padStart(2,'0')+'  '+n.title,42,ny+25,18)}${txt(n.role,42,ny+51,20,'svg-caption')}${txt(n.system.length>23?n.system.slice(0,22)+'…':n.system,42,ny+78,24,'svg-caption')}</g>`;
   f.branches.filter(b=>b.from_id===n.id).forEach((b,k)=>{let by=ny+k*96;let to=b.to_id?nodes.findIndex(z=>z.id===b.to_id)+1:0;
    svg+=`<path d="M316 ${ny+48} H360 V${by+38} H400" class="branch-edge" marker-end="url(#arrow)"/><g role="button" tabindex="0" class="branch-node" aria-label="${esc(b.condition)}，查看条件与去向" data-branch="${f.branches.indexOf(b)}"><rect x="400" y="${by}" width="254" height="78" rx="8"/>${txt(b.condition,414,by+24,16,'svg-caption')}${txt(to?'处理后 → 第 '+to+' 步':b.external_flow?'交接 → '+b.external_flow:b.terminal_label||'本路径结束',414,by+62,20,'svg-caption')}</g>`;
   });
  }
  svg+=txt('结束 · '+f.end,26,y+12,38,'svg-caption')+'</svg>';
  $('graph').innerHTML=svg;
 }
 function renderNode(f){let n=f.nodes.find(n=>n.id===state.node)||f.nodes[0];state.node=n.id;let idx=f.nodes.indexOf(n);
  $('node-title').textContent=`${String(idx+1).padStart(2,'0')}  ${n.title}`;
  $('node-role').textContent=n.role+' · '+n.system;
  $('node-detail').innerHTML=`<dl class="node-data"><dt>进入本阶段</dt><dd>${esc(n.entry||f.trigger)}</dd><dt>接收的数据 / 凭证</dt><dd>${esc(n.inputs)}</dd><dt>人怎么操作</dt><dd>${list(n.manual)}</dd><dt>系统怎么处理</dt><dd>${esc(n.automatic)}<span class="small-note">自动规则须已启用；否则由该责任岗位补录并交复核人核对。</span></dd><dt>数据发生什么变化</dt><dd>${list(n.changes)}</dd><dt>交给谁 / 到哪里</dt><dd>${esc(n.destination)}</dd><dt>完成凭证</dt><dd>${esc(n.evidence)}</dd></dl>`;
  const next=nextNode(f,n);
  $('node-detail').insertAdjacentHTML('beforeend',`<p class="aux"><strong>正常去向：</strong>${esc(nextDescription(f,n))}</p>`);
  $('node-prev').disabled=idx===0;$('node-next').disabled=!next;
  $('node-prev').setAttribute('aria-label','前一节点');$('node-next').setAttribute('aria-label',next?'主线下一步':'主线已结束');
  $('node-position').textContent=`${idx+1} / ${f.nodes.length}`;
  const bs=f.branches.filter(b=>b.from_id===n.id);
  $('node-branches').innerHTML=bs.length?'<h3>条件与回程</h3>'+bs.map(b=>branchHTML(b,f)).join(''):'<p class="aux">本节点无单列分支；缺少完成凭证时保留待办，由责任岗位核实。</p>';
  const drills=(n.drilldowns||[]).filter(x=>available().includes(flow(x.flow)));
  $('node-drilldowns').innerHTML=drills.length?'<h4>相关办理流程</h4>'+drills.map(x=>`<button type="button" class="text-button" data-flow="${x.flow}" data-start="${x.node}">${esc(x.label)} →</button>`).join('<br>'):'';
 }
 function branchHTML(b,f){let n=f.nodes.find(n=>n.id===b.to_id),other=flow(b.external_flow),verb=n&&f.nodes.indexOf(n)>f.nodes.findIndex(x=>x.id===b.from_id)?'继续到':'回到';return `<div class="branch-detail"><strong>${esc(b.condition)}</strong><p>${esc(b.role)}：${esc(b.action)}</p><p>数据变化：${esc(b.changes)}</p>${n?`<button type="button" class="text-button" data-goto="${n.id}">${verb} ${esc(n.title)} →</button>`:`<p>${esc(b.terminal)}</p>`}${other&&available().includes(other)?`<button type="button" class="text-button" data-flow="${other.id}" data-start="${b.external_node||other.nodes[0].id}">转到 ${esc(other.title)} →</button>`:''}</div>`;}
 function chooseNode(id,focus=false){state.node=id;const f=flow(state.flow);renderGraph(f);renderNode(f);saveHash();
  if(focus){$('node-title').focus({preventScroll:true});if(innerWidth<900)$('node-title').scrollIntoView({behavior:'auto',block:'start'});}}
 function renderHandoff(f){$('handoff-body').innerHTML=f.nodes.map((n,i)=>`<tr><th scope="row">${i+1} · ${esc(n.title)}<br><span class="aux">${esc(n.role)}</span></th><td>${esc(n.inputs)}</td><td>${n.changes.map(esc).join('<br>')}</td><td>${esc(n.destination)}</td><td>${esc(n.evidence)}</td></tr>`).join('');}
 function functionOptions(f){
  if(!isIndustry()&&!state.detour)return [feature(state.feature)];
  const direct=data.features.filter(ft=>ft.flow===f.id);
  if(direct.length)return direct;
  const ids=new Set(data.journeys.find(j=>j.industry===state.industry)?.stages.flatMap(s=>s.feature_ids)||[]);
  return [...ids].map(feature);
 }
 function featureAddress(ft,node,view){
  return '#'+new URLSearchParams({perspective:'system',system:ft.system,module:moduleByFeature.get(ft.id).id,feature:ft.id,flow:ft.flow,node,view});
 }
 function edgeBasis(e){
  if(!e.product_trace)return '<p class="contract-basis">参考业务交接 · 由企业确认职责、凭证和接手方式。</p>';
  return `<p class="contract-basis"><strong>产品对应</strong> ${esc(e.product_trace.scope)}</p><p class="case-sources">${e.product_trace.refs.map(productLink).join(' ')}</p>`;
 }
 function edgeHTML(e,incoming=false){
  const ft=feature(incoming?e.from_feature:e.to_feature),nid=incoming?e.from_node:e.to_node;
  const from=feature(e.from_feature),to=feature(e.to_feature);
  const a=flow(from.flow).nodes.find(n=>n.id===e.from_node),b=flow(to.flow).nodes.find(n=>n.id===e.to_node);
  const id='handoff-'+e.id+(incoming?'-in':'-out');
  const systemName=system(ft.system).name;
  const kind={normal:'正常交接',conditional:'条件接入',review:'审核交接',return:'异常回程'}[e.kind];
  return `<details class="contract-edge" id="${id}"><summary><span class="edge-kind">${esc(kind)}</span>${esc(systemName+' · '+ft.title)}<span class="edge-trigger">${esc(e.trigger)}</span></summary><dl class="contract-data"><dt>交接点与岗位</dt><dd>${esc(a.title+'（'+a.role+'） → '+b.title+'（'+b.role+'）')}</dd><dt>交什么数据</dt><dd>${esc(e.data)}</dd><dt>数据怎样变化</dt><dd>${esc(e.changes)}</dd><dt>何时算接收</dt><dd>${esc(e.receipt)}</dd><dt>异常回程</dt><dd>${esc(e.recovery)}</dd></dl>${edgeBasis(e)}<a id="${id}-feature" class="handoff-link" href="${esc(featureAddress(ft,nid,'functions'))}" data-feature="${ft.id}" data-start="${nid}">在 ${esc(systemName)} 查看功能 →</a><br><a id="${id}-operation" class="handoff-link" href="${esc(featureAddress(ft,nid,'diagram'))}" data-feature="${ft.id}" data-start="${nid}" data-open-view="diagram">查看交接节点操作 →</a></details>`;
 }
 function renderProductAlignment(ft){
  const review=ft.product_alignment;
  const coverage=review?`<div class="product-coverage"><p><strong>${review.level==='function'?'有具体产品功能':'参考业务模式'}</strong> ${esc(review.match)}</p><p><strong>企业规则</strong> ${esc(review.boundary)}</p></div>`:'';
  const items=ft.product_refs.map(id=>{
   const p=product(id),s=source(p.source);
   return `<details class="product-function"><summary>${esc(p.product+' · '+p.name)}</summary><p>${esc(p.fact)}</p><p><strong>适用条件</strong> ${esc(p.limit)}</p><p class="aux">正文 ${esc(p.locator)} · 核对 ${esc(s.verified_date)}</p><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">查看官方原文 · ${esc(s.id)}</a></details>`;
  }).join('');
  const examples=cases.filter(example=>example.feature_ids.includes(ft.id));
  return `<section class="product-section"><h3>成熟产品中的对应功能</h3>${coverage}${items}${examples.length?`<div class="case-entry">${examples.map(example=>caseButton(example,ft.id)).join('')}</div>`:''}</section>`;
 }
 function renderFunctions(f){
  const options=functionOptions(f).filter(Boolean);if(!options.length){$('functions-content').innerHTML='<p>请从行业阶段选择具体功能。</p>';return;}
  const ft=options.find(x=>x.id===state.contract)||options[0];state.contract=ft.id;
  const ins=data.function_handoffs.filter(e=>e.to_feature===ft.id),outs=data.function_handoffs.filter(e=>e.from_feature===ft.id);
  const w=ft.work, process=flow(ft.flow);
  const facts=[
   ['办理入口',w.entry],['岗位职责',w.responsibility],['查询字段',w.locate],
   ['开始条件',w.prerequisite],['完成条件',w.completion],['验收凭证',w.acceptance],['异常处理',w.exception]
  ];
  const operations=w.own_node_ids.map(id=>{
   const n=process.nodes.find(item=>item.id===id);
   return `<li><details id="operation-${id}"><summary>${esc(n.title)} <span class="operation-place">${esc(n.system)}</span></summary><p class="aux">${esc(n.role)}</p><p><strong>收到</strong> ${esc(n.inputs)}</p>${list(n.manual)}<p><strong>系统处理</strong> ${esc(n.automatic)}</p><p><strong>完成凭证</strong> ${esc(n.evidence)}</p><a id="operation-link-${id}" class="handoff-link" href="${esc(featureAddress(ft,id,'diagram'))}" data-feature="${ft.id}" data-start="${id}" data-open-view="diagram">查看节点与分支 →</a></details></li>`;
  }).join('');
  $('functions-content').innerHTML=`${options.length>1?`<div class="field function-choice"><label for="contract-picker">选择参与功能</label><select id="contract-picker">${options.map(x=>`<option value="${x.id}" ${x.id===ft.id?'selected':''}>${esc(system(x.system).name+' · '+x.title)}</option>`).join('')}</select></div>`:''}
   <p class="function-rule">${esc(ft.rule)}</p>
   <dl class="function-facts">${facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
   <section class="function-operations"><h3>实际办理步骤</h3><ol class="operation-list">${operations}</ol></section>
   <div class="contract-columns"><section><h3>上游交入</h3>${ins.map(e=>edgeHTML(e,true)).join('')||'<p>按功能的开始条件发起。</p>'}</section>
   <section><h3>下游接手</h3>${outs.map(e=>edgeHTML(e)).join('')||'<p>满足完成条件后结清当前功能。</p>'}</section></div>
   ${renderProductAlignment(ft)}`;
  const picker=$('contract-picker');
  if(picker)picker.onchange=e=>{
   state.contract=e.target.value;renderFunctions(f);
   workflowControls.sync($('functions-content'));
   workflowControls.focusControl($('contract-picker')).focus({preventScroll:true});
   renderPrint(f);saveHash();
  };
 }
 function renderControls(f){$('controls').innerHTML=list(f.controls);
  $('exception-list').innerHTML=f.branches.map(b=>`<section class="exception"><h3>${esc(f.nodes.find(n=>n.id===b.from_id).title)}</h3>${branchHTML(b,f)}</section>`).join('');
 }
 function renderSources(f){$('sources-list').innerHTML=f.sources.map(id=>{const s=source(id);return `<li id="source-${id}"><strong>${id.replace('SRC-','S')} · ${esc(s.publisher)}</strong><br><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a><br><span class="aux">${esc(s.version)} · 核对 ${s.verified_date}</span><p>${esc(s.takeaway||s.scope)}</p></li>`;}).join('');}
 function renderRelated(f){const fs=(f.related||[]).map(flow).filter(x=>available().includes(x));$('related-section').hidden=!fs.length;
  $('related').innerHTML=fs.map(x=>`<button type="button" class="text-button" data-flow="${x.id}">${esc(x.title)} →</button>`).join('');}
 function renderPrint(f){
  const ft=!isIndustry()&&!state.detour?feature(state.feature):null;
  const context=isIndustry()?data.industries.find(x=>x.id===state.industry).name:system(state.system).name+' · '+(moduleByFeature.get(state.feature)?.title||system(state.system).full_name);
  const rule=ft?`<p>办理功能：${esc(ft.title)}<br>办理规则：${esc(ft.rule)}</p>`:'';
  $('print-content').innerHTML=`<h1>企业业务流程图册</h1><p>${esc(context)}</p>${rule}<h2>${esc(f.title)}</h2><p>开始：${esc(f.trigger)}<br>结束：${esc(f.end)}</p><p>以下系统自动处理须启用已确认规则；否则由责任岗位补录并交复核人核对。条件节点仅在相应事件发生时办理。</p>`+f.nodes.map((n,i)=>`<section><h3>${i+1} ${esc(n.title)}</h3><p>${esc(n.role)} · ${esc(n.system)}</p><p>进入：${esc(n.entry)}<br>输入：${esc(n.inputs)}</p>${list(n.manual)}<p>系统处理：${esc(n.automatic)}</p><p>变化：${n.changes.map(esc).join('；')}</p><p>交接：${esc(n.destination)}<br>凭证：${esc(n.evidence)}</p><p>正常去向：${esc(nextDescription(f,n))}</p>${f.branches.filter(b=>b.from_id===n.id).map(b=>`<p>条件：${esc(b.condition)}；${esc(b.role)}：${esc(b.action)}；变化：${esc(b.changes)}；${b.to_id?'转至 '+esc(f.nodes.find(x=>x.id===b.to_id).title):esc(b.terminal)}${b.external_flow?'；交接流程：'+esc(flow(b.external_flow).title):''}</p>`).join('')}</section>`).join('')+`<h3>管控</h3>${list(f.controls)}<p>${esc(f.notes)}</p><h3>来源</h3>${$('sources-list').outerHTML.replace(/ id="[^"]*"/g,'')}`;
  const cf=ft||(state.view==='functions'?feature(state.contract):null);if(cf){const es=data.function_handoffs.filter(e=>e.from_feature===cf.id||e.to_feature===cf.id);$('print-content').insertAdjacentHTML('beforeend',`<h3>功能与承接 · ${esc(cf.title)}</h3><p>职责：${esc(cf.work.responsibility)}<br>业务入口：${esc(cf.work.entry)}<br>定位字段：${esc(cf.work.locate)}<br>完成：${esc(cf.work.completion)}</p>`+es.map(e=>`<section><h4>${esc(feature(e.from_feature).title+' → '+feature(e.to_feature).title)}</h4><p>条件：${esc(e.trigger)}<br>数据：${esc(e.data)}<br>变化：${esc(e.changes)}<br>接收：${esc(e.receipt)}<br>回程：${esc(e.recovery)}</p></section>`).join('')+`<h3>产品功能对照</h3>`+cf.product_refs.map(id=>{const x=product(id);return `<p>${esc(x.product+' · '+x.name)}<br>${esc(x.fact)}<br>条件：${esc(x.limit)}<br>来源：${esc(x.source)}</p>`;}).join(''));}
 }
 function loadSection(initial){
  state={...initial,...memories[routeKey(initial)],detour:false};
  training?.select(state.feature,state.record);
  trail=[];
  renderNavigation('push');
 }
 function setSystemFeature(ft){
  state.feature=ft.id;state.contract=ft.id;state.module=moduleByFeature.get(ft.id).id;
  state.flow=ft.flow;state.node=firstNode(ft);state.record='';state.view='functions';state.detour=false;
  trail=[];
  renderNavigation('push');
 }
 $('system-tabs').innerHTML=systems.map(s=>tabMarkup(s.id,s.name,false,'top',coreSystems.includes(s.id)?s.full_name:'')).join('');
 for(const s of systems){
  if(coreSystems.includes(s.id))continue;
  $('top-'+s.id).setAttribute('aria-label',s.name+' '+s.full_name);
  $('top-'+s.id).title=s.full_name;
 }
 $('sector-picker').innerHTML='<option value="all">全部行业</option>'+data.industries.map(i=>`<option value="${i.id}">${esc(i.name)}</option>`).join('');
 function setModuleOrientation(){$('module-tabs').setAttribute('aria-orientation',compact.matches?'horizontal':'vertical');}
 compact.addEventListener('change',setModuleOrientation);setModuleOrientation();
 bindTabs($('perspective-tabs'),id=>{
  if(id==='guide'){
   state={...defaults,perspective:'guide'};trail=[];renderNavigation('push');
  }else if(id==='industry'){
   if(!isIndustry())loadSection(defaultIndustryRoute(lastIndustry));
  }else if(state.perspective!=='system'||state.system!==id)loadSection({...defaults,system:id});
 });
 bindTabs($('industry-tabs'),id=>{if(id!==state.industry)loadSection(defaultIndustryRoute(id));});
 bindTabs($('module-tabs'),id=>{
  if(id!==state.module||state.detour){
   const target=matchingModules().find(item=>item.module.id===id);
   if(target)setSystemFeature(target.features[0]);
  }
 });
 bindTabs($('feature-tabs'),id=>{if(id!==state.feature||state.detour)setSystemFeature(feature(id));});
 bindTabs($('view-tabs'),id=>{if(id===state.view)return;state.view=id;renderFlow();});
 $('sector-picker').onchange=e=>{state.sector=e.target.value;state.detour=false;renderNavigation();};
 $('flow-picker').onchange=e=>{
  if(e.target.value==='handoff')return;
  state.detour=false;state.flow=e.target.value;state.node='';state.stage='';state.view='diagram';
  trail=[];
  renderNavigation('push');
 };
 for(const [inputId,clearId] of [['flow-search','clear-search'],['catalog-search','catalog-clear']]){
  $(inputId).oninput=e=>{state.query=e.target.value;state.detour=false;renderNavigation();};
  $(clearId).onclick=()=>{state.query='';renderNavigation();$(inputId).focus();};
 }
 $('node-prev').onclick=()=>{const f=flow(state.flow),i=f.nodes.findIndex(n=>n.id===state.node);if(i>0)chooseNode(f.nodes[i-1].id,true);};
 $('node-next').onclick=()=>{const f=flow(state.flow),n=f.nodes.find(n=>n.id===state.node),next=nextNode(f,n);if(next)chooseNode(next.id,true);};
 $('graph').onclick=e=>{const n=e.target.closest('[data-node]'),b=e.target.closest('[data-branch]');if(n)chooseNode(n.dataset.node,true);if(b){const f=flow(state.flow),br=f.branches[+b.dataset.branch];chooseNode(br.from_id,true);$('node-branches').scrollIntoView({block:'nearest'});}};
 $('graph').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){if(e.target.matches('[data-node],[data-branch]')){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));}}};
 document.addEventListener('click',e=>{const g=e.target.closest('[data-goto]'),r=e.target.closest('[data-flow]'),s=e.target.closest('[data-source]');
  const caseLink=e.target.closest('[data-case]');if(caseLink){jumpCase(caseLink.dataset.case,caseLink);return;}
  const functionLink=e.target.closest('[data-feature]');if(functionLink){
   if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
   e.preventDefault();
   jumpFeature(functionLink.dataset.feature,functionLink.dataset.start,functionLink.dataset.openView||'functions',functionLink);return;
  }
  if(g){state.view='diagram';state.node=g.dataset.goto;renderFlow();focusContent('node-title');}
  if(r)jumpFlow(r.dataset.flow,r.dataset.start,r);
  if(s){e.preventDefault();state.view='sources';renderFlow();$('source-'+s.dataset.source)?.scrollIntoView({block:'center'});}
  const stage=e.target.closest('[data-stage]');if(stage){const target=data.journeys.find(x=>x.industry===state.industry).stages.find(x=>x.id===stage.dataset.stage);resetContext();state.stage=target.id;state.flow=target.flow;state.node=target.node;state.view='diagram';renderNavigation('push');focusContent();}
 });
 $('back-context').onclick=()=>{if(trail.length)history.back();};
 function loadAddress(restorePosition=false){
  const saved=history.state;
  trail=Array.isArray(saved?.atlasTrail)?saved.atlasTrail:[];
  applyHash();training?.select(state.feature,state.record);renderNavigation();
  const restore=restorePosition&&saved?.atlasRestore;
  if(!restore)return;
  const disclosure=$(restore.disclosure);
  if(disclosure instanceof HTMLDetailsElement)disclosure.open=true;
  const trigger=$(restore.element)||$('flow-title');
  trigger.focus({preventScroll:true});
  window.scrollTo(0,restore.top);
 }
 window.addEventListener('popstate',()=>loadAddress(true));
 window.addEventListener('hashchange',()=>{if(location.hash!==renderedHash)loadAddress();});
 try{
  const stored=JSON.parse(sessionStorage.getItem(storageKey));
  if(stored&&data.industries.some(i=>i.id===stored.lastIndustry))lastIndustry=stored.lastIndustry;
  if(stored?.memories)memories=stored.memories;
 }catch{}
 loadAddress();
})();
