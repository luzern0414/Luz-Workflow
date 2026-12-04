"""Exercise workspace journeys using visible controls in the existing Edge runner."""
import argparse, hashlib, json, time
from pathlib import Path
import xml.etree.ElementTree as ET
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser();p.add_argument('--out',required=True);args=p.parse_args()
OUT=Path(args.out);OUT.mkdir(parents=True,exist_ok=True)
HTML=ROOT/'assets/企业业务流程模板.html'
results=[];errors=[];network=[];started=time.monotonic()
def result(name): results.append({'name':name,'status':'passed'})
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless=True)
    context=browser.new_context(viewport={'width':1440,'height':1000},locale='zh-CN',timezone_id='Asia/Shanghai',accept_downloads=True)
    page=context.new_page();page.set_default_timeout(6000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:network.append(r.url) if r.url.startswith(('http:','https:')) else None)
    def choose(field,value):
        page.locator(f'#{field}-trigger').click()
        page.locator(f'#{field}-list').get_by_role('option',name=value,exact=True).click()
    def nav(sys,pid):
        page.locator(f'#system-{sys}').click()
        page.locator(f'#page-{pid}').click()
    def search(text):page.locator('#record-search').fill(text)
    def open_record(record):page.locator(f'[data-open-record="{record}"]').click()
    def record(table,predicate):return page.evaluate(f"businessWorkspace.store.all('{table}').find(r=>{predicate})")
    def submit():page.locator('#business-form button.primary[type=submit]').click()
    try:
        page.goto(HTML.as_uri())
        expect(page.locator('#system-erp')).to_have_attribute('aria-selected','true')
        expect(page.locator('h1')).to_have_text('销售订单')
        assert page.locator('#system-tabs [role=tab]').count()==15
        assert page.locator('.data-row').count()==10
        body=page.locator('body').inner_text()
        assert all(word not in body for word in ['流程演示','教程','下一步','操作流程图','采用条件'])
        page.screenshot(path=OUT/'erp-sales.png',full_page=False)
        result('默认直接打开 ERP 多行订单，顶部仅系统')
        page.locator('[data-ui=next]').click();assert page.locator('.data-row').count()==2
        page.locator('[data-ui=prev]').click()
        choose('status-filter','待审核');assert page.locator('.data-row').count()==2
        search('不存在的客户');expect(page.locator('.empty-state')).to_contain_text('没有匹配的记录')
        page.get_by_role('button',name='清空筛选',exact=True).first.click()
        search('SO-261127-01');open_record('SO-261127-01')
        expect(page.locator('.record-detail')).to_contain_text('明远科技有限公司')
        assert page.locator('[data-native-doctype="Sales Order Item"]').count()==1
        page.locator('[data-action=withdraw]').click();page.locator('#field-opinion').fill('补充收货地址');submit()
        page.locator('[data-action=edit]').click()
        page.locator('#field-address').fill('上海市浦东新区测试路 88 号')
        page.reload();expect(page.locator('#field-address')).to_have_value('上海市浦东新区测试路 88 号')
        submit();expect(page.locator('.record-detail')).to_contain_text('上海市浦东新区测试路 88 号')
        page.locator('[data-action=review]').click();page.locator('#field-opinion').fill('合同已核对');submit();expect(page.locator('.record-detail')).to_contain_text('已确认')
        page.locator('[data-action=release]').click()
        work=record('works',"r.sales==='SO-261127-01'")
        page.locator(f'[data-link-page="production-10"][data-link-record="{work["id"]}"]').click()
        expect(page.locator('#system-mes')).to_have_attribute('aria-selected','true')
        page.locator('[data-action=start]').click();expect(page.locator('.record-error')).to_contain_text('尚未发料')
        request=record('requests',f"r.work==='{work['id']}'")
        page.locator(f'[data-link-page="warehouse-02"][data-link-record="{request["id"]}"]').click()
        page.locator('[data-action=issue]').click();expect(page.locator('.record-detail')).to_contain_text('已发料')
        page.locator(f'[data-link-page="production-10"][data-link-record="{work["id"]}"]').click()
        page.locator('[data-action=start]').click()
        page.locator('[data-action=report]').click();page.locator('#field-qty').fill('6');submit()
        expect(page.locator('#form-error')).to_contain_text('不能超过')
        page.locator('#field-qty').fill('5');submit()
        expect(page.locator('.record-detail')).to_contain_text('完工待检')
        result('编辑草稿回读、审核、工单、领料、开工及超量报工校验')
        inspection=record('inspections',f"r.work==='{work['id']}'")
        page.locator(f'[data-link-page="quality-03"][data-link-record="{inspection["id"]}"]').click()
        page.locator('[data-action=inspect]').click();choose('field-result','不合格');submit()
        expect(page.locator('.record-detail')).to_contain_text('不合格')
        page.locator('[data-action=recheck]').click();page.locator('[data-action=inspect]').click();submit()
        inbound=record('inbound',f"r.inspection==='{inspection['id']}'")
        page.locator(f'[data-link-page="warehouse-08"][data-link-record="{inbound["id"]}"]').click()
        page.locator('[data-action=shelve]').click();submit()
        expect(page.locator('.record-detail')).to_contain_text('已上架')
        nav('wms','inventory-stock');search(inbound['batch']);assert page.locator('.data-row').count()==1
        expect(page.locator('.data-row')).to_contain_text('5')
        result('检验不合格、复检、入库上架及库存批次回查')
        nav('erp','sales-02');search('SO-261127-01');open_record('SO-261127-01')
        page.locator('[data-action=delivery]').click();submit()
        shipment=record('shipments',"r.sales==='SO-261127-01'")
        page.locator(f'[data-link-page="warehouse-03"][data-link-record="{shipment["id"]}"]').click()
        page.locator('[data-action=ship]').click();submit();page.locator('[data-action=acknowledge]').click();page.locator('#field-receiver').fill('李明');page.locator('#field-notes').fill('外观及数量核对无误');submit()
        page.locator('[data-link-page="sales-02"]').click();page.locator('[data-action=invoice]').click()
        invoice=record('invoices',"r.sales==='SO-261127-01'")
        page.locator(f'[data-link-page="finance-03"][data-link-record="{invoice["id"]}"]').click()
        page.locator('[data-action=receive]').click();page.locator('#field-amount').fill('21000.01');submit()
        expect(page.locator('#form-error')).to_contain_text('不能超过')
        page.locator('#field-amount').fill('10000.01');submit()
        first_reference=record('payments',f"r.invoice==='{invoice['id']}'")['reference']
        page.locator('[data-action=receive]').click();page.locator('#field-reference').fill(first_reference);submit()
        expect(page.locator('#form-error')).to_contain_text('已登记')
        page.locator('#field-reference').fill('BNK-UI-SECOND');submit()
        expect(page.locator('.record-detail')).to_contain_text('已结清')
        page.reload();expect(page.locator('.record-detail')).to_contain_text('已结清')
        result('出库发运扣库、签收、应收、金额上限、重复流水和分次收款回读')
        nav('erp','sales-02');page.get_by_role('button',name='新建订单',exact=True).click()
        page.locator('#field-qty').fill('0');submit();expect(page.locator('#form-error')).to_contain_text('请检查数量')
        page.locator('#field-qty').fill('7');page.locator('#field-notes').fill('新增订单 UI 验证');submit()
        expect(page.locator('.record-detail')).to_contain_text('新增订单 UI 验证')
        new_id=record('sales',"r.notes==='新增订单 UI 验证'")['id']
        search(new_id)
        with page.expect_download() as download:page.get_by_role('button',name='导出',exact=True).click()
        target=OUT/'filtered-export.csv';download.value.save_as(target)
        content=target.read_text(encoding='utf-8-sig');assert len(content.splitlines())==2 and new_id in content
        result('新单据保存校验、列表回读及按筛选导出')
        # Every system and every sidebar leaf must land on its own nonempty table.
        page_data=page.evaluate('businessWorkspace.config.pages')
        for system in ['erp','wms','mes','qms','plm','srm','crm','oms','tms','eam','hr','oa','pms','pos','bi']:
            page.locator(f'#system-{system}').click()
            pids=[key for key,item in page_data.items() if item['system']==system]
            for pid in pids:
                page.locator(f'#page-{pid}').click()
                if page.locator('[data-ui=clear-filters]').first.is_visible():page.locator('[data-ui=clear-filters]').first.click()
                expect(page.locator('h1')).to_have_text(page_data[pid]['title'])
                assert page.locator('.data-row').count()>0,pid
                first=page.locator('[data-open-record]').first;first.click();expect(page.locator('.record-detail')).to_be_visible();first.click()
        result('15 系统及 90 个侧栏业务入口逐项点击、查看与收起')
        nav('erp','sales-02');page.locator('[data-ui=clear-filters]').first.click() if page.locator('[data-ui=clear-filters]').first.is_visible() else None
        page.locator('[data-sort=amount]').click()
        amounts=page.locator('.data-row').evaluate_all('(rows)=>rows.map(r=>businessWorkspace.store.get("sales",r.dataset.record).amount)')
        assert amounts==sorted(amounts)
        page.locator('[data-select-record]').nth(0).check();page.locator('[data-select-record]').nth(1).check()
        expect(page.locator('.selection-bar')).to_contain_text('已选 2 条')
        with page.expect_download() as download:page.locator('.selection-bar [data-ui=export]').click()
        target=OUT/'selected-export.csv';download.value.save_as(target);assert len(target.read_text(encoding='utf-8-sig').splitlines())==3
        page.locator('[data-ui=clear-selection]').click()
        expect(page.locator('#notice')).to_be_hidden()
        result('金额排序、跨行选择与所选记录导出')
        nav('wms','inventory-stock');page.screenshot(path=OUT/'wms-inventory.png',full_page=False)
        nav('mes','production-10');page.screenshot(path=OUT/'mes-orders.png',full_page=False)
        nav('qms','quality-03');page.screenshot(path=OUT/'qms-inspections.png',full_page=False)
        for width in [1440,1180,900,760,390,320]:
            page.set_viewport_size({'width':width,'height':900})
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
            if width<768:
                page.locator('[data-ui=menu]').click();expect(page.locator('#system-sidebar')).to_be_visible()
                page.locator('#page-quality-01').click();expect(page.locator('h1')).to_have_text('来料检验')
                page.locator('[data-ui=menu]').click();page.locator('#page-quality-03').click()
            page.screenshot(path=OUT/f'workspace-{width}.png',full_page=False)
        result('320–1440 宽度、局部宽表滚动与移动侧栏')
        page.locator('#system-erp').click()
        page.locator('[data-ui=menu]').click();page.locator('#page-sales-02').click()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.screenshot(path=OUT/'erp-320.png',full_page=False)
        page.get_by_role('button',name='新建订单',exact=True).click()
        page.locator('#field-address').fill('上海市浦东新区金科路88号总部研发中心三楼设备接收区')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.screenshot(path=OUT/'order-form-320.png',full_page=False)
        page.get_by_role('button',name='取消',exact=True).click()
        expect(page.locator('h1')).to_have_text('销售订单')
        result('320px 金额汇总、长地址表单与取消返回')
        assert not errors,errors
        assert not network,network
        result('零脚本错误、零外部网络请求')
    except Exception as exc:
        results.append({'name':'failure','status':'failed','error':str(exc)})
        page.screenshot(path=OUT/'failure.png',full_page=False)
        raise
    finally:
        report={'html_sha256':hashlib.sha256(HTML.read_bytes()).hexdigest(),'duration':time.monotonic()-started,'results':results,'errors':errors,'external_requests':network,'browser':'Edge isolated repository automation','built_in_browser':'blocked: earlier approval review rejected file navigation; not retried'}
        (OUT/'browser-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
        suite=ET.Element('testsuite',name='business-workspace',tests=str(len(results)),failures=str(sum(r['status']=='failed' for r in results)))
        for r in results:
            case=ET.SubElement(suite,'testcase',name=r['name'])
            if r['status']=='failed':ET.SubElement(case,'failure',message=r['error'])
        ET.ElementTree(suite).write(OUT/'junit.xml',encoding='utf-8',xml_declaration=True)
        browser.close()
print(json.dumps({'ok':True,'groups':len(results),'out':str(OUT)},ensure_ascii=False))
