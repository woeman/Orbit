#!/usr/bin/env python3
"""Build the offline Orbit UI review HTML. Python 3.9+, standard library only."""
from pathlib import Path
import argparse
import json


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parent / 'Orbit-UI-Batch01.html')
    args = parser.parse_args()
    root = Path(__file__).resolve().parent
    try:
        html = (root / 'index.html').read_text(encoding='utf-8')
        css = (root / 'style.css').read_text(encoding='utf-8')
        js = (root / 'app.js').read_text(encoding='utf-8')
        atlas = json.loads((root / 'fleet-fallback.json').read_text(encoding='utf-8'))
        data = atlas['data']
        if not isinstance(data, str) or not data.startswith('data:image/'):
            raise ValueError('The atlas must contain an image data URI.')
        html = html.replace('<link rel="stylesheet" href="style.css">', '<style>' + css + '</style>')
        html = html.replace('<script src="app.js"></script>', '<script>window.ORBIT_ATLAS=' + json.dumps(data) + ';</script><script>' + js + '</script>')
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(html, encoding='utf-8')
        print(f'Built {args.output} ({args.output.stat().st_size:,} bytes)')
    except (OSError, ValueError, KeyError) as exc:
        parser.exit(1, f'Build failed: {exc}\n')


if __name__ == '__main__':
    main()
