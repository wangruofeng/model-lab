"""将统一返回入口内嵌到案例中，保留单文件离线能力。"""
from pathlib import Path
import re
import json
from html import escape, unescape

root = Path(__file__).resolve().parents[1]
home = root / 'index.html'


def strip_generated_head(page):
    return re.sub(r'<!-- (language|loading) -->.*?<!-- /\1 -->', '', page, flags=re.S)

catalog = strip_generated_head(home.read_text())
specs = {}
prompts = {}
dimensions = json.loads((root / 'scripts/dimensions.json').read_text())

def dimension_tag(slug):
    label = dimensions.get(slug)
    if not label:
        return ''
    return f'<span class="case-dimension" data-label="{escape(label)}">评测维度 · {escape(label)}</span>'


def render_spec(match):
    opening, model, effort, slug, title = match.groups()
    model, effort = escape(unescape(model)), escape(unescape(effort))
    specs[slug] = f'{model} · {effort}'
    source = root / 'cases' / slug / 'prompt.txt'
    prompts[slug] = source.read_text().strip() if source.exists() else ''
    title = re.sub(r'<span class="case-dimension"[^>]*>.*?</span>', '', title)
    title = title.replace('</figure>', dimension_tag(slug) + '</figure>')
    status = '含提示词' if prompts[slug] else '提示词待补充'
    return f'{opening}{title}<div class="case-spec">{model}<span>{effort}</span><small>{status}</small></div>'

updated = re.sub(r'(<a data-model="([^"]+)" data-effort="([^"]+)" href="cases/([^/]+)/index.html"[^>]*>)(.*?</strong>)(?:<div class="case-spec">.*?</div>)?', render_spec, catalog)
scripts = root / 'scripts'
translations = json.loads((scripts / 'en.json').read_text())
language = (scripts / 'language.js').read_text()
loading = (scripts / 'loading.html').read_text()

def language_script(page, folder):
    source = page
    for js in folder.glob('*.js'):
        source += js.read_text()
    source = re.sub(r'\\u([0-9a-fA-F]{4})', lambda m: chr(int(m[1], 16)), source)
    messages = {k:v for k,v in translations.items() if k in source}
    prompt = folder / 'prompt.en.txt'
    def encode(data):
        return json.dumps(data, ensure_ascii=False).replace('<', r'\u003c')
    code = language.replace('EN_MESSAGES', encode(messages)).replace('EN_PROMPT', encode(prompt.read_text().strip() if prompt.exists() else ''))
    return '<script>\n' + code + '</script>'

def localize(page, folder):
    # 在浏览器解析标题和正文之前加载译文，保留 charset 在文件开头。
    script = '<!-- language -->' + language_script(page, folder) + '<!-- /language -->'
    loader = loading.replace('IS_CASE_PAGE', json.dumps(folder != root))
    script += '<!-- loading -->' + loader + '<!-- /loading -->'
    pos = page.index('<title>')
    return page[:pos] + script + page[pos:]

updated = localize(updated, root)
if updated != home.read_text():
    home.write_text(updated)

start, end = '<!-- case-home -->', '<!-- /case-home -->'
link = '''<a class="case-home" href="../../index.html" aria-label="返回案例首页">
<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/></svg><span>案例首页</span></a>'''
scores = json.loads((scripts / 'scores.json').read_text())
toolbar = (scripts / 'toolbar.html').read_text()
player = (scripts / 'score.js').read_text()
existing = {'gravity-maze', 'deep-sea'}
for path in sorted((root / 'cases').glob('*/index.html')):
    original = path.read_text()
    page = re.sub(start + '.*?' + end, '', strip_generated_head(original), flags=re.S)
    favicon = '<link rel="icon" type="image/svg+xml" href="../../brand/favicon.svg?v=1">'
    if favicon not in page:
        page = page.replace('<title>', favicon + '\n<title>', 1)
    slug = path.parent.name
    if slug in existing:
        code = (scripts / f'{slug}.js').read_text()
    elif slug in scores:
        code = player.replace('SCORE_DATA', json.dumps(scores[slug]))
    else:
        code = "control.style.display='none';return"
    content = (toolbar.replace('HOME_LINK', link).replace('MODEL_SPEC', specs.get(slug,''))
               .replace('SCENE_SLUG', slug).replace('MUSIC_CODE',code))
    if slug in {'crystal-orrery', 'intelligence-explosion'}:
        content = re.sub(r'<!-- screen-start -->.*?<!-- screen-end -->', '', content, flags=re.S)
    # 音画共用时间轴的案例自行绑定配乐按钮，避免重复创建音频时钟。
    if 'data-audio="timeline"' in page:
        content = content.split('<!-- case-audio-script -->', 1)[0]
    content = content.replace('DIMENSION_TAG', dimension_tag(slug))
    content = content.replace('PROMPT_DISABLED', '' if prompts[slug] else 'disabled')
    content = content.replace('PROMPT_TEXT', escape(prompts[slug]) or '提示词待补充')
    marker = '</body>' if '</body>' in page else '</html>'
    assert marker in page, path
    pos = page.rindex(marker)
    page = page[:pos] + start + content + end + page[pos:]
    if slug == 'gravity-maze':
        page = page.replace('</dialog>', start + link + end + '</dialog>', 1)
    page = localize(page, path.parent)
    if original != page:
        path.write_text(page)
        print(slug)
