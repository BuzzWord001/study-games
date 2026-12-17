# Перед каждой публикацией: python release.py
# Ставит всем .js/.css во всех .html (портал, subject.html, topic.html, игры) метку версии ?v=..., чтобы браузер не показывал старые файлы из кэша,
# и пишет номер версии в уголок страницы (видно, что открылась свежая).
import re, glob, io, datetime
v = datetime.datetime.now().strftime("%d.%m %H:%M"); stamp = datetime.datetime.now().strftime("%Y%m%d%H%M")
for p in glob.glob("**/*.html", recursive=True):
    if "_src" in p: continue
    s = io.open(p, encoding="utf-8", newline="").read()
    s = re.sub(r'((?:src|href)="(?!https?:)[^"#?]+\.(?:js|css))(?:\?v=\d+)?"', r'\1?v=' + stamp + '"', s)
    if 'http-equiv="Cache-Control"' not in s:
        s = s.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta http-equiv="Cache-Control" content="no-cache">', 1)
    s = re.sub(r'\n?<div id="ver"[^<]*</div>', "", s)
    s = s.replace("</body>", '<div id="ver" style="position:fixed;right:6px;bottom:2px;font:600 10px system-ui;color:rgba(0,0,0,.45);pointer-events:none;z-index:9999">версия ' + v + "</div>\n</body>", 1)
    io.open(p, "w", encoding="utf-8", newline="").write(s); print(p)
print("версия", v)
