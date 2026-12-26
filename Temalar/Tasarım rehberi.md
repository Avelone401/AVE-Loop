# AVE tasarım rehberi

24 Aralık 2026 araştırmasından çıkan kurallar. Yeni tema çizerken ve bir temayı uygulamaya eklerken bu listeye bakılır.
"Kural" diye yazılanlar kaynaklıdır; "AVE kararı" diye yazılanlar bu projeler için bizim seçimimizdir.

## 1. Renk ve okunaklılık

- **Kural:** Normal yazı ile zemini arasındaki karşıtlık en az 4,5:1, büyük yazıda 3:1 olmalı. [W3C yazı karşıtlığı](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- **Kural:** Düğme ve kutu kenarı, işaret ve ilerleme çubuğu gibi tanınması gereken parçalar yanındaki renkle en az 3:1 ister. [W3C yazı dışı karşıtlık](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- **Kural:** Durum yalnızca renkle anlatılmaz. Erkeklerin yaklaşık %8'i kırmızı ile yeşili ayırmakta zorlanır. Yanına yazı ya da farklı bir şekil konur. [Microsoft renk](https://learn.microsoft.com/en-us/windows/apps/design/signature-experiences/color)
- **Kural:** Vurgu rengi az kullanılır, tıklanabilir ya da seçili olanı gösterir. Sade ekranda en çok iki ana, iki yardımcı renk. [NN/g görsel sıra](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/)
- **Kural:** Görselleri eşitlerken Oklab renk uzayı kullanılır; parlaklığı bozmadan ton değiştirmekte eski yöntemlerden daha isabetlidir. [Oklab](https://bottosson.github.io/posts/oklab/)
- **AVE kararı:** Hata rengi temanın vurgu renginden ayrı durur ve hep yazıyla gelir.

## 2. Açık ve koyu sürüm

- **Kural:** Küçük yazı çoğu insanda açık zeminde daha rahat okunur. Fark yazı küçüldükçe büyür ve insanlar bunu kendileri fark etmez. [NN/g koyu görünüm](https://www.nngroup.com/articles/dark-mode/)
- **Kural:** Seçim kullanıcıya bırakılır. Bazı göz rahatsızlıklarında koyu zemin daha iyidir.
- **AVE kararı:** Her temanın açık ve koyu sürümü olur. Koyu sürüm, renkleri ters çevirerek değil ayrıca ölçülerek yapılır.

## 3. Yazı

- **Kural:** Windows'ta en küçük yazı 12 px normal ya da 14 px yarı kalın. Gövde 14, alt başlık 20, başlık 28 px. [Microsoft yazı](https://learn.microsoft.com/en-us/windows/apps/design/signature-experiences/typography)
- **Kural:** Bir ekranda en çok üç yazı boyu, aynı anda en çok iki büyük öğe.
- **Kural:** Satır 50-75 karakteri geçmez. [Baymard satır uzunluğu](https://baymard.com/blog/line-length-readability) Microsoft Windows için 50-60 önerir.
- **AVE kararı:** Karakterli yazı tipi yalnızca başlık ve sayılarda. Dosya adı, ayar ve hata düz yazı tipinde.

## 4. Fotoğraf ve desen

- **Kural:** Fotoğraf üstüne yazı gelecekse en kötü görselle sınanır. %30 siyah perde yetmeyebilir. [NN/g görsel üstü yazı](https://www.nngroup.com/articles/text-over-images/)
- **AVE kararı:** Uygulama içinde yazı düz ve opak panelde durur. Desen ve fotoğraf yalnızca zeminde kalır.
- **Kural:** Fotoğraf değerlendirirken çevresi nötr gri olur, çünkü çevredeki renk algıyı değiştirir. [X-Rite, ISO 3664 açıklaması](https://www.xritephoto.com/documents/literature/en/StandardViewingNTK_EN.pdf) AVE Media'da bu her temada geçerlidir.

## 5. Yerleşim ve düğmeler

- **Kural:** Tıklanan alan en az 24x24 px. [W3C yenilikleri](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/) **AVE kararı:** Ana düğmeler en az 38 px.
- **Kural:** Tıklanabilir şey tıklanabilir görünür. Belirsiz düğmelerde insanlar sayfaya %22 daha uzun baktı. [NN/g düz tasarım](https://www.nngroup.com/articles/flat-ui-less-attention-cause-uncertainty/)
- **Kural:** Önce boşlukla grupla, kutuyu az kullan. Düğmeler arası 8, bölümler arası 12, kenar ile yazı arası 16 px. [Microsoft yerleşim](https://learn.microsoft.com/en-us/windows/apps/design/basics/content-basics)
- **Kural:** Sade ve tanıdık düzen ilk bakışta daha çok beğenilir. [Google araştırması](https://research.google/blog/users-love-simple-and-familiar-designs-why-websites-need-to-make-a-great-first-impression/)
- **AVE kararı:** Tema düzeni değiştirmez. Karakter; renk, doku, çizim ve ilerleme çubuğundan gelir.

## 6. Hareket

- **Kural:** Küçük tepki yaklaşık 100 ms, pencere 200-300 ms, 500 ms üstü ağır gelir. Çıkış girişten kısa olur. [NN/g süre](https://www.nngroup.com/articles/animation-duration/)
- **Kural:** Kendiliğinden başlayıp 5 saniyeden uzun süren hareket durdurulabilmeli. Saniyede üçten fazla parlama olmaz. [W3C durdurma](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)
- **Kural:** Windows'ta animasyonlar kapalıysa tema da durur. [W3C hareket](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) Yiğit'in bilgisayarında kapalı.
- **Kural:** Hareket yalnızca konum ve saydamlıkla yapılırsa daha hafif çalışır. [web.dev](https://web.dev/articles/animations-overview)
- **AVE kararı:** Boşta dönen süs yok. İlerleme çizimi yalnızca iş sürerken oynar.

## 7. Bekleme, hata ve onay

- **Kural:** 2-9 saniyelik işte dönen gösterge, 10 saniye ve üstünde yüzde gösterilir. [NN/g ilerleme](https://www.nngroup.com/articles/progress-indicators/)
- **Kural:** Hata; ne olduğunu düz dille söyler ve ne yapılacağını önerir. [NN/g on ilke](https://www.nngroup.com/articles/ten-usability-heuristics/)
- **Kural:** Onay penceresi yalnızca geri dönüşü zor işlerde çıkar, düğmesi işi söyler: "Tamam" değil "Dosyayı sil". [NN/g onay](https://www.nngroup.com/articles/confirmation-dialog/)

## 8. Windows'a özel

- **Yazı netliği:** Yazı opak zeminde durmazsa Windows'un yazı keskinleştirmesi kapanabilir. [web.dev yazı kenarları](https://web.dev/articles/antialiasing-101) AVE UI denemesinde opak öğeye verilen dış gölge de aynı sonucu verdi. AVE kararı: panelde dış gölge yok, derinlik kenar ve içe dönük gölgeyle verilir.
- **Yüksek karşıtlık:** Windows bu kipte gölge ve geçişleri siler. Önemli bilgi yalnızca bunlarla verilmez. [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/forced-colors)
- **Ayarlar penceresi:** Tek sütun, en çok 1000-1100 px, başlıklarla gruplu. Değişiklik onay düğmesi beklemeden uygulanır. [Microsoft ayarlar](https://learn.microsoft.com/en-us/windows/apps/design/app-settings/guidelines-for-app-settings)

## 9. Hava yaratmak

- **Kural:** Güzel görünen arayüzün küçük kusurları hoş görülür, büyükleri görülmez. "Güzel olmuş" sözü rahat kullanıldığını kanıtlamaz. [NN/g güzellik etkisi](https://www.nngroup.com/articles/aesthetic-usability-effect/)
- **Kural:** Tanıdık bir mekândaki yapısal sapma tekinsizlik verir; insan bulunması çarpıtılmış kamusal iç mekânları daha az tekinsiz yapar. [Diel ve Lewis, 2022](https://orca.cardiff.ac.uk/id/eprint/151790)
- **AVE kararı:** Backrooms havası boşluktan, bayat sarıdan ve durgun sudan gelir. Yazıyı bozarak ya da ekranı titreterek verilmez.
- **AVE kararı:** Her temanın tek bir imzası olur: TetOS'ta matkap, Ilık Havuz'da su ve ördek.

## Teslimden önce bakılacaklar

1. Yazı çiftleri 4,5:1, kenar ve çubuklar 3:1 ölçüldü mü, iki sürümde de?
2. Gri tonda bakınca bitti, hata ve çalışıyor hâlâ ayrılıyor mu?
3. En açık ve en koyu görselle yazılar okunuyor mu?
4. Animasyon kapalıyken her şey anlaşılıyor mu?
5. Dar pencerede taşma var mı, uzun dosya adı düzeni bozuyor mu?
6. Klavyeyle gezerken seçili öğe görünüyor mu?
7. Yazı keskin mi, opak panelde dış gölge var mı?
8. Tema başka temaya sızıyor mu, uygulamanın kendi testleri geçiyor mu?

## Bu araştırmanın sınırları

- Hareketsiz ekranda animasyonun ne kadar güç harcadığına dair sağlam ölçüm bulunamadı; gerekirse kendimiz ölçmeliyiz.
- Boş ekran tasarımı için iyi bir kaynak çıkmadı.
- Yazı keskinliği kaynakları eski. Asıl dayanak AVE UI'da yapılan deneme.
