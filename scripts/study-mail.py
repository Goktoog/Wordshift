import random
from uuid import UUID
from html import escape
import json
import os
import time
import argparse
import smtplib
import ssl
from contextlib import closing, ExitStack
from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid
from urllib.request import Request, urlopen

SITE = 'https://goktoog.github.io/Wordshift/'
RPC = 'https://ageaooejmhwxpaajelbw.supabase.co/rest/v1/rpc/'
PUBLIC_KEY = 'sb_publishable_l3IkwW8JfvXBkfFQO37b9A_JQxnXyZ6'


def post(url, data, headers):
    request = Request(url, data=json.dumps(data).encode(), headers={
        'Content-Type': 'application/json', 'User-Agent': 'WordShift-mail', **headers
    })
    with urlopen(request, timeout=20) as response:
        raw = response.read()
        return json.loads(raw) if raw else None


def rpc(name, **params):
    return post(RPC + name, {**params, 'worker': os.environ['WORDSHIFT_MAIL_TOKEN']}, {'apikey': PUBLIC_KEY})


GREETING_COLORS = ('#836000', '#ad2933', '#245daf', '#7039a1', '#a52b73', '#243766', '#287043')
ACTIVITIES = (
    'Birkaç kart çevirerek başlayalım mı?',
    'Birlikte bir cümledeki boşluğu dolduralım mı?',
    'Kısa bir dinleme turuna ne dersin?',
    'Meteor Avı’nda birkaç kelime yakalamaya ne dersin?',
    'Kelime bloklarıyla küçük bir tur oynayalım mı?',
    'Bir kelimeyi dinleyip anlamını yazmayı deneyelim mi?',
)
DAILY_QUOTES = (
    'Bugün hatırladığın bir kelime, yarın kuracağın bir cümlenin parçası.',
    'Dün zor gelen kelime, bugün tanıdık gelebilir.',
    'Bir şarkıda tanıdığın o kelimeyi de bir gün ilk kez duymuştun.',
    'Kendi hızında attığın adım da seni ileri taşır.',
)
# Each milestone has its own voice and a small pool of sign-off quotes.
RETURN_NOTES = {
    4: ('Bugün nereden başlayalım?', 'Son görüşmemizden bu yana 4 gün geçmiş.',
        ('Damlaya damlaya göl olur.', 'Birkaç dakika da bir başlangıçtır.')),
    7: ('Bu haftanın ilk kelimesini seçelim mi?', '7 gündür görüşmedik. Sevdiğin setten bir kelime düşün. Bakalım anlamı mı önce aklına gelecek, sesi mi?',
        ('Tanıdık bir kelime, yeni bir cümlenin kapısını açar.', 'Bugün merak ettiğin kelimeyi yarın birine sen anlatabilirsin.')),
    12: ('Bugünden devam edelim mi?', 'Son ziyaretinden bu yana 12 gün olmuş. Kaçırdığın günleri telafi etmen gerekmiyor. Bugünden başlamak yeter.',
         ('Yeniden başlarken yanında daha önce öğrendiklerini de getirirsin.', 'Küçük bir adım için doğru zamanı beklemene gerek yok.')),
    21: ('Aklında hangi kelime kalmış?', '21 gün olmuş. En son çalıştığın setten bir kelime seç. Belki kelimenin kendisini unuttun ama onu gördüğün cümle hâlâ aklındadır.',
         ('Bir zamanlar zorlandığın şeyi bugün hatırlamak, ne kadar yol aldığını gösterir.', 'Bazen bir cümle, unuttuğunu sandığın kelimeyi sana geri getirir.')),
    30: ('WordShift’ten küçük bir selam', 'Son görüşmemizden bu yana yaklaşık bir ay olmuş. Nasılsın? Umarım her şey yolundadır. İngilizceye tekrar vakit ayırmak istediğinde seni burada bekliyor olacağız.',
         ('Kendine küçük bir hedef seç. Biraz zorlanmak, yeni bir şey öğrendiğinin işareti olabilir.', 'Ara vermiş olsan da öğrendiklerin seninle gelir.')),
}
LONG_NOTES = (
    ('Nasılsın, görüşmeyeli?', 'Uzun zamandır görüşmüyoruz. Umarım iyisindir ve kendine biraz zaman ayırabiliyorsundur. İngilizce çalışmak içinden gelirse burada birlikte çevireceğimiz kartlar, oynayacağımız oyunlar var.'),
    ('Sana bir selam bırakalım dedik', 'Epeydir görüşmedik. Hayat bu aralar nasıl gidiyor? Umarım seni sevindiren şeylere vakit buluyorsundur.'),
    ('Kaldığın yerden bir merhaba', 'Uzun zaman oldu. Umarım günlerin güzel geçiyordur. Belki bu arada bir filmde ya da şarkıda tanıdık bir İngilizce kelimeye rastlamışsındır.'),
    ('Bugün aklımıza geldin', 'Görüşmeyeli epey oldu. Umarım keyfin yerindedir. Bugün kendine ayıracak birkaç dakikan varsa, eskiden severek çalıştığın bir seti yeniden açmak güzel gelebilir.'),
)
LONG_QUOTES = (
    'Bir gün çevirdiğin o kart, yarın anlatacağın bir hikâyenin ilk kelimesi olabilir.',
    'Bugün söylemeye cesaret ettiğin tek bir cümle, bir gün kuracağın sohbetin başlangıcıdır.',
    'En güzel ilerleme bazen bir şarkının sözünü ilk kez yardım almadan anlamaktır.',
    'Yeniden başladığın yer sana tanıdık geliyorsa, bu daha önce yürüdüğün yol sayesindedir.',
    'Küçük bir merakın peşinden git. Öğreneceğin bir kelime seni hiç beklemediğin bir sohbete götürebilir.',
    'Kelimeler biriktikçe anlatabildiğin dünya da büyür.',
    'Bir zamanlar tek tek çevirdiğin kelimeler, bir gün kendiliğinden dilinden dökülür.',
    'Her dönüşünde kendine yeni bir fırsat verirsin.',
    'Bazen ilerlediğini, birinin esprisine çevirisini düşünmeden güldüğünde anlarsın.',
    'Bugün yüksek sesle okuduğun bir cümle, yarın kendi sesine biraz daha güvenmeni sağlar.',
    'Bir dili öğrenmenin en güzel yanı, bir başkasının hikâyesini kendi sesinden duyabilmektir.',
    'Senin için anlamı olan bir kelime seç. Hatırlamak için güzel bir nedenin olsun.',
)


