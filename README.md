# AVE Loop

**[BASLA.html](BASLA.html)** dosyasına çift tıkla. Beş stüdyo ve iki katalog sürümünü TetOS ve AVE Koyu temalarında inceleyebilirsin.

- [Gelişim günlüğü](GELISIM.md) her aşamada neyi neden değiştirdiğimizi anlatır.
- [Devam notları](DEVAM.md) ilk geliştirme işini, testleri ve yeni sohbette kullanabileceğin mesajı içerir.
- [İlk fikirler](Tasarim-Arsivi/Ilk-fikirler.md) başlangıçtaki tuş, mikser ve efekt eskizlerini gösterir.
- `Tasarim-Arsivi` içinde önceki sürümler, kaynaklar ve 20 görüntü bulunur. `Dogrulama` klasörü geliştirici testlerini içerir.

## Stüdyoyu dene

**[AVE-Loop.html](AVE-Loop.html)** dosyasına çift tıklayarak taslağı tarayıcıda açabilirsin. Kurulum gerekmez.

**Kendi eklediğin sesleri çalabilirsin.** Hazır davul ve enstrüman setleri şu an sessiz. Özel sesler, seçtiğin dosyalardan yerel olarak okunur.

## Bir konuşmayı veya kahkahayı döngüye al

1. **Yeni** ile boş bir çalışma aç. Bir tuşa bas, **Ses ata** düğmesinden bilgisayarındaki WAV veya MP3 kaydını seç. Dosya sınırı 40 MB.
2. Başlangıç ve bitiş saniyelerini yaz. **Ön dinle** ile kontrol edip **Tuşa ata** düğmesine bas. Bir başka tuşa da konuşmadan farklı bir bölüm ata.
3. **Kaydet** ile bir tur çal. Tuşlara vuruşların zamanları korunur. **Serbest** doğal çalımı, **Hafif** yarım düzeltmeyi, **Tam** en yakın adıma hizalamayı sağlar.
4. Bir katman seç. **+ Efekt ekle** ile yeni bir efekt dene. Güç düğmesi tek efekti, **Efektsiz** ise tüm zinciri geçici olarak devreden çıkarır. Sürgü miktarı, oklar uygulama sırasını değiştirir.

**Önemli** — Sekme değiştirirken kendi seslerin açık sayfada kalır. Sayfayı yenilediğinde veya kapattığında dosyaları ve başlangıç/bitiş seçimlerini yeniden ataman gerekir. Taslakların saklanması ses dosyalarını kapsamaz. Ses dışa aktarma henüz yok.

## İki fikri yan yana dene

1. İlk denemem açıkken **Kopyada dene** düğmesine bas. Kalemden yeni bir ad ver. İstersen **Yeni** ile tamamen boş bir çalışma aç.
2. Kopyada hızı veya bir katmanın yankısını değiştir. Kaydet'e basıp bir tuşa vur. Izgarada o sese ait renkli adımları görebilirsin. **Dalga** ile aynı kaydın temsili dalga görünümüne geçebilirsin.
3. İlk sekmeye dön. Kopyadaki değişiklikler ilk fikri etkilemez. Kapattığın sekmeleri **Kapalılar** listesinden geri açabilirsin.

Çalışmaları aynı sayfadaki sekmelerde tut. Sayfayı kapatmadan önce **Taslaklar saklandı** yazısını kontrol et. Aynı dosyayı aynı tarayıcıda açtığında sekmeler ve ayarlar geri gelir. Kapalılar dahil en fazla 24 taslak saklanır. Tarayıcı verilerini temizlemek bu taslakları silebilir. Henüz ayrı bir proje yedeği oluşturulmaz.

Üstteki çubuklar gerçek ses ölçümü yapmaz. Taslakta katmanların durumunu temsil eder.

**AVE Koyu** seçiliyken sağ üstteki renk kutusu vurgu rengini değiştirir. Yanındaki ok turkuaza döndürür. Taslak ve aday kataloğu tercihlerini tarayıcıda ayrı ayrı hatırlar.

## Dosyalar

- [Türkçe eklenti kataloğu](Eklenti-katalogu.html) 54 adayı aramana, kategorilere göre süzmene ve favori seçmene olanak verir. Liste tarayıcıda çevrimdışı açılır. Katalog verisi [Kaynak klasöründeki JSON dosyasında](Kaynak/wam-adaylari.json) bulunur. Henüz bir eklenti kurulmadı.

- [İlk sürüm planı](AVE-Loop-plan.md) çalma, kayıt, efektler ve dışa aktarma için önerilen özellikleri içerir.
- [Taslağın kaynağı](Kaynak/ave-loop.html) düzenlenebilir ekran tasarımıdır. Ana klasördeki önizleme bu kaynaktan oluşturuldu.
- [AVE tasarım rehberi](Temalar/Tasarım%20rehberi.md) ortak görsel kuralları içerir.
- [TetOS 4.1](Temalar/TetOS/tetos.html) tema örneklerini gösterir. [TetOS tanımı](Temalar/TetOS/tetos.rs) ve [AVE Koyu tanımı](Temalar/AVE%20Koyu/koyu.rs) renkleri, yazı tiplerini ve düğme biçimlerini belirtir.

Tema tanımları ve görseller, Projeler içindeki ortak Temalar klasöründen alınmış referans kopyalarıdır. Hazır ses paketleri henüz seçilmedi.