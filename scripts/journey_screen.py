"""Lay out the visible controls and data for a business step."""

from html import escape


BLOCKS = {"summary", "metrics", "progress", "table", "fields"}


def h(value):
    return escape(str(value), quote=True)


def validate_screen(step, require):
    view = step.get("screen")
    if view is None:
        return
    sid = step["id"]
    require(isinstance(view, dict) and isinstance(view.get("title"), str) and view["title"].strip(),
            f"{sid} 页面示意缺少标题")
    all_actions = {action["id"]: action for action in step.get("actions", [])}
    blocks = view.get("blocks")
    require(isinstance(blocks, list) and blocks, f"{sid} 页面示意缺少组件")
    if "body_after" in view:
        index = view["body_after"]
        require(type(index) is int and 0 <= index < len(blocks), f"{sid} 正文操作区位置无效")
    controls = view.get("controls", {})
    require(isinstance(controls, dict), f"{sid} 页面控件应为对象")
    require(all(key in all_actions and zone in {"left", "right", "body", "form", "row"}
                for key, zone in controls.items()), f"{sid} 页面控件引用或区域无效")
    inactive = view.get("inactive", [])
    require(isinstance(inactive, list) and all(key in all_actions for key in inactive),
            f"{sid} 页面包含未知状态按钮")
    row_keys = []
    field_count = 0
    for block in blocks:
        require(isinstance(block, dict) and block.get("kind") in BLOCKS, f"{sid} 页面组件类型无效")
        kind = block["kind"]
        if kind == "fields":
            field_count += 1
            require(field_count == 1 and step.get("fields"), f"{sid} 页面表单缺少字段或重复")
        elif kind in {"summary", "metrics"}:
            values = block.get("items")
            require(isinstance(values, list) and values and all(
                isinstance(pair, list) and len(pair) == 2 and all(isinstance(v, str) for v in pair)
                for pair in values), f"{sid} 页面组件需要名称和值")
        elif kind == "progress":
            value, maximum = block.get("value"), block.get("max")
            require(type(value) is int and type(maximum) is int and 0 <= value <= maximum and maximum > 0,
                    f"{sid} 进度示例无效")
            require(isinstance(block.get("stage"), str) and block["stage"].strip(),
                    f"{sid} 进度组件缺少阶段")
        elif kind == "table":
            require(isinstance(block.get("title"), str) and block["title"].strip(),
                    f"{sid} 页面列表需要表名")
            headers, rows = block.get("columns"), block.get("rows")
            require(isinstance(headers, list) and headers and isinstance(rows, list) and rows,
                    f"{sid} 页面列表缺少列或行")
            for col in headers:
                require(isinstance(col, dict) and isinstance(col.get("label"), str) and col["label"].strip(),
                        f"{sid} 页面列表列名无效")
                keys = col.get("actions", [])
                require(isinstance(keys, list) and all(
                    k in all_actions and action_zone(all_actions[k], controls) == "row" for k in keys
                ), f"{sid} 页面列表存在未知行按钮")
                row_keys.extend(keys)
            require(all(isinstance(row, list) and len(row) == len(headers) and
                        all(isinstance(value, str) for value in row) for row in rows),
                    f"{sid} 页面列表样例值与列不匹配")
    expected = {key for key, act in all_actions.items() if action_zone(act, controls) == "row"}
    require(expected == set(row_keys) and len(row_keys) == len(expected),
            f"{sid} 每个行按钮须绑定到一列")


def action_zone(action, controls):
    if action["id"] in controls:
        return controls[action["id"]]
    slot = action["slot"]
    if slot == "top":
        return "left" if "左上角" in action["place"] else "right"
    return slot


def control(action, step, next_key, inactive):
    target = action["to"]
    key = action["id"]
    unavailable = key in inactive
    jumps_to_rule = unavailable or target == step["id"]
    href = f"#action-{key}" if jumps_to_rule else f"#step-{target}"
    class_name = "screen-action"
    if unavailable:
        class_name += " screen-action-inactive"
    elif target == next_key:
        class_name += " screen-action-primary"
    message = f'启用条件：{action["when"]}' if unavailable else action["result"]
    arrow = '' if jumps_to_rule else '<span aria-hidden="true">↗</span>'
    return (f'<a class="{class_name}" data-action="{key}" href="{href}" title="{h(message)}">'
            f'{h(action["label"])}{arrow}</a>')


def field_examples(fields, toolbar):
    rendered = []
    for field in fields:
        kind = field["type"]
        required = '<span class="required">必填</span>' if field["required"] else ""
        decoration = '<span aria-hidden="true">⌄</span>' if kind == "select" else ""
        rendered.append(
            f'<div class="screen-field"><dt>{h(field["label"])}{required}</dt>'
            f'<dd class="field-value field-{kind}">{h(field["example"])}{decoration}</dd></div>'
        )
    return '<div class="screen-form-preview"><dl class="screen-fields">' + ''.join(rendered) + "</dl>" + toolbar + "</div>"


