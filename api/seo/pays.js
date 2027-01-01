// Version lisible sans JavaScript des pages /pays et /pays/:slug, pour les moteurs de recherche
// et les aperçus de lien. vercel.json y envoie les robots (selon leur User-Agent) ; les visiteurs
// reçoivent l'application, avec le même contenu.
import { RUBRIQUES, lignes } from '../../src/data/fichesPays.js'

const ORIGIN = 'https://levoyagepourtous.com'
const IMAGE = `${ORIGIN}/og-image.jpg`

const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export async function lireVue(parametres) {
  const base = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY
  if (!base || !key) throw new Error('Supabase non configuré')
  const r = await fetch(`${base}/rest/v1/v_public_info_pays?${parametres}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(5000),
  })
  if (!r.ok) throw new Error(`Supabase ${r.status}`)
  return r.json()
}

function rubriqueHtml({ rubrique, contenu, sources }) {
  const rangs = lignes(rubrique, contenu).map((l) => [l.nom, l.texte])
  for (const objet of [contenu?.aeroports, contenu?.dates]) {
    if (objet) rangs.push(...Object.entries(objet).map(([nom, texte]) => [contenu.aeroports ? `Aéroport, ${nom}` : nom, texte]))
  }
  if (!rangs.length) return ''
  const liens = (sources ?? []).map((s) => `<li><a href="${esc(s.url)}">${esc(s.nom)}</a></li>`).join('')
  return `<section><h2>${esc(RUBRIQUES[rubrique]?.titre ?? rubrique)}</h2><dl>${rangs.map(([n, t]) => `<dt>${esc(n)}</dt><dd>${esc(t)}</dd>`).join('')}</dl>${liens && `<p>Sources :</p><ul>${liens}</ul>`}</section>`
}

export function construirePage({ titre, description, chemin, corps }) {
  const url = ORIGIN + chemin
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titre)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:site_name" content="Le Voyage Pour Tous">
<meta property="og:type" content="article">
<meta property="og:locale" content="fr_FR">
<meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(titre)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${IMAGE}">
<meta name="twitter:card" content="summary_large_image">
</head>
<body>
<p><a href="/">Le Voyage Pour Tous</a> · <a href="/pays">Tous les pays</a></p>
${corps}
</body>
</html>`
}

export default async function handler(req, res) {
  const slug = String(req.query.slug || '')
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  try {
    if (slug) {
      const rows = /^[a-z0-9-]{1,60}$/.test(slug) ? await lireVue(`slug=eq.${slug}&select=*`) : []
      if (!rows.length) {
        res.status(404).send(construirePage({ titre: 'Fiche introuvable — Le Voyage Pour Tous', description: 'Ce pays n\'a pas encore de fiche.', chemin: '/pays', corps: '<h1>Pas encore de fiche pour ce pays</h1>' }))
        return
      }
      const { pays } = rows[0]
      const ordre = Object.keys(RUBRIQUES)
      const corps = `<h1>${esc(pays)} : infos pratiques avant de partir</h1>${rows.sort((a, b) => ordre.indexOf(a.rubrique) - ordre.indexOf(b.rubrique)).map(rubriqueHtml).join('')}`
      res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
      res.status(200).send(construirePage({
        titre: `${pays} : visa, argent, santé, transports — Le Voyage Pour Tous`,
        description: `${pays} : visa et passeport, argent sur place, vaccins, sécurité, transports et numéros d'urgence. Les infos pratiques à connaître avant de partir.`,
        chemin: `/pays/${slug}`, corps,
      }))
      return
    }
    const rows = await lireVue('rubrique=eq.formalites&select=pays,slug&order=pays')
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
    res.status(200).send(construirePage({
      titre: 'Infos pratiques par pays : visa, argent, santé — Le Voyage Pour Tous',
      description: 'Visa, passeport, argent sur place, vaccins, transports et sécurité : les infos pratiques à connaître avant de partir, pays par pays.',
      chemin: '/pays',
      corps: `<h1>Informations pays</h1><ul>${rows.map((r) => `<li><a href="/pays/${esc(r.slug)}">${esc(r.pays)}</a></li>`).join('')}</ul>`,
    }))
  } catch (err) {
    console.error('Page pays pour robots : lecture impossible', err)
    res.setHeader('Retry-After', '600')
    res.status(503).send('Indisponible pour le moment')
  }
}
