-- ============================================================================
-- 0204  Each month-end pack issued is kept, and a choice of reports can be named
--
-- 3.0.48 built the month-end pack and handed it to the browser; nothing stayed
-- behind. 3.0.49 keeps every pack issued, so last March's pack can be found
-- again exactly as it went out, and lets a company name the sets of reports it
-- issues ("Board pack", "Bank covenant pack").
--
-- 1. Saved Reports gains the source 'month_end_pack'. The PDF is kept in the
--    same private bucket (0101), in this company's own folder (0135), with its
--    SHA-256, and opens in the same viewer. Only issuing a pack writes that
--    source: acc_register_saved_report refuses it, so an upload cannot pass a
--    file off as an issued pack.
-- 2. acc_month_end_pack: a named set of reports. Exported with the company;
--    archived rather than deleted, so a name an issue carried stays readable.
-- 3. acc_month_end_pack_issue: one row per pack issued — the month, the
--    reports, the pages, the ties as the cover printed them, and who issued it
--    and when. It keeps the pack's name as it was, and the named pack's id
--    without a foreign key: a pack renamed or archived later does not rewrite
--    what was issued under it, and a restore that clears the named packs never
--    reaches these rows. Not exported, like the saved report it points at: a
--    row without its file is not a pack.
-- 4. acc_issue_month_end_pack writes the saved report and the issue together,
--    after the PDF has been uploaded. Every write here needs
--    documents.manage; reading needs documents.read, as for saved reports.
--
-- Nothing here posts. Additive except for the source check, which widens.
-- ============================================================================
set search_path = public;

-- ----------------------------------------------------------------------------
-- 1. The new source.
-- ----------------------------------------------------------------------------
alter table acc_saved_report drop constraint if exists acc_saved_report_source_check;
alter table acc_saved_report add constraint acc_saved_report_source_check
  check (source in ('quickbooks', 'wave', 'bank', 'spreadsheet', 'other', 'month_end_pack'));

-- As 0135 left it, and it refuses the pack's source: only issuing writes that.
create or replace function acc_register_saved_report(
  p_title        text,
  p_source       text,
  p_period_start date,
  p_period_end   date,
  p_notes        text,
  p_file_name    text,
  p_storage_path text,
  p_mime_type    text,
  p_size_bytes   int,
  p_sha256       text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if not acc_has_permission('documents.manage') then
    raise exception 'Not authorized to save a report';
  end if;
  if p_source = 'month_end_pack' then
    raise exception 'A month-end pack is kept when it is issued, from Reports › Month-end pack';
  end if;
  if not acc_saved_report_path_is_ours(p_storage_path) then
    raise exception 'A report must be saved in this company''s own folder';
  end if;

  if exists (select 1 from acc_saved_report
              where sha256 = p_sha256 and status = 'active') then
    raise exception 'This report is already saved (%)',
      (select title from acc_saved_report
        where sha256 = p_sha256 and status = 'active' limit 1);
  end if;

  insert into acc_saved_report (
    title, source, period_start, period_end, notes,
    file_name, storage_path, mime_type, size_bytes, sha256, uploaded_by
  ) values (
    btrim(p_title), p_source, p_period_start, p_period_end,
    nullif(btrim(coalesce(p_notes, '')), ''),
    btrim(p_file_name), p_storage_path, p_mime_type, p_size_bytes, p_sha256, auth.uid()
  )
  returning id into v_id;

  return v_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. Named packs.
-- ----------------------------------------------------------------------------
create table if not exists acc_month_end_pack (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(btrim(name)) between 1 and 80),
  reports     text[] not null check (cardinality(reports) between 1 and 20),
  status      text not null default 'active' check (status in ('active', 'archived')),
  created_by  uuid references auth.users (id),
  created_at  timestamptz not null default now(),
  updated_by  uuid references auth.users (id),
  updated_at  timestamptz not null default now(),
  archived_by uuid references auth.users (id),
  archived_at timestamptz
);

-- Two live packs cannot share a name, whatever its case or spacing.
create unique index if not exists acc_month_end_pack_name_idx
  on acc_month_end_pack (lower(btrim(name))) where status = 'active';

drop trigger if exists acc_month_end_pack_actor_stamp on acc_month_end_pack;
create trigger acc_month_end_pack_actor_stamp
  before insert or update on acc_month_end_pack
  for each row execute function acc_stamp_actor();

drop trigger if exists acc_month_end_pack_atomic_audit on acc_month_end_pack;
create trigger acc_month_end_pack_atomic_audit
  after insert or update on acc_month_end_pack
  for each row execute function acc_audit_row_change();

alter table acc_month_end_pack enable row level security;

drop policy if exists acc_month_end_pack_sel on acc_month_end_pack;
create policy acc_month_end_pack_sel on acc_month_end_pack
  for select using (acc_has_permission('documents.read'));

revoke all on table acc_month_end_pack from public, anon;
grant select on table acc_month_end_pack to authenticated;
grant all    on table acc_month_end_pack to service_role;

-- ----------------------------------------------------------------------------
-- 3. Issued packs.
-- ----------------------------------------------------------------------------
create table if not exists acc_month_end_pack_issue (
  id              uuid primary key default gen_random_uuid(),
  saved_report_id uuid not null unique references acc_saved_report (id),
  pack_id         uuid,
  pack_name       text check (pack_name is null or length(btrim(pack_name)) between 1 and 80),
  period_start    date not null check (extract(day from period_start) = 1),
  period_end      date not null,
  reports         text[] not null check (cardinality(reports) between 1 and 20),
  page_count      int not null check (page_count > 0),
  checks          jsonb not null default '[]'::jsonb check (jsonb_typeof(checks) = 'array'),
  missing         text[] not null default '{}',
  issued_by       uuid references auth.users (id),
  issued_at       timestamptz not null default now(),
  check (period_end >= period_start)
);

