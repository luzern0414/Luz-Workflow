"""Build deterministic, synthetic business records for the offline workspace."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
source = json.loads((ROOT / 'references/workflows.json').read_text(encoding='utf-8'))
tables = {}
pages = {}
people = ['陈颖', '周凯', '林晓', '张敏', '刘畅', '王宁', '赵磊', '徐静']
customers = ['明远科技有限公司', '启航教育集团', '星澜设计工作室', '和盛电子有限公司', '云帆信息技术有限公司', '卓越精工有限公司', '青禾办公设备有限公司', '启辰供应链有限公司']
suppliers = ['恒芯电子有限公司', '光域显示科技有限公司', '键联精密有限公司', '汇丰包装有限公司', '迅达物流有限公司', '正川设备有限公司']
products = [dict(code='FG-PC01',name='办公电脑',spec='i5 / 16G / 512G',unit='台',price=4200),dict(code='FG-PC02',name='图形工作站',spec='i7 / 32G / 1T',unit='台',price=8600),dict(code='FG-MON24',name='24寸显示器',spec='IPS / 1080P',unit='台',price=890),dict(code='FG-KIT01',name='无线键鼠套装',spec='2.4G / 黑色',unit='套',price=159)]
def rows(key, values):
    tables[key] = values
    for i,r in enumerate(values):
        r.setdefault('date',f'2026-11-{27-i%10:02}')
        r.setdefault('owner',people[i%len(people)])
        r.setdefault('status','有效')
        r.setdefault('version',0)
        r.setdefault('notes','')
    return values
def cols(*items):
    result=[]
    for item in items:
        bits=item.split(':'); result.append(dict(key=bits[0],label=bits[1],type=bits[2] if len(bits)>2 else 'text'))
    return result
def page(ids,title,table,columns,**options):
    for pid in ids.split(','):
        pages[pid] = dict(id=pid,title=title,table=table,columns=cols(*columns),**options)
def simple(key,prefix,columns,values,statuses=('待处理','处理中','已完成'),**extra):
    keys=[c.split(':')[0] for c in columns]
    values=[dict(zip(keys,row)) for row in values]
    rows(key,[dict(id=f'{prefix}-2611-{i+1:03}',status=statuses[i%len(statuses)],**r,**extra) for i,r in enumerate(values)])
    return ['id:单据编号']+columns+['owner:负责人','date:业务日期','status:状态:status']

sales = rows('sales',[dict(id=f'SO-261127-{i+1:02}',customer=customers[i%8],product=products[i%4]['code'],item=products[i%4]['name'],spec=products[i%4]['spec'],qty=[5,20,36,80,12,8,48,120,10,6,24,30][i],price=products[i%4]['price'],delivery=f'2026-12-{1+i%9:02}',status=['待审核','生产中','已确认','部分发货','已完成','草稿','已确认','生产中','待审核','已发货','生产中','已确认'][i],shipped=[0,0,0,30,12,0,0,0,0,6,0,0][i],paid=0,address=['上海市浦东新区金科路 88 号','苏州市工业园区星湖街 168 号','杭州市滨江区江陵路 66 号'][i%3],notes=['按合同分批交货','含安装调试','客户自提','随货提供检验报告'][i%4]) for i in range(12)])
for r in sales:r['amount']=r['qty']*r['price']
sales[0].update(delivery='2026-11-30',owner='陈颖')
rows('customers',[dict(id=f'CUS-{i+1:04}',name=n,contact=people[(i+2)%8],region=['上海','苏州','杭州','南京'][i%4],terms=['月结30天','月结60天','款到发货'][i%3],limit=[100000,300000,80000,150000][i%4],balance=[21000,86000,0,34800,16800,0,35600,9540][i],status=['正常','正常','正常','信用关注'][i%4]) for i,n in enumerate(customers)])
rows('products',[dict(id=p['code'],name=p['name'],spec=p['spec'],unit=p['unit'],price=p['price'],category='成品',status='启用') for p in products]+[dict(id=c,name=n,spec=s,unit='件',price=v,category='原材料',status='启用') for c,n,s,v in [('SA-HOST01','电脑主机','i5 / 16G / 512G',2500),('SA-HOST02','工作站主机','i7 / 32G / 1T',6400),('RM-MON01','显示器','24寸 IPS',680),('RM-KEY01','键盘','USB 有线',65),('RM-MOU01','鼠标','USB 光电',35),('RM-PACK01','包装箱','双瓦楞 540×400',18)]])
stocks=[]
for i,p in enumerate(tables['products']):
    for j in range(2):
        qty=[36,84,68,120,160,75,210,380,420,600][i]+j*16
        stocks.append(dict(id=f'STK-{i+1:03}-{j+1}',product=p['id'],item=p['name'],spec=p['spec'],warehouse='成品仓' if i<4 else '原料仓',bin=f'{"FG" if i<4 else "RM"}-{chr(65+i%3)}-{j+1:02}',batch=f'LOT-2611{20+j:02}-{i+1:02}',qty=qty,reserved=[6,10,0,15][i%4],unit=p['unit'],price=p['price'],status='可用',date=f'2026-11-{20+j:02}'))
rows('inventory',stocks)
works=[]
for i,idx in enumerate([1,7,10,4,9,2,11,3]):
    s=sales[idx]; progress=[8,45,20,12,6,0,0,80][i]
    works.append(dict(id=f'MO-261127-{i+1:02}',sales=s['id'],product=s['product'],item=s['item'],qty=s['qty'],completed=progress,station=['装配一线','装配二线','包装线'][i%3],bom='BOM-'+s['product'].replace('FG-','')+'-A3',delivery=s['delivery'],materialsReady=i not in (5,6),status=['生产中','生产中','生产中','已完工','已完工','未开工','未开工','完工待检'][i]))
rows('works',works)
for work in works:
    sale=next(s for s in sales if s['id']==work['sales'])
    if sale['status']=='已确认':sale['status']='生产中'
rows('plans',[dict(id=f'PL-261127-{i+1:02}',sales=s['id'],product=s['product'],item=s['item'],qty=s['qty'],start=f'2026-11-{27+i%3:02}',delivery=s['delivery'],status=['已下达','已下达','待排产'][i%3]) for i,s in enumerate(sales[1:9])])
rows('requests',[dict(id=f'MR-261127-{i+1:02}',work=w['id'],product=w['product'],item=w['item'],qty=w['qty'],warehouse='原料仓',station=w['station'],status='已发料' if w['materialsReady'] else '待发料') for i,w in enumerate(works)])
rows('reports',[dict(id=f'JC-261127-{i+1:02}',work=w['id'],product=w['product'],item=w['item'],qty=w['completed'],station=w['station'],hours=[2.5,4,3.5,2,1.5,4][i],status='已报工') for i,w in enumerate([w for w in works if w['completed']])])
rows('inspections',[dict(id=f'QI-261127-{i+1:02}',type=['来料检验','首件检验','成品检验'][i%3],reference=works[i%8]['id'] if i%3 else f'PO-261127-{i%7+1:02}',work=works[i%8]['id'] if i%3 else '',product=products[i%4]['code'],item=products[i%4]['name'],qty=[5,1,20,40,1,12,60,1,30][i],sample=[5,1,8,10,1,5,13,1,8][i],result=['待检验','合格','待检验','不合格','合格','合格','待检验','待复检','待检验'][i],status=['待检验','合格','待检验','不合格','合格','合格','待检验','待复检','待检验'][i],standard=['外观 / 功能 / 包装','首件装配检验规范','成品出厂检验规范'][i%3]) for i in range(9)])
rows('inbound',[dict(id=f'IN-261127-{i+1:02}',reference=['PO-261127-02','MO-261127-04','MO-261127-05','PO-261127-05','MO-261127-08'][i],product=products[i%4]['code'],item=products[i%4]['name'],qty=[36,12,6,80,30][i],warehouse='成品仓',bin=f'FG-A-{i%3+1:02}',batch=f'LOT-261127-{i+1:02}',type='成品入库' if i in (1,2,4) else '采购入库',status=['待上架','已上架','已上架','待上架','待上架'][i]) for i in range(5)])
rows('shipments',[dict(id=f'DN-261127-{i+1:02}',sales=sales[ix]['id'],customer=sales[ix]['customer'],product=sales[ix]['product'],item=sales[ix]['item'],qty=qty,warehouse='成品仓',carrier=['顺丰速运','德邦物流'][i%2],tracking=f'SF26112700{i+1:03}',status=status,address=sales[ix]['address']) for i,(ix,qty,status) in enumerate([(3,30,'已签收'),(4,12,'已签收'),(9,6,'已发运'),(2,10,'待发运'),(11,15,'待发运')])])
rows('invoices',[dict(id=f'SINV-261127-{i+1:02}',sales=sales[ix]['id'],customer=sales[ix]['customer'],amount=sales[ix]['amount'],received=paid,balance=sales[ix]['amount']-paid,due=f'2026-12-{10+i:02}',status='已结清' if paid==sales[ix]['amount'] else ('部分收款' if paid else '待收款')) for i,(ix,paid) in enumerate([(4,50400),(9,20000),(3,0),(1,50000),(6,0),(7,0)])])
rows('payments',[dict(id=f'PAY-261127-{i+1:02}',invoice=r['id'],customer=r['customer'],amount=r['received'],reference=f'BNK-20261127-{i+1:04}',account='招商银行 · 0086',status='已核销') for i,r in enumerate(tables['invoices']) if r['received']])
for r in tables['invoices']:
    next(s for s in sales if s['id']==r['sales'])['paid']=r['received']
rows('purchases',[dict(id=f'PO-261127-{i+1:02}',supplier=suppliers[i%4],product=p['id'],item=p['name'],qty=qty,price=p['price'],amount=qty*p['price'],delivery=f'2026-12-{1+i:02}',received=qty if i%3==1 else 0,status=['待审核','已收货','待到货'][i%3]) for i,(p,qty) in enumerate(zip(tables['products'][4:]+tables['products'][2:4],[120,60,200,300,300,500,80,120]))])
# Prefilled linked documents use the same item identity as their source document.
for i,inspection in enumerate(tables['inspections']):
    if inspection['type']=='来料检验':
        purchase=tables['purchases'][[0,2,3][i//3]]
        inspection.update(reference=purchase['id'],product=purchase['product'],item=purchase['item'],work='')
    elif inspection['type']=='首件检验':
        work=works[[0,1,2][i//3]]
        inspection.update(reference=work['id'],work=work['id'],product=work['product'],item=work['item'],qty=1,sample=1)
    else:
        work=works[[2,3,7][i//3]]
        inspection.update(reference=work['id'],work=work['id'],product=work['product'],item=work['item'],qty=work['completed'],sample=min(work['completed'],8))
        if i==8:
            inspection.update(status='合格',result='合格')
            work['status']='完工待入库'
tables['inspections'].append(dict(id='QI-261127-10',type='成品检验',reference=works[4]['id'],work=works[4]['id'],product=works[4]['product'],item=works[4]['item'],qty=6,sample=5,result='合格',status='合格',standard='成品出厂检验规范',date='2026-11-24',owner='林晓',version=0,notes=''))
for inbound in tables['inbound']:
    source_row=next((r for r in works+tables['purchases'] if r['id']==inbound['reference']),None)
    inbound.update(product=source_row['product'],item=source_row['item'])
    if inbound['type']=='成品入库':
        inbound['qty']=source_row['completed']
        inspection=next(r for r in tables['inspections'] if r['work']==source_row['id'] and r['type']=='成品检验')
        inbound['inspection']=inspection['id']
    else:
        inbound.update(warehouse='原料仓',bin='RM-A-01')
    if inbound['status']=='已上架':
        stock=next(r for r in tables['inventory'] if r['product']==inbound['product'] and r['qty']-r['reserved']>=inbound['qty'])
        stock['qty']-=inbound['qty']
        tables['inventory'].append(dict(stock,id='STK-IN-'+inbound['id'],qty=inbound['qty'],reserved=0,warehouse=inbound['warehouse'],bin=inbound['bin'],batch=inbound['batch']))
rows('suppliers',[dict(id=f'SUP-{i+1:04}',name=n,category=['电子元件','显示器','输入设备','包装材料','物流运输','设备备件'][i],contact=people[i],rating=['A级','A级','B级','A级','B级','待评估'][i],terms='月结30天',status='合格' if i<5 else '待审核') for i,n in enumerate(suppliers)])

salescols=['id:订单编号','customer:客户','item:产品','qty:数量:number','amount:订单金额:money','delivery:交货日期','owner:业务员','status:状态:status']
page('sales-02','销售订单','sales',salescols,new='sales',native='sales_order')
page('sales-06','直发订单','sales',salescols)
page('sales-07','贸易订单','sales',salescols)
page('sales-03,finance-09','客户信用','customers',['id:客户编码','name:客户名称','terms:结算方式','limit:信用额度:money','balance:应收余额:money','owner:客户经理','status:状态:status'])
page('production-01','生产计划','plans',['id:计划编号','sales:销售订单','item:产品','qty:计划数量:number','start:计划开工','delivery:完成日期','status:状态:status'])
page('production-10','生产工单','works',['id:工单编号','sales:销售订单','item:产品','qty:计划数量:number','completed:已报工:number','station:生产线','delivery:计划完成','status:状态:status'],native='work_order')
page('production-02','生产报工','works',['id:工单编号','item:产品','station:生产线','qty:计划数量:number','completed:已报工:number','progress:完成进度:progress','owner:班组长','status:状态:status'],native='work_order')
page('production-03,warehouse-02','领料单','requests',['id:领料单号','work:生产工单','item:生产产品','qty:套料数量:number','warehouse:发料仓库','station:领用工位','status:状态:status'])
page('production-05','完工报工单','reports',['id:报工单号','work:生产工单','item:产品','qty:报工数量:number','station:生产线','hours:实际工时:number','owner:操作员','status:状态:status'],native='job_card')
page('warehouse-01','采购入库','inbound',['id:入库单号','reference:来源单据','item:物料','qty:入库数量:number','batch:批次','bin:目标库位','status:状态:status'],filter={'type':'采购入库'},native='stock_entry')
page('warehouse-08','成品入库','inbound',['id:入库单号','reference:来源单据','item:产品','qty:入库数量:number','batch:批次','bin:目标库位','status:状态:status'],filter={'type':'成品入库'},native='stock_entry')
page('inventory-stock','库存查询','inventory',['product:物料编码','item:物料名称','warehouse:仓库','bin:库位','batch:批次','qty:库存数量:number','reserved:已占用:number','available:可用数量:number','unit:单位','status:状态:status'])
page('warehouse-03,warehouse-06,ops-10','销售出库','shipments',['id:出库单号','sales:销售订单','customer:客户','item:产品','qty:发货数量:number','carrier:承运商','status:状态:status'],native='delivery_note')
page('finance-03','应收发票','invoices',['id:发票编号','sales:销售订单','customer:客户','amount:应收金额:money','received:已收金额:money','balance:未收金额:money','due:到期日期','status:状态:status'],native='sales_invoice')
page('sales-04','收款记录','payments',['id:收款单号','invoice:应收发票','customer:客户','amount:收款金额:money','reference:银行流水','date:收款日期','status:状态:status'],native='payment_entry')
page('procurement-02','采购订单','purchases',['id:采购单号','supplier:供应商','item:物料','qty:采购数量:number','amount:订单金额:money','delivery:到货日期','status:状态:status'],new='purchase')
page('procurement-01','供应商档案','suppliers',['id:供应商编码','name:供应商名称','category:供货类别','contact:联系人','rating:评级','terms:账期','status:状态:status'])
page('quality-01','来料检验','inspections',['id:检验单号','reference:来源单据','item:物料','qty:送检数量:number','sample:抽样数量:number','owner:检验员','status:检验状态:status'],filter={'type':'来料检验'},native='quality_inspection')
page('quality-02','首件检验','inspections',['id:检验单号','reference:生产工单','item:产品','qty:送检数量:number','sample:抽样数量:number','owner:检验员','status:检验状态:status'],filter={'type':'首件检验'},native='quality_inspection')
page('quality-03','成品检验','inspections',['id:检验单号','reference:生产工单','item:产品','qty:送检数量:number','sample:抽样数量:number','owner:检验员','status:检验状态:status'],filter={'type':'成品检验'},native='quality_inspection')
page('ops-09,govern-02','物料档案','products',['id:物料编码','name:物料名称','spec:规格型号','category:物料分类','unit:单位','price:参考单价:money','status:状态:status'])
page('ops-01','客户档案','customers',['id:客户编码','name:客户名称','contact:联系人','region:地区','terms:结算方式','owner:客户经理','status:状态:status'])
page('ops-02,ops-03,sales-05','订单履约','sales',salescols)
page('ops-06,service-04','运输单','shipments',['id:运输单号','sales:销售订单','customer:收货客户','qty:装载数量:number','carrier:承运商','tracking:运单号','status:状态:status'])

# Supporting operational registers. Each dataset has domain columns and its own records.
definitions=[
 ('procurement-03','物料需求','material_needs','MRP',['product:物料编码','item:物料名称','required:需求数量:number','stock:可用库存:number','shortage:建议采购:number'],[(p['id'],p['name'],n,stock,max(n-stock,0)) for p,n,stock in zip(tables['products'][4:],[300,160,500,600,700,1200],[190,80,260,400,430,700])],('待评审','已转采购')),
 ('engineering-02,engineering-01,production-08','物料清单','boms','BOM',['product:产品编码','item:产品名称','revision:版本','components:组件数:number','effective:生效日期'],[(p['code'],p['name'],v,n,dt) for p in products for v,n,dt in [('A.3',5,'2026-11-20'),('A.2',4,'2026-09-01')]],('已发布','已停用')),
 ('finance-06,production-06','工单成本','costs','COST',['work:工单编号','item:产品','material:材料成本:money','labor:人工成本:money','overhead:制造费用:money','total:总成本:money'],[(w['id'],w['item'],w['qty']*2900,w['qty']*180,w['qty']*120,w['qty']*3200) for w in works],('核算中','已结转')),
 ('procurement-04,warehouse-09','采购退货','purchase_returns','PR',['supplier:供应商','item:物料','qty:退货数量:number','reason:退货原因','reference:采购单'],[(suppliers[i%4],['显示器','键盘','包装箱'][i%3],[6,12,30,2,5,8][i],['外观划伤','来料规格不符','包装破损'][i%3],f'PO-261127-{i+1:02}') for i in range(6)],('待发出','待签收','已完成')),
 ('production-07,procurement-05','委外加工单','subcontracts','SUB',['supplier:加工商','item:加工物料','qty:委外数量:number','received:已收回:number','delivery:交货日期'],[(suppliers[i%3],['主机机箱','喷涂面板','定制铭牌'][i%3],100+i*20,i*10,f'2026-12-{i+1:02}') for i in range(6)],('待供料','加工中','待收货')),
 ('procurement-06','供货协同','supplier_delivery','ASN',['supplier:供应商','reference:采购单','item:物料','qty:发货数量:number','eta:预计到货'],[(suppliers[i%4],f'PO-261127-{i+1:02}',tables['products'][4+i%6]['name'],60+i*20,f'2026-11-{28+i%3:02}') for i in range(7)],('待确认','运输中','已到货')),
 ('procurement-07,finance-01','供应商对账','payables','AP',['supplier:供应商','period:对账月份','amount:应付金额:money','paid:已付金额:money','difference:差异金额:money'],[(n,'2026-11',v,paid,diff) for n,v,paid,diff in zip(suppliers,[84000,136000,19500,9000,6400,38000],[42000,0,19500,0,6400,0],[0,680,0,18,0,0])],('待核对','有差异','已确认')),
 ('warehouse-04','库存盘点','counts','IC',['warehouse:仓库','bin:库位','item:物料','book:账面数量:number','counted:实盘数量:number','difference:差异:number'],[(r['warehouse'],r['bin'],r['item'],r['qty'],r['qty']+diff,diff) for r,diff in zip(stocks[::2],[0,-2,0,1,0,-1,0,2,0,-3])],('待复核','盘点中','已完成')),
 ('warehouse-05','移库单','transfers','TR',['item:物料','qty:移库数量:number','from:来源库位','to:目标库位','reason:原因'],[(stocks[i]['item'],10+i*5,stocks[i]['bin'],f'FG-D-{i+1:02}',['库位整理','备货补位','批次集中'][i%3]) for i in range(7)],('待执行','已完成')),
 ('production-04,warehouse-07,warehouse-13','生产退料','returns','RT',['work:生产工单','item:退料物料','qty:退料数量:number','reason:退料原因','bin:接收库位'],[(w['id'],['键盘','鼠标','包装箱'][i%3],i+1,['工单结余','包装变更','余料回收'][i%3],f'RM-A-{i%3+1:02}') for i,w in enumerate(works[:6])],('待接收','待复验','已回库')),
 ('warehouse-11','库位档案','bins','BIN',['warehouse:仓库','bin:库位编号','zone:库区','capacity:容量:number','occupied:已用容量:number'],[(wh,f'{prefix}-{chr(65+i//3)}-{i%3+1:02}',zone,500,120+i*27) for wh,prefix,zone in [('成品仓','FG','成品存储区'),('原料仓','RM','原材料区')] for i in range(6)],('启用',)),
 ('warehouse-12,ops-05','货主库存','owners','OWN',['name:货主名称','warehouse:仓库','items:物料种类:number','qty:库存总量:number','fee:本月仓储费:money'],[(n,'三方仓',12+i*3,280+i*60,1800+i*360) for i,n in enumerate(customers[:6])],('正常',)),
 ('warehouse-10,service-02','客户退货','customer_returns','RMA',['customer:客户','sales:销售订单','item:产品','qty:退货数量:number','reason:退货原因'],[(sales[i]['customer'],sales[i]['id'],sales[i]['item'],i%3+1,['到货外观破损','配置核对','功能检测'][i%3]) for i in range(6)],('待收货','待检测','待退款')),
 ('quality-04,service-03','不合格品','nonconformance','NCR',['reference:检验单','item:物料','qty:不良数量:number','defect:不良项目','disposition:处置方式'],[(f'QI-261127-{i+1:02}',products[i%4]['name'],i%4+1,['外壳划伤','接口接触不良','包装受潮','标签不符'][i%4],['返工','退供','隔离待定'][i%3]) for i in range(7)],('待处置','处理中','已关闭')),
 ('quality-05,quality-07','复检单','rechecks','REI',['reference:原检验单','item:物料','qty:复检数量:number','reason:复检原因','inspector:复检员'],[(f'QI-261127-{i+1:02}',products[i%4]['name'],i+1,['返工完成','退货复验','隔离重检'][i%3],people[i%8]) for i in range(6)],('待复检','合格','不合格')),
 ('quality-06','变更验证','validations','VAL',['reference:工程变更单','item:产品','revision:验证版本','test:验证项目','result:验证结果'],[(f'ECO-2611-{i+1:03}',products[i%4]['name'],'A.4',['兼容性','耐久性','尺寸匹配'][i%3],['待检测','通过','待补测'][i%3]) for i in range(6)],('待验证','已通过','需复验')),
 ('maintenance-01,production-09','设备维修','maintenance','WO',['asset:设备编号','name:设备名称','fault:故障现象','priority:优先级','hours:停机时长:number'],[(f'EQ-{i+1:03}',n,fault,p,h) for i,(n,fault,p,h) in enumerate([('自动锁螺丝机','扭矩偏低','高',2.5),('老化测试柜','温控报警','高',1.2),('自动封箱机','胶带卡滞','中',0.5),('条码打印机','打印偏移','低',0.3),('静电测试台','探头异常','中',1.1),('空压机','压力不足','高',3)])],('待派修','维修中','待复机','已完成')),
 ('maintenance-02,finance-12,admin-01','固定资产','assets','AST',['name:资产名称','category:资产类别','location:使用地点','custodian:保管人','cost:原值:money','net:净值:money'],[(n,cat,loc,people[i%8],cost,round(cost*.72)) for i,(n,cat,loc,cost) in enumerate([('自动锁螺丝机','生产设备','装配一线',86000),('老化测试柜','检测设备','测试区',128000),('自动封箱机','生产设备','包装线',36000),('办公电脑','办公设备','行政部',4200),('条码打印机','仓储设备','成品仓',3200),('搬运叉车','仓储设备','原料仓',68000),('会议投影仪','办公设备','会议室',9600)])],('在用','在用','维修中','待处置')),
 ('sales-01','销售商机','opportunities','OPP',['customer:客户','subject:商机名称','amount:预计金额:money','probability:赢单概率:percent','closing:预计签约'],[(n,['办公设备更新','机房扩容','教育终端采购','工作站升级'][i%4],84000+i*21500,[60,80,40,90,50,70,30,60][i],f'2026-12-{i+1:02}') for i,n in enumerate(customers)],('需求沟通','方案报价','商务谈判','已赢单')),
 ('service-01,ops-07,service-05','服务工单','services','SR',['customer:客户','subject:服务事项','priority:优先级','assignee:服务人员','due:计划完成'],[(n,['现场安装','设备升级','故障排查','交货协调'][i%4],['普通','紧急'][i%2],people[i],f'2026-11-{28+i%3:02}') for i,n in enumerate(customers)],('待分配','处理中','待验收','已完成')),
 ('hr-01,hr-03','员工档案','employees','EMP',['name:姓名','department:部门','job:岗位','joined:入职日期','employment:用工类型'],[(n,['销售部','生产部','质量部','财务部','仓储部','采购部','研发部','行政部'][i],['销售经理','生产组长','质检员','会计','仓管员','采购专员','工程师','人事专员'][i],f'202{3+i%3}-0{i%8+1}-15','全职') for i,n in enumerate(people)],('在职','在职','在职','调岗中')),
 ('hr-02,finance-10','薪资台账','payroll','SAL',['name:员工','department:部门','attendance:出勤天数:number','base:基本工资:money','bonus:绩效金额:money','total:应发金额:money'],[(n,['销售部','生产部','质量部','财务部'][i%4],22,6000+i*500,1200+i*100,7200+i*600) for i,n in enumerate(people)],('待核对','已核对','待发放')),
 ('hr-04','请假与加班','leave','LV',['name:申请人','department:部门','type:申请类型','start:开始时间','hours:时长:number'],[(n,['生产部','质量部','研发部'][i%3],['年假','加班','调休'][i%3],f'2026-11-{24+i%5:02} 09:00',[8,3,4][i%3]) for i,n in enumerate(people)],('待审批','已批准','已完成')),
 ('admin-02,finance-02','费用报销','expenses','EXP',['name:报销人','department:部门','category:费用类别','amount:报销金额:money','receipts:票据张数:number'],[(n,['销售部','采购部','行政部'][i%3],['差旅费','办公费','招待费','运输费'][i%4],v,i%5+1) for i,(n,v) in enumerate(zip(people,[2680,650,1380,420,3200,860,1540,290]))],('待审批','待付款','已支付','已退回')),
 ('admin-03,admin-04','交接任务','handovers','HO',['name:交接人','type:交接类型','items:交接事项','receiver:接收人','due:截止日期'],[(n,['入职领用','岗位交接','离职归还'][i%3],['电脑及门禁卡','供应商资料与未结采购单','设备与工具清点'][i%3],people[(i+1)%8],f'2026-11-{28+i%3:02}') for i,n in enumerate(people)],('待交接','交接中','已完成')),
 ('project-01','项目台账','projects','PRJ',['name:项目名称','customer:客户','budget:项目预算:money','spent:实际支出:money','progress:完成进度:percent','due:计划完成'],[(n,customers[i],v,round(v*p/120),p,f'2026-12-{15+i:02}') for i,(n,v,p) in enumerate([('智慧办公一期',320000,65),('机房改造项目',860000,42),('教育终端部署',540000,80),('产线设备升级',220000,35),('总部网络建设',180000,95),('数据中心扩容',950000,20)])],('执行中','执行中','待验收')),
 ('project-02','项目变更','changes','CR',['project:项目','subject:变更事项','amount:变更金额:money','days:影响工期:number','applicant:申请人'],[(f'PRJ-2611-{i%6+1:03}',n,v,days,people[i]) for i,(n,v,days) in enumerate([('增加终端数量',42000,3),('机柜规格升级',18000,2),('安装地点调整',6500,1),('追加网络节点',12000,2),('验收批次拆分',0,0),('更换设备型号',26000,5)])],('待审批','已批准','已实施')),
 ('project-03,finance-08','项目计费','billing','BILL',['project:项目','stage:阶段','hours:确认工时:number','amount:可计费金额:money','invoice:开票状态'],[(f'PRJ-2611-{i+1:03}',['首付款','阶段验收','尾款'][i%3],80+i*12,24000+i*6000,['待开票','已开票'][i%2]) for i in range(6)],('待确认','已确认')),
 ('finance-04','会计凭证','journals','GL',['subject:摘要','debit:借方金额:money','credit:贷方金额:money','account:科目','source:来源单据'],[(n,v,v,a,ref) for n,v,a,ref in [('销售收入确认',50400,'主营业务收入','SINV-261127-01'),('材料采购入账',84000,'原材料','PO-261127-01'),('客户回款',20000,'银行存款','PAY-261127-02'),('制造费用分摊',12500,'制造费用','COST-2611-001'),('仓储费用确认',6800,'销售费用','EXP-2611-004'),('薪资计提',75600,'应付职工薪酬','SAL-2611-001')]],('待审核','已记账')),
 ('finance-05','银行流水','bank','BNK',['account:银行账户','subject:摘要','income:收入:money','expense:支出:money','balance:余额:money','reference:业务单据'],[('招商银行 · 0086',n,i,e,b,r) for n,i,e,b,r in [('明远科技货款',50400,0,384600,'PAY-261127-01'),('供应商货款',0,42000,342600,'AP-2611-001'),('工作站项目回款',20000,0,362600,'PAY-261127-02'),('物流费用',0,6400,356200,'EXP-2611-004'),('客户预付款',50000,0,406200,'PAY-261127-04'),('银行手续费',0,35,406165,'未匹配')]],('已匹配','已匹配','待认领')),
 ('finance-07,ops-04','渠道结算','settlements','STL',['channel:渠道','period:结算周期','gross:交易金额:money','fee:渠道费用:money','net:应结金额:money'],[(n,'2026-11',v,round(v*.03),round(v*.97)) for n,v in [('企业商城',168000),('经销商华东',246000),('经销商华南',138000),('门店直营',84000),('项目销售',320000),('大客户采购',560000)]],('待核对','待结算','已结算')),
 ('finance-11,govern-01','经营预算','budgets','BUD',['department:责任部门','item:预算项目','budget:年度预算:money','actual:累计实际:money','remaining:剩余额度:money'],[(dep,n,b,a,b-a) for dep,n,b,a in [('销售部','市场推广',360000,268000),('生产部','设备维护',180000,123600),('研发部','研发材料',420000,320000),('行政部','办公费用',120000,86500),('采购部','运输费用',240000,187000),('人事部','培训费用',80000,45000)]],('执行中',)),
 ('govern-03','期间结账','periods','PER',['period:会计期间','vouchers:凭证数量:number','receivables:应收余额:money','payables:应付余额:money','inventory:存货金额:money'],[(f'2026-{m:02}',182+m*8,120000+m*3000,80000+m*2000,360000+m*10000) for m in range(6,12)],('已关闭','已关闭','已关闭','已关闭','已关闭','结账中')),
 ('ops-08','门店销售','retail','POS',['store:门店','product:商品','qty:数量:number','amount:实收金额:money','method:支付方式'],[(['上海直营店','苏州体验店'][i%2],products[i%4]['name'],i%3+1,products[i%4]['price']*(i%3+1),['微信支付','银行卡','支付宝'][i%3]) for i in range(12)],('已完成','已完成','待交班')),
]
for ids,title,key,prefix,columns,values,statuses in definitions:
    c=simple(key,prefix,columns,values,statuses)
    page(ids,title,key,c)

# Use concise, task-specific labels when multiple pages share a business register.
labels={'sales-06':'直发订单','sales-07':'贸易订单','finance-09':'信用审核','warehouse-06':'拣货波次','ops-10':'订单配货','procurement-05':'委外协同','production-06':'物料平衡','engineering-02':'计划用料版本','production-08':'工艺版本','warehouse-13':'外协供料','quality-07':'退件复验','service-03':'客诉追溯','production-09':'停机记录','finance-12':'资产折旧','admin-01':'资产领用','ops-07':'服务任务','service-05':'交付异常','hr-03':'人事异动','finance-10':'薪资发放','finance-02':'借款与报销','admin-04':'离职交接','finance-08':'项目应收','finance-07':'平台结算','govern-01':'经营预算','govern-02':'基础资料','ops-03':'发货分配','sales-05':'分批履约','service-04':'签收回单'}
for key,title in labels.items():pages[key]['title']=title
missing=[x['id'] for x in source['features'] if x['id'] not in pages]
if missing:raise ValueError('Unmapped business pages: '+','.join(missing))
groups=[dict(system=m['system'],id=m['id'],title=m['title'],pages=m['features'][:]) for m in source['system_modules']]
next(g for g in groups if g['system']=='wms' and g['id']=='inventory')['pages'].insert(0,'inventory-stock')
for g in groups:
    for pid in g['pages']:pages[pid].update(system=g['system'],group=g['id'])
data=dict(version=1,company='示例制造有限公司',asOf='2026-11-27',systems=source['systems'],groups=groups,pages=pages,tables=tables,products=products,customers=customers,people=people,bom={'FG-PC01':{'SA-HOST01':1,'RM-MON01':1,'RM-KEY01':1,'RM-MOU01':1,'RM-PACK01':1},'FG-PC02':{'SA-HOST02':1,'RM-MON01':1,'RM-KEY01':1,'RM-MOU01':1,'RM-PACK01':1},'FG-MON24':{'RM-MON01':1,'RM-PACK01':1},'FG-KIT01':{'RM-KEY01':1,'RM-MOU01':1,'RM-PACK01':1}})
(ROOT/'assets/workspace-data.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
print(json.dumps({'pages':len(pages),'tables':len(tables),'records':sum(map(len,tables.values()))},ensure_ascii=False))
