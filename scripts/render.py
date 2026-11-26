"""把业务源与阅读模板合成为可离线打开的单文件。"""
import argparse, json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
def render(data_path, output):
    data=json.loads(Path(data_path).read_text(encoding='utf-8'))
    payload=json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
    text=(ROOT/'assets/workflow-shell.html').read_text(encoding='utf-8')
    text=text.replace('<!-- WORKFLOW_DATA -->','<script id="workflow-data" type="application/json">'+payload+'</script>')
    text=text.replace('<!-- WORKFLOW_SCRIPT -->','<script>'+(ROOT/'assets/viewer.js').read_text(encoding='utf-8')+'</script>')
    output=Path(output); output.parent.mkdir(parents=True,exist_ok=True); output.write_text(text,encoding='utf-8')
    return output
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--data',default=ROOT/'references/workflows.json')
    p.add_argument('--out',default=ROOT/'assets/企业业务流程模板.html')
    a=p.parse_args(); print(render(a.data,a.out))
