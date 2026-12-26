# AVE Loop nasıl gelişti?

26 Aralık 2026 · İlk tasarım ve deneme oturumu

[Görsel arşivi aç](BASLA.html) · [Çalışan taslağı aç](AVE-Loop.html) · [Geliştirmeye devam et](DEVAM.md)

## Çıkış noktası

Müzik bilgisi çok az olan birinin bilgisayar klavyesiyle anında bir şeyler çalabilmesini istedik. İlk hedef, bir ritim yakalayıp döngüye almak ve durmadan üzerine yeni bir katman eklemekti. Küçük davul makineleri, pad'ler ve canlı kayıt cihazları bu fikri şekillendirdi.

Farklı türleri özgürce denemek, her notayı ve vuruşu kendin seçmek istedin. Hazır sesler kullanabileceksin. Yapay zekâ senin yerine müzik üretmeyecek. Web ile başlıyoruz. İlk hedef kişisel kullanım. İleride bir iki arkadaşla paylaşım ve ardından daha geniş bir kullanıcı kitlesi için ürüne dönüştürme fikri var. Çift çalarlı DJ masası öncelikli değil.

## Arayüzde aldığımız kararlar

### 01 · Tek ekranda çalma

Önce [tuş, katman ve efekt eskizlerini](Tasarim-Arsivi/Ilk-fikirler.md) konuştuk. İlk tarayıcı taslağında 16 tuşu sola, dört katmanı sağa koyduk. Davul, Bas, Melodi ve Looplar aynı tuşları kullanıyor. Katman seçince tuşlardaki sesler ve ayarlar değişiyor. Kullanıcı böylece yeni bir enstrümana geçerken elini klavyeden kaldırmak zorunda kalmıyor.

İlk iki görünüm, ortak Temalar klasöründeki TetOS 4.1 ve AVE Koyu kaynaklarından geldi. TetOS'ta mor robot zemini, açık gri yüzeyler ve kırmızı vurgu var. AVE Koyu'da eski Windows pencerelerinin kabartmalı kenarları ve bloklu ilerleme çubuğu var. Renkler değişse de kontroller aynı yerde kalıyor.

[İlk stüdyo](Tasarim-Arsivi/01-ilk-studyo.html) · [TetOS görünümü](Tasarim-Arsivi/Gorunumler/01-tetos.png) · [İlk koyu görünüm](Tasarim-Arsivi/Gorunumler/01-koyu.png)

### Eklenti kolu · G’MIC deneyimini müziğe taşımak

AVE çizim uygulamasının Efekt Stüdyosu'ndaki banka, arama, favori, son kullanılanlar ve önce/sonra düzenini inceledik. Ses için bir eklenti kataloğu hazırladık. [WAM topluluk dizininden](https://www.webaudiomodules.com/community/plugins.json) alınan listedeki dört video aracı çıkarıldı. 38 efekt ve yardımcı araç, 5 enstrüman, 8 MIDI ve 3 modülasyon aracı için Türkçe açıklama yazıldı.

Katalogda arama, kategori ve favoriler çalışıyor. Listedeki 54 adayın ses motoru entegrasyonu ve ayrı ayrı lisans kontrolü bekliyor. Stüdyoda şu an duyulan altı efekt yerleşik.

[İlk katalog](Tasarim-Arsivi/06-katalog-ilk.html) · [Vurgu renkli katalog](Tasarim-Arsivi/07-katalog-vurgu.html) · [Aday verisi](Kaynak/wam-adaylari.json)

### 02 · AVE Koyu'ya tek renk

İlk koyu sürüm fazla karanlık ve tekdüze gelince bir vurgu rengi ekledik. Seçili tuş, ses işaretleri, değerler ve ilerleme çubuğu birlikte renkleniyor. Başlangıç rengi turkuaz. Çok koyu bir seçimde küçük işaretler okunabilirlik için açılıyor. Katalog da bu seçeneği aldı.

[Vurgu renkli stüdyo](Tasarim-Arsivi/02-vurgu-rengi.html) · [Önce](Tasarim-Arsivi/Gorunumler/01-koyu.png) · [Sonra](Tasarim-Arsivi/Gorunumler/02-koyu.png)

### 03 · İlk fikri kaybetmeden deneme

En kritik kullanıcı kaygısı, yeni bir şey denerken ilk çalışmayı kaybetmekti. Yeni boş bir sekme açıyor. Kopyada dene mevcut fikrin bağımsız kopyasını çıkarıyor. Sekmelerin temposu, katmanları, ses seti, ayarları ve son turu geri alma bilgisi ayrı. Kapatılan sekme Kapalılar listesinden geri açılabiliyor.

