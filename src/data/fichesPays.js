// Lecture des textes de la table d_info_pays, pour les pages /pays.
// Fonctions sans dépendance au navigateur : elles servent aussi à api/pays.js.

export const normaliser = (texte) =>
  String(texte).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

// Ordre des rubriques, titre et nom de chaque champ. Un champ inconnu s'affiche avec son propre nom.
export const RUBRIQUES = {
  formalites: { titre: 'Visa et papiers', champs: { visa: 'Visa', prix_visa: 'Prix du visa', duree: 'Durée', en_ligne: 'À faire en ligne', passeport: 'Passeport', carte_identite: "Carte d'identité", long_sejour: 'Long séjour', a_savoir: 'À savoir' } },
  quand_partir: { titre: 'Quand partir', champs: { meilleure_periode: 'Meilleure période', a_eviter: 'À éviter', a_savoir: 'À savoir' } },
  fetes: { titre: 'Fêtes', champs: { annee: 'Année', a_savoir: 'À savoir' } },
  argent: { titre: 'Argent sur place', champs: { monnaie: 'Monnaie', carte_ou_especes: 'Carte ou espèces', retrait_change: 'Retraits et change', pourboire: 'Pourboire', a_savoir: 'À savoir' } },
  se_deplacer: { titre: 'Se déplacer', champs: { aeroport: "Depuis l'aéroport", taxis: 'Taxis', applis: 'Applis', en_ville: 'En ville', entre_villes: 'Entre les villes', location_voiture: 'Louer une voiture' } },
  sante: { titre: 'Santé et vaccins', champs: { vaccins_obligatoires: 'Vaccins obligatoires', vaccins_conseilles: 'Vaccins conseillés', paludisme: 'Paludisme', moustiques: 'Moustiques', eau_repas: 'Eau et repas', assurance: 'Assurance', fievre: 'Fièvre', alcool: 'Alcool', tiques: 'Tiques', chaleur: 'Chaleur', soins: 'Se soigner sur place', soins_esthetiques: 'Soins esthétiques', animaux: 'Animaux', urgence: 'Urgence' } },
  securite: { titre: 'Sécurité', champs: { niveau: 'Vigilance', risques: 'Sur place', zones_a_eviter: 'Zones à éviter', lois: 'La loi', urgence: 'Urgence' } },
  telephone: { titre: 'Téléphone et internet', champs: { operateur: 'Ton forfait', esim: 'e-SIM', compatibilite: 'Ton téléphone', reglage: 'Réglage', sim_locale: 'SIM locale', appels: 'Appels' } },
  bebe: { titre: 'Avec un bébé', champs: { papiers: 'Papiers', sante: 'Santé', sur_place: 'Sur place', moustiques: 'Moustiques', chaleur: 'Chaleur', voiture: 'En voiture' } },
  pratique: { titre: 'Langue, heure et prises', champs: { langue: 'Langue', decalage_horaire: 'Décalage horaire', prises: 'Prises' } },
  douane: { titre: 'Douane', champs: { alcool_tabac: 'Alcool et tabac', argent_liquide: 'Argent liquide', medicaments: 'Médicaments', interdits: 'Interdits', retour_france: 'Au retour en France' } },
  probleme: { titre: 'En cas de problème', champs: { urgences: 'Urgences', passeport_vole: 'Passeport volé', carte_volee: 'Carte bancaire volée', consulat: 'Consulat de France', avant_de_partir: 'Avant de partir' } },
}

/** Champs d'une rubrique dans l'ordre d'affichage : [{ cle, nom, texte }], sans ceux de « sauf ». */
export function lignes(rubrique, contenu, sauf = []) {
  if (!contenu) return []
  const noms = RUBRIQUES[rubrique]?.champs ?? {}
  const cles = [...Object.keys(noms).filter((c) => c in contenu), ...Object.keys(contenu).filter((c) => !(c in noms))]
  return cles
    .filter((c) => !sauf.includes(c) && typeof contenu[c] === 'string' && contenu[c])
    .map((c) => ({ cle: c, nom: noms[c] ?? (c[0].toUpperCase() + c.slice(1)).replaceAll('_', ' '), texte: contenu[c] }))
}

