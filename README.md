# Wordshift

**Kelimelerini ekle, kartlarla öğren, sorularla pekiştir, oyunlarla tekrar et.**

Wordshift; kendi çalışma setlerini oluşturabildiğin, dil alıştırmaları yapabildiğin ve kelimelerini oyunlarla tekrar edebildiğin bir web uygulamasıdır. Kurulum gerektirmez, tarayıcıdan açılır; telefonda ve bilgisayarda çalışır.

### [▶ Uygulamayı aç](https://goktoog.github.io/Wordshift/)

## Zindan Düellosu

**Oyunlar → Zindan Düellosu** üzerinden seti, bot zorluğunu ve kahramanını seç. Aynı oyun hazır setlerin ve kendi setlerinin içinden de açılır. PvP için **Çevrimiçi PvP** listesinden Zindan Düellosu’nu seçip oda kurabilir, kodla katılabilir veya aynı havuzda rakip arayabilirsin.

Mevcut WordShift PvP kurulumunda, bu sürümdeki `supabase/07-Zindan-Duellosu.sql` dosyasını SQL Editor’da **WordShift 07 - Zindan Düellosu** adıyla kaydedip bir kez çalıştır. Eski 07 sorgusunu uyguladıysan güncel dosyayı da çalıştır. Böylece sunucu ve site aynı kart maliyetlerini ve etkilerini kullanır. Sonradan kelime eklemek için SQL çalıştırman gerekmez.

## Hazır arşiv kurulumu

2 Aralık güncellemesinde Supabase tarafında “Wordshift kurulumu tamamlandı” sonucunu aldıysan doğrudan güncel siteyi yayımlayabilirsin. GitHub Pages iş akışı `main` dalından `frontend/` klasörünü yayımlar.

Mevcut Wordshift veritabanına bu güncellemeyi ilk kez uygularken [SQL Editor kurulum klasöründeki](supabase/sql-editor-2026-12-02/) dosyaları sırayla kullan.

1. SQL Editor'de `01-Aktarimi-Hazirla.sql` dosyasını çalıştır.
2. Table Editor'de `public.wordshift_20261202_aktarim` tablosunu aç. **Insert → Import data from CSV** ile `02-Hazir-Setler.csv` dosyasını içe aktar.
3. SQL Editor'de `03-Arsivi-Etkinlestir.sql` dosyasını çalıştır. Sonuç satırında **Wordshift kurulumu tamamlandı** yazar.

## Nasıl kullanılır?

1. Siteyi aç. Hemen denemek için **Misafir olarak dene**'yi seç; hesap istemez, ilerlemen tarayıcıda kalır ve çıkış yaptığında veya site verilerini temizlediğinde silinir.
2. Çalışmalarını cihazlar arasında saklamak, setlerini paylaşmak ve sıralamaya girmek için **Google** veya **e-posta** ile üye ol.
3. **Yeni çalışma seti** oluştur, kelimelerini veya sorularını ekle. Hazır **başlangıç setleriyle** de hemen çalışmaya başlayabilirsin.
4. Kartlarla öğren, **Öğren / Test / Deneme** ile kendini sına, **Oyunlar** bölümünde eğlenerek tekrar et.

## Özellikler

