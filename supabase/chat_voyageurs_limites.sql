-- Limites de questions du chat voyageurs.
-- Une ligne = un compteur par jour (heure de Paris). « cle » ne contient jamais
-- d'adresse IP en clair, seulement une empreinte calculée par l'Edge Function.
create table public.s_chat_compteur (
  jour date not null,
  cle text not null,
  nb integer not null default 0,
  primary key (jour, cle)
);

comment on table public.s_chat_compteur is 'Compteurs quotidiens du chat voyageurs, effacés après 2 jours';

alter table public.s_chat_compteur enable row level security;
revoke all on public.s_chat_compteur from anon, authenticated;
grant select, insert, update, delete on public.s_chat_compteur to service_role;

-- Compte une question sur toutes les clés, ou sur aucune si une limite est atteinte.
-- Renvoie la première clé bloquée, sinon null.
create function public.chat_consommer(p_cles text[], p_limites integer[])
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_jour date := (now() at time zone 'Europe/Paris')::date;
  v_bloquee text;
begin
  perform pg_advisory_xact_lock(hashtext('chat_consommer'));

  delete from public.s_chat_compteur where jour < v_jour - 1;

  select l.cle into v_bloquee
  from unnest(p_cles, p_limites) with ordinality as l(cle, limite, rang)
  join public.s_chat_compteur c on c.jour = v_jour and c.cle = l.cle
  where c.nb >= l.limite
  order by l.rang
  limit 1;

  if v_bloquee is not null then
    return v_bloquee;
  end if;

  insert into public.s_chat_compteur (jour, cle, nb)
  select v_jour, k, 1 from unnest(p_cles) as k
  on conflict (jour, cle) do update set nb = public.s_chat_compteur.nb + 1;

  return null;
end;
$$;

-- Rend une question au visiteur quand le chat n'a pas réussi à répondre.
create function public.chat_rendre(p_cles text[])
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.s_chat_compteur
  set nb = greatest(nb - 1, 0)
  where jour = (now() at time zone 'Europe/Paris')::date and cle = any(p_cles);
$$;

revoke all on function public.chat_consommer(text[], integer[]) from public, anon, authenticated;
revoke all on function public.chat_rendre(text[]) from public, anon, authenticated;
grant execute on function public.chat_consommer(text[], integer[]) to service_role;
grant execute on function public.chat_rendre(text[]) to service_role;
