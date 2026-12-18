# KUVARZ OS — Bulut Tabanlı Web İşletim Sistemi

Gazi Üniversitesi **BTÖ-303 Web Tabanlı Programlama** dersi kapsamında geliştirilen **Ara Uygulama 8: Web İşletim Sistemi (Web OS)** projesi.

## Özellikler

- **Açılış ve Masaüstü Kodu Oturumu**: Açılış animasyonu, 3–20 karakter alfanümerik masaüstü kodu doğrulaması, kod bazlı bulut izolasyonu ve çıkış/masaüstü değiştirme.
- **Masaüstü ve Pencere Yöneticisi**: Sürükleme, 8 yönlü yeniden boyutlandırma, minimum boyut sınırı, küçültme, ekranı kaplama (görev çubuğunu kapatmadan), kapatma, çoklu pencere, öne getirme (`zIndex`), pointer capture ve cleanup yönetimi.
- **Görev Çubuğu, Başlat Menüsü ve Bağlam Menüsü**: Sabit alt görev çubuğu, açık pencere düğmeleri, gerçek zamanlı saat ve tarih, uygulama aramalı Başlat menüsü, masaüstü sağ tık menüsü.
- **Tam Ekran ve Görünüm**: Tarayıcı Fullscreen API entegrasyonu (`fullscreenchange` ve `ESC` uyumlu), Açık/Koyu tema ve 4 özgün duvar kâğıdı (`.ayarlar.json` üzerinden bulutta kalıcı).
- **Görev Yöneticisi**: Canlı açık pencere listesi, pencere sayısı, görev sonlandırma, sistem çalışma süresi, çevrimiçi/çevrimdışı durumu ve tarayıcı bellek şeffaflığı.
- **Uzak Masaüstü ve Bulut Dosya Sistemi (`@vercel/blob`)**:
  - İlk kurulumda otomatik `Masaüstü`, `Belgeler`, `Resimler` klasörleri ve `Belgeler/Merhaba.txt` dosyası.
  - Boş klasörler için gizli `.klasor` işaretçisi.
  - **Dosya Gezgini**: Klasör oluşturma, yeniden adlandırma (güvenli kopyala+sil), silme (alt içeriklerle birlikte), sürükle-bırak ve çoklu dosya yükleme, dosya indirme, yol çubuğu.
  - Çift taraflı kota kontrolü: Dosya başı maksimum **3 MB**, masaüstü toplam kotası **20 MB**.
- **Merkezi Uygulama Kayıt Listesi ve 6 Gerçek Uygulama**:
  1. **Not Defteri**: `Belgeler` klasöründen metin açma/kaydetme, kaydedilmemiş değişiklik uyarısı, durum göstergesi.
  2. **PDF Birleştir / Böl (`pdf-lib`)**: Tamamen tarayıcıda PDF birleştirme, sayfa aralığı ile bölme, indirme ve `Belgeler` klasörüne kaydetme.
  3. **Resim Boyutlandırıcı (`Canvas API`)**: En-boy oranı kilidi, PNG/JPEG format ve kalite ayarı, önizleme, indirme ve `Resimler` klasörüne kaydetme.
  4. **Hesap Makinesi**: `eval` kullanmadan dört işlem, ondalık, yüzde, sıfıra bölme kontrolü ve işlem geçmişi.
  5. **QR Kod Üretici (`qrcode`)**: Metin/URL doğrulama, renk/boyut/hata düzeltme seviyesi, PNG indirme ve `Resimler` klasörüne kaydetme.
  6. **JSON Biçimlendirici**: `JSON.parse` doğrulama, girintili/girintisiz görünüm geçişi, hata mesajı ve panoya kopyalama.

## Teknoloji Yığını

- **Framework**: Next.js 16 (App Router, Route Handlers)
- **Dil**: TypeScript, React 19
- **Stil & İkonlar**: Tailwind CSS v4, Lucide React, Sonner
- **Depolama & Doğrulama**: `@vercel/blob`, Zod
- **Uygulama Kütüphaneleri**: `pdf-lib`, `qrcode`, HTML5 Canvas API

## Yerel Kurulum ve Çalıştırma

1. Bağımlılıkları yükleyin:
   ```bash
   npm install
   ```
2. `.env.example` dosyasını `.env.local` olarak kopyalayın ve Vercel Blob token'ınızı girin:
   ```bash
   cp .env.example .env.local
   ```
   `.env.local` içine Vercel Dashboard (**Storage → Blob → .env.local**) üzerinden aldığınız `BLOB_READ_WRITE_TOKEN` değerini yazın.
3. Geliştirme sunucusunu başlatın:
   ```bash
   npm run dev
   ```
4. Doğrulama ve test komutları:
   ```bash
   npm run typecheck
   npm run lint
   npm run build
   ```

## Güvenlik Notları

- `BLOB_READ_WRITE_TOKEN` yalnızca sunucu tarafında (`src/lib/storage/blob-service.ts`) okunur; istemci bileşenlerine veya API yanıtlarına asla gönderilmez.
- Tüm dosya ve klasör yolları Zod ve özel kapsam denetleyicisi (`buildScopedBlobPath`, `stripDesktopPrefix`) ile doğrulanır; `..`, backslash, gizli sistem dosyaları (`.ayarlar.json`, `.klasor`) ve masaüstü kodu dışı erişimler engellenir.
