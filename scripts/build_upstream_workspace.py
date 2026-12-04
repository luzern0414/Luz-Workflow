"""Build source-backed route and demo-data catalogs. Never generates business UI."""
from pathlib import Path
import re, json, hashlib

ROOT=Path(__file__).resolve().parents[1]
UP=ROOT/'vendor/yudao-ui-admin-vue3'
APP=ROOT/'apps/opensource-workspace'

CATALOG=[
 ('ERP','企业资源', '', [('销售订单','erp/sale/order'),('采购订单','erp/purchase/order'),('销售出库','erp/sale/out'),('收款单','erp/finance/receipt'),('付款单','erp/finance/payment'),('产品资料','erp/product/product')]),
 ('WMS','仓储管理','',[('入库单','wms/order/receipt'),('出库单','wms/order/shipment'),('移库单','wms/order/movement'),('盘库单','wms/order/check'),('即时库存','wms/inventory/index'),('商品资料','wms/md/item'),('仓库管理','wms/md/warehouse')]),
 ('MES','生产执行','',[('生产工单','mes/pro/workorder'),('生产任务','mes/pro/task'),('生产报工','mes/pro/feedback'),('工作记录','mes/pro/workrecord'),('工作站','mes/md/workstation')]),
 ('QMS','质量管理','',[('来料检验','mes/qc/iqc'),('过程检验','mes/qc/ipqc'),('出货检验','mes/qc/oqc'),('缺陷记录','mes/qc/defect'),('检测项','mes/qc/indicator'),('检验模板','mes/qc/template')]),
 ('PLM','产品工艺','覆盖物料、BOM 与工艺路线。',[('物料与 BOM','mes/md/item'),('工艺路线','mes/pro/route'),('生产工序','mes/pro/process')]),
 ('SRM','供应采购','',[('供应商','erp/purchase/supplier'),('采购订单','erp/purchase/order'),('采购入库','erp/purchase/in'),('采购退货','erp/purchase/return')]),
 ('CRM','客户关系','',[('客户','crm/customer'),('联系人','crm/contact'),('商机','crm/business'),('合同','crm/contract'),('线索','crm/clue')]),
 ('OMS','订单管理','',[('商城订单','mall/trade/order'),('售后订单','mall/trade/afterSale')]),
 ('TMS','发货配送','覆盖发货、物流公司、运费模板与自提点。',[('发货单','wms/order/shipment'),('物流公司','mall/trade/delivery/express'),('运费模板','mall/trade/delivery/expressTemplate'),('自提门店','mall/trade/delivery/pickUpStore')]),
 ('EAM','设备管理','',[('设备台账','mes/dv/machinery'),('维修单','mes/dv/repair'),('点检保养计划','mes/dv/checkplan'),('点检记录','mes/dv/checkrecord'),('保养记录','mes/dv/maintenrecord')]),
 ('HR','人力资源','',[('员工档案','hrm/employee'),('组织部门','hrm/dept'),('打卡记录','hrm/attendance/clock'),('招聘职位','hrm/recruit/post'),('招聘候选人','hrm/recruit/candidate')]),
 ('OA','协同办公','',[('办公用品','oa/supply/item'),('领用发放','oa/supply/issue'),('车辆管理','oa/vehicle'),('工作任务','oa/task/list'),('公告通知','oa/announcement/list')]),
 ('PMS','项目管理','',[('项目列表','pms/pm/project/list'),('知识库','pms/kb/library'),('知识标签','pms/kb/label')]),
 ('POS','门店收银','',[('收银台','POS')]),
 ('BI','经营分析','',[('经营概览','erp/home'),('仓储看板','wms/home'),('客户分析','crm/statistics/customer'),('销售业绩','crm/statistics/performance')])
]
systems=[]; pages=[]; routes=[]; used_names=set(); used_paths=set()
for sid,label,scope,entries in CATALOG:
 systems.append(dict(id=sid,label=label,scope=scope))
 for title,folder in entries:
  if folder=='POS':
   file='src/app/App.tsx'; path='/pos'; name='Pos'; comp="()=>import('./PosFrame.vue')"; source='adminium-pos'
  else:
   file=folder+'/index.vue'; src=UP/'src/views'/file
   assert src.exists(),src
   body=src.read_text(encoding='utf8')
   match=re.search(r"defineOptions\(\{\s*name:\s*['\"]([^'\"]+)",body)
   name=match[1] if match else ''.join(p.title() for p in folder.split('/'))
   path='/'+folder
   if path in used_paths: path='/'+sid.lower()+'/'+folder.split('/')[-1]
   if name in used_names: name=sid+''.join(p.title() for p in folder.split('/'))
   assert name not in used_names, name
   comp=f"()=>import('@/views/{file}')"; source='yudao-ui-admin-vue3'
  used_names.add(name);used_paths.add(path)
  page=dict(system=sid,label=title,path=path,name=name,file=file,source=source)
  pages.append(page)
  routes.append('{path:'+json.dumps(path)+',name:'+json.dumps(name)+',component:'+comp+',meta:'+json.dumps(dict(title=title,system=sid,sourceFile=file),ensure_ascii=False)+'}')
# Detail pages reached by the original links, with their original path and name.
details=[
 ('CRM','crm/customer/detail','CrmCustomerDetail'),('CRM','crm/contact/detail','CrmContactDetail'),
 ('CRM','crm/business/detail','CrmBusinessDetail'),('CRM','crm/contract/detail','CrmContractDetail'),
 ('CRM','crm/clue/detail','CrmClueDetail'),('OMS','mall/trade/order/detail','TradeOrderDetail'),
 ('OMS','mall/trade/afterSale/detail','TradeAfterSaleDetail'),('PMS','pms/pm/project/detail','PmsProjectDetail'),
  ('PMS','pms/pm/project/config','PmsProjectConfig'),('PMS','pms/pm/iteration/detail','PmsIterationDetail'),
  ('HR','hrm/employee/detail','HrmEmployeeDetail')]
