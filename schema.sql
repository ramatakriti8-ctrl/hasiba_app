-- Run once in a new Supabase project as postgres.
begin;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema hasiba;
revoke all on schema hasiba from public, anon, authenticated;
set local search_path = hasiba, extensions, pg_catalog;

create table school (
  id int primary key check (id=1),
  name text not null,
  shop_open boolean not null default true,
  version bigint not null default 1,
  next_id bigint not null default 2,
  next_admin bigint not null default -1
);
insert into school(id,name) values (1,'جامع حسيبة');

create table accounts (
  id bigint primary key,
  name text not null check(length(trim(name)) between 1 and 80),
  role text not null check(role in ('student','teacher','admin')),
  code_hash text,
  active boolean not null default true,
  balance bigint not null default 0 check(balance>=0),
  task text not null default '' check(length(task)<=500),
  check ((role='admin' and id<=1) or (role<>'admin' and id>1))
);
create unique index active_names on accounts(role,name) where active;
create table circles (
  teacher_id bigint primary key references accounts(id) on delete cascade
);
create table memberships (
  student_id bigint primary key references accounts(id) on delete cascade,
  teacher_id bigint not null references circles(teacher_id)
);
create index by_teacher on memberships(teacher_id);
create table rules (
  id bigint primary key,
  name text unique not null check(length(trim(name)) between 1 and 80),
  value int not null check(value between 1 and 100000)
);
insert into rules values (-1,'الحضور',5),(-2,'الأذكار',5),(-3,'التسميع',10),(-4,'برّ الوالدين',5);
create table attendance (
  uid bigint references accounts(id) on delete cascade,
  day date,
  status text not null check(status in ('حاضر','غائب')),
  primary key(uid,day)
);
create table recitations (
  id bigint generated always as identity primary key,
  uid bigint not null references accounts(id) on delete cascade,
  day date not null, note text not null check(length(note) between 1 and 500)
);
create index student_recitations on recitations(uid,id desc);
create table points (
  id bigint generated always as identity primary key,
  uid bigint not null references accounts(id) on delete cascade,
  day date not null,
  total bigint not null check(total>0),
  items jsonb not null check(jsonb_typeof(items)='array')
);
create index student_points on points(uid,id desc);
create table gifts (
  id bigint primary key check(id>0),
  name text not null check(length(trim(name)) between 1 and 80),
  price int not null check(price between 1 and 100000),
  stock int not null check(stock between 0 and 100000),
  photo uuid not null, active boolean not null default true
);
create table orders (
  id bigint generated always as identity primary key,
  uid bigint not null check(uid>0), gid bigint not null check(gid>0),
  student text not null, gift text not null, day date not null,
  price int check(price>0), photo uuid not null, unique(uid,gid)
);
create table sessions (
  token_hash bytea primary key,
  uid bigint not null references accounts(id) on delete cascade,
  expires timestamptz not null default now()+interval '24 hours'
);
create index sessions_account on sessions(uid);
create table login_limits (
  account_id bigint primary key references accounts(id) on delete cascade,
  window_start timestamptz not null, attempts int not null
);
create table receipts (
  uid bigint references accounts(id) on delete cascade,
  request_id uuid, primary key(uid,request_id)
);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('hasiba-gifts','hasiba-gifts',false,300000,array['image/jpeg']);

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname='hasiba' loop
    execute format('alter table hasiba.%I enable row level security',t);
  end loop;
end $$;

create function hasiba.set_owner(owner_name text, owner_pin text) returns void
language plpgsql set search_path=pg_catalog,hasiba,extensions as $$
begin
  if owner_pin is null or owner_pin !~ '^[0-9]{10,32}$' then
    raise exception 'رقم المشرف الأساسي من ١٠ إلى ٣٢ خانة';
  end if;
  insert into accounts(id,name,role,code_hash)
    values (1,trim(owner_name),'admin',crypt(owner_pin, gen_salt('bf',11)))
    on conflict(id) do update set name=excluded.name,code_hash=excluded.code_hash;
  delete from sessions where uid=1;
  delete from login_limits where account_id=1;
  update school set version=version+1 where id=1;
end $$;

create view roster as
  select a.id,a.name,a.role,a.balance as points,a.task,m.teacher_id as teacher
  from accounts a left join memberships m on a.id=m.student_id where a.active;

