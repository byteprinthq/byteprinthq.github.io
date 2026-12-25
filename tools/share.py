"""The pictures shown where a page of the site is shared (extensions bring their own title picture).
python tools/share.py draws the pages into shots/share/ and prints the plan for look.mjs; python tools/share.py take <folder> makes art/share/*.jpg out of the pictures."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); at = lambda *p: os.path.join(HERE, '..', *p); load = lambda *p: json.load(open(at(*p), encoding='utf8'))
def main():
    skies, plan = load('art', 'worlds', 'skies.json'), load('structure.json'); p = load('words', 'en', 'pages.json'); os.makedirs(at('shots', 'share'), exist_ok=True); todo = []
    todo += [('page-start', 'start', 'Byteprint', 'Extensions and a theme for Pterodactyl v2'), ('page-games', 'games', 'Tools for your game', 'Game servers on Pterodactyl v2'), ('page-extensions', 'extensions', 'All extensions', 'Sorted by what you want to do'), ('page-guides', 'guides', 'Guides', 'Install, set up, build your own'), ('page-new', 'new', 'What is new', 'The newest version of every extension')]
    todo += [(f'game-{g}', f'game-{g}', v[0], load('words', 'en', 'games', g + '.json')['line']) for g, v in plan['games'].items() if os.path.exists(at('words', 'en', 'games', g + '.json'))]
    for name, world, head, line in todo:
        s = skies[world]
        open(at('shots', 'share', name + '.html'), 'w', encoding='utf8').write(f'''<!doctype html><meta charset="utf-8"><style>@font-face{{font-family:R;font-weight:400;src:url(/f/rubik-latin-400.woff2)}}@font-face{{font-family:R;font-weight:700;src:url(/f/rubik-latin-700.woff2)}}
*{{margin:0;box-sizing:border-box}}body{{width:1280px;height:640px;overflow:hidden;background:{s["sky"]};color:#f3f1fb;font:400 34px/1.35 R;position:relative}}h1{{font:700 {92 if len(head) < 17 else 72}px/1.04 R;letter-spacing:-.02em;margin-bottom:18px}}.w{{position:absolute;left:76px;top:78px;width:1050px}}
img{{position:absolute;left:0;bottom:64px;width:1280px;height:300px;object-fit:cover;object-position:50% 100%}}.g{{position:absolute;inset:auto 0 0;height:66px;background:#1c1c2f}}p.f{{position:absolute;left:76px;bottom:24px;font-size:23px}}b{{color:#f1a967}}</style>
<div class="w"><h1>{head}</h1><p>{line}</p></div><img src="/w/{world}-wide.svg"><div class="g"></div><p class="f">Extensions for Pterodactyl v2, made by <b>Zrzur</b></p>''')
    json.dump([[f'/_share/{n}.html', 1280, 'share-' + n, 640] for n, *_ in todo], open(at('shots', 'plan-share.json'), 'w')); print(len(todo), 'pictures to draw')
def take(folder):
    from PIL import Image
    os.makedirs(at('art', 'share'), exist_ok=True)
    for f in os.listdir(folder):
        if f.startswith('share-'): Image.open(os.path.join(folder, f)).convert('RGB').save(at('art', 'share', f[6:-5] + '.jpg'), quality=86, optimize=True, progressive=True)
if __name__ == '__main__': take(sys.argv[2]) if sys.argv[1:2] == ['take'] else main()
