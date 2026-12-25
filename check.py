"""Checks the finished site in out/ without a browser: python check.py. Ends with 1 when something has to be repaired."""
import gzip, json, os, re, sys
from collections import defaultdict
from html.parser import HTMLParser
from urllib.parse import urlparse
import build, safe
sys.stdout.reconfigure(encoding='utf8')
OUT, ROOT, BASE = build.at('out'), build.ROOT, build.BASE; bad = defaultdict(list); titles, descs, texts = {}, {}, 0
class Page(HTMLParser):
    def __init__(s): super().__init__(convert_charrefs=True); s.tags, s.heads, s.ids, s.words, s.open, s.title, s.data = [], [], set(), [], [], '', ''
    def handle_starttag(s, t, a):
        a = dict(a); s.tags.append((t, a)); s.ids.add(a.get('id'))
        if t in ('h1', 'h2', 'h3', 'h4'): s.heads.append(int(t[1]))
        if t in ('title', 'script', 'style', 'code', 'pre'): s.open.append(t)
    def handle_endtag(s, t):
        if s.open and s.open[-1] == t: s.open.pop()
    def handle_data(s, d):
        if 'title' in s.open: s.title += d
        elif 'script' in s.open: s.data += d
        elif not s.open: s.words.append(d)
def target(url):
    p = urlparse(url).path; p = p[len(ROOT):] if p.startswith(ROOT) else None
    return p if p is None else os.path.join(OUT, p, 'index.html' if p == '' or p.endswith('/') else '')if (p == '' or p.endswith('/')) else os.path.join(OUT, p)
size = lambda p: len(gzip.compress(open(p, 'rb').read(), 6)) if re.search(r'\.(html|css|js|svg)$', p) else os.path.getsize(p)
pages = {}
for d, _, fs in os.walk(OUT):
    for f in fs:
        if f.endswith('.html'): p = os.path.join(d, f); q = Page(); q.feed(open(p, encoding='utf8').read()); pages[os.path.relpath(p, OUT).replace('\\', '/')] = q
heavy = []
for name, q in pages.items():
    say = lambda k: bad[k].append(name); meta = {a.get('name') or a.get('property'): a.get('content') for t, a in q.tags if t == 'meta'}; html = q.tags[0][1] if q.tags[0][0] == 'html' else next(a for t, a in q.tags if t == 'html')
    for d in safe.dangers(open(os.path.join(OUT, name), encoding='utf8').read(), BASE): bad['something this site never writes: ' + d].append(name)
    if q.heads.count(1) != 1: say('not exactly one h1')
    if any(b > a + 1 for a, b in zip(q.heads, q.heads[1:])): say('a level of headings is skipped')
    if name != '404.html':
        for store, v, k in ((titles, q.title, 'title'), (descs, meta.get('description'), 'description')):
            if not v: say(f'no {k}')
            elif v in store: say(f'same {k} as {store[v]}')
            store[v] = name
        if not meta.get('og:image'): say('no picture for sharing')
        canon = [a['href'] for t, a in q.tags if t == 'link' and a.get('rel') == 'canonical']
        if canon != [BASE + name[:-len('index.html')]]: say('wrong canonical')
        alt = {a['hreflang']: a['href'] for t, a in q.tags if t == 'link' and a.get('hreflang')}
        if len(alt) != len(build.LANGS) + 1: say(f'{len(alt) - 1} of {len(build.LANGS)} languages')
        for k, h in alt.items():
            other = pages.get(h[len(BASE):] + 'index.html')
            if not other: say(f'language link leads nowhere: {k}')
            elif k != 'x-default' and canon[0] not in [a['href'] for t, a in other.tags if t == 'link' and a.get('hreflang')]: say('language link is not answered')
        try: json.loads(q.data) if q.data else say('no structured data')
        except ValueError: say('structured data cannot be read')
    if (html.get('dir') == 'rtl') != (html.get('lang') == 'ar'): say('wrong direction')
    first = size(os.path.join(OUT, name)); lazy = 0
    for t, a in q.tags:
        if t == 'img':
            if a.get('alt') is None: say('picture without alt')
            if not a.get('width') or not a.get('height'): say('picture without size')
            if a.get('loading') != 'lazy' and 'w/' not in a['src'] and a['src'].endswith('.webp'): first += size(target(a['srcset'].split(', ')[0].split(' ')[0]) if False else target(a['src']))
            elif '-wide.svg' in a['src']: first += size(target(a['src']))
        for k in ('src', 'href'):
            u = a.get(k)
            if not u or u.startswith(('mailto:', '#')): 
                if u and u.startswith('#') and u[1:] not in q.ids: say(f'link to a part that is not there: {u}')
                continue
            if u.startswith('http') and not u.startswith(BASE):
                if t in ('img', 'script', 'source') or (t == 'link' and a.get('rel') not in ('canonical', 'alternate')): say(f'loads from another server: {u}')
                if urlparse(u).netloc not in ('github.com', 'zrzur.com'): say(f'leads to another place: {u}')
                continue
            p = target(u)
            if p is None or not os.path.exists(p): say(f'broken: {u}')
        for part in (a.get('srcset') or '').split(', '):
            if part and not os.path.exists(target(part.split(' ')[0])): say(f'broken: {part}')
    first += size(os.path.join(OUT, 'style.css')) + size(os.path.join(OUT, 'copy.js')) + sum(size(os.path.join(OUT, 'f', f'rubik-{s}-{w}.woff2')) for w in (400, 700) for s in ['latin'] + {'ar': ['arabic'], 'ru': ['cyrillic']}.get(html['lang'], [])); heavy.append((first, name))
    visible = ' '.join(q.words); texts += len(visible.split())
    if re.search('[—–·→←•➜✓✔✝]', visible): bad['a sign we do not use'].append(name + ' ' + re.search('.{0,20}[—–·→←•➜✓✔✝].{0,20}', visible)[0].replace('\n', ' '))
    if re.search(r'discord|ديسكورد|дискорд', open(os.path.join(OUT, name), encoding='utf8').read(), re.I): say('names another chat platform')
