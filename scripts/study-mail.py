import json
import os
import time
from urllib.error import HTTPError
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
    footer = f'Bu e-postaları durdurmak için Ayarlar’da “{label}” seçeneğini kapatabilirsin.'
    lines = [greeting, note]
    if quote:
        lines.append(f'“{quote}”')
    lines += ['Bugünkü çalışmana git: ' + study, footer, 'Ayarları aç: ' + settings, 'Giriş yapmadan bu hatırlatıcıyı kapat: ' + off]
    html = (
        '<div lang="tr" style="max-width:510px;padding:24px;font:16px/1.6 Arial,sans-serif;color:#24271e">'
        '<b>wordshift.</b><h2>' + escape(greeting) + '</h2><p>' + escape(note) + '</p>'
        + ('<p><i>“' + escape(quote) + '”</i></p>' if quote else '')
        + f'<p><a style="background:#d7fb76;color:#182007;padding:10px 16px;border-radius:8px" href="{study}">Bugünkü çalışmana git →</a></p>'
        + f'<hr><small>{footer} <a href="{settings}">Ayarları aç</a> · <a href="{off}">Giriş yapmadan kapat</a></small></div>'
    )
    return {'from': os.environ['WORDSHIFT_MAIL_FROM'], 'to': [row['recipient']],
            'subject': 'WordShift · ' + subject, 'text': '\n\n'.join(lines), 'html': html}


def send_category(category):
    cursor = None
    failed = 0
    accepted = 0
    while True:
        rows = rpc('ws_mail_next_v4', category=category, after_id=cursor)
        if not rows:
            break
        row = rows[0]
        cursor = row['uid']
        try:
            post('https://api.resend.com/emails', message(row), {
                'Authorization': 'Bearer ' + os.environ['RESEND_API_KEY'],
                'Idempotency-Key': 'ws-study-' + category + '-' + cursor + '-' + row['mail_day']
            })
        except HTTPError as error:
            if error.code in (401, 403, 429) or error.code >= 500:
                raise
            print('Gönderim reddedildi, HTTP', error.code)
            failed += 1
        else:
            rpc('ws_mail_sent_v3', account=cursor, day_sent=row['mail_day'], category=category)
            accepted += 1
        time.sleep(1)
    print(f"{category}: {accepted} gönderim kabul edildi, {failed} reddedildi.")
    return failed


def main():
    required = ('WORDSHIFT_MAIL_TOKEN', 'RESEND_API_KEY', 'WORDSHIFT_MAIL_FROM')
    missing = [name for name in required if not os.environ.get(name)]
    if missing:
        raise SystemExit('Eksik GitHub Actions secret: ' + ', '.join(missing))
    failed = sum(send_category(kind) for kind in ('streak', 'comeback'))
    if failed:
        raise SystemExit(f'{failed} ileti kabul edilmedi.')


if __name__ == '__main__':
    main()
