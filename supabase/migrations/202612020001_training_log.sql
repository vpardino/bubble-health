-- Aggregate rows preserve historical snapshots and make an offline edit one atomic CAS.
create sequence public.training_change_sequence;
revoke all on public.training_change_sequence from public, anon, authenticated;
create table public.training_records (
  owner uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('profile','plan','session','exercise','favorite','measurement')),
  id uuid not null,
  change_no bigint not null default nextval('public.training_change_sequence'),
  body jsonb,
  version bigint not null check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key(owner,kind,id),
  unique(owner,change_no),
  check(kind <> 'profile' or owner=id),
  check(body is null or jsonb_typeof(body)='object'),
  check(body is null or kind='profile' or (body ? 'id' and (body->>'id')::uuid=id))
);
create index training_by_update on public.training_records(owner, updated_at);
create table public.change_receipts (
  owner uuid not null references auth.users(id) on delete cascade,
  op uuid not null, reply jsonb not null, primary key(owner,op)
);
alter table public.training_records enable row level security;
alter table public.change_receipts enable row level security;
create policy own_log on public.training_records for select to authenticated using(owner=(select auth.uid()));
revoke all on public.training_records, public.change_receipts from public, anon, authenticated;
grant select on public.training_records to authenticated;

create table public.muscle_groups (name text primary key);
create table public.shared_exercises (
  id uuid primary key,name text not null unique,muscle text not null references public.muscle_groups,
  equipment text not null,load text not null check(load in ('weighted','bodyweight','assisted')),instructions text not null
);
create table public.workout_templates (name text primary key, days jsonb not null check(jsonb_typeof(days)='array'));
create table public.workout_template_exercises (
 template text references public.workout_templates(name) on delete cascade,day_index integer not null check(day_index>=0),
 position integer not null check(position>=0), exercise_id uuid not null references public.shared_exercises,
 primary key(template,day_index,position)
);
do $$ declare t text; begin
 foreach t in array array['muscle_groups','shared_exercises','workout_templates','workout_template_exercises'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('create policy read_catalog on public.%I for select to authenticated using(true)',t);
 execute format('revoke all on public.%I from public, anon, authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 end loop;
end $$;

-- Inspectable read models inherit RLS and ownership from their parent aggregate.
create view public.profiles with(security_invoker=true) as select owner,id,body,version from public.training_records where kind='profile' and body is not null;
create view public.user_settings with(security_invoker=true) as select owner,body->>'unit' as unit,body->>'theme' as theme,(body->>'rest')::int as rest_seconds from public.profiles;
create view public.exercises with(security_invoker=true) as select null::uuid as owner,id,to_jsonb(e) as body from public.shared_exercises e union all select owner,id,body from public.training_records where kind='exercise' and body is not null;
create view public.exercise_muscles with(security_invoker=true) as select owner,id as exercise_id,body->>'muscle' as muscle from public.exercises;
create view public.exercise_favorites with(security_invoker=true) as select owner,id as exercise_id from public.training_records where kind='favorite' and body is not null and coalesce((body->>'enabled')::boolean,true);
create view public.workout_plans with(security_invoker=true) as select owner,id,body,version from public.training_records where kind='plan' and body is not null;
create view public.workout_plan_exercises with(security_invoker=true) as select owner,id as plan_id,t.ordinality as position,t.value as target from public.workout_plans cross join lateral jsonb_array_elements(body->'items') with ordinality t;
create view public.workout_plan_schedule with(security_invoker=true) as select owner,id as plan_id,d.value::int as weekday from public.workout_plans cross join lateral jsonb_array_elements_text(body->'days') d;
create view public.workout_sessions with(security_invoker=true) as select owner,id,body,version from public.training_records where kind='session' and body is not null;
create view public.workout_session_exercises with(security_invoker=true) as select owner,id as session_id,t.ordinality as position,t.value as block from public.workout_sessions cross join lateral jsonb_array_elements(body->'blocks') with ordinality t;
create view public.workout_sets with(security_invoker=true) as select owner,session_id,(block->>'id')::uuid as block_id,t.ordinality as position,t.value as set_data from public.workout_session_exercises cross join lateral jsonb_array_elements(block->'sets') with ordinality t;
create view public.body_measurements with(security_invoker=true) as select owner,id,(body->>'at')::timestamptz as measured_at,(body->>'kg')::numeric as kg from public.training_records where kind='measurement' and body is not null;

create schema if not exists bubble_private;
revoke all on schema bubble_private from public, anon, authenticated;
create function bubble_private.valid_number(v jsonb, low numeric, high numeric, integral boolean default false) returns boolean
language sql immutable as $$ select case when jsonb_typeof(v)='number' then (v::numeric between low and high) and (not integral or trunc(v::numeric)=v::numeric) else false end $$;
create function bubble_private.valid_exercise(e jsonb) returns boolean language sql immutable as $$
 select coalesce(jsonb_typeof(e)='object' and (e->>'id')::uuid is not null and length(trim(e->>'name')) between 1 and 100
 and length(trim(e->>'muscle')) between 1 and 100 and length(trim(e->>'equipment')) between 1 and 100
 and length(trim(e->>'instructions')) between 1 and 1200 and e->>'load' in ('weighted','bodyweight','assisted'),false)
$$;
create function bubble_private.valid_record(k text,b jsonb) returns boolean language plpgsql set search_path='' as $$
declare e jsonb; s jsonb; completed int:=0;
begin
 if b is null then return true; end if;
 if jsonb_typeof(b)<>'object' or octet_length(b::text)>3000000 then return false;end if;
 if k='favorite' then return (b->>'id')::uuid is not null and (not (b ? 'enabled') or jsonb_typeof(b->'enabled')='boolean');
 elsif k='measurement' then return (b->>'at')::timestamptz is not null and bubble_private.valid_number(b->'kg',0.000001,650);
 elsif k='exercise' then return bubble_private.valid_exercise(b);
 end if;
 if coalesce(length(trim(b->>'name')),0) not between 1 and 100 then return false;end if;
 if k='profile' then return b->>'unit' in ('kg','lb') and b->>'theme' in ('dark','light','system')
 and b->>'goal' in ('Build strength','Build muscle','Stay active','Improve endurance') and b->>'experience' in ('Beginner','Intermediate','Advanced')
 and bubble_private.valid_number(b->'weekly',1,14,true) and bubble_private.valid_number(b->'rest',0,1800,true)
 and (b->'age'='null' or bubble_private.valid_number(b->'age',1,125,true))
 and (b->'height'='null' or bubble_private.valid_number(b->'height',0.000001,300))
 and (b->'target'='null' or bubble_private.valid_number(b->'target',0.000001,650))
 and (b->'current'='null' or bubble_private.valid_number(b->'current',0.000001,650));
 elsif k='plan' then
 if jsonb_typeof(b->'days') is distinct from 'array' or jsonb_typeof(b->'items') is distinct from 'array' then return false;end if;
 if jsonb_array_length(b->'days')>7 or jsonb_array_length(b->'items') not between 1 and 80 then return false;end if;
 for e in select value from jsonb_array_elements(b->'days') loop if not bubble_private.valid_number(e,0,6,true) then return false;end if;end loop;
 for e in select value from jsonb_array_elements(b->'items') loop
 if not (bubble_private.valid_exercise(e->'exercise') and bubble_private.valid_number(e->'sets',1,40,true) and bubble_private.valid_number(e->'reps',1,999,true)
 and bubble_private.valid_number(e->'rest',0,1800,true) and (e->'kg'='null' or bubble_private.valid_number(e->'kg',0,10000))) is true then return false;end if;end loop;return true;
 elsif k='session' then
 if not (b ?& array['start','end','notes','restEnd','planId','blocks']) or jsonb_typeof(b->'notes') <> 'string' or length(b->>'notes')>3000 then return false;end if;
 if b->'restEnd'<>'null' or (b->'planId'<>'null' and (b->>'planId')::uuid is null) then return false;end if;
 if b ? 'pausedAt' and b->'pausedAt'<>'null' then return false;end if;
 if b ? 'pausedMs' and not bubble_private.valid_number(b->'pausedMs',0,99999999999999) then return false;end if;
 if (b->>'end')::timestamptz is null or (b->>'start')::timestamptz is null or (b->>'end')::timestamptz < (b->>'start')::timestamptz or jsonb_typeof(b->'blocks') is distinct from 'array' or jsonb_array_length(b->'blocks')>80 then return false;end if;
 for e in select value from jsonb_array_elements(b->'blocks') loop
 if not (e ?& array['id','exercise','sets','previous','notes','rest']) or jsonb_typeof(e->'previous') is distinct from 'array'
 or jsonb_typeof(e->'notes') is distinct from 'string' or length(e->>'notes')>3000 or not bubble_private.valid_number(e->'rest',0,1800,true) then return false;end if;
 for s in select value from jsonb_array_elements(e->'previous') loop
 if (s->>'id')::uuid is null or jsonb_typeof(s->'done') is distinct from 'boolean' or coalesce(s->>'kind','') not in ('warm-up','working','drop','failure')
 or not (s->'kg'='null' or bubble_private.valid_number(s->'kg',0,10000)) is true or not (s->'reps'='null' or bubble_private.valid_number(s->'reps',0,999,true)) is true then return false;end if;
 end loop;
 if not bubble_private.valid_exercise(e->'exercise') or (e->>'id')::uuid is null or jsonb_typeof(e->'sets') is distinct from 'array' or jsonb_array_length(e->'sets')>100 then return false;end if;
 for s in select value from jsonb_array_elements(e->'sets') loop
 if (s->>'id')::uuid is null or jsonb_typeof(s->'done') is distinct from 'boolean' or coalesce(s->>'kind','') not in ('warm-up','working','drop','failure') then return false;end if;
 if not (s->'kg'='null' or bubble_private.valid_number(s->'kg',0,10000)) is true or not (s->'reps'='null' or bubble_private.valid_number(s->'reps',0,999,true)) is true then return false;end if;
 if (s->>'done')::boolean then
 if not bubble_private.valid_number(s->'reps',1,999,true) or (e->'exercise'->>'load'<>'bodyweight' and not bubble_private.valid_number(s->'kg',0,10000)) then return false;end if;completed:=completed+1; end if;
 end loop; end loop;return completed>0;
 end if;return false;
end $$;

create function public.apply_change(p_owner uuid,p_op uuid,p_kind text,p_id uuid,p_expected bigint,p_body jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();prior public.training_records%rowtype;response jsonb;payload jsonb;
begin
 if uid is null or uid is distinct from p_owner then raise exception 'Access denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select reply into response from public.change_receipts where owner=uid and op=p_op;
 if found then return response;end if;
 if p_expected is null or p_expected<0 or not coalesce(bubble_private.valid_record(p_kind,p_body),false) then raise exception 'Invalid training record' using errcode='22023';end if;
 select * into prior from public.training_records where owner=uid and kind=p_kind and id=p_id;
 if coalesce(prior.version,0)<>p_expected or (prior.version is not null and prior.body is null and p_body is not null) then
 if prior.version is null then raise exception 'Missing base record' using errcode='22023';end if;
 return jsonb_build_object('conflict',true,'row',jsonb_build_object('kind',prior.kind,'id',prior.id,'version',prior.version,'body',prior.body));end if;
 insert into public.training_records(owner,kind,id,body,version) values(uid,p_kind,p_id,p_body,p_expected+1)
 on conflict(owner,kind,id) do update set body=excluded.body,version=excluded.version,updated_at=now(),change_no=excluded.change_no;
 payload:=jsonb_build_object('kind',p_kind,'id',p_id,'body',p_body,'version',p_expected+1);
 response:=jsonb_build_object('conflict',false,'row',payload);
 insert into public.change_receipts values(uid,p_op,response);
 return response;
end $$;
create function public.delete_my_account() returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
 if uid is null then raise exception 'Authentication required' using errcode='42501';end if;
 if not exists(select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) as entry
 where entry->>'method'='password' and to_timestamp((entry->>'timestamp')::double precision) between now()-interval '5 minutes' and now()+interval '30 seconds')
 then raise exception 'Reauthenticate before deleting this account' using errcode='42501';end if;
 delete from auth.users where id=uid;
end $$;
revoke all on function public.apply_change(uuid,uuid,text,uuid,bigint,jsonb),public.delete_my_account() from public,anon;
grant execute on function public.apply_change(uuid,uuid,text,uuid,bigint,jsonb),public.delete_my_account() to authenticated;
do $$ declare v text; begin foreach v in array array['profiles','user_settings','exercises','exercise_muscles','exercise_favorites','workout_plans','workout_plan_exercises','workout_plan_schedule','workout_sessions','workout_session_exercises','workout_sets','body_measurements'] loop
 execute format('revoke all on public.%I from public, anon, authenticated',v);execute format('grant select on public.%I to authenticated',v);end loop;end $$;
