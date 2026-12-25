"""Compares the words of a language with the English ones: python tools/check_words.py [language]... Says what is missing, changed or too long."""
import json, os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.stdout.reconfigure(encoding='utf8')
import build
W = build.at('words'); code = lambda t: sorted(re.findall(r'`[^`]+`', t)); holes = lambda t: sorted(re.findall(r'\{[a-z]+\}', t)); links = lambda t: sorted(re.findall(r'\]\(([^)]+)\)', t))
SHORT = {'zh-Hans': (38, 95)}
def flat(x, at=''):
    if isinstance(x, str): yield at, x
    elif isinstance(x, dict):
        for k, v in x.items(): yield from flat(v, f'{at}/{k}')
    else:
        for i, v in enumerate(x): yield from flat(v, f'{at}/{i}')
def check(lang):
    bad = []; titles = {}
    for kind in ('ui.json', 'pages.json', 'ext', 'games', 'guides'):
        for name in ([kind] if kind.endswith('.json') else [f'{kind}/{f}' for f in sorted(os.listdir(os.path.join(W, 'en', kind)))]):
            base = re.sub(r'(@.*)?\.json$', '', name.split('/')[-1]); live = '/' not in name or build.chosen(os.path.join(W, lang, kind), base) == name.split('/')[-1] and (kind != 'ext' or base in build.EXT)  # else it waits for a release
            en = json.load(open(os.path.join(W, 'en', name), encoding='utf8')); p = os.path.join(W, lang, name)
            if not os.path.exists(p): bad.append(f'{name}: missing'); continue
            try: tr = json.load(open(p, encoding='utf8'))
            except ValueError as e: bad.append(f'{name}: not JSON, {e}'); continue
            if kind == 'ext' and lang != 'en' and not live: en.pop('features', None); tr = {k: v for k, v in tr.items() if k not in ('short', 'features')}
            elif kind == 'ext' and lang != 'en':
                e = build.EXT[base]; en = {**en, 'short': e['short'], 'features': {f['head']: [f['head'], f['text']] for f in e['features']}}
            a, b = dict(flat(en)), dict(flat(tr))
            for k in a.keys() - b.keys(): bad.append(f'{name}: missing {k}')
            for k in b.keys() - a.keys(): bad.append(f'{name}: not in English {k}')
            for k in a.keys() & b.keys():
                x, y = a[k], b[k]
                if x and not y.strip(): bad.append(f'{name}: empty {k}')
                if set(code(x)) != set(code(y)) and not k.startswith('/features'): bad.append(f'{name}: code differs in {k}: {set(code(x)) ^ set(code(y))}')
                if holes(x) != holes(y) or links(x) != links(y): bad.append(f'{name}: place or link differs in {k}')
                if '/blocks/' in k and (k.endswith('/0') and k.count('/') == 3 or en['blocks'][int(k.split('/')[2])][0] in ('line', 'code')) and x != y: bad.append(f'{name}: must stay as it is: {k}')
                if re.search('[—–·→←•]|[Dd]iscord|ديسكورد|Дискорд', y): bad.append(f'{name}: a sign or word we do not use in {k}')
                if lang in ('ar', 'ru', 'zh-Hans') and len(x) > 25 and '/blocks/' not in k and not re.search({'ar': '[ء-ي]', 'ru': '[а-я]', 'zh-Hans': '[一-鿿]'}[lang], y): bad.append(f'{name}: not translated {k}')
                if lang != 'en' and x == y and len(x) > 40 and '/blocks/' not in k: bad.append(f'{name}: not translated {k}')
            for k, most in (('title', SHORT.get(lang, (68, 0))[0]), ('description', SHORT.get(lang, (0, 172))[1])):
                for s, t in b.items():
                    if s.endswith('/' + k) and len(t) > most: bad.append(f'{name}: {k} has {len(t)} characters, at most {most}')
                    if s.endswith('/' + k) and name != 'ui.json' and live:
                        if t in titles: bad.append(f'{name}: same {k} as {titles[t]}')
                        titles[t] = name
    return bad
if __name__ == '__main__':
    n = 0
    for lang in sys.argv[1:] or [l[0] for l in build.PLAN['languages']]:
        bad = check(lang); n += len(bad); print(lang, 'ok' if not bad else f'{len(bad)} to repair'); [print('  ' + b) for b in bad[:60]]
    sys.exit(1 if n else 0)
