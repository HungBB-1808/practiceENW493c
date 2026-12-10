import sys, zipfile, re
from xml.etree import ElementTree as ET
W='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
z=zipfile.ZipFile(sys.argv[1])
root=ET.fromstring(z.read('word/document.xml'))
body=root.find(W+'body')
out=[]
def ptext(p):
    t=[]
    for r in p.iter():
        if r.tag==W+'t': t.append(r.text or '')
        elif r.tag==W+'tab': t.append('\t')
        elif r.tag==W+'br': t.append('\n')
    return ''.join(t)
def pstyle(p):
    ps=p.find(W+'pPr')
    if ps is not None:
        s=ps.find(W+'pStyle')
        if s is not None: return s.get(W+'val')
    return ''
for el in body:
    if el.tag==W+'p':
        st=pstyle(el); tx=ptext(el)
        if tx.strip(): out.append((('['+st+'] ') if st else '')+tx)
    elif el.tag==W+'tbl':
        out.append('<<TABLE>>')
        for tr in el.iter(W+'tr'):
            cells=[]
            for tc in tr.findall(W+'tc'):
                cells.append(' / '.join(ptext(p) for p in tc.findall(W+'p') if ptext(p).strip()))
            out.append(' || '.join(cells))
        out.append('<</TABLE>>')
open(sys.argv[2],'w',encoding='utf-8').write('\n'.join(out))
print(len(out))
