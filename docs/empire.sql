-- Apply to a Supabase project with email sign-in enabled. No service key in the client.
begin;

create table if not exists public.empire_profiles (
  player uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (nickname ~ '^[A-Za-z0-9][A-Za-z0-9 _-]{1,15}$'),
  campaign jsonb,
  revision int not null default 0
);
create table if not exists public.empire_runs (
  player uuid not null references public.empire_profiles(player) on delete cascade,
  day date not null,
  town int not null check (town between 0 and 19),
  moves int not null check (moves between 1 and 18),
  revenue int not null,
  costs int not null,
  primary key(player,day)
);
alter table public.empire_profiles enable row level security;
alter table public.empire_runs enable row level security;
revoke all on public.empire_profiles, public.empire_runs from public, anon, authenticated;
create index if not exists empire_runs_day_town on public.empire_runs(day,town);

create or replace function public.empire_profile(p_name text default null, p_save jsonb default null, p_revision int default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid := auth.uid();
  stored public.empire_profiles%rowtype;
begin
  if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Sign in with email first'; end if;
  if p_name is not null then
    insert into public.empire_profiles(player,nickname) values(uid,p_name)
      on conflict(player) do nothing;
  end if;
  if p_save is not null then
    if jsonb_typeof(p_save) <> 'object' or octet_length(p_save::text)>200000 then raise exception 'Invalid campaign backup'; end if;
    update public.empire_profiles set campaign=p_save,revision=revision+1
      where player=uid and revision=p_revision;
    if not found then raise exception 'Backup was changed on another device' using errcode='40001'; end if;
  end if;
  select * into stored from public.empire_profiles where player=uid;
  return jsonb_build_object('nickname',stored.nickname,'campaign',stored.campaign,'revision',stored.revision);
end;
$$;

create or replace function public.empire_submit(p_day date, p_moves text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid := auth.uid();
  ordinal int := p_day - date '2026-01-01';
  seed int := ((ordinal*5)%8+8)%8;
  town_id int := ((ordinal*7)%20+20)%20;
  lawn text := '..#...' || '......' || '......' || '...#..' || '#....#' || '#.##.#';
  board text := repeat('.',36);
  initial int;
  x int; y int; temp int; tile int; pos int; nx int; ny int; dx int; dy int;
  cut bigint;
  stripes int;
  cost int;
  best_moves int;
  best_profit int;
  direction text;
begin
  if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
    or not exists(select 1 from public.empire_profiles where player=uid) then raise exception 'Create a ranked profile first'; end if;
  if p_day is distinct from (now() at time zone 'UTC')::date then raise exception 'Daily Dispatch expired'; end if;
  if p_moves is null or p_moves !~ '^[LRUD]{1,18}$' then raise exception 'Invalid moves'; end if;
  for i in 0..35 loop
    x:=i%6; y:=i/6;
    for t in 1..(seed%4) loop temp:=x; x:=5-y; y:=temp; end loop;
    if seed>=4 then x:=5-x; end if;
    tile:=y*6+x;
    board:=overlay(board placing substr(lawn,i+1,1) from tile+1 for 1);
    if i=0 then initial:=tile; end if;
  end loop;
  pos:=initial; cut:=1::bigint<<pos;
  stripes:=length(p_moves);
  for i in 1..stripes loop
    if bit_count(cut::bit(36))=28 then raise exception 'Moves after finish'; end if;
    direction:=substr(p_moves,i,1);
    dx:=case direction when 'L' then -1 when 'R' then 1 else 0 end;
    dy:=case direction when 'U' then -1 when 'D' then 1 else 0 end;
    x:=pos%6; y:=pos/6;
    loop
      nx:=x+dx; ny:=y+dy;
      exit when nx<0 or nx>5 or ny<0 or ny>5 or substr(board,ny*6+nx+1,1)<>'.';
      x:=nx; y:=ny; cut:=cut | (1::bigint<<(y*6+x));
    end loop;
    if pos=y*6+x then raise exception 'Blocked move'; end if;
    pos:=y*6+x;
  end loop;
  if bit_count(cut::bit(36))<>28 then raise exception 'Grove not cleared'; end if;
  cost:=37+3*greatest(0,stripes-16);
  insert into public.empire_runs as r(player,day,town,moves,revenue,costs)
    values(uid,p_day,town_id,stripes,155,cost)
    on conflict(player,day) do update set moves=excluded.moves,costs=excluded.costs where excluded.moves<r.moves;
  select moves,revenue-costs into best_moves,best_profit from public.empire_runs where player=uid and day=p_day;
  return jsonb_build_object('moves',best_moves,'profit',best_profit,'score',1000+(24-best_moves)*50);
end;
$$;

create or replace function public.empire_rankings(p_metric text, p_town int default null)
returns table(nickname text,jobs bigint,profit bigint,margin numeric,score int)
language sql stable security definer set search_path='' as $$
  select p.nickname,count(*),sum(r.revenue-r.costs),round(100.0*sum(r.revenue-r.costs)/sum(r.revenue),2),
    max(1000+(24-r.moves)*50)
  from public.empire_runs r join public.empire_profiles p on p.player=r.player
  where p_metric in ('lifetime','weekly','margin','dispatch','daily','town')
    and (p_metric <> 'weekly' or r.day>=date_trunc('week',now() at time zone 'UTC')::date)
    and (p_metric <> 'daily' or r.day=(now() at time zone 'UTC')::date)
    and (p_metric <> 'town' or r.town=p_town)
  group by p.player,p.nickname
  order by case when p_metric='margin' then 1.0*sum(r.revenue-r.costs)/sum(r.revenue)
    when p_metric in ('dispatch','daily') then max(1000+(24-r.moves)*50)
    else sum(r.revenue-r.costs) end desc, p.nickname, p.player
  limit 20;
$$;

revoke all on function public.empire_profile(text,jsonb,int),public.empire_submit(date,text),public.empire_rankings(text,int)
  from public, anon, authenticated;
grant execute on function public.empire_profile(text,jsonb,int),public.empire_submit(date,text) to authenticated;
grant execute on function public.empire_rankings(text,int) to anon, authenticated;
commit;
