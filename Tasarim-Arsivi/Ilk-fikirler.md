# İlk konuşmadaki arayüz fikirleri

[Görsel arşiv](../BASLA.html) · [Gelişim günlüğü](../GELISIM.md)

İlk konuşmada aşağıdaki düzenleri metinle tarif ettik. Bu sayfa o fikirleri ve daha sonra verilen kararları saklıyor.

## Klavye bir müzik cihazı gibi

| 1 · Vokal | 2 · Efekt | 3 · Zil | 4 · Ters ses |
| --- | --- | --- | --- |
| **Q** · Piyano | **W** · Synth | **E** · Kısa tel sesi | **R** · Gitar |
| **A** · Kapalı zil | **S** · Açık zil | **D** · Tom | **F** · Perküsyon |
| **Z** · Kick | **X** · Trampet | **C** · Alkış | **V** · Bas |

Bu ilk eskizde farklı ses aileleri aynı yüzeydeydi. Sonraki tasarımda her ses ailesine ayrı bir tuş grubu verdik. Elin aynı yerde kalıyor. Üstte Davul, Bas, Melodi veya Looplar arasından seçim yapıyorsun.

## Üst üste canlı kayıt

```text
Davul      ▰▰▰▰ ▰▰▰▰ ▰▰▰▰     Açık
Ziller     ▰▰▰▰ ▰▰▰▰ ▰▰▰▰     Açık
Bas        ▰▰▰▰ ▰▰▰▰ ▰▰▰▰     Açık
Melodi     ▰▰▰▰ ▰▰▰▰ ▰▰▰▰     Açık
Vokal      ──────────────     Boş
Efekt      ──────────────     Boş
```

İlk fikir altı katmandı. Çalışan taslakta dört katman var. Ziller davul grubunda. Kendi vokalini istediğin bir tuşa atabilirsin. Efektler seçili katmanın altında duruyor.

## Vuruşların yerini görme

İlk eskizde her davul sesini ayrı bir satırda sekiz kutuyla gösterdik. Bugünkü görünüm tek bir turu 16 adıma böler. Kareler hangi adımlarda ses olduğunu gösterir. Vuruş zamanını tek tek taşıma ve değiştirme sonraki aşamadır.

## Canlı efekt denemeleri

```text
       Filtre        Yankı        Tekrar
          ◉            ◉            ◉

       Bozulma       Perde          Bas
          ◉            ◉            ◉

      ┌────────────────────────────────┐
      │            XY alanı            │
      │                       ✦        │
      └────────────────────────────────┘
      [Takılma]  [Ters]  [Fren]  [Roll]
```

Farenin iki yöndeki hareketiyle iki efekti aynı anda yönetme fikri burada doğdu. Bu panel prototipte bulunmuyor. İlk tercihler görünür sürgüler, efekt sıralama ve efekt öncesi / sonrası karşılaştırması oldu.

## Saklanacak diğer fikirler

- Bir kaydı kesip bölümlerini 16 tuşa dağıtmak.
- Bir bölümün farklı hâllerini kaydetmek ve tur sınırında aralarında geçmek.
- Canlı efekt hareketlerini performansla birlikte kaydetmek.
- Kayıt düğmesine basmadan çalınan son 60 saniyeyi isteğe bağlı olarak geri çağırmak.
- Klavye veya bir MIDI cihazıyla tam ekran çalabilmek.

İlk sürümün dışında kalan öneriler arasında çift çalarlı DJ masası var. Kullanıcı üretimi kendisi yapmak istediği için otomatik beste ve ritim üretimi kapsamdan çıkarıldı.
