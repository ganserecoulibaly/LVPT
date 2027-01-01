-- Jours et étapes : lisibles seulement si l'itinéraire l'est (même règle que s_itineraire).
-- Avant, tout compte connecté pouvait lire les étapes des itinéraires payants.
-- Appliqué en production le 01/01/2027.
alter policy s_itineraire_jour_select_all on public.s_itineraire_jour
  using (public.can_access_itineraire(id_itineraire));
alter policy s_itineraire_jour_select_all on public.s_itineraire_jour
  rename to s_itineraire_jour_select_access;

alter policy s_itineraire_step_select_all on public.s_itineraire_step
  using (exists (
    select 1 from public.s_itineraire_jour j
    where j.id_jour = s_itineraire_step.id_jour
      and public.can_access_itineraire(j.id_itineraire)
  ));
alter policy s_itineraire_step_select_all on public.s_itineraire_step
  rename to s_itineraire_step_select_access;
