# AVE Loop'a yeniden başlarken

[Arşive dön](BASLA.html) · [Kullanım kılavuzu](README.md) · [Tasarımın gelişimi](GELISIM.md) · [Ürün planı](AVE-Loop-plan.md)

## İlk beş dakika

1. **BASLA.html** dosyasını aç. Solda ilk tasarımdan bugüne kadar beş stüdyo, ayrıca iki katalog var. Sağda aynı ekranı iki temada incele. Görselin üzerine tıklayınca tam boy açılır.
2. **Stüdyoyu aç** ile güncel denemeye geç. Bu dosyayı her seferinde aynı tarayıcıda, aynı konumdan aç. Arşivdeki sürümlerin kendi taslak alanları var.
3. **Yeni** ile boş bir fikir aç. Z'ye kısa bir ses ata. Kayda girip Z'ye iki kez bas. Tur dönünce **Kopyada dene** ile ikinci bir sürüm aç. Yalnızca kopyaya yankı ekle ve ilk sekmeye dön. İlk fikrin aynı kalması bu projenin en önemli ölçütü.

**Bugünkü sınır** — Özel sesler ve kesim noktaları yalnızca sayfa açıkken korunuyor. Kaynak seslerini sakla. Sekmeler ve ayarlar tarayıcıda tutuluyor. Proje klasörünü kopyalamak veya arşivi açmak kişisel oturumunu taşımaz. Hazır setler sessiz. Dışa aktarma henüz yok.

## Yeni bir sohbete yapıştırabileceğin mesaj

> Masaüstü/Projeler/AVE-Loop klasöründeki README.md, GELISIM.md, DEVAM.md ve AVE-Loop-plan.md dosyalarını oku. BASLA.html üzerinden tasarım geçmişini incele. Mevcut arşivi ve kullanıcı taslaklarını koru. İlk iş olarak bir projeyi kendi seslerim, kesim noktalarım ve efektlerimle kaydedip yeniden açabilmemi sağla. Kopyada yaptığım değişiklikler ilk fikrimi etkilemesin. Bunu iki sekmeyle ve bir yedeği geri yükleyerek doğrula. Web ile devam edelim. Müzik üretimini ben yapacağım. TetOS ve tek vurgu renkli AVE Koyu görünümlerini koru.

## İlk geliştirme işi

Kullanıcının bir kahkahanın iki ayrı bölümünü iki tuşa atıp ertesi gün aynı kaydı dinleyebilmesi hedefleniyor.

- **Otomatik kayıt.** Önce yerel proje deposu için küçük bir deneme yap. Önerilen başlangıç IndexedDB. Ses dosyasını bir kez, her tuşun başlangıç ve bitişini ayrı tut. Proje ve sürüm kimlikleri kullan. Kopya, ses dosyasını paylaşsa bile kendi kesimlerini ve ayarlarını taşısın.
- **Güvenli geri dönüş.** Yeni sürüm bütünüyle yazılmadan son sağlam kaydı kaldırma. Alan dolarsa kullanıcıya hangi değişikliğin saklanamadığını söyle. Eski bir pencere güncel kaydın üzerine yazmasın. Eski taslaklar için geçiş yolu tasarla.
- **Taşınabilir yedek.** Bir proje dosyasında kullanılan sesler, kesim noktaları, vuruşların özgün zamanları, tempo, katmanlar ve efekt zinciri bulunsun. Yedeği geri yüklemek ayrı bir sekme açsın. WAV, parçayı dinletmek içindir. Proje yedeği düzenlemeye devam etmek içindir.

| Kontrol | Başarılı sonuç |
| --- | --- |
| A'da Z ve X'e aynı kaydın ayrı kısımlarını ata. B'yi A'dan kopyala. | İkisi de aynı vuruşlarla çalar. |
| B'de yalnızca Z'nin başlangıcını, hızı ve efekti değiştir. | A'nın kesimi ve ayarları değişmez. |
| B'yi kapat, sayfayı yenile, Kapalılar'dan B'yi aç. | A ve B kendilerine ait seslerle çalar. |
| B'nin yedeğini boş bir tarayıcı profiline al. | Kaynak dosyayı tekrar seçmeden çalar. |
| Bozuk yedek veya dolu depoyu dene. | Anlaşılır uyarı çıkar ve son sağlam proje geri açılır. |

