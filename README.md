# VEDHA JEWELZ — B2B Wholesale Digital Catalogue

Tablet-first B2B wholesale jewellery inventory catalogue for **VEDHA JEWELZ**, built with Next.js, Tailwind CSS, Supabase (PostgreSQL + Auth + Storage), and ExcelJS.

## Features

- **Public Wholesale Catalogue (`/`)**:
  - Branded homepage with VEDHA JEWELZ logo, dynamic category tiles (`Nosepin`, `Ring`, `Earring`, `Pendant`, `Chain Pendant`, `Chain Bracelet`, `Bangle Bracelet`, `Necklace`) with live counts, and Design ID lookup.
  - Displays the full uncropped CAD/product sheet image directly in the catalogue grid and inspection dialog.
  - Selection flow with quantity adjustments, optional per-design **Remarks**, persistent selection while browsing categories, and automatic selection reset when starting a new catalogue session from `/admin` or after exporting.
  - Real `.xlsx` Excel export (`VEDHA JEWELZ — PRODUCT SELECTION`) via ExcelJS with embedded product sheet thumbnails, selected quantities, and remarks.
- **Admin Portal (`/admin`, `/admin/login`)**:
  - **Update Stock** (2 options):
    1. **Current Stock**: Search, filter, inline availability updates (`Available` / `Out of Stock`), edit, and delete.
    2. **Update with New Folder**: Separate folder uploaders per category; uploads images directly to Supabase Storage, derives Design IDs from filenames, and replaces active stock in the uploaded categories while preserving client order history.
  - **Clients & Order History**: View existing clients, add new clients, and inspect order history.
  - **Categories**: Manage categories, display order, visibility, and safe deletion.

## Supabase Setup

1. Create a project at [supabase.com](https://supabase.com).
2. Run [`supabase/migrations/001_initial_schema.sql`](./supabase/migrations/001_initial_schema.sql) in the Supabase SQL Editor for a new database (or [`supabase/migrations/002_upgrade_existing_db.sql`](./supabase/migrations/002_upgrade_existing_db.sql) if upgrading an earlier VEDHA database).
3. Copy `.env.example` to `.env.local` and configure:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
   ```
4. Create your first Admin user in Supabase **Authentication -> Users** and insert their UUID into `public.admin_users`:
   ```sql
   insert into public.admin_users (user_id, email)
   values ('<AUTH_USER_UUID>', '<ADMIN_EMAIL>');
   ```
5. Sign in at `/admin/login`.

## Vercel Hobby Deployment

1. Ensure the Supabase migration has been executed in your live Supabase project.
2. Push this project folder to a GitHub, GitLab, or Bitbucket repository (`.env.local` is ignored automatically via `.gitignore`).
3. Log in to [vercel.com](https://vercel.com) (Hobby plan), click **Add New... -> Project**, and import the repository.
4. Keep Framework Preset as **Next.js**, then add these two Environment Variables in **Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
5. Click **Deploy** to publish on `<project-name>.vercel.app`.
6. In Supabase **Authentication -> URL Configuration**, set **Site URL** to `https://<project-name>.vercel.app` and add `https://<project-name>.vercel.app/**` to **Redirect URLs**.