for sid,folder,name in details:
 src=UP/'src/views'/folder/'index.vue'
 if src.exists():
  routes.append('{path:'+json.dumps('/'+folder+'/:id?')+',name:'+json.dumps(name)+",component:()=>import('@/views/"+folder+"/index.vue'),meta:"+json.dumps(dict(title='详情',system=sid,sourceFile=folder+'/index.vue'),ensure_ascii=False)+'}')
for path,name,folder,title,sid in [
 ('/mes/pro/task/gantt-edit','MesProTaskGanttEdit','mes/pro/task/edit','生产排程','MES'),
 ('/pms/kb/library/:libraryId','PmsKnowledgeLibraryDetail','pms/kb/document','知识库详情','PMS'),
 ('/pms/kb/library/:libraryId/folder/:folderId','PmsKnowledgeFolderDetail','pms/kb/document','文件夹详情','PMS'),
 ('/pms/kb/library/:libraryId/document/:documentId','PmsKnowledgeDocumentDetail','pms/kb/document','文档详情','PMS')]:
 assert (UP/'src/views'/folder/'index.vue').exists()
 routes.append('{path:'+json.dumps(path)+',name:'+json.dumps(name)+",component:()=>import('@/views/"+folder+"/index.vue'),meta:"+json.dumps(dict(title=title,system=sid,sourceFile=folder+'/index.vue'),ensure_ascii=False)+'}')
