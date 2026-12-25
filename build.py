"""Makes the website out of the repositories in cache/ and the words in words/: python build.py. The result lies in out/.
python build.py --moved https://new.example/ makes out-moved/ instead: every old address leads to its new one."""
import hashlib, html, json, os, re, shutil, sys
from concurrent.futures import ThreadPoolExecutor
from itertools import groupby
from urllib.parse import urlparse
from PIL import Image
import safe
HERE = os.path.dirname(os.path.abspath(__file__)); at = lambda *p: os.path.join(HERE, *p)
read = lambda *p: open(at(*p), encoding='utf8').read()
load = lambda *p: json.loads(read(*p)) if os.path.exists(at(*p)) else None
SET, PLAN = load('settings.json'), load('structure.json'); BASE = SET['base'].rstrip('/') + '/'; ROOT = urlparse(BASE).path
LANGS = [dict(zip(('id', 'dir', 'name', 'tag', 'way'), l)) for l in PLAN['languages']]; EN = LANGS[0]
safe.ORG = SET['org']; Image.MAX_IMAGE_PIXELS = 40_000_000
LIST = safe.entries(load('cache', 'list.json'), SET['org']); SKIES = load('art', 'worlds', 'skies.json')
UI = {l['id']: load('words', l['id'], 'ui.json') for l in LANGS}; PAGES = {l['id']: load('words', l['id'], 'pages.json') for l in LANGS}
LANGS = [l for l in LANGS if UI[l['id']] and PAGES[l['id']]]
OUT = at('out'); GITHUB = f"https://github.com/{SET['org']}/"; made = {}; warn = []
esc = lambda t: html.escape(str(t), quote=True)
def rich(t):
    """`code`, **strong** and [text](address) in a sentence. Addresses beginning with / are pages of this site in the same language."""
    t = esc(t); t = re.sub(r'`([^`]+)`', r'<code dir="ltr">\1</code>', t); t = re.sub(r'\*\*([^*]+)\*\*', r'<strong>\1</strong>', t)
    return re.sub(r'\[([^\]]+)\]\(([^)]+)\)', lambda m: f'<a href="{link(NOW, m[2][1:]) if m[2].startswith("/") else m[2]}">{m[1]}</a>' if safe.address(m[2], SET['org']) else m[1], t)
bare = lambda t: re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', t).replace('`', '').replace('**', '')
NOW = EN
MONTHS = {'en': '{d} {m} {y}', 'zh-Hans': '{y}年{n}月{d}日', 'de': '{d}. {m} {y}', 'es': '{d} de {m} de {y}'}
NAMES = {'en': 'January February March April May June July August September October November December', 'ar': 'يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر',
 'de': 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember', 'fr': 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre',
 'es': 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre', 'ru': 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря', 'zh-Hans': ' '.join(map(str, range(1, 13)))}
def day(l, iso): y, n, d = map(int, iso.split('-')); return MONTHS.get(l['id'], '{d} {m} {y}').format(d=d, n=n, y=y, m=NAMES[l['id']].split()[n - 1])

# What the repositories say -------------------------------------------------------------------------------------------------
number = lambda v: tuple(int(x) for x in re.findall(r'\d+', v)[:3])
def repo(id, file):
    """A text of a repository, without signs nobody sees."""
    p = safe.inside(at('cache', id), file); return safe.text(open(p, encoding='utf8', errors='replace').read(400_000)) if os.path.exists(p) else ''
def tidy(t):
    """Signs this site does not use, in texts of the repositories."""
    t = re.sub(r'\s*—\s*|\s+–\s+', ', ', t).replace('–', '-').replace('·', ',').replace('•', ',')
    return re.sub(r'[✓✔✝]\s*', '', re.sub('[→➜]', '>', t).replace('←', '<'))
def ours(id, t, what):
    """A text of a repository as it may stand on a page, or nothing, with a word about it, when it names another chat platform."""
    if not re.search(r'discord|ديسكورد|дискорд', t, re.I): return tidy(t)
    warn.append(f'{id}: {what} left out, it names another chat platform'); return ''
def told(md, head):
    """Paragraphs and points of a part of a README (without a name: its beginning), without pictures, tables, code and links."""
    part = re.search((rf'^## {head}' if head else r'^# [^\n]*') + r'\s*\n(.*?)(?=^##|\Z)', md, re.S | re.M); out = []; new, fence = True, False
    for line in (part[1] if part else '').split('\n'):
        if line.lstrip().startswith('```'): fence = not fence; new = True; continue
        line = re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', re.sub(r'!\[[^\]]*\]\([^)]*\)|<img [^>]*>', '', line)); t = line.strip()
        if fence or not t or t.startswith('|') or new and line.startswith('    '): new = True; continue
        point = re.match(r'(?:[-*]|\d+\.) +', t)
        if point or new: out.append((bool(point), t[point.end():] if point else t)); new = False
        else: out[-1] = (out[-1][0], out[-1][1] + ' ' + t)
    return [(p, t) for p, t in out if not t.startswith('Made by ')][:16]
def art(id, file):
    """The name of a picture that lies in art/ and is one, or None when there is none this site can use."""
    if re.fullmatch(r'[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)*\.[A-Za-z0-9]{2,5}', file) and not safe.PICTURE.fullmatch(file): warn.append(f'{id}: art/{file} is of a kind this site does not show'); return None
    if not safe.PICTURE.fullmatch(file): safe.stop(f'{id}: {safe.shown(file)} is no picture in art/')
    p = safe.inside(at('cache', id), 'art', file)
    if not os.path.exists(p): return None
    try: Image.open(p, formats=('WEBP', 'PNG', 'JPEG')).size
    except Exception as e: safe.stop(f'{id}: art/{file} is no picture: {type(e).__name__}')
    return file