def table(block, links, label_id):
    headers = block["columns"]
    head = "".join(f'<th scope="col">{h(col["label"])}</th>' for col in headers)
    rows = []
    for record in block["rows"]:
        cells = []
        for col, value in zip(headers, record):
            text = h(value).replace("\n", "<br>")
            if col.get("avatar") and value:
                text = '<span class="screen-person"><span class="person-icon" aria-hidden="true"></span><span>' + text + '</span></span>'
            buttons = "".join(links[k] for k in col.get("actions", []))
            buttons = f'<div class="screen-cell-actions">{buttons}</div>' if buttons else ""
            cells.append(f'<td>{text}{buttons}</td>')
        rows.append("<tr>" + "".join(cells) + "</tr>")
    return (
        f'<h5 class="screen-table-title" id="{label_id}">{h(block["title"])}</h5>'
        f'<div class="screen-table-scroll" role="region" tabindex="0" aria-labelledby="{label_id}">'
        f'<table aria-labelledby="{label_id}"><thead><tr>{head}</tr></thead><tbody>{"".join(rows)}</tbody></table></div>'
    )


def render_block(block, step, links, form_bar, label_id):
    kind = block["kind"]
    title = f'<h5>{h(block["title"])}</h5>' if block.get("title") else ""
    if kind == "fields":
        return field_examples(step["fields"], form_bar)
    if kind == "table":
        return table(block, links, label_id)
    if kind == "progress":
        value, maximum = block["value"], block["max"]
        return (
            '<div class="screen-progress">' + title
            + f'<p><strong>{h(block["stage"])}</strong><span>{value} / {maximum} · {value / maximum:.0%}</span></p>'
            + f'<progress value="{value}" max="{maximum}" aria-label="{h(block["stage"])}"></progress></div>'
        )
    body = "".join(f'<div><dt>{h(label)}</dt><dd>{h(value)}</dd></div>' for label, value in block["items"])
    return f'{title}<dl class="screen-{kind}">{body}</dl>'


def default_blocks(step, row_keys):
    if step.get("rows"):
        source = step["rows"]
        columns = [{"label": col["label"]} for col in source["columns"]]
        rows = [[str(item[col["key"]]) for col in source["columns"]] for item in source["items"]]
        if row_keys:
            columns.append({"label": "操作", "actions": row_keys})
            for row in rows:
                row.append("")
        blocks = [{"kind": "table", "title": source["title"], "columns": columns, "rows": rows}]
    else:
        data = [(datum["label"], datum["example"]) for datum in step["data"]]
        if row_keys:
            columns = [{"label": label} for label, _ in data] + [{"label": "操作", "actions": row_keys}]
            blocks = [{"kind": "table", "title": step["title"], "columns": columns,
                       "rows": [[example for _, example in data] + [""]]}]
        else:
            blocks = [{"kind": "summary", "items": data}]
    if step.get("fields"):
        blocks.append({"kind": "fields"})
    return blocks


def render_screen(step, next_key):
    view = step.get("screen") or {}
    zones = {key: [] for key in ("left", "right", "body", "form", "row")}
    links = {}
    inactive = view.get("inactive", [])
    for action in step.get("actions", []):
        links[action["id"]] = control(action, step, next_key, inactive)
        zones[action_zone(action, view.get("controls", {}))].append(action["id"])

    def bar(zone):
        actions = "".join(links[key] for key in zones[zone])
        return f'<div class="screen-bar screen-{zone}">{actions}</div>' if actions else ""

    blocks = view.get("blocks") or default_blocks(step, zones["row"])
    has_form = any(block["kind"] == "fields" for block in blocks)
    if step.get("fields") and not has_form:
        blocks = [*blocks, {"kind": "fields"}]
        has_form = True
    rendered = []
    for index, block in enumerate(blocks):
        rendered.append(render_block(block, step, links, bar("form"), f'screen-data-{step["id"]}-{index}'))
        if view.get("body_after") == index:
            rendered.append(bar("body"))
    if "body_after" not in view:
        rendered.append(bar("body"))
    if not has_form:
        rendered.append(bar("form"))
    layout = " screen-compact" if view.get("compact") else ""
    return (
        f'<div class="screen{layout}"><p class="screen-path"><span>页面示意</span>{h(step["page"])}</p>'
        f'<div class="screen-header">{bar("left")}<h4>{h(view.get("title", step["title"]))}</h4>{bar("right")}</div>'
        f'<div class="screen-content">{"".join(rendered)}</div></div>'
    )
