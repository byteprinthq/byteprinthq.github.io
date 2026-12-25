"""What may come from the repositories into the site. The list, the READMEs, the pictures: all of it is read as data somebody else could have changed.
What has a fixed form (names, versions, addresses, pictures, the install command) stops the build when it has another one. Free text is escaped."""
import os, re, sys
import xml.etree.ElementTree as xml
from html.parser import HTMLParser
from urllib.parse import urlparse
ID = re.compile(r'[a-z][a-z0-9]*(-[a-z0-9]+)*'); VERSION = re.compile(r'\d{1,4}\.\d{1,4}\.\d{1,4}'); PICTURE = re.compile(r'[a-z0-9][a-z0-9_-]{0,60}\.(webp|png|jpg)')
UNSEEN = re.compile('[\x00-\x08\x0b-\x1f\x7f-\x9f\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]')  # signs nobody sees, or that turn the order of letters round
def stop(why): sys.exit('STOPPED, nothing is published: ' + why)
def shown(x): return ascii(x)[:140]
def text(t): return UNSEEN.sub('', t.replace('\r\n', '\n'))
def ident(id):
    if not isinstance(id, str) or len(id) > 40 or not ID.fullmatch(id): stop(f'{shown(id)} is no name of an extension (small letters, digits and single hyphens)')
    return id
def entry(e, org):
    """One extension of the public list. Only what the site uses is taken over."""
    if not isinstance(e, dict): stop('list.json: an entry is no object')
    id = ident(e.get('id')); say = lambda k: stop(f'list.json, {id}: "{k}" is not as it should be: {shown(e.get(k))}'); out = {'id': id}
    for k in ('name', 'version', 'date', 'description', 'file', 'panel'):
        if not isinstance(e.get(k), str): say(k)
        out[k] = e[k]
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 .&'-]{0,39}", e['name']): say('name')
    if not VERSION.fullmatch(e['version']): say('version')
    if not re.fullmatch(r'20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])', e['date']): say('date')
    if not re.fullmatch(r'[\^~>=]{0,2}\d{1,3}(\.\d{1,3}){0,2}', e['panel']): say('panel')
    if e['file'] != f"https://github.com/{org}/{id}/releases/download/v{e['version']}/{id}-{e['version']}.byp": say('file')
    if text(e['description']) != e['description'] or not 1 <= len(e['description']) <= 300 or '\n' in e['description']: say('description')
    return out
def entries(data, org):
    if not isinstance(data, dict) or not isinstance(data.get('extensions'), list): stop('list.json has no list of extensions')
    out = {}
    for e in data['extensions']:
        e = entry(e, org)
        if e['id'] in out: stop(f'list.json names {e["id"]} twice')
        out[e['id']] = e
    return out
def inside(folder, *parts):
    """The path of a file that really lies in this folder, not behind a link that leads out of it."""
    p = os.path.join(folder, *parts); real, home = os.path.realpath(p), os.path.realpath(folder)
    if os.path.lexists(p) and (os.path.islink(p) or os.path.commonpath([real, home]) != home): stop(f'{"/".join(parts)} in {os.path.basename(folder)} leads out of its folder')
    return p
def same_command(own, readme):
    """The command people paste as root is written in settings.json. The README of byp has to say the same, letter for letter."""
    there = {l.strip(' `$\t') for l in readme.splitlines() if 'install.sh' in l and re.search(r'\b(curl|wget|sh|bash)\b', l)}
    if there != {own}: stop(f'the install command in the README of byp is not the one in settings.json.\n  settings.json: {own}\n  README:        ' + ('\n                 '.join(map(shown, sorted(there))) or 'none') + '\nLook why. Change settings.json by hand only when the new command is right.')
    return own