create function snapshot(who bigint) returns jsonb language sql stable
set search_path=pg_catalog,hasiba as $$
with me as (select * from roster where id=who),
visible as (select r.* from roster r,me where r.role<>'admin' and
  (me.role='admin' or (me.role='teacher' and r.teacher=who))),
students as (select r.id from roster r where r.role='student' and (r.id=who or r.teacher=who))
select jsonb_build_object(
 'me',to_jsonb(me),'version',s.version,'shopOpen',s.shop_open,'owner',who=1,
 'people',array(select to_jsonb(v) from visible v order by v.name),
 'supervisors',array(select to_jsonb(r) from roster r where who=1 and r.role='admin' order by r.id desc),
 'missingCodes',array(select to_jsonb(v) from visible v join accounts a using(id) where who=1 and a.code_hash is null),
 'rules',array(select to_jsonb(r) from rules r order by id),
 'attendance',array(select to_jsonb(a) from attendance a where a.uid in(select id from students) order by day desc),
 'records',array(select to_jsonb(r)-'id' from recitations r where r.uid in(select id from students) order by r.id desc),
 'awards',array(select to_jsonb(p)-'id'-'uid' from points p where p.uid=who order by p.id desc limit 100),
 'gifts',array(select to_jsonb(g)-'active' from gifts g where active and me.role<>'teacher' order by g.id),
 'orders',array(select to_jsonb(o)-'id' from orders o where me.role='admin' or o.uid=who order by o.id desc)
) from me cross join school s
$$;

create function export_data() returns jsonb language sql stable
set search_path=pg_catalog,hasiba as $$
with data as (select snapshot(1) as d)
select jsonb_build_object(
 'format','hasiba-1','createdAt',now(),'version',d->'version','people',d->'people',
 'shopOpen',d->'shopOpen','rules',d->'rules','gifts',d->'gifts','orders',d->'orders',
 'photoKeys',array(select photo from gifts where active union select photo from orders),
 'lessons',array(select jsonb_build_object(
   'studentId',r.id,
   'attendance',array(select to_jsonb(a) from attendance a where a.uid=r.id order by day desc),
   'recitations',array(select to_jsonb(c)-'id' from recitations c where c.uid=r.id order by c.id desc),
   'awards',array(select to_jsonb(p)-'uid'-'id' from points p where p.uid=r.id order by p.id desc)
 ) from roster r where role='student' order by r.name)
) from data
$$;

create function import_data(f jsonb) returns void language plpgsql
set search_path=pg_catalog,hasiba as $$
declare
  entry jsonb;
  sid bigint;