- **Kişisel kütüphane:** Çalışma setleri, kelimeler ve kalıplar oluşturma; setlerin adını değiştirme ve silme; toplu kelime ekleme.
- **Öğrenme:** Çevrilebilir ve kaydırılabilir kartlar, yazılı cevaplar, "bilmediklerim ve boş bıraktıklarım" tekrar listesi.
- **Soru çeşitleri:** Çoktan seçmeli, boşluk doldurma, çeviri ve paragraf.
- **Çalışma seçenekleri:** Öğren, Test ve süreli Deneme; içerik türü ve 20 / 50 / tümü seçimi.
- **Oyunlar:** On bir oyun, set ekranından veya oyun salonundan başlatılabilir. Çiz ve Bil ve Yasak Kelime çevrimiçi, aynı cihazda iki kişi veya tek kişilik tahmin alıştırması olarak oynanır.
- **Çiz ve Bil:** Çizen, gizli kelimeyi renkler, fırça, çizgi, dikdörtgen, elips, üçgen ve alan doldurma araçlarıyla anlatır. Çok oyunculu modlar setteki çizilebilir kelimeleri seçer. Uygun kelime çıkmadığında 254 somut çizim konusundan seçim yapılır. Tek kişilik mod mevcut küçük hazır çizim destesini kullanır. Çiz ve Bil ve Yasak Kelime yakın yazımı veya doğru başlayan çok kelimeli bir tahmini bildirir.
- **Yasak Kelime:** Anlatıcı her kartta dört yasağı görür. Gönderilen ipucunda hedef kelime veya yasak bir sözcük geçerse tur kapanır ve anlatıcı 25 puan kaybeder. Doğru tahmin +100, başarılı anlatım +50 puandır.
- **Rövanş:** İki oyunculu maç sonunda aynı mod veya yeni bir mod teklif edilebilir. Rövanş düğmesi oyun kartlarını açar. Rakip kabul edebilir veya reddedip farklı oyun önerebilir. Bekleme ekranındaki Arkadaşlar listesinden karşılıklı takip ettiğin kişileri odaya davet edebilirsin. Kodla katılım da açıktır.
- **Öğrenme hedefleri** — İlk girişte kartlardan genel İngilizce, seyahat, arkadaşlarla sohbet, iş veya sınav hazırlığı seçilebilir. Sınav kartı YDS ve YÖKDİL seçeneklerini açar. Birden fazla hedef seçildiğinde günün bilgisi bunlar arasında gün gün değişir. Profilde “Hedeflerimi düzenle” ile hedef eklenebilir veya tümü kaldırılabilir.
- **Canlı oyuncu havuzları:** Her oyunda bekleyen oyuncu sayısı, seviyene uygun rakip sayısı ve yeterli veri varsa geçmiş eşleşmelere dayanan bekleme ortalaması.
- **Maç geçmişi:** Profilinde rakip, sonuç, puanlar, doğru/yanlış sayıları, canlar, süre ve Amiral Battı atışları.
- **Keşfet:** Diğer kullanıcıların herkese açık setlerini ara, çalış veya kendi kütüphanene bağımsız kopya olarak ekle.
- **Gizli veya herkese açık setler:** Set oluştururken seçersin, istediğin zaman değiştirebilirsin. Setler varsayılan olarak yalnızca senindir; herkese açık seçersen Keşfet'te görünür.
- **Liderlik tablosu:** XP'ye göre global ve şehir sıralaması.
- **Özel mesajlar** — Sağ alttaki Mesajlar → Yeni mesaj üzerinden arkadaşlarına yazabilirsin. Yönetici tüm kayıtlı üyelere yazabilir. Mevcut Supabase kurulumuna bu güncellemeyi uygulamak için SQL Editor’da `supabase/friends-messages.sql` dosyasını çalıştır. Emoji seçici yedi simgeli kategori içerir. GIF sekmesi KLIPY arama ve önerilerini yüksek içerik filtresiyle kullanır. GitHub reposunda Actions → Variables altında `KLIPY_API_KEY` ayarla ve Pages iş akışını çalıştır. Mesajda yalnızca KLIPY dosya kimliği saklanır. Mesaj menüsünden kendinden silme veya kendi mesajını herkesten silme, sohbet başlığından kendi geçmişini temizleme işlemlerini yapabilirsin. Emoji seçebilir, panodan veya cihazından JPG, PNG, WebP ve GIF gönderebilirsin (dosya başına 4 MiB). Önceden kurulmuş mesajlaşmayı güncellemek için `supabase/chat-media.sql` çalıştır.
- **Profil ve arkadaşlar:** Profil fotoğrafı, kapak görseli, şehir ve seviye. Diğer kullanıcıları takip edebilir, onların profilini, herkese açık setlerini, takipçilerini ve takip ettiklerini görebilirsin.
- **Temalar:** Koyu ve açık tema.

