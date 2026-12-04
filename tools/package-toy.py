"""Externalize the offline edition for Toy's 1 MB entry / 50 MB ZIP limits.

Each blocking resource restores its original DOM node before the next script
runs. The editor's existing self-contained HTML export therefore stays intact.
No artwork, fonts or executable source is recompressed or removed.
"""
from pathlib import Path
from html.parser import HTMLParser
import hashlib
import json
import re
import zipfile

project = Path(__file__).resolve().parent.parent
delivery = project / 'build'
source = delivery / '冬日来信.html'
output = delivery / '冬日来信_B站Toy上传包.zip'
dist = project / 'dist'
(dist / 'assets').mkdir(parents=True, exist_ok=True)
source_html = source.read_text(encoding='utf-8')
support_config = json.loads((project / 'toy-config.json').read_text(encoding='utf-8'))
assert re.fullmatch(r'BV[0-9A-Za-z]{10}', support_config['bvid'])
assert isinstance(support_config['authorMid'], int) and support_config['authorMid'] > 0

def platform_seed(match):
    seed = json.loads(match.group(2))
    seed['supportGate'] = support_config
    return match.group(1) + json.dumps(seed, ensure_ascii=False).replace('<', '\\u003c') + match.group(3)

source_html, seed_count = re.subn(r'(<script\b[^>]*\bid="card-data"[^>]*>)([\s\S]*?)(</script>)', platform_seed, source_html)
assert seed_count == 1
if support_config['enabled']:
    source_html = source_html.replace('<html', '<html data-support-required', 1)

class Attributes(HTMLParser):
    def handle_starttag(self, tag, attrs):
        self.attrs = attrs

resources = []
def externalize(match):
    tag, attrs, contents = match.group(1), match.group(2), match.group(3)
    parsed = Attributes()
    parsed.feed('<' + tag + attrs + '>')
    if any(name == 'src' for name, value in parsed.attrs):
        raise ValueError('Unexpected pre-existing external script')
    number = len(resources)
    resource = f'assets/block-{number:02d}.js'
    # Once a loader runs, its original node takes its place, retaining global
    # script execution order, data ids and standalone export behavior.
    installer = '(()=>{const loader=document.currentScript,node=document.createElement(' + json.dumps(tag) + ');'
    for name, value in parsed.attrs:
        installer += 'node.setAttribute(' + json.dumps(name) + ',' + json.dumps(value or '', ensure_ascii=False) + ');'
    installer += 'node.textContent=' + json.dumps(contents, ensure_ascii=False) + ';loader.replaceWith(node);})();\n'
    payload = installer.encode('utf-8')
    (dist / resource).write_bytes(payload)
    resources.append({'file': resource, 'tag': tag, 'attributes': parsed.attrs,
                      'originalContentBytes': len(contents.encode('utf-8')),
                      'bytes': len(payload), 'sha256': hashlib.sha256(payload).hexdigest()})
    return '<script src="' + resource + '"></script>'

index_html = re.sub(r'<(script|style)\b([^>]*)>([\s\S]*?)</\1\s*>', externalize, source_html, flags=re.I)
index_bytes = index_html.encode('utf-8')
assert len(index_bytes) < 1_000_000
(dist / 'index.html').write_bytes(index_bytes)
compatibility_bytes = (delivery / '发布资料/B站兼容检查.html').read_bytes()
(dist / 'compat.html').write_bytes(compatibility_bytes)
with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
    archive.writestr('index.html', index_bytes)
    archive.writestr('compat.html', compatibility_bytes)
    for resource in resources:
        archive.write(dist / resource['file'], resource['file'])
assert output.stat().st_size < 50_000_000
with zipfile.ZipFile(output) as archive:
    assert archive.testzip() is None
    assert archive.namelist()[0] == 'index.html'
    assert archive.getinfo('index.html').file_size < 1_000_000
    entries = archive.namelist()
report = {
    'source': str(source), 'archive': str(output), 'entry': str(dist / 'index.html'),
    'indexBytes': len(index_bytes), 'indexLimitBytes': 1_000_000,
    'archiveBytes': output.stat().st_size, 'archiveLimitBytes': 50_000_000,
    'sourceBytes': len(source_html.encode('utf-8')), 'resources': resources,
    'entries': entries, 'crcVerified': True, 'resourcesRemovedOrLossilyCompressed': False,
    'archiveSha256': hashlib.sha256(output.read_bytes()).hexdigest(),
    'supportGate': support_config,
    'compatibilityPage': {'file': 'compat.html', 'bytes': len(compatibility_bytes)},
}
evidence = project / 'qa/toy-upload'
evidence.mkdir(parents=True, exist_ok=True)
(evidence / 'package.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps({key: report[key] for key in ['archive', 'indexBytes', 'archiveBytes', 'sourceBytes', 'entries']}, ensure_ascii=False, indent=2))
