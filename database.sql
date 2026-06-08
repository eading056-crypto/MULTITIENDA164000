-- MULTITIENDA 1640 - BASE DE DATOS REAL SUPABASE
-- Ejecutar completo en Supabase > SQL Editor > Run

create extension if not exists "pgcrypto";

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text default '',
  category text not null default 'Sin categoría',
  price integer not null default 0,
  old_price integer,
  image_url text,
  colors text[] not null default '{}',
  sizes text[] not null default '{}',
  stock jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null default '',
  customer_phone text not null default '',
  customer_address text default '',
  delivery_method text default '',
  payment_method text default '',
  items jsonb not null default '[]'::jsonb,
  total integer not null default 0,
  reserve_10 integer not null default 0,
  status text not null default 'pendiente',
  created_at timestamptz not null default now()
);

alter table public.products enable row level security;
alter table public.orders enable row level security;

drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products"
on public.products for select
to anon, authenticated
using (is_active = true);

drop policy if exists "Authenticated owner can manage products" on public.products;
create policy "Authenticated owner can manage products"
on public.products for all
to authenticated
using (true)
with check (true);

drop policy if exists "Public can create orders" on public.orders;
create policy "Public can create orders"
on public.orders for insert
to anon, authenticated
with check (true);

drop policy if exists "Authenticated owner can read orders" on public.orders;
create policy "Authenticated owner can read orders"
on public.orders for select
to authenticated
using (true);

drop policy if exists "Authenticated owner can update orders" on public.orders;
create policy "Authenticated owner can update orders"
on public.orders for update
to authenticated
using (true)
with check (true);

drop policy if exists "Authenticated owner can delete orders" on public.orders;
create policy "Authenticated owner can delete orders"
on public.orders for delete
to authenticated
using (true);

-- Bucket público para fotos de productos
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Public can view product images" on storage.objects;
create policy "Public can view product images"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'product-images');

drop policy if exists "Authenticated owner can upload product images" on storage.objects;
create policy "Authenticated owner can upload product images"
on storage.objects for insert
to authenticated
with check (bucket_id = 'product-images');

drop policy if exists "Authenticated owner can update product images" on storage.objects;
create policy "Authenticated owner can update product images"
on storage.objects for update
to authenticated
using (bucket_id = 'product-images')
with check (bucket_id = 'product-images');

drop policy if exists "Authenticated owner can delete product images" on storage.objects;
create policy "Authenticated owner can delete product images"
on storage.objects for delete
to authenticated
using (bucket_id = 'product-images');

insert into public.products (name, code, category, price, old_price, colors, sizes, stock, is_active)
values
('Campera Dama Invierno', '4217', 'Camperas', 120000, 150000, array['Negro','Bordó','Verde musgo','Marrón'], array['P','M','G','GG','XL'], '{"P":5,"M":8,"G":8,"GG":4,"XL":3}'::jsonb, true),
('Conjunto Deportivo Dama', '4227', 'Conjuntos', 130000, null, array['Negro','Marrón','Verde musgo','Bordó'], array['M','G','GG','XL','2XL','3XL'], '{"M":8,"G":8,"GG":6,"XL":4,"2XL":3,"3XL":2}'::jsonb, true)
on conflict do nothing;


-- SECCIONES EDITABLES DE LA TIENDA
-- Esto permite que la dueña edite portada, banners, ofertas y sorteos desde el panel admin.

create table if not exists public.site_sections (
  id text primary key,
  title text default '',
  subtitle text default '',
  button_text text default '',
  button_link text default '',
  image_url text,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'oferta',
  title text not null,
  description text default '',
  button_text text default '',
  button_link text default '',
  image_url text,
  starts_at date,
  ends_at date,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.site_sections enable row level security;
alter table public.promotions enable row level security;

drop policy if exists "Public can read active site sections" on public.site_sections;
create policy "Public can read active site sections"
on public.site_sections for select
to anon, authenticated
using (is_active = true);

drop policy if exists "Owner can manage site sections" on public.site_sections;
create policy "Owner can manage site sections"
on public.site_sections for all
to authenticated
using (true)
with check (true);

drop policy if exists "Public can read active promotions" on public.promotions;
create policy "Public can read active promotions"
on public.promotions for select
to anon, authenticated
using (is_active = true);

drop policy if exists "Owner can manage promotions" on public.promotions;
create policy "Owner can manage promotions"
on public.promotions for all
to authenticated
using (true)
with check (true);

insert into public.site_sections (id, title, subtitle, button_text, button_link, is_active)
values
('hero', 'MODA PARA TODOS LOS DÍAS', 'Elegí talle, color y confirmá tu pedido por WhatsApp.', 'VER COLECCIÓN', '#catalogo', true),
('announcement', 'NUEVA SELECCIÓN ONLINE', 'Productos seleccionados de Multitienda 1640.', '', '', true)
on conflict (id) do nothing;

insert into public.promotions (type, title, description, button_text, button_link, is_active)
values
('oferta', 'Ofertas especiales de la semana', 'Prendas seleccionadas con precios especiales por tiempo limitado.', 'VER OFERTAS', '#catalogo', true),
('sorteo', 'Sorteo Multitienda 1640', 'Comprando participás por premios especiales de la tienda.', 'PARTICIPAR', '#catalogo', false)
on conflict do nothing;