begin
  if f->>'format' is distinct from 'hasiba-1'
     or jsonb_typeof(f->'shopOpen') is distinct from 'boolean'
     or exists (select from unnest(array['people','rules','gifts','orders','lessons']) k
                where jsonb_typeof(f->k) is distinct from 'array')
     or exists (select from jsonb_array_elements(f->'people') p
                where coalesce(p->>'role','') not in ('student','teacher') or (p->>'id')::bigint<=1)
  then raise exception 'ملف النسخة غير صالح'; end if;

  delete from memberships;
  delete from circles;
  delete from recitations;
  delete from points;
  delete from attendance;
  delete from orders;
  delete from gifts;
  delete from rules;
  delete from sessions where uid in (select id from accounts where role<>'admin');
  update accounts set active=false where role<>'admin';

  insert into accounts(id,name,role,task,balance)
    select id,trim(name),role,coalesce(task,''),points
    from jsonb_to_recordset(f->'people') as p(id bigint,name text,role text,task text,points bigint)
    on conflict(id) do update set
      code_hash=case when accounts.name=excluded.name and accounts.role=excluded.role then accounts.code_hash end,
      role=excluded.role,name=excluded.name,task=excluded.task,balance=excluded.balance,active=true;
  delete from accounts where not active and role<>'admin';
  insert into circles select id from accounts where role='teacher';
  insert into memberships
    select id,teacher from jsonb_to_recordset(f->'people') as p(id bigint,role text,teacher bigint)
    where role='student';
  insert into rules select id,name,value from jsonb_to_recordset(f->'rules') as r(id bigint,name text,value int);
  insert into gifts(id,name,price,stock,photo)
    select id,name,price,stock,photo from jsonb_to_recordset(f->'gifts')
    as g(id bigint,name text,price int,stock int,photo uuid);
  insert into orders(uid,gid,student,gift,day,price,photo)
    select (o->>'uid')::bigint,(o->>'gid')::bigint,o->>'student',o->>'gift',
           (o->>'day')::date,(o->>'price')::int,(o->>'photo')::uuid
    from jsonb_array_elements(f->'orders') with ordinality as x(o,pos) order by pos desc;
  if exists (
    select from (select photo from gifts union select photo from orders) p
    where not exists (select from storage.objects so where so.bucket_id='hasiba-gifts'
                       and so.name=p.photo::text||'.jpg')
  ) then raise exception 'صور النسخة غير مكتملة'; end if;

  if (select count(*) from memberships)<>jsonb_array_length(f->'lessons')
     or (select count(distinct (l->>'studentId')::bigint) from jsonb_array_elements(f->'lessons') l)
        <>jsonb_array_length(f->'lessons')
  then raise exception 'عدد سجلات الطلاب لا يطابق النسخة'; end if;

  for entry in select * from jsonb_array_elements(f->'lessons') loop
    sid:=(entry->>'studentId')::bigint;
    if not exists(select from memberships where student_id=sid)
       or exists (select from unnest(array['attendance','recitations','awards']) k
                  where jsonb_typeof(entry->k) is distinct from 'array')
       or exists (select from jsonb_array_elements((entry->'attendance')||(entry->'recitations')) r
                  where (r->>'uid')::bigint is distinct from sid)
    then raise exception 'بيانات الطالب غير صالحة'; end if;
    insert into attendance select sid,day,status from jsonb_to_recordset(entry->'attendance') as a(day date,status text);
    insert into recitations(uid,day,note)
      select sid,(r->>'day')::date,r->>'note' from jsonb_array_elements(entry->'recitations')
      with ordinality as x(r,pos) order by pos desc;
    insert into points(uid,day,total,items)
      select sid,(r->>'day')::date,(r->>'total')::bigint,r->'items' from jsonb_array_elements(entry->'awards')
      with ordinality as x(r,pos) order by pos desc;
  end loop;
  update school set shop_open=(f->>'shopOpen')::boolean,
    next_id=greatest(next_id,1+(select max(i) from (
      select id i from accounts union all select id from gifts union all select gid from orders
      union all select uid from orders union all select id from rules) ids))
    where id=1;
end $$;