def extension(id):
    e, md = LIST[id], repo(id, 'README.md'); drawn = safe.inside(at('cache', id), 'art', 'icon.svg'); part = re.search(r'^## (?:Every feature i|I)n pictures[^\n]*\n(.*?)(?=^## |\Z)', md, re.S | re.M); features, both = [], None
    for block in re.split(r'^### ', part[1] if part else '', flags=re.M)[1:]:
        head, _, body = block.partition('\n'); shots = [(alt, src) for alt, src in re.findall(r'!\[([^\]]*)\]\(art/([^)]+)\)', body)]
        for tag in re.findall(r'<img [^>]+>', body):
            alt, src = re.search(r'alt="([^"]*)"', tag), re.search(r'src="art/([^"]+)"', tag)
            if alt and src: shots.append((alt[1], src[1]))
        shots = [(ours(id, a, 'the words of a picture') or e['name'], art(id, s)) for a, s in shots if art(id, s)]
        words = re.sub(r'!\[[^\]]*\]\([^)]*\)|<img [^>]+>', '', body); words = ' '.join(re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', words).split()).strip()
        if {s for _, s in shots} & {'arabic.webp', 'phone.webp'} and re.search('phone|Arabic', head): both = both or []; both += [s for _, s in shots]
        elif (head := head.strip()) and ours(id, f'{head} {words}', f'the feature "{head}"'): features.append(dict(head=tidy(head), text=tidy(words), shots=shots))
    notes = []; log = repo(id, 'CHANGELOG.md')
    for v, body in re.findall(r'^## \[?v?(\d+\.\d+\.\d+)[^\n]*\n(.*?)(?=^## |\Z)', log, re.S | re.M):
        if number(v) <= number(e['version']): notes.append((v, [' '.join(x.split()) for x in re.findall(r'^[-*] (.*?)(?=^[-*] |^\s*$|\Z)', body, re.S | re.M)] or [' '.join(x.split()) for x in re.split(r'\n\s*\n', body) if x.strip()]))
    about = [(p, x) for p, t in told(md, '') + told(md, 'What you get') if (x := ours(id, t, 'a sentence'))]; lacks = [x for _, t in told(md, 'Limits') if (x := ours(id, t, 'a limit'))]
    notes = [(v, [x for n in ns if (x := ours(id, n, 'a change'))]) for v, ns in notes]
    for t in [e['description']] + [t for _, t in about] + lacks + [x for f in features for x in (f['head'], f['text'])] + [n for _, ns in notes for n in ns]:
        if re.search(r'\b(curl|wget|iwr|irm|base64)\b[^|]*\|', t): safe.stop(f'{id}: a text of the repository tells people to run something from the internet: {safe.shown(t)}')
    return dict(id=id, name=e['name'], version=e['version'], date=e['date'], short=ours(id, e['description'], 'the description') or e['name'], file=e['file'], panel=re.search(r'\d+(\.\d+)*', e['panel'])[0], features=features, both=both or [], notes=notes, about=about, lacks=lacks, icon=safe.drawing(drawn) if os.path.exists(drawn) else warn.append(f'{id}: no icon, the page shows ours'),
                art=[f for f in (os.listdir(at('cache', id, 'art')) if os.path.isdir(at('cache', id, 'art')) else []) if safe.PICTURE.fullmatch(f) and art(id, f)], fingerprint=hashlib.sha1(md.encode()).hexdigest()[:10])
def chosen(folder, name, listed=None):
    """The file with the words for a page. name@plans-2.0.0.json takes the place of name.json as soon as Plans 2.0.0 or newer is on the public list."""
    listed = LIST if listed is None else listed; best = ((), f'{name}.json')
    for f in os.listdir(folder) if os.path.isdir(folder) else []:
        m = re.fullmatch(re.escape(name) + r'@([a-z0-9-]+)-(\d+\.\d+\.\d+)\.json', f)
        if m and m[1] in listed and number(listed[m[1]]['version']) >= number(m[2]): best = max(best, (number(m[2]), f))
    return best[1]
def words(l, kind, id): return load('words', l['id'], kind, chosen(at('words', l['id'], kind), id))
def released():
    """Every extension of the list. When something about one is not as it should be, one with words of its own stops the build; a new one is left out until it is right, so that it holds nothing up."""
    out = {}
    for id in LIST:
        try: out[id] = extension(id)
        except SystemExit as why:
            if words(EN, 'ext', id): raise
            warn.append(f'{id}: LEFT OUT, {str(why).removeprefix("STOPPED, nothing is published: ")}')
    return out
EXT = released()
SEEN = load('words', 'seen.json') or {}
def short(l, id): w = l is not EN and words(l, 'ext', id); return (w or {}).get('short') or EXT[id]['short']
def english(l): return '' if l is EN else ' lang="en" dir="ltr"'

# Pictures ------------------------------------------------------------------------------------------------------------------
sizes = {}; jobs = {}
def shrink(src, dst, wide, kind):
    if os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src): return
    os.makedirs(os.path.dirname(dst), exist_ok=True); im = Image.open(src).convert('RGB' if kind == 'JPEG' else 'RGBA' if Image.open(src).mode in ('RGBA', 'P') else 'RGB')
    im = im.resize((wide, round(im.height * wide / im.width)), Image.LANCZOS) if im.width > wide else im
    im.save(dst, kind, quality=82 if kind == 'JPEG' else 80, method=5) if kind == 'WEBP' else im.save(dst, kind, quality=82, optimize=True, progressive=True)
def picture(id, file, alt, fit, eager=False, cls=''):
    """A picture of the panel in two sizes, with its real width and height."""
    src = at('cache', id, 'art', file)
    if src not in sizes: sizes[src] = Image.open(src).size
    w, h = sizes[src]; stem = file.rsplit('.', 1)[0]; big = min(w, 1600 if w > h else 1000); set_ = []
    for wide in sorted({min(640, big), min(1040, big), big}): jobs[(src, f'p/{id}/{stem}-{wide}.webp', wide, 'WEBP')] = 1; set_.append(f'{ROOT}p/{id}/{stem}-{wide}.webp {wide}w')
    return f'<img{f" class={cls}" if cls else ""} src="{ROOT}p/{id}/{stem}-{big}.webp" srcset="{", ".join(set_)}" sizes="{fit}" width="{w}" height="{h}" alt="{esc(alt)}"' + (' fetchpriority="high">' if eager else ' loading="lazy" decoding="async">')
