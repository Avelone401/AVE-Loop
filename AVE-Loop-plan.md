# AVE Loop · İlk sürüm planı

**AVE Loop** şimdilik çalışma adı. Hedef, tarayıcıyı açtıktan sonra bir dakika içinde kendi ritmini kaydedip üstüne ikinci bir ses çalabilmen. Parçayı sen oluşturacaksın. Uygulama ritim, melodi veya düzenleme üretmeyecek.

## Bugün neleri deneyebilirsin?

**Kendi sesini kullan.** AVE-Loop.html dosyasında Yeni'ye bas. Z tuşunu seçip Ses ata'yı aç. Örneğin bir arkadaşının konuşmasından yalnızca gülüşünü almak için ilgili dosyayı seçip başlangıç ve bitişi saniye cinsinden gir. Ön dinle ile kontrol et, ardından Tuşa ata'ya bas. Aynı dosyayı başka bir tuş için seçip başka bir bölümü kullanabilirsin. Özgün dosya değişmez.

**İki sesi karıştır.** Kaydet'e basıp tuşlara vur. İlk vuruşla bir tur başlar. Bir tur bitince çaldıkların tekrarlanır. Diğer sesi farklı bir katmana atarsan ikisini ayrı işleyebilirsin. Örneğin Davul'daki kahkahanın tekrarlarını artırırken Melodi'deki konuşmayı temiz bırakabilirsin. Şu an yalnızca kendi atadığın sesler duyulur. Hazır setler görsel örnektir.

**Efektleri gör ve ayarla.** Katman adını seç. Sağ alttaki liste o katmanın efektlerini sırayla gösterir. + Efekt ekle ile yankı, filtre, tekrar, bas, tiz ve radyo arasından seçebilirsin. Sürgü miktarı ayarlar. Güç düğmesi tek efekti kapatır. Oklar sırayı değiştirir, çarpı efekti listeden kaldırır. Efektsiz ile bütün zinciri geçici olarak kapatıp karşılaştırabilirsin. Bunlar yerleşik deneme efektleri. Katalogdaki harici eklentiler henüz bağlı değil.

**Izgara dışında çal.** Klavye ve fare girişlerinin zamanları 16 kutudan bağımsız tutulur. Döngü duruyorsa ilk vuruş başlangıcı belirler. Çalarken Kaydet'e basarsan tur başa dönmez. Kutular en yakın adımı özetler, küçük dik işaretler ise vuruşun tur içindeki konumunu gösterir. Aynı kutuya denk gelen iki vuruş ayrı ayrı saklanır.

| Zamanlama | Çizginin 30 ms sonrasına bastığında |
| --- | --- |
| Serbest | 30 ms geç kalır, doğal çalım korunur. |
| Hafif | Aradaki fark yarıya iner ve vuruş 15 ms geç çalar. |
| Tam | Vuruş en yakın çizgiye taşınır. |

Her katmanın zamanlaması ayrıdır. Ortadaki çizgi en yakın adımı temsil eder. Çizginin solu erken, sağı geçtir. Serbest'e dönünce orijinal zamanlama geri gelir. Canlı tuşlar bekletilmez. Düzeltme sonraki tekrara uygulanır.

**Dosya sınırı.** Bu denemede 40 MB'a kadar yerel dosyalar seçilebilir. Dosyalar ve kesim seçimleri yalnızca açık sayfada kalır. Yenileyince sesleri tekrar ataman gerekir. Çalışma sekmelerini değiştirmek sesleri silmez. Henüz WAV çıktısı veya sesleri içeren proje yedeği yok.

## İlk dakikan