create function public.hasiba_api(payload jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,hasiba,extensions as $$
declare
  op text:=payload->>'action';
  nm text:=trim(payload->>'name');
  pin text:=coalesce(trim(payload->>'code'),'');
  target bigint:=coalesce((payload->>'id')::bigint,0);
  teacher bigint:=(payload->>'teacher')::bigint;
  person accounts%rowtype;
  config school%rowtype;
  raw_token text;
  attempts_now int;
  today date:=(now() at time zone 'Asia/Damascus')::date;
  selection jsonb:=payload->'items';
  selected_count int;
  total_cost bigint;
  image_id uuid:=(payload->>'photo')::uuid;
  supervisor boolean;
  req uuid;
begin
  if op='login' then
    select * into person from accounts where name=nm and role=payload->>'role' and active for share;
    if person.code_hash is null or octet_length(pin)>72 then
      return jsonb_build_object('error','تحقّق من الاسم والرقم الخاص ونوع الحساب');
    end if;
    insert into login_limits values(person.id,now(),1)
      on conflict(account_id) do update set
        attempts=case when login_limits.window_start<now()-interval '5 minutes' then 1 else login_limits.attempts+1 end,
        window_start=case when login_limits.window_start<now()-interval '5 minutes' then now() else login_limits.window_start end
      returning attempts into attempts_now;
    if attempts_now>20 then return jsonb_build_object('error','انتظر خمس دقائق ثم حاول مجدداً'); end if;
    if crypt(pin,person.code_hash)<>person.code_hash then
      return jsonb_build_object('error','تحقّق من الاسم والرقم الخاص ونوع الحساب');
    end if;
    delete from login_limits where account_id=person.id;
    delete from sessions where expires<=now();
    raw_token:=encode(gen_random_bytes(32),'hex');
    insert into sessions(token_hash,uid) values(digest(raw_token,'sha256'),person.id);
    return snapshot(person.id)||jsonb_build_object('token',raw_token);
  end if;

  if op in ('state','backup','pictures','upload','logout') then
    select * into config from school where id=1;
  else
    select * into config from school where id=1 for update;
  end if;
  select a.* into person from accounts a join sessions s on s.uid=a.id
    where s.token_hash=digest(payload->>'token','sha256') and s.expires>now() and a.active;
  if person.id is null then return jsonb_build_object('expired',true,'error','انتهت الجلسة، يرجى تسجيل الدخول'); end if;
  supervisor:=person.role='admin';
  if op='logout' then
    delete from sessions where token_hash=digest(payload->>'token','sha256');
    return '{}'::jsonb;
  elsif op='state' then
    if config.version=(payload->>'version')::bigint then return '{"current":true}'::jsonb; end if;
    return snapshot(person.id);
  elsif op='backup' and supervisor then
    if payload->>'part'='check' then
      if config.version is distinct from (payload->>'version')::bigint then raise exception 'تغيّرت البيانات، أعيدي تنزيل النسخة'; end if;
      return '{"complete":true}'::jsonb;
    end if;
    return export_data();
  elsif op='upload' and supervisor then
    if payload->>'purpose'='restore' and person.id<>1 then raise exception 'للمشرفة الأساسية فقط'; end if;
    return '{"allowed":true}'::jsonb;
  elsif op='pictures' then
    if not supervisor and (person.role<>'student' or not config.shop_open) then raise exception 'المتجر مغلق'; end if;
    if jsonb_array_length(payload->'keys') not between 1 and 3 or exists(
      select from jsonb_array_elements_text(payload->'keys') k
      where not exists(select from gifts where active and photo=k::uuid)
      and not (supervisor and exists(select from orders where photo=k::uuid))
    ) then raise exception 'الصورة غير متاحة'; end if;
    return '{"allowed":true}'::jsonb;
  end if;

  if op='restore' and person.id=1 then
    if config.version is distinct from (payload->>'version')::bigint then raise exception 'تغيّرت البيانات، حدّثي الصفحة'; end if;
    perform import_data(payload->'file');
  elsif op='supervisor' and person.id=1 then
    if (target=0 or pin<>'') and pin !~ '^[0-9]{6,32}$' then raise exception 'تحققي من الرقم الخاص'; end if;
    if target=0 then
      insert into accounts(id,name,role,code_hash) values(config.next_admin,nm,'admin',crypt(pin,gen_salt('bf',11)));
      update school set next_admin=next_admin-1 where id=1;
    else
      update accounts set name=nm,code_hash=case when pin='' then code_hash else crypt(pin,gen_salt('bf',11)) end
        where id=target and role='admin';
      if not found then raise exception 'المشرف غير موجود'; end if;
      if pin<>'' then delete from sessions where uid=target; end if;
    end if;
  elsif op='recover' and person.id=1 and pin ~ '^[0-9]{6,32}$' then
    update accounts set code_hash=crypt(pin,gen_salt('bf',11)) where id=target and role<>'admin' and active and code_hash is null;
    if not found then raise exception 'لا يمكن تعيين رقم لهذا الحساب'; end if;
  elsif op='add' and supervisor and payload->>'role' in ('student','teacher') then
    if pin !~ '^[0-9]{6,32}$' then raise exception 'الرقم الخاص من ٦ إلى ٣٢ خانة رقمية'; end if;
    insert into accounts(id,name,role,code_hash) values(config.next_id,nm,payload->>'role',crypt(pin,gen_salt('bf',11)));
    if payload->>'role'='teacher' then insert into circles values(config.next_id);
    else insert into memberships values(config.next_id,teacher); end if;
    update school set next_id=next_id+1 where id=1;
  elsif op='remove' and supervisor then
    if exists(select from memberships where teacher_id=target) then raise exception 'انقلي طلاب الحلقة أولاً'; end if;
    update accounts set active=false where id=target and role<>'admin' and active;
    if not found then raise exception 'الحساب غير متاح'; end if;
    delete from sessions where uid=target;
    delete from memberships where student_id=target;
    delete from circles where teacher_id=target;
  elsif op='transfer' and supervisor then
    update memberships set teacher_id=teacher where student_id=target;
    if not found then raise exception 'الطالب غير موجود'; end if;
  elsif op='rule' and supervisor then
    if target=0 then
      insert into rules values(config.next_id,nm,(payload->>'value')::int);
      update school set next_id=next_id+1 where id=1;
    else
      update rules set name=nm,value=(payload->>'value')::int where id=target;
      if not found then raise exception 'البند غير موجود'; end if;
    end if;
  elsif op='deleteRule' and supervisor then
    delete from rules where id=target;
  elsif op='shop' and supervisor then
    update school set shop_open=(payload->>'open')::boolean where id=1;
  elsif op='gift' and supervisor then
    if image_id is not null and not exists(select from storage.objects where bucket_id='hasiba-gifts' and name=image_id::text||'.jpg')
      then raise exception 'ارفعي صورة الهدية أولاً'; end if;
    if target=0 then
      insert into gifts(id,name,price,stock,photo) values(config.next_id,nm,(payload->>'price')::int,(payload->>'stock')::int,image_id);
      update school set next_id=next_id+1 where id=1;
    else
      update gifts set name=nm,price=(payload->>'price')::int,stock=(payload->>'stock')::int,photo=coalesce(image_id,photo)
        where id=target and active and stock=(payload->>'previousStock')::int;
      if not found then raise exception 'تغيّر المخزون، حدّثي الصفحة'; end if;
    end if;
  elsif op='deleteGift' and supervisor then
    update gifts set active=false where id=target;
  elsif op='lesson' and person.role='teacher' and exists(
    select from memberships where student_id=target and teacher_id=person.id
  ) then
    req:=(payload->>'requestId')::uuid;
    insert into receipts values(person.id,req) on conflict do nothing;
    if not found then return snapshot(person.id); end if;
    select count(*),coalesce(sum(value),0) into selected_count,total_cost from rules r
      where selection @> jsonb_build_array(to_jsonb(r));
    if jsonb_array_length(selection) is distinct from selected_count then raise exception 'راجعي بنود النقاط بعد التحديث'; end if;
    update accounts set task=coalesce(payload->>'task',''),balance=balance+total_cost where id=target;
    if total_cost>0 then insert into points(uid,day,total,items) values(target,today,total_cost,selection); end if;
    if nullif(trim(payload->>'note'),'') is not null then
      insert into recitations(uid,day,note) values(target,today,trim(payload->>'note'));
    end if;
    if payload->>'status' in ('حاضر','غائب') then
      insert into attendance values(target,today,payload->>'status') on conflict(uid,day) do update set status=excluded.status;
    end if;
  elsif op='checkout' and person.role='student' then
    if not config.shop_open then raise exception 'المتجر مغلق حالياً'; end if;
    select count(*),sum(price) into selected_count,total_cost from gifts g
      where active and stock>0 and selection @> jsonb_build_array(jsonb_build_object('id',id,'name',name,'price',price))
      and not exists(select from orders where uid=person.id and gid=g.id);
    if selected_count=0 or selected_count is distinct from jsonb_array_length(selection)
      then raise exception 'تغيّر السعر أو التوفر أو سبق الطلب. راجع السلة'; end if;
    if total_cost>person.balance then raise exception 'رصيدك لا يكفي لهذا الطلب'; end if;
    update accounts set balance=balance-total_cost where id=person.id;
    with purchased as (
      update gifts set stock=stock-1 where active and id in (select (x->>'id')::bigint from jsonb_array_elements(selection) x)
      returning *
    )
    insert into orders(uid,gid,student,gift,day,price,photo)
      select person.id,id,person.name,name,today,price,photo from purchased;
  else raise exception 'العملية غير متاحة لهذا الحساب';
  end if;
  update school set version=version+1 where id=1;
  return snapshot(person.id);
end $$;

revoke all on all tables in schema hasiba from public,anon,authenticated;
revoke all on all functions in schema hasiba from public,anon,authenticated;
revoke all on function public.hasiba_api(jsonb) from public,anon,authenticated;
grant execute on function public.hasiba_api(jsonb) to service_role;
commit;
