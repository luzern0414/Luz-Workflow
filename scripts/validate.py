"""校验业务引用、节点与有向路径；不替代岗位语义评审。"""
import json, re
from pathlib import Path
from tempfile import TemporaryDirectory

from render import render
ROOT=Path(__file__).resolve().parents[1]
d=json.loads((ROOT/'references/workflows.json').read_text(encoding='utf-8'))
errors=[]; fids={f['id'] for f in d['flows']}; sids={s['id'] for s in d['sources']}; seen=set()
by_flow={f['id']:f for f in d['flows']}
def check_ref(fid,nid=None,label=''):
 if fid not in fids: errors.append(f'无效流程引用 {label}: {fid}')
 elif nid and nid not in {n['id'] for n in by_flow[fid]['nodes']}:errors.append(f'无效节点引用 {label}: {fid}/{nid}')
for f in d['flows']:
 if f['id'] in seen: errors.append(f"重复流程 {f['id']}")
 seen.add(f['id']); ids=[n['id'] for n in f['nodes']]
 if len(ids)!=len(set(ids)): errors.append(f"重复节点 {f['id']}")
 for n in f['nodes']:
  for k in ['title','role','system','entry','inputs','manual','automatic','changes','destination','evidence']:
   if not n.get(k): errors.append(f"缺少 {n['id']}.{k}")
  if n.get('normal_next') and n['normal_next'] not in ids:errors.append(f"无效主线 {n['id']}")
  if n.get('normal_next') and n.get('normal_end'):errors.append(f"主线终点同时指定下一步 {n['id']}")
  for drill in n.get('drilldowns',[]):check_ref(drill['flow'],drill.get('node'),n['id'])
 for b in f['branches']:
  if b['from_id'] not in ids or (b['to_id'] and b['to_id'] not in ids):errors.append(f"悬空分支 {f['id']}")
  if b.get('external_flow') and b['external_flow'] not in fids:errors.append(f"悬空跨流程交接 {f['id']}")
  if b.get('external_flow'):check_ref(b['external_flow'],b.get('external_node'),f['id'])
  for k in ['condition','role','action','changes']:
   if not b.get(k):errors.append(f"缺少分支字段 {f['id']}.{k}")
 for x in f['sources']:
  if x not in sids:errors.append(f"缺少来源 {x}")
 for x in f.get('related',[]):
  if x not in fids:errors.append(f"悬空关联 {x}")
 # 正常与条件路径合在一起，所有节点都应能从首节点到达。
 edges={n['id']:[] for n in f['nodes']}
 for a,b in zip(f['nodes'],f['nodes'][1:]):
  if not a.get('normal_end'):edges[a['id']].append(a.get('normal_next',b['id']))
 for b in f['branches']:
  if b['to_id']:edges[b['from_id']].append(b['to_id'])
 reached=set();todo=[ids[0]]
 while todo:
  x=todo.pop()
  if x in reached:continue
  reached.add(x);todo.extend(edges.get(x,[]))
 if reached!=set(ids):errors.append(f"不可达节点 {f['id']}: {set(ids)-reached}")
for i in d['industries']:
 if i['default_flow'] not in fids:errors.append(f"行业主线不存在 {i['id']}")
systems={x['id'] for x in d['systems']}; feature_ids=set();covered=set()
products={p['id']:p for p in d['product_functions']}
if len(products)!=len(d['product_functions']):errors.append('重复产品功能')
if len(sids)!=len(d['sources']):errors.append('重复来源')
for product in products.values():
 if product['source'] not in sids:errors.append(f"产品功能来源无效 {product['id']}")
 for key in ['product','name','fact','limit','locator']:
  if not product.get(key):errors.append(f"产品功能缺 {product['id']}.{key}")
