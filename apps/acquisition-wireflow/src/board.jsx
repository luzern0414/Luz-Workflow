import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Background, BackgroundVariant, Handle, MarkerType, Position, ReactFlow, ReactFlowProvider,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/style.css";
import "./board.css";

const steps = Object.fromEntries(__JOURNEY__.map((step) => [step.id, step]));
const field = Object.fromEntries(steps.topic.fields.map((item) => [item.id, item]));
const newTopicAction = steps.desk.actions.find((action) => action.id === "new-topic");
const saveAction = steps.topic.actions.find((action) => action.id === "save-topic");
const example = Object.fromEntries(steps.topic.fields.map((item) => [item.id, item.example]));
const emptyDraft = { title: "", seeds: "", description: "", platform: field.platform.default };
const pageOrder = ["desk", "topic", "keywords"];
const fieldsRequired = ["title", "seeds"];
const smallScreen = window.innerWidth < 800;
const pageWidth = smallScreen ? 346 : 466;
const BoardState = createContext(null);

function splitTerms(value) {
  const seen = new Set();
  return value.split(/[，,、;；\r\n]+/u).map((part) => part.trim()).filter((part) => {
    const normalized = part.normalize("NFKC").toLocaleLowerCase();
    if (!normalized || seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  });
}

function candidateTerms(draft) {
  return splitTerms([...splitTerms(draft.seeds), draft.title].join("\n"));
}

const originalTopic = { ...example, id: "ZT-001", words: candidateTerms(example), confirmed: false };
const nodes = pageOrder.map((id, index) => ({
  id,
  type: "page",
  position: { x: index * (pageWidth + 100), y: 0 },
  data: { index, id },
  width: pageWidth,
  draggable: false,
  selectable: false,
  focusable: false,
}));

const edges = [
  { action: newTopicAction, id: "open-form", source: "desk", label: "打开表单" },
  { action: saveAction, id: "generate-terms", source: "topic", label: "生成候选词" },
].map(({ action, id, source, label }) => ({
  id,
  source,
  sourceHandle: action.id,
  target: action.to,
  targetHandle: "in",
  label,
  type: "smoothstep",
  pathOptions: { borderRadius: 9, offset: 32 },
  markerEnd: { type: MarkerType.ArrowClosed, color: "#5744b5", width: 15, height: 15 },
  style: { stroke: "#5744b5", strokeWidth: 2.5 },
  labelStyle: { fill: "#443492", fontSize: 13, fontWeight: 600 },
  labelBgStyle: { fill: "#f3efff" },
  labelBgPadding: [7, 5],
  labelBgBorderRadius: 7,
  zIndex: 5,
  selectable: false,
}));

function LinkedButton({ action, onClick, type = "button" }) {
  return (
    <span className="linked-button">
      <button className="primary nodrag nopan" type={type} onClick={onClick}>{action.label}</button>
      <Handle className="actual-handle" id={action.id} type="source" position={Position.Right} isConnectable={false} />
    </span>
  );
}

function Workbench() {
  const { topics, startTopic, openTopic } = useContext(BoardState);
  const stats = steps.desk.screen.blocks.find((block) => block.kind === "metrics").items;
  return (
    <>
      <div className="page-title">
        <h2>获客工作台</h2>
        <LinkedButton action={newTopicAction} onClick={startTopic} />
      </div>
      <div className="page-content">
        <div className="account">
          <span className="account-icon" aria-hidden="true"><i /></span>
          <div><strong>山岚整理社</strong><span>小红书 · 已同步</span></div>
        </div>
        <dl className="metrics">
          {stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <div className="list-heading"><h3>主题列表</h3><span>{topics.length} 个主题</span></div>
        <div className="scroll-table nowheel nodrag nopan">
          <table aria-label="主题列表">
            <thead><tr><th scope="col">主题</th><th scope="col">平台</th><th scope="col">状态</th><th scope="col">操作</th></tr></thead>
            <tbody>
              {topics.map((topic) => (
                <tr key={topic.id}>
                  <td><strong>{topic.title}</strong><span className="row-id">{topic.id}</span></td>
                  <td>{topic.platform}</td>
                  <td><span className="status">{topic.confirmed ? "已确认" : "待确认"}</span></td>
                  <td><button className="text-button nodrag nopan" onClick={() => openTopic(topic.id)}>打开</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function draftError(name, value) {
  if (name === "title" && !value.trim()) return "请输入主题标题。";
  if (name === "seeds" && !splitTerms(value).length) return "至少填入一个关键词。";
  return "";
}

function TopicForm() {
  const { draft, setDraft, draftVersion, saveTopic, focusPage } = useContext(BoardState);
  const [errors, setErrors] = useState({});
  useEffect(() => setErrors({}), [draftVersion]);

  function change(name, value) {
    setDraft((previous) => ({ ...previous, [name]: value }));
    if (errors[name]) setErrors((previous) => ({ ...previous, [name]: draftError(name, value) }));
  }

  function submit(event) {
    event.preventDefault();
    const failed = Object.fromEntries(fieldsRequired.map((name) => [name, draftError(name, draft[name])]));
    setErrors(failed);
    const first = fieldsRequired.find((name) => failed[name]);
    if (first) {
      event.currentTarget.elements.namedItem(first).focus();
      return;
    }
    saveTopic(draft);
  }

  return (
    <>
      <div className="page-title">
        <h2>添加主题</h2>
        <button type="button" className="text-button nodrag nopan" onClick={() => { setDraft({ ...example }); setErrors({}); }}>填入示例</button>
      </div>
      <form className="page-content topic-form nodrag nopan" onSubmit={submit}>
        {fieldsRequired.map((name) => (
          <div className="field" key={name}>
            <label htmlFor={name}>{field[name].label}<span aria-hidden="true"> *</span></label>
            <input
              id={name} name={name} value={draft[name]} placeholder={name === "seeds" ? "例如：收纳，衣柜" : "例如：小户型收纳"}
              maxLength={field[name].max} required aria-invalid={Boolean(errors[name])}
              aria-describedby={errors[name] ? name + "-error" : undefined}
              onChange={(event) => change(name, event.target.value)}
              onInvalid={() => setErrors((previous) => ({ ...previous, [name]: draftError(name, draft[name]) }))}
            />
            <p className={errors[name] ? "field-error" : "field-hint"} id={name + "-error"}>
              {errors[name] || (name === "seeds" ? "多个词以逗号分隔" : "")}
            </p>
          </div>
        ))}
        <div className="field">
          <label htmlFor="description">{field.description.label}<span className="optional">选填</span></label>
          <textarea id="description" name="description" value={draft.description} maxLength={field.description.max}
            placeholder="例如：寻找预约上门整理的用户" onChange={(event) => change("description", event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="platform">{field.platform.label}</label>
          <select id="platform" name="platform" value={draft.platform} onChange={(event) => change("platform", event.target.value)}>
            {field.platform.options.map((platform) => <option key={platform}>{platform}</option>)}
          </select>
        </div>
        <div className="form-actions">
          <button type="button" className="secondary" onClick={() => focusPage("desk")}>取消</button>
          <LinkedButton action={saveAction} type="submit" />
        </div>
      </form>
    </>
  );
}

function Keywords() {
  const { topic, focusPage, confirmWords } = useContext(BoardState);
  const [words, setWords] = useState(topic.words.join("，"));
  const [error, setError] = useState("");
  const edited = words !== topic.words.join("，");
  const confirmed = topic.confirmed && !edited;
  return (
    <>
      <div className="page-title">
        <h2>确认搜索词</h2>
        <button type="button" className="text-button nodrag nopan" onClick={() => focusPage("desk")}>返回工作台</button>
      </div>
      <div className="page-content">
        <dl className="topic-summary">
          <div><dt>主题编号</dt><dd className="record-number">{topic.id}</dd></div>
          <div><dt>目标平台</dt><dd>{topic.platform}</dd></div>
          <div className="summary-wide"><dt>主题标题</dt><dd>{topic.title}</dd></div>
          {topic.description && <div className="summary-wide"><dt>主题描述</dt><dd>{topic.description}</dd></div>}
        </dl>
        <div className="keyword-strip" aria-label="已生成候选词">
          {topic.words.map((word) => <span key={word}>{word}</span>)}
        </div>
        <form className="keyword-form nodrag nopan" onSubmit={(event) => {
          event.preventDefault();
          const terms = splitTerms(words);
          if (!terms.length) {
            setError("至少保留一个搜索词。");
            event.currentTarget.elements.namedItem("words").focus();
            return;
          }
          setWords(terms.join("，"));
          confirmWords(terms);
        }}>
          <div className="field">
            <label htmlFor="words">搜索词</label>
            <textarea id="words" name="words" required value={words} aria-invalid={Boolean(error)}
              aria-describedby={error ? "words-error" : undefined}
              onInvalid={() => setError("至少保留一个搜索词。")}
              onChange={(event) => { setWords(event.target.value); setError(""); }} />
            <p className={error ? "field-error" : "field-hint"} id="words-error">{error || "可调整候选词，再确认本轮词表"}</p>
          </div>
          <div className="form-actions">
            <span className="confirmed" role="status">{confirmed ? "搜索词已确认" : ""}</span>
            <button type="submit" className="primary">确认搜索词</button>
          </div>
        </form>
      </div>
    </>
  );
}

const contentById = { desk: Workbench, topic: TopicForm, keywords: Keywords };

function PageNode({ data }) {
  const { topic } = useContext(BoardState);
  const Content = contentById[data.id];
  const recordKey = data.id === "keywords" ? topic.id : data.id;
  return (
    <article className="page" id={"page-" + data.id} tabIndex={-1} data-step={data.id}>
      <div className="page-location" aria-label="页面路径">
        <span className="page-number">{String(data.index + 1).padStart(2, "0")}</span>
        {steps[data.id].page}
      </div>
      {data.index !== 0 && <Handle className="incoming-handle" id="in" type="target" position={Position.Left} isConnectable={false} />}
      <Content key={recordKey} />
    </article>
  );
}
const nodeTypes = { page: PageNode };

function Board() {
  const flow = useReactFlow();
  const [activePage, setActivePage] = useState(smallScreen ? "desk" : null);
  const [topics, setTopics] = useState([originalTopic]);
  const [draft, setDraft] = useState(emptyDraft);
  const [selectedId, setSelectedId] = useState(originalTopic.id);
  const [draftVersion, setDraftVersion] = useState(0);
  const nextNumber = useRef(2);
  const topic = topics.find((item) => item.id === selectedId) || originalTopic;

  function focusPage(id) {
    const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 240;
    const options = id ? { nodes: [{ id }], padding: "22px", maxZoom: 1.06 } : { padding: "22px", maxZoom: 1 };
    void flow.fitView({ ...options, duration });
    setActivePage(id);
    if (id) document.getElementById("page-" + id)?.focus({ preventScroll: true });
  }

  function startTopic() {
    setDraft({ ...emptyDraft });
    setDraftVersion((value) => value + 1);
    focusPage("topic");
  }

  function saveTopic(values) {
    const id = "ZT-" + String(nextNumber.current++).padStart(3, "0");
    setTopics((previous) => [...previous, { ...values, title: values.title.trim(), id, words: candidateTerms(values), confirmed: false }]);
    setSelectedId(id);
    focusPage("keywords");
  }

  function openTopic(id) {
    setSelectedId(id);
    focusPage("keywords");
  }

  function confirmWords(words) {
    setTopics((previous) => previous.map((item) => item.id === topic.id ? { ...item, words, confirmed: true } : item));
  }

  return (
    <BoardState.Provider value={{ topics, topic, draft, draftVersion, setDraft, focusPage, startTopic, saveTopic, openTopic, confirmWords }}>
      <main className="board">
        <header className="toolbar">
          <div className="board-title">
            <h1>获客流程画布</h1>
            <p>从添加主题到确认搜索词</p>
          </div>
          <nav aria-label="画布视图" className="view-switch">
            <button type="button" aria-pressed={!activePage} onClick={() => focusPage(null)}>全览</button>
            {pageOrder.map((id, index) => <button key={id} type="button" aria-pressed={activePage === id} onClick={() => focusPage(id)}>{["工作台", "添加主题", "搜索词"][index]}</button>)}
          </nav>
        </header>
        <div className="drawing" aria-label="三屏流程图">
          <ReactFlow
            defaultNodes={nodes} defaultEdges={edges} nodeTypes={nodeTypes}
            fitView fitViewOptions={{ padding: "22px", maxZoom: 1, nodes: smallScreen ? [{ id: "desk" }] : undefined }}
            nodesConnectable={false} nodesDraggable={false} elementsSelectable={false}
            minZoom={0.18} maxZoom={1.45} zoomOnDoubleClick={false}
            ariaLabelConfig={{ "node.a11yDescription.default": "" }}
          >
            <Background variant={BackgroundVariant.Dots} gap={22} size={1.1} color="#d8d7e4" />
          </ReactFlow>
        </div>
        <footer className="board-footer">
          <span className="edge-key">按钮连线</span>
          <span>拖动画布移动 · 滚轮缩放</span>
          <span className="foot-note">演示数据</span>
        </footer>
      </main>
    </BoardState.Provider>
  );
}

createRoot(document.getElementById("root")).render(<ReactFlowProvider><Board /></ReactFlowProvider>);
