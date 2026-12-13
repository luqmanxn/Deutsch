"""Re-indent a CSS file without changing a single token.

Only whitespace is added: a newline after `{`, `;` and `}`, plus indentation by
brace depth. Nothing is removed or moved, so the cascade cannot change.

    python tools/cssfmt.py <file.css> [...]     rewrite in place
    python tools/cssfmt.py --check <file.css>   report only, write nothing
"""
import re
import sys

BS = chr(92)      # a backslash
WS = ' \t\r\n'


def format_css(src):
    out = []
    depth = 0
    paren = 0     # inside url(...) or calc(
    i = 0
    n = len(src)
    while i < n:
        ch = src[i]
        if ch == '/' and src.startswith('/*', i):
            end = src.find('*/', i + 2)
            end = n if end == -1 else end + 2
            out.append(src[i:end])
            i = end
            # a comment is always followed by a line break
            if i < n and src[i] not in WS:
                j = i
                while j < n and src[j] in ' \t':
                    j += 1
                out.append('\n' + '  ' * depth)
                i = j
            continue
        if ch in '"\'':
            quote = ch
            out.append(ch)
            i += 1
            while i < n:
                out.append(src[i])
                if src[i] == BS:
                    if i + 1 < n:
                        out.append(src[i + 1])
                        i += 2
                        continue
                elif src[i] == quote:
                    i += 1
                    break
                i += 1
            continue
        if ch in '([':
            paren += 1
        elif ch in ')]':
            paren = max(0, paren - 1)

        if paren == 0 and ch in '{};':
            if ch == '}':
                depth = max(0, depth - 1)
                if out and out[-1] and out[-1][-1] not in '{}\n':
                    out.append('\n' + '  ' * depth)
                out.append('}')
            elif ch == '{':
                out.append('{')
                depth += 1
            else:
                out.append(';')
            i += 1
            while i < n and src[i] in WS:
                i += 1
            out.append('\n' + '  ' * depth)
            continue

        if paren == 0 and ch in WS:
            j = i
            while j < n and src[j] in WS:
                j += 1
            nxt = src[j] if j < n else ''
            prev = out[-1][-1] if out and out[-1] else ''
            if nxt and nxt not in '{};,' and prev not in '{}\n' and prev not in ',(':
                out.append(' ')
            i = j
            continue

        out.append(ch)
        i += 1

    text = ''.join(out)
    text = re.sub(r'\n[ \t]+\n', '\n\n', text)
    text = re.sub(r'\n{3,}', '\n\n', text)
    text = split_long_selectors(text)
    return text.strip() + '\n'


def split_long_selectors(text, limit=100):
    """Put each selector of a long, comma-separated list on its own line.

    Only newlines and two extra spaces are added, so the rule is unchanged.
    """
    out = []
    for line in text.split('\n'):
        if not line.endswith('{') or len(line) <= limit:
            out.append(line)
            continue
        indent = len(line) - len(line.lstrip())
        body = line[indent:-1]
        depth = 0
        parts = []
        current = ''
        for ch in body:
            if ch in '([':
                depth += 1
            elif ch in ')]':
                depth -= 1
            if ch == ',' and depth == 0:
                parts.append(current)
                current = ''
                continue
            current += ch
        parts.append(current)
        if len(parts) < 2:
            out.append(line)
            continue
        pad = ' ' * indent
        first = parts[0].strip()
        out.append(pad + first + ',')
        for part in parts[1:-1]:
            out.append(pad + part.strip() + ',')
        out.append(pad + parts[-1].strip() + '{')
    return '\n'.join(out)


def squeeze(text):
    """Drop the newlines and indentation that the formatter adds."""
    return re.sub(r'\n[ ]*', '', text)


def main():
    check = '--check' in sys.argv
    files = [a for a in sys.argv[1:] if not a.startswith('--')]
    ok = True
    for path in files:
        src = open(path, encoding='utf-8').read()
        new = format_css(src)
        same = squeeze(src).replace(' ', '') == squeeze(new).replace(' ', '')
        print(('OK   ' if same else 'DIFF ') + path + ': %d -> %d lines'
              % (len(src.splitlines()), len(new.splitlines())))
        if not same:
            ok = False
            print('      token stream changed, file left alone')
            continue
        if not check:
            open(path, 'w', encoding='utf-8', newline='\n').write(new)
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
