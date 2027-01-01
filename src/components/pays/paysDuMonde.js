import PAYS_BRUTS from '../../data/pays.json'
import { normaliser } from '../../data/fichesPays'
import { supabase } from '../supabaseClient'

// Données fixes des pays (src/data/pays.json) et lecture des fiches dans Supabase.
export const PAYS = PAYS_BRUTS.map(([iso, nom, capitale, lat, lng, fuseau, devise]) => ({ iso, nom, capitale, lat, lng, fuseau, devise }))

// Autres façons d'écrire un pays, dans la base ou dans la recherche.
const AUTRES_NOMS = {
  US: ['USA', 'Amérique'], GB: ['Angleterre', 'Grande-Bretagne', 'Écosse'], MU: ['Maurice'], VN: ['Viêt Nam'], CZ: ['République tchèque'],
  NL: ['Hollande'], AE: ['Émirats', 'Dubaï'], KR: ['Corée'], MM: ['Myanmar'], CD: ['RDC', 'Congo-Kinshasa'], CG: ['Congo-Brazzaville'],
  ID: ['Bali', 'Lombok'], TH: ['Phuket', 'Chiang Mai'], MA: ['Marrakech', 'Casablanca', 'Agadir', 'Fès'], TZ: ['Zanzibar'],
  IT: ['Milan', 'Venise', 'Naples', 'Sicile', 'Sardaigne'], PT: ['Porto', 'Madère', 'Açores'], GR: ['Crète', 'Santorin', 'Mykonos'],
  TR: ['Istanbul', 'Cappadoce'], JP: ['Kyoto', 'Osaka'], ZA: ['Le Cap', 'Johannesburg'], MX: ['Cancún'], TN: ['Djerba'],
  SN: ['Saly', 'Casamance', 'Saint-Louis', 'Cap Skirring'], EG: ['Alexandrie', 'Assouan', 'Mer Rouge'], ES: ['Majorque', 'Canaries', 'Grenade', 'Andalousie'],
  CA: ['Montréal', 'Québec', 'Toronto'], BR: ['Rio de Janeiro'], AU: ['Sydney'], LK: ['Ceylan'], CV: ['Sal'],
}

export const nomsDe = (p) => [p.nom, p.capitale, ...(AUTRES_NOMS[p.iso] ?? [])]

const PAR_NOM = new Map(PAYS.flatMap((p) => [p.nom, ...(AUTRES_NOMS[p.iso] ?? [])].map((n) => [normaliser(n), p])))
export const paysFixe = (nom) => PAR_NOM.get(normaliser(nom)) ?? null

const grouper = (lignes) => {
  const fiches = new Map()
  for (const l of lignes) {
    if (!fiches.has(l.slug)) fiches.set(l.slug, { pays: l.pays, slug: l.slug, rubriques: {}, sources: {}, dates: [] })
    const f = fiches.get(l.slug)
    f.rubriques[l.rubrique] = l.contenu
    f.sources[l.rubrique] = l.sources?.length ? l.sources : l.source_url ? [{ nom: `France Diplomatie : ${l.pays}`, url: l.source_url }] : []
    if (l.verifie_le) f.dates.push(l.verifie_le)
  }
  return [...fiches.values()].sort((a, b) => a.pays.localeCompare(b.pays, 'fr'))
}

/** Tous les pays qui ont une fiche, avec de quoi afficher l'essentiel. Lu une seule fois par visite. */
let liste = null
export function chargerPays() {
  liste ??= supabase
    .from('v_public_info_pays')
    .select('pays, slug, rubrique, contenu')
    .in('rubrique', ['formalites', 'argent', 'quand_partir', 'se_deplacer'])
    .then(({ data, error }) => {
      if (error) throw error
      return grouper(data ?? [])
    })
    .then(null, (e) => { liste = null; throw e })
  return liste
}

/** La fiche complète d'un pays, ou null s'il n'en a pas. */
export async function chargerFiche(slug) {
  const { data, error } = await supabase.from('v_public_info_pays').select('*').eq('slug', slug)
  if (error) throw error
  return grouper(data ?? [])[0] ?? null
}

/** Ouvre la bulle du chat voyageurs (écouté par ChatVoyageurs). */
export const ouvrirChat = () => window.dispatchEvent(new Event('lvpt:ouvrir-chat'))

/** Indique au chat le pays de la fiche affichée, ou null quand on la quitte. */
export const signalerPays = (pays) => window.dispatchEvent(new CustomEvent('lvpt:pays-page', { detail: pays }))

/** Pays d'un vol enregistré : « Dakar », « Marrakech », « NRT »… -> sa fiche, ou null. */
export async function ficheDuVol(arrivee) {
  const voulu = normaliser(arrivee ?? '')
  if (!voulu) return null
  const fiches = await chargerPays()
  const directe = fiches.find((f) => {
    const noms = [f.pays, ...Object.keys(f.rubriques.se_deplacer?.aeroports ?? {}), ...(paysFixe(f.pays) ? nomsDe(paysFixe(f.pays)) : [])].map(normaliser)
    return noms.some((n) => ` ${voulu} `.includes(` ${n} `) || ` ${voulu} `.includes(` ${n.replace(/^(le|la|les) /, '')} `))
  })
  if (directe) return directe
  const code = arrivee.trim().match(/^([A-Za-z]{3})$|\(([A-Z]{3})\)/)
  if (!code) return null
  const { data } = await supabase.from('d_aeroport').select('pays_code').eq('code_iata', (code[1] ?? code[2]).toUpperCase()).maybeSingle()
  return fiches.find((f) => data && paysFixe(f.pays)?.iso === data.pays_code) ?? null
}
