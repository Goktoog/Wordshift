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


def message(row):
    if row['kind'] == 'streak':
        subject = 'WordShift · Günlük serini koru'
        lines = [f"Bugünkü {row['minutes']} dakikalık hedefine henüz ulaşmadın.",
                 "Dünkü serini sürdürmek için günlük görevine dön. Birkaç kelimeyle başlayabilirsin."]
    elif row['kind'] == 'comeback':
        subject = 'WordShift · Kaldığın yerden devam edelim mi?'
        lines = ["Bir süredir görüşmedik. Bugün birlikte birkaç kelime hatırlayalım mı?",
                 "İlerlemen seni bekliyor. WordShift’i açıp günlük görevinden başlayabilirsin."]
    else:
        raise ValueError('Bilinmeyen e-posta türü')
    lines += [SITE, "Çalışma e-postalarını kapat: " + SITE + "mail-tercihi.html#" + row['ticket']]
    return {'from': os.environ['WORDSHIFT_MAIL_FROM'], 'to': [row['recipient']],
            'subject': subject, 'text': '\n\n'.join(lines)}


def main():
    cursor = None
    failed = 0
    while True:
        rows = rpc('ws_mail_next_v2', after_id=cursor)
        if not rows:
            break
        row = rows[0]
        cursor = row['uid']
        try:
            post('https://api.resend.com/emails', message(row), {
                'Authorization': 'Bearer ' + os.environ['RESEND_API_KEY'],
                'Idempotency-Key': 'ws-study-' + cursor + '-' + row['mail_day']
            })
        except HTTPError as error:
            if error.code in (401, 403, 429) or error.code >= 500:
                raise
            print('Gönderim reddedildi, HTTP', error.code)
            failed += 1
        else:
            rpc('ws_mail_sent_v2', account=cursor, day_sent=row['mail_day'], category=row['kind'], cutoff=row['checked_at'])
        time.sleep(1)
    if failed:
        raise SystemExit(f'{failed} ileti kabul edilmedi.')


if __name__ == '__main__':
    main()
