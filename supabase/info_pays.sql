-- Fiches pays utilisées par le chat voyageurs (Edge Function chat-voyageurs).
-- Reconstitué le 24/12/2026 à partir de la base en production.
--
-- Une fiche = un pays + une rubrique (+ une nationalité pour les formalités).
-- Rubriques en service : « formalites » (visa, passeport, carte d'identité…) et
-- « se_deplacer » (applis, taxis, aéroports…). Voir docs/chat-voyageurs.md pour
-- le format du champ « contenu » et la façon d'ajouter une fiche.

create table if not exists public.d_info_pays (
  id_info       uuid primary key default gen_random_uuid(),
  pays          text not null,
  rubrique      text not null,
  nationalite   text,                          -- « française » pour les formalités, null si valable pour tous
  contenu       jsonb not null default '{}'::jsonb,
  source_url    text,                          -- lien de repli (ex. page France Diplomatie du pays)
  sources       jsonb,                         -- [{ "nom": "...", "url": "...", "ville": "..." }] (ville facultative)
  source_maj_le date,                          -- date de mise à jour de la source
  verifie_le    date,                          -- date de dernière vérification de la fiche
  actif         boolean not null default true, -- seules les fiches actives sont lues par le chat
  created_at    timestamptz not null default now(),
  constraint d_info_pays_unique unique nulls not distinct (pays, rubrique, nationalite)
);

-- Lecture et écriture réservées aux administrateurs. L'Edge Function lit avec la
-- clé de service, qui ne passe pas par ces règles.
alter table public.d_info_pays enable row level security;

drop policy if exists d_info_pays_admin_all on public.d_info_pays;
create policy d_info_pays_admin_all on public.d_info_pays
  for all to authenticated
  using ((select public.est_admin()))
  with check ((select public.est_admin()));

-- Aucun droit pour les visiteurs non connectés.
revoke all on public.d_info_pays from anon;

-- Fonction utilisée par la règle ci-dessus (déjà présente en base) :
--   create function public.est_admin() returns boolean
--   language sql stable security definer set search_path to 'public' as $$
--     select coalesce((select is_admin from public.lvpt where id = auth.uid()), false)
--   $$;
