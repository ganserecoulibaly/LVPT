-- Fiches pays lisibles sans compte, pour les pages /pays et /pays/:slug et le globe de /decouvrir.
-- Une fiche passée à actif = false disparaît du site. « slug » est l'adresse de la page (Égypte -> egypte).
create view public.v_public_info_pays as
select pays,
       trim(both '-' from regexp_replace(lower(extensions.unaccent(pays)), '[^a-z0-9]+', '-', 'g')) as slug,
       rubrique, contenu, source_url, sources, verifie_le
from public.d_info_pays
where actif and (nationalite is null or nationalite = 'française');

revoke all on public.v_public_info_pays from anon, authenticated;
grant select on public.v_public_info_pays to anon, authenticated;