def message(row):
    greeting = f"Selam {row['first_name']}," if row['first_name'] else 'Selam,'
    kind = row['kind']
    signoff = ''
    if kind == 'streak':
        subject = 'Bugünkü hedefine birlikte ulaşalım mı?'
        note = (f"Bugünkü {row['minutes']} dakikalık çalışma hedefini henüz tamamlamadığını gördük. "
                'Sen dursan da su akmaya devam eder. Her gün var gücünle kürek çekmen gerekmiyor. '
                'Akıntıya kapılmadan yönünü korumak için bazen birkaç kürek yeter.')
        quotes = DAILY_QUOTES
    elif kind == 'comeback':
        days = row['absent_days']
        if days in RETURN_NOTES:
            subject, note, quotes = RETURN_NOTES[days]
        elif days >= 60 and days % 30 == 0:
            index = days // 30 - 2
            subject, note = LONG_NOTES[index % len(LONG_NOTES)]
            quotes = LONG_QUOTES[index % len(LONG_NOTES)::len(LONG_NOTES)]
            signoff = 'İyi dileklerimizle, WordShift ekibi'
        else:
            raise ValueError('Beklenmeyen hatırlatma günü')
    else:
        raise ValueError('Beklenmeyen hatırlatma türü')
    note += ' ' + random.choice(ACTIVITIES)
    quote = f'“{random.choice(quotes)}”'
    color = random.choice(GREETING_COLORS)
    study = SITE + '?mail=daily'
    prefs = SITE + '?mail=' + kind
    ticket = str(UUID(str(row['ticket'])))
    stop = SITE + 'mail-tercihi.html?tur=' + kind + '#' + ticket
    reason = 'Günlük seri hatırlatıcısı' if kind == 'streak' else 'Genel hatırlatıcılar'
    footer = f'Bu iletiyi WordShift’te “{reason}” seçeneği açık olduğu için aldın.'
    lines = [greeting, note, quote, signoff, 'Bugünkü çalışmana git: ' + study, footer,
             'E-posta tercihlerini düzenle: ' + prefs, 'Abonelikten çık (giriş gerekmez): ' + stop,
             'İletişim: wordshift.iletisim@gmail.com']
    html = (
        '<div lang="tr" style="max-width:510px;padding:24px;background:#fff;font:16px/1.6 Arial,sans-serif;color:#24271e">'
        '<span style="display:inline-block;background:#151516;color:#fff;padding:5px 12px;border-radius:6px;'
        'font:bold 24px/1.2 Arial,Helvetica,sans-serif"><span aria-hidden="true">◈</span> '
        'wordshift<span style="color:#cbf76b">.</span></span>' 
        f'<h2 style="color:{color};font-weight:700">{escape(greeting)}</h2><p>{escape(note)}</p>'
        f'<p><i>{escape(quote)}</i></p>'
        + (f'<p>{signoff}</p>' if signoff else '')
        + f'<p><a style="display:inline-block;background:#d7fb76;color:#182007;padding:10px 16px;border-radius:8px" href="{study}">Bugünkü çalışmana git →</a></p>'
        + f'<hr><small>{footer}<br><a style="color:#384922" href="{escape(prefs)}"><span aria-hidden="true">&#9881;&#xfe0e;</span> E-posta tercihlerini düzenle</a>'
        + f' · <a style="color:#384922" href="{escape(stop)}">Abonelikten çık</a><br>'
        + 'WordShift · <a style="color:#384922" href="mailto:wordshift.iletisim@gmail.com">wordshift.iletisim@gmail.com</a></small></div>'
    )
    return 'WordShift · ' + subject, '\n\n'.join(filter(None, lines)), html


