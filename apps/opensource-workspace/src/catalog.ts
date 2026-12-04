export const systems = [
  {
    "id": "ERP",
    "label": "企业资源",
    "scope": ""
  },
  {
    "id": "WMS",
    "label": "仓储管理",
    "scope": ""
  },
  {
    "id": "MES",
    "label": "生产执行",
    "scope": ""
  },
  {
    "id": "QMS",
    "label": "质量管理",
    "scope": ""
  },
  {
    "id": "PLM",
    "label": "产品工艺",
    "scope": "覆盖物料、BOM 与工艺路线。"
  },
  {
    "id": "SRM",
    "label": "供应采购",
    "scope": ""
  },
  {
    "id": "CRM",
    "label": "客户关系",
    "scope": ""
  },
  {
    "id": "OMS",
    "label": "订单管理",
    "scope": ""
  },
  {
    "id": "TMS",
    "label": "发货配送",
    "scope": "覆盖发货、物流公司、运费模板与自提点。"
  },
  {
    "id": "EAM",
    "label": "设备管理",
    "scope": ""
  },
  {
    "id": "HR",
    "label": "人力资源",
    "scope": ""
  },
  {
    "id": "OA",
    "label": "协同办公",
    "scope": ""
  },
  {
    "id": "PMS",
    "label": "项目管理",
    "scope": ""
  },
  {
    "id": "POS",
    "label": "门店收银",
    "scope": ""
  },
  {
    "id": "BI",
    "label": "经营分析",
    "scope": ""
  }
]
export const pages = [
  {
    "system": "ERP",
    "label": "销售订单",
    "path": "/erp/sale/order",
    "name": "ErpSaleOrder",
    "file": "erp/sale/order/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "ERP",
    "label": "采购订单",
    "path": "/erp/purchase/order",
    "name": "ErpPurchaseOrder",
    "file": "erp/purchase/order/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "ERP",
    "label": "销售出库",
    "path": "/erp/sale/out",
    "name": "ErpSaleOut",
    "file": "erp/sale/out/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "ERP",
    "label": "收款单",
    "path": "/erp/finance/receipt",
    "name": "ERPErpFinanceReceipt",
    "file": "erp/finance/receipt/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "ERP",
    "label": "付款单",
    "path": "/erp/finance/payment",
    "name": "ERPErpFinancePayment",
    "file": "erp/finance/payment/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "ERP",
    "label": "产品资料",
    "path": "/erp/product/product",
    "name": "ErpProduct",
    "file": "erp/product/product/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "WMS",
    "label": "入库单",
    "path": "/wms/order/receipt",
    "name": "WmsReceiptOrder",
    "file": "wms/order/receipt/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "WMS",
    "label": "出库单",
    "path": "/wms/order/shipment",
    "name": "WmsShipmentOrder",
    "file": "wms/order/shipment/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "WMS",
    "label": "移库单",
    "path": "/wms/order/movement",
    "name": "WmsMovementOrder",
    "file": "wms/order/movement/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "WMS",
    "label": "盘库单",
    "path": "/wms/order/check",
    "name": "WmsCheckOrder",
    "file": "wms/order/check/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "WMS",
    "label": "即时库存",
    "path": "/wms/inventory/index",
    "name": "WmsInventory",
    "file": "wms/inventory/index/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "WMS",
    "label": "商品资料",
    "path": "/wms/md/item",
    "name": "WmsItem",
    "file": "wms/md/item/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "WMS",
    "label": "仓库管理",
    "path": "/wms/md/warehouse",
    "name": "WmsWarehouse",
    "file": "wms/md/warehouse/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "MES",
    "label": "生产工单",
    "path": "/mes/pro/workorder",
    "name": "MesProWorkOrder",
    "file": "mes/pro/workorder/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "MES",
    "label": "生产任务",
    "path": "/mes/pro/task",
    "name": "MesProTask",
    "file": "mes/pro/task/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "MES",
    "label": "生产报工",
    "path": "/mes/pro/feedback",
    "name": "MesProFeedback",
    "file": "mes/pro/feedback/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "MES",
    "label": "工作记录",
    "path": "/mes/pro/workrecord",
    "name": "MesProWorkRecordLog",
    "file": "mes/pro/workrecord/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "MES",
    "label": "工作站",
    "path": "/mes/md/workstation",
    "name": "MesMdWorkstation",
    "file": "mes/md/workstation/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "QMS",
    "label": "来料检验",
    "path": "/mes/qc/iqc",
    "name": "MesQcIqc",
    "file": "mes/qc/iqc/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "QMS",
    "label": "过程检验",
    "path": "/mes/qc/ipqc",
    "name": "MesQcIpqc",
    "file": "mes/qc/ipqc/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "QMS",
    "label": "出货检验",
    "path": "/mes/qc/oqc",
    "name": "MesQcOqc",
    "file": "mes/qc/oqc/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "QMS",
    "label": "缺陷记录",
    "path": "/mes/qc/defect",
    "name": "MesQcDefect",
    "file": "mes/qc/defect/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "QMS",
    "label": "检测项",
    "path": "/mes/qc/indicator",
    "name": "MesQcIndicator",
    "file": "mes/qc/indicator/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "QMS",
    "label": "检验模板",
    "path": "/mes/qc/template",
    "name": "MesQcTemplate",
    "file": "mes/qc/template/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "PLM",
    "label": "物料与 BOM",
    "path": "/mes/md/item",
    "name": "MesMdItem",
    "file": "mes/md/item/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "PLM",
    "label": "工艺路线",
    "path": "/mes/pro/route",
    "name": "MesProRoute",
    "file": "mes/pro/route/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "PLM",
    "label": "生产工序",
    "path": "/mes/pro/process",
    "name": "MesProProcess",
    "file": "mes/pro/process/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "SRM",
    "label": "供应商",
    "path": "/erp/purchase/supplier",
    "name": "ErpSupplier",
    "file": "erp/purchase/supplier/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "SRM",
    "label": "采购订单",
    "path": "/srm/order",
    "name": "SRMErpPurchaseOrder",
    "file": "erp/purchase/order/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "SRM",
    "label": "采购入库",
    "path": "/erp/purchase/in",
    "name": "ErpPurchaseIn",
    "file": "erp/purchase/in/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "SRM",
    "label": "采购退货",
    "path": "/erp/purchase/return",
    "name": "ErpPurchaseReturn",
    "file": "erp/purchase/return/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "CRM",
    "label": "客户",
    "path": "/crm/customer",
    "name": "CrmCustomer",
    "file": "crm/customer/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "CRM",
    "label": "联系人",
    "path": "/crm/contact",
    "name": "CrmContact",
    "file": "crm/contact/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "CRM",
    "label": "商机",
    "path": "/crm/business",
    "name": "CrmBusiness",
    "file": "crm/business/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "CRM",
    "label": "合同",
    "path": "/crm/contract",
    "name": "CrmContract",
    "file": "crm/contract/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "CRM",
    "label": "线索",
    "path": "/crm/clue",
    "name": "CrmClue",
    "file": "crm/clue/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "OMS",
    "label": "商城订单",
    "path": "/mall/trade/order",
    "name": "TradeOrder",
    "file": "mall/trade/order/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "OMS",
    "label": "售后订单",
    "path": "/mall/trade/afterSale",
    "name": "TradeAfterSale",
    "file": "mall/trade/afterSale/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "TMS",
    "label": "发货单",
    "path": "/tms/shipment",
    "name": "TMSWmsOrderShipment",
    "file": "wms/order/shipment/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "TMS",
    "label": "物流公司",
    "path": "/mall/trade/delivery/express",
    "name": "Express",
    "file": "mall/trade/delivery/express/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "TMS",
    "label": "运费模板",
    "path": "/mall/trade/delivery/expressTemplate",
    "name": "DeliveryExpressTemplate",
    "file": "mall/trade/delivery/expressTemplate/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "TMS",
    "label": "自提门店",
    "path": "/mall/trade/delivery/pickUpStore",
    "name": "MallTradeDeliveryPickupstore",
    "file": "mall/trade/delivery/pickUpStore/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "EAM",
    "label": "设备台账",
    "path": "/mes/dv/machinery",
    "name": "MesDvMachinery",
    "file": "mes/dv/machinery/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "EAM",
    "label": "维修单",
    "path": "/mes/dv/repair",
    "name": "MesDvRepair",
    "file": "mes/dv/repair/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "EAM",
    "label": "点检保养计划",
    "path": "/mes/dv/checkplan",
    "name": "MesDvCheckPlan",
    "file": "mes/dv/checkplan/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "EAM",
    "label": "点检记录",
    "path": "/mes/dv/checkrecord",
    "name": "MesDvCheckRecord",
    "file": "mes/dv/checkrecord/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "EAM",
    "label": "保养记录",
    "path": "/mes/dv/maintenrecord",
    "name": "MesDvMaintenRecord",
    "file": "mes/dv/maintenrecord/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "HR",
    "label": "员工档案",
    "path": "/hrm/employee",
    "name": "HrmEmployee",
    "file": "hrm/employee/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "HR",
    "label": "组织部门",
    "path": "/hrm/dept",
    "name": "HrmDept",
    "file": "hrm/dept/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "HR",
    "label": "打卡记录",
    "path": "/hrm/attendance/clock",
    "name": "HrmAttendanceClock",
    "file": "hrm/attendance/clock/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "HR",
    "label": "招聘职位",
    "path": "/hrm/recruit/post",
    "name": "HrmRecruitPost",
    "file": "hrm/recruit/post/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "HR",
    "label": "招聘候选人",
    "path": "/hrm/recruit/candidate",
    "name": "HrmRecruitCandidate",
    "file": "hrm/recruit/candidate/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "OA",
    "label": "办公用品",
    "path": "/oa/supply/item",
    "name": "OaSupplyItem",
    "file": "oa/supply/item/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "OA",
    "label": "领用发放",
    "path": "/oa/supply/issue",
    "name": "OaSupplyIssue",
    "file": "oa/supply/issue/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "OA",
    "label": "车辆管理",
    "path": "/oa/vehicle",
    "name": "OaVehicle",
    "file": "oa/vehicle/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "OA",
    "label": "工作任务",
    "path": "/oa/task/list",
    "name": "OaTaskList",
    "file": "oa/task/list/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "OA",
    "label": "公告通知",
    "path": "/oa/announcement/list",
    "name": "OaAnnouncementList",
    "file": "oa/announcement/list/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "PMS",
    "label": "项目列表",
    "path": "/pms/pm/project/list",
    "name": "PmsProjectList",
    "file": "pms/pm/project/list/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "PMS",
    "label": "知识库",
    "path": "/pms/kb/library",
    "name": "PmsKnowledgeLibrary",
    "file": "pms/kb/library/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "PMS",
    "label": "知识标签",
    "path": "/pms/kb/label",
    "name": "PmsKnowledgeDocumentLabel",
    "file": "pms/kb/label/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "POS",
    "label": "收银台",
    "path": "/pos",
    "name": "Pos",
    "file": "src/app/App.tsx",
    "source": "adminium-pos"
  },
  {
    "system": "BI",
    "label": "经营概览",
    "path": "/erp/home",
    "name": "ErpHome",
    "file": "erp/home/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "BI",
    "label": "仓储看板",
    "path": "/wms/home",
    "name": "WmsHome",
    "file": "wms/home/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "BI",
    "label": "客户分析",
    "path": "/crm/statistics/customer",
    "name": "CrmStatisticsCustomer",
    "file": "crm/statistics/customer/index.vue",
    "source": "yudao-ui-admin-vue3"
  },
  {
    "system": "BI",
    "label": "销售业绩",
    "path": "/crm/statistics/performance",
    "name": "CrmStatisticsPerformance",
    "file": "crm/statistics/performance/index.vue",
    "source": "yudao-ui-admin-vue3"
  }
]
