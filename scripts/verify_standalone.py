"""Verify that both HTML documents carry their executable and display resources."""
import hashlib
import json
import re
import subprocess
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORK = Path('E:/Skill输出/Luz-Design/206-企业业务流程图册/raw/standalone-zh')


class Resources(HTMLParser):
    def __init__(self):
        super().__init__()
        self.external = []
        self.css = []
        self.active_style = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        url = attrs.get('src') if tag in ('script', 'img', 'iframe', 'source') else None
        if tag == 'link' and attrs.get('rel') == 'stylesheet':
            url = attrs.get('href')
        if url and not url.startswith('data:'):
            self.external.append(url)
        if tag == 'style':
            self.active_style = True

    def handle_endtag(self, tag):
        if tag == 'style':
            self.active_style = False

    def handle_data(self, text):
        if self.active_style:
            self.css.append(text)


result = {'documents': [], 'upstream': [], 'errors': []}
for filename in ('企业业务工作台-中文版.html', 'pos-中文版.html'):
    file = WORK / filename
    parser = Resources()
    parser.feed(file.read_text(encoding='utf-8'))
    css = re.sub(r'/\*[\s\S]*?\*/', '', '\n'.join(parser.css))
    residual = [u.strip("\"' ") for u in re.findall(r'url\(([^)]+)\)', css)
                if not u.strip("\"' ").startswith(('data:', '#'))]
    result['documents'].append({'file': filename, 'bytes': file.stat().st_size,
                                'sha256': hashlib.sha256(file.read_bytes()).hexdigest(),
                                'external_resource_tags': parser.external, 'external_css_urls': residual})
    if parser.external or residual:
        result['errors'].append(filename + ': external resources remain')

for name in ('yudao-ui-admin-vue3', 'adminium-pos'):
    upstream = ROOT / 'vendor' / name
    status = subprocess.check_output(['git', '-C', str(upstream), 'status', '--porcelain'], text=True)
    commit = subprocess.check_output(['git', '-C', str(upstream), 'rev-parse', 'HEAD'], text=True).strip()
    result['upstream'].append({'name': name, 'commit': commit, 'status': status})
    if status:
        result['errors'].append(name + ': working tree is not clean')

source = WORK / '企业业务工作台-中文版.html'
delivery = ROOT / source.name
result['delivery_matches'] = source.read_bytes() == delivery.read_bytes()
if not result['delivery_matches']:
    result['errors'].append('Delivery differs from reviewed build')
result['ok'] = not result['errors']
(WORK / 'resource-verification.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps(result, ensure_ascii=False, indent=2))
raise SystemExit(0 if result['ok'] else 1)
