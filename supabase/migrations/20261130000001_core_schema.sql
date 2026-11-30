-- ProntoProfe — esquema principal
-- Multi-rede: toda entidade curricular/conteúdo pertence a uma rede (network).

create extension if not exists pgcrypto;

-- =========================================================
-- Tipos
-- =========================================================
create type public.user_role as enum ('teacher','editor','reviewer','admin');
create type public.material_kind as enum ('activity','assessment','game');
create type public.editorial_status as enum (
  'draft','in_production','awaiting_review','awaiting_fix','approved','scheduled','published','archived');
create type public.subscription_status as enum (
  'trialing','pending','active','past_due','canceled','expired');
create type public.grade_request_status as enum ('pending','approved','rejected','canceled');
create type public.payment_status as enum ('pending','confirmed','received','overdue','refunded','failed','canceled');

-- =========================================================
-- Configuração geral
-- =========================================================
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  description text,
  updated_at timestamptz not null default now()
);

-- =========================================================
-- Estrutura curricular
-- =========================================================
create table public.networks (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  short_name text not null,
  state char(2),
  is_commercially_available boolean not null default false,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.grades (
  id uuid primary key default gen_random_uuid(),
  network_id uuid not null references public.networks(id) on delete cascade,
  code text not null,            -- ex: EF1-1
  name text not null,            -- ex: 1º ano
  stage text not null default 'Ensino Fundamental I',
  position smallint not null,
  is_active boolean not null default true,
  unique (network_id, code)
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  color text not null default '#0B2D5B',
  icon text not null default 'book'
);

create table public.grade_subjects (
  grade_id uuid references public.grades(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete cascade,
  confirmed_by_official_doc boolean not null default false,
  primary key (grade_id, subject_id)
);

create table public.curriculum_documents (
  id uuid primary key default gen_random_uuid(),
  network_id uuid not null references public.networks(id) on delete cascade,
  title text not null,
  publisher text,
  source_url text,
  notes text,
  created_at timestamptz not null default now()
);

create table public.curriculum_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.curriculum_documents(id) on delete cascade,
  version_label text not null,
  published_year int,
  is_current boolean not null default false,
  source_url text
);

create table public.learning_objectives (
  id uuid primary key default gen_random_uuid(),
  curriculum_version_id uuid not null references public.curriculum_versions(id) on delete cascade,
  grade_id uuid not null references public.grades(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  code text,                     -- somente códigos oficiais verificados
  description text not null,
  knowledge_object text,         -- objeto de conhecimento
  axis text,                     -- eixo / unidade temática
  verified boolean not null default false,
  source_page text,
  created_at timestamptz not null default now()
);
create index on public.learning_objectives (grade_id, subject_id);

-- =========================================================
-- Perfis e vínculos docentes
-- =========================================================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  display_name text,
  role public.user_role not null default 'teacher',
  network_id uuid references public.networks(id),
  has_dual_position boolean not null default false,
  license_code text unique not null default ('PP-' || lpad((floor(random()*1000000))::int::text, 6, '0')),
  onboarded_at timestamptz,
  preferences jsonb not null default '{}'::jsonb,
  marketing_opt_in boolean not null default false,
  suspended_at timestamptz,
  suspension_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.teacher_grades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  grade_id uuid not null references public.grades(id),
  slot smallint not null check (slot in (1,2)),
  active boolean not null default true,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  source text not null default 'onboarding'
);
create unique index teacher_grades_active_slot on public.teacher_grades (user_id, slot) where active;
create unique index teacher_grades_active_grade on public.teacher_grades (user_id, grade_id) where active;

create table public.grade_change_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  requested_grade_ids uuid[] not null,
  previous_grade_ids uuid[] not null default '{}',
  wants_dual_position boolean not null default false,
  reason text,
  status public.grade_request_status not null default 'pending',
  auto_approved boolean not null default false,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now()
);
create index on public.grade_change_requests (user_id, created_at desc);
create index on public.grade_change_requests (status);

-- =========================================================
-- Planos, assinaturas, pagamentos
-- =========================================================
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text,
  interval text not null check (interval in ('monthly','yearly')),
  price_cents int not null check (price_cents >= 0),
  max_grades smallint not null default 1 check (max_grades in (1,2)),
  dual_position_addon_cents int not null default 0,
  trial_days int not null default 0,
  is_active boolean not null default true,
  is_public boolean not null default true,
  sort_order int not null default 0,
  features jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  description text,
  percent_off numeric(5,2) check (percent_off between 0 and 100),
  amount_off_cents int check (amount_off_cents >= 0),
  duration_cycles int,           -- null = para sempre
  max_redemptions int,
  redemptions int not null default 0,
  valid_from timestamptz,
  valid_until timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.plans(id),
  coupon_id uuid references public.coupons(id),
  status public.subscription_status not null default 'pending',
  price_cents int not null,
  provider text not null default 'asaas',
  provider_customer_id text,
  provider_subscription_id text unique,
  current_period_start timestamptz,
  current_period_end timestamptz,
  trial_ends_at timestamptz,
  cancel_at_period_end boolean not null default false,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.subscriptions (user_id, status);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid references public.subscriptions(id) on delete set null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null default 'asaas',
  provider_payment_id text unique not null,
  amount_cents int not null,
  net_amount_cents int,
  billing_type text,
  status public.payment_status not null,
  due_date date,
  paid_at timestamptz,
  invoice_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.payments (user_id, created_at desc);

create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  event_type text not null,
  payload jsonb not null,
  processed_at timestamptz,
  error text,
  received_at timestamptz not null default now(),
  unique (provider, event_id)
);

