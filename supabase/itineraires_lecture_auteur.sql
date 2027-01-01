-- Un membre lit toujours les itinéraires qu'il a créés, même avec un compte gratuit.
-- Les 3 itinéraires gratuits sont les 3 derniers publiés par un admin.
-- Appliqué en production le 01/01/2027.

create function public.itineraires_gratuits()
returns setof uuid language sql stable security definer set search_path to 'public' as $f$
  select i.id_itineraire
  from public.s_itineraire i
  join public.lvpt l on l.id = i.pid
  where l.is_admin = true
  order by i.created_at desc, i.id_itineraire desc
  limit 3;
$f$;
revoke all on function public.itineraires_gratuits() from public, anon, authenticated;

create or replace function public.can_access_itineraire(p_id uuid)
returns boolean language sql stable security definer set search_path to 'public' as $f$
  select
    exists (
      select 1 from public.lvpt l
      where l.id = auth.uid()
        and (l.is_admin = true or l.abonnement in ('occasional', 'frequent'))
    )
    or exists (
      select 1 from public.s_itineraire i
      where i.id_itineraire = p_id and i.pid = auth.uid()
    )
    or p_id in (select public.itineraires_gratuits());
$f$;

create or replace function public.get_accessible_itineraires()
returns setof s_itineraire language sql stable security definer set search_path to 'public' as $f$
  select i.*
  from public.s_itineraire i
  where exists (
      select 1 from public.lvpt l
      where l.id = auth.uid()
        and (l.is_admin = true or l.abonnement in ('occasional', 'frequent'))
    )
    or i.pid = auth.uid()
    or i.id_itineraire in (select public.itineraires_gratuits())
  order by i.created_at desc, i.id_itineraire desc;
$f$;

create or replace function public.refresh_free_itinerary_favorites()
returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  update public.favoris f
  set actif = false
  where f.nom = 'itineraire'
    and f.actif = true
    and exists (
      select 1 from public.lvpt l
      where l.id = f.pid
        and l.abonnement = 'free'
        and coalesce(l.is_admin, false) = false
    )
    and not exists (
      select 1 from public.s_itineraire i
      where i.id_itineraire = f.id_entite and i.pid = f.pid
    )
    and f.id_entite not in (select public.itineraires_gratuits());
  return new;
end;
$f$;

-- « pid = auth.uid() » est écrit ici, et pas seulement dans la fonction : pendant une
-- création, la fonction ne voit pas encore la nouvelle ligne et la refuserait.
alter policy s_itineraire_select_access on public.s_itineraire
  using (pid = auth.uid() or public.can_access_itineraire(id_itineraire));
