"""Verify rendered geometry and hit targets of the standalone workspace in Edge."""
import argparse
import hashlib
import json
import time
import xml.etree.ElementTree as ET
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / 'assets/企业业务流程模板.html'
parser = argparse.ArgumentParser()
parser.add_argument('--out', required=True)
args = parser.parse_args()
OUT = Path(args.out)
OUT.mkdir(parents=True, exist_ok=True)
results, observations, errors = [], [], []
started = time.monotonic()


def passed(name):
    results.append({'name': name, 'status': 'passed'})


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless=True)
    context = browser.new_context(viewport={'width': 1440, 'height': 950}, locale='zh-CN', timezone_id='Asia/Shanghai')
    page = context.new_page()
    page.set_default_timeout(6000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(HTML.as_uri())

    def geometry():
        return page.evaluate('''() => {
          const box=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}};
          return {width:innerWidth,document:document.documentElement.scrollWidth,main:box('#workspace'),table:box('.table-scroll'),detail:document.querySelector('.record-detail')?box('.record-detail'):null};
        }''')

    def same_line():
        return page.evaluate('''()=>{
          const parts=[...document.querySelectorAll('.head-actions,.search-control,.filter-field,.filter-controls>.icon:not([hidden])')].map(e=>e.getBoundingClientRect());
          return Math.max(...parts.map(r=>r.y+r.height/2))-Math.min(...parts.map(r=>r.y+r.height/2));
        }''')

    try:
        for width in [320, 360, 390, 600, 767, 768, 900, 1024, 1180, 1440]:
            page.set_viewport_size({'width': width, 'height': 900})
            page.evaluate("document.querySelector('#workspace').scrollTop=0")
            g = geometry()
            assert g['document'] <= width, g
            assert same_line() <= 1, (width, same_line())
            # All tools stay in one local scroller; reaching the last one must not move the page.
            y = page.locator('.filter-bar').bounding_box()['y']
            page.locator('[data-ui=refresh]').scroll_into_view_if_needed()
            assert abs(page.locator('.filter-bar').bounding_box()['y'] - y) < 1
            assert page.evaluate('document.documentElement.scrollWidth') <= width
            page.evaluate("document.querySelector('.filter-bar').scrollLeft=0")
            page.screenshot(path=OUT/f'workspace-{width}.png',animations="disabled")
            page.locator('[data-open-record]').first.click()
            g = geometry()
            assert g['detail']['width'] <= g['table']['width'] + 1, g
            assert g['detail']['right'] <= g['main']['right'] + 1, g
            assert g['document'] <= width, g
            # Detail remains inside the viewport even while the parent wide table is scrolled.
            page.evaluate("document.querySelector('.table-scroll').scrollLeft=240")
            g = geometry()
            assert g['detail']['x'] >= g['table']['x'] - 1, g
            assert g['detail']['right'] <= g['main']['right'] + 1, g
            page.evaluate("document.querySelector('.table-scroll').scrollLeft=0")
            observations.append(g)
            if width in [320, 390, 768, 1440]:
                page.locator('.record-detail').scroll_into_view_if_needed()
                page.screenshot(path=OUT/f'expanded-{width}.png',animations="disabled")
            page.locator('[data-open-record]').first.click()
        passed('10 个宽度：同行工具、整页无横滚、详情局部适配和横滚后仍可见')

        page.set_viewport_size({'width': 1440, 'height': 950})
        page.evaluate("document.querySelector('#workspace').scrollTop=0")
        pages = page.evaluate('businessWorkspace.config.pages')
        counts = 0
        for system in ['erp','wms','mes','qms','plm','srm','crm','oms','tms','eam','hr','oa','pms','pos','bi']:
            page.locator('#system-'+system).click()
            for pid, config in pages.items():
                if config['system'] != system:
                    continue
                page.locator('#page-'+pid).click()
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), pid
                assert same_line() <= 1, pid
                # Verify the label, counter and icon use independent aligned slots.
                nav = page.locator('#page-'+pid).evaluate('''e=>{const a=e.children[0].getBoundingClientRect(),b=e.children[1].getBoundingClientRect(),c=e.children[2].getBoundingClientRect();return {icon:a.right,label:b.x,end:b.right,count:c.x,dy:Math.abs(a.y+a.height/2-b.y-b.height/2)}}''')
                assert nav['icon'] <= nav['label']-4 and nav['end'] <= nav['count']-4 and nav['dy'] < 1, (pid,nav)
                first = page.locator('[data-open-record]').first
                first.click()
                g = geometry()
                assert g['detail']['width'] <= g['table']['width']+1, pid
                first.click()
                counts += 1
        assert counts == 90, counts
        passed('90 个业务页：入口图标、标签与计数无重叠，展开与收起边界正确')

        page.set_viewport_size({'width':390,'height':844})
        for pid, config in pages.items():
            page.locator('#system-'+config['system']).click()
            page.locator('[data-ui=menu]').click()
            page.locator('#page-'+pid).click()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),pid
            page.locator('[data-open-record]').first.click()
            g=geometry()
            assert g['detail']['x']>=g['table']['x']-1 and g['detail']['right']<=390,(pid,g)
            assert page.evaluate('''()=>[...document.querySelectorAll('.metric-number')].every(e=>{const r=e.getBoundingClientRect(),p=e.closest('.metric').getBoundingClientRect();return r.left>=p.left&&r.right<=p.right})'''),pid
        passed('90 个业务页窄屏复查：菜单实点、表格与详情边界、指标槽位')

        page.set_viewport_size({'width':1440,'height':950})
        page.locator('#system-erp').click();page.locator('#page-sales-02').click()
        original = page.locator('.data-row').evaluate_all('(rows)=>rows.map(r=>getComputedStyle(r).backgroundColor)')
        page.locator('[data-open-record]').nth(4).click()
        expanded = page.locator('.data-row').evaluate_all('(rows)=>rows.map(r=>getComputedStyle(r).backgroundColor)')
        assert original[:4] == expanded[:4] and original[5:] == expanded[5:]
        page.locator('[data-open-record]').nth(4).click()
        page.locator('[data-sort=amount]').click()
        assert page.locator('th').nth(2).evaluate('(e)=>getComputedStyle(e).fontSize') == '16px'
        assert page.locator('.data-row td').nth(2).evaluate('(e)=>getComputedStyle(e).fontSize') == '16px'
        assert page.locator('th.fixed-value').first.evaluate('(e)=>getComputedStyle(e).textAlign') == 'center'
        passed('展开不扰乱数据条纹，正文表头同字号，固定格式列对齐')

        for width,height in [(1440,950),(390,844),(320,568),(768,360)]:
            page.set_viewport_size({'width':width,'height':height})
            page.evaluate("document.querySelector('#workspace').scrollTop=0")
            for trigger in ['status-filter','owner-filter','period-filter','page-size']:
                button=page.locator('#'+trigger+'-trigger')
                button.scroll_into_view_if_needed()
                button.focus();button.press('ArrowDown')
                menu=page.locator('#'+trigger+'-list')
                expect(menu).to_be_visible()
                rect=menu.bounding_box()
                assert rect['x'] >= 7 and rect['y'] >= 3 and rect['x']+rect['width'] <= width-7 and rect['y']+rect['height'] <= height-3,(trigger,width,height,rect)
                assert rect['y'] >= page.locator('#workspace').bounding_box()['y']+3,(trigger,'popup overlaps global navigation',rect)
                assert menu.evaluate('(m)=>getComputedStyle(m).paddingTop')=='0px'
                assert menu.get_by_role('option').first.evaluate('(e)=>getComputedStyle(e).fontSize')==button.evaluate('(e)=>getComputedStyle(e).fontSize')
                menu.locator('[aria-selected=true]').evaluate("e=>e.scrollIntoView({block:'nearest'})")
                assert menu.locator('[aria-selected=true]').evaluate('(e)=>getComputedStyle(e).fontWeight')=='600'
                page.keyboard.press('End')
                active=page.locator(':focus')
                hit=active.evaluate('''e=>{const r=e.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;return e.contains(document.elementFromPoint(x,y))}''')
                assert hit,(trigger,width,height,'last option occluded')
                if width==320 and trigger=='status-filter':page.screenshot(path=OUT/'dropdown-320.png',animations="disabled")
                page.keyboard.press('Escape');expect(button).to_be_focused();expect(menu).to_be_hidden()
        passed('四种窗口及四个下拉：边缘翻转、末项可点、首尾贴边和键盘恢复')

        for width in [1440,768,390,320]:
            page.set_viewport_size({'width':width,'height':844})
            page.locator('[data-ui=new]').click()
            page.locator('#field-address').fill('上海市浦东新区金科路 88 号总部研发中心三楼设备接收区，收货前联系仓库')
            page.locator('#field-notes').fill('检验合格后交付。\n包装及序列号应与订单一致。\n到货记录在本单据回读。')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
            fields=page.locator('.form-field').evaluate_all('''nodes=>nodes.map(e=>{const r=e.getBoundingClientRect(),input=e.querySelector('input,textarea,.drop-trigger'),b=input.getBoundingClientRect();return {x:r.x,right:r.right,y:r.y,bottom:r.bottom,ix:b.x,ir:b.right}})''')
            for f in fields:
                assert f['x']>=0 and f['right']<=width and f['ix']>=f['x'] and f['ir']<=f['right']+1,(width,f)
            page.locator('#field-qty').fill('0');page.locator('button.primary[type=submit]').click()
            expect(page.locator('#form-error')).to_be_visible()
            assert page.locator('#field-qty').evaluate('(e)=>getComputedStyle(e).outlineWidth')=='2px'
            page.locator('#field-qty').fill('5')
            expect(page.locator('#form-error')).to_be_hidden()
            expect(page.locator('#field-qty')).not_to_have_attribute('aria-invalid','true')
            footer=page.locator('.form-footer');footer.scroll_into_view_if_needed()
            for control in footer.get_by_role('button').all():
                assert control.evaluate('''e=>{let r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}''')
            page.screenshot(path=OUT/f'form-{width}.png',animations="disabled")
            page.get_by_role('button',name='取消',exact=True).click()
        passed('四种宽度表单：长地址、多行备注、错误焦点和底部按钮无遮挡')

        phone=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,locale='zh-CN')
        touch=phone.new_page();touch.goto(HTML.as_uri())
        touch.locator('[data-ui=menu]').tap();expect(touch.locator('#system-sidebar')).to_be_visible()
        touch.locator('#page-procurement-02').tap();expect(touch.locator('#system-sidebar')).to_be_hidden()
        touch.locator('[data-ui=menu]').tap();touch.locator('[data-ui=close-menu]').tap();expect(touch.locator('[data-ui=menu]')).to_be_focused()
        touch.locator('#status-filter-trigger').scroll_into_view_if_needed();touch.locator('#status-filter-trigger').tap()
        menu=touch.locator('#status-filter-list');expect(menu).to_be_visible()
        assert menu.get_by_role('option').first.bounding_box()['height']>=44
        menu.get_by_role('option').last.tap();expect(menu).to_be_hidden()
        touch.locator('[data-ui=menu]').tap();touch.screenshot(path=OUT/'touch-sidebar-390.png',animations="disabled")
        assert touch.evaluate('document.documentElement.scrollWidth<=innerWidth')
        phone.close()
        passed('触屏：导航展开与关闭、焦点恢复和44px选项点击')

        page.set_viewport_size({'width':1440,'height':950})
        page.locator('#system-wms').click();page.locator('#page-inventory-stock').click()
        page.screenshot(path=OUT/'wms-inventory.png',animations="disabled")
        page.locator('#system-mes').click();page.locator('#page-production-10').click()
        page.screenshot(path=OUT/'mes-orders.png',animations="disabled")
        page.locator('#system-qms').click();page.locator('#page-quality-03').click()
        page.screenshot(path=OUT/'qms-inspections.png',animations="disabled")
        page.locator('#system-erp').click();page.locator('#page-sales-02').click()
        page.screenshot(path=OUT/'erp-sales.png',animations="disabled")
        page.locator('[data-ui=refresh]').click()
        expect(page.locator('#notice')).to_be_visible()
        notice=page.locator('#notice').bounding_box();tabs=page.locator('#system-tabs').bounding_box()
        assert notice['y']>=tabs['y']+tabs['height']
        assert page.locator('#notice').evaluate('(e)=>getComputedStyle(e).pointerEvents')=='none'
        page.locator('#system-wms').click();expect(page.locator('#notice')).to_be_hidden()
        assert not errors,errors
        passed('提示不盖导航、不拦截点击，切系统收起；零页面脚本异常')
    except Exception as exc:
        results.append({'name':'failure','status':'failed','error':str(exc)})
        page.screenshot(path=OUT/'failure.png',animations="disabled")
        raise
    finally:
        report={'html_sha256':hashlib.sha256(HTML.read_bytes()).hexdigest(),'browser':'isolated Edge repository automation','built_in_browser':'blocked: earlier file navigation approval rejection; not retried','duration':time.monotonic()-started,'results':results,'observations':observations,'errors':errors}
        (OUT/'layout-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
        suite=ET.Element('testsuite',name='workspace-layout',tests=str(len(results)),failures=str(sum(r['status']=='failed' for r in results)))
        for r in results:
            case=ET.SubElement(suite,'testcase',name=r['name'])
            if r['status']=='failed':ET.SubElement(case,'failure',message=r['error'])
        ET.ElementTree(suite).write(OUT/'layout-junit.xml',encoding='utf-8',xml_declaration=True)
        browser.close()
print(json.dumps({'ok':True,'groups':len(results),'out':str(OUT)},ensure_ascii=False))