const sansPoint = (texte) => texte.trim().replace(/\.$/, '')
const majuscule = (texte) => texte.charAt(0).toUpperCase() + texte.slice(1)
export const premierePhrase = (texte) => sansPoint(String(texte ?? '').split(/\.\s+(?=[A-ZÀ-ÝŒ0-9])/)[0])
export const phrases = (texte) => String(texte ?? '').split(/(?<=\.)\s+(?=[A-ZÀ-ÝŒ])/).filter(Boolean)

/** L'essentiel d'un pays en quelques mots, pour le globe, la liste et le billet. */
export function resumer(rubriques) {
  const { formalites: f, argent: a, quand_partir: q } = rubriques
  const visa = f?.visa ?? ''
  const suite = majuscule(sansPoint(visa.replace(/^(non|oui|obligatoire)\b[\s,:]*/i, '')))
  const sansVisa = /^non\b/i.test(visa)
  return {
    visa: !visa ? null : sansVisa ? 'Pas de visa' : 'Visa obligatoire',
    visaDetail: !visa ? null : suite || (f?.duree ? sansPoint(f.duree) : ''),
    prixVisa: f?.prix_visa ? f.prix_visa.split(',')[0] : null,
    identite: /^accept/i.test(f?.carte_identite ?? ''),
    passeport: f?.passeport ?? null,
    monnaie: a?.monnaie ? sansPoint(a.monnaie.split(/[,:(]/)[0]) : null,
    paiement: a?.carte_ou_especes ? premierePhrase(a.carte_ou_especes) : null,
    periode: q?.meilleure_periode ? sansPoint(q.meilleure_periode) : null,
  }
}

const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre']
const MOTIF_MOIS = new RegExp(`\\b(${MOIS.join('|')})\\b`, 'g')

/** « Novembre à mars », « Mai-juin et septembre-octobre » -> Set des numéros de mois (0 à 11). */
export function lireMois(texte) {
  const trouves = new Set()
  for (const morceau of normaliser(texte ?? '').split(/ (?:et|ou) /)) {
    const cites = [...morceau.matchAll(MOTIF_MOIS)].map((m) => MOIS.indexOf(m[1]))
    if (!cites.length) continue
    const fin = cites[cites.length - 1]
    for (let m = cites[0]; ; m = (m + 1) % 12) {
      trouves.add(m)
      if (m === fin) break
    }
  }
  return trouves
}

/** Les 12 mois : { bon, eviter, note, fetes }. */
export function lireAnnee(quand, fetes) {
  const bons = lireMois(quand?.meilleure_periode)
  const debut = (quand?.a_eviter ?? '').split(':')[0]
  const mauvais = lireMois(debut)
  // « Juillet-août en Andalousie : … » -> « en Andalousie »
  const precision = sansPoint(debut.replace(/^.*(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)/i, '')).trim()
  const mois = MOIS.map((_, i) => ({
    bon: bons.has(i),
    eviter: !bons.has(i) && mauvais.has(i),
    note: bons.has(i) ? 'idéal' : mauvais.has(i) ? `à éviter ${precision}`.trim() : '',
    fetes: [],
  }))
  // L'année n'est pas écrite sur la fiche : les dates d'une année passée ne s'affichent donc plus.
  const perimees = Number(fetes?.annee) < new Date().getFullYear()
  for (const [nom, date] of Object.entries((!perimees && fetes?.dates) || {})) {
    const [m] = lireMois(date)
    if (m === undefined) continue
    const jour = date.replace(/\s*(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)/gi, '').trim()
    mois[m].fetes.push({ nom, jour: /^\d/.test(jour) ? `${/ au /.test(jour) ? 'du' : 'le'} ${jour}` : jour, ordre: parseInt(date.match(/\d+/)?.[0] ?? 0, 10) })
  }
  mois.forEach((m) => m.fetes.sort((a, b) => a.ordre - b.ordre))
  return mois
}

/** « SAMU : 1515. Police : 17. » ou « 112 pour tout. » -> [{ nom, numero }] */
export function lireNumeros(texte) {
  const numeros = [...String(texte ?? '').matchAll(/([^.:]+?)\s*:\s*(\d{2,5})(?!\d)/g)].map((m) => ({ nom: m[1].trim(), numero: m[2] }))
  if (numeros.length) return numeros
  const seul = String(texte ?? '').match(/(\d{2,5})\s*([^.]*)/)
  return seul ? [{ nom: majuscule(seul[2].trim() || 'Urgences'), numero: seul[1] }] : []
}

/** Trajets depuis l'aéroport : [{ ville, texte, duree, mode }]. « capitale » nomme un aéroport unique. */
export function lireAeroports(contenu, capitale) {
  const villes = contenu?.aeroports
    ? Object.entries(contenu.aeroports).sort(([a], [b]) => (b === capitale) - (a === capitale) || a.localeCompare(b, 'fr'))
    : contenu?.aeroport ? [[capitale ?? 'Le centre', contenu.aeroport]] : []
  return villes.map(([ville, texte]) => {
    const debut = texte.split(/[:.]/)[0]
    return {
      ville,
      texte,
      duree: texte.match(/(?:environ )?\d+(?: à \d+)? min(?:utes)?/)?.[0].replace('minutes', 'min') ?? null,
      mode: /\b(train|TER)\b/i.test(debut) ? 'train' : /métro/i.test(debut) ? 'metro' : /\b(aéro)?bus\b/i.test(debut) && !/aucun/i.test(debut) ? 'bus' : 'taxi',
    }
  })
}

/** Liste à cocher avant le départ, tirée des rubriques remplies. */
export function listeDepart(r) {
  const visa = r.formalites?.visa ?? ''
  const palu = /^oui/i.test(r.sante?.paludisme ?? '')
  const vaccins = /(hépatite|typho|fièvre jaune|rage)/i.test(r.sante?.vaccins_conseilles ?? '')
  return [
    r.formalites?.passeport && `${/^accept/i.test(r.formalites.carte_identite ?? '') ? "Carte d'identité ou passeport" : 'Passeport'} : ${sansPoint(r.formalites.passeport).toLowerCase()}`,
    visa && !/^non\b/i.test(visa) && `Visa : ${sansPoint(visa).toLowerCase()}`,
    // Pas de visa, mais une autorisation à demander avant (ETA, ESTA…).
    /^non\b.*\b(ETA|ESTA|autorisation)\b/i.test(visa) && `Autorisation ${visa.match(/\b(ETA|ESTA)\b/)?.[0] ?? 'de voyage'} demandée avant le départ`,
    // Formulaire à remplir en ligne (TDAC…). L'autorisation est déjà dans la ligne du dessus.
    r.formalites?.en_ligne && !/\b(ETA|ESTA|autorisation)\b/i.test(visa) && sansPoint(r.formalites.en_ligne),
    (palu || vaccins) && `Rendez-vous chez le médecin${vaccins ? ' : vaccins' : ''}${palu ? (vaccins ? ' et paludisme' : ' : paludisme') : ''}`,
    r.sante?.assurance && (/carte européenne/i.test(r.sante.assurance) ? sansPoint(r.sante.assurance) : 'Assurance avec hospitalisation et rapatriement'),
    r.telephone?.reglage && 'Forfait vérifié ou e-SIM installée',
    r.se_deplacer?.applis && 'Applis de transport installées',
    r.probleme?.avant_de_partir && sansPoint(r.probleme.avant_de_partir),
  ].filter(Boolean)
}