1. **Tuşları dene.** Uygulama hazır bir davul setiyle açılır. Kayıt alanı boştur. Z ile tok bir davul, X ile trampet, C ile alkış duyarsın. Tuşa basınca altta sesin kısa açıklaması çıkar.
2. **Bir tur kaydet.** Kaydet'e basınca uygulama ilk vuruşunu bekler. Dört vuruşluk turu üstteki çubuktan takip edersin. Tur sona erince kayıt kendiliğinden kapanır, çaldığın ritim dönmeye devam eder.
3. **Üstüne bir şey çal.** Bas'a geçince aynı tuşlarla bas seslerini denersin. Davulun çalmaya devam eder. Beğendiğinde yeniden Kaydet'e basarsın. Yeni kayıt sıradaki turun başında başlar. Aynı katmana geri dönüp üstüne de çalabilirsin.
4. **İstediğin kadar değiştir.** Geri al son eklediğin turu kaldırır. Bir katmanı silmeden susturabilir, sesini kısabilir veya yalnızca ona yankı ekleyebilirsin.
5. **Sakla.** Projeyi yeniden düzenleyebilmek için kaydedersin. Birine dinletmek için de çaldığın performansı WAV dosyası olarak alırsın.

## Paralel çalışma ve geri dönüş

**Öncelik, yeni bir fikri denerken önceki çalışmaya dönebilmek.** Bir parça içindeki A ve B bölümleri aynı projeye aittir. Çalışma sekmelerine ise birbirinden bağımsız projeler koyabilirsin.

| İşlem | Ne olur? |
| --- | --- |
| **Yeni** | Boş bir sekme açılır. Önceki çalışma kendi adıyla açık kalır. |
| **Kopyada dene** | O anki fikrin ayrı bir kopyası açılır. Tempo, katmanlar, ses seti, efekt ayarları ve sessize alınan kanallar kopyalanır. İki çalışma daha sonra birbirini değiştirmez. |
| **Kalem** | “İlk fikir” ve “Daha hızlı deneme” gibi ayırt edici adlar verebilirsin. |
| **Sekme değiştir** | Devam eden turun o ana kadar girdiğin vuruşları korunur. Kayıt ve çalma durur. Aynı anda yalnızca seçili sekme çalışır. |
| **Geri al** | Yalnızca o sekmedeki son kayıt turunu geri alır. Yeni kopyanın geçmişi, kopyalandığı andan başlar. |
| **Sekmeyi kapat** | Çalışma Kapalılar listesine gider. Listeden seçince aynı hâliyle geri açılır. |

**Yerel taslakta** tuş girişleri, zamanlamalar, efekt sıraları, görünüm ve ayarlar aynı tarayıcıda, aynı sayfa için saklanır. Kapalılar dahil 24 çalışma ve ayrıca toplam kayıt boyutu sınırı vardır. Sınıra gelince önceki kayıt korunur. Saklama başarısızsa uyarı görünür. Özel pencere kapanırsa veya tarayıcı verileri temizlenirse yerel taslaklar kaybolabilir. Kendi seslerinin dosyaları taslak kaydına dahil değildir.

**Sesli sürüm için gereksinim** — İlk ses kaydıyla birlikte proje başına otomatik kayıt, kurtarma geçmişi ve dosyaya yedekleme bulunmalı. Yeni kayıt doğrulanana kadar önceki sağlam sürüm korunmalı. Eski bir sürüm ayrı sekmeye açılmalı. Yedeğe kullanılan kişisel sesler, efekt sırası ve eklenti ayarları da girmeli. Bir sesin kopyada kesilmesi başka projelerin kullandığı özgün kaydı değiştirmemeli.

**Kontrol deneyi** — Davulu kaydet, kopya oluştur, yalnızca kopyanın hızını ve yankısını değiştir. Boş bir üçüncü çalışma aç. Kopyayı kapatıp sayfayı yenile. İlk çalışmanın ses ayarları aynı kalmalı ve Kapalılar listesindeki kopya kendi değişiklikleriyle açılmalı.

## Sesler ve çalma özgürlüğü

İlk sürüm için dört başlangıç seti öneriyorum. Set değiştirince kick hep Z'de, trampet hep X'te kalır. Kaydettiğin katmanların sesi sen değiştirmedikçe korunur.

| Ses seti | Deneyebileceğin sesler |
| --- | --- |
| Akustik | Canlı davul, bas gitar, piyano |
| Elektronik | Keskin davul, elektronik bas, parlak tuşlu sesler |
| 808 | Uzun bas, tok vuruşlar, kısa ziller |
| Lo-fi | Yumuşak davul, sıcak piyano, plak dokusu |