for ft in d['features']:
 if ft['id'] in feature_ids: errors.append(f"重复功能 {ft['id']}")
 feature_ids.add(ft['id'])
 if ft['department'] not in d['departments']:errors.append(f"无效部门 {ft['id']}")
 if ft['system'] not in systems:errors.append(f"无效系统 {ft['id']}")
 if not ft.get('rule') or not ft.get('node_ids'):errors.append(f"缺功能规则或节点 {ft['id']}")
 for nid in ft['node_ids']:check_ref(ft['flow'],nid,ft['id'])
 if ft['flow'] in by_flow and ft['department'] not in by_flow[ft['flow']]['departments']:errors.append(f"功能部门与原流程不符 {ft['id']}")
 covered.add(ft['flow'])
 for key in ['entry','locate','prerequisite','responsibility','completion','acceptance','exception','own_node_ids','basis']:
  if not ft.get('work',{}).get(key):errors.append(f"功能办理缺 {ft['id']}.{key}")
 for nid in ft['work']['own_node_ids']:
  if nid not in ft['node_ids']:errors.append(f"本部门节点不在功能中 {ft['id']}.{nid}")
 if not ft.get('product_refs'):errors.append(f"功能缺产品对照 {ft['id']}")
 for pid in ft['product_refs']:
  if pid not in products:errors.append(f"无效产品引用 {ft['id']}.{pid}")
  elif products[pid]['source'] not in by_flow[ft['flow']]['sources']:errors.append(f"产品来源未列入流程 {ft['id']}.{pid}")
 review=ft.get('product_alignment',{})
 if d.get('cases') or review:
  if review.get('level') not in ('function','reference') or not all(review.get(key) for key in ('match','boundary')):
   errors.append(f"缺少功能匹配范围或企业规则 {ft['id']}")
by_feature={ft['id']:ft for ft in d['features']};edge_ids=set();edge_signatures=set()
module_keys=set()
module_features=set()
for module in d.get('system_modules', []):
 key=(module['system'], module['id'])
 if key in module_keys or key[0] not in systems or not re.fullmatch(r'[a-z0-9-]+', key[1]):
  errors.append(f"无效或重复的系统模块 {key}")
 module_keys.add(key)
 for field in ('title','summary','objects','checkpoint','features'):
  if not module.get(field):errors.append(f"模块缺 {key}.{field}")
 for fid in module.get('features', []):
  if fid in module_features or by_feature.get(fid, {}).get('system')!=key[0]:
   errors.append(f"重复归类或系统归属错误 {key}.{fid}")
  module_features.add(fid)
 for sid in module.get('sources', []):
  if sid not in sids:errors.append(f"模块来源无效 {key}.{sid}")
if {system for system,_ in module_keys}!=systems:
 errors.append('系统模块覆盖不全')
if module_features!=feature_ids:
 errors.append(f"模块与业务功能不一致 {module_features ^ feature_ids}")
for e in d['function_handoffs']:
 if e['id'] in edge_ids:errors.append(f"重复交接 {e['id']}")
 edge_ids.add(e['id'])
 signature=tuple(e[k] for k in ['from_feature','from_node','to_feature','to_node','trigger'])
 if signature in edge_signatures:errors.append(f"重复交接关系 {e['id']}")
 edge_signatures.add(signature)
 for side in ['from','to']:
  ft=by_feature.get(e[side+'_feature'])
  if not ft:errors.append(f"交接无效功能 {e['id']}.{side}")
  elif e[side+'_node'] not in ft['node_ids']:errors.append(f"交接节点不属该功能 {e['id']}.{side}")
 if e['kind'] not in ['normal','conditional','return','review']:errors.append(f"交接类型无效 {e['id']}")
 for key in ['trigger','data','changes','receipt','recovery','basis']:
  if not e.get(key):errors.append(f"交接缺 {e['id']}.{key}")
 trace=e.get('product_trace')
 if trace:
  linked={pid for key in ('from_feature','to_feature') for pid in by_feature.get(e[key],{}).get('product_refs',[])}
  if not trace.get('scope') or not trace.get('refs') or any(pid not in linked for pid in trace['refs']):
   errors.append(f"交接的产品对照未绑定到端点功能或缺少适用范围 {e['id']}")
for ft in d['features']:
 for direction,side in [('incoming','to'),('outgoing','from')]:
  expected=[e['id'] for e in d['function_handoffs'] if e[side+'_feature']==ft['id']]
  if ft.get(direction)!=expected:errors.append(f"功能交接索引不一致 {ft['id']}.{direction}")
 if not ft['incoming'] and not ft['outgoing']:errors.append(f"孤立功能 {ft['id']}")
for f in d['flows']:
 if any(x!='overview' for x in f['departments']) and f['id'] not in covered:errors.append(f"部门入口漏流程 {f['id']}")