routes.append("{path:'/pms/pm/project',name:'PmsProject',redirect:'/pms/pm/project/list'}")
(APP/'src/catalog.ts').write_text('export const systems = '+json.dumps(systems,ensure_ascii=False,indent=2)+'\nexport const pages = '+json.dumps(pages,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
(APP/'src/router.ts').write_text("import {createRouter,createWebHashHistory} from 'vue-router'\nexport const router=createRouter({history:createWebHashHistory(),routes:[\n"+',\n'.join(routes)+",\n{path:'/',redirect:'/erp/sale/order'}]})\nexport const resetRouter=()=>{}\nexport default router\n",encoding='utf8')
(APP/'source-pages.json').write_text(json.dumps(pages,ensure_ascii=False,indent=2),encoding='utf8')

# Read API entity schemas to provide faithful field shapes; UI is imported verbatim.
schemas={}; labels={}
for f in (UP/'src/api').rglob('*.ts'):
 txt=f.read_text(encoding='utf8')
 urls=re.findall(r"url:\s*['\"`](/[^'\"`?${]+)",txt)
 prefixes=[u.rsplit('/',1)[0] for u in urls if u.endswith(('/page','/get','/list','/simple-list','/create'))]
 m=re.search(r'(?:export )?interface \w+(?: extends \w+)?\s*\{([\s\S]*?)\n\}',txt)
 fields={}
 if m:
  for line in m[1].splitlines():
   fm=re.match(r'\s*(\w+)\??:\s*(.+?)(?:\s*//(.*))?$',line)
   if fm:fields[fm[1]]={'type':fm[2].strip(),'label':(fm[3] or '').strip()}
 for p in prefixes:
  if p not in schemas:schemas[p]=fields
  if m:
   before=txt[:m.start()].splitlines()
   label=next((s.replace('//','').strip() for s in reversed(before) if s.startswith('//')),p.split('/')[-1])
   labels[p]=label.replace(' VO','').replace('信息','').replace('MES ','').replace('WMS ','').replace('HRM ','').replace('PMS ','')

people=['林晓','陈宇','周敏','李航','王悦','赵宁']
products=['伺服电机','工业控制器','精密轴承','不锈钢支架','电源模块','连接线束']
clients=['华辰智能装备','启明自动化','星海精密制造','远航工业科技','卓越机电','瑞达设备']
vendors=['恒信电子供应商','宏达金属供应商','博创工业配件','嘉成电气供应商','科锐机械供应商','新源材料供应商']
warehouses=['原材料仓','成品仓','周转仓','待检仓','备件仓','外协仓']
NOW=1795838400000

def field_value(key,meta,i,p):
 t=meta['type']; label=meta['label'].split('，')[0].split('；')[0]
 if '[]' in t or 'Array<' in t:return []
 if 'Record<' in t:return {}
 if 'boolean' in t:return True
 if key=='id':return i+1
 if key=='parentId':return 0
 if key.lower().endswith('ids'):return []
 if key.endswith('Id'):return 1+(i%2)
 if 'number' in t:
  if any(a in key.lower() for a in ['time','date','birthday']):return NOW-i*86400000
  if 'status' in key.lower():return 0
  if 'price' in key.lower() or 'amount' in key.lower():return (i+1)*120
  if 'percent' in key.lower() or 'progress' in key.lower():return 20+i*10
  if 'quantity' in key.lower() or 'count' in key.lower() or 'stock' in key.lower():return 10+i*5
  return 1
 if 'Date' in t:return NOW-i*86400000
 if any(a in key.lower() for a in ['time','date']):return f'2026-11-{28-i:02d} 09:30:00'
 if key.endswith('Url') or key in ('avatar','pic','picture','image','logo','icon'):return './workspace-avatar.svg'
 if key in ('code','no','number','jobNumber') or key.endswith('Code') or key.endswith('No'):return f'{p.split("/")[-1].upper()[:6]}202611{1001+i}'
 if key in ('mobile','phone','telephone','contactPhone','contactMobile'):return '1380000'+f'{1001+i:04d}'
 if key=='email':return f'demo{i+1}@example.com'
 if key in ('remark','description','content'):return ['按销售订单安排本批交付','供应商已确认到货计划','优先处理本周交付','完成后核对关联单据','物料齐套后安排作业','演示记录，可直接编辑'][i]
 if 'productName'==key or key=='itemName' or key=='skuName':return products[i]
 if key in ('clientName','customerName'):return clients[i]
 if key in ('vendorName','supplierName','merchantName'):return vendors[i]
 if key=='warehouseName':return warehouses[i]
 if key=='deptName':return ['生产部','仓储部','销售部','采购部','人事部','财务部'][i]
 if key in ('unitName','unitMeasureName'):return '件'
 if key in ('specification','spec','productSpecification','itemSpecification'):return ['SM-750W','PLC-24IO','6205-ZZ','304 / 120mm','24V / 10A','M12 / 2m'][i]
 if key in ('contact','contactName','nickname','creatorName','updaterName','ownerUserName','employeeName','userNickname','userName','saleUserName','leaderEmployeeName'):return people[i]
 if key=='name':return labels.get(p,p.split('/')[-1])+f' {i+1}'
 if 'address' in key.lower():return '苏州市工业园区示例路'+str(10+i)+'号'
 if key in ('idNumber','salaryCardNumber','socialSecurityNumber'):return ''
 return ''

data={}
for p,fields in schemas.items():
 if not p.startswith(('/erp/','/wms/','/mes/','/hrm/','/oa/','/pms/','/crm/','/trade/','/product/','/system/','/member/','/bpm/')):continue
 rows=[]
 for i in range(6):
  r={k:field_value(k,v,i,p) for k,v in fields.items()}
  r.update(id=i+1,createTime=NOW-i*86400000,updateTime=NOW,creator='1',creatorName=people[i],updater='1',updaterName=people[0])
  if any(x in p for x in ['/product','/md/item','/item-sku','/item/sku']):r.update(name=products[i],code=f'WL-{1001+i}',barcode=f'69012345600{i}',unitId=1,unitName='件',unitMeasureId=1,unitMeasureName='件',salePrice=120+i*30,purchasePrice=80+i*20,minPrice=60+i*10,status=0,enableFlag=True)
  if any(x in p for x in ['/supplier','/md-vendor','/merchant']):r.update(name=vendors[i],code=f'GY-{1001+i}',contact=people[i],contactName=people[i],type=3,status=0,enableFlag=True)
  if any(x in p for x in ['/customer','/md-client']):r.update(name=clients[i],code=f'KH-{1001+i}',contact=people[i],status=0,ownerUserId=1,ownerUserName=people[0],dealStatus=False,lockStatus=False,level=1,source=1,industry=1)
  if 'warehouse' in p and not any(x in p for x in ['location','area']):r.update(name=warehouses[i],code=f'CK-{1001+i}',status=0,defaultStatus=i==0,enableFlag=True)
  if p in ['/system/user','/hrm/employee']:r.update(name=people[i],nickname=people[i],username=f'demo{i+1}',jobNumber=f'YG-{1001+i}',deptId=i+1,deptName=['生产部','仓储部','销售部','采购部','人事部','财务部'][i],status=1 if p.startswith('/hrm') else 0,entryStatus=1,sex=i%2+1,type=1,postName=['生产主管','仓库管理员','销售经理','采购专员','人事专员','财务主管'][i],mobile=f'1380000100{i}',userId=i+1,avatar='./workspace-avatar.svg')
  if p in ['/system/dept','/hrm/dept']:r.update(name=['生产部','仓储部','销售部','采购部','人事部','财务部'][i],parentId=0,sort=i,status=0,leaderUserId=i+1,leaderUserName=people[i])
  if p.endswith(('/unit-measure','/product-unit')):r.update(name=['件','台','套','米','箱','千克'][i],code=['PCS','SET','KIT','M','BOX','KG'][i],status=0,enableFlag=True)
  if p=='/erp/account':r.update(name=['基本户','一般户','现金账户','采购账户','销售收款户','备用金'][i],no=f'622200000000{i+1}',status=0,defaultStatus=i==0)
  if p=='/erp/product-category':r.update(name=['工业电机','控制器','传动配件','结构件','电气组件','线缆'][i],parentId=0,status=0)
  if p.startswith('/mes/pro/'):
   r.update(name=['伺服电机装配','控制器组装','轴承配套','支架加工','电源模块装配','线束加工'][i],productId=i+1,productName=products[i],productCode=f'WL-{1001+i}',quantity=100+i*20,quantityProduced=0 if i<3 else 20+i*5,quantityScheduled=0 if i<3 else 100+i*20,quantityChanged=0,status=0 if i<3 else 1,type=1,orderSourceType=1,orderSourceCode=f'SO202611{1001+i}',clientId=i+1,clientName=clients[i],clientCode=f'KH-{1001+i}',parentId=0,requestDate=NOW+7*86400000,batchCode=f'PC202611{1001+i}',unitMeasureName='件')
  if '/qc/' in p:r.update(name=['电机来料检验','控制器首件检验','轴承尺寸检验','支架外观检验','电源性能检验','线束终检'][i],itemId=i+1,itemName=products[i],itemCode=f'WL-{1001+i}',quantity=100,checkQuantity=20,quantityCheck=20,quantityUnqualified=i,quantityQualified=20-i,checkResult=1,status=0)
  if '/dv/' in p:r.update(name=['数控加工中心','自动绕线机','装配流水线','精密检测仪','激光打标机','包装生产线'][i],machineryName=['数控加工中心','自动绕线机','装配流水线','精密检测仪','激光打标机','包装生产线'][i],machineryId=i+1,status=0,enableFlag=True)
  if p=='/crm/contact':r.update(name=people[i],customerId=i+1,customerName=clients[i],post='采购经理',ownerUserId=1,ownerUserName=people[0])
  if p=='/crm/business':r.update(name=clients[i]+'设备采购',customerId=i+1,customerName=clients[i],ownerUserId=1,ownerUserName=people[0],totalPrice=12000+i*5000,statusId=1,statusTypeId=1,endStatus=0)
  if p=='/crm/contract':r.update(name=clients[i]+'设备供货合同',customerId=i+1,customerName=clients[i],ownerUserId=1,ownerUserName=people[0],totalPrice=12000+i*5000,auditStatus=0)
  if p=='/crm/clue':r.update(name=clients[i],contactName=people[i],ownerUserId=1,ownerUserName=people[0],followUpStatus=False,transformStatus=False)
  if p=='/pms/pm/project':r.update(name=['智能工厂一期','仓库条码上线','设备点检推广','质量追溯试点','生产工艺标准化','月度经营分析'][i],status=1,type=1,level=2,openStatus=True,icon='ep:folder',memberUserIds=[1,2,3],members=[{'userId':j+1,'nickname':people[j],'avatar':'./workspace-avatar.svg'} for j in range(3)],ownerUserId=1,ownerUserName=people[0],progress=25+i*10,totalCount=12,completedCount=3+i,completedTrends=[{'date':f'2026-11-{d:02d}','count':d%4} for d in range(15,29)],favorite=i<2)
  if p=='/pms/kb/library':r.update(name=['生产作业指导','仓库操作手册','设备维保知识','质量检验标准','人事制度','销售产品资料'][i],description='团队共享的业务资料与操作规范',icon='ep:collection',ownerUserId=1,ownerUserName=people[0],status=1)
  if p=='/pms/kb/label':r.update(name=['操作规范','产品资料','工艺文件','质量标准','项目资料','制度流程'][i],color=['#409eff','#e6a23c','#909399','#f56c6c','#8b5cf6','#607d8b'][i])
  if p=='/oa/supply-item':r.update(name=['打印纸 A4','文件夹','签字笔','标签纸','档案盒','订书机'][i],specification=['80g / 500张','A4 / 蓝色','0.5mm / 黑色','50×30mm','50mm','24/6'][i],unit='件',stockQuantity=100+i*20,price=15+i*5,category=1,manageType=1,status=0)
  if p=='/oa/vehicle':r.update(name=['行政公务车','商务接待车','仓库货车','生产服务车','外勤服务车','备用车辆'][i],plateNumber=f'苏E·D{1000+i}',brand='示例车型',status=0,seatCount=5)
  if p=='/oa/announcement':r.update(title=['月度盘点通知','生产排班安排','设备保养提醒','培训计划发布','仓库安全提示','项目例会通知'][i],content='<p>请相关同事按部门安排完成本周任务并核对交接记录。</p>',type=1,status=1)
  if p=='/oa/task':r.update(name=['核对本月库存','确认生产计划','跟进客户交期','维护设备档案','整理质量记录','完成月度结算'][i],title=['核对本月库存','确认生产计划','跟进客户交期','维护设备档案','整理质量记录','完成月度结算'][i],status=1,priority=2,type=1,executorUserId=i+1,executorUserName=people[i])
  rows.append(r)
 data[p]=rows

items=[]
for i in range(6):
 items.append(dict(id=i+1,productId=i+1,productName=products[i],productBarCode=f'69012345600{i}',productUnitId=1,productUnitName='件',unitName='件',productPrice=120+i*30,productCount=10+i,stockCount=300,count=10+i,price=120+i*30,taxPercent=0,taxPrice=0,totalPrice=(120+i*30)*(10+i),warehouseId=1,warehouseName=warehouses[0],itemId=i+1,itemName=products[i],itemCode=f'WL-{1001+i}',itemSkuId=i+1,skuId=i+1,itemSkuName=products[i],quantity=10+i,remark='',outCount=0,returnCount=0,productSpecification='标准型',unitMeasureId=1,unitMeasureName='件'))
 items[-1].update(skuCode=f'SKU-{1001+i}',skuName=['750W','24路 IO','6205-ZZ','304 / 120mm','24V / 10A','M12 / 2m'][i],unit='件')
for p,rows in data.items():
 if any(x in p for x in ['/erp/sale-order','/erp/purchase-order','/erp/sale-out','/erp/purchase-in','/erp/purchase-return','/erp/sale-return']):
  for i,r in enumerate(rows):
   lines=[dict(items[i]),dict(items[(i+1)%6])]; total=sum(x['totalPrice'] for x in lines)
   r.update(no=('SO' if '/sale' in p else 'PO')+f'202611{1001+i}',orderTime=NOW-i*86400000,inTime=NOW,outTime=NOW,customerId=i+1,customerName=clients[i],supplierId=i+1,supplierName=vendors[i],saleUserId=1,accountId=1,accountName='基本户',items=lines,productNames='、'.join(x['productName'] for x in lines),status=10 if i<3 else 20,totalCount=sum(x['count'] for x in lines),totalProductPrice=total,totalPrice=total,discountPercent=0,discountPrice=0,depositPrice=0,outCount=0,returnCount=0,inCount=0,otherPrice=0,receiptPrice=0,paymentPrice=0,fileUrl='')
 if any(p==f'/wms/{x}-order' for x in ['receipt','shipment','movement','check']):
  for i,r in enumerate(rows):
   r.update(no=p.split('/')[-1].split('-')[0].upper()+f'202611{1001+i}',status=0 if i<3 else 4,type=1,warehouseId=1,warehouseName=warehouses[0],merchantId=i+1,merchantName=vendors[i],totalQuantity=items[i]['quantity'],totalPrice=items[i]['totalPrice'],orderTime=f'2026-11-{28-i:02d} 09:30:00',details=[dict(items[i])],bizOrderNo=f'PO202611{1001+i}')
 if p.startswith('/wms/') and '-order-detail' in p:
  data[p]=[dict(x,orderId=i+1) for i,x in enumerate(items)]
 if p in ['/wms/inventory','/erp/stock','/mes/wm/material-stock']:
  data[p]=[dict(x,quantity=300+i*20,stockCount=300+i*20,availableQuantity=300+i*20,freezeQuantity=0) for i,x in enumerate(items)]
 if p in ['/wms/item-sku','/wms/item/sku']:
  data[p]=[dict(x,name=x['itemName'],code=x['itemCode'],barcode=x['productBarCode'],status=0) for x in items]
 if p=='/wms/item':
  for i,r in enumerate(rows):r.update(name=products[i],code=f'WL-{1001+i}',skus=[dict(items[i],name=products[i],code=f'SKU-{1001+i}',barcode=f'69012345600{i}',status=0)],categoryId=1,brandId=1,unit='件')

dicts={
 'common_status':[(0,'启用'),(1,'停用')], 'common_boolean':[(True,'是'),(False,'否')], 'system_user_sex':[(1,'男'),(2,'女')],
 'erp_audit_status':[(10,'未审核'),(20,'已审核')],
 'wms_order_status':[(0,'草稿'),(4,'已完成'),(5,'已作废')],
 'wms_receipt_order_type':[(1,'采购入库'),(2,'退货入库'),(3,'其他入库')],
 'wms_shipment_order_type':[(1,'销售出库'),(2,'退货出库'),(3,'其他出库')],
 'wms_merchant_type':[(1,'客户'),(2,'供应商'),(3,'客户/供应商')],
 'mes_pro_work_order_status':[(0,'草稿'),(1,'已确认'),(2,'已完成'),(3,'已取消')],
 'mes_pro_work_order_type':[(1,'自产工单'),(2,'委外工单')],
 'mes_pro_work_order_source_type':[(1,'客户订单'),(2,'库存备货')],
 'mes_pro_task_status':[(0,'未开始'),(1,'进行中'),(2,'已完成')],
 'mes_qc_check_result':[(1,'合格'),(2,'不合格')],
 'mes_qc_iqc_status':[(0,'草稿'),(1,'已检验')],
 'hrm_employee_status':[(1,'正式'),(2,'试用'),(3,'实习'),(4,'兼职'),(5,'劳务'),(6,'顾问'),(7,'返聘'),(8,'外包')],
 'hrm_employee_entry_status':[(1,'在职'),(2,'待入职'),(3,'待离职'),(4,'离职')],
 'hrm_employee_type':[(1,'全职'),(2,'兼职'),(3,'实习')],
 'hrm_employee_education':[(1,'高中'),(2,'大专'),(3,'本科'),(4,'硕士')],
 'oa_supply_category':[(1,'办公文具'),(2,'清洁用品'),(3,'办公设备')],
 'oa_supply_manage_type':[(1,'消耗品'),(2,'固定资产')],
 'oa_task_status':[(0,'未开始'),(1,'进行中'),(2,'已完成')],
 'oa_priority':[(1,'高'),(2,'中'),(3,'低')],
 'oa_task_type':[(1,'普通任务'),(2,'计划任务')],
 'oa_vehicle_status':[(0,'空闲'),(1,'使用中'),(2,'维修中')],
 'crm_customer_level':[(1,'重点客户'),(2,'普通客户'),(3,'潜在客户')],
 'crm_customer_source':[(1,'官网咨询'),(2,'展会'),(3,'客户转介')],
 'crm_customer_industry':[(1,'装备制造'),(2,'电子电气'),(3,'精密加工')],
 'crm_audit_status':[(0,'未审批'),(1,'审批中'),(2,'已通过'),(3,'已拒绝')],
 'date_interval':[(1,'按日'),(2,'按月'),(3,'按年')],
 'wms_order_type':[(1,'入库'),(2,'出库'),(3,'移库'),(4,'盘库')],
 'merchant_type':[(1,'客户'),(2,'供应商'),(3,'客户/供应商')],
 'mes_md_item_or_product':[('ITEM','物料'),('PRODUCT','产品')],
 'mes_indicator_type':[(1,'外观检测'),(2,'尺寸检测'),(3,'性能检测')],
 'mes_qc_result_type':[(1,'数值'),(2,'合格判定')],
 'mes_defect_level':[(1,'轻微'),(2,'严重'),(3,'致命')],
 'mes_qc_type':[(1,'来料检验'),(2,'过程检验'),(3,'出货检验')],
 'mes_ipqc_type':[(1,'首件检验'),(2,'巡检'),(3,'末件检验')],
 'mes_time_unit_type':[(1,'秒'),(2,'分钟'),(3,'小时')],
 'oa_vehicle_category':[(1,'公务用车'),(2,'货运车辆')],
 'oa_announcement_type':[(1,'通知'),(2,'公告')],
 'oa_supply_use_type':[(1,'领用'),(2,'借用')],
 'oa_supply_item_status':[(0,'待发放'),(1,'已发放'),(2,'已归还')],
 'hrm_recruit_post_status':[(1,'招聘中'),(2,'已暂停'),(3,'已结束')],
 'hrm_recruit_job_nature':[(1,'全职'),(2,'兼职'),(3,'实习')],
 'trade_order_status':[(0,'待付款'),(10,'待发货'),(20,'待收货'),(30,'已完成'),(40,'已取消')],
 'trade_delivery_type':[(1,'快递'),(2,'自提')],
 'trade_order_type':[(0,'普通订单')],
 'trade_after_sale_status':[(10,'申请中'),(20,'退货中'),(30,'待收货'),(40,'待退款'),(50,'已退款'),(61,'商家拒绝')],
 'trade_after_sale_way':[(10,'仅退款'),(20,'退货退款')],
  'trade_delivery_express_charge_mode':[(1,'按件'),(2,'按重量'),(3,'按体积')],
  'terminal':[(10,'网页')], 'pay_channel_code':[('mock','演示支付')],
  'trade_order_item_after_sale_status':[(0,'未申请'),(10,'售后中'),(20,'售后完成')],
  'pms_work_item_type':[(2,'需求'),(3,'任务'),(4,'缺陷')],
  'pms_work_item_status_type':[(1,'未开始'),(2,'进行中'),(3,'已完成')],
  'pms_work_item_priority':[(0,'无'),(1,'低'),(2,'中'),(3,'高')]
}
# Enum values and labels taken directly from upstream constants, not inferred statuses.
for f in (UP/'src/views').rglob('constants.ts'):
 text=f.read_text(encoding='utf8')
 for em in re.finditer(r'export const (\w+)\s*=\s*\{([^{}]+)\}',text):
  key=re.sub(r'(?<!^)(?=[A-Z][a-z])|(?<=[a-z0-9])(?=[A-Z])','_',em[1]).lower().removesuffix('_enum')
  opts=[]
  for line in em[2].splitlines():
   m=re.match(r"\s*\w+:\s*(\d+|true|false|'[^']+')\s*,?\s*//\s*(.+)",line)
   if m:
    value=m[1];opts.append((int(value) if value.isdigit() else value.strip("'"),m[2].strip()))
  if opts:dicts[key]=opts

# Curated business sample values for the exposed pages and their original dialogs.
for p,rows in data.items():
 for i,r in enumerate(rows):
  if p=='/erp/product':r.update(barCode=f'69012345600{i}',standard=['750W','24路IO','6205-ZZ','304不锈钢','24V / 10A','2米'][i],categoryName=['工业电机','控制器','传动配件','结构件','电气组件','线缆'][i])
  if p in ['/erp/finance-receipt','/erp/finance-payment']:
   r.update(status=10,no=f'FIN202611{1001+i}',customerId=i+1,customerName=clients[i],supplierId=i+1,supplierName=vendors[i],accountId=1,accountName='基本户',totalPrice=1200+i*300,receiptPrice=1200+i*300,paymentPrice=1200+i*300,discountPrice=0,items=[dict(id=i+1,bizId=i+1,bizNo=f'SO202611{1001+i}',bizType=1,bizTotalPrice=1200+i*300,bizReceiptPrice=0,bizPaymentPrice=0,receiptPrice=1200+i*300,paymentPrice=1200+i*300)])
  if p in ['/mes/md/item-type','/mes/dv/machinery-type']:r.update(name=['电机组件','控制组件','传动组件','结构组件','电气组件','线缆组件'][i],parentId=0)
  if p=='/mes/md/item':r.update(itemOrProduct='PRODUCT' if i<2 else 'ITEM',itemTypeId=i+1,itemTypeName=['电机组件','控制组件','传动组件','结构组件','电气组件','线缆组件'][i],safeStockFlag=True,minStock=50,maxStock=1000)
  if p=='/mes/md-workstation':r.update(name=['电机装配一号工位','控制器装配工位','轴承检验工位','支架加工工位','电源测试工位','线束包装工位'][i],workshopId=1,workshopName='总装车间',processId=i+1,processName=['装配','接线','检测','加工','测试','包装'][i])
  if p=='/mes/md-workshop':r.update(name=['总装车间','机加工车间','测试车间','包装车间','维修车间','线束车间'][i],status=0)
  if p=='/mes/pro/task':r.update(startTime=NOW+i*3600000,endTime=NOW+(i+4)*3600000,workOrderId=i+1,workOrderName=['电机装配','控制器组装','轴承配套','支架加工','电源装配','线束加工'][i],processId=i+1,processName=['装配','接线','检测','加工','测试','包装'][i],workstationId=i+1,workstationName=['电机装配一号工位','控制器装配工位','轴承检验工位','支架加工工位','电源测试工位','线束包装工位'][i],status=0)
  if p=='/mes/pro/route':r.update(enableFlag=True)
  if p=='/mes/pro/process':r.update(name=['装配','接线','检测','加工','测试','包装'][i],enableFlag=True)
  if p=='/mes/pro/workrecord/log':r.update(userId=i+1,userNickname=people[i],workstationId=i+1,workstationName=['电机装配一号工位','控制器装配工位','轴承检验工位','支架加工工位','电源测试工位','线束包装工位'][i],type=1)
  if p=='/mes/qc/defect':r.update(name=['外壳划伤','接口松动','尺寸超差','表面毛刺','电压不稳','接线错误'][i],level=1 if i<2 else 2,indicatorType=1 if i<2 else 2)
  if p=='/mes/qc/indicator':r.update(name=['外观完整性','接触电阻','外径尺寸','表面粗糙度','输出电压','导通测试'][i],tool=['目视','毫欧表','千分尺','粗糙度仪','万用表','导通仪'][i],type=1 if i==0 else 2,resultType=1)
  if '/mes/dv/' in p:r.update(status=1,machineryCode=f'SB-{1001+i}',brand='示例设备',workshopName='总装车间',maintenanceUserName=people[i])
  if p=='/oa/supply-item':r.update(model=r['specification'],referencePrice=r['price'])
  if p=='/oa/supply-issue':r.update(itemName=['打印纸 A4','文件夹','签字笔','标签纸','档案盒','订书机'][i],model='标准型',unit='件',status=0,applyQuantity=5,issuedQuantity=0,returnedQuantity=0,manageType=1,useType=1,creatorName=people[i],deptName='生产部')
  if p=='/hrm/recruit/post':r.update(name=['生产主管','仓库管理员','销售专员','采购专员','质量工程师','设备工程师'][i],status=1,deptName=['生产部','仓储部','销售部','采购部','质量部','设备部'][i],jobNature=1,workCity='苏州',recruitUserId=1,recruitUserName='林晓',recruitCount=2)
  if p=='/hrm/recruit/candidate':r.update(name=people[i],status=1,postId=i+1,postName=['生产主管','仓库管理员','销售专员','采购专员','质量工程师','设备工程师'][i])
  if p=='/pms/kb/document-label':r.update(name=['操作规范','产品资料','工艺文件','质量标准','项目资料','制度流程'][i])
  if p=='/pms/kb/group':r.update(name=['生产管理','仓储管理','设备管理','质量管理','人力资源','销售管理'][i],libraryCount=1)
  if p=='/pms/kb/library':r.update(groupId=i+1,groupName=['生产管理','仓储管理','设备管理','质量管理','人力资源','销售管理'][i])
  if p=='/trade/delivery/express':r.update(name=['示例快递 A','示例快递 B','示例物流 C','示例物流 D','示例配送 E','示例物流 F'][i],code=f'DEMO{i+1}',status=0)
  if p=='/trade/delivery/express-template':r.update(name=['标准快递模板','大件物流模板','江浙沪配送','配件包邮模板','紧急配送模板','自有配送模板'][i],chargeMode=1,charges=[dict(areaIds=[320000],startCount=1,startPrice=800,extraCount=1,extraPrice=200)],frees=[])
  if p=='/trade/delivery/pick-up-store':r.update(name=['园区自提点','新区自提点','吴中自提点','相城自提点','昆山自提点','太仓自提点'][i],status=0,areaId=320571,detailAddress=f'苏州市工业园区示例路{10+i}号',openingTime='09:00',closingTime='18:00',verifyUserIds=[1])
  if p=='/trade/order':
   price=(120+i*30)*100
   r.update(no=f'OMS202611{1001+i}',type=0,status=[10,20,30,10,20,30][i],terminal=10,payStatus=True,payChannelCode='mock',totalPrice=price,payPrice=price,deliveryPrice=0,discountPrice=0,adjustPrice=0,deliveryType=1,receiverName=people[i],receiverMobile=f'1380000100{i}',receiverAreaName='江苏省苏州市工业园区',receiverDetailAddress=f'示例路{10+i}号',user=dict(id=i+1,nickname=people[i],avatar='./workspace-avatar.svg'),productCount=1,items=[dict(id=i+1,orderId=i+1,spuId=i+1,spuName=products[i],skuId=i+1,picUrl='./workspace-avatar.svg',count=1,originalUnitPrice=price,originalPrice=price,payPrice=price,orderDividePrice=price,discountPrice=0,afterSaleStatus=0,properties=[dict(propertyName='规格',valueName='标准型')])],logs=[dict(content='演示订单已创建',createTime=NOW,userType=2)])
  if p=='/trade/after-sale':r.update(no=f'AS202611{1001+i}',orderId=i+1,orderNo=f'OMS202611{1001+i}',spuName=products[i],status=10,way=20,type=10,count=1,refundPrice=(120+i*30)*100,picUrl='./workspace-avatar.svg',properties=[],user=dict(id=i+1,nickname=people[i]),applyReason='规格不符',applyDescription='用户申请退货，等待商家审核',logs=[])
# Product BOM and work-order requirements use real component references.
machine_types=['加工设备','绕线设备','装配设备','检测设备','标识设备','包装设备']
machine_specs=['VMC-850','WR-400','ASM-12','CMM-500','LASER-30W','PACK-60']
for p,rows in data.items():
 for i,r in enumerate(rows):
  if p=='/hrm/employee':r.update(birthday=631152000000+i*31536000000,age=36-i,entryTime=1704067200000,regularTime=1711929600000,leaveTime=None,country='中国',nativePlace='江苏苏州',highestEducation=5,channelName='社会招聘',salaryCardAreaName='',salaryCardBankName='',salaryCardBankBranchName='',accumulationFundNumber='',companyAge=2,postLevel='P3',workCity='苏州')
  if p=='/crm/customer':r.update(areaName='江苏省苏州市工业园区',qq='',wechat='',ownerUserDeptName='销售部',followUpContent='已沟通设备规格，待确认交付时间',poolDay=15)
  if p=='/erp/supplier':r.update(taxPercent=13,taxNo='')
  if p=='/mes/dv/machinery-type':r.update(name=machine_types[i])
  if p.startswith('/mes/dv/'):
   r.update(machineryTypeName=machine_types[i],machineryBrand='示例设备',machinerySpecification=machine_specs[i],specification=machine_specs[i],planName=['加工中心班前点检','绕线机周保养','流水线日点检','检测仪校准','打标机清洁','包装线月保养'][i],planCode=f'DJ-{1001+i}',startDate=NOW,endDate=NOW+30*86400000,cycleCount=1,cycleType=1,remark='按设备操作手册检查并记录')
  if p=='/mes/dv/machinery':r.update(code=f'SB-{1001+i}',machineryTypeId=i+1,status=2 if i<4 else 1)
  if p in ['/mes/dv/check-record','/mes/dv/mainten-record']:r.update(status=10 if p.endswith('check-record') else 0,planId=i+1)
  if p in ['/mes/qc/iqc','/mes/qc/ipqc','/mes/qc/oqc']:
   r.update(receivedQuantity=100,checkQuantity=20,qualifiedQuantity=20-i,unqualifiedQuantity=i,criticalQuantity=0,majorQuantity=0,minorQuantity=i,criticalRate=0,majorRate=0,minorRate=i*5,inspector=people[i],checkResult=1 if i==0 else 2,vendorId=i+1,vendorNickname=vendors[i],vendorBatch=f'VC-202611-{i+1:03}',remark='抽样检测后登记结果',sourceDocType=None)
  if p in ['/mes/qc/iqc/line','/mes/qc/ipqc/line','/mes/qc/oqc/line']:
   r.update(iqcId=i+1,ipqcId=i+1,oqcId=i+1,indicatorId=i+1,indicatorCode=f'QC-{1001+i}',indicatorName=['外观完整性','接触电阻','外径尺寸','表面粗糙度','输出电压','导通测试'][i],tool=['目视','毫欧表','千分尺','粗糙度仪','万用表','导通仪'][i],checkMethod='按检验作业指导书抽样',standardValue=[0,5,25,1.6,24,0][i],unitMeasureName=['项','mΩ','mm','μm','V','Ω'][i],maxThreshold=0.1,minThreshold=-0.1,criticalQuantity=0,majorQuantity=0,minorQuantity=i,remark='记录实际测量结果')
  if p=='/pms/pm/project':r.update(adminNames=['林晓'],memberCount=3,pendingWorkItemCount=2,processingWorkItemCount=2,completedWorkItemCount=2,startTime=NOW-7*86400000,endTime=NOW+30*86400000,description='完成业务梳理、试点配置与操作培训',favoriteStatus=i<2)
  if p=='/pms/pm/work-item':r.update(projectId=1,type=3,name=['确认生产需求','整理工位资料','编制验收清单','培训仓库人员','完成条码测试','整理交接记录'][i],status=i%3+1,statusId=i%3+1,statusName=['未开始','进行中','已完成'][i%3],lifecycleStatus=1,priority=2,serialNumber=i+1,assigneeUserId=1,assigneeUserName='林晓',memberUserIds=[1,2],memberUserNames=['林晓','陈宇'],progress=[0,50,100][i%3],startTime=NOW,endTime=NOW+7*86400000,estimatedHours=8,remainingHours=4,fileUrls=[],labelIds=[],labels=[],parentId=0)
  if p=='/pms/kb/document':r.update(title=['装配作业检查表','仓储上架须知','设备点检步骤','来料抽检说明','入职资料清单','产品参数说明'][i],libraryId=i+1,parentId=0,folderId=0,type=3,status=1,currentUserLevel=1,creatorUserName='林晓',likeUsers=[],contentSummary='供演示使用的操作说明',content='<p>演示资料：开始作业前核对关联单据、物料编码与操作记录，完成后登记结果并交接。</p>')
  if p=='/pms/kb/library':r.update(documentCount=1,fileCount=0,memberCount=3,creatorUserName='林晓')
  if p=='/trade/order':
   r.update(couponPrice=0,vipPrice=0,pointPrice=0,userRemark='请按订单规格配货',deliveryTime=None if r['status']==10 else NOW,logisticsNo='' if r['status']==10 else f'DEMO202611{1001+i}')
   for line in r['items']:line['price']=line['payPrice']
data['/pms/pm/work-item-status']=[dict(id=i+1,projectId=1,workItemType=3,name=name,statusType=i+1,boardName=name,defaultStatus=i==0,sort=i) for i,name in enumerate(['未开始','进行中','已完成'])]
data['/mes/md/product-bom']=[]
data['/mes/pro/work-order-bom']=[]
component_sets={1:[(3,2),(4,1),(6,2)],2:[(4,1),(5,1),(6,3)]}
for product_id,components in component_sets.items():
 for component_id,ratio in components:
  material=data['/mes/md/item'][component_id-1]
  base=dict(id=len(data['/mes/md/product-bom'])+1,itemId=product_id,bomItemId=component_id,quantity=ratio,status=0,bomItemCode=material['code'],bomItemName=material['name'],bomItemSpecification=material.get('specification','标准型'),unitMeasureName='件',itemOrProduct='ITEM',remark='标准装配用料',createTime=NOW)
  data['/mes/md/product-bom'].append(base)
  data['/mes/pro/work-order-bom'].append(dict(id=base['id'],workOrderId=product_id,itemId=component_id,itemName=material['name'],itemCode=material['code'],itemSpecification=base['bomItemSpecification'],unitMeasureId=1,unitMeasureName='件',quantity=ratio*data['/mes/pro/work-order'][product_id-1]['quantity'],itemOrProduct='ITEM',remark='按工单计划数量展开'))
dictrows=[]
for key,opts in dicts.items():
 for value,label in opts:dictrows.append(dict(dictType=key,value=str(value).lower() if isinstance(value,bool) else str(value),label=label,colorType='info' if value==0 else 'primary',cssClass=''))
(APP/'src/fixtures.json').write_text(json.dumps({'data':data,'dictionaries':dictrows,'schemas':schemas},ensure_ascii=False),encoding='utf8')

manifest=[]
for name,sha,license in [('yudao-ui-admin-vue3','b9aba47ce7083bd1c86b543a07d65efa4612e2a6','MIT'),('adminium-pos','73539e0fa19e8a36aa52c7932bcfaf649f15de79','AGPL-3.0-only')]:
 manifest.append(dict(name=name,version=sha,license=license,source='https://github.com/'+('yudaocode/yudao-ui-admin-vue3' if name.startswith('yudao') else 'Adminiumjs/point-of-sale'),usage='原版页面直接编译',files={str(f.relative_to(ROOT/'vendor'/name)).replace('\\','/'):hashlib.sha256(f.read_bytes()).hexdigest() for f in [ROOT/'vendor'/name/'LICENSE']+[ROOT/'vendor'/name/('src/views/'+p['file'] if name.startswith('yudao') else p['file']) for p in pages if p['source']==name]}))
(APP/'component-sources.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps({'systems':len(systems),'pages':len(pages),'resources':len(data)},ensure_ascii=False))
