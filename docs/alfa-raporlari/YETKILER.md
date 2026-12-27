# LORN V3 alfa 3 • Sınıf ve çalışma grubu yetkileri

Herkese açık kayıt öğrenci hesabı açar. Sunucu, kayıt sırasında eğitmen veya yönetici rolü isteyen başvuruyu reddeder. Yönetici mevcut bir kullanıcıya eğitmen rolü verebilir. Oturum açıkken rol değişirse sonraki sunucu isteğinde güncel rol kullanılır.

| İşlem | Öğrenci | Eğitmen | Yönetici |
| --- | --- | --- | --- |
| Ders sınıfı kurma | Hayır | Evet | Evet |
| Kodla katılma ve üye olarak ayrılma | Evet | Evet | Evet |
| Dersin davet kodunu görme, materyal atama ve sınıfı silme | Hayır | Kendi kurduğu sınıfta | Evet |
| Çalışma grubu kurma | Evet | Evet | Evet |
| Çalışma grubuna kendi materyalini ekleme | Kurucu veya üye | Kurucu veya üye | Evet |
| Grup kodunu görme ve grubu silme | Kurucu | Kurucu | Evet |
| Kullanıcı rolü değiştirme | Hayır | Hayır | Evet |

Ders sınıfına başka bir eğitmen katıldığında üye olarak kalır. Sınıfa özel set ve defterlere üyelik üzerinden verilen erişim, ayrılınca sona erer. Herkese açık içerikler ve kişinin kendi materyalleri kendi erişim kurallarını korur.

Önceden öğrenci hesabıyla kurulmuş ders sınıfları silinmez. Bu hesaplar sınıf yönetme hakkını kullanamaz. Gerekirse yönetici mevcut sınıfı yönetebilir.

## Doğrulama

- `npm test -- tests/v3-roles.test.ts` kayıt, rol atama, sınıf sahipliği, üyelik, materyal ve grup kurallarını geçici SQLite veritabanında sınar.
- `npm run build` sonrasında `npm run test:e2e` ile hızlı giriş, sınıfa katılım ve açık oturumda yetki değişikliği dahil tarayıcı akışları çalışır. Rol değiştirme testi yalnızca geçici test veritabanında çalışır.

## Yerel deneme hesapları

Giriş sayfasını gören herkes hızlı girişle eğitmen hesabını kullanabilir. Bu kurulumu yerel denemeyle sınırlayın. Dış erişim açmadan önce test hesaplarını devre dışı bırakın ve hızlı giriş bilgilerini kaldırın.

## Yönetici paneli ve test kapsamı

Yerel V3 yöneticisi `admin@lorn.edu.tr` ile giriş yapıp `/admin` adresini açar. Yerel parola Git dışında tutulan `.env.admin-test.local` dosyasındadır. Hızlı giriş formu bu parolayı içermez. Normal örnek veri kurulumu yönetici oluşturmaz. Tarayıcı testleri kendi geçici veritabanında ayrı bir yönetici kullanır.

| Bölüm | Doğrulanan davranış |
| --- | --- |
| Kullanıcılar ve kota | Yönetici bir başka hesabın rolünü ve günlük AI kotasını değiştirebilir. Kota 0–5000 arası tam sayıdır. Yönetici kendi rolünü düşüremez. Değişiklikler denetim kaydına yazılır. |
| Açık içerik moderasyonu | Herkese açık set ve defter özel yapılır. Paylaşım bağlantısı kaldırılır, sahibine bildirim gider ve denetim kaydı oluşur. İşlemler birlikte kaydedilir. Özel, sınıfa ait ve önceden kaldırılmış içerikler bu işlemde reddedilir. |
| AI kullanım günlüğü | Model, özellik, kullanıcı, zaman, token ve önbellek verileri listelenir. Günlük hesaplamada UTC kullanılır. |
| Güvenlik denetimi | Son işlemlerin aktörü, hedefi ve zamanı görünür. Öğrenci ve eğitmen panel verilerine veya yönetim işlemlerine erişemez. |

### Mevcut sınırlar

- Kullanıcı, set, defter ve günlük sorgularının her biri en son 30 kayıtla sınırlıdır. Kullanıcı ve açık içerik sayaçları bu listelerin boyutunu gösterir. Daha fazla kayıt varsa toplam eksik görünür.
- Moderasyonun kapsamı herkese açık içeriktir. Ayrı set ve defter erişim kontrolleri yöneticiye özel içerikte de okuma ve düzenleme yetkisi tanır. Bu hesabı yalnızca güvenilir kişiler kullanmalıdır.
- Moderasyon gerekçesi panelde sabittir. İşlemin geri alınması için panelde ayrı bir düğme yoktur.
- Yetki testleri için `tests/v3-admin.test.ts`, `tests/e2e/v3-admin.spec.ts` ve `tests/faz8-social-admin-kvkk.test.ts` dosyalarına bakın. Gerçek kullanıcıları değiştirmemek için tarayıcı testlerini `npm run test:e2e` ile başlatın.
