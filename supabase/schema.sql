-- Tankwise: database structure snapshot, taken Dec 14, 2026 from the Supabase project "My Apps".
-- Structure only: no data and no secret values. Run on a new, empty Supabase project.

set check_function_bodies = off;

create extension if not exists pg_cron;

create extension if not exists pg_net;

create extension if not exists pg_stat_statements;

create extension if not exists pgcrypto;

create extension if not exists supabase_vault;

create extension if not exists "uuid-ossp";

create table public.aq_attachments (
  id uuid not null,
  user_id uuid not null,
  tank_id uuid not null,
  day date not null,
  log_id uuid,
  event_id uuid,
  equipment_id uuid,
  level integer,
  path text not null,
  caption text,
  created_at timestamp with time zone not null
);

create table public.aq_badges (
  id uuid not null,
  user_id uuid not null,
  badge_key text not null,
  earned_at timestamp with time zone not null
);

create table public.aq_day_notes (
  id uuid not null,
  user_id uuid not null,
  tank_id uuid not null,
  day date not null,
  notes text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.aq_equipment (
  id uuid not null,
  user_id uuid not null,
  tank_id uuid not null,
  kind text not null,
  name text not null,
  brand text,
  model text,
  installed_on date,
  notes text,
  is_active boolean not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  trays integer,
  has_coarse boolean not null
);

create table public.aq_events (
  id uuid not null,
  user_id uuid not null,
  tank_id uuid not null,
  kind text not null,
  happened_at timestamp with time zone not null,
  title text not null,
  detail text,
  qty integer,
  livestock_id uuid,
  data jsonb not null,
  created_at timestamp with time zone not null
);

create table public.aq_filter_media (
  id uuid not null,
  user_id uuid not null,
  equipment_id uuid not null,
  level integer not null,
  name text not null,
  media_type text,
  installed_on date,
  replace_every_days integer,
  notes text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  removed_on date
);

create table public.aq_livestock (
  id uuid not null,
  user_id uuid not null,
  tank_id uuid not null,
  kind text not null,
  name text not null,
  species text,
  quantity integer not null,
  added_on date,
  age_note text,
  behaviour text,
  health_issues text,
  notes text,
  is_active boolean not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.aq_media_changes (
  id uuid not null,
  user_id uuid not null,
  equipment_id uuid not null,
  level integer not null,
  log_id uuid,
  changed_on date not null,
  action text not null,
  media_name text,
  media_type text,
  note text,
  created_at timestamp with time zone not null
);

create table public.aq_photos (
  id uuid not null,
  user_id uuid not null,
  livestock_id uuid not null,
  path text not null,
  caption text,
  taken_on date not null,
  is_cover boolean not null,
  created_at timestamp with time zone not null
);

create table public.aq_private (
  key text not null,
  value text not null
);

create table public.aq_push_subs (
  id uuid not null,
  user_id uuid not null,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  label text,
  created_at timestamp with time zone not null
);

create table public.aq_reminders (
  id uuid not null,
  user_id uuid not null,
  task_id uuid,
  fire_at timestamp with time zone not null,
  title text not null,
  body text not null,
  url text,
  sent_at timestamp with time zone,
  created_at timestamp with time zone not null
);

create table public.aq_settings (
  user_id uuid not null,
  units jsonb not null,
  active_tank_id uuid,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  cat_colors jsonb,
  ha_webhook_url text,
  remind_time text not null
);

create table public.aq_species_edits (
  id uuid not null,
  user_id uuid not null,
  species_id text not null,
  data jsonb not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.aq_strip_params (
  id uuid not null,
  user_id uuid not null,
  strip_type_id uuid not null,
  name text not null,
  unit text,
  sort_order integer not null,
  swatches jsonb not null,
  ideal_min numeric,
  ideal_max numeric,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.aq_strip_types (
  id uuid not null,
  user_id uuid not null,
  name text not null,
  brand text,
  notes text,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null
);

create table public.aq_tanks (
  id uuid not null,
  user_id uuid not null,
  name text not null,
  water_type text not null,
  volume_l numeric,
  length_cm numeric,
  width_cm numeric,
  height_cm numeric,
  setup_date date,
  substrate text,
  target_temp_c numeric,
  notes text,
  photo_path text,
  is_active boolean not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  tank_type text,
  tank_brand text,
  stand_type text,
  stand_brand text,
  stand_notes text,
  ended_on date,
  archived boolean not null
);

create table public.aq_task_logs (
  id uuid not null,
  user_id uuid not null,
  tank_id uuid not null,
  task_id uuid,
  task_name text not null,
  category text not null,
  done_at timestamp with time zone not null,
  amount_pct numeric,
  notes text,
  created_at timestamp with time zone not null
);

create table public.aq_tasks (
  id uuid not null,
  user_id uuid not null,
  tank_id uuid not null,
  name text not null,
  category text not null,
  schedule_type text not null,
  interval_days integer,
  repeat_every integer not null,
  repeat_unit text,
  weekdays integer[],
  anchor_date date,
  time_of_day time without time zone,
  remind boolean not null,
  notes text,
  is_active boolean not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  equipment_id uuid
);

create table public.aq_test_values (
  id uuid not null,
  user_id uuid not null,
  test_id uuid not null,
  param_id uuid,
  param_name text not null,
  unit text,
  value numeric not null,
  rgb jsonb,
  created_at timestamp with time zone not null
);

create table public.aq_tests (
  id uuid not null,
  user_id uuid not null,
  tank_id uuid not null,
  strip_type_id uuid,
  tested_at timestamp with time zone not null,
  notes text,
  created_at timestamp with time zone not null
);

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.aq_touch_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$
;

alter table public.aq_attachments alter column created_at set default now();

alter table public.aq_attachments alter column id set default gen_random_uuid();

alter table public.aq_attachments alter column user_id set default auth.uid();

alter table public.aq_badges alter column earned_at set default now();

alter table public.aq_badges alter column id set default gen_random_uuid();

alter table public.aq_badges alter column user_id set default auth.uid();

alter table public.aq_day_notes alter column created_at set default now();

alter table public.aq_day_notes alter column id set default gen_random_uuid();

alter table public.aq_day_notes alter column updated_at set default now();

alter table public.aq_day_notes alter column user_id set default auth.uid();

alter table public.aq_equipment alter column created_at set default now();

alter table public.aq_equipment alter column has_coarse set default false;

alter table public.aq_equipment alter column id set default gen_random_uuid();

alter table public.aq_equipment alter column is_active set default true;

alter table public.aq_equipment alter column updated_at set default now();

alter table public.aq_equipment alter column user_id set default auth.uid();

alter table public.aq_events alter column created_at set default now();

alter table public.aq_events alter column data set default '{}'::jsonb;

alter table public.aq_events alter column happened_at set default now();

alter table public.aq_events alter column id set default gen_random_uuid();

alter table public.aq_events alter column user_id set default auth.uid();

alter table public.aq_filter_media alter column created_at set default now();

alter table public.aq_filter_media alter column id set default gen_random_uuid();

alter table public.aq_filter_media alter column level set default 1;

alter table public.aq_filter_media alter column updated_at set default now();

alter table public.aq_filter_media alter column user_id set default auth.uid();

alter table public.aq_livestock alter column created_at set default now();

alter table public.aq_livestock alter column id set default gen_random_uuid();

alter table public.aq_livestock alter column is_active set default true;

alter table public.aq_livestock alter column kind set default 'fish'::text;

alter table public.aq_livestock alter column quantity set default 1;

alter table public.aq_livestock alter column updated_at set default now();

alter table public.aq_livestock alter column user_id set default auth.uid();

alter table public.aq_media_changes alter column action set default 'replaced'::text;

alter table public.aq_media_changes alter column changed_on set default CURRENT_DATE;

alter table public.aq_media_changes alter column created_at set default now();

alter table public.aq_media_changes alter column id set default gen_random_uuid();

alter table public.aq_media_changes alter column user_id set default auth.uid();

alter table public.aq_photos alter column created_at set default now();

alter table public.aq_photos alter column id set default gen_random_uuid();

alter table public.aq_photos alter column is_cover set default false;

alter table public.aq_photos alter column taken_on set default CURRENT_DATE;

alter table public.aq_photos alter column user_id set default auth.uid();

alter table public.aq_push_subs alter column created_at set default now();

alter table public.aq_push_subs alter column id set default gen_random_uuid();

alter table public.aq_push_subs alter column user_id set default auth.uid();

alter table public.aq_reminders alter column created_at set default now();

alter table public.aq_reminders alter column id set default gen_random_uuid();

alter table public.aq_reminders alter column user_id set default auth.uid();

alter table public.aq_settings alter column created_at set default now();

alter table public.aq_settings alter column remind_time set default '09:00'::text;

alter table public.aq_settings alter column units set default '{"temp": "f", "length": "in", "volume": "gal"}'::jsonb;

alter table public.aq_settings alter column updated_at set default now();

alter table public.aq_settings alter column user_id set default auth.uid();

alter table public.aq_species_edits alter column created_at set default now();

alter table public.aq_species_edits alter column data set default '{}'::jsonb;

alter table public.aq_species_edits alter column id set default gen_random_uuid();

alter table public.aq_species_edits alter column updated_at set default now();

alter table public.aq_species_edits alter column user_id set default auth.uid();

alter table public.aq_strip_params alter column created_at set default now();

alter table public.aq_strip_params alter column id set default gen_random_uuid();

alter table public.aq_strip_params alter column sort_order set default 0;

alter table public.aq_strip_params alter column swatches set default '[]'::jsonb;

alter table public.aq_strip_params alter column updated_at set default now();

alter table public.aq_strip_params alter column user_id set default auth.uid();

alter table public.aq_strip_types alter column created_at set default now();

alter table public.aq_strip_types alter column id set default gen_random_uuid();

alter table public.aq_strip_types alter column updated_at set default now();

alter table public.aq_strip_types alter column user_id set default auth.uid();

alter table public.aq_tanks alter column archived set default false;

alter table public.aq_tanks alter column created_at set default now();

alter table public.aq_tanks alter column id set default gen_random_uuid();

alter table public.aq_tanks alter column is_active set default true;

alter table public.aq_tanks alter column updated_at set default now();

alter table public.aq_tanks alter column user_id set default auth.uid();

alter table public.aq_tanks alter column water_type set default 'freshwater'::text;

alter table public.aq_task_logs alter column category set default 'care'::text;

alter table public.aq_task_logs alter column created_at set default now();

alter table public.aq_task_logs alter column done_at set default now();

alter table public.aq_task_logs alter column id set default gen_random_uuid();

alter table public.aq_task_logs alter column user_id set default auth.uid();

alter table public.aq_tasks alter column category set default 'care'::text;

alter table public.aq_tasks alter column created_at set default now();

alter table public.aq_tasks alter column id set default gen_random_uuid();

alter table public.aq_tasks alter column is_active set default true;

alter table public.aq_tasks alter column remind set default true;

alter table public.aq_tasks alter column repeat_every set default 1;

alter table public.aq_tasks alter column schedule_type set default 'since_last'::text;

alter table public.aq_tasks alter column updated_at set default now();

alter table public.aq_tasks alter column user_id set default auth.uid();

alter table public.aq_test_values alter column created_at set default now();

alter table public.aq_test_values alter column id set default gen_random_uuid();

alter table public.aq_test_values alter column user_id set default auth.uid();

alter table public.aq_tests alter column created_at set default now();

alter table public.aq_tests alter column id set default gen_random_uuid();

alter table public.aq_tests alter column tested_at set default now();

alter table public.aq_tests alter column user_id set default auth.uid();

alter table public.aq_attachments add constraint aq_attachments_pkey PRIMARY KEY (id);

alter table public.aq_badges add constraint aq_badges_pkey PRIMARY KEY (id);

alter table public.aq_badges add constraint aq_badges_user_id_badge_key_key UNIQUE (user_id, badge_key);

alter table public.aq_day_notes add constraint aq_day_notes_pkey PRIMARY KEY (id);

alter table public.aq_day_notes add constraint aq_day_notes_tank_id_day_key UNIQUE (tank_id, day);

alter table public.aq_equipment add constraint aq_equipment_pkey PRIMARY KEY (id);

alter table public.aq_equipment add constraint aq_equipment_trays_check CHECK (((trays IS NULL) OR ((trays >= 1) AND (trays <= 12))));

alter table public.aq_events add constraint aq_events_pkey PRIMARY KEY (id);

alter table public.aq_filter_media add constraint aq_filter_media_level_check CHECK (((level >= 0) AND (level <= 12)));

alter table public.aq_filter_media add constraint aq_filter_media_pkey PRIMARY KEY (id);

alter table public.aq_filter_media add constraint aq_filter_media_replace_every_days_check CHECK (((replace_every_days IS NULL) OR (replace_every_days > 0)));

alter table public.aq_livestock add constraint aq_livestock_kind_check CHECK ((kind = ANY (ARRAY['fish'::text, 'plant'::text, 'invert'::text, 'other'::text])));

alter table public.aq_livestock add constraint aq_livestock_pkey PRIMARY KEY (id);

alter table public.aq_livestock add constraint aq_livestock_quantity_check CHECK ((quantity >= 0));

alter table public.aq_media_changes add constraint aq_media_changes_pkey PRIMARY KEY (id);

alter table public.aq_photos add constraint aq_photos_pkey PRIMARY KEY (id);

alter table public.aq_private add constraint aq_private_pkey PRIMARY KEY (key);

alter table public.aq_push_subs add constraint aq_push_subs_endpoint_key UNIQUE (endpoint);

alter table public.aq_push_subs add constraint aq_push_subs_pkey PRIMARY KEY (id);

alter table public.aq_reminders add constraint aq_reminders_pkey PRIMARY KEY (id);

alter table public.aq_reminders add constraint aq_reminders_task_id_fire_at_key UNIQUE (task_id, fire_at);

alter table public.aq_settings add constraint aq_settings_pkey PRIMARY KEY (user_id);

alter table public.aq_species_edits add constraint aq_species_edits_pkey PRIMARY KEY (id);

alter table public.aq_species_edits add constraint aq_species_edits_user_id_species_id_key UNIQUE (user_id, species_id);

alter table public.aq_strip_params add constraint aq_strip_params_pkey PRIMARY KEY (id);

alter table public.aq_strip_types add constraint aq_strip_types_pkey PRIMARY KEY (id);

alter table public.aq_tanks add constraint aq_tanks_pkey PRIMARY KEY (id);

alter table public.aq_task_logs add constraint aq_task_logs_category_check CHECK ((category = ANY (ARRAY['water'::text, 'testing'::text, 'filter'::text, 'care'::text])));

alter table public.aq_task_logs add constraint aq_task_logs_pkey PRIMARY KEY (id);

alter table public.aq_tasks add constraint aq_tasks_category_check CHECK ((category = ANY (ARRAY['water'::text, 'testing'::text, 'filter'::text, 'care'::text])));

alter table public.aq_tasks add constraint aq_tasks_interval_days_check CHECK (((interval_days IS NULL) OR (interval_days > 0)));

alter table public.aq_tasks add constraint aq_tasks_pkey PRIMARY KEY (id);

alter table public.aq_tasks add constraint aq_tasks_repeat_every_check CHECK ((repeat_every > 0));

alter table public.aq_tasks add constraint aq_tasks_repeat_unit_check CHECK (((repeat_unit IS NULL) OR (repeat_unit = ANY (ARRAY['day'::text, 'week'::text, 'month'::text]))));

alter table public.aq_tasks add constraint aq_tasks_schedule_type_check CHECK ((schedule_type = ANY (ARRAY['since_last'::text, 'repeat'::text, 'none'::text])));

alter table public.aq_test_values add constraint aq_test_values_pkey PRIMARY KEY (id);

alter table public.aq_tests add constraint aq_tests_pkey PRIMARY KEY (id);

alter table public.aq_attachments add constraint aq_attachments_equipment_id_fkey FOREIGN KEY (equipment_id) REFERENCES aq_equipment(id) ON DELETE CASCADE;

alter table public.aq_attachments add constraint aq_attachments_event_id_fkey FOREIGN KEY (event_id) REFERENCES aq_events(id) ON DELETE CASCADE;

alter table public.aq_attachments add constraint aq_attachments_log_id_fkey FOREIGN KEY (log_id) REFERENCES aq_task_logs(id) ON DELETE CASCADE;

alter table public.aq_attachments add constraint aq_attachments_tank_id_fkey FOREIGN KEY (tank_id) REFERENCES aq_tanks(id) ON DELETE CASCADE;

alter table public.aq_attachments add constraint aq_attachments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_badges add constraint aq_badges_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_day_notes add constraint aq_day_notes_tank_id_fkey FOREIGN KEY (tank_id) REFERENCES aq_tanks(id) ON DELETE CASCADE;

alter table public.aq_day_notes add constraint aq_day_notes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_equipment add constraint aq_equipment_tank_id_fkey FOREIGN KEY (tank_id) REFERENCES aq_tanks(id) ON DELETE CASCADE;

alter table public.aq_equipment add constraint aq_equipment_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_events add constraint aq_events_livestock_id_fkey FOREIGN KEY (livestock_id) REFERENCES aq_livestock(id) ON DELETE SET NULL;

alter table public.aq_events add constraint aq_events_tank_id_fkey FOREIGN KEY (tank_id) REFERENCES aq_tanks(id) ON DELETE CASCADE;

alter table public.aq_events add constraint aq_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_filter_media add constraint aq_filter_media_equipment_id_fkey FOREIGN KEY (equipment_id) REFERENCES aq_equipment(id) ON DELETE CASCADE;

alter table public.aq_filter_media add constraint aq_filter_media_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_livestock add constraint aq_livestock_tank_id_fkey FOREIGN KEY (tank_id) REFERENCES aq_tanks(id) ON DELETE CASCADE;

alter table public.aq_livestock add constraint aq_livestock_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_media_changes add constraint aq_media_changes_equipment_id_fkey FOREIGN KEY (equipment_id) REFERENCES aq_equipment(id) ON DELETE CASCADE;

alter table public.aq_media_changes add constraint aq_media_changes_log_id_fkey FOREIGN KEY (log_id) REFERENCES aq_task_logs(id) ON DELETE SET NULL;

alter table public.aq_media_changes add constraint aq_media_changes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_photos add constraint aq_photos_livestock_id_fkey FOREIGN KEY (livestock_id) REFERENCES aq_livestock(id) ON DELETE CASCADE;

alter table public.aq_photos add constraint aq_photos_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_push_subs add constraint aq_push_subs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_reminders add constraint aq_reminders_task_id_fkey FOREIGN KEY (task_id) REFERENCES aq_tasks(id) ON DELETE CASCADE;

alter table public.aq_reminders add constraint aq_reminders_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_settings add constraint aq_settings_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_species_edits add constraint aq_species_edits_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_strip_params add constraint aq_strip_params_strip_type_id_fkey FOREIGN KEY (strip_type_id) REFERENCES aq_strip_types(id) ON DELETE CASCADE;

alter table public.aq_strip_params add constraint aq_strip_params_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_strip_types add constraint aq_strip_types_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_tanks add constraint aq_tanks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_task_logs add constraint aq_task_logs_tank_id_fkey FOREIGN KEY (tank_id) REFERENCES aq_tanks(id) ON DELETE CASCADE;

alter table public.aq_task_logs add constraint aq_task_logs_task_id_fkey FOREIGN KEY (task_id) REFERENCES aq_tasks(id) ON DELETE SET NULL;

alter table public.aq_task_logs add constraint aq_task_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_tasks add constraint aq_tasks_equipment_id_fkey FOREIGN KEY (equipment_id) REFERENCES aq_equipment(id) ON DELETE SET NULL;

alter table public.aq_tasks add constraint aq_tasks_tank_id_fkey FOREIGN KEY (tank_id) REFERENCES aq_tanks(id) ON DELETE CASCADE;

alter table public.aq_tasks add constraint aq_tasks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_test_values add constraint aq_test_values_param_id_fkey FOREIGN KEY (param_id) REFERENCES aq_strip_params(id) ON DELETE SET NULL;

alter table public.aq_test_values add constraint aq_test_values_test_id_fkey FOREIGN KEY (test_id) REFERENCES aq_tests(id) ON DELETE CASCADE;

alter table public.aq_test_values add constraint aq_test_values_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.aq_tests add constraint aq_tests_strip_type_id_fkey FOREIGN KEY (strip_type_id) REFERENCES aq_strip_types(id) ON DELETE SET NULL;

alter table public.aq_tests add constraint aq_tests_tank_id_fkey FOREIGN KEY (tank_id) REFERENCES aq_tanks(id) ON DELETE CASCADE;

alter table public.aq_tests add constraint aq_tests_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE INDEX aq_attach_log_idx ON public.aq_attachments USING btree (log_id);

CREATE INDEX aq_attach_tank_idx ON public.aq_attachments USING btree (tank_id, day);

CREATE INDEX aq_badges_user_idx ON public.aq_badges USING btree (user_id);

CREATE INDEX aq_day_notes_user_idx ON public.aq_day_notes USING btree (user_id);

CREATE INDEX aq_equipment_tank_idx ON public.aq_equipment USING btree (tank_id);

CREATE INDEX aq_equipment_user_idx ON public.aq_equipment USING btree (user_id);

CREATE INDEX aq_events_tank_idx ON public.aq_events USING btree (tank_id, happened_at DESC);

CREATE INDEX aq_filter_media_active_idx ON public.aq_filter_media USING btree (equipment_id, level) WHERE (removed_on IS NULL);

CREATE INDEX aq_filter_media_equipment_idx ON public.aq_filter_media USING btree (equipment_id);

CREATE INDEX aq_filter_media_user_idx ON public.aq_filter_media USING btree (user_id);

CREATE INDEX aq_livestock_tank_idx ON public.aq_livestock USING btree (tank_id);

CREATE INDEX aq_livestock_user_idx ON public.aq_livestock USING btree (user_id);

CREATE INDEX aq_media_changes_eq_idx ON public.aq_media_changes USING btree (equipment_id, level, changed_on DESC);

CREATE INDEX aq_photos_livestock_idx ON public.aq_photos USING btree (livestock_id);

CREATE INDEX aq_push_subs_user_idx ON public.aq_push_subs USING btree (user_id);

CREATE INDEX aq_reminders_due_idx ON public.aq_reminders USING btree (fire_at) WHERE (sent_at IS NULL);

CREATE INDEX aq_reminders_user_idx ON public.aq_reminders USING btree (user_id);

CREATE INDEX aq_species_edits_user_idx ON public.aq_species_edits USING btree (user_id);

CREATE INDEX aq_strip_params_type_idx ON public.aq_strip_params USING btree (strip_type_id);

CREATE INDEX aq_strip_params_user_idx ON public.aq_strip_params USING btree (user_id);

CREATE INDEX aq_strip_types_user_idx ON public.aq_strip_types USING btree (user_id);

CREATE INDEX aq_tanks_user_idx ON public.aq_tanks USING btree (user_id);

CREATE INDEX aq_task_logs_tank_done_idx ON public.aq_task_logs USING btree (tank_id, done_at DESC);

CREATE INDEX aq_task_logs_task_idx ON public.aq_task_logs USING btree (task_id);

CREATE INDEX aq_task_logs_user_idx ON public.aq_task_logs USING btree (user_id);

CREATE INDEX aq_tasks_equipment_idx ON public.aq_tasks USING btree (equipment_id);

CREATE INDEX aq_tasks_tank_idx ON public.aq_tasks USING btree (tank_id);

CREATE INDEX aq_tasks_user_idx ON public.aq_tasks USING btree (user_id);

CREATE INDEX aq_test_values_param_idx ON public.aq_test_values USING btree (param_id);

CREATE INDEX aq_test_values_test_idx ON public.aq_test_values USING btree (test_id);

CREATE INDEX aq_test_values_user_idx ON public.aq_test_values USING btree (user_id);

CREATE INDEX aq_tests_strip_idx ON public.aq_tests USING btree (strip_type_id);

CREATE INDEX aq_tests_tank_idx ON public.aq_tests USING btree (tank_id, tested_at DESC);

CREATE INDEX aq_tests_user_idx ON public.aq_tests USING btree (user_id);

CREATE TRIGGER aq_equipment_touch BEFORE UPDATE ON public.aq_equipment FOR EACH ROW EXECUTE FUNCTION aq_touch_updated_at();

CREATE TRIGGER aq_filter_media_touch BEFORE UPDATE ON public.aq_filter_media FOR EACH ROW EXECUTE FUNCTION aq_touch_updated_at();

CREATE TRIGGER aq_livestock_touch BEFORE UPDATE ON public.aq_livestock FOR EACH ROW EXECUTE FUNCTION aq_touch_updated_at();

CREATE TRIGGER aq_settings_touch BEFORE UPDATE ON public.aq_settings FOR EACH ROW EXECUTE FUNCTION aq_touch_updated_at();

CREATE TRIGGER aq_strip_params_touch BEFORE UPDATE ON public.aq_strip_params FOR EACH ROW EXECUTE FUNCTION aq_touch_updated_at();

CREATE TRIGGER aq_strip_types_touch BEFORE UPDATE ON public.aq_strip_types FOR EACH ROW EXECUTE FUNCTION aq_touch_updated_at();

CREATE TRIGGER aq_tanks_touch BEFORE UPDATE ON public.aq_tanks FOR EACH ROW EXECUTE FUNCTION aq_touch_updated_at();

CREATE TRIGGER aq_tasks_touch BEFORE UPDATE ON public.aq_tasks FOR EACH ROW EXECUTE FUNCTION aq_touch_updated_at();

alter table public.aq_attachments enable row level security;

alter table public.aq_badges enable row level security;

alter table public.aq_day_notes enable row level security;

alter table public.aq_equipment enable row level security;

alter table public.aq_events enable row level security;

alter table public.aq_filter_media enable row level security;

alter table public.aq_livestock enable row level security;

alter table public.aq_media_changes enable row level security;

alter table public.aq_photos enable row level security;

alter table public.aq_private enable row level security;

alter table public.aq_push_subs enable row level security;

alter table public.aq_reminders enable row level security;

alter table public.aq_settings enable row level security;

alter table public.aq_species_edits enable row level security;

alter table public.aq_strip_params enable row level security;

alter table public.aq_strip_types enable row level security;

alter table public.aq_tanks enable row level security;

alter table public.aq_task_logs enable row level security;

alter table public.aq_tasks enable row level security;

alter table public.aq_test_values enable row level security;

alter table public.aq_tests enable row level security;

create policy "own delete" on public.aq_attachments as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own insert" on public.aq_attachments as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own select" on public.aq_attachments as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own update" on public.aq_attachments as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy aq_badges_owner on public.aq_badges as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own delete" on public.aq_day_notes as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own insert" on public.aq_day_notes as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own select" on public.aq_day_notes as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own update" on public.aq_day_notes as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy aq_equipment_owner on public.aq_equipment as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own delete" on public.aq_events as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own insert" on public.aq_events as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own select" on public.aq_events as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own update" on public.aq_events as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy aq_filter_media_owner on public.aq_filter_media as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy aq_livestock_owner on public.aq_livestock as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own delete" on public.aq_media_changes as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own insert" on public.aq_media_changes as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own select" on public.aq_media_changes as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own update" on public.aq_media_changes as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy aq_photos_owner on public.aq_photos as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy aq_push_subs_owner on public.aq_push_subs as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy aq_reminders_owner on public.aq_reminders as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy aq_settings_owner on public.aq_settings as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own rows delete" on public.aq_species_edits as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own rows insert" on public.aq_species_edits as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own rows select" on public.aq_species_edits as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

create policy "own rows update" on public.aq_species_edits as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy aq_strip_params_owner on public.aq_strip_params as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy aq_strip_types_owner on public.aq_strip_types as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy aq_tanks_owner on public.aq_tanks as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy aq_task_logs_owner on public.aq_task_logs as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy aq_tasks_owner on public.aq_tasks as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy aq_test_values_owner on public.aq_test_values as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy aq_tests_owner on public.aq_tests as permissive for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));

create policy aq_photos_delete_own on storage.objects as permissive for delete to authenticated using (((bucket_id = 'aq-photos'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

create policy aq_photos_insert_own on storage.objects as permissive for insert to authenticated with check (((bucket_id = 'aq-photos'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

create policy aq_photos_select_own on storage.objects as permissive for select to authenticated using (((bucket_id = 'aq-photos'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

create policy aq_photos_update_own on storage.objects as permissive for update to authenticated using (((bucket_id = 'aq-photos'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

revoke all on table public.aq_attachments from anon, authenticated;

revoke all on table public.aq_badges from anon, authenticated;

revoke all on table public.aq_day_notes from anon, authenticated;

revoke all on table public.aq_equipment from anon, authenticated;

revoke all on table public.aq_events from anon, authenticated;

revoke all on table public.aq_filter_media from anon, authenticated;

revoke all on table public.aq_livestock from anon, authenticated;

revoke all on table public.aq_media_changes from anon, authenticated;

revoke all on table public.aq_photos from anon, authenticated;

revoke all on table public.aq_private from anon, authenticated;

revoke all on table public.aq_push_subs from anon, authenticated;

revoke all on table public.aq_reminders from anon, authenticated;

revoke all on table public.aq_settings from anon, authenticated;

revoke all on table public.aq_species_edits from anon, authenticated;

revoke all on table public.aq_strip_params from anon, authenticated;

revoke all on table public.aq_strip_types from anon, authenticated;

revoke all on table public.aq_tanks from anon, authenticated;

revoke all on table public.aq_task_logs from anon, authenticated;

revoke all on table public.aq_tasks from anon, authenticated;

revoke all on table public.aq_test_values from anon, authenticated;

revoke all on table public.aq_tests from anon, authenticated;

grant maintain, references, trigger, truncate on table public.aq_attachments to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_attachments to authenticated;

grant maintain, references, trigger, truncate on table public.aq_attachments to service_role;

grant maintain, references, trigger, truncate on table public.aq_badges to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_badges to authenticated;

grant maintain, references, trigger, truncate on table public.aq_badges to service_role;

grant maintain, references, trigger, truncate on table public.aq_day_notes to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_day_notes to authenticated;

grant maintain, references, trigger, truncate on table public.aq_day_notes to service_role;

grant maintain, references, trigger, truncate on table public.aq_equipment to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_equipment to authenticated;

grant maintain, references, trigger, truncate on table public.aq_equipment to service_role;

grant maintain, references, trigger, truncate on table public.aq_events to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_events to authenticated;

grant maintain, references, trigger, truncate on table public.aq_events to service_role;

grant maintain, references, trigger, truncate on table public.aq_filter_media to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_filter_media to authenticated;

grant maintain, references, trigger, truncate on table public.aq_filter_media to service_role;

grant maintain, references, trigger, truncate on table public.aq_livestock to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_livestock to authenticated;

grant maintain, references, trigger, truncate on table public.aq_livestock to service_role;

grant maintain, references, trigger, truncate on table public.aq_media_changes to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_media_changes to authenticated;

grant maintain, references, trigger, truncate on table public.aq_media_changes to service_role;

grant maintain, references, trigger, truncate on table public.aq_photos to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_photos to authenticated;

grant maintain, references, trigger, truncate on table public.aq_photos to service_role;

grant maintain, references, select, trigger, truncate on table public.aq_private to service_role;

grant maintain, references, trigger, truncate on table public.aq_push_subs to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_push_subs to authenticated;

grant delete, maintain, references, select, trigger, truncate on table public.aq_push_subs to service_role;

grant maintain, references, trigger, truncate on table public.aq_reminders to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_reminders to authenticated;

grant maintain, references, select, trigger, truncate, update on table public.aq_reminders to service_role;

grant maintain, references, trigger, truncate on table public.aq_settings to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_settings to authenticated;

grant maintain, references, select, trigger, truncate on table public.aq_settings to service_role;

grant maintain, references, trigger, truncate on table public.aq_species_edits to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_species_edits to authenticated;

grant maintain, references, trigger, truncate on table public.aq_species_edits to service_role;

grant maintain, references, trigger, truncate on table public.aq_strip_params to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_strip_params to authenticated;

grant maintain, references, trigger, truncate on table public.aq_strip_params to service_role;

grant maintain, references, trigger, truncate on table public.aq_strip_types to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_strip_types to authenticated;

grant maintain, references, trigger, truncate on table public.aq_strip_types to service_role;

grant maintain, references, trigger, truncate on table public.aq_tanks to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_tanks to authenticated;

grant maintain, references, trigger, truncate on table public.aq_tanks to service_role;

grant maintain, references, trigger, truncate on table public.aq_task_logs to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_task_logs to authenticated;

grant maintain, references, trigger, truncate on table public.aq_task_logs to service_role;

grant maintain, references, trigger, truncate on table public.aq_tasks to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_tasks to authenticated;

grant maintain, references, trigger, truncate on table public.aq_tasks to service_role;

grant maintain, references, trigger, truncate on table public.aq_test_values to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_test_values to authenticated;

grant maintain, references, trigger, truncate on table public.aq_test_values to service_role;

grant maintain, references, trigger, truncate on table public.aq_tests to anon;

grant delete, insert, maintain, references, select, trigger, truncate, update on table public.aq_tests to authenticated;

grant maintain, references, trigger, truncate on table public.aq_tests to service_role;

revoke all on function public.rls_auto_enable() from public, anon, authenticated, service_role;
grant execute on function public.rls_auto_enable() to public;

revoke all on function public.aq_touch_updated_at() from public, anon, authenticated, service_role;
grant execute on function public.aq_touch_updated_at() to public;

insert into storage.buckets (id, name, public) values ('aq-photos', 'aq-photos', 'f') on conflict (id) do nothing;

select cron.schedule('aq-reminders', '*/10 * * * *', 'select net.http_post(
      url := ''https://wupafyrlpzxbvhpvpfvg.supabase.co/functions/v1/aq-reminders'',
      headers := jsonb_build_object(''Content-Type'', ''application/json'', ''x-cron-secret'', (select value from public.aq_private where key = ''cron_secret'')),
      body := ''{}''::jsonb
    )');
