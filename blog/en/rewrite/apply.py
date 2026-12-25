#!/usr/bin/env python3
"""Apply rewrites in out/ to the Korea Plus blog.

For each post: GET the full post, save a backup in blog/en, PATCH only the
content, then GET again and check that status, publish time and title are
unchanged. The auth header is added by the network proxy, not here.
Usage: apply.py [post_id ...]   (default: all files in out/)
"""
import json, os, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
API = 'https://www.googleapis.com/blogger/v3/blogs/7766835476438578030/posts/'


def call(method, url, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method,
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req) as r:
        return json.load(r)


ids = sys.argv[1:] or sorted(f[:-5] for f in os.listdir(os.path.join(HERE, 'out')))
for pid in ids:
    new = open(os.path.join(HERE, 'out', pid + '.html')).read()
    before = call('GET', API + pid + '?view=AUTHOR&fetchBody=true')
    bk = os.path.join(HERE, '..', f'backup-{pid}-before-seo-rewrite.json')
    if not os.path.exists(bk):
        json.dump(before, open(bk, 'w'), ensure_ascii=False, indent=1)
    call('PATCH', API + pid, {'content': new})
    after = call('GET', API + pid + '?view=AUTHOR&fetchBody=true')
    same = all(before.get(k) == after.get(k) for k in ('status', 'published', 'title', 'url'))
    print(pid, after['status'], after['published'], 'unchanged' if same else 'CHANGED',
          'content ok' if 'Quick answer' in after['content'] else 'CONTENT MISSING')