create index if not exists acc_month_end_pack_issue_listing_idx
  on acc_month_end_pack_issue (issued_at desc);

drop trigger if exists acc_month_end_pack_issue_atomic_audit on acc_month_end_pack_issue;
create trigger acc_month_end_pack_issue_atomic_audit
  after insert on acc_month_end_pack_issue
  for each row execute function acc_audit_row_change('issue');

alter table acc_month_end_pack_issue enable row level security;

drop policy if exists acc_month_end_pack_issue_sel on acc_month_end_pack_issue;
create policy acc_month_end_pack_issue_sel on acc_month_end_pack_issue
  for select using (acc_has_permission('documents.read'));

revoke all on table acc_month_end_pack_issue from public, anon;
grant select on table acc_month_end_pack_issue to authenticated;
grant all    on table acc_month_end_pack_issue to service_role;

-- ----------------------------------------------------------------------------
-- 4. Writing.
-- ----------------------------------------------------------------------------

/**
 * Name a set of reports, or rename one and change its reports (p_id given).
 * The reports are the pack's own keys, which the application checks against
 * its catalog; here only their shape is held.
 */
create or replace function acc_save_month_end_pack(p_id uuid, p_name text, p_reports text[])
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id   uuid;
  v_name text := btrim(coalesce(p_name, ''));
  v_key  text;
begin
  if not acc_has_permission('documents.manage') then
    raise exception 'Not authorized to name a month-end pack';
  end if;
  if length(v_name) = 0 or length(v_name) > 80 then
    raise exception 'Give the pack a name of 80 characters or fewer';
  end if;
  if coalesce(cardinality(p_reports), 0) = 0 or cardinality(p_reports) > 20 then
    raise exception 'A pack holds between one and twenty reports';
  end if;
  foreach v_key in array p_reports loop
    if v_key is null or v_key !~ '^[a-z][a-z-]{1,40}$' then
      raise exception 'That is not a report a pack can hold';
    end if;
  end loop;

  begin
    if p_id is null then
      insert into acc_month_end_pack (name, reports) values (v_name, p_reports)
      returning id into v_id;
    else
      update acc_month_end_pack set name = v_name, reports = p_reports
       where id = p_id and status = 'active'
      returning id into v_id;
      if v_id is null then
        raise exception 'That pack is not here any more';
      end if;
    end if;
  exception when unique_violation then
    raise exception 'There is already a pack named "%"', v_name;
  end;
  return v_id;
end;
$$;

/** Retire a named pack. The packs issued under it keep its name. */
create or replace function acc_archive_month_end_pack(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not acc_has_permission('documents.manage') then
    raise exception 'Not authorized to remove a month-end pack';
  end if;
  update acc_month_end_pack
     set status = 'archived', archived_by = auth.uid(), archived_at = now()
   where id = p_id and status = 'active';
  if not found then
    raise exception 'That pack is not here any more';
  end if;
end;
$$;

/**
 * Keep an issued pack: its PDF, already uploaded to this company's folder, as
 * a saved report, and the issue beside it, in one transaction. The pack's
 * name is read here from p_pack_id, never taken from the caller.
 */
create or replace function acc_issue_month_end_pack(
  p_title        text,
  p_period_start date,
  p_period_end   date,
  p_file_name    text,
  p_storage_path text,
  p_size_bytes   int,
  p_sha256       text,
  p_pack_id      uuid,
  p_reports      text[],
  p_page_count   int,
  p_checks       jsonb,
  p_missing      text[]
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_report uuid;
  v_issue  uuid;
  v_name   text;
begin
  if not acc_has_permission('documents.manage') then
    raise exception 'Not authorized to issue a month-end pack';
  end if;
  if not acc_saved_report_path_is_ours(p_storage_path) then
    raise exception 'A month-end pack must be kept in this company''s own folder';
  end if;
  if p_pack_id is not null then
    select name into v_name from acc_month_end_pack where id = p_pack_id and status = 'active';
    if v_name is null then
      raise exception 'That named pack is not here any more';
    end if;
  end if;

  insert into acc_saved_report (
    title, source, period_start, period_end, notes,
    file_name, storage_path, mime_type, size_bytes, sha256, uploaded_by
  ) values (
    left(btrim(p_title), 200), 'month_end_pack', p_period_start, p_period_end,
    'Issued from Reports › Month-end pack.',
    btrim(p_file_name), p_storage_path, 'application/pdf', p_size_bytes, p_sha256, auth.uid()
  )
  returning id into v_report;

  insert into acc_month_end_pack_issue (
    saved_report_id, pack_id, pack_name, period_start, period_end,
    reports, page_count, checks, missing, issued_by
  ) values (
    v_report, p_pack_id, v_name, p_period_start, p_period_end,
    p_reports, p_page_count, coalesce(p_checks, '[]'::jsonb), coalesce(p_missing, '{}'), auth.uid()
  )
  returning id into v_issue;

  return jsonb_build_object('issue_id', v_issue, 'saved_report_id', v_report);
end;
$$;

revoke all on function acc_save_month_end_pack(uuid, text, text[]) from public, anon;
grant execute on function acc_save_month_end_pack(uuid, text, text[]) to authenticated, service_role;

revoke all on function acc_archive_month_end_pack(uuid) from public, anon;
grant execute on function acc_archive_month_end_pack(uuid) to authenticated, service_role;

revoke all on function acc_issue_month_end_pack(text, date, date, text, text, int, text, uuid, text[], int, jsonb, text[])
  from public, anon;
grant execute on function acc_issue_month_end_pack(text, date, date, text, text, int, text, uuid, text[], int, jsonb, text[])
  to authenticated, service_role;