## Başlangıç kütüphanesi

Hazır setler herkes için görünür. Kişisel setlerine otomatik eklenmez; ilerleme ve tekrar listeleri her kullanıcı için ayrı saklanır.

| Set | Kelime / kalıp | Soru |
| --- | ---: | ---: |
| A1 | 1011 | 55 |
| A2 | 1228 | 55 |
| B1 | 2006 | 55 |
| B2 | 2746 | 55 |
| C1 | 985 | 55 |
| C2 | 836 | 0 |
| YDS | 634 | 145 |
| YÖKDİL | 441 | 45 |

Toplam **9.887 kelime/kalıp kaydı ve 465 soru** vardır. Setler arasında ortak kelimeler bulunabilir. Soruların 385'i üretilmiş alıştırma, 80'i projeye sağlanan 2026 Nisan YDS PDF'indendir.

Kaynak sınavı çözmek için **YDS → Çalışılacak içerik → PDF’deki YDS soruları (80) → Test / Deneme** yolunu kullan. Sorular ve gerekli okuma parçaları kaynak görselleriyle gösterilir. Kaynak soru seçiminde deneme süresi 180 dakika, diğer seçimlerde 30 dakikadır.

## Gizlilik

- Setlerin varsayılan olarak **özeldir**. Yalnızca herkese açık yaptığın setler başkalarına görünür.
- Hesabıyla giriş yaptıysan adın, profil fotoğrafın, kapak görselin, şehrin, XP'n ve seviyen herkese açık profilinde görünür. E-posta adresin hiçbir zaman gösterilmez.
- Misafirler global ve şehir sıralamalarını, oyuncu profillerini ve paylaşılan setleri inceleyebilir. Misafirler için kalıcı profil oluşturulmaz. XP ve çalışma ilerlemesi bu tarayıcıda saklanır. Misafir adı sabittir. Set oluşturma ve kopyalama ile profil fotoğrafı yükleme kayıtlı hesaplara açıktır.

## Kullanılan teknolojiler

| Katman | Teknoloji |
| --- | --- |
| Arayüz | HTML, CSS, vanilla JavaScript (ES Modules) |
| Yayınlama | GitHub Pages ve GitHub Actions |
| Hesaplar | Supabase Auth (Google ve e-posta/şifre) |
| Veri | Supabase PostgreSQL |
| Görseller | Supabase Storage |

## Proje yapısı

| Yol | İçerik |
| --- | --- |
| `frontend/` | Uygulamanın kendisi: sayfa, stiller, kod ve başlangıç setleri |
| `supabase/` | Veritabanı yapısını tanımlayan SQL dosyaları |
| `tests/` | Otomatik testler |

## Sınırlar

- Misafirler ve kayıtlı oyuncular aynı odalarda ve kuyruklarda eşleşebilir.
- PvP’de doğru cevaplar XP kazandırır. Misafirlerin puanları ve seviye ilerlemesi yalnızca kendi tarayıcılarında tutulur.
- Kuyruklar yaklaşık 3 saniyede, maç durumu yaklaşık 1 saniyede güncellenir. Hareket animasyonları cihazda çalışır; cevap, süre, can ve sonuçlar Supabase tarafından belirlenir.
- Bir üst seviyeye geçmek için mevcut seviyenin hazır kelime listesindeki farklı kelimelerin en az %75’ini iki ayrı günde doğru hatırla. A1’de bu 852 kelimenin 639’udur. Kartlardaki “Biliyorum” da sayılır. Yanlış cevap kelimeyi yeniden çalışmaya alır. B2 ve üstünde öğrenilmiş kelimelerin en az altısının test, öğrenme veya oyunla doğrulanması gerekir. Eski tarih bilgisi olmayan olumlu kayıtlar bir ilk tekrar sayılır. Profildeki seviye tespit sınavı her basamakta altı sorudan beş doğru arar ve tamamlandığında seviyeyi yeniden belirler.
- XP ve seviye rozetleri çalışma göstergesidir; resmî bir dil yeterlilik sonucu değildir.
- Profil fotoğrafı ve kapak görseli düzenleme kayıtlı hesaplara açıktır.

