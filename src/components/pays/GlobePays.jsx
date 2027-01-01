import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { normaliser, resumer } from '../../data/fichesPays'
import { PAYS, chargerPays, nomsDe, ouvrirChat, paysFixe } from './paysDuMonde'
import './pays.css'

// Globe de /decouvrir : on tape un pays ou une ville, le globe y va et l'essentiel s'affiche.
// Dessin : cobe (MIT). Sans WebGL, le contour du pays remplace le globe.

const PARIS = [48.86, 2.35]
// Boutons sous le globe : 3 au maximum, dans cet ordre, s'ils ont une fiche.
const MIS_EN_AVANT = ['Sénégal', 'Égypte', 'Espagne']
// Destinations proposées en premier quand plusieurs pays commencent par les mêmes lettres.
const COURANTS = new Set(['MA', 'TN', 'DZ', 'IT', 'PT', 'GR', 'GB', 'US', 'JP', 'TH', 'TR', 'AE', 'ID', 'ZA', 'TZ', 'MX', 'SN', 'EG', 'ES', 'CI', 'CV', 'MG', 'MU', 'HR', 'DE', 'BE', 'CH', 'CA', 'BR', 'VN', 'CN', 'IN', 'JO', 'IS', 'IE', 'NL', 'ML', 'KE'])
const angle = ([lat, lng]) => [Math.PI * 1.5 - (lng * Math.PI) / 180, (lat * Math.PI) / 180]
const rvb = (r, v, b) => [r / 255, v / 255, b / 255]
const doux = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2)
const avecWebGL = () => {
  try {
    const c = document.createElement('canvas')
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function chercher(texte, avecFiche, villes) {
  const v = normaliser(texte)
  if (!v) return []
  return PAYS.map((pays) => {
    let note = 0
    let via = ''
    ;[...nomsDe(pays), ...(villes.get(pays.iso) ?? [])].forEach((nom, i) => {
      const n = normaliser(nom)
      const s = n.startsWith(v) || (v.length > 4 && v.startsWith(n)) ? 3 : ` ${n}`.includes(` ${v}`) ? 2 : v.length > 2 && n.includes(v) ? 1 : 0
      if (s > note) { note = s; via = i ? nom : '' }
    })
    return { pays, via, note: note && note + (avecFiche.has(pays.iso) ? 0.3 : 0) + (COURANTS.has(pays.iso) ? 0.4 : 0) - (via ? 0.2 : 0) }
  }).filter((x) => x.note).sort((a, b) => b.note - a.note).slice(0, 5)
}

export default function GlobePays() {
  const [fiches, setFiches] = useState([])
  const [choisi, setChoisi] = useState(() => paysFixe(MIS_EN_AVANT[0]))
  const [saisie, setSaisie] = useState('')
  const [rang, setRang] = useState(0)
  const [ouvert, setOuvert] = useState(false)
  const [sansGlobe, setSansGlobe] = useState(false)
  const [contour, setContour] = useState(null)
  const toile = useRef(null)
  const pin = useRef(null)
  const auto = useRef(true)
  // Mouvement du globe, lu à chaque image sans repasser par React.
  const vol = useRef({ de: angle(PARIS), vers: angle(PARIS), la: angle(PARIS), debut: 0, libre: false, points: [], cible: PARIS })

  useEffect(() => { chargerPays().then(setFiches).catch((e) => console.error('Globe : fiches non lues', e)) }, [])

  const parIso = useMemo(() => new Map(fiches.map((f) => [paysFixe(f.pays)?.iso, f])), [fiches])
  const villes = useMemo(() => new Map(fiches.map((f) => [paysFixe(f.pays)?.iso, Object.keys(f.rubriques.se_deplacer?.aeroports ?? {})])), [fiches])
  const raccourcis = useMemo(() => {
    const isos = [...MIS_EN_AVANT.map((n) => paysFixe(n).iso), ...parIso.keys()].filter((iso) => parIso.has(iso))
    return [...new Set(isos)].slice(0, 3).map((iso) => PAYS.find((p) => p.iso === iso))
  }, [parIso])
  const resultats = useMemo(() => chercher(saisie, parIso, villes), [saisie, parIso, villes])
  const fiche = parIso.get(choisi.iso)
  const essentiel = fiche && resumer(fiche.rubriques)

  // Départ du globe vers le pays choisi, par le plus court chemin.
  useEffect(() => {
    const v = vol.current
    v.de = [...v.la]
    const [phi, theta] = angle([choisi.lat, choisi.lng])
    const d = phi - v.de[0]
    v.vers = [v.de[0] + Math.atan2(Math.sin(d), Math.cos(d)), theta]
    v.debut = performance.now()
    v.libre = false
    v.cible = [choisi.lat, choisi.lng]
    if (pin.current) pin.current.style.opacity = 0
  }, [choisi])
  useEffect(() => {
    vol.current.points = [...raccourcis, choisi].map((p) => ({ location: [p.lat, p.lng], size: 0.045 }))
  }, [raccourcis, choisi])

  // Passe d'un pays à l'autre tant que personne n'a touché au bloc.
  useEffect(() => {
    if (calme() || raccourcis.length < 2) return undefined
    const t = setInterval(() => {
      if (!auto.current || document.hidden) return
      setChoisi((p) => raccourcis[(raccourcis.findIndex((x) => x.iso === p.iso) + 1) % raccourcis.length])
    }, 5200)
    return () => clearInterval(t)
  }, [raccourcis])

  useEffect(() => {
    if (!sansGlobe) return undefined
    let annule = false
    setContour(null)
    fetch(`/formes-pays/${choisi.iso}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((f) => { if (!annule) setContour(f) })
      .catch(() => {})
    return () => { annule = true }
  }, [sansGlobe, choisi])

  useEffect(() => {
    if (!avecWebGL()) { setSansGlobe(true); return undefined }
    const c = toile.current
    let globe = null
    let image = 0
    let fini = false
    let visible = true
    const oeil = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    oeil.observe(c)
    import('cobe').then(({ default: creer }) => {
      if (fini) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const paris = { location: PARIS, size: 0.03, color: rvb(255, 255, 255) }
      const taille = () => c.clientWidth * dpr
      const v = vol.current
      globe = creer(c, {
        devicePixelRatio: dpr, width: taille(), height: taille(), phi: v.la[0], theta: v.la[1], dark: 0, diffuse: 1,
        mapSamples: 22000, mapBrightness: 3, shading: 0, mapFade: 0.35, baseColor: rvb(45, 63, 82), mapColor: rvb(212, 196, 176),
        markerColor: rvb(232, 115, 90), glowColor: rvb(30, 45, 61), arcColor: rvb(232, 115, 90), arcWidth: 0.7, arcHeight: 0.28,
        markerElevation: 0, markers: [paris], arcs: [],
      })
      const dessiner = (t) => {
        if (visible) {
          const x = calme() ? 1 : Math.min(Math.max((t - v.debut) / 1500, 0), 1)
          if (!v.libre) {
            const e = doux(x)
            v.la = [v.de[0] + (v.vers[0] - v.de[0]) * e, v.de[1] + (v.vers[1] - v.de[1]) * e]
            if (x >= 1 && pin.current) pin.current.style.opacity = 1
          }
          const trace = calme() ? 1 : Math.min(Math.max((t - v.debut - 350) / 1500, 0), 1)
          globe.update({ phi: v.la[0], theta: v.la[1], width: taille(), height: taille(), markers: [paris, ...v.points], arcs: [{ from: PARIS, to: v.cible, progress: doux(trace) }] })
        }
        image = requestAnimationFrame(dessiner)
      }
      image = requestAnimationFrame(dessiner)
    }).catch((e) => { console.error('Globe non affiché', e); if (!fini) setSansGlobe(true) })
    return () => { fini = true; cancelAnimationFrame(image); oeil.disconnect(); globe?.destroy() }
  }, [])

  // Le doigt ou la souris fait tourner le globe.
  const prise = useRef(null)
  const saisir = (e) => { prise.current = [e.clientX, vol.current.la[0]]; auto.current = false; e.currentTarget.setPointerCapture(e.pointerId) }
  const tourner = (e) => {
    if (!prise.current) return
    vol.current.libre = true
    vol.current.la[0] = prise.current[1] + (e.clientX - prise.current[0]) / 220
    if (pin.current) pin.current.style.opacity = 0
  }
  const lacher = () => { prise.current = null }

  const aller = (pays) => {
    auto.current = false
    setChoisi(pays)
    setSaisie('')
    setOuvert(false)
    window.gtag?.('event', 'globe_pays', { pays: pays.nom })
  }
  const surTouche = (e) => {
    const sens = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (sens && resultats.length) { e.preventDefault(); setRang((rang + sens + resultats.length) % resultats.length) }
    else if (e.key === 'Enter' && resultats[rang]) { e.preventDefault(); e.currentTarget.blur(); aller(resultats[rang].pays) }
    else if (e.key === 'Escape') { setSaisie(''); setOuvert(false) }
  }
  const montrer = ouvert && normaliser(saisie) !== ''

  return (
    <div className="fp !bg-transparent">
      <div className="fp-globe">
        <div className="fp-rech">
          <label className="fp-main" htmlFor="globe-pays">✦ on part où ?</label>
          <div className="fp-filtre">
            <Search size={20} aria-hidden="true" />
            <input
              id="globe-pays" type="text" autoComplete="off" placeholder="Un pays ou une ville" value={saisie}
              role="combobox" aria-expanded={montrer} aria-controls="globe-liste" aria-autocomplete="list" aria-activedescendant={montrer && resultats.length ? `globe-${rang}` : undefined}
              onChange={(e) => { setSaisie(e.target.value); setRang(0); setOuvert(true) }}
              onFocus={() => { auto.current = false; setOuvert(true) }} onBlur={() => setOuvert(false)} onKeyDown={surTouche}
            />
          </div>
          {montrer && (
            <ul id="globe-liste" className="fp-props" role="listbox" aria-label="Pays trouvés">
              {resultats.map((x, i) => (
                <li key={x.pays.iso} id={`globe-${i}`} role="option" aria-selected={i === rang} onPointerDown={(e) => e.preventDefault()} onClick={() => { document.activeElement?.blur(); aller(x.pays) }}>
                  {x.pays.nom}{x.via && <small>{x.via}</small>}
                </li>
              ))}
              {!resultats.length && <li className="fp-vide">Aucun pays trouvé</li>}
            </ul>
          )}
        </div>

        <div className="fp-txt">
          <div key={`${choisi.iso}${Boolean(fiche)}`} className="fp-change">
            <h3>{choisi.nom}</h3>
            {fiche ? (
              <dl>
                {essentiel.visa && <div><dt>Visa</dt><dd>{[fiche.rubriques.formalites.visa.match(/^obligatoire/i) ? 'Obligatoire' : essentiel.visa, /moins|arrivée/i.test(essentiel.visaDetail) && essentiel.visaDetail.toLowerCase()].filter(Boolean).join(', ')}</dd></div>}
                {essentiel.monnaie && <div><dt>Monnaie</dt><dd>{essentiel.monnaie}</dd></div>}
                {essentiel.periode && <div><dt>Quand partir</dt><dd>{essentiel.periode}</dd></div>}
              </dl>
            ) : fiches.length > 0 && <p>La fiche arrive bientôt. En attendant, le chat peut déjà te répondre.</p>}
            {fiche && <Link className="fp-cta" to={`/pays/${fiche.slug}`}>Voir la fiche {fiche.pays}</Link>}
            {!fiche && fiches.length > 0 && <button type="button" className="fp-cta" onClick={ouvrirChat}>Poser ma question</button>}
          </div>
          {raccourcis.length > 0 && (
            <div className="fp-villes" role="group" aria-label="Pays souvent demandés">
              {raccourcis.map((p) => <button key={p.iso} type="button" aria-pressed={p.iso === choisi.iso} onClick={() => aller(p)}>{p.nom}</button>)}
            </div>
          )}
        </div>

        <div className="fp-scene">
          {!sansGlobe && (
            <>
              <canvas ref={toile} aria-hidden="true" onPointerDown={saisir} onPointerMove={tourner} onPointerUp={lacher} onPointerCancel={lacher} />
              <span ref={pin} className="fp-pin" aria-hidden="true">{choisi.nom}</span>
            </>
          )}
          {contour && (
            <svg key={choisi.iso} className="fp-contour" viewBox={`0 0 300 ${contour.h + 120}`} aria-hidden="true">
              <path d={contour.d} fill="#e8735a" />
              <circle cx={contour.x} cy={contour.y} r="9" fill="none" stroke="#fff" strokeWidth="2" />
              <circle cx={contour.x} cy={contour.y} r="4" fill="#fff" />
            </svg>
          )}
        </div>
      </div>
    </div>
  )
}