Ardından hazır davul seslerini, bir harici web efektini ve WAV çıkışını sırayla dene. Hazır seslerin kaynağını ve uygulamayla dağıtım iznini kaydet. Katalogdaki 54 araç aday aşamasında. Ana ekranda önce çalma, sonra ayrıntılı düzenleme var.

## Teknik harita

- [Kaynak/ave-loop.html](Kaynak/ave-loop.html) düzenlenebilir HTML, CSS ve JavaScript parçası. [AVE-Loop.html](AVE-Loop.html) ise bu parçayı kendi içinde taşıyan bağımsız tarayıcı önizlemesi. Kaynağı değiştirmek önizlemeyi otomatik güncellemez. Ana dosyayı ve yolunu koruyup yeni geliştirmeyi ayrı bir kopyada başlat.
- **Kayıt ve zamanlama.** Her tur dört vuruş ve 16 adım. Her katmanda `data` ızgara özetini, `events` tek tek basışları tutar. Her adımın 4096 alt konumu var. `encodeHit` zaman ile tuşu tek sayıda saklar. `placed` özgün değeri değiştirmeden seçili düzeltmeyi uygular. `pulse` yaklaşık 38 ms ileriye bakarak sesi planlar.
- **Ses ve efekt.** Web Audio ile çözülen dosya, `sourceMap` içinde çalışma ve tuşla ilişkili bir `AudioBuffer` olarak tutuluyor. `start` ve `end` saniye cinsinden. `audition` seçili bölümü çalar. `rebuild` katmanın efekt sırasını kurar. Yeni kayıt sistemi bu verileri de kapsamalı.
- **Mevcut saklama.** `remember`, `save` ve `restore` taslakları yönetir. Bağımsız önizleme `setWidgetState` çağrılarını tarayıcının yerel deposuna yönlendirir. Anahtar dosya yolunu ve sorgu dizesini içerir. En fazla 24 çalışma ve toplam 16 KiB sınırı bu önizlemeye ait. Sesler bu veriye girmez. İkinci pencerenin daha yeni kaydın üzerine yazmasını engelleyen kontrol dış HTML'de bulunur.
- **Arşiv.** `Tasarim-Arsivi` içindeki 01–05 dosyaları açılabilir stüdyo kopyalarıdır. Aynı klasörün `Kaynak` altındaki karşılıkları düzenlenebilir parçalardır. 06 ve 07 kendi başlarına çalışan kataloglardır. `Gorunumler` içinde iki temada 20 PNG bulunur. Örnek oturumlarla alınan bu görseller tasarım karşılaştırması içindir.

## Geliştirici kontrolleri

Normal kullanım için kurulum yok. Otomatik testler için Node.js, Playwright ve Windows'ta Brave gerekir. Bu bilgisayarda Playwright, Codex'in Node modülleri arasında bulunuyor. Proje klasöründeki PowerShell'de şu komutlar çalıştırılabilir.

```powershell
$env:NODE_PATH = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules'
$env:SKIPIMG = '1'
node .\Dogrulama\test-parallel.cjs .
node .\Dogrulama\test-grid.cjs .
node .\Dogrulama\tone-test.cjs . .\Kaynak\ave-loop.html
node .\Dogrulama\sound-test.cjs .
node .\Dogrulama\checkGallery.cjs .
```

Testler geçici tarayıcı profillerinde çalışır. Ses testi kendi kısa test verisini oluşturur. Bugün sayfa yenilenince özel sesin geri gelmemesini doğrular. Kalıcı ses kaydı eklendiğinde bu beklentiyi yeni kabul ölçütlerine göre değiştir.

**Notları güncellemek için** önce ilgili Markdown dosyasını düzenle. Yukarıdaki Node ortamında `node .\Dogrulama\build-notes.cjs .` komutu altı belgeyi `marked` ile birleştirip tarayıcıda okunan `Notlar.html` dosyasını yeniler. Ardından `checkGallery.cjs` ile bağlantıları ve iki temadaki görüntüleri kontrol et.
