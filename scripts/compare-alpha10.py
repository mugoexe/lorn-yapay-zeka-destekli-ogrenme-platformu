"""Compare the two local benchmark runs without distributing the input PDFs."""
from pathlib import Path
from html import escape as esc
import json
import re
import sys

names = ['Operasyonel yapay zekâ', 'API ile geliştirme', 'Prompt tasarımı', 'Araç çağırma',
         'RAG', 'Modern yapay zekâ', 'Fizik laboratuvarı', 'Betimsel istatistik']
sizes = [39, 42, 46, 47, 49, 46, 46, 29]
old, new = [json.loads(Path(file).read_text()) for file in sys.argv[1:3]]
assert len(old) == len(new) == 12
out = Path(sys.argv[3])
out.mkdir(parents=True, exist_ok=True)


def refs(row, key):
    r = row[key]
    if 'pages' in r:
        return r['pages']
    if r['proofs']:
        return r['proofs']
    marks = re.findall(r'(Ders\d\.pdf) (?:· |\()s\.(\d+(?:, \d+)*)',str(r['data']))
    return [(title,int(p)) for title,group in marks for p in group.split(', ')]


def coverage(r, k):
    return len({s for s, p in refs(r, k)})


def pages(r, k):
    return sorted({p for s,p in refs(r, k)})


tools = ['academic','short','exam','detailed','FLASHCARDS','TEST','REPORT','SLIDE_DECK',
         'VIDEO_OVERVIEW','MIND_MAP','AUDIO_OVERVIEW','INFOGRAPHIC']
for a,b in zip(old,new):
    assert a['ids'] == b['ids']
    assert all(coverage(b,k)==len(b['ids']) for k in tools)
    exam=b['TEST']['data']['assessment']
    assert len(exam['questions']) == 10
    for q in exam['questions']:
        assert len(set(q['choices'])) == len(q['choices']) == len(q['feedback'])
        assert 0 <= q['answer'] < len(q['choices'])

html = """<!doctype html><html lang="tr"><meta charset="utf-8">
<meta name=viewport content="width=device-width, initial-scale=1"><title>LORN • Alfa 9 ve 10</title>
<style>
*{box-sizing:border-box}body{background:#f3f5fa;color:#172d43;font:16px/1.6 system-ui,sans-serif;margin:0}main{width:94%;max-width:1200px;margin:36px auto}header,section{border-radius:18px;padding:clamp(15px,3vw,35px);margin:18px 0;background:white}
header{background:#12283e;color:#fff}header small{color:#7be5cd;font-weight:bold;letter-spacing:.1em}
h1,h2{letter-spacing:-.035em;line-height:1.16}h1{font-size:clamp(28px,4vw,44px);margin:.45em 0}h2{margin-top:0}
table{border-collapse:collapse;width:100%;min-width:700px;text-align:left}td,th{padding:11px 10px;border-bottom:1px solid #e4e9f2;font-size:14px;vertical-align:top}thead{background:#eaf0fc}.wide{overflow-x:auto}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:12px}.box{border-radius:12px;padding:15px;background:#f3f7fa;overflow-wrap:anywhere}.box b,summary{color:#134f91}summary{font-weight:650;cursor:pointer}details{margin:12px 0;border-top:1px solid #dee5ee;padding-top:10px}small{color:#536782}
p{max-width:92ch}.bar{display:flex;gap:2px;height:10px;margin:8px 0}.bar i{background:#e1e7ef;flex:1;min-width:2px}.bar i.hit{background:#0c8275}
a{color:#185399}.metric{font-size:1.6rem;font-weight:750;color:#0b675b}article{break-inside:avoid}
</style><main><header><small>LORN V3　 /　 ALFA 9 → ALFA 10</small>
<h1>Hangi kaynaklar çalışmaya girdi?</h1><p>Sekiz PDF, 344 sayfa. Sekiz bireysel ve dört çoklu defterde aynı 12 üretim isteğini iki sürümde karşılaştırdık. Her sürüm için 144 çıktı.</p></header>
<section><h2>Rapor ve sunumlar artık daha geniş bir sayfa aralığına dayanıyor</h2>
<div class=grid><div class=box><div class=metric>0/8 → 8/8</div>İkinci yarıdan atıf içeren rapor</div>
<div class=box><div class=metric>1/3 → 3/3</div>Karışık defterde sınavın dayandığı belge</div>
<div class=box><div class=metric>1/6 → 6/6</div>Zorlayıcı soru grubunda tam yanıt</div></div>
<p>Çubuklardaki her birim bir PDF sayfası. Yeşil işaretler atıf verilen sayfaları gösterir. Kapsam sayısı anlatımın doğruluğunu veya öğrencinin konuyu öğrendiğini ölçmez.</p>
<div class=wide><table><thead><tr><th>Ders<th>Sayfa<th>Alfa 9 rapor ve slayt<th>Alfa 10 rapor ve slayt<th>Kart sayısı<br>9 → 10<th>İpuçlu kart<br>9 → 10</thead><tbody>"""


def bar(pages_used,size):
    blocks=''.join(f'<i class="{"hit" if n in pages_used else ""}" title="s.{n}"></i>' for n in range(1,size+1))
    return '<div class=bar>'+blocks+'</div>'+', '.join(map(str,pages_used))


