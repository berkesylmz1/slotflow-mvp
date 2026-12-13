# SlotFlow MVP — Çalışan web uygulaması kaynak kodu

**Course:** Innovation & Entrepreneurship · TÜBİTAK 2209 proje uygulaması (ders uyarlaması)

Bu proje, önceki SlotFlow BMC ve Q2 sunumunu temel alan **tek işletmelik MVP** kaynak kodudur. Uygulama Next.js 16 (App Router), React 19, TypeScript, PostgreSQL (Supabase) ve opsiyonel n8n webhooklarından oluşur.

> **Dürüst durum:** Kaynak kod ve birim testleri oluşturuldu. Bu paket henüz kullanıcının GitHub/Vercel/Supabase hesaplarında kurulup canlı URL üzerinde test edilmedi. Domain satın alınmadı. Kod içindeki `DEMO_MODE` yalnızca **yerel** geliştirmeye izin verir; Vercel üzerinde kalıcı veri tutmaz.

## 1. Neler var?

- `/` — responsive tanıtım sayfası; hizmet, tarih, müsait saat seçimi ve rezervasyon
- `/cancel?id=...&token=...` — sahip olduğun özel bağlantıyla güvenli iptal
- `/` sayfasında bekleme listesi kaydı (hizmet + gün + saat tercihleri)
- `/offer?id=...&token=...` — 15 dakika geçerli iptal kurtarma teklifini kabul etme
- `/admin` — şifreyle korunan işletme paneli; rezervasyon, bekleme listesi, teklifler, fiyat/süre ve çalışma saati ayarı
- `/api/...` — sunucu tarafı doğrulama ve veritabanı işlemleri
- `supabase/schema.sql` — tablolar, RLS, çift rezervasyon engeli (PostgreSQL exclusion constraint) ve güvenli RPC fonksiyonları
- `n8n/` — iki import edilebilir örnek workflow JSON'u; e-posta hesabı ve webhook güvenliği ayrıca ayarlanmalı
- `tests/` — zaman dilimi, uygunluk ve eşleştirme birim testleri

## 2. Bilgisayarda nasıl başlatılır?

1. Bilgisayarda **Node.js 20.9+** olsun.
2. Bu klasörü aç ve `.env.example` dosyasını `.env.local` adıyla kopyala.
3. `.env.local` içinde `DEMO_MODE=true`, en az 12 karakterli `ADMIN_PASSWORD` ve en az 32 karakterli rastgele `SESSION_SECRET` belirle. Bunları GitHub'a yükleme.
4. Terminalde:

   ```bash
   npm install
   npm run dev
   ```

5. `http://localhost:3000` aç. İşletme paneli `http://localhost:3000/admin`.
6. Lokal veriler `data/demo.json` dosyasında saklanır; `.gitignore` bu dosyayı dışlar. Yeniden başlatınca demo kayıtları korunur (aynı bilgisayarda).
7. `npm test` ile testleri çalıştır.

> `npm install` için internet erişimi gerekir. Bu çalışma ortamında Next.js bağımlılıklarının kurulumu ve `next build` henüz çalıştırılamadı; ilk açılışta ekip bunu doğrulamalıdır.

## 3. Üretim ortamı: Supabase + Vercel