## Kafanı Kırarım ve misafir erişimi

Mevcut sosyal özellikleri olan Supabase projesinde bu sürümle verilen **Wordshift-Guncelleme.sql** dosyasının tamamını SQL Editor’da bir kez çalıştır. Ardından ön yüzü yayınla. Tek tek kurmak için aynı değişiklikler sırasıyla `supabase/admin-badge.sql` ve `supabase/pvp.sql` içinde bulunur.

Bot maçı için bir setten veya Oyunlar bölümünden **Kafanı Kırarım** seç. İki oyuncu **Çevrimiçi PvP → Kafanı Kırarım** ile eşleşebilir veya oda kodu kullanabilir. Oyuncular üçer canla başlar. Doğru cevap rakibin bir canını götürür. İlk basan kendisine ayrılan sürede cevaplayamazsa veya yanlış cevaplarsa aynı soru rakibe geçer. İki oyuncu da bilemezse yeni soru gelir. Kelime, cümle ve boşluk doldurma soruları seçilen setin içeriğinden gelir.

## Misafir erişimi ve admin rozeti güncellemesi

Sosyal özellikleri kurulu projelerde, bu sürümü yayınlamadan önce Supabase SQL Editor içinde güncel `supabase/admin-badge.sql` dosyasını çalıştır. İlk kurulumda sıra `setup.sql`, `community.sql`, `social.sql`, `admin-badge.sql` şeklindedir. Adminler **Profilim → Profili düzenle → Admin rozeti rengi** alanından renk seçebilir.

Oyun salonu, kişisel setler, hazır setler ve topluluk setleri aynı tek oyunculu oyun listesini kullanır. Cümle Düellosu sette belirtilen seviyenin hazır cümlelerini kullanır. Set adında seviye yoksa içeriklerde en sık görülen seviye, içeriklerde de yoksa oyuncunun seviyesi kullanılır. Kelime Geçidi’nde doğru cevap geçiş hakkı verir. “Şeridi geç” ile güvenli anı seçersin. Her refüjün arasında farklı hızlarda iki trafik akışı vardır. Çarpışmada kaldırıma dönüp aynı hakkı yeniden kullanırsın. Kelime Kulesi’nde doğru anlamı taşıyan platforma zıplayarak kat çıkarsın. Kelime Dedektifi’nde Türkçe ipucunun İngilizcesini harf harf çözersin. Yanlış harfler yedi parçalık çöp adamı tamamlar.

## 0.9 çevrimiçi oyun kurulumu

Mevcut Supabase projesini ve GitHub Pages adresini kullanır. Yeni bir Node.js / Socket.io sunucusu açman gerekmez. Bu ZIP, gönderdiğin güncel proje üzerine hazırlanmıştır; sosyal özellikler, seviye sınavı ve mevcut içerikler korunmuştur.

