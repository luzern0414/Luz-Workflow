# 企业业务工作台

## 中文单文件成品

项目根目录的 `企业业务工作台-中文版.html` 已内嵌主程序、原页面组件、收银台、样式、图标、字体和商品照片。可保存整个 HTML；本机预览双击 `打开中文版.cmd`，地址为 `http://127.0.0.1:5192`。

中文构建沿用上游已有语言包与商品译名，补齐员工称谓、示例备注和优惠名称；原始 vendor 源码保持完整。POS 的演示币种、税率和金额保留原值。以下 5188 入口是之前的目录构建版本。

单文件构建用 `node scripts/build_standalone.mjs`，资源和原源码核查用 `python -X utf8 scripts/verify_standalone.py`。浏览器验证采用本机 HTTP；受内置浏览器策略限制，`file://` 直接打开未完成实测。完整验证范围见项目 `docs/04-工程记录/测试/2026-11-28-中文单文件成品验收.md`。

双击项目根目录的 `启动开源工作台.cmd`，打开本机 `http://127.0.0.1:5188`。首次构建已完成，使用不需要重新安装依赖。

十五个系统 Tab 内直接编译 GitHub 原版业务页面，入口见 `source-pages.json`。芋道原始页面、表单、样式和 API 模块在 `../../vendor/yudao-ui-admin-vue3`；POS 原工程在 `../../vendor/adminium-pos`。具体提交、许可证及文件哈希见 `component-sources.json`。宿主源码仅负责系统导航、路由、离线图标、用户上下文和浏览器数据适配。

工作台是前端演示。示例数据只保存在当前浏览器，没有连接企业后台。支持的创建、修改、审核和仓储收发货实际更新本地演示状态；需要服务端的动作会明确提示。POS 保留原项目的演示收银、支付模拟及原有示例币种；商品照片沿用原项目的外部图片。PLM 展示物料、BOM 与工艺，TMS 展示发货配送相关页面。

## 构建

Node 24.15.0，芋道 pnpm 10.28.0，依赖使用上游锁文件。本目录的 `node_modules` 为指向上游依赖目录的 Windows junction。

恢复依赖时，在 `vendor/yudao-ui-admin-vue3` 用 `pnpm@10.28.0 install --frozen-lockfile`，在 `vendor/adminium-pos` 用 `npm ci`。主机已有 pnpm 9 与此上游锁文件不兼容，应使用记录的版本。当前机器已完成安装与构建。

```powershell
# 项目根目录
python -X utf8 scripts/build_upstream_workspace.py
# 两个 vendor 工程按其锁文件安装依赖后
cd vendor/adminium-pos
npm run build -- --base=./ --outDir ../../apps/opensource-workspace/public/pos
cd ../../apps/opensource-workspace
npm run build
```

旧版流程图册仍在 `../../assets/企业业务流程模板.html`。本次不会覆盖旧版图册或其业务状态。

## 已验证范围

65 个业务入口已在内置浏览器逐项打开，8 项适配测试通过。已实际操作销售订单保存及审批、收货库存结转、工单确认、物料保存、办公用品新建、项目任务看板和模拟收银。手机宽度下表单按单列排列。未接入生产后台，也未逐项测试每个上游按钮；完整结果见项目 `docs/04-工程记录/测试/2026-11-28-GitHub原版页面复用验收.md`。

## 许可证

芋道代码采用 MIT；Adminium POS 采用 AGPL-3.0-only。两个上游完整源码和 LICENSE 均随 `vendor` 保留。发布 POS 的修改版本时应随发布提供相应源代码；当前为本地演示，未对外部署。依赖的独立许可保留在各自包中。