Bu aşamada tarayıcıya otomatik taslak kaydı ve eski bir pencerenin daha yeni kaydın üzerine yazmasını engelleyen kontrol eklendi. Sekmeler bağımsız fikirler için. Şarkı içindeki giriş, ana bölüm ve geçişler için planlanan sahne sistemi ayrı bir ihtiyaç.

[Paralel çalışma taslağı](Tasarim-Arsivi/03-paralel-calisma.html) · [Üç açık fikir](Tasarim-Arsivi/Gorunumler/03-koyu.png)

### 04 · Çaldığını görme

İlk pad'ler yatayda genişti. Tuşları kareye yaklaştırınca sağda ritmin okunacağı yer açıldı. Izgarada dört satır ve dört gruba bölünmüş 16 adım var. Seçili ses büyük renkli işaretle, diğer sesler daha küçük işaretlerle gösteriliyor. Dalga ve Izgara aynı alanı paylaşıyor. Izgara şu anda görüntüleme amaçlı.

[Paylaşılan AVE UI ses paneli](Tasarim-Arsivi/Referans-AVE-UI.png) bölmeli gösterge ve çapraz taralı sürgülere ilham verdi. Göstergeyi çalma kontrollerinin yanına aldık. Sürgüleri seçili katmanla ilişkilendirdik. Diğer AVE uygulamalarının ortak temaları değişmedi.

[Izgaralı sürüm](Tasarim-Arsivi/04-izgara.html) · [Izgara](Tasarim-Arsivi/Gorunumler/04-koyu.png) · [Dalga](Tasarim-Arsivi/Gorunumler/04-dalga-koyu.png)

### 05 · İlk sesli deneme

Izgaranın tuşa basış zamanını zorla değiştirmemesi gerekti. Her vuruşun tur içindeki konumu ayrıca saklanıyor. Bir kutuya iki kez basarsan iki giriş de kalıyor. Serbest özgün zamanı koruyor, Hafif çizgiye mesafeyi yarıya indiriyor, Tam en yakın çizgiye hizalıyor. Özgün zamanlama sonradan geri çağrılabiliyor.

Kendi kayıtlarından bir kahkahayı veya kısa bir konuşmayı tuşa atabilmek için dosya seçme, başlangıç ve bitiş saniyesi, ön dinleme ve tuşa atama eklendi. Yerleşik efektler yankı, filtre, tekrar, bas, tiz ve radyo. Sürgüler miktarı değiştiriyor. Güç düğmeleri tek efekti, Efektsiz düğmesi tüm zinciri geçici olarak kapatıyor. Oklarla efekt sırası değişiyor.

[Sesli sürümün arşiv kopyası](Tasarim-Arsivi/05-ses-ve-efektler.html) · [Ses ata](Tasarim-Arsivi/Gorunumler/05-ses-ata-koyu.png) · [Efekt sırası](Tasarim-Arsivi/Gorunumler/05-zincir-tetos.png)

## Burada durduk

**Ses dosyaları ve kesim seçimleri sayfa yenilendiğinde kayboluyor.** Tuş girişleri, zamanlama ve efekt ayarları aynı tarayıcıda kalabiliyor. İlk geliştirme işi, bir projeyi sesleriyle birlikte kaydedip geri açmak ve kopya üzerinde çalışırken asıl projeyi korumak.

Hazır ses setleri henüz sessiz. WAV dışa aktarma, mikrofon, dosyayı çoklu pad'e otomatik dilimleme, detaylı vuruş düzenleme, sahneler, zaman çizelgesi ve gerçek eklenti desteği bekliyor. Son 60 saniyeyi kurtarma, MIDI cihazı ve masaüstü eklentileri ilerisi için fikirler.

## Arşiv kaydı

İlk dört stüdyonun düzenlenebilir kaynakları oturumdaki değişikliklerden geri oluşturuldu. Önceki aşamalarda kaydedilen SHA-256 özetleriyle eşleştiler. Beşinci kaynak güncel kopyadan alındı. İlk katalog da önceki dosya özetiyle doğrulandı. Ekran görüntüleri arşivdeki çalışan sayfalardan iki temada yeniden alındı. Görüntüler örnek taslak durumlarını gösterir. Kullanıcının kişisel ses kayıtları ve tarayıcı projeleri arşive alınmadı.
