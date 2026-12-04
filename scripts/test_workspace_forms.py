"""Exercise actual entry and approval controls in the offline workspace."""
import argparse,hashlib,json,time,xml.etree.ElementTree as ET
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser();p.add_argument('--out',required=True);args=p.parse_args()
OUT=Path(args.out);OUT.mkdir(parents=True,exist_ok=True)
HTML=ROOT/'assets/企业业务流程模板.html';results=[];errors=[];started=time.monotonic()
def passed(name):results.append({'name':name,'status':'passed'})
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless=True)
    ctx=browser.new_context(viewport={'width':1440,'height':1000},locale='zh-CN',timezone_id='Asia/Shanghai')
    page=ctx.new_page();page.set_default_timeout(7000);page.on('pageerror',lambda e:errors.append(str(e)))
    def choose(name,value):
        page.locator('#'+name+'-trigger').click();page.locator('#'+name+'-list').get_by_role('option',name=value,exact=True).click()
    def nav(system,pid):
        page.locator('#system-'+system).click()
        if page.viewport_size['width']<768:page.locator('[data-ui=menu]').click()
        page.locator('#page-'+pid).click()
    def search(record):page.locator('#record-search').fill(record)
    def row_action(record):page.locator(f'[data-record="{record}"] [data-row-action]').click()
    def submit():page.locator('#business-form button.primary[type=submit]').click()
    def review(opinion='核对合同及业务资料，同意',decision='通过'):
        choose('field-decision',decision);page.locator('#field-opinion').fill(opinion);submit()
    def open_row(record):page.locator(f'[data-open-record="{record}"]').click()
    def latest(table):return page.evaluate('(table)=>businessWorkspace.store.all(table)[0]',table)
    try:
        page.goto(HTML.as_uri())
        search('SO-261127-01');row_action('SO-261127-01')
        expect(page.locator('h1')).to_have_text('审核销售订单')
        submit();expect(page.locator('#field-opinion')).to_have_attribute('aria-invalid','true')
        review('请补充最终收货地址','退回修改')
        expect(page.locator('.record-detail')).to_contain_text('请补充最终收货地址')
        page.locator('.record-detail [data-action=edit]').click()
        page.locator('#field-address').fill('上海市浦东新区张江路 28 号三楼')
        page.reload();expect(page.locator('#field-address')).to_have_value('上海市浦东新区张江路 28 号三楼')
        page.locator('[data-submit-mode=submit]').click();expect(page.locator('.record-detail')).to_contain_text('待审核')
        page.locator('.record-detail [data-action=review]').click();review()
        expect(page.locator('.record-detail')).to_contain_text('已确认');page.reload()
        expect(page.locator('.history')).to_contain_text('退回修改');expect(page.locator('.history')).to_contain_text('审批通过')
        passed('行内审核入口、意见必填、退回修改、草稿恢复和重提通过')
        nav('erp','procurement-02');search('PO-261127-01');row_action('PO-261127-01');review()
        expect(page.locator('.record-detail')).to_contain_text('待财务复核')
        page.locator('.record-detail [data-action=review]').click();expect(page.locator('#field-reviewer-trigger')).to_contain_text('徐静');review('采购预算核对无误')
        page.locator('.record-detail [data-action=arrival]').click()
        page.locator('#field-qty').fill('121');submit();expect(page.locator('#form-error')).to_contain_text('未收数量')
        page.locator('#field-qty').fill('12');page.locator('#field-rejected').fill('1');page.locator('#field-batch').fill('UI-RECEIPT-01');submit()
        expect(page.locator('.record-detail')).to_contain_text('部分收货')
        inbound=latest('inbound');page.locator(f'[data-link-record="{inbound["id"]}"]').click()
        page.locator('.record-detail [data-action=shelve]').click();submit()
        nav('wms','inventory-stock');search('UI-RECEIPT-01');expect(page.locator('.data-row')).to_contain_text('12')
        passed('采购两级审批、超收拦截、部分收货、上架和库存回查')
        nav('wms','warehouse-04');page.locator('[data-ui=new]').click()
        page.locator('#field-counted').fill('25');page.locator('#field-reason').fill('仓库复盘发现一台未登记')
        expect(page.locator('#flow-live-facts')).to_contain_text('盘点差异')
        submit();count=latest('counts');expect(page.locator('.record-detail')).to_contain_text('待复核')
        page.locator('.record-detail [data-action=review]').click();review('实盘复核通过')
        expect(page.locator('.record-detail')).to_contain_text('已完成')
        assert page.evaluate('(id)=>businessWorkspace.store.get("inventory",id).qty',count['stock'])==25
        passed('填写盘点、差异预览、复核生效及库存关联')
        nav('oa','admin-02');page.locator('[data-ui=new]').click();page.locator('#field-amount').fill('6500.25');page.locator('#field-reason').fill('项目出差交通住宿费用')
        submit();expense=latest('expenses');page.locator('.record-detail [data-action=review]').click()
        page.locator('#field-approvedAmount').fill('7000');page.locator('#field-opinion').fill('核对票据');submit();expect(page.locator('#form-error')).to_contain_text('不能超过')
        page.locator('#field-approvedAmount').fill('6400.25');submit()
        page.locator('.record-detail [data-action=review]').click();page.locator('#field-opinion').fill('票据齐全，财务复核通过');submit()
        expect(page.locator('.record-detail')).to_contain_text('6,400.25')
        page.locator('.record-detail [data-action=pay]').click();page.locator('#field-reference').fill('UI-EXP-PAY-001');submit()
        expect(page.locator('.record-detail')).to_contain_text('已支付');page.reload();expect(page.locator('.record-detail')).to_contain_text('UI-EXP-PAY-001')
        passed('报销填写、超额核准拦截、财务复核、付款及回读')
        nav('crm','sales-01');row_action('OPP-2611-001');page.locator('#field-notes').fill('客户已确认交付范围，进入商务谈判');choose('field-stage','商务谈判');submit()
        expect(page.locator('.record-detail')).to_contain_text('商务谈判')
        nav('eam','maintenance-01');row_action('WO-2611-001');page.locator('#field-notes').fill('检查扭矩传感器');submit()
        page.locator('.record-detail [data-action=repair]').click();page.locator('#field-notes').fill('更换扭矩传感器并校准');submit()
        page.locator('.record-detail [data-action=restore]').click();page.locator('#field-notes').fill('连续运行十次，扭矩正常');submit();expect(page.locator('.record-detail')).to_contain_text('已完成')
        passed('CRM 跟进、维修派工、维修登记及复机验收')
        # Every declared creation form is reachable, prefilled, cancelable, and fits narrow viewports.
        pages=page.evaluate('businessWorkspace.config.pages')
        targets=page.evaluate('''()=>Object.entries(businessWorkspace.config.pages).filter(([id,p])=>p.new||businessWorkspace.store.flow.definition(p.table)?.page===id).map(([id,p])=>({id,system:p.system,table:p.table}))''')
        for width in [1440,768,390,320]:
            page.set_viewport_size({'width':width,'height':900})
            for target in targets:
                nav(target['system'],target['id']);page.locator('[data-ui=new]').click();expect(page.locator('#business-form')).to_be_visible()
                assert page.locator('#business-form input,#business-form select,#business-form textarea').count()>0,target
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,target)
                page.locator('#business-form button.primary[type=submit]').scroll_into_view_if_needed()
                assert page.locator('#business-form button.primary[type=submit]').is_visible()
                page.locator('[data-ui=cancel-form]').first.click()
        passed(f'{len(targets)} 个新建表单在 4 档宽度可填写、可返回且无页面溢出')
        page.set_viewport_size({'width':1440,'height':1000})
        for target in targets:
            nav(target['system'],target['id']);before=page.evaluate('(t)=>businessWorkspace.store.all(t).length',target['table'])
            page.locator('[data-ui=new]').click()
            draft=page.locator('[data-submit-mode=draft]')
            if draft.count():draft.click()
            elif target['table'] in ['sales','purchases']:page.get_by_role('button',name='保存草稿',exact=True).click()
            else:submit()
            expect(page.locator('#business-form')).to_have_count(0)
            assert page.evaluate('(t)=>businessWorkspace.store.all(t).length',target['table'])==before+1,target
            assert page.locator('.record-detail').is_visible(),target
        passed('25 个新建表单默认值实际保存并回读同一新记录')
        for width in [1440,390,320]:
            page.set_viewport_size({'width':width,'height':900});nav('erp','sales-02');search('SO-261127-09');row_action('SO-261127-09')
            page.locator('#field-opinion').fill('合同数量、交期及客户信用已核对，同意履约')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.screenshot(path=OUT/f'approval-{width}.png',full_page=False)
            page.locator('[data-ui=cancel-form]').first.click()
        page.set_viewport_size({'width':1440,'height':1000});nav('oa','admin-02');page.locator('[data-ui=new]').click();page.screenshot(path=OUT/'expense-entry.png')
        page.locator('[data-ui=cancel-form]').first.click();nav('erp','sales-02');page.locator('[data-ui=clear-filters]').click() if page.locator('[data-ui=clear-filters]').is_visible() else None
        page.screenshot(path=OUT/'erp-actions.png')
        assert not errors,errors;passed('审批页与填写页截图、零脚本错误')
    except Exception as exc:
        results.append({'name':'failure','status':'failed','error':str(exc)});page.screenshot(path=OUT/'failure.png');raise
    finally:
        report={'html_sha256':hashlib.sha256(HTML.read_bytes()).hexdigest(),'results':results,'errors':errors,'duration':time.monotonic()-started,'browser':'Edge isolated repository automation'}
        (OUT/'forms-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
        suite=ET.Element('testsuite',name='workspace-entry-approval',tests=str(len(results)),failures=str(sum(r['status']=='failed' for r in results)))
        for r in results:
            case=ET.SubElement(suite,'testcase',name=r['name'])
            if r['status']=='failed':ET.SubElement(case,'failure',message=r['error'])
        ET.ElementTree(suite).write(OUT/'forms-junit.xml',encoding='utf-8',xml_declaration=True);browser.close()
print(json.dumps({'ok':True,'groups':len(results)},ensure_ascii=False))
