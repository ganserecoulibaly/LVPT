-- Nombre de posts du Comptoir par pays et titre du plus récent, lisibles sans compte.
-- Utilisée par le chat voyageurs. Ni texte, ni auteur, ni identifiant.
-- Posts d'un admin ou modérés uniquement ; « Monde » (conseils généraux) exclu.
create view public.v_public_comptoir_pays as
select upper(left(v.pays, 1)) || substr(v.pays, 2) as pays,
       count(*)::int as nb_posts,
       (array_agg(v.titre order by v.created_at desc, v.id_post))[1] as titre
from public.s_voyage_commun v
join public.lvpt l on l.id = v.pid
where v.pays <> 'Monde'
  and (l.is_admin or v.modere_le is not null)
group by 1;

revoke all on public.v_public_comptoir_pays from anon, authenticated;
grant select on public.v_public_comptoir_pays to anon, authenticated;
