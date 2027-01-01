-- Compteur des questions du chat voyageurs auxquelles aucune fiche ne répond.
-- Aucun texte de question, aucun visiteur : seulement un pays ou une compagnie, un sujet et un total par mois.
create table public.s_chat_manque (
  mois date not null,
  destination text not null,
  sujet text not null,
  repondu boolean not null,
  nb integer not null default 1,
  primary key (mois, destination, sujet, repondu)
);

comment on table public.s_chat_manque is 'Questions du chat voyageurs sans fiche, comptées par mois, destination et sujet. Aucun texte de question.';
comment on column public.s_chat_manque.repondu is 'true : réponse trouvée sans fiche (recherche ou information générale). false : le chat n''a pas pu répondre.';

alter table public.s_chat_manque enable row level security;
revoke all on public.s_chat_manque from anon, authenticated;
grant select, insert, update, delete on public.s_chat_manque to service_role;
grant select on public.s_chat_manque to authenticated;
create policy s_chat_manque_lecture_admin on public.s_chat_manque
  for select to authenticated using ((select public.est_admin()));

create function public.chat_noter_manques(p_destinations text[], p_sujets text[], p_repondus boolean[])
returns void
language sql
set search_path to ''
as $$
  insert into public.s_chat_manque (mois, destination, sujet, repondu)
  select distinct date_trunc('month', now() at time zone 'Europe/Paris')::date, m.destination, m.sujet, m.repondu
  from unnest(p_destinations, p_sujets, p_repondus) as m(destination, sujet, repondu)
  on conflict (mois, destination, sujet, repondu) do update set nb = public.s_chat_manque.nb + 1;
$$;

revoke all on function public.chat_noter_manques(text[], text[], boolean[]) from public, anon, authenticated;
grant execute on function public.chat_noter_manques(text[], text[], boolean[]) to service_role;
