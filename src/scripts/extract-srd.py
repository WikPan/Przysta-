"""Extract the official CC-BY-4.0 SRD 5.1 into a local, searchable reference.
Run with the bundled PDF Python runtime. Generated records are references;
the app marks imported spell mechanics manual until explicitly configured.
"""
import json, re, pathlib
import pdfplumber
root=pathlib.Path(__file__).resolve().parents[2]
pages=[]
cache=root/'tmp/pdfs/srd-clean.txt'
if cache.exists():
    text=cache.read_text(encoding='utf8')
else:
    with pdfplumber.open(root/'tmp/pdfs/SRD_CC_v5.1.pdf') as pdf:
        for i,page in enumerate(pdf.pages):
            # SRD uses independent columns. Reading across both corrupts spell entries.
            chunks=[]
            for bounds in [(0,35,page.width/2,page.height-28),(page.width/2,35,page.width,page.height-28)]:
                text=page.crop(bounds).extract_text(x_tolerance=2,y_tolerance=3) or ''
                chunks.append(text)
            pages.append('\n'.join(chunks))
            if i in [0,113]:
                page.to_image(resolution=75).save(root/f'tmp/pdfs/srd-page-{i+1}.png')
    text='\n'.join(pages)
text=text.replace('\u00a0',' ')
text=re.sub(r'[-\u00ad\u2010\u2011]+','-',text)
text=re.sub(r'[ \t]+',' ',text)
text=re.sub(r'(?m)^System Reference Document 5\.1 \d+\s*$', '', text)
(root/'tmp/pdfs/srd-clean.txt').write_text(text,encoding='utf8')
pattern=re.compile(r'(?m)^([^\n]{2,65})\n((?:[1-9](?:st|nd|rd|th)-level (?:abjuration|conjuration|divination|enchantment|evocation|illusion|necromancy|transmutation)|(?:Abjuration|Conjuration|Divination|Enchantment|Evocation|Illusion|Necromancy|Transmutation) cantrip)[^\n]*)\nCasting Time: ')
matches=list(pattern.finditer(text))
records=[]
for index,m in enumerate(matches):
    end=matches[index+1].start() if index+1<len(matches) else text.find('\nTraps\n',m.end())
    block=text[m.start():end if end>0 else m.end()+10000]
    # Last spell ends before the subsequent chapter, not at the document end.
    block=block.split('\nMagic Items')[0].split('\nMagic Items A–Z')[0]
    fields={}
    for key in ['Casting Time','Range','Components','Duration']:
        hit=re.search(r'(?ms)^Components?: (.*?)(?=\nDuration:)',block) if key=='Components' else re.search(r'(?m)^'+key+r': (.*)',block)
        fields[key]=hit.group(1).strip() if hit else ''
    if not all(fields.values()):
        raise RuntimeError('Incomplete spell fields: '+m.group(1))
    duration_line=re.search(r'(?m)^Duration: .*\n',block)
    desc=block[duration_line.end():].strip() if duration_line else block
    records.append({'id':re.sub('[^a-z0-9]+','-',m.group(1).lower()).strip('-'),'name':m.group(1),'level':int(m.group(2)[0]) if m.group(2)[0].isdigit() else 0,'school':m.group(2),'castingTime':fields['Casting Time'],'range':fields['Range'],'components':fields['Components'],'duration':fields['Duration'],'description':desc,'page':next((i+1 for i,p in enumerate(pages) if m.group(1)+'\n' in p),0)})
if len(records)<300: raise RuntimeError(f'Expected 300+ SRD spells, found {len(records)}')
(root/'public/compendium').mkdir(exist_ok=True)
(root/'public/compendium/srd-spells.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf8')
# Class chapter text is a reference with original SRD wording, separate from automation.
chapters=[]
names=['Barbarian','Bard','Cleric','Druid','Fighter','Monk','Paladin','Ranger','Rogue','Sorcerer','Warlock','Wizard']
for i,name in enumerate(names):
    start=text.find('\n'+name+'\n')
    if start<0: continue
    end=text.find('\n'+names[i+1]+'\n',start+len(name)+2) if i+1<len(names) else text.find('\nEquipment',start)
    chapters.append({'id':name.lower(),'name':name,'text':text[start:end].strip()})
(root/'public/compendium/srd-classes.json').write_text(json.dumps(chapters,ensure_ascii=False,indent=2),encoding='utf8')
print(f'Generated {len(records)} spells and {len(chapters)} class chapters.')