def share(kind, id):
    """The picture shown where a link is shared, 1280 x 640."""
    own = at('art', 'share', f'{kind}-{id}.jpg')
    if os.path.exists(own): jobs[(own, f's/{kind}-{id}.jpg', 1280, 'JPEG')] = 1; return f's/{kind}-{id}.jpg'
    if kind == 'ext' and 'cover.png' in EXT[id]['art']: jobs[(at('cache', id, 'art', 'cover.png'), f's/ext-{id}.jpg', 1280, 'JPEG')] = 1; return f's/ext-{id}.jpg'
    start = at('art', 'share', 'page-start.jpg')
    if os.path.exists(start): jobs[(start, 's/page-start.jpg', 1280, 'JPEG')] = 1; return 's/page-start.jpg'

# Pages ---------------------------------------------------------------------------------------------------------------------
def link(l, path):
    """The address of a page in this language, or in English where it is not translated."""
    path = path.strip('/'); path = path + '/' if path else ''
    return ROOT + (l['dir'] + '/' if l['dir'] and has(l, path) else '') + path
def has(l, path):
    m = re.match(r'(games|guides)/([^/#]+)', path)
    return not m or l is EN or os.path.exists(at('words', l['id'], m[1], m[2] + '.json'))
def land(world): return f'<picture class="land"><source media="(max-width:700px)" srcset="{ROOT}w/{world}-narrow.svg"><img src="{ROOT}w/{world}-wide.svg" width="2200" height="400" alt=""></picture>'
def command(l, line): return f'<div class="line" dir="ltr"><code>{esc(line).replace('/', '/<wbr>')}</code><button type="button" hidden data-done="{esc(UI[l["id"]]["copied"])}" lang="{l["tag"]}">{UI[l["id"]]["copy"]}</button></div>'
CURL = safe.same_command(SET['install'], repo('byteprint', 'README.md'))  # written in settings.json, only compared with the README
def icon(id, size=44): return f'<img class="icon" src="{ROOT}i/{id}.svg" width="{size}" height="{size}" alt="" loading="lazy">'
def row(l, id, text=None, tag='h3'): return f'<li>{icon(id)}<div><{tag}><a href="{link(l, "extensions/" + id)}">{esc(EXT[id]["name"])}</a></{tag}><p{"" if text or (words(l, "ext", id) or {}).get("short") else english(l)}>{rich(text or short(l, id))}</p></div></li>'
def crumbs(l, *more):
    trail = [(UI[l['id']]['home'], '')] + list(more)
    data = {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': BASE.rstrip('/') + '/' + link(l, p)[len(ROOT):]} for i, (n, p) in enumerate(trail)]}
    return '<nav class="crumbs" aria-label="' + esc(UI[l['id']]['home']) + '"><ol>' + ''.join(f'<li><a href="{link(l, p)}">{esc(n)}</a></li>' for n, p in trail[:-1]) + f'<li aria-current="page">{esc(trail[-1][0])}</li></ol></nav>', data
def questions(l, qa):
    if not qa: return '', None
    data = {'@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': bare(q), 'acceptedAnswer': {'@type': 'Answer', 'text': bare(a)}} for q, a in qa]}
    return f'<section class="wrap split" id="questions"><h2>{UI[l["id"]]["qa_h"]}</h2><div class="qa">' + ''.join(f'<h3>{rich(q)}</h3><p>{rich(a)}</p>' for q, a in qa) + '</div></section>', data