- **Tek sesler ve looplar ayrı durur.** Tek ses, tuşa her bastığında bir kez çalar. Loop, kısa bir kaydı tekrarlar. Hazır loopları kullanmak tamamen isteğe bağlıdır.
- **Sesleri karıştırabilirsin.** Bir setten davul, diğerinden bas seçebilirsin. Kendi ses dosyanı bir tuşa sürükleyip başlangıç ve bitişini belirleyebilirsin.
- **Yardımlar kapatılabilir.** Zamanlama ilk açılışta serbesttir. Hafif veya tam düzeltmeyi katman başına açarsın. Enstrümanlar eklendiğinde uyumlu nota seçimi de isteğe bağlı olacak.
- **Turu uzatabilirsin.** Dört vuruş kısa gelirse sekiz veya on altı vuruşa geçebilirsin. Kısa davul kaydı uzun melodinin altında tekrar eder.
- **Kütüphane için seçim ölçütü.** Hazır sesleri henüz seçmedik. Uygulamayla birlikte dağıtılabilen sesler kullanılacak. Her sesin kaynağı ve kullanım koşulları kaydedilecek.

## Tek ekran, iki tema

TetOS 4.1 varsayılan görünüm. Mor robotlu zemin, açık gri kabartmalı tuşlar, seçili öğelerde kırmızı ve turun süresini gösteren matkap desenli çubuk kullanılır. AVE Koyu'da aynı yerleşim koyu gri yüzeylere ve bloklu ilerleme çubuğuna geçer. Sağ üstteki **Vurgu rengi** seçili tuşların, ses dalgasının, ilerleme çubuğunun ve ayarların rengini birlikte değiştirir. İlk renk turkuazdır. Yanındaki ok varsayılan rengi geri getirir. Çok koyu renklerde küçük işaretler ve yazılar okunabilmesi için açılır.

Ana ekranda çalma tuşları, kayıt, hız ve katmanlar görünür. Ses kütüphanesi, ayrıntılı düzenleme ve dışa aktarma gerektiğinde açılır. Klavye ve fare yeterlidir. Mikrofon yalnızca kendi sesini kaydetmek istediğinde gerekir.

**Izgara ve Dalga** aynı alanı paylaşır. Solda kareye yakın 16 tuş kalır. Sağda her satır bir katmanı, her dörtlü grup bir vuruşu gösterir. Dört vuruşluk turda 16 adım vardır. Seçtiğin tuşun kaydedildiği adımlar büyük renkli kutularla, diğer sesler küçük işaretlerle görünür. Aynı adımda başka bir tuş da kayıtlıysa renkli kutunun ortasında nokta vardır. Çalma sırasında konum işareti adımlar boyunca ilerler.

**Odak** — Izgara ilk aşamada yalnızca gösterim içindir. Izgaraya bakarken yanlışlıkla vuruş silemezsin. Ayrıntılı düzenleme ayrı bir işlem olacak. Dalga görünümü aynı kaydı daha toplu gösterir. Ekrana ikinci bir çizelge eklenmez.

**Görsel dil** — Üst sıradaki bölmeli gösterge ve çapraz taralı sürgüler eski masaüstü ses cihazlarından esinlenir. Üst gösterge hâlâ temsilidir. İleride gerçek çıkışı gösterecek. AVE Koyu'da seçtiğin vurgu rengi göstergeye, sürgülere ve ızgaraya birlikte yansır.

## Bir döngüden parçaya geçiş için öneriler

Şu anki taslakta çalışmalar arasında geçiş yapabilir, kendi seslerini çalabilir ve girdiğin vuruşları görebilirsin. İlk tam sürümde aşağıdaki üç işi yapabilmek, çok sayıda efekt eklemekten daha öncelikli olmalı.

1. **Tek vuruşu düzelt.** Davul kaydını açtığında her ses ayrı bir satırda, zaman ise 16 kutuda görünsün. Tıklayarak bir vuruş ekle veya çıkar. Bir vuruşu sürükleyerek taşı, sesini yumuşat. Diğer vuruşların zamanlaması değişmesin.
2. **Bir fikrin farklı hâllerini sakla.** Beğendiğin döngüyü A olarak bırakıp B'ye kopyala. B'de bası ekle, C'de davulu değiştir. Bir bölümü seçtiğinde o anki tur bitsin, ardından yeni bölüm başlasın. Önceki bölüme her an geri dönebil.
3. **Çaldığın geçişleri kaydet.** Girişten ana bölüme geçerken bir katmanı sustur, filtreyi aç, sonra ritmi geri getir. Performans kaydı bu hareketleri de saklasın. Sonradan tekrar dinleyebil ve tek bir ses dosyası olarak paylaşabil.

