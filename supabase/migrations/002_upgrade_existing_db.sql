-- VEDHA JEWELZ — Incremental Database Upgrade Script
-- Run this in Supabase SQL Editor if upgrading an earlier VEDHA database
-- to the final simplified schema (no extracted CAD fields, no stock_quantity).

drop view if exists public.public_products;

alter table public.products
  drop column if exists stock_quantity,
  drop column if exists sieve_size,
  drop column if exists mm_size,
  drop column if exists stone_wt,
  drop column if exists nos,
  drop column if exists total_wt,
  drop column if exists gold_wt,
  drop column if exists cs,
  drop column if exists dimension,
  drop column if exists name,
  drop column if exists description,
  drop column if exists main_image,
  drop column if exists additional_images,
  drop column if exists cad_reference,
  drop column if exists gold_purity,
  drop column if exists gold_net_weight,
  drop column if exists gross_weight,
  drop column if exists gold_colour,
  drop column if exists gold_notes,
  drop column if exists weight_is_estimate,
  drop column if exists diamond_weight,
  drop column if exists diamond_quantity,
  drop column if exists diamond_quality,
  drop column if exists diamond_shape,
  drop column if exists diamond_origin,
  drop column if exists other_stone_details,
  drop column if exists reserved_quantity,
  drop column if exists huid_reference,
  drop column if exists hallmark_details,
  drop column if exists certification_reference,
  drop column if exists internal_notes;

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

drop policy if exists "Admins can manage clients" on public.clients;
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

drop policy if exists "Admins can manage client_orders" on public.client_orders;
create policy "Admins can manage client_orders"
  on public.client_orders
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop trigger if exists trg_clients_updated_at on public.clients;
create trigger trg_clients_updated_at
  before update on public.clients
  for each row execute function public.set_updated_at();

-- Ensure exact 8 VEDHA wholesale categories exist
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
on conflict (slug) do update set
  name = excluded.name,
  display_order = excluded.display_order,
  is_active = true;
