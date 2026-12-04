"""Validate a business journey and render a self-contained, offline flowchart."""

from __future__ import annotations

import argparse
from collections import defaultdict
from itertools import groupby
from html import escape
import importlib.util
import json
from pathlib import Path
import re

from journey_screen import render_screen, validate_screen

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets" / "journey"
DESIGN = ROOT.parent / "Luz-Design" / "scripts"
ID = re.compile(r"[a-z][a-z0-9-]{0,63}\Z")
SLOTS = {"top", "form", "body", "row"}
FIELD_TYPES = {"text": "单行输入", "password": "密码输入", "textarea": "多行输入", "select": "单选"}


class InvalidJourney(ValueError):
    pass


def require(test, message):
    if not test:
        raise InvalidJourney(message)


def text_keys(obj, keys, where):
    require(isinstance(obj, dict), f"{where} 应为对象")
    for key in keys.split():
        require(
            isinstance(obj.get(key), str) and obj[key].strip(),
            f"{where} 缺少非空 {key}",
        )


def items(obj, name, where):
    value = obj.get(name, [])
    require(isinstance(value, list), f"{where}.{name} 应为数组")
    return value


def take_id(obj, seen, where):
    text_keys(obj, "id", where)
    key = obj["id"]
    require(ID.fullmatch(key) and key not in seen, f"{where} 的标识非法或重复：{key}")
    seen.add(key)
    return key


def reachable(starts, edges):
    found = set(starts)
    todo = list(found)
    while todo:
        for key in edges[todo.pop()]:
            if key not in found:
                found.add(key)
                todo.append(key)
    return found


def validate(doc):
    text_keys(doc, "id title goal receipt start", "动线")
    require(
        ID.fullmatch(doc["id"]) and doc.get("version") == 1,
        "使用版本 1 和稳定的英文动线标识",
    )
    steps = items(doc, "steps", "动线")
    ids, aids, fields, ends = set(), set(), set(), set()
    actions, exceptions, displayed = [], [], []
    row_sources, uses_rows, receipt_actions = set(), [], []
    for step in steps:
        sid = take_id(step, ids, "步骤")
        text_keys(step, "title stage role page entry", sid)
        if "process" in step:
            text_keys(step, "process", sid)
        if step.get("terminal"):
            text_keys(step, "receipt", sid)
            ends.add(sid)
        if "receiptRequiresAny" in step:
            keys = items(step, "receiptRequiresAny", sid)
            require(keys and step.get("terminal"), f"{sid} 的回执条件需要绑定终点动作")
            receipt_actions.extend(keys)
        if "rows" in step:
            rows = step["rows"]
            text_keys(rows, "title", sid + " 列表")
            columns = items(rows, "columns", sid)
            require(columns, f"{sid} 缺少显示列")
            for col in columns:
                text_keys(col, "key label", sid + " 列")
            keys = [col["key"] for col in columns]
            require(len(set(keys)) == len(keys), f"{sid} 列名重复")
            row_ids = set()
            for row in items(rows, "items", sid):
                text_keys(row, "id", sid + " 行")
                require(
                    row["id"] not in row_ids and all(k in row for k in keys),
                    f"{sid} 行键重复或缺少列值",
                )
                row_ids.add(row["id"])
            row_sources.add(sid)
        if "fromRow" in step:
            uses_rows.append(step["fromRow"])
        local = set()
        for field in items(step, "fields", sid):
            fid = take_id(field, local, sid + " 字段")
            text_keys(field, "label type rule example", fid)
            require(field["type"] in FIELD_TYPES, f"{fid} 字段类型无效")
            require(isinstance(field.get("required"), bool), f"{fid} 缺少必填标识")
            if field["type"] == "select":
                opts = field.get("options")
                require(
                    isinstance(opts, list)
                    and opts
                    and all(isinstance(o, str) and o for o in opts),
                    f"{fid} 缺少选项",
                )
                require(
                    not field.get("default") or field["default"] in opts,
                    f"{fid} 默认值不在选项中",
                )
            if "max" in field:
                require(
                    type(field["max"]) is int and field["max"] > 0, f"{fid} 长度无效"
                )
            fields.add(f"{sid}.{fid}")
        require(items(step, "data", sid), f"{sid} 缺少可见数据")
        for datum in step["data"]:
            text_keys(datum, "label where source example", sid + " 数据")
            if "ref" in datum:
                displayed.append(datum["ref"])
        for action in items(step, "actions", sid):
            key = take_id(action, aids, sid + " 按钮")
            text_keys(action, "label place slot when reads writes result to", key)
            require(action["slot"] in SLOTS, f"{key} 按钮容器无效")
            if "submit" in action:
                require(isinstance(action["submit"], bool), f"{key}.submit 应为布尔值")
            if "ifField" in action:
                test = action["ifField"]
                text_keys(test, "ref equals", key + " 判定")
                displayed.append(test["ref"])
            actions.append((sid, action))
        for branch in items(step, "exceptions", sid):
            text_keys(branch, "condition feedback recover to", sid + " 分支")
            exceptions.append((sid, branch))
        validate_screen(step, require)
    require(
        all(source in row_sources for source in uses_rows), "所选记录没有对应的列表入口"
    )
    require(all(key in aids for key in receipt_actions), "回执条件引用了无效按钮")
    start = doc["start"]
    require(start in ids and ends, "需要有效的起点与有回执的终点")
    edges, back = defaultdict(set), defaultdict(set)
    for sid, action in actions:
        dest = action["to"]
        require(dest in ids, f"{sid}/{action['id']} 去向不存在：{dest}")
        for key in items(action, "requires", action["id"]):
            require(
                isinstance(key, str) and key in aids and key != action["id"],
                f"{sid} 引用了无效前置动作 {key}",
            )
        edges[sid].add(dest)
        back[dest].add(sid)
    for sid, branch in exceptions:
        require(branch["to"] in ids, f"{sid} 恢复目的地无效")
    require(
        all(isinstance(ref, str) and ref in fields for ref in displayed),
        "显示数据引用了不存在的输入字段",
    )
    require(reachable([start], edges) == ids, "存在从起点无法到达的步骤")
    require(reachable(ends, back) == ids, "存在无法抵达任何业务回执的步骤")
    route = items(doc, "route", "动线")
    require(route and route[0] == start and route[-1] in ends, "主线需从入口通向回执")
    require(
        all(b in edges[a] for a, b in zip(route, route[1:])), "主线包含无对应按钮的跳步"
    )
    buttons = {action["id"]: (sid, action["to"]) for sid, action in actions}
    for scenario in items(doc, "scenarios", "动线"):
        text_keys(scenario, "title entry prerequisite receipt", "办理路线")
        current = scenario["entry"]
        require(current in ids, "办理路线的起点无效")
        path = items(scenario, "actions", scenario["title"])
        require(path, "办理路线需要实际按钮")
        for aid in path:
            require(
                aid in buttons and buttons[aid][0] == current,
                f"{scenario['title']} 无法从 {current} 执行 {aid}",
            )
            current = buttons[aid][1]
        require(current in ends, f"{scenario['title']} 未到达回执页")