**İlk kullanım deneyi** — Rehber açmadan 10 dakika içinde davul ve bas çal, bir hatayı düzelt ve iki farklı bölümden oluşan 30 saniyelik bir kayıt al. Bu bir tasarım hedefi. Sesli sürümle henüz sınanmadı.

## Miks ve son ses ayarı

**Miks**, seslerin birbirini örtmemesi için aralarındaki dengeyi kurmaktır. Örneğin bas davulu bastırıyorsa yalnızca bası kısarsın. Ana ekranda ses, yankı ve filtre elinin altında kalır. Daha fazlası için seçili katmanın Efekt Stüdyosu açılır.

**Mastering**, bitmiş parçayı dinlenmeye ve paylaşılmaya hazırlama aşamasıdır. İlk sürümde ana ses göstergesi, ani yüksek seviyeleri sınırlayan bir koruma ve dışa aktarmadan önce dinleme olacak. Ayrıntılı mastering araçlarını daha sonra değerlendiririz.

## Efekt Stüdyosu ve eklentiler

AVE'nin çizim uygulamasındaki G’MIC düzenini sese uyarlayacağız. Kütüphane yeni efekt ve enstrüman paketlerine açık olacak. Yeni bir paket eklendiğinde ana çalma ekranı aynı kalacak. [Türkçe eklenti adayları kataloğunu aç](Eklenti-katalogu.html).

### Nasıl kullanacaksın?

1. Bir tuşu, davul gibi bir katmanı veya parçanın tamamını seç. Örneğin sadece trampete yankı eklemek istersen kick aynı kalsın.
2. **Efekt Stüdyosu** içinde sesin nasıl olmasını istediğini yaz. “Eski kaset”, “boğuk”, “uzay”, “daha geniş” gibi ifadelerle teknik adları bilmeden arayabil. Bankalar, kategoriler, yıldızlı favoriler ve son kullanılanlar ayrı erişilebilir olsun.
3. Döngü çalarken bir efekti geçici olarak dinle. **Önce / Sonra** ile aynı bölümü efekt kapalı ve açık dinle. Vazgeçince eski ses geri gelsin. Yeni bir efekt denemek asıl kaydı değiştirmesin.
4. **Zincire ekle** ile efektleri üst üste uygula. Örneğin önce sesi biraz kirlet, sonra tekrar ekle, en sona küçük bir oda yankısı koy. Sırayı değiştir, tek bir efekti kapat veya etkisini azalt. Beğendiğin düzeni adlandırıp başka bir projede kullan.
5. **Enstrümanlar** bölümündeki eklentiler tuşlarla çalınan ses kaynağı olur. MIDI araçları nota komutlarıyla çalışır. Bunlar ses efektlerinden ayrı listelenir.

### İlk ses bankaları

| İstediğin sonuç | Denenecek araçlar |
| --- | --- |
| Küçük oda, salon, uzay | Oda ve salon yankısı, uzun parlak yankı |
| Ritmik tekrar | Gecikme, sağdan sola tekrar, kısa takılma |
| Boğuk, parlak, tok | Filtreler, bas ve tiz ayarı, ekolayzır |
| Kirli, sert, eski kaset | Doygunluk, distorsiyon, bit derinliği düşürme, bant dalgalanması |
| Dalgalı, geniş, hareketli | Chorus, flanger, phaser, tremolo, stereo genişliği |
| İnce, kalın, ters | Perde değiştirme, oktav, ters çalma |
| Dengeli ve temiz | Kompresör, gürültü kapısı, çıkış sınırlayıcı, seviye göstergesi |
| Tuşlardan yeni sesler | Davul örnekleyici, bas ve melodi sentezleyicileri, SoundFont çalıcı |

