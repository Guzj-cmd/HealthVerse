"""Check the user-approved background files and mounting markup."""
import hashlib
import json
from pathlib import Path
root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / 'docs/background-baseline.json').read_text(encoding='utf-8-sig'))
web = root / 'src/main/webapp'
changed = [name for name, digest in manifest['files'].items()
           if hashlib.sha256((web / name).read_bytes()).hexdigest() != digest]
jsp = (web / 'public/index.jsp').read_text(encoding='utf-8-sig')
if manifest['backgroundMarkup'] not in jsp:
    changed.append('background mounting markup')
changed.extend(line for line in manifest['requiredIncludes'] if line not in jsp)
if changed:
    raise SystemExit('Background changed: ' + ', '.join(changed))
print('PASS: original background files, mounting markup and includes are unchanged.')

