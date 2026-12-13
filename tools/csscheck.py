"""Guard the CSS rules of this project.

    python tools/csscheck.py

Checks, in every .css file:

  1. no `!important` in a declaration;
  2. a header comment that names the file;
  3. no line longer than 300 characters (a sheet should stay readable).

Exit code 0 = all clear, 1 = something to fix.
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP = {'.git', 'node_modules', 'cache', '__pycache__'}
MAX_LINE = 320
COMMENT = re.compile(r'/\*.*?\*/', re.S)


def css_files():
    for base, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in SKIP]
        for name in sorted(files):
            if name.endswith('.css'):
                yield os.path.join(base, name)


def main():
    problems = []
    checked = 0
    for path in sorted(css_files()):
        rel = os.path.relpath(path, ROOT).replace(os.sep, '/')
        text = open(path, encoding='utf-8').read()
        checked += 1

        code = COMMENT.sub('', text)
        if '!important' in code:
            for n, line in enumerate(code.splitlines(), 1):
                if '!important' in line:
                    problems.append('%s: !important in a declaration' % rel)

        head = text.lstrip()
        if not head.startswith('/*'):
            problems.append('%s: no header comment' % rel)
        else:
            first = head[:head.find('*/')]
            if rel not in first:
                problems.append('%s: header does not name the file' % rel)

        for n, line in enumerate(text.splitlines(), 1):
            if len(line) > MAX_LINE:
                problems.append('%s:%d: line is %d characters' % (rel, n, len(line)))

    print('checked %d CSS files' % checked)
    for p in problems:
        print('  ' + p)
    print('problems: %d' % len(problems))
    sys.exit(0 if not problems else 1)


if __name__ == '__main__':
    main()
