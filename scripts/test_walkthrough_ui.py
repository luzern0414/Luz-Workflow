"""Exercise the prefilled single-page order through visible Edge controls."""
import argparse, hashlib, json, time
import xml.etree.ElementTree as ET
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser()
p.add_argument('--out',required=True)
OUT=Path(p.parse_args().out)
OUT.mkdir(parents=True,exist_ok=True)
HTML=ROOT/'assets/企业业务流程模板.html'
results=[]
started=time.monotonic()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless=True)
    context=browser.new_context(viewport={'width':1440,'height':1000},accept_downloads=True,locale='zh-CN',timezone_id='Asia/Shanghai')
    page=context.new_page()
    page.set_default_timeout(6000)
    errors=[]
    network=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:network.append(r.url) if r.url.startswith(('http:','https:')) else None)
    page.goto(HTML.as_uri())
    expect(page.locator('#top-guide')).to_have_attribute('aria-selected','true')
    expect(page.locator('#guide-step-title')).to_have_text('填写销售订单')
    expect(page.locator('#guide-form [name=customer]')).to_have_value('示例科技有限公司')
    expect(page.locator('#guide-form [name=unit_price]')).to_have_value('4200')
    expect(page.locator('[data-order-phase]')).to_have_count(5)
    assert page.locator('[data-guide-fill],[data-guide-next],[data-guide-pause]').count()==0
    assert len(page.locator('#erp-form-schema').evaluate('(e)=>Object.keys(JSON.parse(e.textContent).forms)'))==17
    expect(page.locator('#guide-form')).to_contain_text('FG-PC01')
    page.screenshot(path=OUT/'desktop-order.png',full_page=False)

    def run():return page.evaluate("JSON.parse(localStorage.getItem('luz-workflow-training-v1')).runs.order")
    def perform(title,overrides=None):
        expect(page.locator('#guide-step-title')).to_have_text(title)
        for key,value in (overrides or {}).items():
            field=page.locator(f'#guide-form [name="{key}"]')
            if field.evaluate('(el)=>el.tagName')=='SELECT':field.select_option(str(value))
            else:field.fill(str(value))
        page.locator('#guide-form button[type=submit]').click()
        if page.locator('#guide-error').count():expect(page.locator('#guide-error')).to_have_text('')
        expect(page.locator('#guide-result-title')).to_be_visible()
    def open_ledger():
        if page.locator('#order-ledger').get_attribute('open') is None:page.locator('#order-ledger > summary').click()
    def reset_menu():page.locator('.order-more > summary').click()
    def enter_system_record(key,tab):
        open_ledger()
        choice=page.locator(f'[data-guide-expand="{key}"]')
        if choice.get_attribute('aria-expanded')=='false':choice.click()
        page.locator(f'#guide-row-{key} [data-guide-system]').click()
        expect(page.locator('#top-'+tab)).to_have_attribute('aria-selected','true')
        expect(page.locator('#training-record-detail #guide-form')).to_be_visible()

    page.locator('[data-order-phase="2"] > summary').click()
    page.locator('[data-order-step=first] > summary').click()
    expect(page.locator('#preview-first-inspector')).to_have_value('李质检')
    expect(page.locator('#preview-first-inspector')).to_be_disabled()
    assert run()['revision']==0
    page.locator('[data-order-phase="2"] > summary').click()
    results.append('native-schemas-prefilled-single-page-readonly-preview')
    page.locator('#guide-form [name=customer]').fill('')
    page.locator('#guide-form button[type=submit]').click()
    assert run()['revision']==0
    page.locator('#guide-form [name=customer]').fill('草稿客户')
    page.locator('#guide-form [name=unit_price]').fill('4300')
    expect(page.locator('[data-order-total]')).to_have_text('¥21,500.00')
    expect(page.locator('#guide-form .native-grid')).to_contain_text('¥21,500.00')
    page.reload()
    expect(page.locator('#guide-form [name=customer]')).to_have_value('草稿客户')
    expect(page.locator('#guide-form [name=unit_price]')).to_have_value('4300')
    reset_menu()
    page.locator('[data-guide-reset]').click()
    page.locator('[data-guide-reset-cancel]').click()
    expect(page.locator('#guide-form [name=customer]')).to_have_value('草稿客户')
    results.append('required-fields-live-total-draft-reload-reset-cancel')
    open_ledger()
    page.locator('[data-guide-expand=sales]').click()
    page.locator('#guide-row-sales [data-guide-system]').click()
    expect(page.locator('#top-erp')).to_have_attribute('aria-selected','true')
    expect(page.locator('#training-record-detail #guide-form [name=customer]')).to_have_value('草稿客户')
    perform('填写销售订单',{'customer':'中文演示客户','unit_price':'4200'})
    expect(page.locator('#training-record-detail')).to_contain_text('中文演示客户')
    page.locator('#top-guide').click()
    expect(page.locator('#guide-step-title')).to_have_text('下达生产计划')
    assert run()['revision']==1
    results.append('erp-tab-native-form-shared-record-one-submit')
    for title in ['下达生产计划','接单并派工','申请工单用料']:perform(title)
    enter_system_record('issue','wms')
    perform('拣配并确认发料')
    page.locator('#top-guide').click()
    for title in ['签收工位物料','登记工序开工']:perform(title)
    enter_system_record('first','qms')
    perform('登记首件检验',{'verdict':'hold','note':'外观划痕，返工后复检'})
    expect(page.locator('.order-receipt')).to_contain_text('不合格结果已保留')
    expect(page.locator('#guide-step-title')).to_have_text('首件复检')
    perform('首件复检')
    page.locator('#top-guide').click()
    enter_system_record('execution','mes')
    perform('登记生产报工',{'qty':'2','minutes':'30'})
    page.locator('#top-guide').click()
    results.append('wms-qms-mes-tabs-native-forms-shared-draft-and-state')
    perform('提交本批完工交检',{'qty':'2'})
    perform('登记成品终检',{'verdict':'hold','note':'包装破损，换包装后复检'})
    page.screenshot(path=OUT/'desktop-quality-hold.png',full_page=False)
    perform('成品批次复检')
    perform('确认本批实收')
    perform('确认成品上架')
    perform('登记本次发运',{'qty':'1'})
    perform('登记本次发运',{'qty':'1'})
    perform('登记客户签收',{'qty':'1'})
    perform('登记客户签收',{'qty':'1'})
    assert run()['shipped']==2 and len(run()['receipts'])==2
    results.append('quality-hold-recheck-partial-production-delivery')
    for title in ['登记生产报工','提交本批完工交检','登记成品终检','确认本批实收','确认成品上架','登记本次发运','登记客户签收','核对并结转工单成本','确认销售应收']:perform(title)
    perform('登记收款并核销',{'amount':'10000','bank_reference':'BANK-PART-01'})
    expect(page.locator('#guide-form [name=amount]')).to_have_value('11000')
    page.locator('#guide-form [name=bank_reference]').fill('BANK-PART-01')
    page.locator('#guide-form button[type=submit]').click()
    expect(page.locator('#guide-error')).to_contain_text('不能重复核销')
    assert len(run()['payments'])==1
    page.screenshot(path=OUT/'desktop-payment.png',full_page=False)
    perform('登记收款并核销',{'bank_reference':'BANK-PART-02'})
    perform('核对闭环并归档')
    expect(page.locator('.guide-finished')).to_contain_text('这笔订单已闭环归档')
    assert page.locator('#guide-form').count()==0
    page.screenshot(path=OUT/'desktop-archive.png',full_page=False)
    with page.expect_download() as info:page.locator('[data-guide-download=html]').click()
    info.value.save_as(OUT/'订单闭环归档册.html')
    archived=(OUT/'订单闭环归档册.html').read_text(encoding='utf-8')
    assert all(value in archived for value in ['中文演示客户','BANK-PART-02','包装破损','¥21,000.00'])
    with page.expect_download() as info:page.locator('[data-guide-download=json]').click()
    info.value.save_as(OUT/'archive-data.json')
    payload=json.loads((OUT/'archive-data.json').read_text(encoding='utf-8'))
    assert payload['metrics']['outstandingCents']==0 and len(payload['run']['payments'])==2
    results.append('split-payment-duplicate-guard-archive-freeze-download')
    open_ledger()
    page.locator('#guide-search').fill('不存在的单据')
    expect(page.locator('#order-ledger')).to_contain_text('没有匹配单据')
    page.locator('#guide-search').fill('')
    for key in ['sales','execution','archive']:
        choice=page.locator(f'[data-guide-expand="{key}"]')
        if choice.get_attribute('aria-expanded')=='true':choice.click()
        choice.focus()
        choice.press('Enter')
        expect(page.locator(f'#guide-row-{key}')).to_be_visible()
        choice.click()
        expect(page.locator(f'#guide-row-{key}')).to_be_hidden()
    page.locator('#order-sources > summary').click()
    expect(page.locator('#order-sources')).to_contain_text('InvenTree')
    results.append('ledger-empty-row-expansion-sources-keyboard')
    for width in [390,320]:
        page.set_viewport_size({'width':width,'height':844})
        open_ledger()
        if page.locator('[data-guide-expand=sales]').get_attribute('aria-expanded')=='false':page.locator('[data-guide-expand=sales]').click()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),f'page overflows at {width}'
        assert page.locator('#order-ledger .guide-table').first.evaluate('(e)=>e.scrollWidth>e.clientWidth')
        page.screenshot(path=OUT/f'mobile-ledger-{width}.png',full_page=False)
    reset_menu()
    page.locator('[data-guide-reset]').click()
    page.locator('[data-guide-reset-confirm]').click()
    expect(page.locator('#guide-step-title')).to_have_text('填写销售订单')
    for width in [1440,900,760,390,320]:
        page.set_viewport_size({'width':width,'height':1000 if width>760 else 844})
        page.evaluate('window.scrollTo(0,0)')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),f'order page overflows at {width}'
        page.screenshot(path=OUT/f'order-{width}.png',full_page=False)
    results.append('five-widths-local-table-scroll-reset')
    assert not errors,errors
    assert not network,network
    results.append('zero-console-errors-zero-runtime-network')
    browser.close()
report={'status':'passed','cases':results,'console_errors':errors,'external_requests':network,'artifact_sha256':hashlib.sha256(HTML.read_bytes()).hexdigest()}
(OUT/'walkthrough-ui-result.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
suite=ET.Element('testsuite',name='single-page-order',tests=str(len(results)),failures='0',errors='0',time=str(round(time.monotonic()-started,3)))
for name in results:ET.SubElement(suite,'testcase',name=name,classname='workflow.single_page')
ET.ElementTree(suite).write(OUT/'junit.xml',encoding='utf-8',xml_declaration=True)
print(json.dumps(report,ensure_ascii=False,indent=2))

