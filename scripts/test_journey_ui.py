"""Verify the published flowcharts in a desktop and a narrow offline browser."""

import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright


def read_chart(browser, path, width, check, screenshot=None):
    page = browser.new_page(viewport={"width": width, "height": 900}, offline=True)
    requests = []
    page.on("request", lambda request: requests.append(request.url))
    try:
        page.goto(path.resolve().as_uri())
        assert page.locator("h1").inner_text().endswith("流程图")
        assert page.locator("script, details, [hidden], #runner, #run-mode").count() == 0
        assert page.locator(".connector .stem").count() > 0
        assert all(action.is_visible() for action in page.locator(".action").all())
        assert all(record.is_visible() for record in page.locator(".display .records > li").all())
        assert page.locator(".node").count() == page.locator(".node .screen").count()
        assert page.locator(".action").evaluate_all(
            """rules => rules.every(rule => document.querySelector(
                '.screen [data-action="' + rule.id.slice(7) + '"]'
            ))"""
        )
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
        assert page.locator("a[href^='#']").evaluate_all(
            "links => links.every(link => document.getElementById(link.hash.slice(1)))"
        )
        if screenshot:
            page.screenshot(path=screenshot)
        check(page)
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
        assert all(url.startswith("file:") for url in requests)
    finally:
        page.close()


def acquisition(page):
    page.locator(".phase-map").get_by_role("link", name="04–07 主题与任务").click()
    assert page.locator(":target").get_attribute("id") == "phase-2"
    topic_button = page.locator("#action-new-topic")
    assert "工作台右上角" in topic_button.inner_text()
    desk = page.locator("#step-desk .screen")
    assert desk.get_by_role("table", name="主题列表").is_visible()
    assert desk.locator(".screen-metrics").get_by_text("潜在客户", exact=True).is_visible()
    desk.locator(".screen-header .screen-right").get_by_role("link", name="添加主题").click()
    assert page.locator(":target").get_attribute("id") == "step-topic"
    theme = page.locator("#step-topic")
    assert "主题编号" in theme.locator(".display").inner_text()
    assert theme.locator(".screen-fields").get_by_text("主题标题").is_visible()
    theme.locator(".screen-form-preview .screen-form").get_by_role("link", name="保存并生成搜索词").click()
    assert page.locator(":target").get_attribute("id") == "step-keywords"
    page.locator("#step-keywords .screen").get_by_role("link", name="开始采集").click()
    assert page.locator(":target").get_attribute("id") == "step-collect"
    acquire = page.locator("#step-collect")
    assert "阶段 / 完成进度" in acquire.inner_text()
    assert acquire.locator(".screen").get_by_text("重试失败阶段", exact=True).is_visible()
    assert "获取评论及评论者" in acquire.locator(".logic").inner_text()
    assert acquire.get_by_role("progressbar").get_attribute("value") == "2"
    assert acquire.locator(".screen-header [data-action='view-results']").get_attribute("href") == "#action-view-results"
    acquire.locator(".branches").get_by_role(
        "link", name="06 确认搜索关键词"
    ).click()
    assert page.locator(":target").get_attribute("id") == "step-keywords"
    notes = page.locator("#step-notes .screen")
    assert notes.get_by_role("columnheader", name="原帖", exact=True).is_visible()
    notes.locator("tbody").get_by_role("link", name="查看评论").first.click()
    assert page.locator(":target").get_attribute("id") == "step-comments"
    lead = page.locator("#step-comments")
    assert lead.locator("tbody .person-icon").count() == 2
    assert "头像 / 昵称 / 用户 ID" in lead.inner_text()
    assert "评论类别 / 是否有意向 / 依据" in lead.inner_text()
    assert "来源主题、笔记、评论" in page.locator("#step-pool").inner_text()


def repair(page):
    page.locator("#action-request-review").get_by_role("link", name="04 验收或退回").click()
    review = page.locator("#step-review")
    assert page.locator(":target").get_attribute("id") == "step-review"
    assert review.locator("#action-reject").get_by_text("退回返修", exact=True).is_visible()
    review.locator(".branches").get_by_role(
        "link", name="03 登记维修结果"
    ).click()
    assert page.locator(":target").get_attribute("id") == "step-work"
    assert "上次验收意见" in page.locator("#step-work").inner_text()
    assert "结案" in page.locator("#step-closed").inner_text()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--acquisition", required=True, type=Path)
    parser.add_argument("--repair", required=True, type=Path)
    parser.add_argument("--evidence", type=Path)
    args = parser.parse_args()
    if args.evidence:
        args.evidence.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for case, path in ((acquisition, args.acquisition), (repair, args.repair)):
            for width in (1360, 390):
                name = f"{case.__name__}-{width}.png"
                read_chart(browser, path, width, case, args.evidence / name if args.evidence else None)
                print(f"PASS {case.__name__} {width}px")
        browser.close()


if __name__ == "__main__":
    main()