-- =========================================================
-- Conteúdos (atividades, avaliações, jogos)
-- =========================================================
create table public.materials (
  id uuid primary key default gen_random_uuid(),
  kind public.material_kind not null,
  network_id uuid not null references public.networks(id),
  grade_id uuid not null references public.grades(id),
  subject_id uuid not null references public.subjects(id),
  title text not null,
  slug text not null,
  description text,
  theme text,
  category text,                 -- avaliação: diagnostica/mensal...; jogo: caca-palavras...
  reference_month smallint check (reference_month between 1 and 12),
  school_year int,
  difficulty smallint check (difficulty between 1 and 3),
  page_count int,
  estimated_minutes int,
  instructions text,
  has_answer_key boolean not null default false,
  has_bw_version boolean not null default false,
  is_free_sample boolean not null default false,
  is_demo boolean not null default false,
  status public.editorial_status not null default 'draft',
  scheduled_for timestamptz,
  published_at timestamptz,
  archived_at timestamptz,
  version int not null default 1,
  search tsvector generated always as (
    to_tsvector('portuguese', coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(theme,''))
  ) stored,
  created_by uuid references public.profiles(id),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (network_id, slug)
);
create index on public.materials (grade_id, subject_id, kind, status);
create index on public.materials (status, published_at desc);
create index on public.materials using gin (search);

create table public.material_files (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.materials(id) on delete cascade,
  file_role text not null check (file_role in ('main','main_bw','answer_key','cover','preview')),
  storage_bucket text not null,
  storage_path text not null,
  version int not null default 1,
  is_current boolean not null default true,
  size_bytes bigint,
  page_count int,
  uploaded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index on public.material_files (material_id, file_role) where is_current;

create table public.material_objectives (
  material_id uuid references public.materials(id) on delete cascade,
  objective_id uuid references public.learning_objectives(id) on delete cascade,
  reviewed boolean not null default false,
  primary key (material_id, objective_id)
);

create table public.material_status_history (
  id bigserial primary key,
  material_id uuid not null references public.materials(id) on delete cascade,
  from_status public.editorial_status,
  to_status public.editorial_status not null,
  changed_by uuid references public.profiles(id),
  note text,
  created_at timestamptz not null default now()
);

-- =========================================================
-- Biblioteca pessoal
-- =========================================================
create table public.favorites (
  user_id uuid references public.profiles(id) on delete cascade,
  material_id uuid references public.materials(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, material_id)
);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  color text,
  created_at timestamptz not null default now()
);

create table public.collection_items (
  collection_id uuid references public.collections(id) on delete cascade,
  material_id uuid references public.materials(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (collection_id, material_id)
);

create table public.downloads (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,      -- identificador impresso no PDF
  user_id uuid not null references public.profiles(id) on delete cascade,
  material_id uuid not null references public.materials(id) on delete cascade,
  file_role text not null,
  material_version int not null,
  ip_hash text,
  user_agent text,
  created_at timestamptz not null default now()
);
create index on public.downloads (user_id, created_at desc);
create index on public.downloads (material_id);

-- =========================================================
-- Ferramentas pedagógicas
-- =========================================================
create table public.lesson_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  grade_id uuid references public.grades(id),
  subject_id uuid references public.subjects(id),
  plan_type text not null check (plan_type in ('daily','weekly','monthly','bimonthly','custom')),
  title text not null,
  class_name text,
  start_date date,
  end_date date,
  theme text,
  content text,
  objectives text,
  objective_ids uuid[] not null default '{}',
  lesson_count int,
  lesson_minutes int,
  methodology text,
  resources text,
  assessment text,
  notes text,
  linked_material_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.lesson_plans (user_id, start_date desc);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  report_type text not null,
  title text not null,
  student_identifier text,       -- iniciais/código — minimizar dados
  class_name text,
  period text,
  inputs jsonb not null default '{}'::jsonb,
  body text not null default '',
  reviewed_at timestamptz,       -- revisão obrigatória antes de exportar
  retention_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.reports (user_id, updated_at desc);

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  network_id uuid references public.networks(id) on delete cascade,
  title text not null,
  description text,
  event_type text not null check (event_type in ('commemorative','holiday','term','recess','pedagogical','project','release')),
  starts_on date not null,
  ends_on date,
  theme_tags text[] not null default '{}',
  source_url text,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.calendar_events (network_id, starts_on);

create table public.personal_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  notes text,
  starts_on date not null,
  ends_on date,
  remind boolean not null default false,
  lesson_plan_id uuid references public.lesson_plans(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.personal_events (user_id, starts_on);

-- =========================================================
-- Comunicação, suporte, segurança
-- =========================================================
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade, -- null = broadcast
  network_id uuid references public.networks(id),
  title text not null,
  body text,
  link text,
  category text not null default 'general',
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);

create table public.notification_reads (
  notification_id uuid references public.notifications(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (notification_id, user_id)
);

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  email text,
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open','in_progress','closed')),
  admin_reply text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.legal_documents (
  id uuid primary key default gen_random_uuid(),
  doc_type text not null check (doc_type in ('terms','privacy','subscription')),
  version text not null,
  effective_at timestamptz not null default now(),
  is_current boolean not null default false,
  unique (doc_type, version)
);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  legal_document_id uuid not null references public.legal_documents(id),
  accepted_at timestamptz not null default now(),
  unique (user_id, legal_document_id)
);

create table public.user_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  device_hash text not null,
  label text,
  ip_hash text,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (user_id, device_hash)
);

create table public.abuse_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  alert_type text not null,
  details jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open','reviewing','dismissed','actioned')),
  reviewed_by uuid references public.profiles(id),
  user_contest text,
  created_at timestamptz not null default now()
);
create index on public.abuse_alerts (status, created_at desc);

create table public.audit_logs (
  id bigserial primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity text,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index on public.audit_logs (created_at desc);

create table public.rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (bucket, window_start)
);
