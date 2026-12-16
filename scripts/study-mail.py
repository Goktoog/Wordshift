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
    parts = []
    if not row['done']:
        parts.append(f"Bugünkü {row['minutes']} dakikalık çalışman seni bekliyor.")
        parts.append("Dünkü serini bugün de sürdürebilirsin." if row['streak'] else
                     "Bir kelimeyi unutmak doğal. Bugün yeniden denemek için birkaç dakikan var mı?")
    if row['new_sets']:
        parts.append("Yeni hazır setler: " + row['new_sets'])
    parts += [SITE, "Çalışma e-postalarını kapat: " + SITE + "mail-tercihi.html#" + row['ticket']]
    return {'from': os.environ['WORDSHIFT_MAIL_FROM'], 'to': [row['recipient']],
            'subject': 'WordShift · Yeni hazır setler' if row['done'] else 'WordShift · Bugünkü çalışman',
            'text': '\n\n'.join(parts)}


def main():
    cursor = None
    failed = 0
    while True:
        rows = rpc('ws_mail_next', after_id=cursor)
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
            rpc('ws_mail_sent', account=cursor, day_sent=row['mail_day'], cutoff=row['checked_at'])
        time.sleep(1)
    if failed:
        raise SystemExit(f'{failed} ileti kabul edilmedi.')


if __name__ == '__main__':
    main()