for i,(a,b) in enumerate(zip(old[:8],new[:8])):
    ac,bc = [r['FLASHCARDS']['data']['cards'] for r in (a,b)]
    x,y=pages(a,'REPORT'),pages(b,'REPORT')
    assert x==pages(a,'SLIDE_DECK') and y==pages(b,'SLIDE_DECK')
    assert max(x)<=sizes[i]/2<max(y)
    print(names[i],len(ac),len(bc),sum(bool(c['hint']) for c in bc),max(x),max(y))
    html+=f'''<tr><th>{names[i]}<td>{sizes[i]}<td>{bar(x,sizes[i])}<td>{bar(y,sizes[i])}
    <td>{len(ac)} → {len(bc)}<td>{sum(bool(c["hint"]) for c in ac)} → {sum(bool(c["hint"]) for c in bc)}'''
html+='''</tbody></table></div><p><small>Alfa 10’da bazı ipuçları başka bir kaynak örneği bulunamadığında cümlenin sonundan alınan kısa bir hatırlatmadır. Bunların öğretim kalitesi bağımsız olarak puanlanmadı.</small></p></section>
<section><h2>Birden çok PDF birlikte seçilince</h2><p>Her satır, atıfla temsil edilen belge sayısını gösterir. İki yükleme sırası da ayrı defterlerde denendi.</p>
<div class=wide><table><thead><tr><th>Araç<th>API, fizik, istatistik<br>Alfa 9 → 10<th>Altı YZ sunumu<br>Alfa 9 → 10</thead><tbody>'''
for key,title in zip(tools,['Akademik özet','Kısa özet','Sınav özeti','Ayrıntılı özet','Kart','Studio sınavı','Rapor','Slayt','Videolu özet','Zihin haritası','Podcast','İnfografik']):
    html+=f'<tr><th>{title}'
    for idx in (8,10):
        n=len(new[idx]['ids'])
        prior='Ölçülmedi' if key=='MIND_MAP' else str(coverage(old[idx],key))+'/'+str(n)
        assert coverage(new[idx],key)==coverage(new[idx+1],key)
        html+=f'<td>{prior} → {coverage(new[idx],key)}/{n}'
html+='''</tbody></table></div><p><small>Önceki haritada bütün düğümler için kaynak kimliği tutulmadığından doğrudan karşılaştırma yapılmadı. Hazırlanan videolu özet, tarayıcıda konuşmalı sahne oynatımıdır.</small></p></section>'''
if len(sys.argv)>5:
    def chat(file):
        return [json.loads(line) for line in Path(file).read_text().splitlines() if line.startswith('["') and '["' in line][:6]
    before,after=map(chat,sys.argv[4:6])
    assert len(before)==len(after)==6
    html+='<section><h2>Çelişki ve eksik bilgi deneyi</h2><p>Dört yapay metin, altı soru. Her soru için bağlam sıfırlandı. Bu sonuçlar tüm sorulara genellenemez.</p>'
    for x,y in zip(before,after):
        assert x[0]==y[0]
        html+=f'<article><h3>{esc(x[0])}</h3><div class=grid>'
        for version,record in zip([9,10],[x,y]):
            html+=f'<div class=box><b>Alfa {version}</b><p>{esc(record[2])}</p><small>{esc(" · ".join(record[3]) or "Atıf yok")}</small></div>'
        html+='</div></article>'
    html+='</section>'
html+='<section><h2>Altı sunumdan gerçek çıktılar</h2><p>İki sürümün raporları ve Alfa 10 orta zorluk soruları. Her sorunun anahtarını açıp dayanağını inceleyebilirsin.</p>'
for i,(a,b) in enumerate(zip(old[:6],new[:6])):
    html+='<details><summary>'+names[i]+'</summary><div class=grid>'
    for v,row in zip([9,10],[a,b]):
        html+='<div class=box><b>Alfa '+str(v)+'</b>'
        for sec in row['REPORT']['data']['sections']:
            html+=f'<p><strong>{esc(sec["heading"])}</strong> · {esc(sec["sourceRef"].split("(s.")[-1].rstrip(")"))}. sayfa<br>{esc(sec["summary"])}</p>'
        html+='</div>'
    html+='</div>'
    for j,q in enumerate(b['TEST']['data']['assessment']['questions']):
        answers=''.join('<li>'+esc(s)+'</li>' for s in q['choices'])
        page=b['TEST']['proofs'][j][1]
        html+=f'''<article><p><b>{j+1}. {q["kind"]}</b> · {esc(q["prompt"])}</p><ol type=A>{answers}</ol>
        <details><summary>Yanıtı göster</summary><p>{esc(q["choices"][q["answer"]])} · s.{page}</p>{esc(q["feedback"][q["answer"]])}</details></article>'''
    html+='</details>'
html+='''</section><section><h2>Yöntem</h2><p>Yerel, model kapalı üretimle önceki ölçüm tekrarlandı. Atıflar PDF sayfa sırasını izler. İki harici üniversite belgesi için yalnızca sayımlar gösteriliyor. Sınavın zorluğu ve çeldiricilerin kalitesi eğitmen değerlendirmesi bekliyor. Yerel modelle yapılan sohbet ve ses denemeleri ayrı koşulardır.</p></section></main></html>'''
(out/'karsilastirma.html').write_text(html)