industry_ids={i['id'] for i in d['industries']}
if {j['industry'] for j in d['journeys']}!=industry_ids:errors.append('行业链缺失或重复')
for journey in d['journeys']:
 for step in journey['stages']:
  check_ref(step['flow'],step.get('node'),step['id'])
  if not step.get('feature_ids'):errors.append(f"行业阶段缺功能 {step['id']}")
  for fid in step['feature_ids']:
   if fid not in feature_ids:errors.append(f"阶段无效功能 {step['id']}.{fid}")
   elif by_feature[fid]['flow'] not in [step['flow']]+step.get('related',[]):errors.append(f"阶段功能越界 {step['id']}.{fid}")
  for fid in [step['flow']]+step.get('related',[]):
   check_ref(fid,label=step['id'])
   if fid in by_flow and not ({'all',journey['industry']} & set(by_flow[fid]['industries'])):errors.append(f"行业阶段引用越界 {step['id']}: {fid}")
 for branch in journey['conditional']:check_ref(branch['flow'],label=branch['title'])
 for fid in journey['support']:check_ref(fid,label=journey['industry'])
case_ids=set(); case_entries=set()
for case in d.get('cases',[]):
 cid=case['id']; entry=(case['industry'],case['flow'])
 if cid in case_ids or entry in case_entries:errors.append(f"重复产品案例或入口 {cid}")
 case_ids.add(cid);case_entries.add(entry)
 if case['industry'] not in industry_ids or case['flow'] not in by_flow or case['industry'] not in by_flow[case['flow']]['industries']:
  errors.append(f"案例行业入口无效 {cid}")
 for key in ('title','scope','premise','bom','start','lanes','finish','dependencies','numerical','variant','controls','feature_ids'):
  if not case.get(key):errors.append(f"案例缺少 {cid}.{key}")
 steps=case['start']+[s for lane in case['lanes'] for s in lane['steps']]+case['finish']
 if len({s['id'] for s in steps})!=len(steps):errors.append(f"案例有重复步骤 {cid}")
 for fid in case['feature_ids']:
  if fid not in by_feature or not ({'all',case['industry']} & set(by_flow[by_feature[fid]['flow']]['industries'])):
   errors.append(f"案例关联功能不适用于行业 {cid}.{fid}")
 for step in steps:
  ft=by_feature.get(step['feature'],{})
  if not all(step.get(key) for key in ('title','role','document','manual','automatic','result')):
   errors.append(f"案例缺少岗位、单据或动作说明 {cid}.{step['id']}")
  if step['feature'] not in case['feature_ids'] or step['node'] not in ft.get('node_ids',[]):
   errors.append(f"案例步骤跳转无效 {cid}.{step['id']}")
  if not step.get('refs') or any(pid not in products for pid in step['refs']):
   errors.append(f"案例步骤缺少产品依据 {cid}.{step['id']}")
 if not case['variant'].get('refs') or any(pid not in products for pid in case['variant']['refs']):
  errors.append(f"案例生产方式比较缺少产品依据 {cid}")
html=(ROOT/'assets/企业业务流程模板.html').read_text(encoding='utf-8')
if re.search(r'<script[^>]+src=|<link[^>]+rel=["\']stylesheet',html):errors.append('存在外部运行依赖')
if '<!-- WORKFLOW_' in html:errors.append('存在未替换模板标记')
embedded=re.search(r'<script id="workflow-data" type="application/json">(.*?)</script>',html,re.S)
if not embedded or json.loads(embedded.group(1))!=d:errors.append('HTML与业务源不一致')
with TemporaryDirectory() as directory:
 expected=render(ROOT/'references/workflows.json', Path(directory)/'atlas.html')
 if expected.read_text(encoding='utf-8')!=html:errors.append('HTML与当前版式或交互源码不一致')
print(json.dumps(dict(ok=not errors,industries=len(d['industries']),systems=len(systems),system_modules=len(module_keys),department_features=len(feature_ids),industry_stages=sum(len(j['stages']) for j in d['journeys']),flows=len(d['flows']),nodes=sum(len(f['nodes']) for f in d['flows']),branches=sum(len(f['branches']) for f in d['flows']),function_handoffs=len(edge_ids),product_functions=len(products),sources=len(d['sources']),product_cases=len(case_ids),errors=errors),ensure_ascii=False,indent=2))
raise SystemExit(bool(errors))
