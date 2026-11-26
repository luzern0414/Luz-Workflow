(() => {
 'use strict';
 const data=JSON.parse(document.getElementById('workflow-data').textContent);
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const list=xs=>'<ul>'+xs.map(s=>`<li>${esc(s)}</li>`).join('')+'</ul>';
 const source=id=>data.sources.find(s=>s.id===id);
 const flow=id=>data.flows.find(f=>f.id===id);
 const nextNode=(f,n)=>n.normal_end?null:f.nodes.find(x=>x.id===n.normal_next)||f.nodes[f.nodes.indexOf(n)+1]||null;
 const nextDescription=(f,n)=>n.normal_end?'本路径结束：'+n.normal_end:nextNode(f,n)?(n.next_label||'完成并交接')+' → '+nextNode(f,n).title:f.end;
 const defaults={perspective:'industry',industry:'factory',dept:'finance',system:'erp',sector:'all',feature:'finance-01',contract:'',stage:'',flow:'M01',node:'M01-01',view:'diagram',query:'',detour:false};
 let state={...defaults};
 const remembered={industry:{...defaults},department:{...defaults,perspective:'department',flow:'F01',node:'F01-01'}};
 const industryMemory={},departmentMemory={},trails={industry:[],department:[]};
 const feature=id=>data.features.find(x=>x.id===id);
 const system=id=>data.systems.find(x=>x.id===id);
 const inIndustry=(f,id)=>id==='all'||f.industries.includes('all')||f.industries.includes(id);
 function available(){return data.flows.filter(f=>inIndustry(f,state.perspective==='industry'?state.industry:state.sector));}
 function matches(value){return !state.query.trim()||value.toLowerCase().includes(state.query.trim().toLowerCase());}
 function filteredFeatures(){return data.features.filter(x=>x.department===state.dept&&(state.system==='all'||x.system===state.system)&&inIndustry(flow(x.flow),state.sector)&&matches(JSON.stringify(x)+JSON.stringify(flow(x.flow))));}
 function filtered(){return available().filter(f=>matches(JSON.stringify(f)));}
 function validDepartments(){return Object.keys(data.departments).filter(d=>d!=='overview'&&data.features.some(x=>x.department===d));}
 function validSystems(){return data.systems.filter(s=>data.features.some(x=>x.department===state.dept&&x.system===s.id&&inIndustry(flow(x.flow),state.sector)));}
 function resetContext(){state.detour=false;state.query='';$('flow-search').value='';trails[state.perspective]=[];}
 function tabMarkup(id,label,selected,prefix,controls){return `<button id="${prefix}-${id}" type="button" role="tab" aria-selected="${selected}" aria-controls="${controls}" tabindex="${selected?0:-1}" data-value="${id}">${esc(label)}</button>`;}
 function bindTabs(el,fn){
  el.onclick=e=>{const b=e.target.closest('[role=tab]');if(b)fn(b.dataset.value);};
  el.onkeydown=e=>{let tabs=[...el.querySelectorAll('[role=tab]')],i=tabs.indexOf(document.activeElement);if(i<0)return;
   let j=e.key==='ArrowRight'?(i+1)%tabs.length:e.key==='ArrowLeft'?(i+tabs.length-1)%tabs.length:e.key==='Home'?0:e.key==='End'?tabs.length-1:-1;
   if(j<0)return;e.preventDefault();const value=tabs[j].dataset.value;fn(value);el.querySelector(`[data-value="${value}"]`)?.focus();};
 }
 function saveHash(){
  const p=new URLSearchParams();for(const k of ['perspective','industry','dept','system','sector','feature','contract','stage','flow','node','view','query'])if(state[k])p.set(k,state[k]);
  if(state.detour)p.set('detour','1');history.replaceState(null,'','#'+p);remembered[state.perspective]={...state};
  try{sessionStorage.setItem('luz-workflow-views-v2',JSON.stringify({...remembered,trails}));}catch{}
 }
 function applyHash(){const p=new URLSearchParams(location.hash.slice(1));
  if(['industry','department'].includes(p.get('perspective')))state.perspective=p.get('perspective');
  for(const k of ['industry','sector'])if(p.get(k)==='all'&&k==='sector'||data.industries.some(x=>x.id===p.get(k)))state[k]=p.get(k);
  if(validDepartments().includes(p.get('dept')))state.dept=p.get('dept');
  if(p.get('system')==='all'||system(p.get('system')))state.system=p.get('system');
  if(feature(p.get('feature')))state.feature=p.get('feature');
  if(feature(p.get('contract')))state.contract=p.get('contract');
  state.query=p.get('query')||'';state.stage=p.get('stage')||'';state.detour=p.get('detour')==='1';
  // 功能钻取不使用流程 detour；其跨入口返回链由会话状态保存。
  let f=flow(p.get('flow'));if(f&&available().includes(f)){state.flow=f.id;state.node=f.nodes.some(n=>n.id===p.get('node'))?p.get('node'):f.nodes[0].id;}
  if(['diagram','functions','handoff','control','sources'].includes(p.get('view')))state.view=p.get('view');
 }
 function jumpFlow(id,node){
  const f=flow(id);if(!f||!available().includes(f))return;
  trails[state.perspective].push({...state});state.flow=id;state.node=f.nodes.some(n=>n.id===node)?node:f.nodes[0].id;state.view='diagram';state.query='';state.detour=true;
  renderNavigation();$('flow-title').scrollIntoView({block:'start'});
 }
 function jumpFeature(id,node,view='functions'){
  const ft=feature(id);if(!ft)return;
  const origin={...state},chain=[...trails[state.perspective],origin];remembered[state.perspective]=origin;
  const sector=state.perspective==='industry'?state.industry:state.sector;
  state={...state,perspective:'department',dept:ft.department,system:ft.system,sector:inIndustry(flow(ft.flow),sector)?sector:'all',feature:id,contract:id,flow:ft.flow,node:ft.node_ids.includes(node)?node:(ft.work.own_node_ids[0]||ft.node_ids[0]),view,query:'',detour:false};
  trails.department=chain;renderNavigation();$('flow-title').scrollIntoView({block:'start'});
 }
 function renderJourney(){
  const ind=data.industries.find(x=>x.id===state.industry),journey=data.journeys.find(x=>x.industry===state.industry);
  $('industry-tabs').innerHTML=data.industries.map(i=>tabMarkup(i.id,i.name,i.id===state.industry,'industry','industry-panel')).join('');
  $('industry-panel').setAttribute('aria-labelledby','industry-'+state.industry);$('industry-note').textContent=ind.note;
  $('journey-chain').innerHTML=journey.stages.map((s,i)=>`<li><button type="button" data-stage="${s.id}" ${s.id===state.stage?'aria-current="step"':''}><strong>${i+1}. ${esc(s.title)}</strong><span>${esc(s.owner)}</span><span>${esc(s.objects)}</span></button></li>`).join('');
  const selected=journey.stages.find(x=>x.id===state.stage);
  $('stage-context').innerHTML=selected?`<strong>${esc(selected.title)}</strong><div class="inline-actions">${selected.related.filter(id=>available().includes(flow(id))).map(id=>`<button class="text-button" type="button" data-flow="${id}">${esc(flow(id).title)} →</button>`).join('')}</div><details><summary>本阶段的部门功能与承接</summary><div class="inline-actions">${selected.feature_ids.map(feature).map(ft=>`<button type="button" class="text-button" data-feature="${ft.id}">${esc(data.departments[ft.department]+' · '+ft.title)} →</button>`).join('')}</div></details>`:'';
  $('journey-conditional').innerHTML=journey.conditional.map(x=>`<button type="button" class="text-button" data-flow="${x.flow}">${esc(x.title)} · ${esc(x.condition)} →</button>`).join('');
  $('journey-support').innerHTML=journey.support.map(id=>`<button type="button" class="text-button" data-flow="${id}">${esc(flow(id).title)} →</button>`).join('');
 }
 function renderDepartment(){
  $('department-tabs').innerHTML=validDepartments().map(id=>tabMarkup(id,data.departments[id],id===state.dept,'department','department-panel')).join('');
  $('department-panel').setAttribute('aria-labelledby','department-'+state.dept);
  const systems=validSystems();if(state.system!=='all'&&!systems.some(s=>s.id===state.system))state.system=systems[0]?.id||'all';
  $('system-picker').innerHTML='<option value="all">全部业务系统</option>'+systems.map(s=>`<option value="${s.id}">${esc(s.name+' · '+s.full_name)}</option>`).join('');$('system-picker').value=state.system;
  $('sector-picker').innerHTML='<option value="all">全部适用行业</option>'+data.industries.map(i=>`<option value="${i.id}">${esc(i.name)}</option>`).join('');$('sector-picker').value=state.sector;
  const s=system(state.system);$('system-summary').innerHTML=s?`<p><strong>${esc(s.name+' · '+s.full_name)}</strong>：${esc(s.scope)}</p><p>${esc(s.boundary)}</p>`:'<p>按功能选择实际办理位置；一套综合系统可以承载多个业务职责。</p>';
 }
 function renderFeature(){
  const ft=feature(state.feature),show=state.perspective==='department'&&!state.detour&&ft&&state.flow===ft.flow;
  $('feature-summary').hidden=!show;
  if(!show)return;
  const f=flow(ft.flow),nodes=ft.node_ids.map(id=>f.nodes.find(n=>n.id===id));
  $('feature-summary').innerHTML=`<h3>${esc(system(ft.system).name+' · '+ft.title)}</h3><p><strong>本部门职责：</strong>${esc(ft.work.responsibility)}</p><p><strong>办理规则：</strong>${esc(ft.rule)}</p><details><summary>本部门参与节点与上下游协作</summary><div class="feature-steps" aria-label="功能办理步骤">${nodes.map(n=>`<button type="button" class="text-button" data-goto="${n.id}" aria-pressed="${n.id===state.node}">${ft.work.own_node_ids.includes(n.id)?'本部门参与 · ':'协作 · '}${esc(n.title)} →</button>`).join('')}</div><p class="current-scope">节点内继续区分执行人、批准人和复核人；参与节点不表示由本部门独立办理全部动作。</p></details>`;
 }
 function renderNavigation(){
  const industry=state.perspective==='industry';
  $('perspective-tabs').innerHTML=[['industry','行业完整业务流'],['department','部门与系统流程']].map(([id,title])=>tabMarkup(id,title,id===state.perspective,'perspective','perspective-panel')).join('');
  $('perspective-panel').setAttribute('aria-labelledby','perspective-'+state.perspective);
  $('industry-controls').hidden=!industry;$('department-controls').hidden=industry;
  if(industry)renderJourney();else renderDepartment();
  $('flow-picker-label').textContent=industry?'业务流程':'系统功能';$('search-label').textContent=industry?'在本行业查找动作、岗位或单据':'在当前部门与系统查找功能或动作';$('flow-search').value=state.query;
  let options=industry?filtered().map(f=>({id:f.id,flow:f.id,title:f.title,node:f.nodes[0].id})):filteredFeatures().map(x=>({id:x.id,flow:x.flow,title:(state.system==='all'?system(x.system).name+' · ':'')+x.title,node:x.node_ids[0]}));
  if(industry){const id=data.industries.find(x=>x.id===state.industry).default_flow;options.sort((a,b)=>Number(b.id===id)-Number(a.id===id));}
  if(state.detour&&flow(state.flow)){options.unshift({id:'handoff',flow:state.flow,title:'交接流程 · '+flow(state.flow).title,node:state.node});}
  const current=state.detour?'handoff':industry?state.flow:state.feature;
  if(!options.some(o=>o.id===current)){
   const first=options[0];state.flow=first?.flow||'';state.node=first?.node||'';if(!industry)state.feature=first?.id||'';
  }else if(!state.detour&&!industry){state.flow=feature(state.feature).flow;}
  $('flow-picker').innerHTML=options.length?options.map(o=>`<option value="${o.id}">${esc(o.title)}</option>`).join(''):'<option value="">没有匹配流程</option>';
  $('flow-picker').value=state.detour?'handoff':industry?state.flow:state.feature;
  const back=trails[state.perspective].at(-1);$('back-context').hidden=!back;$('back-context').textContent=back?'← 返回 '+(feature(back.feature)&&back.perspective==='department'&&!back.detour?feature(back.feature).title:flow(back.flow)?.title||'原流程'):'返回原流程';
  $('selection-context').hidden=!state.detour;$('selection-context').textContent=state.detour?'当前交接：'+flow(state.flow).title:'';
  renderFeature();
  renderFlow();
 }
 function renderFlow(){
  const f=flow(state.flow);$('flow-content').hidden=!f;$('no-results').hidden=!!f;if(!f){const message=state.perspective==='department'?'当前部门、系统及行业范围内没有匹配功能。请调整适用行业、业务系统或关键词。':'本行业没有匹配流程。请调整关键词或清空搜索。';$('no-results').textContent=message;$('live-status').textContent=message;$('feature-summary').hidden=true;$('print-content').innerHTML='<p>'+esc(message)+'</p>';saveHash();return;}
  if(!f.nodes.some(n=>n.id===state.node))state.node=f.nodes[0].id;
  $('flow-title').textContent=f.title;
  $('trigger').textContent=f.trigger;$('finish').textContent=f.end;
  $('flow-note').textContent=f.notes;$('flow-note').hidden=!f.notes;
  $('source-inline').innerHTML='依据：'+f.sources.map(id=>`<a href="#source-${id}" data-source="${id}">${id.replace('SRC-','S')}</a>`).join(' · ');
  $('view-tabs').innerHTML=[['diagram','操作流程图'],['functions','功能与承接'],['handoff','数据与交接'],['control','老板怎么管'],['sources','采用条件与来源']].map(([id,t])=>tabMarkup(id,t,id===state.view,'view',id+'-panel')).join('');
  ['diagram','functions','handoff','control','sources'].forEach(v=>{$(v+'-panel').hidden=v!==state.view;});
  renderGraph(f);renderNode(f);renderFeature();renderFunctions(f);renderHandoff(f);renderControls(f);renderSources(f);renderRelated(f);renderPrint(f);saveHash();
  $('live-status').textContent=(state.perspective==='industry'?data.industries.find(i=>i.id===state.industry).name:data.departments[state.dept])+'，'+f.title;
 }
 function wrap(s,max){let out=[];let chars=Array.from(s);while(chars.length)out.push(chars.splice(0,max).join(''));return out;}
 function txt(s,x,y,max=18,cls='svg-title'){return `<text x="${x}" y="${y}" class="${cls}">${wrap(s,max).map((t,i)=>`<tspan x="${x}" dy="${i?20:0}">${esc(t)}</tspan>`).join('')}</text>`;}
 function renderGraph(f){
  const nodes=f.nodes; const pos={};let y=44;
  for(const n of nodes){pos[n.id]=y;y+=Math.max(n.normal_end?176:146,f.branches.filter(b=>b.from_id===n.id).length*96+44);}
  let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="680" height="${y+40}" viewBox="0 0 680 ${y+40}" aria-labelledby="graph-name"><title id="graph-name">${esc(f.title)}。左侧为主线，右侧为条件分支；可点击或键盘选取节点。</title><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10z" fill="#7b8495"/></marker></defs>`;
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
  $('node-prev').textContent='前一节点';$('node-next').textContent=next?'主线下一步':'主线已结束';
  $('node-position').textContent=`${idx+1} / ${f.nodes.length}`;
  const bs=f.branches.filter(b=>b.from_id===n.id);
  $('node-branches').innerHTML=bs.length?'<h3>条件与回程</h3>'+bs.map(b=>branchHTML(b,f)).join(''):'<p class="aux">本节点无单列分支；缺少完成凭证时保留待办，由责任岗位核实。</p>';
  const drills=(n.drilldowns||[]).filter(x=>available().includes(flow(x.flow)));
  $('node-drilldowns').innerHTML=drills.length?'<h4>相关办理流程</h4>'+drills.map(x=>`<button type="button" class="text-button" data-flow="${x.flow}" data-start="${x.node}">${esc(x.label)} →</button>`).join('<br>'):'';
 }
 function branchHTML(b,f){let n=f.nodes.find(n=>n.id===b.to_id),other=flow(b.external_flow),verb=n&&f.nodes.indexOf(n)>f.nodes.findIndex(x=>x.id===b.from_id)?'继续到':'回到';return `<div class="branch-detail"><strong>${esc(b.condition)}</strong><p>${esc(b.role)}：${esc(b.action)}</p><p>数据变化：${esc(b.changes)}</p>${n?`<button type="button" class="text-button" data-goto="${n.id}">${verb} ${esc(n.title)} →</button>`:`<p>${esc(b.terminal)}</p>`}${other&&available().includes(other)?`<button type="button" class="text-button" data-flow="${other.id}" data-start="${b.external_node||other.nodes[0].id}">转到 ${esc(other.title)} →</button>`:''}</div>`;}
 function chooseNode(id,focus=false){state.node=id;const f=flow(state.flow);renderGraph(f);renderNode(f);renderFeature();saveHash();
  if(focus){$('node-title').focus({preventScroll:true});if(innerWidth<900)$('node-title').scrollIntoView({behavior:'auto',block:'start'});}}
 function renderHandoff(f){$('handoff-body').innerHTML=f.nodes.map((n,i)=>`<tr><th scope="row">${i+1} · ${esc(n.title)}<br><span class="aux">${esc(n.role)}</span></th><td>${esc(n.inputs)}</td><td>${n.changes.map(esc).join('<br>')}</td><td>${esc(n.destination)}</td><td>${esc(n.evidence)}</td></tr>`).join('');}
 function functionOptions(f){
  if(state.perspective==='department'&&!state.detour)return [feature(state.feature)];
  const direct=data.features.filter(ft=>ft.flow===f.id);
  if(direct.length)return direct;
  const ids=new Set(data.journeys.find(j=>j.industry===state.industry)?.stages.flatMap(s=>s.feature_ids)||[]);
  return [...ids].map(feature);
 }
 function edgeLabel(e,incoming){const ft=feature(incoming?e.from_feature:e.to_feature);return data.departments[ft.department]+' / '+system(ft.system).name+' · '+ft.title;}
 function edgeHTML(e,incoming=false){
  const ft=feature(incoming?e.from_feature:e.to_feature),nid=incoming?e.from_node:e.to_node;
  const from=feature(e.from_feature),to=feature(e.to_feature);
  const a=flow(from.flow).nodes.find(n=>n.id===e.from_node),b=flow(to.flow).nodes.find(n=>n.id===e.to_node);
  const kind={normal:'正常交接',conditional:'条件接入',review:'审核交接',return:'异常回程'}[e.kind];
  return `<details class="contract-edge"><summary><span class="edge-kind">${esc(kind)}</span>${esc(edgeLabel(e,incoming))}<span class="edge-trigger">${esc(e.trigger)}</span></summary><dl class="contract-data"><dt>交接点与岗位</dt><dd>${esc(a.title+'（'+a.role+'） → '+b.title+'（'+b.role+'）')}</dd><dt>交什么数据</dt><dd>${esc(e.data)}</dd><dt>数据怎样变化</dt><dd>${esc(e.changes)}</dd><dt>何时算接收</dt><dd>${esc(e.receipt)}</dd><dt>异常回程</dt><dd>${esc(e.recovery)}</dd></dl><button type="button" class="text-button" data-feature="${ft.id}" data-start="${nid}">${incoming?'查看上游':'转到接手功能'} · ${esc(ft.title)} →</button><button type="button" class="text-button edge-operation" data-feature="${ft.id}" data-start="${nid}" data-open-view="diagram">查看交接节点操作 →</button></details>`;
 }
 function renderFunctions(f){
  const options=functionOptions(f).filter(Boolean);if(!options.length){$('functions-content').innerHTML='<p>请从行业阶段选择具体功能。</p>';return;}
  const ft=options.find(x=>x.id===state.contract)||options[0];state.contract=ft.id;
  const ins=data.function_handoffs.filter(e=>e.to_feature===ft.id),outs=data.function_handoffs.filter(e=>e.from_feature===ft.id),w=ft.work;
  const functionButton=(e,incoming)=>`<button type="button" data-feature="${incoming?e.from_feature:e.to_feature}" data-start="${incoming?e.from_node:e.to_node}" title="${esc(e.trigger)}">${esc(feature(incoming?e.from_feature:e.to_feature).title)} ${incoming?'→':'↗'}</button>`;
  $('functions-content').innerHTML=`${options.length>1?`<div class="field function-choice"><label for="contract-picker">选择当前业务中的部门功能</label><select id="contract-picker">${options.map(x=>`<option value="${x.id}" ${x.id===ft.id?'selected':''}>${esc(data.departments[x.department]+' / '+system(x.system).name+' · '+x.title)}</option>`).join('')}</select></div>`:''}<p class="aux">下列跳转用于阅读岗位交接，不代表取得其他岗位权限。办理入口是业务设计名称；产品原功能见下方手册对照。</p><div class="function-map" aria-label="上游、当前功能与下游"><section><h3>上游交入</h3>${ins.length?ins.map(e=>functionButton(e,true)).join(''):'<p>由业务触发或本岗位发起。</p>'}</section><section class="function-current"><h3>${esc(ft.title)}</h3><p>${esc(data.departments[ft.department]+' / '+system(ft.system).name)}</p><p>${esc(w.responsibility)}</p></section><section><h3>下游接手</h3>${outs.length?outs.map(e=>functionButton(e,false)).join(''):'<p>按完成条件结清，后续按实际事件发起。</p>'}</section></div><dl class="function-basics"><dt>从哪个业务入口办理</dt><dd>${esc(w.entry)}</dd><dt>先定位这些数据</dt><dd>${esc(w.locate)}</dd><dt>开始条件</dt><dd>${esc(w.prerequisite)}</dd><dt>完成条件</dt><dd>${esc(w.completion)}</dd></dl><details class="function-operations"><summary>人怎么操作、系统怎么处理、数据怎样变化</summary><div class="feature-steps">${w.own_node_ids.map(id=>{const n=flow(ft.flow).nodes.find(n=>n.id===id);return `<button type="button" class="text-button" data-feature="${ft.id}" data-start="${id}" data-open-view="diagram">${esc(n.title)} →</button>`;}).join('')}</div><p class="aux">逐节点查看扫码、录入、贴标、审批、确认及其完成凭证；人工动作与规则启用后的自动动作分列。</p></details><div class="contract-columns"><section><h3>上游怎样交进来 · ${ins.length}</h3>${ins.map(e=>edgeHTML(e,true)).join('')||'<p>从上述业务触发进入；原流程列有前置协作。</p>'}</section><section><h3>下游怎样接下去 · ${outs.length}</h3>${outs.map(e=>edgeHTML(e)).join('')||`<p>${esc(w.completion)}</p>`}</section></div><p class="aux">${esc(w.exception)}</p><section class="product-section"><h3>成熟产品中的对应功能</h3><p class="aux">以下为已读产品手册事实。不同品牌的功能用于业务对照，不能拼成一套默认联通的软件。</p>${ft.product_refs.map(id=>{const x=data.product_functions.find(p=>p.id===id),s=source(x.source);return `<details class="product-function"><summary>${esc(x.product+' · '+x.name)}</summary><p>${esc(x.fact)}</p><p><strong>适用条件：</strong>${esc(x.limit)}</p><p class="aux">正文位置：${esc(x.locator)} · 核对 ${s.verified_date}</p><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">查看官方手册 · ${esc(s.id)}</a></details>`;}).join('')}</section>`;
  const picker=$('contract-picker');if(picker)picker.onchange=e=>{state.contract=e.target.value;renderFunctions(f);renderPrint(f);saveHash();};
 }
 function renderControls(f){$('controls').innerHTML=list(f.controls);
  $('exception-list').innerHTML=f.branches.map(b=>`<section class="exception"><h3>${esc(f.nodes.find(n=>n.id===b.from_id).title)}</h3>${branchHTML(b,f)}</section>`).join('');
 }
 function renderSources(f){$('sources-list').innerHTML=f.sources.map(id=>{const s=source(id);return `<li id="source-${id}"><strong>${id.replace('SRC-','S')} · ${esc(s.publisher)}</strong><br><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a><br><span class="aux">${esc(s.version)} · 核对 ${s.verified_date}</span><p>${esc(s.takeaway||s.scope)}</p></li>`;}).join('');}
 function renderRelated(f){const fs=(f.related||[]).map(flow).filter(x=>available().includes(x));$('related-section').hidden=!fs.length;
  $('related').innerHTML=fs.map(x=>`<button type="button" class="text-button" data-flow="${x.id}">${esc(x.title)} →</button>`).join('');}
 function renderPrint(f){
  const ft=feature(state.feature),context=state.perspective==='industry'?'行业完整业务流 · '+data.industries.find(x=>x.id===state.industry).name:'部门与系统流程 · '+data.departments[state.dept];
  const rule=state.perspective==='department'&&!state.detour&&ft?`<p>办理功能：${esc(system(ft.system).name+' · '+ft.title)}<br>办理规则：${esc(ft.rule)}</p>`:'';
  $('print-content').innerHTML=`<p>${esc(context)}</p>${rule}<h2>${esc(f.title)}</h2><p>开始：${esc(f.trigger)}<br>结束：${esc(f.end)}</p><p>以下系统自动处理须启用已确认规则；否则由责任岗位补录并交复核人核对。条件节点仅在相应事件发生时办理。</p>`+f.nodes.map((n,i)=>`<section><h3>${i+1} ${esc(n.title)}</h3><p>${esc(n.role)} · ${esc(n.system)}</p><p>进入：${esc(n.entry)}<br>输入：${esc(n.inputs)}</p>${list(n.manual)}<p>系统处理：${esc(n.automatic)}</p><p>变化：${n.changes.map(esc).join('；')}</p><p>交接：${esc(n.destination)}<br>凭证：${esc(n.evidence)}</p><p>正常去向：${esc(nextDescription(f,n))}</p>${f.branches.filter(b=>b.from_id===n.id).map(b=>`<p>条件：${esc(b.condition)}；${esc(b.role)}：${esc(b.action)}；变化：${esc(b.changes)}；${b.to_id?'转至 '+esc(f.nodes.find(x=>x.id===b.to_id).title):esc(b.terminal)}${b.external_flow?'；交接流程：'+esc(flow(b.external_flow).title):''}</p>`).join('')}</section>`).join('')+`<h3>管控</h3>${list(f.controls)}<p>${esc(f.notes)}</p><h3>来源</h3>${$('sources-list').outerHTML.replace(/ id="[^"]*"/g,'')}`;
  const cf=feature(state.contract);if(cf){const es=data.function_handoffs.filter(e=>e.from_feature===cf.id||e.to_feature===cf.id);$('print-content').insertAdjacentHTML('beforeend',`<h3>功能与承接 · ${esc(cf.title)}</h3><p>职责：${esc(cf.work.responsibility)}<br>业务入口：${esc(cf.work.entry)}<br>定位字段：${esc(cf.work.locate)}<br>完成：${esc(cf.work.completion)}</p>`+es.map(e=>`<section><h4>${esc(feature(e.from_feature).title+' → '+feature(e.to_feature).title)}</h4><p>条件：${esc(e.trigger)}<br>数据：${esc(e.data)}<br>变化：${esc(e.changes)}<br>接收：${esc(e.receipt)}<br>回程：${esc(e.recovery)}</p></section>`).join('')+`<h3>产品功能对照</h3>`+cf.product_refs.map(id=>{const x=data.product_functions.find(p=>p.id===id);return `<p>${esc(x.product+' · '+x.name)}<br>${esc(x.fact)}<br>条件：${esc(x.limit)}<br>来源：${esc(x.source)}</p>`;}).join(''));}
 }
 bindTabs($('perspective-tabs'),id=>{if(id===state.perspective)return;remembered[state.perspective]={...state};state={...defaults,...remembered[id],perspective:id};renderNavigation();});
 bindTabs($('industry-tabs'),id=>{if(id===state.industry)return;industryMemory[state.industry]={...state};resetContext();Object.assign(state,industryMemory[id]||{industry:id,flow:data.industries.find(x=>x.id===id).default_flow,node:'',stage:'',view:'diagram',query:'',detour:false});state.industry=id;renderNavigation();});
 bindTabs($('department-tabs'),id=>{if(id===state.dept)return;departmentMemory[state.dept]={...state};resetContext();Object.assign(state,departmentMemory[id]||{dept:id,system:'all',feature:'',flow:'',node:'',view:'diagram',query:'',detour:false});state.dept=id;renderNavigation();});
 bindTabs($('view-tabs'),id=>{state.view=id;renderFlow();});
 $('system-picker').onchange=e=>{resetContext();state.system=e.target.value;state.feature='';state.node='';renderNavigation();};
 $('sector-picker').onchange=e=>{resetContext();state.sector=e.target.value;state.feature='';state.node='';renderNavigation();};
 $('flow-picker').onchange=e=>{if(e.target.value==='handoff')return;state.detour=false;trails[state.perspective]=[];
  if(state.perspective==='industry'){state.flow=e.target.value;state.node=flow(state.flow)?.nodes[0].id;state.stage='';}
  else{state.feature=e.target.value;const ft=feature(state.feature);state.flow=ft?.flow;state.node=ft?.node_ids[0];}
  renderNavigation();};
 $('flow-search').oninput=e=>{state.query=e.target.value;state.detour=false;trails[state.perspective]=[];renderNavigation();};
 $('clear-search').onclick=()=>{state.query='';$('flow-search').value='';renderNavigation();$('flow-search').focus();};
 $('node-prev').onclick=()=>{const f=flow(state.flow),i=f.nodes.findIndex(n=>n.id===state.node);if(i>0)chooseNode(f.nodes[i-1].id,true);};
 $('node-next').onclick=()=>{const f=flow(state.flow),n=f.nodes.find(n=>n.id===state.node),next=nextNode(f,n);if(next)chooseNode(next.id,true);};
 $('graph').onclick=e=>{const n=e.target.closest('[data-node]'),b=e.target.closest('[data-branch]');if(n)chooseNode(n.dataset.node,true);if(b){const f=flow(state.flow),br=f.branches[+b.dataset.branch];chooseNode(br.from_id,true);$('node-branches').scrollIntoView({block:'nearest'});}};
 $('graph').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){if(e.target.matches('[data-node],[data-branch]')){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));}}};
 document.addEventListener('click',e=>{const g=e.target.closest('[data-goto]'),r=e.target.closest('[data-flow]'),s=e.target.closest('[data-source]');
  const functionLink=e.target.closest('[data-feature]');if(functionLink){jumpFeature(functionLink.dataset.feature,functionLink.dataset.start,functionLink.dataset.openView||'functions');return;}
  if(g){state.view='diagram';state.node=g.dataset.goto;renderFlow();chooseNode(state.node,true);}
  if(r)jumpFlow(r.dataset.flow,r.dataset.start);
  if(s){e.preventDefault();state.view='sources';renderFlow();$('source-'+s.dataset.source)?.scrollIntoView({block:'center'});}
  const stage=e.target.closest('[data-stage]');if(stage){const target=data.journeys.find(x=>x.industry===state.industry).stages.find(x=>x.id===stage.dataset.stage);resetContext();state.stage=target.id;state.flow=target.flow;state.node=target.node;state.view='diagram';renderNavigation();$('flow-title').scrollIntoView({block:'start'});}
 });
 $('back-context').onclick=()=>{const active=state.perspective,back=trails[active].pop();if(back){const rest=[...trails[active]];state={...back};trails[state.perspective]=rest;renderNavigation();$('flow-title').scrollIntoView({block:'start'});}};
 window.addEventListener('hashchange',()=>{applyHash();renderNavigation();});
 try{const old=JSON.parse(sessionStorage.getItem('luz-workflow-views-v2'));if(old)for(const mode of ['industry','department']){if(old[mode])remembered[mode]={...defaults,...old[mode],perspective:mode};if(Array.isArray(old.trails?.[mode]))trails[mode]=old.trails[mode].filter(s=>['industry','department'].includes(s.perspective)&&flow(s.flow)&&data.industries.some(i=>i.id===s.industry)&&validDepartments().includes(s.dept));}}catch{}
 applyHash();renderNavigation();
})();