OURS = ('github.com', 'zrzur.com')
def address(url, org):
    """An address a sentence may lead to: a page of this site, our place on GitHub, or zrzur.com."""
    if re.fullmatch(r'/([a-z0-9-]+/?)*(#[a-z0-9-]+)?', url): return True
    if not re.fullmatch(r'https://[A-Za-z0-9./_#-]+', url) or '..' in url: return False
    u = urlparse(url); return u.netloc == 'zrzur.com' or u.netloc == 'github.com' and (u.path + '/').startswith(f'/{org}/')
SVG = set('svg path rect circle ellipse line polyline polygon g mask clipPath defs title'.split())
SVG_KEYS = set('viewBox width height fill fill-rule clip-rule stroke stroke-width stroke-linecap stroke-linejoin stroke-dasharray stroke-miterlimit opacity fill-opacity stroke-opacity d x y x1 y1 x2 y2 cx cy r rx ry points transform id mask clip-path role'.split())
def drawing(path):
    """An icon: only shapes. No scripts, styles, links, pictures or anything from outside."""
    raw = open(path, 'rb').read(); name = '/'.join(os.path.normpath(path).split(os.sep)[-3:])
    if len(raw) > 60000: stop(f'{name} is too large for an icon')
    if b'<!' in raw or b'<?' in raw.lstrip()[5:]: stop(f'{name}: a declaration has no place in an icon')
    try: root = xml.fromstring(raw)
    except Exception as e: stop(f'{name} is no drawing: {e}')
    for el in root.iter():
        kind = str(el.tag).removeprefix('{http://www.w3.org/2000/svg}')
        if kind not in SVG: stop(f'{name}: <{shown(kind)}> has no place in an icon')
        for k, v in el.attrib.items():
            if k not in SVG_KEYS or ':' in v or 'url(' in v and not re.fullmatch(r'url\(#[\w-]+\)', v): stop(f'{name}: {shown(k)}={shown(v)} has no place in an icon')
    return path
TAGS = set('html head meta title link script body a header div img nav details summary span ul ol li h1 h2 h3 h4 picture source main section article footer p code wbr button strong pre table thead tbody tr th td bdi'.split())
KEYS = set('lang dir charset name content property rel href type as crossorigin src defer class style width height alt id media srcset hreflang loading decoding sizes fetchpriority tabindex scope hidden'.split())
class Look(HTMLParser):
    def __init__(s, base): super().__init__(convert_charrefs=True); s.base, s.root, s.found, s.data, s.inside = base, urlparse(base).path, [], [], False
    def handle_starttag(s, t, attrs):
        a = dict(attrs)
        if t not in TAGS: s.found.append(f'tag <{shown(t)}>')
        for k, v in attrs:
            if k not in KEYS and not k.startswith(('data-', 'aria-')): s.found.append(f'<{t} {shown(k)}>')
            if k in ('href', 'src', 'srcset'):
                for u in [p.strip().split(' ')[0] for p in v.split(',')] if k == 'srcset' else [v]:
                    here = u.startswith(s.root) and not u.startswith('//') or u.startswith('#') or u.startswith(s.base)
                    if not here and not (t == 'a' and address(u, ORG)): s.found.append(f'address {shown(u)}')
            if k == 'style' and not re.fullmatch(r'(--(sky|edge):#[0-9a-f]{6};?)+', v or ''): s.found.append(f'style {shown(v)}')
        if t == 'meta' and 'http-equiv' in a: s.found.append('meta http-equiv')
        if t == 'script':
            if a.get('type') == 'application/ld+json' and 'src' not in a: s.inside = True; s.data.append('')
            elif a.get('src') != s.root + 'copy.js': s.found.append('a script that is not ours')
    def handle_endtag(s, t):
        if t == 'script': s.inside = False
    def handle_data(s, d):
        if s.inside: s.data[-1] += d
    def handle_comment(s, d): s.found.append('a comment')
ORG = 'byteprinthq'
def dangers(page, base):
    """Everything on a finished page that this site never writes: other tags, scripts, attributes, addresses."""
    import json
    q = Look(base); q.feed(page); q.close()
    for d in q.data:
        try: json.loads(d)
        except ValueError: q.found.append('broken data for search engines')
    return q.found
