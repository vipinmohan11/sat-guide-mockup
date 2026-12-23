"""Map the local SAT_help PDFs to their private R2 object keys."""
import argparse
import json
import re
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
BUCKET = 'sat-mode-worksheets'

def worksheets(folder):
    source = (HERE.parent.parent / 'index.html').read_text(encoding='utf-8')
    shelf = json.loads(re.search(r'^const shelf=(.+);$', source, re.M)[1])
    for index, (subject, domain, skill, _) in enumerate(shelf):
        path = folder / '01 Daily practice' / subject / domain / skill
        for number in (1, 2, 3):
            for kind, label in (('q','1 Questions'), ('a','2 Answers')):
                pdf = path / f'{skill} - Set {number:02} - {label}.pdf'
                with pdf.open('rb') as file:
                    if file.read(5) != b'%PDF-':
                        raise ValueError(f'Invalid PDF: {pdf}')
                yield f'worksheet/{index}/{number}/{kind}.pdf', pdf

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--wrangler', type=Path, help='Path to an installed wrangler.js to upload')
    args = parser.parse_args()
    pairs = list(worksheets(args.folder.resolve(strict=True)))
    if len(pairs) != 174 or len({key for key, _ in pairs}) != len(pairs):
        raise ValueError('Expected 87 distinct question and answer pairs')
    print(f'{len(pairs)} PDFs, {sum(p.stat().st_size for _, p in pairs):,} bytes')
    if args.wrangler:
        cli = args.wrangler.resolve(strict=True)
        for key, pdf in pairs:
            subprocess.run(['node', str(cli), 'r2', 'object', 'put', f'{BUCKET}/{key}',
                '--remote', '--file', str(pdf), '--content-type', 'application/pdf',
                '--config', str(HERE / 'wrangler.toml')], check=True)

if __name__ == '__main__':
    main()
