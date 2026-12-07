-- ============================================================
-- Bucket Storage: struk
-- Menyimpan gambar struk hasil generate (PNG) per transaksi.
-- Jalankan SEKALI di Supabase SQL Editor, setelah migrasi
-- 0001_create_dompet.sql dan 0002_create_transaksi.sql.
-- Diambil dari blok komentar di 0002_create_transaksi.sql.
-- ============================================================

insert into storage.buckets (id, name, public)
values ('struk', 'struk', false)
on conflict (id) do nothing;

-- Upload: user hanya boleh menulis ke foldernya sendiri (<user_id>/...)
create policy "struk_own_files" on storage.objects for insert
to authenticated
with check (bucket_id = 'struk' and auth.uid()::text = (storage.foldername(name))[1]);

-- Baca: user hanya boleh membaca file di foldernya sendiri.
create policy "struk_read_own" on storage.objects for select
to authenticated
using (bucket_id = 'struk' and auth.uid()::text = (storage.foldername(name))[1]);

-- Hapus (opsional, bila struk perlu dibuat ulang dari awal):
-- create policy "struk_delete_own" on storage.objects for delete
-- to authenticated
-- using (bucket_id = 'struk' and auth.uid()::text = (storage.foldername(name))[1]);