def limits(l, items, lead=True, at=''): return f'<section class="wrap split" id="limits"><div><h2>{UI[l["id"]]["limits_h"]}</h2>{"<p>" + UI[l["id"]]["limits_p"] + "</p>" if lead else ""}</div><ul class="plain"' + at + '>' + ''.join(f'<li>{rich(x)}</li>' for x in items) + '</ul></section>' if items else ''
def page(l, path, title, desc, world, top, body, text, data=(), image=None, tall=False, cls='', index=True):
    u = UI[l['id']]; path = path.strip('/'); path = path + '/' if path else ''; mine = (l['dir'] + '/' if l['dir'] else '') + path; full = BASE + mine
    # A name that begins with a number is torn apart in a text from right to left ("Days to Die 7"): a mark before it keeps it whole
    if l['way'] == 'rtl': top, body = (re.sub(r'(?<![&;\d])(\d+ [A-Z][a-z]+ to )(?=[^<>]*<)', r'&lrm;\1', part) for part in (top, body))
    others = [o for o in LANGS if has(o, path)]; sky = SKIES[world]; title = title if 'Byteprint' in title or len(title) > 48 else f'{title} | Byteprint'
    where = ''.join(f'<a href="{link(l, p)}"{" aria-current=page" if path.startswith(p) else ""}>{u[k]}</a>' for k, p in (('nav_extensions', 'extensions/'), ('nav_games', 'games/'), ('nav_guides', 'guides/'), ('nav_new', 'new/')))
    langs = ''.join(f'<li><a href="{ROOT}{o["dir"] + "/" if o["dir"] else ""}{path if index else ""}" lang="{o["tag"]}" hreflang="{o["tag"]}" dir="{o["way"]}"{" aria-current=true" if o is l else ""}>{o["name"]}</a></li>' for o in others)
    graph = json.dumps({'@context': 'https://schema.org', '@graph': [d for d in data if d]}, ensure_ascii=False).replace('<', '\\u003c') if any(data) else ''
    head = f'''<!doctype html>
<html lang="{l['tag']}" dir="{l['way']}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
''' + (f'<link rel="canonical" href="{full}">\n' + ''.join(f'<link rel="alternate" hreflang="{o["tag"]}" href="{BASE}{o["dir"] + "/" if o["dir"] else ""}{path}">\n' for o in others) + f'<link rel="alternate" hreflang="x-default" href="{BASE}{path}">\n<link rel="alternate" type="text/markdown" href="{full}index.md">\n' if index else '<meta name="robots" content="noindex">\n') + f'''<meta property="og:type" content="website">
<meta property="og:site_name" content="Byteprint">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{full}">
<meta property="og:locale" content="{dict(en='en_US', ar='ar_AR', de='de_DE', fr='fr_FR', es='es_ES', ru='ru_RU').get(l['id'], 'zh_CN')}">
''' + (f'<meta property="og:image" content="{BASE}{image}">\n<meta property="og:image:width" content="1280">\n<meta property="og:image:height" content="640">\n<meta name="twitter:card" content="summary_large_image">\n' if image else '') + f'''<meta name="theme-color" content="{sky['sky']}">
<link rel="icon" href="{ROOT}i/tab.svg" type="image/svg+xml">
<link rel="preload" href="{ROOT}f/rubik-{'arabic' if l['id'] == 'ar' else 'cyrillic' if l['id'] == 'ru' else 'latin'}-700.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{ROOT}style.css?{STYLE}">
<script src="{ROOT}copy.js" defer></script>
''' + (f'<script type="application/ld+json">{graph}</script>\n' if graph else '') + f'''</head>
<body style="--sky:{sky['sky']};--edge:{sky['edge']}">
<a class="skip" href="#content">{u['skip']}</a>
<header class="sky{' tall' if tall else ''} {cls}">
<div class="bar wrap"><a class="home" href="{link(l, '')}"><img src="{ROOT}i/mark.svg" width="30" height="30" alt="">Byteprint</a><nav class="menu" aria-label="{u['menu']}">{where}</nav><details class="langs"><summary><span class="sr">{u['language']}: </span>{l['name']}</summary><ul>{langs}</ul></details></div>
{top}
{land(world)}
</header>
<main id="content">
{body}
</main>
<footer><div class="wrap"><p class="made"><a href="{SET['zrzur']}">{u['made_by']}</a></p><p>{u['made_p']}</p><p>{u['trademark']} {u['no_track']}</p><p class="ends"><a href="{GITHUB}">GitHub</a>{f'<a href="{ROOT}{mine}index.md">{u["as_text"]}</a>' if index else ''}</p></div></footer>
</body>
</html>
'''
    if index: made[mine] = dict(lang=l['id'], path=path, title=title, desc=desc, others=[(o['tag'], (o['dir'] + '/' if o['dir'] else '') + path) for o in others]); write(mine + 'index.html', head); write(mine + 'index.md', text.strip() + f'\n\n{u["made_by"]}: {SET["zrzur"]}\n{full}\n')
    else: write(path.rstrip('/') + '.html', head)
def write(path, text): p = os.path.join(OUT, path); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'w', encoding='utf8', newline='\n').write(text)
def plain(t):
    """Text of a README in our Markdown: no HTML and no links outside of code."""
    return ''.join(p if p.startswith('`') else p.replace('<', '&lt;').replace('](', '] (') for p in re.split(r'(`[^`\n]+`)', t))
def md_list(items): return '\n'.join('- ' + x for x in items)
def md_qa(l, qa): return f'\n## {UI[l["id"]]["qa_h"]}\n\n' + '\n\n'.join(f'### {q}\n\n{a}' for q, a in qa) if qa else ''
def url(l, path): return BASE.rstrip('/') + '/' + link(l, path)[len(ROOT):]

