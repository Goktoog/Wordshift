import { escape } from '../core/utils.js';
import { siteDetails } from './site-details.js';

// All links, including the daily card and the old bilgi.html links, land on these views.
const topics = {
  "hakkimizda": {
    "title": "WordShift hakkında",
    "html": "<h1>WordShift hakkında</h1>\n<p class=\"ws-intro\">Her gün birkaç kelimeyle başla. Çalıştığın kelimeleri kartlarda, dinleme alıştırmalarında ve oyunlarda yeniden gör.</p>\n<h2>Nasıl çalışır?</h2>\n<p>Seviyeni ve günde kaç dakika ayırabileceğini seç. Bugünkü görevinde yeni kelimelerle tanış, zorlandıklarını tekrar et. Hazır setlerden çalışabilir veya kendi kartlarını oluşturabilirsin.</p>\n<p>Haftanın sonunda WordShift Rewind ile neler öğrendiğini gör ve kendi kelimelerinden hazırlanan testi çöz.</p>\n<h2>Ücretli mi?</h2>\n<p>Dersler, kartlar ve oyunlar ücretsiz. WordShift’e katkıda bulunmak istersen isteğe bağlı Destekçi paketini inceleyebilirsin.</p>\n<a class=\"ws-promo-link\" href=\"#bilgi/destekci\"><img src=\"./assets/supporter-heart.webp\" alt=\"\" width=\"52\" height=\"50\"><span>Destekçi paketini incele</span><span aria-hidden=\"true\">→</span></a>\n<p>Soruların veya önerilerin için <a href=\"#bilgi/iletisim\">bize ulaşabilirsin</a>.</p>"
  },
  "iletisim": {
    "title": "İletişim",
    "html": "<h1>İletişim</h1>\n<p class=\"ws-intro\">Bir sorunla mı karşılaştın, yoksa WordShift için bir fikrin mi var? Bize yaz.</p>\n<div class=\"ws-contact\">\n  <div class=\"ws-correspond\">\n    <span class=\"ws-mail-ico\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\"><rect x=\"2.5\" y=\"4.5\" width=\"19\" height=\"15\" rx=\"3\"/><path d=\"m3 6 7.3 6a2.7 2.7 0 0 0 3.4 0L21 6\"/></svg></span>\n    <div><strong>E-posta</strong><a class=\"ws-email\" href=\"mailto:wordshift.iletisim@gmail.com\">wordshift.iletisim@gmail.com</a></div>\n    <button type=\"button\" data-copy-address aria-label=\"E-posta adresini kopyala\" title=\"Adresi kopyala\"><svg aria-hidden=\"true\" viewBox=\"0 0 24 24\"><rect x=\"8\" y=\"8\" width=\"12\" height=\"13\" rx=\"2.4\"/><path d=\"M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h.5\"/></svg></button>\n  </div>\n  <p data-copy-status role=\"status\"></p>\n  <a class=\"ws-contact-row\" href=\"#bilgi/bildirim\"><span><b>İçerik bildir</b><small>Bir mesaj, profil veya çalışma setiyle ilgili sorunu ilet.</small></span><span aria-hidden=\"true\">→</span></a>\n  <a class=\"ws-contact-row\" href=\"#bilgi/basvuru\"><span><b>Hesap ve veri talepleri</b><small>Verilerine erişmek, bir kaydı düzeltmek veya hesabını silmek için başvur.</small></span><span aria-hidden=\"true\">→</span></a>\n</div>\n<!--CONTACT-->"
  },
  "kullanim": {
    "title": "Kullanım koşulları",
    "html": "<h1>Kullanım koşulları</h1>\n  <p class=\"intro\">Bu koşullar WordShift’in web sitesini, derslerini, oyunlarını ve topluluk özelliklerini kapsar.</p>\n  <h2>Hesabın ve ilerlemen</h2>\n  <p>Hesabına erişebildiğin bir e-posta adresiyle kaydol. Parolanı ve giriş bağlantılarını başkalarıyla paylaşma. Hesabının başkasının eline geçtiğini düşünüyorsan parolanı yenile ve <a href=\"#bilgi/iletisim\">bize bildir</a>. Misafir oturumundaki ilerleme yalnızca o tarayıcıda tutulur ve çıkış yapınca silinir.</p>\n  <h2>Çalışma içerikleri</h2>\n  <p>Seviye, puan ve ilerleme göstergeleri çalışmalarından üretilen tahminlerdir. Resmî sınav sonucu veya sertifika yerine geçmez. Bir yanıtın da kabul edilmesi gerektiğini düşünüyorsan ilgili sorudaki öneri özelliğini kullanabilirsin.</p>\n  <h2>Paylaştığın içerikler</h2>\n  <p>Oluşturduğun içerik üzerindeki hakların sende kalır. Yüklediğin içeriği saklamak, cihazların arasında göstermek ve seçtiğin kişilerle paylaşmak için WordShift’e bu işlevlerin gerektirdiği ölçüde kullanım izni verirsin. Yalnızca kullanma ve paylaşma hakkına sahip olduğun materyalleri yükle.</p>\n  <p>Bir seti herkese açarsan diğer kullanıcılar içeriğini görüp kendi kütüphanelerine kopyalayabilir. Seti sonradan gizlemek önceki kopyaları geri çağırmaz. Hak ihlalinde <a href=\"#bilgi/bildirim\">bildirim yapabilirsin</a>.</p>\n  <h2>Hizmetin güvenliği</h2>\n  <p>Başkasının hesabına erişmeye çalışmak, sıralamayı yapay biçimde değiştirmek, otomatik spam göndermek ve diğer kullanıcıları rahatsız etmek yasaktır. İhlalin niteliğine göre içerik veya erişim kısıtlanabilir. Kararla ilgili itirazları <a href=\"#bilgi/iletisim\">iletişim adresine</a> iletebilirsin.</p>\n  <h2>Ücret ve değişiklikler</h2>\n  <p>Üyelik ücretsizdir. İsteğe bağlı ürünler için ayrıca sipariş onayı gerekir. Önemli değişiklikleri uygulanmadan önce bu sayfada duyururuz. Kanundan doğan tüketici hakların saklıdır.</p>"
  },
  "kurallar": {
    "title": "Topluluk kuralları",
    "html": "<h1>Topluluk kuralları</h1>\n  <p class=\"intro\">Set paylaşırken, mesaj gönderirken ve birlikte oynarken herkesin güvenle çalışabilmesine yardımcı ol.</p>\n  <h2>Saygılı davran</h2><p>Hata yapanlarla alay etme. Tehdit, taciz, nefret söylemi, cinsel sömürü, çocukları tehlikeye atan içerikler ve ısrarlı istenmeyen mesajlara izin verilmez.</p>\n  <h2>Kişisel bilgileri koru</h2><p>Bir başkasının fotoğrafını, adresini, telefonunu veya özel konuşmasını izinsiz yayımlama. Giriş kodu, şifre ya da kart bilgisi isteme. Kullanıcı adında kimliğini açıklamak zorunda değilsin.</p>\n  <h2>Telif haklarına dikkat et</h2><p>Kitap, sınav sorusu, görsel ve diğer materyalleri herkesle paylaşmadan önce paylaşım iznini kontrol et. Başkasının eseriyle kendi hazırladığın içeriği karıştırma.</p>\n  <h2>Çocuklar ve aileler</h2><p>Bir çocuk olarak kendini rahatsız hissettiğin bir durumla karşılaşırsan konuşmayı durdur ve güvendiğin bir yetişkine haber ver. Tanımadığın birine okul, konum veya iletişim bilgisi gönderme. Ebeveynler güvenlik endişelerini <a href=\"#bilgi/bildirim\">çocuk güvenliği</a> başlığıyla iletebilir.</p>\n  <h2>İnceleme ve itiraz</h2><p>Bir bildirim geldiğinde içeriği ve ihlal gerekçesini inceleriz. Gerekirse ek bilgi ister, ilgili içeriği kısıtlar veya yetkili mercilerin kararlarını uygularız. Bir karara itiraz etmek için içerik bilgisi ve varsa başvuru numarasıyla bize yazabilirsin.</p>\n  <a href=\"#bilgi/bildirim\">İçerik bildir →</a>"
  },
  "bildirim": {
    "title": "İçerik bildirimi",
    "html": "<h1>İçerik bildirimi</h1>\n  <p>Hesabınla giriş yaptıysan topluluk setinde <strong>Seti bildir</strong>, profilde <strong>Profili bildir</strong> veya gelen mesajın ⋯ menüsünde <strong>Mesajı bildir</strong> seçeneğini kullan. Başvuru numaranı sakla.</p>\n  <h2>Hesap açmadan bildirim</h2>\n  <p>Bildirimini <a href=\"mailto:wordshift.iletisim@gmail.com\">wordshift.iletisim@gmail.com</a> adresine iletebilirsin. İlgili seti, profili veya mesaj tarihini ve gerekçeni belirt. Telif bildiriminde hak sahibiyle ilişkin ve özgün eserin bağlantısı incelemeyi kolaylaştırır.</p>\n  <div class=\"compose\" hidden>\n    <label for=\"reason\">Bildirim konusu</label>\n    <select id=\"reason\"><option>Uygunsuz içerik</option><option>Çocuk güvenliği</option><option>Taciz veya tehdit</option><option>Özel hayat ve kişisel bilgiler</option><option>Telif hakkı</option><option>Karara itiraz</option><option>Spam veya yanıltıcı bağlantı</option></select>\n    <label for=\"reference\">İçeriğin adı, bağlantısı veya başvuru numarası</label>\n    <input id=\"reference\" maxlength=\"160\" autocomplete=\"off\">\n    <label for=\"description\">Ne oldu?</label>\n    <textarea id=\"description\" rows=\"4\" maxlength=\"600\" placeholder=\"Yalnızca inceleme için gereken bilgileri ekle.\"></textarea>\n    <p>Bu araç e-posta taslağı hazırlar. Göndermek için e-posta uygulamanda onayla. <a href=\"#bilgi/kvkk\">Veri kullanımı</a></p>\n    <div class=\"buttons\"><a class=\"primary\" id=\"composeLink\" href=\"mailto:wordshift.iletisim@gmail.com\">E-posta taslağını aç</a><button id=\"copy\" type=\"button\">Metni kopyala</button></div>\n    <p id=\"copyResult\" role=\"status\"></p>\n    <textarea id=\"manualCopy\" aria-label=\"Kopyalanacak metin\" readonly hidden></textarea>\n  </div>"
  },
  "gizlilik": {
    "title": "Gizlilik politikası",
    "html": "<h1>Gizlilik politikası</h1>\n  <p class=\"intro\">Bu sayfa WordShift’te nelerin sana özel kaldığını ve başkalarının neleri görebildiğini açıklar.</p>\n  <h2>Hesap ve çalışma kayıtların</h2>\n  <p>E-posta adresin, oturumun ve hesap doğrulaman Supabase Auth üzerinden yönetilir. Hedeflerini, cevaplarını, tekrar geçmişini, günlük ilerlemeni ve kişisel setlerini hesabınla eşleştiririz. Hesabından çalıştığında bu bilgiler cihazların arasında eşitlenir.</p>\n  <h2>Herkese açık alanlar</h2>\n  <p>Kullanıcı adın, profil ve kapak görsellerin, seviyen, XP’n, seri ve sıralama bilgilerin, sergilediğin rozetler, takip ilişkilerin ve paylaştığın şehir diğer kişilere görünebilir. Liderlik tablosunu misafirler de inceleyebilir. Yeni Gelen rozetini <strong>Profili düzenle</strong> bölümünden gizleyebilirsin. Google ile girişte Google hesabındaki ad başlangıçta profil adı olarak kullanılabilir. Profilinden takma ad seçebilirsin.</p>\n  <p>Yeni oluşturduğun setler gizli başlar. Bir seti herkese açtığında başlığı, adın ve set içeriği görünür olur. Seçimini setin görünürlük ayarından değiştirebilirsin.</p>\n  <h2>Sohbet ve oyunlar</h2>\n  <p>Gönderdiğin metinler ve ekler konuşmadaki kişilere, oyun hamlelerin ve çizimlerin oyun katılımcılarına gösterilir. Sohbeti kendi ekranından temizlemek alıcının kopyasını silmez. Bir mesajı bildirdiğinde mesaj kimliği ve yazdığın açıklama incelemeye iletilir.</p>\n  <h2>Saklama ve silme</h2>\n  <p>Hesap ve çalışma kayıtları hesabını kullanabilmen için tutulur. Sohbetlerde 30 günlük otomatik silme uygulanmaz. Silme talebinde, verinin işlenme nedeninin devam edip etmediğini, kanuni saklama yükümlülüklerini ve hakların korunması için gereken kayıtları değerlendiririz.</p>\n  <p><a href=\"#bilgi/basvuru\">Verilerime erişim ve hesap silme</a> · <a href=\"#bilgi/kvkk\">KVKK aydınlatma metni</a></p>"
  },
  "kvkk": {
    "title": "KVKK aydınlatma metni",
    "html": "<h1>Kişisel verilerin işlenmesi</h1>\n  <p class=\"intro\">6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında aydınlatma metni</p>\n  <p data-info-field=\"controller\" data-optional hidden></p>\n  <p>İletişim için <a href=\"mailto:wordshift.iletisim@gmail.com\">wordshift.iletisim@gmail.com</a> adresini kullanabilirsin. <a href=\"#bilgi/iletisim\">İletişim</a></p>\n  <h2>Toplama yöntemi, amaç ve hukuki dayanak</h2>\n  <p>Bilgileri siteye yazdığın formlar, Google ile giriş, tarayıcı ve sunucu istekleri, çalışma ve oyun oturumları ile elektronik olarak toplarız.</p>\n  <ul>\n    <li><strong>Hesap ve eğitim.</strong> Kullanıcı adı, e-posta, hesap ve oturum kimliği, üyelik koşulları ve aydınlatma kaydı, hedef, set, cevap, tekrar ve puan verileriyle girişini, çalışma planını ve ilerlemenin eşitlenmesini sağlarız. Dayanak, kullanıcı sözleşmesinin kurulması veya yerine getirilmesi için gerekli işlemedir (m. 5/2-c).</li>\n    <li><strong>Topluluk.</strong> Seçtiğin paylaşımı gerçekleştirmek ve kullandığın sosyal işlevleri sağlamak için profil, takip, set, mesaj, ek ve oyun kayıtlarını ilgili kişilere sunarız (m. 5/2-c). Herkese açmayı seçtiğin içerikleri açıklama amacınla sınırlı olarak yayımlarız (m. 5/2-d).</li>\n    <li><strong>Hatırlatıcılar.</strong> İsteğe bağlı hatırlatma için adresin, hitap adın, tercihin ve saatinle birlikte ilgili görev durumunu veya son ziyaretini kullanırız. İlgili tercihi açarken verdiğin izni istediğin zaman geri alabilirsin (m. 5/1).</li>\n    <li><strong>Güvenlik ve talepler.</strong> Oturum ve bağlantı kayıtları, içerik kimlikleri, bildirim, tercih değişikliği ve inceleme kayıtlarını kötüye kullanımı önlemek, talepleri yanıtlamak ve gerekli işlemleri belgelemek amacıyla işleriz. Dayanağımız duruma göre hukuki yükümlülük, hakların korunması veya temel haklarına zarar vermeyen meşru menfaattir (m. 5/2-ç, e, f).</li>\n  </ul>\n  <h2>Veriler kimlerle paylaşılır?</h2>\n  <p>Site dosyaları için GitHub Pages ve yazılım bileşenleri için esm.sh, bağlantı bilgilerini alabilir. Supabase oturum, veri tabanı ve dosya hizmetlerini sunar. Google ile girişi seçtiğinde Google kimlik doğrulama sürecine katılır. Google’daki adın başlangıçta profilinde ve sıralamalarda görünebilir. Profilinden takma ad seçebilirsin. Hatırlatıcıların hazırlanmasında GitHub Actions, gönderiminde Gmail alıcı ve ileti bilgilerini işler.</p>\n  <p>GIF aradığında etkin sağlayıcıya (KLIPY veya GIPHY) arama isteğin iletilebilir. Görsel yüklenirken ilgili medya hizmetine veya Wikimedia’ya bağlantı kurulur. İçeriklerin, kullandığın işleve göre diğer kullanıcılarla ve bildirimlerin yetkili inceleme ekibiyle paylaşılır. Yetkili makamların hukuka uygun taleplerini ilgili kapsamda karşılarız.</p>\n  <h2>Yurt dışına aktarım</h2>\n  <p data-info-field=\"transfer\">Hesap, depolama ve e-posta hizmetlerini sağlayan kuruluşlar, sunucu konumuna göre kişisel verilerini Türkiye dışında işleyebilir. Alıcılar ve aktarım koşulları hakkında <a href=\"#bilgi/basvuru\">bilgi isteyebilirsin</a>.</p>\n  <h2>Hakların</h2>\n  <p>Kanunun 11. maddesi kapsamında verilerinin işlenip işlenmediğini öğrenebilir, işlenmişse bilgi isteyebilir, amacını ve amaca uygun kullanılıp kullanılmadığını, yurt içindeki ve dışındaki alıcıları öğrenebilirsin.</p>\n  <p>Eksik veya hatalı kayıtların düzeltilmesini, şartları oluştuğunda silinmesini ya da yok edilmesini ve bu işlemlerin verilerin aktarıldığı kişilere bildirilmesini isteyebilirsin. Yalnızca otomatik analizle aleyhine çıkan sonuca itiraz edebilir ve hukuka aykırı işleme nedeniyle oluşan zararının giderilmesini talep edebilirsin.</p>\n  <a href=\"#bilgi/basvuru\">Başvuru yolları ve süreler →</a>"
  },
  "depolama": {
    "title": "Çerezler ve cihaz verileri",
    "html": "<h1>Çerezler ve cihaz verileri</h1>\n  <p>WordShift bazı bilgileri tarayıcının yerel depolamasında veya açık sekmeye ait oturum alanında tutar. Verilerin kullanım süresi ve silme yöntemi türüne göre değişir.</p>\n  <h2>Oturum ve yönlendirme</h2>\n  <p>Supabase oturumu, yeniden giriş yapmadan hesabına ulaşmanı sağlar. Google ile kayıtta kayıt adımının tamamlandığı bilgisi ve girişten sonra açılacak ekran geçici olarak sekmede saklanabilir.</p>\n  <h2>Tercihler ve içerik</h2>\n  <p>Tema, ses, animasyon, oyun müziği ve hazır setlerin önbelleği tarayıcıda saklanabilir. Bunlar değiştirilene veya site verileri temizlenene kadar cihazda kalabilir. Misafir ilerlemesi çıkışta temizlenir.</p>\n  <h2>Nasıl yönetebilirim?</h2>\n  <p>Ayarlar’dan ses, hareket ve tema tercihlerini değiştir. Tarayıcının site verileri bölümünden yerel kayıtları silebilirsin. Bu işlem açık oturumunu sonlandırabilir ve misafir ilerlemeni kaybettirebilir. Kayıtlı hesabındaki bulut verilerini silmek için <a href=\"#bilgi/basvuru\">ayrıca başvur</a>.</p>"
  },
  "posta": {
    "title": "E-posta tercihleri",
    "html": "<h1>E-posta tercihleri</h1>\n  <p>Çalışma planını oluşturduktan sonra veya Ayarlar’dan günlük seri ve genel hatırlatıcıları ayrı ayrı seçebilirsin. Bu seçimleri sonradan değiştirmek ücretsizdir.</p>\n  <h2>Günlük seri hatırlatıcısı</h2>\n  <p>Bugünkü görevini henüz tamamlamadıysan seçtiğin saat civarında çalışmanı hatırlatırız.</p>\n  <h2>Genel hatırlatıcılar</h2>\n  <p>WordShift’e bir süre uğramadığında kaldığın yerden devam edebilmen için bir hatırlatma alırsın. İkisi de açıksa aynı gün en fazla bir hatırlatma planlanır.</p>\n  <h2>Nasıl kapatırım?</h2>\n  <p>E-postanın altındaki <strong>Abonelikten çık</strong> bağlantısını aç. Oturum açmadan o kategoriyi veya tüm hatırlatmaları kapatabilirsin. Hesap doğrulama ve parola sıfırlama gibi işlemler için gereken iletiler ayrı gönderilir.</p>\n  <a href=\"./?mail=streak\" data-ws-mail>E-posta ayarlarını aç →</a>"
  },
  "basvuru": {
    "title": "Veri ve hesap talepleri",
    "html": "<h1>Veri ve hesap talepleri</h1>\n  <p>Çalışma verilerinin bir kopyasını <strong>Ayarlar → Gizlilik ve hesap → Çalışma verilerimi indir</strong> yoluyla JSON biçiminde alabilirsin. Hesabına ait diğer kayıtlar için bilgi talebinde bulunabilirsin.</p>\n  <h2>Bir talep oluştur</h2>\n  <p>Kayıtlı e-posta adresinden yaz. Aşağıdaki bağlantılar e-posta uygulamanı açar. Talebini kontrol edip gönderdiğinde incelemeye alınır.</p>\n  <ul><li><a href=\"mailto:wordshift.iletisim@gmail.com?subject=WordShift%20veri%20talebi\">Verilerim hakkında bilgi istiyorum</a></li>\n    <li><a href=\"mailto:wordshift.iletisim@gmail.com?subject=WordShift%20bilgi%20d%C3%BCzeltme\">Bilgilerimi düzelttirmek istiyorum</a></li>\n    <li><a href=\"mailto:wordshift.iletisim@gmail.com?subject=WordShift%20hesap%20silme%20talebi\">Hesabımın ve ilgili verilerimin silinmesini istiyorum</a></li></ul>\n  <h2>KVKK kapsamında başvuru</h2>\n  <p>Kanunun 13. maddesi ve Veri Sorumlusuna Başvuru Usul ve Esasları Hakkında Tebliğ uyarınca yazılı olarak, sistemde kayıtlı e-posta adresinle veya Tebliğ’deki diğer yöntemlerle başvurabilirsin. Başvurunda adını ve soyadını, bildirim adresini, talebini ve mevzuat gereği istenen kimlik ve iletişim bilgilerini belirt. Yazılı başvurunu imzala. Kimlik doğrulama için gerekli güvenli kanalı öğrenmek üzere bize ulaşabilirsin. Şifreni, kart bilgilerini veya gereksiz belge kopyalarını gönderme.</p>\n  <p>Usulüne uygun başvurunu niteliğine göre en kısa sürede, en geç 30 gün içinde yanıtlarız. Silme talebi işleme amaçları ve yasal saklama gereklilikleri bakımından incelenir.</p>\n  <a href=\"#bilgi/iletisim\">İletişim</a>"
  },
  "destekci": {
    "title": "Destekçi paketi",
    "html": "<div class=\"ws-offer\">\n  <section class=\"ws-offer-hero\">\n    <div class=\"ws-orbit-scene\" aria-hidden=\"true\">\n      <div class=\"ws-constellation\">\n        <div class=\"ws-orbit ws-orbit-outer\"><div class=\"ws-spinner\"><i></i><i></i></div></div>\n        <div class=\"ws-orbit ws-orbit-inner\"><div class=\"ws-spinner\"><i></i><i></i></div></div>\n      </div>\n      <img src=\"./assets/supporter-heart.webp\" alt=\"\" width=\"184\" height=\"179\" draggable=\"false\">\n    </div>\n    <div class=\"ws-offer-story\">\n      <p>Destekçi paketi</p>\n      <h1>WordShift’e bir <br>kalp bırak<span>.</span></h1>\n      <p>Birlikte daha çok kişiye ulaşalım. Desteğinin simgesi olan kalbi profilinde ve liderlik tablosunda taşıyabilirsin.</p>\n    </div>\n  </section>\n  <section class=\"ws-offer-price\">\n    <div class=\"ws-price-title\"><h2>Destek tutarın</h2><span>Tek seferlik</span></div>\n    <div class=\"ws-money\"><input id=\"amount\" type=\"number\" min=\"50\" max=\"750\" step=\"1\" required value=\"50\" inputmode=\"numeric\" aria-label=\"Destek tutarı, Türk lirası\" aria-describedby=\"amountHint\"><b>TL</b></div>\n    <input id=\"slider\" type=\"range\" aria-label=\"Destek tutarını seç\" min=\"50\" max=\"750\" step=\"1\" value=\"50\">\n    <div class=\"ws-ends\"><span>50 TL</span><span>750 TL</span></div>\n    <p id=\"amountHint\" role=\"status\"></p>\n    <p class=\"ws-appreciation\" id=\"thanks\"></p>\n    <ul class=\"ws-perks\">\n      <li>Her tutarda aynı kalp rozeti.</li>\n      <li>Hesabın açık kaldığı sürece senin. İstersen profilinden gizleyebilirsin.</li>\n      <li>Abonelik veya otomatik yenileme yok.</li>\n    </ul>\n    <div class=\"ws-total\">Vergiler dahil toplam <strong data-price>50 TL</strong></div>\n    <button type=\"button\" disabled id=\"pay\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"5\" y=\"10\" width=\"14\" height=\"11\" rx=\"2\"/><path d=\"M8 10V7a4 4 0 1 1 8 0v3m-4 4v3\"/></svg>Yakında satışta</button>\n    <small>Şu an yalnızca önizleme yapabilirsin. Ödeme alınmaz.</small>\n    <details class=\"ws-order\"><summary>Sipariş ve teslimat ayrıntıları</summary>\n      <p>1 dijital rozet · Teslimat ücretsiz. Ödeme doğrulandığında rozetin ilgili hesaba anında tanımlanması planlanıyor.</p>\n      <a href=\"#bilgi/islem\">İşlem rehberi</a><a href=\"#bilgi/teslimat-iade\">Teslimat, cayma ve iade</a>\n      <label><input type=\"checkbox\" id=\"pre\" autocomplete=\"off\"><span><a href=\"#bilgi/on-bilgilendirme\">Ön bilgilendirme formunu</a> okudum.</span></label>\n      <label><input type=\"checkbox\" id=\"terms\" autocomplete=\"off\"><span><a href=\"#bilgi/mesafeli-satis\">Mesafeli satış sözleşmesini</a> okudum ve kabul ediyorum.</span></label>\n      <small>Bu seçimler önizleme içindir. Sipariş oluşturulmaz.</small>\n    </details>\n  </section>\n</div>"
  },
  "islem": {
    "title": "İşlem rehberi",
    "html": "<h1>İşlem rehberi</h1>\n  <p class=\"note\">Destekçi paketi henüz satışta değil. Bu rehber planlanan satın alma adımlarını gösterir.</p>\n  <ol>\n    <li><strong>Hesabını kontrol et.</strong> Rozeti hangi hesapta sergilemek istiyorsan o hesapla giriş yap.</li>\n    <li><strong>Tutarı seç.</strong> 50–750 TL arasında bir tam sayı yaz veya kaydırıcıyı kullan. Tüm tutarlar aynı dijital rozeti içerir.</li>\n    <li><strong>Özeti incele.</strong> İlgili hesabı, vergi dahil toplamı ve teslim koşullarını kontrol et. Yanlış hesap seçtiysen işlemi bırakıp doğru hesapla giriş yap. Tutarı değiştirirsen özeti ve belgeleri yeniden incele.</li>\n    <li><strong>Belgeleri sakla.</strong> Ön bilgilendirmeyi ve sözleşmeyi tarayıcından kaydedebilirsin. Satış açıldığında onaylanan nüshaların e-postayla da iletilmesi planlanır. Bu önizlemede hesap içinde sipariş arşivi sunulmuyor.</li>\n    <li><strong>Ödeme ve teslim.</strong> Son adımda toplam tutar yazan ödeme düğmesiyle verilecek sipariş ödeme yükümlülüğü doğurur. Ödeme sağlayıcısının doğrulaması ardından sipariş teyidi ve dijital teslim bilgisi paylaşılır.</li>\n  </ol>\n  <h2>Bir sorun olursa</h2><p>Tahsilat konusunda şüphen varsa yeniden ödeme yapmadan <a href=\"#bilgi/teslimat-iade\">ödeme desteğine</a> ulaş. Uyuşmazlıkta başvuru yollarını aynı bölümde bulabilirsin.</p>"
  },
  "on-bilgilendirme": {
    "title": "Ön bilgilendirme formu",
    "html": "<h1>Ön bilgilendirme formu</h1>\n  <p class=\"note\">Ürün önizlemesi · Satış kapalı</p>\n  <h2>Sağlayıcı ve iletişim</h2>\n  <p data-info-field=\"seller\">Ürünle ilgili sorularını <a href=\"#bilgi/iletisim\">iletişim adresimize</a> gönderebilirsin. Şu an sipariş alımı kapalı.</p>\n  <h2>Ürünün temel özellikleri</h2>\n  <p>Bir WordShift Destekçi rozeti. Tek bir hesaba bağlı dijital kalp simgesidir. Profil ve liderlik tablolarında sergilenir. Kullanıcı dilediğinde gizleyebilir. Set erişimi veya oyun hakkı seçilen tutara göre değişmez.</p>\n  <dl class=\"pairs\"><div><dt>Vergiler dahil toplam</dt><dd data-price>50 TL</dd></div><div><dt>Kargo ve ek ücretler</dt><dd>0 TL</dd></div><div><dt>Yenileme veya depozito</dt><dd>Yok</dd></div></dl>\n  <h2>Ödeme, teslim ve kullanım</h2>\n  <p>Tek seferlik kartla ödeme ve doğrulamanın ardından rozete ilgili hesaptan anında erişim öngörülür. İnternet, etkin WordShift hesabı ve güncel bir web tarayıcısı gerekir. Rozet hesap doğrulamasıyla korunur. Fiziksel gönderim ve ayrıca kurulum gerekmez. Normal internet tarifesi dışında WordShift iletişim ücreti almaz.</p>\n  <h2>Cayma hakkı ve başvuru</h2>\n  <p>Genel cayma süresi 14 gündür. Mesafeli Sözleşmeler Yönetmeliği madde 15/1-ğ, elektronik ortamda anında ifa edilen hizmetler veya anında teslim edilen gayrimaddi mallar için istisna öngörür. Rozetin fiilî teslim biçimine göre uygulanacak koşul satış açılmadan önce kesinleştirilecektir. Eksik, ayıplı veya gerçekleşmeyen teslimde yasal hakların saklıdır.</p>\n  <p>Talebini <a href=\"mailto:wordshift.iletisim@gmail.com\">wordshift.iletisim@gmail.com</a> adresine iletebilirsin. Uyuşmazlığın değerine göre tüketici hakem heyetine veya yasal istisnalar dışında önce arabulucuya başvurarak tüketici mahkemesine başvurabilirsin.</p>"
  },
  "mesafeli-satis": {
    "title": "Mesafeli satış sözleşmesi",
    "html": "<h1>Mesafeli satış sözleşmesi</h1>\n  <p class=\"note\">Sözleşme taslağı · Bu önizleme sipariş veya ödeme yükümlülüğü doğurmaz.</p>\n  <h2>Taraflar ve konu</h2>\n  <p data-info-field=\"seller\">Ürünle ilgili sorularını <a href=\"#bilgi/iletisim\">iletişim adresimize</a> gönderebilirsin. Şu an sipariş alımı kapalı.</p>\n  <p>Alıcı, sipariş sırasında bilgileri doğrulanan WordShift hesabı sahibidir. Sözleşmenin konusu seçilen hesaba bir adet dijital Destekçi rozetinin teslimidir. Sipariş özeti ve ön bilgilendirme formu bu koşulların parçasıdır.</p>\n  <h2>Bedel ve teslimat</h2>\n  <p>Önizlemede seçilen vergi dahil toplam <strong data-price>50 TL</strong>. Bedel bir kez alınır. Abonelik, otomatik yenileme, depozito veya teslimat bedeli bulunmaz. Ödeme onayını takiben dijital rozetin ilgili hesaba anında tanımlanması planlanır. Rozet kullanım hakkı hesap açık kaldığı sürece devam eder. Rozeti gizlemek siparişin iptali anlamına gelmez.</p>\n  <h2>İşlem kayıtları ve teknik koşullar</h2>\n  <p>Rozetin görüntülenmesi için internet bağlantısı, güncel bir tarayıcı ve ilgili hesaba erişim gerekir. Nihai sözleşme, bilgilendirme, onay, ödeme ve teslim kayıtları, satış gerçekleştiğinde yürürlükteki saklama yükümlülükleri kapsamında tutulur. Alıcı, ön bilgilendirme ve sözleşme nüshalarını kendi cihazına kaydedebilir.</p>\n  <h2>Cayma, tüketici hakları ve uyuşmazlık</h2>\n  <p>Genel cayma süresi 14 gündür. Mesafeli Sözleşmeler Yönetmeliği madde 15/1-ğ, elektronik ortamda anında ifa edilen hizmetler veya anında teslim edilen gayrimaddi mallar için istisna öngörür. Rozetin fiilî teslim biçimine göre uygulanacak koşul satış açılmadan önce kesinleştirilecektir. Eksik, ayıplı veya gerçekleşmeyen teslimde yasal hakların saklıdır.</p>\n  <p>Talebini <a href=\"mailto:wordshift.iletisim@gmail.com\">wordshift.iletisim@gmail.com</a> adresine iletebilirsin. Uyuşmazlığın değerine göre tüketici hakem heyetine veya yasal istisnalar dışında önce arabulucuya başvurarak tüketici mahkemesine başvurabilirsin.</p>"
  },
  "teslimat-iade": {
    "title": "Teslimat, cayma ve iade",
    "html": "<h1>Teslimat, cayma ve iade</h1>\n  <p class=\"note\">Satış öncesi taslak · Şu anda ödeme alınmıyor.</p>\n  <h2>Çift tahsilat veya eksik teslim</h2>\n  <p>Ödeme yapıldığı hâlde rozet hesabında görünmezse veya aynı sipariş için iki kez ücret alınırsa yeniden ödeme yapma. İşlem tarihi, tutar ve varsa sipariş numaranla <a href=\"mailto:wordshift.iletisim@gmail.com?subject=WordShift%20%C3%B6deme%20deste%C4%9Fi\">ödeme desteğine yaz</a>. Kart numaranı, güvenlik kodunu veya şifreni e-postayla gönderme.</p>\n  <h2>Ne zaman cayabilirim?</h2>\n  <p>Genel cayma süresi 14 gündür. Mesafeli Sözleşmeler Yönetmeliği madde 15/1-ğ, elektronik ortamda anında ifa edilen hizmetler veya anında teslim edilen gayrimaddi mallar için istisna öngörür. Rozetin fiilî teslim biçimine göre uygulanacak koşul satış açılmadan önce kesinleştirilecektir. Eksik, ayıplı veya gerçekleşmeyen teslimde yasal hakların saklıdır.</p>\n  <h2>Talebimi nasıl iletirim?</h2>\n  <p>Cayma hakkının bulunduğu durumlarda süre dolmadan kararını yazılı olarak veya kalıcı veri saklayıcısıyla açıkça iletebilirsin. Örneğin sipariş bilgilerini ekleyip “Belirttiğim siparişe ilişkin sözleşmeden caymak istiyorum” diye yazabilirsin. Özel bir form kullanman gerekmez. İade gerektiğinde geri ödeme, ilgili yasal sürede kullanılan ödeme aracına uygun şekilde, ek masraf çıkarmadan yapılır.</p>\n  <a href=\"mailto:wordshift.iletisim@gmail.com?subject=WordShift%20cayma%20ve%20iade%20talebi\">Cayma veya iade talebi için e-posta yaz</a>\n  <h2>Başvuru yolları</h2>\n  <p>Talebini <a href=\"mailto:wordshift.iletisim@gmail.com\">wordshift.iletisim@gmail.com</a> adresine iletebilirsin. Uyuşmazlığın değerine göre tüketici hakem heyetine veya yasal istisnalar dışında önce arabulucuya başvurarak tüketici mahkemesine başvurabilirsin.</p>"
  }
};
const own = (key) => typeof key === 'string' && Object.hasOwn(topics, key);
export function siteTopic(hash = location.hash) {
  const key = hash.startsWith('#bilgi/') ? hash.slice(7) : null;
  return own(key) ? key : null;
}
export function pageTitle(key) { return own(key) ? topics[key].title : 'WordShift'; }
export const plainPath = () => /^https?:$/.test(location.protocol) ? location.pathname + location.search : location.href.split('#')[0];
export function markTopic(key) {
  for (const a of document.querySelectorAll('.ws-sitefoot a')) {
    if (key && siteTopic(a.hash) === key) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
}

// Only voluntarily configured public details are printed. Never infer identity from a signed-in account.
function contactDetails() {
  const labels = { isleten:'İşleten', adres:'Adres', telefon:'Telefon', kep:'KEP', sicil:'Sicil bilgileri', meslek:'Meslek bilgileri' };
  const rows = Object.entries(labels).filter(([key]) => siteDetails.contact[key]?.trim());
  return rows.length ? '<dl class="pairs">'+rows.map(([key,label]) =>
    '<div><dt>'+label+'</dt><dd>'+escape(siteDetails.contact[key])+'</dd></div>').join('')+'</dl>' : '';
}
export function initHosting() {
  if (!siteDetails.hosting.trim()) return;
  for (const foot of document.querySelectorAll('.ws-sitefoot')) {
    const item = document.createElement('p');
    item.className = 'ws-hosting';
    item.textContent = siteDetails.hosting;
    foot.append(item);
  }
}
function addDetails(article) {
  for (const key of ['controller','transfer','seller']) {
    for (const line of article.querySelectorAll('[data-info-field="'+key+'"]')) {
      const value = siteDetails[key].trim();
      if (value) {
        line.hidden=false;
        line.textContent=key==='controller'?'Veri sorumlusu · '+value:value;
      }
      else if (line.hasAttribute('data-optional')) line.remove();
    }
  }
}
async function copyText(text, status, success, fallback) {
  try { await navigator.clipboard.writeText(text);status.textContent=success; }
  catch { fallback(); }
}
function bindContact(root) {
  const address = root.querySelector('.ws-email');
  const status = root.querySelector('[data-copy-status]');
  root.querySelector('[data-copy-address]').onclick=()=>copyText(address.textContent,status,'E-posta adresi kopyalandı.',()=>{
    const range = document.createRange(); range.selectNodeContents(address);
    const selection = window.getSelection();
    selection?.removeAllRanges();selection?.addRange(range);
    status.textContent='Adresi seçip kopyalayabilirsin.';
  });
}
function bindReport(root) {
  const q = sel => root.querySelector(sel);
  const fields = q('.compose'), status=q('#copyResult'), backup=q('#manualCopy');
  function prepare() {
    backup.hidden=true;
    status.textContent='';
    const reason=q('#reason').value;
    const body=[reason,q('#reference').value.trim(),q('#description').value.trim()].filter(Boolean).join('\n\n');
    q('#composeLink').href='mailto:wordshift.iletisim@gmail.com?subject='+encodeURIComponent('WordShift · '+reason)+'&body='+encodeURIComponent(body);
    return body;
  }
  fields.addEventListener('input',prepare);
  q('#copy').onclick=()=>{
    const text=prepare();
    copyText(text,status,'Metin kopyalandı. E-postana yapıştırabilirsin.',()=>{
      backup.hidden=false;backup.value=text;backup.focus();backup.select();
      status.textContent='Metni kopyalayıp e-postana yapıştırabilirsin.';
    });
  };
  prepare();fields.hidden=false;
}

// Keep the chosen amount within this visit only. Reading a document must not reset the offer.
let amount = 50, expanded = false;
export function clearOffer() { amount=50;expanded=false; }
function bindOffer(root) {
  const number = root.querySelector('#amount'), slider=root.querySelector('#slider');
  const message=root.querySelector('#thanks'), hint=root.querySelector('#amountHint');
  const summary=root.querySelector('.ws-order');
  const checks=[...summary.querySelectorAll('input[type=checkbox]')];
  summary.open=expanded;
  summary.ontoggle=()=>{ if (root.isConnected) expanded=summary.open; };
  function update() {
    const value = number.valueAsNumber;
    const valid=Number.isInteger(value) && value>=50 && value<=750 && number.validity.valid;
    number.setAttribute('aria-invalid',String(!valid));
    hint.textContent=valid?'':'50 ile 750 arasında bir tam sayı gir.';
    for (const check of checks) { check.checked=false;check.disabled=!valid; }
    root.querySelector('[data-price]').textContent=valid ? value+' TL' : '—';
    message.hidden=!valid;
    if (!valid) { amount=null;return; }
    amount=value;
    slider.value=String(value);
    slider.setAttribute('aria-valuetext',value+' TL');
    slider.style.setProperty('--ws-progress',String((value-50)/7)+'%');
    if (value===750) message.textContent='750 TL! Teşekkürümüz tek karta sığmadı. İkinciyi çevirdik, onda da “iyi ki varsın” yazıyor. Üçüncüsünü tahmin edersin… Çok teşekkür ederiz!';
    else if (value>=300) message.textContent='Bir kelimeyi ilk kez bir şarkıda tanımanın sevincini hatırlıyor musun? Daha çok kişinin o anı yaşamasına katkın için teşekkürler!';
    else if (value>=100) message.textContent='Birlikte çevireceğimiz daha çok kart var. Desteğin için teşekkürler!';
    else message.textContent='WordShift’e destek olmayı düşündüğün için teşekkürler!';
  }
  number.value=amount===null?'':String(amount);
  slider.oninput=()=>{number.value=slider.value;update();};
  number.oninput=update;
  update();
}

export function renderSiteInfo(container,key,{popup=false}={}) {
  const topic = topics[own(key) ? key : 'hakkimizda'];
  const article=document.createElement('article');
  article.className='ws-info';
  article.dataset.topic=key;
  article.innerHTML=topic.html.replace('<!--CONTACT-->',contactDetails());
  addDetails(article);
  for (const price of article.querySelectorAll('[data-price]')) price.textContent=amount===null?'Tutar seçilmedi':amount+' TL';
  container.replaceChildren(article);
  if (key==='destekci') bindOffer(article);
  if (key==='iletisim') bindContact(article);
  if (key==='bildirim') bindReport(article);
  if (key==='posta' && document.getElementById('guestJoin') && !document.getElementById('app').hidden) {
    article.querySelector('[data-ws-mail]').textContent='Hatırlatıcılar için hesabınla giriş yap';
  }
  const title=article.querySelector('h1');
  title.tabIndex=-1;
  if(popup)return;
  title.focus({preventScroll:true});
  document.title=topic.title+' · WordShift';
  markTopic(key);
  window.scrollTo(0,0);
}

const muted = new Set();
export function addDailyInvite(account) {
  const button=document.getElementById('startDaily');
  const task=account?.dailyTask, now=new Date();
  const today=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
  if (!button?.hasAttribute('data-extra') || !account?.id || account.guest || !task?.steps?.length ||
      task.day!==today || task.index!==task.steps.length || task.awaitingFinish || task.bonus ||
      !account.studyDays?.[today]?.done || document.querySelector('.ws-daily-heart')) return;
  const key='ws-supporter-hidden-until:'+account.id;
  if (muted.has(key)) return;
  try { if (Number(localStorage.getItem(key))>Date.now()) return; } catch {}
  const invite=document.createElement('div');
  invite.className='ws-daily-heart';
  invite.innerHTML='<a href="#bilgi/destekci"><span class="ws-invite-copy"><strong>WordShift’e bir kalp bırak.</strong><span>Destekçi paketini incele →</span></span></a>'+
    '<button type="button" title="30 gün gizle" aria-label="Destekçi önerisini 30 gün gizle">×</button>';
  const scene=document.createElement('template');
  scene.innerHTML=topics.destekci.html;
  invite.querySelector('a').prepend(scene.content.querySelector('.ws-orbit-scene'));
  invite.querySelector('button').onclick=()=>{
    try { localStorage.setItem(key, String(Date.now()+30*86400000)); } catch { muted.add(key); }
    invite.remove();
  };
  button.after(invite);
}
