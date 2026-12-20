import json
import os
import time
import argparse
import smtplib
import ssl
from contextlib import closing
from email.message import EmailMessage
from email.utils import formataddr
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


QUOTES = (
    'Bugün hatırladığın bir kelime, yarın kuracağın bir cümlenin parçası.',
    'Birkaç dakika da bir başlangıçtır.',
    'Dün zor gelen kelime, bugün tanıdık gelebilir.',
)
RETURN_NOTES = {
    4: ('Kaldığın yer seni bekliyor', 'Dört gün geçmiş. Bugün tek bir kelime kartını çevirerek başlayabilirsin. Öğrendiklerin hâlâ seninle.'),
    7: ('Bir hafta olmuş, yeniden başlayalım mı?', 'Bir haftadır görüşmedik. Sevdiğin bir oyunla ısın, sonra günlük hedefine dön. Belki bugün global sıralamada bir basamak daha çıkarsın.'),
    12: ('Yeniden merhaba', 'On iki gündür görüşmedik. Arayı kapatmak için on iki günlük ödevin yok. Bugünkü kısa çalışmanla başla; seri ateşini yeniden yakmak için güzel bir gün.'),
    21: ('Üç hafta sonra ilk kelimen hangisi olsun?', 'En son görüşmemizin üzerinden üç hafta geçti. Sevdiğin bir setten bir kart çevir. İlk kelimeyi hatırlamak bazen yeniden başlamak için yeter.'),
    30: ('Otuz gün sonra yeniden merhaba', 'Otuz gündür görüşmedik. Kelimelerin seni bekliyor. Bugün birkaç dakikan varsa kısa bir turla bıraktığın yerden devam edebilirsin.'),
}


def message(row):
    from html import escape
    from datetime import date
    name = row['first_name']
    greeting = f'Selam {name},' if name else 'Selam,'
    kind = row['kind']
    if kind == 'streak':
        subject = 'Bugünkü çalışmana birkaç dakika ayıralım mı?'
        note = f"Bugünkü {row['minutes']} dakikalık hedefine henüz ulaşmamışsın. Birkaç tanıdık kelimeyle başlayalım mı?"
        quote = QUOTES[date.fromisoformat(row['mail_day']).toordinal() % len(QUOTES)]
        label = 'Günlük seri hatırlatıcısı'
    else:
        days = row['absent_days']
        if days in RETURN_NOTES:
            subject, note = RETURN_NOTES[days]
        elif days > 30 and days % 30 == 0:
            subject = 'WordShift’ten küçük bir merhaba'
            note = f'En son ziyaretinden bu yana {days} gün geçti. Hazır olduğunda bir kelime seç, sesini dinle ve kendine kısa bir çalışma molası ver. Kaldığın yer burada.'
        else:
            raise ValueError('Beklenmeyen hatırlatma günü')
        quote = ''
        label = 'Genel hatırlatıcılar'
    study = SITE + '?mail=daily'
    settings = SITE + '?mail=' + kind
    off = SITE + 'mail-tercihi.html?tur=' + kind + '#' + row['ticket']
    off_all = SITE + 'mail-tercihi.html#' + row['ticket']
    footer = f'Bu e-postaları durdurmak için Ayarlar’da “{label}” seçeneğini kapatabilirsin.'
    lines = [greeting, note]
    if quote:
        lines.append(f'“{quote}”')
    lines += ['Bugünkü çalışmana git: ' + study, footer, 'Ayarları aç: ' + settings, 'Giriş yapmadan bu hatırlatıcıyı kapat: ' + off, 'Tüm hatırlatma e-postalarını kapat: ' + off_all]
    html = (
        '<div lang="tr" style="max-width:510px;padding:24px;font:16px/1.6 Arial,sans-serif;color:#24271e">'
        '<b>wordshift.</b><h2>' + escape(greeting) + '</h2><p>' + escape(note) + '</p>'
        + ('<p><i>“' + escape(quote) + '”</i></p>' if quote else '')
        + f'<p><a style="background:#d7fb76;color:#182007;padding:10px 16px;border-radius:8px" href="{study}">Bugünkü çalışmana git →</a></p>'
        + f'<hr><small>{footer} <a href="{settings}">Ayarları aç</a> · <a href="{off}">Bu hatırlatıcıyı kapat</a> · <a href="{off_all}">Tüm hatırlatma e-postalarını kapat</a></small></div>'
    )
    return 'WordShift · ' + subject, '\n\n'.join(lines), html


def envelope(sender, recipient, subject, text, html):
    mail = EmailMessage()
    mail['From'] = formataddr(('WordShift', sender))
    mail['To'] = recipient
    mail['Subject'] = subject
    mail.set_content(text)
    mail.add_alternative(html, subtype='html')
    return mail


def send_category(smtp, sender, category):
    cursor = None
    failed = 0
    accepted = 0
    while True:
        rows = rpc('ws_mail_next_v4', category=category, after_id=cursor)
        if not rows:
            break
        row = rows[0]
        cursor = row['uid']
        mail = envelope(sender, row['recipient'], *message(row))
        delivery = dict(account=cursor, day_sent=row['mail_day'], category=category)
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
    with closing(connect_gmail(sender, password)) as smtp:
        if args.test:
            note = 'WordShift’in Gmail bağlantısı çalışıyor. Bu test yalnızca projenin kendi e-posta adresine gönderildi.'
            smtp.send_message(envelope(sender, sender, 'WordShift · Gmail bağlantı testi', note, '<p>' + note + '</p>'))
            print('Gmail test iletisini kabul etti. Proje hesabının gelen kutusunu kontrol et.')
        elif sum(send_category(smtp, sender, category) for category in ('streak', 'comeback')):
            raise SystemExit('Gmail bazı iletileri reddetti.')


if __name__ == '__main__':
    main()