def ext_page(l, id):
    global NOW; NOW = l; e, w, u = EXT[id], words(l, 'ext', id), UI[l['id']]
    own = bool(w); en = '' if own else english(l)
    if not own:  # the English words, or what the list and the README say
        known = words(EN, 'ext', id); name = e['name'] if [x['name'] for x in EXT.values()].count(e['name']) == 1 else f'{e["name"]} ({id})'
        if known: warn.append(f'{l["id"]}/{id}: no words yet, the page is in English')
        elif l is EN: warn.append(f'{id}: no words yet, its pages say in English what the README says')
        w = dict(known or dict(line=e['short'].rstrip('.'), problem=[e['short']], told=e['about'], qa=[], limits=e['lacks']))
        w['title'] = u['plain_title'].format(name=name); w['description'] = u['plain_desc'].format(name=name) if l is not EN else clip(f'{name} for Pterodactyl v2: {bare(e["short"])}', 158)
    elif l is EN and SEEN.get(id) != e['fingerprint']: warn.append(f'{id}: the README changed since its words were written. Read it, then: python tools/seen.py {id}')
    parts = []; md = []; mixed = False
    for f in e['features']:
        t = w.get('features', {}).get(f['head']); foreign = '' if t and own else english(l)
        if own and foreign: mixed = True; warn.append(f'{l["id"]}/{id}: feature not translated: {f["head"]}')
        t = t or (f['head'], f['text'])
        wide = [s for s in f['shots'] if (lambda z: z[0] > z[1] * .9)(Image.open(at('cache', id, 'art', s[1])).size)]; kind = 'wide' if len(wide) == len(f['shots']) else 'tall'
        fit = '(max-width:900px) 100vw, 760px' if kind == 'wide' else '(max-width:900px) 100vw, 460px'
        shots = ''.join(f'<a class="shot" href="{ROOT}p/{id}/{s.rsplit(".", 1)[0]}-{big(id, s)}.webp">{picture(id, s, a if l is EN else f"{e["name"]}: {t[0]}", fit)}</a>' for a, s in f['shots'])
        parts.append(f'<article class="feature {kind}"><div{foreign}><h3>{rich(t[0])}</h3>{f"<p>{rich(t[1])}</p>" if t[1] else ""}</div><div class="shots">{shots}</div></article>'); md.append(plain(f'### {t[0]}\n\n{t[1]}'))
    if e['both']:
        shots = ''.join(f'<a class="shot {s.split(".")[0]}" href="{ROOT}p/{id}/{s.rsplit(".", 1)[0]}-{big(id, s)}.webp">{picture(id, s, u["arabic_alt" if "arabic" in s else "phone_alt" if "phone" in s else "shot_alt"].format(name=e["name"]), "(max-width:900px) 70vw, 700px" if "phone" not in s else "(max-width:900px) 26vw, 280px")}</a>' for s in e['both'])
        parts.append(f'<article class="feature both"><div><h3>{u["arabic_phone_h"]}</h3><p>{u["arabic_phone_p"]}</p></div><div class="shots">{shots}</div></article>')
    if len(parts) > 5: parts[4:] = [f'<details class="more"><summary><span>{u["more_features"].format(n=len(parts) - 4)}</span></summary>{"".join(parts[4:])}</details>']
    trail, crumb = crumbs(l, (u['nav_extensions'], 'extensions'), (e['name'], 'extensions/' + id)); qa, faq = questions(l, w['qa']); front = 'arabic.webp' if l['id'] == 'ar' and 'arabic.webp' in e['art'] else 'page.webp' if 'page.webp' in e['art'] else (e['features'][0]['shots'][0][1] if e['features'] and e['features'][0]['shots'] else None)
    top = f'<div class="wrap hero with"><div>{trail}<h1>{esc(e["name"])} <span{en}>{rich(w["line"])}</span></h1></div>' + (f'<div class="front">{picture(id, front, u["shot_alt"].format(name=e["name"]), "(max-width:900px) 100vw, 760px", True)}</div>' if front else '') + '</div>'
    games = [g for g, (_, ids) in PLAN['games'].items() if id in ids]; install = f'byp install {id}'
    vers = [f'<h3>{u["version"].format(v=v)}</h3><ul lang="en" dir="ltr">' + ''.join(f'<li>{rich(n)}</li>' for n in ns) + '</ul>' for v, ns in e['notes'] if ns]
    vers = ''.join(vers[:1]) + (f'<details class="more"><summary><span>{u["earlier"]}</span></summary>{"".join(vers[1:])}</details>' if vers[1:] else '')
    note = u['part_note' if own else 'plain_note'] if l is not EN and (mixed or not own) else ''; said = w.get('told') or [(False, p) for p in w['problem']]  # sentences and points in the order they were written
    body = (f'<p class="wrap still">{note}</p>\n' if note else '') + f'''<section class="wrap split"><h2>{u['problem_h']}</h2><div{en}>{''.join('<ul class="plain">' + ''.join(f'<li>{rich(t)}</li>' for _, t in some) + '</ul>' if point else '<div class="lead">' + ''.join(f'<p>{rich(t)}</p>' for _, t in some) + '</div>' for point, some in groupby(said, lambda x: x[0]))}</div></section>
<section class="wrap" id="install"><div class="box split"><div><h2>{u['install_h']}</h2><p>{rich(u['install_p'])}</p></div><div>{command(l, install)}<p>{rich(u['install_first'])}</p>{command(l, CURL)}<p>{u['needs'].format(panel=e['panel'])} <a href="{link(l, 'guides/install')}">{u['install_more']}</a></p></div></div></section>
''' + (f'<section class="wrap" id="features"><h2>{u["features_h"]}</h2>{"".join(parts)}</section>\n' if parts else '') + limits(l, w['limits'], at=en) + qa.replace('<div class="qa">', f'<div class="qa"{en}>') + f'''
<section class="wrap split" id="versions"><div><h2>{u['versions_h']}</h2><p>{u['newest'].format(v=e['version'], date=day(l, e['date']))} {u['changes_en']}</p><p><a href="{GITHUB}{id}/releases">{u['all_versions']}</a></p></div><div class="notes">{vers}</div></section>
''' + (f'<section class="wrap split"><h2>{u["games_h"]}</h2><ul class="tags">' + ''.join(f'<li><a href="{link(l, "games/" + g)}">{esc(PLAN["games"][g][0])}</a></li>' for g in games) + '</ul></section>' if games and len(games) else '') + f'''
<section class="wrap split"><h2>{u['related_h']}</h2><ul class="rows">{''.join(row(l, r) for r in PLAN['related'].get(id, []) if r in EXT)}</ul></section>
<section class="wrap split"><h2>{u['source_h']}</h2><div><p>{u['source_p']}</p><p class="ends"><a href="{GITHUB}{id}">{u['source_link'].format(name=esc(e['name']))}</a><a href="{GITHUB}{id}/issues">{u['report_link']}</a></p></div></section>'''
    app = {'@type': 'SoftwareApplication', 'name': e['name'], 'description': w['description'], 'url': url(l, 'extensions/' + id), 'applicationCategory': 'UtilitiesApplication', 'operatingSystem': 'Linux', 'softwareVersion': e['version'], 'softwareRequirements': f'Pterodactyl panel {e["panel"]} or newer', 'datePublished': e['date'], 'downloadUrl': e['file'],
           'license': f'{GITHUB}{id}/blob/main/LICENSE', 'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'EUR'}, 'author': {'@type': 'Organization', 'name': 'Zrzur', 'url': SET['zrzur']}}
    if (img := share('ext', id)): app['image'] = BASE + img
    say = plain if not own and not words(EN, 'ext', id) else str
    text = f'# {e["name"]}: {say(w["line"])}\n\n' + (note + '\n\n' if note else '') + '\n\n'.join(md_list(say(t) for _, t in some) if point else '\n\n'.join(say(t) for _, t in some) for point, some in groupby(said, lambda x: x[0])) + f'\n\n## {u["install_h"]}\n\n    {install}\n\n{u["install_first"]}\n\n    {CURL}\n\n{u["needs"].format(panel=e["panel"])}\n\n## {u["features_h"]}\n\n' + '\n\n'.join(md) + f'\n\n## {u["limits_h"]}\n\n{md_list(map(say, w["limits"]))}\n{md_qa(l, w["qa"])}\n\n## {u["versions_h"]}\n\n{u["newest"].format(v=e["version"], date=day(l, e["date"]))}\n\n{GITHUB}{id}'
    page(l, 'extensions/' + id, w['title'], w['description'], id if id in SKIES else 'extensions', top, body, text, (app, crumb, faq), img, cls='withfront')
def clip(t, most): return t if len(t) <= most else t[:most].rsplit(' ', 1)[0].rstrip(' ,;:.') + '.'
def big(id, s): w, h = Image.open(at('cache', id, 'art', s)).size; return min(w, 1600 if w > h else 1000)

def game_page(l, g):
    global NOW; NOW = l; name, ids = PLAN['games'][g]; w, u = words(l, 'games', g), UI[l['id']]
    if not w: return
    ids = [i for i in ids if i in EXT and i in w['helps']]; trail, crumb = crumbs(l, (u['nav_games'], 'games'), (name, 'games/' + g)); qa, faq = questions(l, w['qa'])
    helps = ''
    for n, i in enumerate(ids):
        e = EXT[i]; front = 'arabic.webp' if l['id'] == 'ar' and 'arabic.webp' in e['art'] else 'page.webp'; shot, shown = PLAN['shots'].get(i, {}).get(g, [front, PLAN['shots'].get(i, {}).get('*', name)]); right = shown == name and shot in e['art']  # no picture is better than one of another game
        helps += f'<article class="help{"" if right else " bare"}"><div>{icon(i, 52)}<h3><a href="{link(l, "extensions/" + i)}">{esc(e["name"])}</a></h3><p>{rich(w["helps"][i])}</p>{command(l, "byp install " + i)}</div>' + (f'<a class="shot crop" href="{link(l, "extensions/" + i)}">{picture(i, shot, u["shot_alt"].format(name=e["name"]), "(max-width:900px) 100vw, 640px")}</a>' if right else '') + '</article>'
    general = [i for i in PLAN['general'] if i in EXT and i not in ids]
    body = f'''<section class="wrap split"><h2>{u['problem_h']}</h2><div class="lead">{''.join(f'<p>{rich(p)}</p>' for p in w['problem'])}</div></section>
<section class="wrap"><h2>{u['game_helps_h'].format(game=esc(name))}</h2>{helps}</section>
<section class="wrap split"><h2>{u['game_general_h']}</h2><ul class="rows two">{''.join(row(l, i) for i in general)}</ul></section>
''' + limits(l, w['limits']) + qa + f'<section class="wrap split"><h2>{u["nav_games"]}</h2><ul class="tags">' + ''.join(f'<li><a href="{link(l, "games/" + o)}">{esc(PLAN["games"][o][0])}</a></li>' for o in PLAN['games'] if o != g and words(EN, 'games', o)) + f'</ul></section><p class="wrap small">{u["game_not"].format(game=esc(name))}</p>'
    text = f'# {name}: {w["line"]}\n\n' + '\n\n'.join(w['problem']) + f'\n\n## {u["game_helps_h"].format(game=name)}\n\n' + md_list(f'[{EXT[i]["name"]}]({url(l, "extensions/" + i)}): {w["helps"][i]}' for i in ids) + f'\n\n## {u["limits_h"]}\n\n{md_list(w["limits"])}\n{md_qa(l, w["qa"])}'
    page(l, 'games/' + g, w['title'], w['description'], 'game-' + g, f'<div class="wrap hero"><div>{trail}<h1>{esc(name)} <span>{rich(w["line"])}</span></h1></div></div>', body, text, (crumb, faq), share('game', g), tall=True)

def groups(l, tag='h2'):
    u, out, md, left = UI[l['id']], '', '', set(EXT)
    for k, ids in list(PLAN['groups'].items()) + [('more', sorted(set(EXT) - {i for v in PLAN['groups'].values() for i in v}))]:
        ids = [i for i in ids if i in EXT]
        if ids: out += f'<section class="group" id="{k}"><{tag}>{u["g_" + k]}</{tag}><ul class="rows three">{"".join(row(l, i, tag="h3" if tag == "h2" else "h4") for i in ids)}</ul></section>'; md += f'\n## {u["g_" + k]}\n\n' + md_list(f'[{EXT[i]["name"]}]({url(l, "extensions/" + i)}): {plain(short(l, i))}' for i in ids) + '\n'
    return out, md
def windows(l, ids): return '<ul class="windows">' + ''.join(f'<li><a href="{link(l, "games/" + g)}" style="--sky:{SKIES["game-" + g]["sky"]};--edge:{SKIES["game-" + g]["edge"]}"><span>{esc(PLAN["games"][g][0])}</span><img src="{ROOT}w/game-{g}-narrow.svg" width="640" height="400" alt="" loading="lazy"></a></li>' for g in ids if words(EN, 'games', g)) + '</ul>'
def other_pages(l):
    global NOW; NOW = l; u, P, n = UI[l['id']], PAGES[l['id']], len(EXT); fill = lambda t: t.replace('{count}', str(n)).replace('{others}', str(n - ('roost' in EXT)))  # others: all but the theme
    guides = [(g, words(l, 'guides', g) or words(EN, 'guides', g)) for g in PLAN['guides'] if words(EN, 'guides', g)]; guide_rows = '<ul class="rows two big">' + ''.join(f'<li><div><h3><a href="{link(l, "guides/" + g)}">{esc(w["name"])}</a></h3><p>{rich(w["description"])}</p></div></li>' for g, w in guides) + '</ul>'
    newest = sorted(EXT.values(), key=lambda e: (e['date'], number(e['version'])), reverse=True)
    s = P['start']; listed, md = groups(l, 'h3')
    view = next((f for f in (['arabic.webp'] if l['id'] == 'ar' else []) + ['page.webp'] if 'roost' in EXT and f in EXT['roost']['art']), None)
    roost = f'''<section class="wrap show"><div><h2>{s['roost_h']}</h2><p>{s['roost_p']}</p><p><a href="{link(l, 'extensions/roost')}">{s['roost_link']}</a></p></div><a class="shot" href="{link(l, 'extensions/roost')}">{picture('roost', view, u['shot_alt'].format(name='Roost'), '(max-width:900px) 100vw, 760px')}</a></section>\n''' if view else ''
    top = f'<div class="wrap hero start"><h1>{s["h1"]}</h1><p>{fill(s["lead"])}</p>{command(l, CURL)}</div>'
    body = f'''<section class="wrap"><div class="over"><h2>{s['windows_h']}</h2><a href="{link(l, 'games')}">{s['windows_all']}</a></div>{windows(l, PLAN['windows'])}</section>
<section class="wrap" id="list"><h2>{s['list_h']}</h2>{listed}</section>
{roost}<section class="wrap split"><h2>{s['back_h']}</h2><div class="lead">{''.join(f'<p>{rich(p)}</p>' for p in s['back_p'])}</div></section>
<section class="wrap split"><h2>{s['young_h']}</h2><ul class="plain">{''.join(f'<li>{rich(x)}</li>' for x in s['young'])}</ul></section>
''' + (f'<section class="wrap split"><h2>{s["guides_h"]}</h2>{guide_rows}</section>' if guides else '')
    site = {'@type': 'WebSite', 'name': 'Byteprint', 'url': BASE + (l['dir'] + '/' if l['dir'] else ''), 'inLanguage': l['tag'], 'publisher': {'@type': 'Organization', 'name': 'Zrzur', 'url': SET['zrzur']}}
    page(l, '', fill(s['title']), fill(s['description']), 'start', top, body, f'# {s["h1"]}\n\n{fill(s["lead"])}\n\n    {CURL}\n{md}\n## {s["young_h"]}\n\n{md_list(s["young"])}', (site,), share('page', 'start'))
    def simple(k, body, text, more=()):
        p = P[k]; trail, crumb = crumbs(l, (p['h1'], k))
        page(l, k, fill(p['title']), fill(p['description']), k, f'<div class="wrap hero"><div>{trail}<h1>{p["h1"]} <span>{rich(fill(p["lead"]))}</span></h1></div></div>', body, f'# {p["h1"]}\n\n{fill(p["lead"])}\n{text}', (crumb, *more), share('page', k) or share('page', 'start'))
    listed, md = groups(l); simple('extensions', f'<div class="wrap">{listed}</div>', md)
    also = [(name, words(l, 'games', g) or words(EN, 'games', g), [i for i in ids if i in EXT]) for g, (name, ids) in PLAN['small_games'].items()]
    simple('games', f'<section class="wrap">{windows(l, PLAN["games"])}</section><section class="wrap split"><div><h2>{u["small_games_h"]}</h2><p>{u["small_games_p"]}</p></div><ul class="plain">' + ''.join(f'<li><h3>{esc(name)}</h3><p>{rich(w["line"])}</p><p class="ends">' + ''.join(f'<a href="{link(l, "extensions/" + i)}">{esc(EXT[i]["name"])}</a>' for i in ids) + '</p></li>' for name, w, ids in also) + '</ul></section>', '\n' + md_list(f'{name}: {w["line"]}' for name, w, _ in also) + '\n' + md_list(f'[{PLAN["games"][g][0]}]({url(l, "games/" + g)})' for g in PLAN['games'] if words(EN, 'games', g)))
    if guides: simple('guides', f'<section class="wrap">{guide_rows}</section>'.replace('<h3>', '<h2>').replace('</h3>', '</h2>'), '\n' + md_list(f'[{w["name"]}]({url(l, "guides/" + g)}): {w["description"]}' for g, w in guides))
    simple('new', '<section class="wrap">' + (f'<p>{u["changes_en"]}</p>' if u['changes_en'] else '') + '<ul class="news">' + ''.join(f'<li>{icon(e["id"])}<div><h2><a href="{link(l, "extensions/" + e["id"])}">{esc(e["name"])} <bdi>{e["version"]}</bdi></a></h2><p class="date">{day(l, e["date"])}</p><ul lang="en" dir="ltr">' + ''.join(f'<li>{rich(x)}</li>' for x in (e['notes'][0][1] if e['notes'] else [])[:4]) + '</ul></div></li>' for e in newest) + '</ul></section>', '\n' + md_list(f'{e["name"]} {e["version"]} ({e["date"]})' for e in newest))
def guide_page(l, g):
    global NOW; NOW = l; w, u = words(l, 'guides', g), UI[l['id']]
    if not w: return
    body, md, parts = '', '', []
    for kind, value in w['blocks']:
        if kind == 'h': key = f'part-{len(parts) + 1}'; parts.append((key, value)); body += f'<h2 id="{key}">{rich(value)}</h2>'; md += f'\n## {value}\n'
        elif kind == 'p': body += f'<p>{rich(value)}</p>'; md += f'\n{value}\n'
        elif kind == 'line': body += command(l, value); md += f'\n    {value}\n'
        elif kind == 'code': body += f'<pre dir="ltr" tabindex="0"><code>{esc(value)}</code></pre>'; md += f'\n```\n{value}\n```\n'
        elif kind == 'list': body += '<ul class="plain">' + ''.join(f'<li>{rich(x)}</li>' for x in value) + '</ul>'; md += '\n' + md_list(value) + '\n'
        elif kind == 'steps': body += '<ol class="steps">' + ''.join(f'<li>{rich(x)}</li>' for x in value) + '</ol>'; md += '\n' + '\n'.join(f'{i + 1}. {x}' for i, x in enumerate(value)) + '\n'
        elif kind == 'table': body += '<div class="table" tabindex="0"><table><thead><tr>' + ''.join(f'<th scope="col">{rich(x)}</th>' for x in value[0]) + '</tr></thead><tbody>' + ''.join('<tr>' + ''.join(f'<td>{rich(x)}</td>' for x in r) + '</tr>' for r in value[1:]) + '</tbody></table></div>'; md += '\n' + '\n'.join('| ' + ' | '.join(r) + ' |' + ('\n' + '|---' * len(r) + '|' if i == 0 else '') for i, r in enumerate(value)) + '\n'
    trail, crumb = crumbs(l, (u['nav_guides'], 'guides'), (w['name'], 'guides/' + g)); qa, faq = questions(l, w.get('qa', []))
    side = '<ul class="side">' + ''.join(f'<li><a href="#{k}">{rich(t)}</a></li>' for k, t in parts) + '</ul>'
    page(l, 'guides/' + g, w['title'], w['description'], 'guides', f'<div class="wrap hero"><div>{trail}<h1>{esc(w["name"])} <span>{rich(w["line"])}</span></h1></div></div>', f'<div class="wrap guide"><nav aria-label="{esc(w["name"])}">{side}</nav><article>{body}</article></div>{qa}', f'# {w["name"]}\n\n{w["line"]}\n{md}{md_qa(l, w.get("qa", []))}', (crumb, faq), share('page', 'guides') or share('page', 'start'))

def files():
    for d, s in (('w', 'worlds'), ('f', 'fonts')): shutil.copytree(at('art', s), os.path.join(OUT, d), ignore=shutil.ignore_patterns('skies.json', *(f'{f[:-5]}-*.svg' for f in os.listdir(at('words', 'en', 'ext')) if '@' not in f and f[:-5] not in EXT)), dirs_exist_ok=True)  # nothing of an extension that is not public yet
    os.makedirs(os.path.join(OUT, 'i'), exist_ok=True); [shutil.copy(at('art', f), os.path.join(OUT, 'i', f)) for f in ('mark.svg', 'tab.svg')]
    for id in EXT: shutil.copy(EXT[id]['icon'] or at('art', 'tab.svg'), os.path.join(OUT, 'i', id + '.svg'))
    write('style.css', read('style.css').replace('url(f/', f'url({ROOT}f/')); write('copy.js', read('copy.js')); write('.nojekyll', '')
    write('robots.txt', f'User-agent: *\nAllow: /\n\nSitemap: {BASE}sitemap.xml\n')
    write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + ''.join(f'<url><loc>{BASE}{p}</loc>' + (f'<lastmod>{EXT[m["path"].split("/")[1]]["date"]}</lastmod>' if m['path'].startswith('extensions/') and m['path'].count('/') == 2 else '') + ''.join(f'<xhtml:link rel="alternate" hreflang="{t}" href="{BASE}{o}"/>' for t, o in m['others']) + '</url>\n' for p, m in made.items()) + '</urlset>\n')
    line = lambda p, m: f'- [{m["title"]}]({BASE}{p}index.md): {m["desc"]}'; mine = {p: m for p, m in made.items() if m['lang'] == 'en'}; of = lambda a: '\n'.join(line(p, m) for p, m in mine.items() if p.startswith(a) and p != a)
    write('llms.txt', f'''# Byteprint

> {len(EXT)} free extensions and a theme for the game panel Pterodactyl v2, and the tool byp that installs, checks, updates and undoes them. Made by Zrzur, a volunteer project. Needs panel 2.0 or newer on Linux; it does not run on panel v1.

Every page exists as plain Markdown: put index.md behind its address. The same pages exist in {", ".join(l['name'] + (f' (/{l["dir"]}/)' if l['dir'] else '') for l in LANGS)}. Each page says what an extension cannot do and what was not tried.

Install byp: `{CURL}`
Install an extension: `byp install <name>`

## Extensions

{of('extensions/')}

## Games

{of('games/')}

## Guides

{of('guides/')}

## More

- [What is new]({BASE}new/index.md): newest versions
- [Source on GitHub]({GITHUB})
- [Zrzur]({SET['zrzur']})
''')
    with ThreadPoolExecutor(4) as pool: list(pool.map(lambda j: shrink(j[0], os.path.join(at('cache', '_pictures'), j[1]), j[2], j[3]), jobs))
    for _, name, *_ in jobs: os.makedirs(os.path.dirname(os.path.join(OUT, name)), exist_ok=True); shutil.copy2(os.path.join(at('cache', '_pictures'), name), os.path.join(OUT, name))