1. ZIP içindeki `Wordshift-GitHub/supabase/pvp.sql` dosyasını VS Code'da aç. **Ctrl+A → Ctrl+C** ile tamamını kopyala.
2. [Supabase projenin SQL Editor sayfasını](https://supabase.com/dashboard/project/ageaooejmhwxpaajelbw/sql/new) aç. **New query** seç, yapıştır ve **Run** düğmesine bas. `Success. No rows returned` normaldir. Dosya tekrar çalıştırılabilir. Önceden kullanılan `setup.sql` kurulmuş olmalı; mevcut tabloları veya hesapları silmez.
3. ZIP'in içindeki proje dosyalarını mevcut Git bağlantılı **Wordshift-GitHub** klasörünün içine kopyala, aynı dosyaları değiştir. `.git` klasörünü silme. Yeni clone veya Initialize Repository yapma.
4. VS Code → **Source Control → Stage All → Commit → Push / Sync Changes**. GitHub Actions başarılı olunca siteyi **Ctrl+F5** ile yenile.
5. İki farklı tarayıcı profili veya iki ayrı hesap kullan: birinci tarayıcıda **Oyunlar → Oda oluştur / Koda katıl → oyun ve set seç → Arkadaş için oda oluştur**. İkinci hesapta aynı ekrandan 10 karakterli kodu gir. Aynı hesabın iki sekmesi iki rakip sayılmaz.
6. Hızlı eşleşme için oyun havuzundaki **Online rakip ara** düğmesini kullan. Aynı oyun ve aynı profil seviyesindeki oyuncular eşleşir. Kimse yoksa beklenir; bot gerçek oyuncu gibi gösterilmez. Başka oyunun havuzuna geçilebilir. Oda koduyla farklı seviyedeki arkadaşlar da oynayabilir.
7. Maç bittiğinde **Profilim → Çevrimiçi maç geçmişim** bölümüne bak. Satıra dokunarak ayrıntıları aç.

### Oyun kuralları

| Oyun | Çevrimiçi kural |
| --- | --- |
| Word Runner | Ortak başlangıç, 3 can. Engel sorusuna 10 saniye. Yanlış / boş cevap bir can götürür. Canı tükenen kaybeder. |
| Meteor Avı | 3 can. Her hedef için 10 saniye. Yanlış hedef / sürede ateş etmemek bir can götürür. Roket sabittir; hedefe döner ve füze atar. |
| Amiral Battı | 3, 2 ve 1 hücrelik gemiyi yerleştir/döndür. Filo hazırlığı 120 saniye. Cevap için 10 saniye, doğru cevaptan sonra atış için ayrıca 10 saniye. Sıralı oynanır; rakibin tüm gemilerini batıran kazanır. |
| Kelime Blokları | Solda İngilizce, sağda Türkçe. En fazla 8 çift, 60 saniye. Doğru +100, yanlış −15 (puan sıfırın altına inmez). Yüksek puan; eşitse daha erken bitiren kazanır. |
| Kelime Kulesi | İki oyuncu birinci katta yan yana başlar. Kamera kendi penguenini takip eder ve dört ardışık kat gösterir. Doğru platform bir kat kazandırır. Üç canı tükenen elenir. |
| Kelime Geçidi | Doğru cevap geçiş hakkı verir. İki oyuncu yan yana başlar. Oyunculardan birinin son canı bittiği anda maç sona erer ve rakibi kazanır. Çarpışmada bir can kaybedip kaldırıma dönersin. |
| Kelime Dedektifi | Her yanlış harf veya süresi dolan kelime çizime bir parça ekler. İki oyuncunun çizimi de görünür. Yedinci parçada oyuncu elenir. |
| Kafanı Kırarım | Soru uzunluğu ve türü okuma süresini belirler. Düğmeye basıldığında seçenekleri okumak veya yanıtı yazmak için ayrı bir süre başlar. Yanlışta soru rakibe geçer. Üç isabet kazanır. |
| Cümle Düellosu | Seviyeye göre 6 hazır cümle, kelime sayısı, yan cümleler, devrik yapılar ve birleşik fiil yapıları süreyi belirler. Karışık kelimelerden Türkçe anlamına uygun İngilizce cümle kur; yanlış gönderim cümleyi bitirmez, süre dolana kadar düzeltebilirsin. Çevrimiçi maçta cümleyi ilk doğru tamamlayan +100 alır ve hemen sonraki cümleye geçilir; süre dolana kadar kimse tamamlayamazsa kimse puan almaz. |

- Runner ve Meteor'da iki oyuncu aynı turu tamamladıktan sonra canlar karşılaştırılır; ikisi de aynı turda son canını kaybederse berabere olur. Kelime havuzu bittiğinde yaşam mücadelesi devam eder. Maçın üst sınırı 15 dakikadır; bu sınıra ulaşılırsa önce kalan can, sonra puan karşılaştırılır.
- Bağlantı kesilince **30 saniye** yeniden bağlanma süresi vardır. **Oyunlar → Oda oluştur / Koda katıl** devam eden odayı açar. Süre geçerse bağlı oyuncu kazanır; ikisi de kopmuşsa beraberlik kaydedilir. **Odadan ayrıl** düğmesi maç başladıktan sonra yenilgi sayılır.
- Kuyrukta en fazla 10 dakika beklenir. Bekleme sayıları seni ve özel kodlu odaları içermez. “Uygun rakip” sayısı profil seviyene göre filtrelenir. Bekleme tahmini son 24 saatte en az 3 eşleşme varsa gösterilen ortalamadır; yeni oyuncunun ne zaman geleceğini garanti etmez.
- Kelime oyunlarında en az 4 farklı kelime ve farklı karşılık gerekir. Seçilen setin en fazla 20 kelimesi (bloklarda 8) rakiple paylaşılır; setin bütünü veya hesap verileri paylaşılmaz. Hızlı eşleşme oyun salonundan açıldığında varsayılan olarak seviyene uygun başlangıç setini kullanır. Cümle oyunu hazır cümle havuzunu kullanır.
- Misafirin gördüğü maç özeti bu tarayıcıya kaydedilir ve çıkışta silinir. İki misafirin maçı sunucudaki maç geçmişine yazılmaz. Kayıtlı oyuncunun geçmişinde misafir rakip yalnızca “Misafir” olarak görünür. Sunucuda bir kez kaydedilir; skor/can doğrudan tarayıcıdan yazılamaz. Aktif oda kayıtları 24 saat sonra temizlenir, maç geçmişi korunur.
- Bu sürüm küçük ölçekli oyunlar için Supabase RPC üzerinden düzenli durum sorgular. WebSocket tabanlı hareket senkronizasyonu kullanmaz. Canlı projedeki kullanıcı ve ağ koşullarını iki ayrı hesapla test et.

### Geliştirme ve test

`npm run check` sözdizimi kontrolünü, `npm run test:games` temel oyun mantığı kontrollerini çalıştırır. Ayrıntılı testler için Node.js 24 ile `npm install --prefix tests` ve `npm test --prefix tests` kullan. PvP testleri gömülü PostgreSQL'de iki hesap, yetkiler, süreler, canlar, eşleşme, maç sonuçları ve kayıtları kontrol eder. Arayüz testleri DOM / animasyon zamanlamasını taklit eder; gerçek tarayıcı çizimini veya canlı Supabase bağlantısını doğrulamaz.

## Kaynaklar

- A1–B2 listeleri projeye sağlanan Ozan Dur hazırlamalı kelime PDF'lerinden; akademik ek kelimeler Ahmet Akın / Akın Dil YDS & YÖKDİL listesinden aktarılmıştır. Kaynaklar içeriklerde belirtilir.
- C1 seçkisi ve ek alıştırmalar proje için hazırlanmıştır; düzeyler yaklaşık çalışma etiketidir.
- Kaynak YDS soruları sağlanan PDF'nin görsellerini ve cevap anahtarını kullanır. PDF'nin resmî özgünlüğü bağımsız olarak doğrulanmamıştır. Üretilen sorular kaynak sınav sorularından ayrı işaretlenir.

## Sesler ve cevap gösterimi

- Süreli sorularda son 3 saniyede saniyede bir kısa bip çalar. Çevrimiçi eşleşme bulunduğunda üç kısa "dın" sesi çalar; sekme arka plandayken de rakip aranmaya ve ses çalmaya devam eder (tarayıcı sesi engellemiyorsa).
- Yanlış, boş veya süresi dolan sorularda doğru cevap ekranda kalır: tek oyunculu oyunlarda yaklaşık 4 saniye, çevrimiçi maçlarda 3,5 saniye. Çalışma modunda "Boş bırak" doğru cevabı gösterir ve "Sonraki" ile devam edilir.

Kelime Kulesi ve Kelime Geçidi üç canla başlar. Oyuncular kendi sorularında ilerler ve kelime havuzu bitince başa döner. Kafanı Kırarım’da eşleşmenin ardından iki oyuncu da 15 saniye içinde bir maskot seçer. İkisi de hazır olunca ilk soru açılır.