css = build.read('style.css')
for word in ('gradient', 'text-transform', 'letter-spacing:.1', 'http'): 
    if word in css: bad['style: ' + word].append('style.css')
def light(h): v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; v = [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v]; return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]
def contrast(a, b): a, b = sorted((light(a), light(b)), reverse=True); return (a + .05) / (b + .05)
for what, a, b in [('text', '#ebecf7', '#1c1c2f'), ('soft text', '#c8cae0', '#292940'), ('button', '#1c1c2f', '#f1a967'), ('link over', '#f1a967', '#1c1c2f')] + [(f'sky of {n}', '#ebecf7', s['sky']) for n, s in build.SKIES.items()]:
    if contrast(a, b) < 4.5: bad['contrast below 4.5'].append(f'{what} {contrast(a, b):.2f}')
for f in ('sitemap.xml', 'robots.txt', 'llms.txt', '404.html', '.nojekyll'):
    if not os.path.exists(os.path.join(OUT, f)): bad['missing file'].append(f)
listed = re.findall('<loc>([^<]+)', open(os.path.join(OUT, 'sitemap.xml'), encoding='utf8').read())
if {BASE + n[:-len('index.html')] for n in pages if n != '404.html'} != set(listed): bad['sitemap and pages differ'].append(str(len(listed)))
for m in re.findall(r'\((%s[^)]+)\)' % re.escape(BASE), open(os.path.join(OUT, 'llms.txt'), encoding='utf8').read()):
    if not os.path.exists(os.path.join(OUT, m[len(BASE):])): bad['llms.txt: broken'].append(m)
heavy.sort(reverse=True); print(f'{len(pages)} pages, {texts} words, sky contrast at least {min(contrast("#ebecf7", s["sky"]) for s in build.SKIES.values()):.1f}')
print(f'loaded at first, widest pictures: heaviest {heavy[0][0] // 1024} KB ({heavy[0][1]}), middle {heavy[len(heavy) // 2][0] // 1024} KB')
if heavy[0][0] > 700 * 1024: bad['heavier than 700 KB'].append(heavy[0][1])
soft = [k for k in bad if ' languages' in k]  # a new extension waits for its translation; that must not hold back the others
for k, v in bad.items(): print(f'{k}{" (does not stop the site)" if k in soft else ""}: {len(v)}  {v[:4]}')
print('all good' if not bad else 'to repair'); sys.exit(1 if len(bad) > len(soft) else 0)