### Hangi eklentiler çalışabilir?

- **Yerleşik banka.** Temel efektler ilk açılışta hazır olacak. Tarayıcıdaki ses işleme için [Web Audio ve AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet) değerlendirilecek. Efektin adı, ayarları, varsayılan değerleri ve sürümü bir katalog kaydıyla tanımlanacak.
- **Web eklentileri.** Öncelik [Web Audio Modules 2](https://www.webaudiomodules.com/docs/intro/) uyumlu efekt ve enstrümanlar. [WAM topluluk dizinindeki](https://www.webaudiomodules.com/community/plugins.json) 58 kayıttan dört video aracını çıkardık. Türkçe listede 38 efekt ve yardımcı araç, 5 enstrüman, 8 MIDI aracı ve 3 modülasyon aracı var. Bunlar yalnızca aday. Kurulum, lisans ve uyumluluk henüz doğrulanmadı. Sayılar uygulamanın destekleyeceği toplamı sınırlamaz.
- **Yeni efekt paketleri.** [Faust kütüphanelerindeki](https://faustlibraries.grame.fr/libs/) uygun ses işleme bileşenleri, gerekirse [web eklentisi olarak hazırlanabilir](https://www.webaudiomodules.com/docs/usage/generate-with-faustide/). Her paket için kullanım ve dağıtım koşulları ayrı incelenecek.
- **Bilgisayara kurulan eklentiler.** Windows için [VST3 modülleri](https://steinbergmedia.github.io/vst3_dev_portal/pages/Technical%2BDocumentation/VST%2BModule%2BArchitecture/Index.html) yerel bir yükleyici uygulama gerektirir. Web sürümünde doğrudan açılmaz. Daha sonra isteğe bağlı bir masaüstü bileşeni değerlendirilecek. Temel çalma işlevleri buna bağlı olmayacak.

### Bir eklentiyi hazır saymadan önce

- Katalogda kimlik, sürüm, kaynak, lisans, Türkçe açıklama ve kullanılabileceği yerler kayıtlı olsun. İsimleri benzer olsa bile farklı eklentilerin ayarları karışmasın.
- Başlangıçta yalnızca katalog ve temel sesler yüklensin. Ek paketleri kullanıcı seçsin. Projeden gelen bilinmeyen bir eklenti kendiliğinden indirilip çalıştırılmasın.
- Kendi döngünle açma, kapama, sıralama, gecikme, ayarları kaydedip yeniden açma ve WAV çıktısında aynı sonucu alma denensin. Yalnızca doğrulanan işlevler kullanılabilir olarak gösterilsin.
- Arkadaşında eklenti eksikse proje yine açılsın. Eksik eklentinin yeri ve ayarları korunsun. İstenirse efektli katmanın ses kopyası projeye eklensin. Böylece eklenti dosyasını paylaşmadan sonucu dinletebilirsin.

## Geliştirme sırası

1. **Çalma hissi ve kayıt güvenliği.** Tuş tepkisini, ritmin tekrarda kaymamasını ve aynı anda birkaç ses çalmayı dene. Yeni sekme, bağımsız kopya, otomatik kayıt, kurtarma ve proje yedeğini ilk aşamada gerçek sesle doğrula.
2. **Efekt altyapısı.** İlk yerleşik efektleri de eklentilerle aynı zincir üzerinden çalıştır. Bir harici web efekti ve bir web enstrümanıyla baştan sona deneme yap. Sonuçları doğrulamadan kütüphaneyi büyütme.
3. **Kendi parçanı kurma.** Bas, melodi, hazır looplar, kendi sesini ekleme, katman ayarları, efekt bankaları ve kapatılabilir ritim yardımlarını ekle.
4. **Paylaşma.** WAV çıktısını tamamla. Taşınabilir yedeği ikinci bir bilgisayarda açarak eklediğin seslerin ve efekt ayarlarının korunduğunu dene.

Sonraki sürümlerde mikrofon kaydı, bir sesi dilimleyip tuşlara dağıtma, giriş ve nakarat arasında canlı geçiş, son çaldıklarını geri getirme ve MIDI cihazı desteği değerlendirilebilir. Çift parçalı DJ masası ilk sürümün dışında.
