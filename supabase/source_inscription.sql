-- Provenance des inscrits (migration source_inscription, appliquée le 28/10/2026).
-- Valeur envoyée par le site à l'inscription (ex. « tiktok / bio ») ; null pour Google
-- tant que la 1re connexion ne l'a pas complétée (composant AttributionSync).
alter table public.lvpt add column if not exists source_inscription text;

create or replace function public.handle_new_lvpt_user()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare
  v_full text := nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', '')), '');
  v_prenom text;
  v_nom text;
begin
  -- Prénom / nom : champs du formulaire, sinon champs Google (given_name, family_name, full_name, name).
  v_prenom := coalesce(
    nullif(new.raw_user_meta_data->>'first_name', ''),
    nullif(new.raw_user_meta_data->>'given_name', ''),
    case when v_full is not null then split_part(v_full, ' ', 1) end
  );
  v_nom := coalesce(
    nullif(new.raw_user_meta_data->>'last_name', ''),
    nullif(new.raw_user_meta_data->>'family_name', ''),
    case when v_full is not null and position(' ' in v_full) > 0
         then trim(substr(v_full, position(' ' in v_full) + 1)) end
  );

  insert into public.lvpt (id, nom, prenom, email, telephone, optin_newsletter, ville_depart_fav, pays_depart_fav, source_inscription)
  values (
    new.id,
    v_nom,
    v_prenom,
    new.email,
    new.raw_user_meta_data->>'phone',
    coalesce((new.raw_user_meta_data->>'newsletter_opt_in')::boolean, false),
    new.raw_user_meta_data->>'ville_depart_fav',
    new.raw_user_meta_data->>'pays_depart_fav',
    nullif(left(new.raw_user_meta_data->>'source_inscription', 120), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;

-- Branchement : déclencheur on_auth_user_created_lvpt sur auth.users (après insertion).
-- Version alignée sur la base en production le 24/12/2026.
