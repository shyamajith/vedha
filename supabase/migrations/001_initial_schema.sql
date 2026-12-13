-- VEDHA JEWELZ B2B Wholesale Digital Catalogue
-- Canonical PostgreSQL + Supabase Schema, RLS Policies, and Storage Setup

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. ADMIN AUTHORIZATION TABLE & HELPER
-- ============================================================================
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'admin',
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create policy "Admins can read admin_users"
  on public.admin_users
  for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

-- ============================================================================
-- 2. CATEGORIES TABLE
-- ============================================================================
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  image_url text null,
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_categories_active_order
  on public.categories (is_active, display_order asc, name asc);

alter table public.categories enable row level security;

create policy "Public can read active categories"
  on public.categories
  for select
  to anon, authenticated
  using (is_active = true or public.is_admin());

create policy "Admins can insert categories"
  on public.categories
  for insert
  to authenticated
  with check (public.is_admin());

create policy "Admins can update categories"
  on public.categories
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can delete categories"
  on public.categories
  for delete
  to authenticated
  using (public.is_admin());

-- ============================================================================
-- 3. PRODUCTS TABLE (Minimal — CAD Sheet Image Contains Specs)
-- ============================================================================
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  design_code text not null unique,
  category_id uuid not null references public.categories(id) on delete restrict,
  cad_image_url text null,
  availability_status text not null default 'available'
    check (availability_status in ('available', 'out_of_stock', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_category on public.products (category_id);
create index if not exists idx_products_status on public.products (availability_status);
create index if not exists idx_products_design_code on public.products (design_code);

alter table public.products enable row level security;

create policy "Admins can read all products"
  on public.products
  for select
  to authenticated
  using (public.is_admin());

create policy "Admins can insert products"
  on public.products
  for insert
  to authenticated
  with check (public.is_admin());

create policy "Admins can update products"
  on public.products
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can delete products"
  on public.products
  for delete
  to authenticated
  using (public.is_admin());

-- Public read-only view excluding archived items
create or replace view public.public_products as
select
  p.id,
  p.design_code,
  p.category_id,
  p.cad_image_url,
  p.availability_status,
  p.created_at,
  p.updated_at
from public.products p
join public.categories c on c.id = p.category_id
where p.availability_status <> 'archived'
  and c.is_active = true;

grant select on public.public_products to anon, authenticated;

-- ============================================================================
-- 4. CLIENTS & ORDER HISTORY TABLES (Admin Protected)
-- ============================================================================
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  client_name text not null,
  contact_person text null,
  phone text null,
  city text null,
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_clients_name on public.clients (client_name asc);

alter table public.clients enable row level security;

create policy "Admins can manage clients"
  on public.clients
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create table if not exists public.client_orders (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  order_date timestamptz not null default now(),
  reference_note text null,
  total_designs integer not null default 0,
  total_units integer not null default 0,
  items_snapshot jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_client_orders_client_date
  on public.client_orders (client_id, order_date desc);

alter table public.client_orders enable row level security;

create policy "Admins can manage client_orders"
  on public.client_orders
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ============================================================================
-- 5. UPDATED_AT TRIGGERS
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_categories_updated_at on public.categories;
create trigger trg_categories_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists trg_clients_updated_at on public.clients;
create trigger trg_clients_updated_at
  before update on public.clients
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 6. SUPABASE STORAGE BUCKET & POLICIES
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'vedha-catalogue-assets',
  'vedha-catalogue-assets',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/svg+xml']
)
on conflict (id) do nothing;

create policy "Public can view catalogue assets"
  on storage.objects
  for select
  to public
  using (bucket_id = 'vedha-catalogue-assets');

create policy "Admins can upload catalogue assets"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'vedha-catalogue-assets' and public.is_admin());

create policy "Admins can update catalogue assets"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'vedha-catalogue-assets' and public.is_admin())
  with check (bucket_id = 'vedha-catalogue-assets' and public.is_admin());

create policy "Admins can delete catalogue assets"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'vedha-catalogue-assets' and public.is_admin());

-- ============================================================================
-- 7. INITIAL CATEGORIES (No invented products)
-- ============================================================================
insert into public.categories (slug, name, display_order, is_active)
values
  ('nosepin', 'Nosepin', 1, true),
  ('ring', 'Ring', 2, true),
  ('earring', 'Earring', 3, true),
  ('pendant', 'Pendant', 4, true),
  ('chain-pendant', 'Chain Pendant', 5, true),
  ('chain-bracelet', 'Chain Bracelet', 6, true),
  ('bangle-bracelet', 'Bangle Bracelet', 7, true),
  ('necklace', 'Necklace', 8, true)
on conflict (slug) do nothing;
