"""Render a private offline comparison from two notebook-course.test.ts exports."""
from html import escape
from pathlib import Path
import sys
import re
import json

before, after = [json.loads(Path(p).read_text()) for p in sys.argv[1:3]]
def pages(ref):
    match = re.search(r's\.(\d+(?:, \d+)*)', ref)
    return match.group(1).split(", ") if match else []

def metrics(run):
    deck, graph, audio = run["studio"]
    return [
        len({c["term"] for c in deck["cards"]}),
        sum(bool(c["hint"]) and c["hint"] != c["sourceRef"] for c in deck["cards"]),
        sum(len(b["children"]) for b in graph["branches"]),
        len(graph.get("links", [])),
        len(audio["turns"]),
        len({p for turn in audio["turns"] for p in pages(turn["sourceRef"])}),
        len(run.get("styles", {"detailed": ""})),
        len(set(run["out"][0]["pages"])),
    ]

def markup(raw):
    html = []
    for line in raw.splitlines():
        s = re.sub(r"\*\*(.+?)\*\*",r"<b>\1</b>",escape(line))
        s = re.sub(r"\[(\d+)\]",r"<small>s. \1</small>",s)
        html.append("<h3>"+s[4:]+"</h3>" if s.startswith("### ") else "<p>"+s+"</p>")
    return "".join(html)

def panel(title,content):
    return "<details><summary>"+escape(title)+"</summary>"+content+"</details>"

labels = ["Farklı kart başlığı","Kaynak adından farklı ipucu","Haritadaki alt öğe","Metinle gösterilen bağlantı","Konuşma sırası","Podcast’te kullanılan farklı sayfa","Özet seçeneği","Detaylı özette kullanılan farklı sayfa"]
output = ['''<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>LORN · 3. hafta karşılaştırması</title>
<style>
*{box-sizing:border-box}body{background:#f3f5fa;color:#192942;margin:0;font:16px/1.55 system-ui,sans-serif}main{width:min(940px,94%);margin:26px auto 60px}header{padding:clamp(18px,4vw,40px);background:#152743;color:#fff;border-radius:22px}header span{letter-spacing:.09em;color:#93e7d6;font-weight:700;font-size:.8rem}h1{font-size:clamp(25px,4vw,38px);line-height:1.2;margin:.55em 0}h2{margin:32px 0 10px;font-size:1.35rem}h3{color:#11695e;font-size:1.04rem;margin:20px 0 5px}p{margin:9px 0}table,details,aside{background:white;border-radius:14px;padding:14px;width:100%;margin:10px 0}th,td{padding:9px 5px;text-align:center;border-bottom:1px solid #e6ecf4}td:first-child,th:first-child{text-align:left;width:61%}td:last-child,th:last-child{background:#e2f7f0;color:#11695e;font-weight:750}summary{cursor:pointer;color:#3047a4;font-weight:680}details[open] summary{padding-bottom:10px;border-bottom:1px solid #e5eaf2}small{font-size:.78rem;color:#485a82;background:#f0f3fb;border-radius:6px;padding:2px 6px;white-space:nowrap}audio{width:100%}aside{border-left:4px solid #139382}b{font-weight:670}details{overflow-wrap:anywhere}nav{display:flex;flex-wrap:wrap;gap:15px;margin-top:18px}a{color:#bcd8ff} @media(max-width:540px){body{font-size:14px}table{padding:6px}}
</style><main><header><span>LORN V3 &nbsp; / &nbsp; 3. HAFTA &nbsp; / &nbsp; 42 SAYFA</span>
<h1>Yapay zekâ API’leriyle uygulama geliştirme</h1>
<p>Aynı ders dosyasıyla Alfa 7 ve Alfa 8 sonuçları</p>
<nav><a href="#ozet">Özetler</a><a href="#kart">Kartlar</a><a href="#bag">Bağlantılar</a><a href="#ses">Podcast</a></nav></header>
<h2>Ölçülen farklar</h2><table><tr><th>Ölçüm</th><th>Alfa 7</th><th>Alfa 8</th></tr>''']
for label,old,new in zip(labels,metrics(before),metrics(after)):
    output.append(f"<tr><td>{label}</td><td>{old}</td><td>{new}</td></tr>")
olddeck,oldmap,oldaudio=before["studio"]
deck,graph,audio=after["studio"]
new=[c["term"] for c in deck["cards"] if c["term"] not in {x["term"] for x in olddeck["cards"]}]
output.append("<aside><b>Eklenen kartlar</b><p>"+escape(", ".join(new))+"</p></aside>")
output.append("<p>Ölçümler içerik kapsamını gösterir. Öğrenme başarısı ve ses doğallığı için kullanıcı değerlendirmesi gerekir. Sayfa numaraları dersin orijinal PDF sırasını izler.</p>")
output.append('<h2 id="ozet">Özetleri karşılaştır</h2>')
output.append(panel("Alfa 7 · Detaylı",markup(before["out"][0]["text"])))
for key,label in [("short","Kısa"),("detailed","Detaylı"),("academic","Akademik"),("exam","Sınava hazırlık")]:
    text=after["styles"][key]
    parts=text.split("### Cevap anahtarı")
    output.append(panel(f"Alfa 8 · {label} · {len(text):,} karakter".replace(",","."),markup(parts[0])+(panel("Cevap anahtarı",markup(parts[1])) if len(parts)>1 else "")))
output.append('<h2 id="kart">Bilgi kartları</h2><p>Yanıtı düşün, sonra kavramı aç. İpuçları ve tanımlar aynı kaynak sayfasıyla eşleştirildi.</p>')
for c in deck["cards"]:
    output.append(panel(c["term"]+" · s. "+", ".join(pages(c["sourceRef"])),"<p>"+escape(c["definition"])+"</p><aside>"+escape(c["hint"])+"</aside>"))
output.append('<h2 id="bag">Kavram bağlantıları</h2><p>Ok, ikinci kavramın hangi açıklamada geçtiğini gösterir. Nedensellik ifade etmez.</p>')
for link in graph["links"]:
    output.append(panel(link["from"]+" → "+link["to"]+" · "+link["kind"],"<p>"+escape(link["evidence"])+"</p><small>s. "+", ".join(pages(link["sourceRef"]))+"</small>"))
output.append('<h2 id="ses">Podcast</h2><audio controls preload="metadata" src="ders.mp3"></audio><p>Yerel deneme kaydı · Piper Türkçe, tek sentetik ses. Ses dosyasını raporla aynı klasörde tutun.</p>')
for name,script in [("Alfa 7",oldaudio),("Alfa 8",audio)]:
    output.append(panel(name+" · Konuşma metni","".join("<p><b>"+("Öğrenci" if t["speaker"]=="OGRENCI" else "Anlatıcı")+"</b> · "+escape(t["text"])+" <small>s. "+", ".join(pages(t["sourceRef"]))+"</small></p>" for t in script["turns"])))
output.append("</main></html>")
Path(sys.argv[3]).write_text("\n".join(output),encoding="utf8")
print(metrics(before),metrics(after))
