# IRONBORN – GLB model kaynakları ve lisanslar

Oyun, bu iki yerel modeli yükler; GLB yüklemesi başarısız olursa var olan prosedürel at ve ev görselleri yedek olarak kalır.

| Dosya | Model / üretici | Kaynak paket | Lisans |
|---|---|---|---|
| `horse-quaternius.glb` | Horse — Quaternius | [Ultimate Animated Animal Pack](https://quaternius.com/packs/ultimateanimatedanimals.html) | CC0 1.0 |
| `house1-quaternius.glb` | House1 — Quaternius | [Ultimate Buildings Pack](https://quaternius.com/packs/ultimatetexturedbuildings.html) | CC0 1.0 |

Resmî sayfalar iki paketi CC0 olarak listeliyor. Binary GLB kopyaları `trebeljahr/quaternius-showcase` deposundan alındı; kaynak envanteri: [LICENSES.md](https://github.com/trebeljahr/quaternius-showcase/blob/main/LICENSES.md). CC0 metni: <https://creativecommons.org/publicdomain/zero/1.0/>.

At, mevcut binme ve hareket mantığını koruyarak GLB içindeki idle/yürüme/dörtnala kliplerini kullanır. Köydeki bir ev GLB ile değiştirilir; kalan yapılar ve tüm mevcut oynanış yedek/prosedürel sistemleri kullanmaya devam eder.

Karakter sınıfları, kılıçlar, kalkanlar, düşmanlar ve köyün geri kalanı henüz dış GLB modellerine geçirilmedi. Bunların görünüm ve mevcut eklem animasyonlarıyla güvenli eşleştirmesi ayrıca yapılmalıdır.
