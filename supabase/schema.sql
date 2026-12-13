-- SlotFlow MVP: run once in Supabase SQL Editor. One employee / one bookable resource.
-- Test with dummy names and emails before using any real customer information.
create extension if not exists btree_gist;
create extension if not exists pgcrypto;

create table if not exists public.services (
  id text primary key,
  name text not null,
  duration_minutes integer not null check(duration_minutes between 30 and 240 and duration_minutes % 30=0),
  price_try numeric(10,2) not null default 0 check(price_try>=0),
  active boolean not null default true
);
create table if not exists public.settings (
  id integer primary key default 1 check(id=1),
  business_name text not null default 'SlotFlow Demo Studio',
  opening_time time not null default '10:00',
  closing_time time not null default '19:00',
  closed_weekdays integer[] not null default '{0}'
);
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  service_id text not null references public.services(id),
  customer_name text not null,
  customer_email text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'confirmed' check(status in ('confirmed','cancelled')),
  cancel_hash text not null,
  created_at timestamptz not null default now(),
  check(ends_at>starts_at),
  constraint slotflow_no_overlaps EXCLUDE USING gist (tstzrange(starts_at,ends_at,'[)') WITH &&) WHERE(status='confirmed')
);
create index if not exists slotflow_appointments_starts_idx on public.appointments(starts_at);
create table if not exists public.waitlist (
 id uuid primary key default gen_random_uuid(),
 service_id text not null references public.services(id),
 customer_name text not null,
 customer_email text not null,
 preferred_date date not null,
 time_from time not null,
 time_to time not null,
 status text not null default 'waiting' check(status in('waiting','matched')),
 created_at timestamptz not null default now(),
 check(time_to>=time_from)
);
create index if not exists slotflow_waitlist_lookup_idx on public.waitlist(service_id,preferred_date,status,created_at);
create table if not exists public.offers (
 id uuid primary key default gen_random_uuid(),
 waitlist_id uuid not null references public.waitlist(id),
 appointment_id uuid not null references public.appointments(id),
 service_id text not null references public.services(id),
 starts_at timestamptz not null,
 ends_at timestamptz not null,
 token text not null,
 expires_at timestamptz not null,
 status text not null default 'pending' check(status in('pending','accepted','expired')),
 created_at timestamptz not null default now()
);
create unique index if not exists slotflow_one_offer_per_cancel on public.offers(appointment_id) where status='pending';

insert into public.settings(id,business_name,opening_time,closing_time,closed_weekdays)
values(1,'SlotFlow Demo Studio','10:00','19:00','{0}') on conflict(id) do nothing;
insert into public.services(id,name,duration_minutes,price_try,active) values
 ('haircut','Saç kesimi',30,450,true),('manicure','Manikür',60,600,true),
 ('color','Saç boyama',90,1250,true),('care','Cilt bakımı',60,850,true)
on conflict(id) do nothing;

-- Block direct browser access. Only the server-side service key is used.
alter table public.services enable row level security;
alter table public.settings enable row level security;
alter table public.appointments enable row level security;
alter table public.waitlist enable row level security;
alter table public.offers enable row level security;
revoke all on public.services,public.settings,public.appointments,public.waitlist,public.offers from anon,authenticated;
grant all on public.services,public.settings,public.appointments,public.waitlist,public.offers to service_role;

create or replace function public.create_slotflow_booking(
 p_service_id text,p_customer_name text,p_customer_email text,p_starts_at timestamptz,p_cancel_hash text
) returns setof public.appointments language plpgsql security definer set search_path=public,pg_temp as $$
declare v_service public.services%rowtype; v_settings public.settings%rowtype; v_local timestamp; v_end timestamptz; v_id uuid;
begin
 select * into v_service from public.services where id=p_service_id and active=true;
 if not found then raise exception 'Hizmet bulunamadı'; end if;
 select * into v_settings from public.settings where id=1;
 v_local:=p_starts_at at time zone 'Europe/Istanbul';
 v_end:=p_starts_at+make_interval(mins=>v_service.duration_minutes);
 if p_starts_at<now()+interval '30 minutes' or p_starts_at>now()+interval '31 days' then raise exception 'Randevu tarih aralığı geçersiz';end if;
 if extract(dow from v_local)::int=any(v_settings.closed_weekdays) then raise exception 'İşletme o gün kapalı';end if;
 if v_local::time<v_settings.opening_time or (v_end at time zone 'Europe/Istanbul')::time>v_settings.closing_time then raise exception 'Çalışma saatlerinin dışında';end if;
 if (extract(minute from v_local)::int not in (0,30)) or extract(second from v_local)<>0 then raise exception 'Saat yarımşar saatlik olmalı';end if;
 if length(trim(p_customer_name))<2 or length(p_customer_name)>75 or p_customer_email not like '%@%.%' then raise exception 'Müşteri bilgileri geçersiz';end if;
 insert into public.appointments(service_id,customer_name,customer_email,starts_at,ends_at,cancel_hash)
 values(p_service_id,trim(p_customer_name),lower(trim(p_customer_email)),p_starts_at,v_end,p_cancel_hash) returning id into v_id;
 return query select * from public.appointments where id=v_id;
exception when exclusion_violation then raise exception 'Bu saat artık müsait değil';
end;$$;

create or replace function public.cancel_slotflow_booking(p_appointment_id uuid,p_cancel_hash text)
returns setof public.appointments language plpgsql security definer set search_path=public,pg_temp as $$
declare v_id uuid;
begin
 update public.appointments set status='cancelled'
 where id=p_appointment_id and status='confirmed' and cancel_hash=p_cancel_hash returning id into v_id;
 if v_id is null then raise exception 'İptal bağlantısı geçersiz veya daha önce kullanılmış';end if;
 return query select * from public.appointments where id=v_id;
end;$$;

create or replace function public.accept_slotflow_offer(p_offer_id uuid,p_token text,p_cancel_hash text)
returns setof public.appointments language plpgsql security definer set search_path=public,pg_temp as $$
declare v_offer public.offers%rowtype;v_waiter public.waitlist%rowtype;v_id uuid;
begin
 select * into v_offer from public.offers where id=p_offer_id for update;
 if not found or v_offer.token<>p_token or v_offer.status<>'pending' or v_offer.expires_at<=now() then raise exception 'Teklif geçersiz veya süresi dolmuş';end if;
 select * into v_waiter from public.waitlist where id=v_offer.waitlist_id for update;
 if not found or v_waiter.status<>'waiting' then raise exception 'Bekleme listesi kaydı geçersiz';end if;
 insert into public.appointments(service_id,customer_name,customer_email,starts_at,ends_at,cancel_hash)
 values(v_offer.service_id,v_waiter.customer_name,v_waiter.customer_email,v_offer.starts_at,v_offer.ends_at,p_cancel_hash) returning id into v_id;
 update public.waitlist set status='matched' where id=v_waiter.id;
 update public.offers set status='accepted' where id=p_offer_id;
 return query select * from public.appointments where id=v_id;
exception when exclusion_violation then raise exception 'Başka bir müşteri bu saati aldı';
end;$$;

revoke all on function public.create_slotflow_booking(text,text,text,timestamptz,text) from public,anon,authenticated;
revoke all on function public.cancel_slotflow_booking(uuid,text) from public,anon,authenticated;
revoke all on function public.accept_slotflow_offer(uuid,text,text) from public,anon,authenticated;
grant execute on function public.create_slotflow_booking(text,text,text,timestamptz,text) to service_role;
grant execute on function public.cancel_slotflow_booking(uuid,text) to service_role;
grant execute on function public.accept_slotflow_offer(uuid,text,text) to service_role;
