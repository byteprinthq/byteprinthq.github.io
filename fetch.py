"""Gets the public list and a shallow copy of every released extension: python fetch.py [folder with working copies, only for pictures GitHub does not have yet]"""
import json, os, subprocess, sys, shutil, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import safe
HERE = os.path.dirname(os.path.abspath(__file__)); CACHE = os.path.join(HERE, 'cache')
SET = json.load(open(os.path.join(HERE, 'settings.json'), encoding='utf8'))
def get(repo):
    at, url = os.path.join(CACHE, repo), f"https://github.com/{SET['org']}/{repo}.git"
    git = lambda *a: subprocess.run(['git', '-c', 'core.autocrlf=false', '-c', 'core.symlinks=false', '-c', 'protocol.allow=never', '-c', 'protocol.https.allow=always', *a], capture_output=True, text=True, encoding='utf8', timeout=120, env={**os.environ, 'GIT_TERMINAL_PROMPT': '0', 'GCM_INTERACTIVE': 'never'})
    if os.path.isdir(os.path.join(at, '.git')): r = git('-C', at, 'fetch', '-q', '--depth', '1', 'origin', 'main'); r = r if r.returncode else git('-C', at, 'reset', '-q', '--hard', 'FETCH_HEAD')
    else:
        for wait in (0, 5, 20):
            time.sleep(wait); shutil.rmtree(at, ignore_errors=True); r = git('clone', '-q', '--depth', '1', '-b', 'main', url, at)
            if not r.returncode: break
    return repo, r.returncode, r.stderr.strip()[-200:]
def main():
    os.makedirs(CACHE, exist_ok=True)
    data = urllib.request.urlopen(SET['list'], timeout=30).read(); listed = json.loads(data)
    repos = [*safe.entries(listed, SET['org']), 'byteprint']; bad = missing = 0
    open(os.path.join(CACHE, 'list.json'), 'wb').write(data)
    with ThreadPoolExecutor(6) as pool:
        for repo, code, why in pool.map(get, repos):
            if not code: continue
            # one the site has words for must be there; a new one gets a page from its entry on the list until its repository can be read
            known = repo == 'byteprint' or os.path.exists(os.path.join(HERE, 'words', 'en', 'ext', repo + '.json')); bad += known; missing += 1; print('NOT FETCHED' if known else 'not fetched, new, does not stop the site:', repo, why)
    spare = sys.argv[1] if len(sys.argv) > 1 else None
    for repo in repos:
        cover = os.path.join(CACHE, repo, 'art', 'cover.png')
        if os.path.exists(cover): continue
        own = spare and os.path.join(spare, repo, 'art', 'cover.png')
        if own and os.path.exists(own): shutil.copy(own, cover); print('title picture from the working copy:', repo)
        elif repo != 'byteprint': print('no title picture:', repo)
    print(len(repos) - missing, 'of', len(repos), 'repositories'); return 1 if bad else 0
if __name__ == '__main__': sys.exit(main())
