"""把业务源与阅读模板合成为可离线打开的单文件。"""
import argparse, json, hashlib
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]

def icon_sprite():
    """Inline the pinned Tabler paths without changing their original geometry."""
    import re
    catalog=json.loads((ROOT/'assets/workspace-icons.json').read_text(encoding='utf-8'))
    symbols=[]
    for key,icon in catalog['icons'].items():
        inner=re.sub(r'^<svg\b[^>]*>|</svg>$','',icon['svg'].strip())
        symbols.append(f'<symbol id="icon-{key}" viewBox="0 0 24 24">{inner}</symbol>')
    return '<svg class="icon-sprite" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>'+''.join(symbols)+'</defs></svg>'

def erp_schema():
    """Compile the actual pinned DocType fields used by the offline form renderer."""
    manifest=json.loads((ROOT/'assets/erp-form-manifest.json').read_text(encoding='utf-8'))
    result={'product':manifest['product'],'commit':manifest['commit'],'forms':{}}
    for key,info in manifest['forms'].items():
        raw=(ROOT/info['path']).read_bytes()
        if hashlib.sha256(raw).hexdigest()!=info['sha256']:
            raise ValueError(f'ERPNext source changed: {info["path"]}')
        source=json.loads(raw)
        fields={f['fieldname']:f for f in source['fields']}
        result['forms'][key]={**info,'fields':[{k:v for k,v in fields[name].items() if k in ('fieldname','fieldtype','label','options','reqd','read_only')}|{'label':info['labels'][name]} for name in info['field_order']]}
    return json.dumps(result,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
def render(data_path, output):
    data=json.loads(Path(data_path).read_text(encoding='utf-8'))
    payload=json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
    text=(ROOT/'assets/workspace-shell.html').read_text(encoding='utf-8')
    text=text.replace('<!-- WORKSPACE_ICONS -->',icon_sprite())
    text=text.replace('<!-- WORKSPACE_AVATAR -->',(ROOT/'assets/workspace-avatar.svg').read_text(encoding='utf-8').replace('<svg ','<svg class="account-avatar" aria-hidden="true" '))
    license_text=(ROOT/'assets/luz-design-LICENSE.txt').read_text(encoding='utf-8')
    text=text.replace('<head>','<head>\n<!-- Luz-Design component source license\n'+license_text.replace('--','—')+'\n-->')
    text=text.replace('<!-- WORKFLOW_DATA -->','<script id="workflow-data" type="application/json">'+payload+'</script>')
    workspace=(ROOT/'assets/workspace-data.json').read_text(encoding='utf-8').replace('<','\\u003c')
    text=text.replace('<!-- WORKSPACE_DATA -->','<script id="workspace-data" type="application/json">'+workspace+'</script>')
    text=text.replace('<!-- WORKSPACE_STYLE -->','<style>'+(ROOT/'assets/workspace.css').read_text(encoding='utf-8')+'</style>')
    text=text.replace('<!-- WORKSPACE_FLOWS -->','<script>'+(ROOT/'assets/workspace-flows.js').read_text(encoding='utf-8')+'</script>')
    text=text.replace('<!-- WORKSPACE_STORE -->','<script>'+(ROOT/'assets/workspace-store.js').read_text(encoding='utf-8')+'</script>')
    text=text.replace('<!-- WORKSPACE_SCRIPT -->','<script>'+(ROOT/'assets/workspace.js').read_text(encoding='utf-8')+'</script>')
    text=text.replace('<!-- WORKFLOW_CONTROLS -->','<script>'+(ROOT/'assets/controls.js').read_text(encoding='utf-8')+'</script>')
    text=text.replace('<!-- WORKFLOW_TRAINING -->','<script>'+(ROOT/'assets/training.js').read_text(encoding='utf-8')+'</script>')
    text=text.replace('<!-- WALKTHROUGH_STYLE -->','<style>'+(ROOT/'assets/walkthrough.css').read_text(encoding='utf-8')+'</style>')
    text=text.replace('<!-- OPEN_SOURCE_UI -->','<script>'+(ROOT/'assets/open-source-ui.js').read_text(encoding='utf-8')+'</script>')
    text=text.replace('<!-- ERP_FORMS -->','<script id="erp-form-schema" type="application/json">'+erp_schema()+'</script><script>'+(ROOT/'assets/erp-forms.js').read_text(encoding='utf-8')+'</script>')
    text=text.replace('<!-- WORKFLOW_WALKTHROUGH -->','<script>'+(ROOT/'assets/walkthrough.js').read_text(encoding='utf-8')+'</script>')
    notices='\n\n'.join(path.parent.name+'\n'+path.read_text(encoding='utf-8') for path in sorted((ROOT/'assets/third-party').glob('*/LICENSE.txt')))
    # Inert text stores the full original license notices in the standalone deliverable.
    import html
    import re
    text=re.sub(r'(<body[^>]*>)',lambda m:m.group(1)+'\n<pre id="open-source-notices" hidden>'+html.escape(notices)+'</pre>',text,count=1)
    text=text.replace('<!-- WORKFLOW_SCRIPT -->','<script>'+(ROOT/'assets/viewer.js').read_text(encoding='utf-8')+'</script>')
    output=Path(output); output.parent.mkdir(parents=True,exist_ok=True); output.write_text(text,encoding='utf-8')
    return output
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--data',default=ROOT/'references/workflows.json')
    p.add_argument('--out',default=ROOT/'assets/企业业务流程模板.html')
    a=p.parse_args(); print(render(a.data,a.out))
