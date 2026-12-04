"""Import pinned ERPNext DocTypes from the previously downloaded source archive.

Usage: python scripts/import_erp_forms.py --archives <directory with downloads.json>
The normal render uses only the checked-in originals; no network is needed.
"""
import argparse
import hashlib
import json
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[1]
DOCTYPES = {
    'sales_order': ('销售订单', {'customer':'客户名称','company':'公司','transaction_date':'订单日期','delivery_date':'约定交期','po_no':'客户采购单','currency':'币种','shipping_address':'收货地址','items':'商品明细','total':'订单金额'}),
    'sales_order_item': ('订单商品', {'item_code':'商品编码','item_name':'商品名称','qty':'数量','uom':'单位','rate':'单价','amount':'金额','delivery_date':'交期'}),
    'production_plan': ('生产计划', {'company':'公司','posting_date':'计划日期','get_items_from':'需求来源','po_items':'生产明细','total_planned_qty':'计划总量'}),
    'production_plan_item': ('计划产品', {'item_code':'产品编码','bom_no':'物料清单','planned_qty':'计划数量','warehouse':'成品仓','planned_start_date':'计划开工日','sales_order':'销售订单'}),
    'work_order': ('生产工单', {'production_item':'生产产品','bom_no':'物料清单','qty':'计划产量','sales_order':'来源订单','wip_warehouse':'在制品仓','fg_warehouse':'成品仓','planned_start_date':'计划开工日','required_items':'工单用料','operations':'工序'}),
    'work_order_item': ('工单用料', {'item_code':'物料编码','item_name':'物料名称','required_qty':'需求数量','source_warehouse':'来源仓库','transferred_qty':'已转移数量','consumed_qty':'已消耗数量'}),
    'job_card': ('工序卡', {'work_order':'生产工单','operation':'工序','workstation':'生产工位','for_quantity':'工序数量','total_completed_qty':'累计完成','total_time_in_mins':'累计工时','employee':'操作员','time_logs':'报工记录'}),
    'stock_entry': ('库存单', {'stock_entry_type':'库存单类型','purpose':'业务类型','work_order':'生产工单','from_warehouse':'来源仓库','to_warehouse':'目标仓库','posting_date':'记账日期','items':'物料明细','fg_completed_qty':'完工数量'}),
    'stock_entry_detail': ('库存明细', {'item_code':'物料编码','item_name':'物料名称','qty':'数量','uom':'单位','s_warehouse':'来源仓库','t_warehouse':'目标仓库','batch_no':'批次','basic_rate':'单位成本','basic_amount':'材料金额'}),
    'quality_inspection': ('质量检验', {'inspection_type':'检验类型','reference_type':'来源类型','reference_name':'来源单据','item_code':'检验产品','sample_size':'样本数量','inspected_by':'检验员','status':'检验判定','remarks':'检验记录','readings':'检验项目'}),
    'quality_inspection_reading': ('检验项目', {'specification':'检验项目','value':'检验标准','reading_value':'实测记录','status':'判定'}),
    'delivery_note': ('交货单', {'customer':'客户名称','posting_date':'发运日期','set_warehouse':'发货仓库','shipping_address':'收货地址','items':'交货明细','transporter_name':'承运方','lr_no':'物流单号','total_qty':'发运总量'}),
    'delivery_note_item': ('交货明细', {'item_code':'商品编码','item_name':'商品名称','qty':'本次数量','uom':'单位','against_sales_order':'销售订单','warehouse':'出库仓','batch_no':'批次'}),
    'sales_invoice': ('销售应收', {'customer':'客户名称','posting_date':'应收日期','due_date':'到期日','currency':'币种','grand_total':'应收金额','outstanding_amount':'未收金额','update_stock':'同步扣减库存','items':'应收明细'}),
    'sales_invoice_item': ('应收商品', {'item_code':'商品编码','item_name':'商品名称','qty':'数量','rate':'单价','amount':'金额','sales_order':'销售订单'}),
    'payment_entry': ('收款单', {'payment_type':'收支类型','party_type':'往来类型','party':'客户','paid_to':'收款账户','posting_date':'收款日期','paid_amount':'本次收款金额','received_amount':'到账金额','reference_no':'银行到账流水','reference_date':'到账日期','references':'核销明细','total_allocated_amount':'核销总额'}),
    'payment_entry_reference': ('收款核销', {'reference_doctype':'单据类型','reference_name':'应收单号','total_amount':'应收总额','outstanding_amount':'待收金额','allocated_amount':'本次核销'})
}

def digest(blob):
    return hashlib.sha256(blob).hexdigest()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archives', type=Path, required=True)
    args=parser.parse_args()
    downloads=json.loads((args.archives/'downloads.json').read_text(encoding='utf-8'))
    records={record['repo']:record for record in downloads}
    manifest={'schema_version':1,'product':'ERPNext','commit':records['frappe/erpnext']['commit'],'forms':{},'upstream':[]}
    erp_bytes=(args.archives/'erpnext.zip').read_bytes()
    assert digest(erp_bytes)==records['frappe/erpnext']['archive_sha256'], 'ERPNext archive hash mismatch'
    target=ROOT/'assets/third-party/erpnext/doctypes'
    target.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(args.archives/'erpnext.zip') as archive:
        for slug,(title,labels) in DOCTYPES.items():
            member=next(n for n in archive.namelist() if n.endswith(f'/{slug}/{slug}.json'))
            raw=archive.read(member)
            doc=json.loads(raw)
            field_map={field['fieldname']:field for field in doc['fields']}
            missing=set(labels)-set(field_map)
            if missing:
                raise ValueError(f'{slug}: missing upstream fields {missing}')
            output=target/f'{slug}.json'
            output.write_bytes(raw)
            source=member.split('/',1)[1]
            manifest['forms'][slug]={'doctype':doc['name'],'label':title,'path':output.relative_to(ROOT).as_posix(),'sha256':digest(raw),'source_path':source,'labels':labels,'field_order':[key for key in doc['field_order'] if key in labels]}
    for repo,file_name,source,saved in [
        ('frappe/frappe','frappe.zip','frappe/public/js/frappe/form/section.js','frappe/section.js'),
        ('frappe/frappe','frappe.zip','frappe/public/js/frappe/form/column.js','frappe/column.js')]:
        raw_archive=(args.archives/file_name).read_bytes()
        assert digest(raw_archive)==records[repo]['archive_sha256'], f'{repo} archive hash mismatch'
        with zipfile.ZipFile(args.archives/file_name) as archive:
            member=next(n for n in archive.namelist() if n.endswith('/'+source))
            raw=archive.read(member)
        output=ROOT/'assets/third-party'/saved
        output.write_bytes(raw)
        manifest['upstream'].append({'product':repo,'commit':records[repo]['commit'],'source_path':source,'path':output.relative_to(ROOT).as_posix(),'sha256':digest(raw)})
    (ROOT/'assets/erp-form-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(f'Imported {len(manifest["forms"])} pinned DocTypes and {len(manifest["upstream"])} form source files')

if __name__=='__main__':
    main()
