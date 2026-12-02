-- Sorgu adı: Wordshift 2026-12-02 01 - Aktarımı hazırla
begin;
create table if not exists public.wordshift_20261202_aktarim (
 set_id text not null,
 item_pos integer not null,
 payload text not null
);
alter table public.wordshift_20261202_aktarim enable row level security;
revoke all on table public.wordshift_20261202_aktarim from public, anon, authenticated;
commit;
select '02-Hazir-Setler.csv dosyasını wordshift_20261202_aktarim tablosuna aktar.' as sonraki_adim;