def moved(new):
    """For a new home: every old address leads to the new one, for people and for search engines."""
    global OUT; new = new.rstrip('/') + '/'; re.fullmatch(r'https://[a-z0-9.-]+/([\w.-]+/)*', new) or safe.stop('the new address has to begin with https://'); paths = [re.sub(r'^' + re.escape(BASE), '', x) for x in re.findall(r'<loc>([^<]+)</loc>', read('out', 'sitemap.xml'))]; OUT = at('out-moved'); shutil.rmtree(OUT, ignore_errors=True)
    say = lambda to: f'<!doctype html><html lang="en"><meta charset="utf-8"><title>Byteprint has moved</title><link rel="canonical" href="{to}"><meta http-equiv="refresh" content="0; url={to}"><p>This page has moved to <a href="{to}">{to}</a></p></html>\n'
    for p in paths: write(p + 'index.html', say(new + p))
    write('404.html', say(new)); write('.nojekyll', ''); write('robots.txt', 'User-agent: *\nAllow: /\n'); print(len(paths), 'old addresses lead to', new)
def main():
    shutil.rmtree(OUT, ignore_errors=True)
    for l in LANGS:
        other_pages(l)
        for g in PLAN['games']: game_page(l, g)
        for g in PLAN['guides']: guide_page(l, g)
        for id in EXT: ext_page(l, id)
    u = UI['en']; page(EN, '404', u['lost_h'], u['lost_p'], 'lost', f'<div class="wrap hero"><div><h1>{u["lost_h"]} <span>{u["lost_p"]}</span></h1></div></div>', '<section class="wrap"><ul class="tags">' + ''.join(f'<li><a href="{ROOT}{l["dir"] + "/" if l["dir"] else ""}" lang="{l["tag"]}">{l["name"]}</a></li>' for l in LANGS) + '</ul></section>', '', index=False)
    files(); print(len(made), 'pages,', len(jobs), 'pictures'); [print('  ' + w) for w in dict.fromkeys(warn)]
STYLE = hashlib.sha1((read('style.css') + read('copy.js')).encode()).hexdigest()[:8]
if __name__ == '__main__': moved(sys.argv[2]) if sys.argv[1:2] == ['--moved'] else main()