def module(path):
    spec = importlib.util.spec_from_file_location("_journey_" + path.stem, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def h(value):
    return escape(str(value), quote=True)


def facts(rows, class_name="facts"):
    return f'<dl class="{class_name}">' + "".join(
        f"<dt>{h(label)}</dt><dd>{value}</dd>" for label, value in rows
    ) + "</dl>"


def step_link(key, labels):
    return f'<a href="#step-{key}">{h(labels[key])}</a>'


def destination(key, source, labels):
    return "留在当前页" if key == source else step_link(key, labels)


def render_fields(fields):
    rows = []
    for field in fields:
        requirement = "必填" if field["required"] else "选填"
        control = FIELD_TYPES[field["type"]]
        values = [("规则", h(field["rule"])), ("示例", h(field["example"]))]
        if "options" in field:
            values.append(("选项", h(" / ".join(field["options"]))))
        if field.get("default"):
            values.append(("默认", h(field["default"])))
        rows.append(
            f'<li><h5>{h(field["label"])}</h5><p class="field-kind">{requirement} · {control}</p>'
            + facts(values) + "</li>"
        )
    return '<section class="lane inputs"><h4>填写字段</h4><ul class="records">' + "".join(rows) + "</ul></section>"


def prerequisites(action, buttons, fields):
    checks = []
    if action.get("requires"):
        checks.append(("前置按钮", "、".join(
            f'<a href="#action-{key}">{h(buttons[key])}</a>' for key in action["requires"]
        )))
    if test := action.get("ifField"):
        checks.append(("字段条件", f'{h(fields[test["ref"]])}为「{h(test["equals"])}」'))
    return checks


def render_actions(step, next_key, labels, buttons, fields):
    sid = step["id"]
    cards = []
    for action in step["actions"]:
        target = action["to"]
        classes = "action primary-action" if next_key == target and target != sid else "action"
        rows = [
            ("位置", h(action["place"])),
            ("启用", h(action["when"])),
            *prerequisites(action, buttons, fields),
            ("读取", h(action["reads"])),
            ("处理", h(action["writes"])),
            ("反馈", h(action["result"])),
        ]
        cards.append(
            f'<li class="{classes}" id="action-{action["id"]}" tabindex="-1">'
            f'<h5><span class="action-label">{h(action["label"])}</span></h5>'
            + facts(rows)
            + f'<p class="destination"><span>去向</span> {destination(target, sid, labels)}</p>'
            + "</li>"
        )
    layout = "records action-grid" if len(cards) >= 3 and not step.get("fields") else "records"
    return (
        '<section class="lane actions"><h4>点击后的规则</h4>'
        f'<ul class="{layout}">{"".join(cards)}</ul></section>'
    )


def render_data(step):
    records = []
    for datum in step["data"]:
        records.append(
            f'<li><h5>{h(datum["label"])}</h5>'
            + facts([("示例", h(datum["example"])), ("位置", h(datum["where"])), ("口径", h(datum["source"]))])
            + "</li>"
        )
    blocks = ['<ul class="records data-list">', *records, "</ul>"]
    if rows := step.get("rows"):
        blocks.append(f'<h5 class="list-title">{h(rows["title"])}</h5>')
        for item in rows["items"]:
            blocks.append(facts((col["label"], h(item[col["key"]])) for col in rows["columns"]))
    return '<section class="lane display"><h4>显示位置与数据口径</h4>' + "".join(blocks) + "</section>"


def exceptions(step, labels):
    sid = step["id"]
    branches = []
    for branch in step.get("exceptions", []):
        branches.append(
            f'<li><strong class="condition">{h(branch["condition"])}</strong>'
            f'<span class="exception-feedback">{h(branch["feedback"])}</span>'
            f'<span class="recovery">{h(branch["recover"])}'
            f'<span class="return-target"> → {destination(branch["to"], sid, labels)}</span></span></li>'
        )
    if not branches:
        return ""
    return '<section class="branches"><h4>条件分支</h4><ul>' + "".join(branches) + "</ul></section>"


def node(step, index, next_key, labels, buttons, fields):
    sid = step["id"]
    logic = [("进入条件", h(step["entry"]))]
    if step.get("process"):
        logic.append(("业务逻辑", h(step["process"])))

    lanes = []
    if step.get("fields"):
        lanes.append(render_fields(step["fields"]))
    if step.get("actions"):
        lanes.append(render_actions(step, next_key, labels, buttons, fields))
    lanes.append(render_data(step))

    outcome = []
    if step.get("receiptRequiresAny"):
        outcome.append(("达成条件", "至少完成以下一项：" + "、".join(
            f'<a href="#action-{key}">{h(buttons[key])}</a>' for key in step["receiptRequiresAny"]
        )))
    if step.get("receipt"):
        outcome.append(("回执", h(step["receipt"])))

    return (
        f'<article class="node" id="step-{sid}" tabindex="-1">'
        f'<div class="node-heading"><span class="number">{index:02d}</span>'
        f'<div><h3>{h(step["title"])}</h3>'
        f'<p class="location"><span>{h(step["role"])}</span><span>{h(step["page"])}</span></p></div></div>'
        + render_screen(step, next_key)
        + facts(logic, "logic")
        + f'<div class="lanes lanes-{len(lanes)}">{"".join(lanes)}</div>'
        + exceptions(step, labels)
        + (facts(outcome, "node-receipt") if outcome else "")
        + "</article>"
    )


def connector(step, target, labels):
    actions = [action["label"] for action in step["actions"] if action["to"] == target]
    return (
        '<div class="connector"><span class="stem" aria-hidden="true"></span>'
        f'<p><strong>{h(" / ".join(actions))}</strong><span> → </span>{step_link(target, labels)}</p></div>'
    )


def overview(groups, numbers):
    links = []
    for index, (phase, steps) in enumerate(groups, 1):
        first = numbers[steps[0]["id"]]
        last = numbers[steps[-1]["id"]]
        span = f"{first:02d}" if first == last else f"{first:02d}–{last:02d}"
        links.append(f'<li><a href="#phase-{index}"><span>{span}</span>{h(phase)}</a></li>')
    return (
        '<section class="overview"><h2>主流程</h2>'
        f'<ol class="phase-map">{"".join(links)}</ol></section>'
    )


def alternate_paths(doc, buttons, labels):
    if not doc.get("scenarios"):
        return ""
    paths = []
    for scenario in doc["scenarios"]:
        actions = "".join(
            f'<li><a href="#action-{key}">{h(buttons[key])}</a></li>'
            for key in scenario["actions"]
        )
        paths.append(
            f'<article class="scenario"><h3>{h(scenario["title"])}</h3>'
            + facts([("入口", step_link(scenario["entry"], labels)), ("条件", h(scenario["prerequisite"]))])
            + f'<ol class="scenario-chain">{actions}</ol>'
            + facts([("回执", h(scenario["receipt"]))], "route-receipt")
            + "</article>"
        )
    return '<section class="scenarios"><h2>场景路径</h2>' + "".join(paths) + "</section>"


def render_html(doc, design_dir=None):
    validate(doc)
    steps = {step["id"]: step for step in doc["steps"]}
    route = doc["route"]
    on_route = set(route)
    ordered = list(dict.fromkeys([*route, *steps]))
    numbers = {key: index for index, key in enumerate(ordered, 1)}
    labels = {key: f'{numbers[key]:02d} {step["title"]}' for key, step in steps.items()}
    buttons = {action["id"]: action["label"] for step in steps.values() for action in step.get("actions", [])}
    fields = {
        f'{key}.{field["id"]}': field["label"]
        for key, step in steps.items() for field in step.get("fields", [])
    }
    groups = [
        (phase, list(group))
        for phase, group in groupby((steps[key] for key in route), key=lambda step: step["stage"])
    ]
    chart, drawn = [], set()
    for index, (phase, nodes) in enumerate(groups, 1):
        chart.append(f'<section class="phase" aria-labelledby="phase-{index}">')
        chart.append(f'<h2 id="phase-{index}">{h(phase)}</h2>')
        for offset, step in enumerate(nodes):
            if offset + 1 < len(nodes):
                next_key = nodes[offset + 1]["id"]
            elif index < len(groups):
                next_key = groups[index][1][0]["id"]
            else:
                next_key = None
            key = step["id"]
            if key in drawn:
                chart.append(f'<p class="revisit">回到 {step_link(key, labels)}</p>')
            else:
                chart.append(node(step, numbers[key], next_key, labels, buttons, fields))
                drawn.add(key)
            if next_key:
                chart.append(connector(step, next_key, labels))
        chart.append("</section>")
    chart.append(f'<p class="completion"><strong>闭环</strong>{h(doc["receipt"])}</p>')
    additional = [node(steps[key], numbers[key], None, labels, buttons, fields) for key in ordered if key not in on_route]
    if additional:
        chart.append('<section class="phase additional"><h2>分支节点</h2>' + "".join(additional) + "</section>")
    title = doc["title"][:-2] + "流程图" if doc["title"].endswith("动线") else doc["title"]
    shell = (
        module(design_dir / "make_summary.py").render({"title": title, "sections": []})
        if design_dir else (ASSETS / "reading-shell.html").read_text(encoding="utf-8")
        .replace("JOURNEY_TITLE", h(title))
    )
    css = (ASSETS / "journey.css").read_text(encoding="utf-8-sig")
    body = (
        '<main class="sheet">'
        f'<div class="intro"><h1>{h(title)}</h1></div>'
        + overview(groups, numbers)
        + '<div class="flow" aria-label="逐屏流程图">'
        + "".join(chart)
        + "</div>"
        + alternate_paths(doc, buttons, labels)
        + "</main>"
    )
    shell = shell.replace("</head>", f"<style>{css}</style>\n</head>", 1)
    return re.sub(r"<body>.*?</body>", lambda _: f"<body>{body}</body>", shell, count=1, flags=re.S)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("spec", type=Path)
    parser.add_argument("--out", type=Path, help="写出单个可离线打开的 HTML")
    parser.add_argument(
        "--design-session",
        type=Path,
        help="可选。核对并记录已绑定的 Luz-Design reading-html 模板",
    )
    args = parser.parse_args()
    try:
        doc = json.loads(args.spec.read_text(encoding="utf-8-sig"))
        validate(doc)
        if args.design_session and not args.out:
            raise InvalidJourney("模板绑定需要 --out")
        if args.out:
            if args.out.suffix.lower() != ".html":
                raise InvalidJourney("输出须为 .html")
            binding = (
                args.design_session,
                "luz-design",
                "document",
                args.out,
                "reading-html",
            )
            if args.design_session:
                library = module(DESIGN / "template_library.py")
                library.require_selected(*binding)
            page = render_html(doc, DESIGN if args.design_session else None)
            args.out.parent.mkdir(parents=True, exist_ok=True)
            args.out.write_bytes(page.encode("utf-8"))
            if args.design_session:
                library.record_output(
                    *binding,
                    generator="make_summary.render + luz-workflow/scripts/journey.py",
                )
            print(args.out.resolve())
        print(
            f"{doc['title']} · {len(doc['steps'])} 个步骤 / {sum(len(s.get('actions', [])) for s in doc['steps'])} 个业务按钮"
        )
    except (OSError, ValueError, TypeError, KeyError) as exc:
        parser.exit(1, f"动线校验失败：{exc}\n")


if __name__ == "__main__":
    main()
