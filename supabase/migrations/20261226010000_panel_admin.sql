-- Panel admin: server Ael boleh membaca nama dan paket, dan hanya boleh mengubah paket.
grant usage on schema public to service_role;
grant select (id, display_name, plan), update (plan) on public.profiles to service_role;