def envelope(sender, recipient, subject, text, html):
    mail = EmailMessage()
    mail['From'] = formataddr(('WordShift', sender))
    mail['To'] = recipient
    mail['Subject'] = subject
    mail['Date'] = formatdate(localtime=False, usegmt=True)
    mail['Message-ID'] = make_msgid(domain=sender.rsplit('@', 1)[-1])
    mail.set_content(text)
    mail.add_alternative(html, subtype='html')
    return mail


def send_category(session, sender, category):
    cursor = None
    failed = 0
    accepted = 0
    while True:
        rows = rpc('ws_mail_next_v5', category=category, after_id=cursor)
        if not rows:
            break
        for row in rows:
            cursor = row['uid']
            mail = envelope(sender, row['recipient'], *message(row))
            delivery = dict(account=cursor, day_sent=row['mail_day'], category=category)
            smtp = session()
            if not rpc('ws_claim_gmail', **delivery):
                continue
            try:
                smtp.send_message(mail)
            except (smtplib.SMTPRecipientsRefused, smtplib.SMTPSenderRefused, smtplib.SMTPDataError) as exc:
                # A definite rejection is safe to retry on the next scheduled run.
                rpc('ws_release_gmail', **delivery)
                if isinstance(exc, smtplib.SMTPSenderRefused):
                    raise SystemExit('Gmail gönderen adresini reddetti.')
                failed += 1
            else:
                rpc('ws_mail_sent_v3', **delivery)
                accepted += 1
            time.sleep(1)
    print(f'{category}: {accepted} ileti Gmail tarafından kabul edildi, {failed} reddedildi.')
    return failed


def connect_gmail(sender, password):
    context = ssl.create_default_context()
    for port in (465, 587):
        smtp = None
        authenticated = False
        step = 'bağlantı'
        try:
            if port == 465:
                smtp = smtplib.SMTP_SSL('smtp.gmail.com', port, timeout=30, context=context)
            else:
                smtp = smtplib.SMTP('smtp.gmail.com', port, timeout=30)
                step = 'STARTTLS'
                smtp.starttls(context=context)
            step = 'oturum açma'
            smtp.login(sender, password)
            authenticated = True
            return smtp
        except smtplib.SMTPAuthenticationError as exc:
            raise SystemExit(f'Gmail oturum açma isteğini reddetti (SMTP {exc.smtp_code}). '
                             'Proje Gmail adresini ve o hesap için oluşturulan uygulama şifresini kontrol et.') from None
        except (smtplib.SMTPServerDisconnected, ConnectionError, TimeoutError) as exc:
            print(f'Gmail {port} / {step}: {type(exc).__name__}.', flush=True)
        finally:
            # Before returning a live session keep its socket; close failed attempts.
            if smtp is not None and not authenticated:
                smtp.close()
    raise SystemExit('Her iki bağlantıda da Gmail oturumu tamamlanamadı. Bu denemede e-posta gönderilmedi.')


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--test', action='store_true')
    mode.add_argument('--scheduled', action='store_true')
    args = parser.parse_args()
    required = ['WORDSHIFT_GMAIL_ADDRESS', 'WORDSHIFT_GMAIL_APP_PASSWORD']
    if args.scheduled:
        required.append('WORDSHIFT_MAIL_TOKEN')
    missing = [name for name in required if not os.environ.get(name, '').strip()]
    if missing:
        raise SystemExit('Eksik GitHub Actions secret: ' + ', '.join(missing))
    sender = os.environ['WORDSHIFT_GMAIL_ADDRESS'].strip()
    password = os.environ['WORDSHIFT_GMAIL_APP_PASSWORD'].replace(' ', '').strip()
    if args.test:
        with closing(connect_gmail(sender, password)) as smtp:
            note = 'WordShift’in Gmail bağlantısı çalışıyor. Bu test yalnızca projenin kendi e-posta adresine gönderildi.'
            smtp.send_message(envelope(sender, sender, 'WordShift · Gmail bağlantı testi', note, '<p>' + note + '</p>'))
            print('Gmail test iletisini kabul etti. Proje hesabının gelen kutusunu kontrol et.')
        return
    # Empty polling runs only check the database. Open Gmail on the first candidate.
    with ExitStack() as stack:
        smtp = None
        def session():
            nonlocal smtp
            if smtp is None:
                smtp = stack.enter_context(closing(connect_gmail(sender, password)))
            return smtp
        if sum(send_category(session, sender, category) for category in ('streak', 'comeback')):
            raise SystemExit('Gmail bazı iletileri reddetti.')


if __name__ == '__main__':
    main()
