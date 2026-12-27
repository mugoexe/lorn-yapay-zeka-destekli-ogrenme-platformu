# Türkçe arama deneyi

10 sentetik ders parçası ve 50 etiketli sorgu. Aday sıralama aşamasını ölçer. Gerçek öğrenci performansı ve üretim gecikmesi bu ölçüme dahil değildir. Orama varsayılan tam metin ayarlarıyla, RRF ise V3 metin ve vektör sıralarını k=60 ile birleştirerek çalışır. Her yöntem için tek tur. Süreler ısınmayı içerir.

| Yöntem | İlk sıra | İlk 5 | MRR | p95 ms |
|---|---|---|---|---|
| Alfa 1 | 33 | 43 | 0.745 | 0.552 |
| V3 | 48 | 50 | 0.974 | 0.479 |
| RRF | 37 | 49 | 0.836 | 0.437 |
| Orama | 30 | 41 | 0.684 | 0.406 |

Sıfır, ilgili sayfanın bulunamadığını gösterir.

| Grup | Sorgu | Hedef | Alfa 1 | V3 | RRF | Orama |
|---|---|---|---|---|---|---|
| Terim | Direnç | Direnç | 1 | 1 | 1 | 1 |
| Ek | dirençlerin | Direnç | 1 | 1 | 1 | 1 |
| ASCII | direnc | Direnç | 1 | 1 | 1 | 0 |
| Açıklama | akımın geçişini zorlaştıran | Direnç | 1 | 1 | 1 | 1 |
| Formül | R=V/I | Direnç | 1 | 1 | 1 | 1 |
| Terim | Gerilim | Gerilim | 1 | 1 | 1 | 1 |
| Ek | gerilimde | Gerilim | 1 | 1 | 1 | 0 |
| ASCII | gerilim | Gerilim | 1 | 1 | 1 | 1 |
| Açıklama | potansiyel fark | Gerilim | 1 | 1 | 1 | 1 |
| Formül | U=W/Q | Gerilim | 2 | 1 | 1 | 1 |
| Terim | İndüktans | İndüktans | 1 | 1 | 1 | 1 |
| Ek | indüktansın | İndüktans | 1 | 1 | 2 | 1 |
| ASCII | induktans | İndüktans | 6 | 1 | 2 | 0 |
| Açıklama | bobinin manyetik alanı | İndüktans | 1 | 1 | 1 | 1 |
| Formül | v=L*D | İndüktans | 3 | 1 | 2 | 2 |
| Terim | Kapasitans | Kapasitans | 1 | 1 | 1 | 1 |
| Ek | kapasitansla | Kapasitans | 1 | 1 | 1 | 0 |
| ASCII | kapasitans | Kapasitans | 1 | 1 | 1 | 1 |
| Açıklama | kondansatörde depolanan yük | Kapasitans | 1 | 1 | 1 | 1 |
| Formül | C=Q/V | Kapasitans | 4 | 1 | 1 | 1 |
| Terim | Güç | Güç | 1 | 1 | 1 | 3 |
| Ek | gücün | Güç | 5 | 5 | 5 | 4 |
| ASCII | guc | Güç | 3 | 1 | 1 | 0 |
| Açıklama | birim zamanda iş | Güç | 1 | 1 | 1 | 1 |
| Formül | P=V*I | Güç | 5 | 1 | 2 | 1 |
| Terim | Özdirenç | Özdirenç | 1 | 1 | 1 | 1 |
| Ek | özdirençlerde | Özdirenç | 1 | 1 | 1 | 1 |
| ASCII | ozdirenc | Özdirenç | 2 | 1 | 1 | 0 |
| Açıklama | malzemenin akıma etkisi | Özdirenç | 1 | 1 | 1 | 1 |
| Formül | p=R*K | Özdirenç | 6 | 1 | 3 | 2 |
| Terim | Frekans | Frekans | 1 | 1 | 1 | 1 |
| Ek | frekansının | Frekans | 1 | 1 | 1 | 1 |
| ASCII | frekans | Frekans | 1 | 1 | 1 | 1 |
| Açıklama | salınım sayısı | Frekans | 1 | 1 | 1 | 1 |
| Formül | f=1/T | Frekans | 7 | 1 | 3 | 1 |
| Terim | Sığa | Sığa | 1 | 1 | 1 | 2 |
| Ek | sığanın | Sığa | 4 | 1 | 2 | 4 |
| ASCII | siga | Sığa | 1 | 1 | 1 | 0 |
| Açıklama | levha alanıyla ilişki | Sığa | 1 | 1 | 1 | 1 |
| Formül | Q=C*V | Sığa | 8 | 1 | 4 | 2 |
| Terim | Işınım | Işınım | 1 | 1 | 1 | 5 |
| Ek | ışınımla | Işınım | 1 | 1 | 1 | 3 |
| ASCII | isinim | Işınım | 5 | 1 | 2 | 0 |
| Açıklama | dalgalarla enerji | Işınım | 1 | 1 | 1 | 1 |
| Formül | E=h*f | Işınım | 9 | 1 | 5 | 1 |
| Terim | Akım | Akım | 1 | 1 | 1 | 3 |
| Ek | akımdan | Akım | 6 | 2 | 3 | 2 |
| ASCII | akim | Akım | 2 | 1 | 1 | 0 |
| Açıklama | iletkendeki yük hareketi | Akım | 1 | 1 | 1 | 1 |
| Formül | I=Q/t | Akım | 10 | 1 | 6 | 1 |

## Tekrar çalıştırma

V3 klasöründe Node 22 ile **node scripts/compare-search.mjs** komutunu çalıştır. Karşılaştırma, önceki sıralayıcıyı yerel Git geçmişinden (1303916) ve Orama’yı bitişik GitHub arşivinden yükler. Orama’da varsayılan metin araması çalıştırılır. Deney belge içeriği olarak yapay terim ve sembol dizileri kullanır. Sembol dizileri ders materyali olarak kullanılmamalıdır. Veri tabanı okuma süresi, indeks inşası ve arayüz süresi ölçülmez.
