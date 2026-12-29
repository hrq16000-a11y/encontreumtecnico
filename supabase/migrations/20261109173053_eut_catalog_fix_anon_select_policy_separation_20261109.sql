
drop policy if exists "Catalog categories public active or admin" on public.eut_service_categories;
drop policy if exists "Catalog services public active or admin" on public.eut_service_types;
create policy "Active categories visible to everyone"
on public.eut_service_categories for select to anon,authenticated
using(active);
create policy "Admin sees inactive categories"
on public.eut_service_categories for select to authenticated
using ((select public.has_role((select auth.uid()),'admin'::public.app_role)));
create policy "Active services visible to everyone"
on public.eut_service_types for select to anon,authenticated
using(active);
create policy "Admin sees inactive services"
on public.eut_service_types for select to authenticated
using ((select public.has_role((select auth.uid()),'admin'::public.app_role)));
