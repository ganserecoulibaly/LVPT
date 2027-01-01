// Plan du site : les pages fixes et une ligne par pays qui a une fiche.
import { lireVue } from './pays.js'

const ORIGIN = 'https://levoyagepourtous.com'
const FIXES = [['/', 'weekly', '1.0'], ['/pays', 'weekly', '0.9'], ['/mentions-legales', 'yearly', '0.3'], ['/cgu', 'yearly', '0.3'], ['/cgv', 'yearly', '0.3'], ['/confidentialite', 'yearly', '0.3']]

export default async function handler(req, res) {
  const dates = new Map()
  try {
    for (const r of await lireVue('select=slug,verifie_le&order=slug,verifie_le&limit=5000')) dates.set(r.slug, r.verifie_le)
  } catch (err) {
    console.error('Plan du site : pays non lus', err) // les pages fixes restent
  }
  const lignes = [
    ...FIXES.map(([c, f, p]) => `<url><loc>${ORIGIN}${c}</loc><changefreq>${f}</changefreq><priority>${p}</priority></url>`),
    ...[...dates].map(([slug, d]) => `<url><loc>${ORIGIN}/pays/${slug}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}<changefreq>monthly</changefreq><priority>0.8</priority></url>`),
  ]
  res.setHeader('Content-Type', 'application/xml; charset=utf-8')
  res.setHeader('Cache-Control', dates.size ? 'public, s-maxage=3600, stale-while-revalidate=86400' : 'no-store')
  res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${lignes.join('\n')}\n</urlset>\n`)
}