1. Supabase'de yeni bir proje oluştur.
2. **SQL Editor** içinden `supabase/schema.sql` dosyasını sırayla bir defa çalıştır (tablolar ve `RPC` fonksiyonları oluşturulur).
3. Supabase Project URL ve sunucuya özel `**`sb_secret_...` biçimindeki secret API anahtarını** al. **Bu anahtarı yalnızca Vercel ortam değişkenlerine** gir; asla `NEXT_PUBLIC_` ile başlayan bir değişkende veya ön yüz kodunda kullanma.
4. Projeyi yeni bir GitHub reposuna yükle (`.env.local` ve `data/demo.json` dahil olmamalı).
5. Vercel → Add New → Project → GitHub reposunu import et.
6. Environment Variables:

   ```text
   DEMO_MODE=false
   SUPABASE_URL=https://PROJECT.supabase.co
   SUPABASE_SECRET_KEY=YOUR_SERVER_SECRET
   ADMIN_PASSWORD=LONG_RANDOM_PASSWORD
   SESSION_SECRET=AT_LEAST_32_RANDOM_CHARACTERS
   NEXT_PUBLIC_SITE_URL=https://your-real-domain.tld
   N8N_BOOKING_WEBHOOK_URL= (opsiyonel, sonra)
   N8N_OFFER_WEBHOOK_URL= (opsiyonel, sonra)
   N8N_WEBHOOK_SECRET= (opsiyonel, önerilir)
   ```

7. Deploy et. Önce Vercel'in verdiği `*.vercel.app` bağlantısında test yap.
8. Domain registrar'ında **uygunluğu bizzat kontrol edilmiş** bir alan adı satın al; Vercel → Project → Settings → Domains üzerinden ekle. Vercel'in verdiği DNS kayıtlarını domain sağlayıcında ayarla. `NEXT_PUBLIC_SITE_URL` değişkenini gerçek HTTPS domainine güncelle ve yeniden deploy et.
9. `n8n/README.md` dosyasındaki sırayla iki workflow'u kur; örnek e-posta hesabı üzerinden doğrula.
10. Dışarıdan gizli pencerede randevu→iptal→bekleme listesi→teklif→onay akışını test et.

**Domain uygunluğu, fiyatı ve canlı URL henüz doğrulanmış değil.** `slotflow.com`, `slotflow.app` gibi isimlerin müsait olduğu varsayılmamalı. Üniversite projesi için uygun fiyatlı bir `.com.tr` veya `.site` alternatifi seçilebilir.

**Vercel Hobby** yalnızca izin verilen kullanım türlerinde (ör. ticari olmayan akademik demo) değerlendirilmelidir. Gerçek abonelik geliri olan ticari ürün için uygun plan seçilmelidir.

## 4. Test senaryosu (Q3 / final kanıtı)

1. İşletme paneline girip bir hizmet ve çalışma saatini kontrol et.
2. Yarın için 60 dk'lık `Manikür` randevusu oluştur; iptal bağlantısını **sakla**.
3. Aynı hizmet, gün ve saati kapsayan zaman aralığıyla başka e-posta adına bekleme listesine katıl.
4. İptal bağlantısıyla ilk randevuyu iptal et.
5. n8n henüz bağlı değilse admin panelinde **İptal kurtarma teklifleri → Linki kopyala** ile test teklifini aç.
6. Teklifi kabul et; yeni onaylı rezervasyonu admin panelinde gör.
7. Teklifi tekrar kabul etmeyi dene: reddedilmeli.
8. Aynı saatte başka rezervasyon yapmayı dene: reddedilmeli veya müsait saatler arasında gösterilmemeli.
9. 15 dakikası dolan teklifi aç: kabul düğmesi devre dışı olmalı.
10. Sayfanın mobil ve masaüstü görünümünü kontrol et.

## 5. Özellikle kapsam dışında bırakılanlar

- Gerçek ödeme alma / kredi kartı kayıtları
- Çok şubeli veya birden fazla personelin paralel takvimi
- WhatsApp/SMS kampanyaları
- AI tahmini veya gerçek makine öğrenmesi modeli (eşleştirme kurallı çalışır)
- Gelişmiş kurumsal audit log ve production-grade rate limiting

## 6. Güvenlik ve etik notları

- Gerçek müşteri verileri yerine ilk testlerde **sentetik veriler** kullanın.
- Müşteri kayıtlarını ve davet bağlantılarını sadece izni olan kişilerle paylaşın; KVKK aydınlatma ve silme süreçleri gerçek pilot öncesinde tamamlanmalı.
- `ADMIN_PASSWORD`, `SESSION_SECRET`, `SUPABASE_SECRET_KEY` ve n8n kimlik bilgilerini asla repoya yazmayın.
- Basit yönetici parolası, sınırlı demo için uygundur; ticari kullanımdan önce tam yetkilendirme, rate limiting, loglama, veri silme ve e-posta teslim garantisi gerekir.
- İptal URL'si bir **erişim anahtarıdır**; başkalarıyla paylaşmayın.

## 7. 5 kişilik ekip planı

| Üye | Görev |
| --- | --- |
| Berke | Proje liderliği, GitHub / Vercel koordinasyonu, iki iş akışı entegrasyonu ve final kontrol |
| Büşra | İşletme görüşmeleri, müşteri problemleri, kullanılabilirlik testleri ve geri bildirim |
| Berkay | Frontend/backend geliştirme, Supabase SQL, rezervasyon/çakışma testleri |
| Lara | Responsive UI, form kullanımı, müşteri akışları ve test sunumu |
| Begnazar | Maliyet planı, test metrikleri, veri toplama ve rapor |

### Geliştirme öncesi doğrulama

Son değişiklikler ekipçe gözden geçirilmeli; test edilmeyen işlevler raporda tamamlanmış gibi gösterilmemelidir.

## Resmî teknik kaynaklar

- Next.js App Router: https://nextjs.org/docs/app
- Next.js Route Handlers: https://nextjs.org/docs/app/getting-started/route-handlers
- Supabase API / RLS: https://supabase.com/docs/guides/api/securing-your-api
- Vercel Git deploy: https://vercel.com/docs/git
- n8n: https://docs.n8n.io/
