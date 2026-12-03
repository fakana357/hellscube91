# Builds public/index.html (single-file client) from client/ sources.
import os
ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = ['cube.js', 'fallback.js', 'engine.js', 'cards.js', 'ui.js', 'table.js', 'net.js', 'diag.js']

def page():
    os.chdir(os.path.join(ROOT, 'client'))
    h = open('index.html').read()
    if 'fallback.js' not in h:
        h = h.replace('<script src="engine.js"></script>', '<script src="fallback.js"></script>\n<script src="engine.js"></script>')
    pre = '<script>\nconst HC_ONLINE=true;\n</script>'
    for f in SRC:
        body = '<script>\n' + open(f).read().replace('</script', '<\\/script') + '\n</script>'
        if f == 'ui.js': body = pre + body
        h = h.replace(f'<script src="{f}"></script>', body)
    return h

if __name__ == '__main__':
    out = os.path.join(ROOT, 'public', 'index.html')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w').write(page())
    print(out, os.path.getsize(out) // 1024, 'KB')
