"""Generate class list metadata from the official SRD text cached by extract-srd.py."""
import json, re
from pathlib import Path
root = Path(__file__).resolve().parents[2]
text = (root / 'tmp/pdfs/srd-clean.txt').read_text(encoding='utf-8')
catalog = json.loads((root / 'public/compendium/srd-spells.json').read_text(encoding='utf-8'))
names = ['Bard', 'Cleric', 'Druid', 'Paladin', 'Ranger', 'Sorcerer', 'Warlock', 'Wizard']
start = text.index('Bard Spells')
end = text.index('Spell Descriptions', start)
normalize = lambda s: re.sub(r'[^a-z0-9]', '', s.lower())
sections = {}
for i, name in enumerate(names):
    a = text.index(name + ' Spells', start, end)
    b = text.index(names[i+1] + ' Spells', a, end) if i+1 < len(names) else end
    lines = [line.strip() for line in text[a:b].splitlines() if line.strip()]
    sections[name.lower()] = {normalize(' '.join(lines[n:n+span]))
                             for n in range(len(lines)) for span in range(1, 4)}
records = [{k: s[k] for k in ['id', 'name', 'level', 'school']} |
           {'classes': [cl for cl, entries in sections.items() if normalize(s['name']) in entries]}
           for s in catalog]
if any(not r['classes'] for r in records):
    raise RuntimeError([r['name'] for r in records if not r['classes']])
for r,spell in zip(records,catalog):
    r['tags']=[t for t,condition in [('concentration','concentration' in spell['duration'].lower()),('ritual','ritual' in spell['school'].lower()),('summon',bool(re.match(r'(find-familiar|animate-dead|conjure-|summon-)',r['id'])))] if condition]
    r['tags'] += [t for t in ['fire','cold','acid','lightning','poison','necrotic','radiant','force','thunder','psychic'] if re.search(r'\b'+t+r' damage\b',spell['description'],re.I)]
# Hex is an app-authored mechanical preset outside the SRD catalog.
records.append({'id':'hex','name':'Hex','level':1,'school':'Enchantment','classes':['warlock'],'tags':['concentration','necrotic']})
(root / 'src/shared/spell-lists.ts').write_text(
    '// Generated from the official SRD 5.1 class spell lists. See public/credits.html.\n'
    'export const spellLists: {id:string;name:string;level:number;school:string;classes:string[];tags?:string[]}[] = '
    + json.dumps(records, ensure_ascii=False, indent=2) + ';\n', encoding='utf-8')
print(f'Generated {len(records)} spell list records.')
