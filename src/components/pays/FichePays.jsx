import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Baby, Ban, Banknote, BookUser, Bus, CarTaxiFront, ChevronDown, ChevronLeft, ChevronRight, Clock, CreditCard, Eye, HandCoins, Info, KeyRound,
  Landmark, Languages, Luggage, MapPin, MessageCircle, Plane, PlaneTakeoff, Scale, Smartphone, Stamp, Sun, TrainFront, TramFront,
} from 'lucide-react'
import { RUBRIQUES, lignes, lireAeroports, lireAnnee, lireNumeros, listeDepart, phrases, premierePhrase, resumer } from '../../data/fichesPays'
import { trouverDestination } from '../../data/destinationsChat'
import { chargerFiche, ouvrirChat, paysFixe, signalerPays } from './paysDuMonde'
import PagePays, { Haut, useConnecte, useMeta } from './PagePays'

// Page /pays/:slug. Tout vient de la table d_info_pays : une rubrique absente ne s'affiche pas,
// un pays ajouté dans la base a donc sa page sans toucher au code.

const ICONES = {
  carte_ou_especes: CreditCard, retrait_change: Landmark, pourboire: HandCoins, a_savoir: Info,
  taxis: CarTaxiFront, applis: MapPin, en_ville: Bus, entre_villes: Plane, location_voiture: KeyRound,
  risques: Eye, zones_a_eviter: Ban, lois: Scale,
  train: TrainFront, metro: TramFront, bus: Bus, taxi: CarTaxiFront,
  formalites: Stamp, telephone: Smartphone, bebe: Baby, pratique: Languages, douane: Luggage,
}
const NOMS_MOIS = ['Janv.', 'Févr.', 'Mars', 'Avril', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.']
const TAUX = ['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json', 'https://latest.currency-api.pages.dev/v1/currencies/eur.json']
const dateLongue = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const titreCourt = (texte, sinon) => { const p = premierePhrase(texte); return p && p.length <= 62 ? p : sinon }

function Icone({ cle, taille = 22 }) {
  const C = ICONES[cle] ?? Info
  return <C size={taille} strokeWidth={1.8} aria-hidden="true" />
}

function Sources({ de, sources }) {
  const vues = new Map(de.flatMap((r) => sources[r] ?? []).map((s) => [s.url, s]))
  if (!vues.size) return null
  return (
    <details className="fp-src">
      <summary>Sources</summary>
      <ul>{[...vues.values()].map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.nom}</a></li>)}</ul>
    </details>
  )
}

/** Timbre : forme du pays (public/formes-pays), capitale et cachet de départ. */
function Timbre({ fixe, pays }) {
  const [forme, setForme] = useState(null)
  useEffect(() => {
    if (!fixe) return undefined
    let annule = false
    fetch(`/formes-pays/${fixe.iso}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((f) => { if (!annule && f?.d) setForme(f) })
      .catch(() => {})
    return () => { annule = true }
  }, [fixe])
  if (!forme) return null
  const h = forme.h + 112
  const n = Math.round(h / 16.67)
  return (
    <svg className="fp-timbre" viewBox={`0 0 300 ${h}`} role="img" aria-label={`Timbre avec la forme du pays : ${pays}`}>
      <rect width="300" height={h} fill="#fffaf2" />
      <g fill="#1e2d3d">
        {Array.from({ length: 18 }, (_, i) => [0, h].map((y) => <circle key={`${i}-${y}`} cx={(300 * (i + 0.5)) / 18} cy={y} r="4.8" />))}
        {Array.from({ length: n }, (_, i) => [0, 300].map((x) => <circle key={`${i}-${x}`} cx={x} cy={(h * (i + 0.5)) / n} r="4.8" />))}
      </g>
      <rect x="15" y="15" width="270" height={h - 30} fill="#e9dcc8" />
      <path d={forme.d} fill="#b98a5a" transform="translate(4 5)" />
      <path d={forme.d} fill="#e8735a" />
      <circle cx={forme.x} cy={forme.y} r="10" fill="none" stroke="#1e2d3d" strokeWidth="2" />
      <circle cx={forme.x} cy={forme.y} r="4.5" fill="#1e2d3d" />
      <g fontFamily="Playfair Display,serif" fill="#1e2d3d">
        <text x="28" y="43" fontSize={pays.length > 14 ? 15 : 22} fontWeight="600">{pays}</text>
        <text x="28" y={h - 26} fontSize="17">{fixe.capitale}</text>
      </g>
      <g className="fp-cachet" fill="none" stroke="#1e2d3d" strokeOpacity=".62" strokeWidth="2">
        <circle cx="225" cy="75" r="42" /><circle cx="225" cy="75" r="28" />
        <path d="M128 60q12-8 24 0t24 0M128 75q12-8 24 0t24 0M128 90q12-8 24 0t24 0" />
        <g textAnchor="middle" fontFamily="Inter,sans-serif" fontSize="13" fill="#1e2d3d" fillOpacity=".75" stroke="none">
          <text x="225" y="72" fontWeight="600">PARIS</text><text x="225" y="88">{new Date().getFullYear()}</text>
        </g>
      </g>
    </svg>
  )
}

function Heure({ fixe, decalage }) {
  const lire = () => new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: fixe.fuseau }).format(new Date())
  const [heure, setHeure] = useState(lire)
  useEffect(() => {
    const t = setInterval(() => setHeure(lire()), 10000)
    return () => clearInterval(t)
  }, [fixe])
  return (
    <div className="fp-talon">
      <Clock size={22} aria-hidden="true" />
      <strong>{heure}</strong>
      <div><span>Heure de la capitale, {fixe.capitale}</span>{decalage && <span>{premierePhrase(decalage)}</span>}</div>
    </div>
  )
}

const lireNombre = (t) => parseFloat(String(t).replace(/[^\d,.]/g, '').replace(',', '.')) || 0
const ecrire = (x) => x.toLocaleString('fr-FR', { maximumFractionDigits: x >= 100 ? 0 : 2 })

/** Euros <-> monnaie du pays, au taux du jour. Rien ne s'affiche si le taux ne répond pas. */
function Convertisseur({ devise, monnaie }) {
  const sigle = /^X[OA]F$/.test(devise) ? 'FCFA' : devise
  const [taux, setTaux] = useState(null)
  const [euros, setEuros] = useState('50')
  const [local, setLocal] = useState('')
  useEffect(() => {
    let annule = false
    async function lire() {
      for (const url of TAUX) {
        try {
          const r = await fetch(url)
          const t = r.ok && (await r.json()).eur?.[devise.toLowerCase()]
          if (t) return t
        } catch { /* on essaie l'adresse suivante */ }
      }
      return null
    }
    lire().then((t) => { if (!annule && t) { setTaux(t); setLocal(ecrire(50 * t)) } })
    return () => { annule = true }
  }, [devise])
  if (!taux) return null
  const depuisEuros = (v) => { setEuros(v); setLocal(ecrire(lireNombre(v) * taux)) }
  return (
    <div className="fp-conv">
      <label htmlFor="conv-eur">Tu as</label>
      <div className="fp-champ"><input id="conv-eur" inputMode="decimal" autoComplete="off" value={euros} onChange={(e) => depuisEuros(e.target.value)} /><span>euros</span></div>
      <label htmlFor="conv-loc">Ça fait</label>
      <div className="fp-champ"><input id="conv-loc" inputMode="decimal" autoComplete="off" value={local} onChange={(e) => { setLocal(e.target.value); setEuros(ecrire(lireNombre(e.target.value) / taux)) }} /><span>{sigle}</span></div>
      <div className="fp-rapides">{['10', '20', '100', '200'].map((v) => <button key={v} type="button" onClick={() => depuisEuros(v)}>{v} €</button>)}</div>
      <p className="fp-petit mt-3">Taux du jour, hors frais : 1 € = {ecrire(taux)} {sigle}{monnaie ? ` (${monnaie.toLowerCase()})` : ''}.</p>
    </div>
  )
}

/** Rangée qui défile, avec une flèche de chaque côté quand tout ne tient pas dans la largeur. */
function Rangee({ nom, actif, children }) {
  const ref = useRef(null)
  const [bords, setBords] = useState({ deborde: false, debut: true, fin: true })
  const mesurer = () => {
    const c = ref.current
    if (!c) return
    const reste = c.scrollWidth - c.clientWidth
    setBords({ deborde: c.scrollWidth > c.parentElement.clientWidth + 8, debut: c.scrollLeft <= 2, fin: c.scrollLeft >= reste - 2 })
  }
  useEffect(() => {
    mesurer()
    const o = new ResizeObserver(mesurer)
    o.observe(ref.current)
    o.observe(ref.current.parentElement)
    return () => o.disconnect()
  }, [])
  const douceur = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')
  // L'élément choisi est ramené au milieu : jamais coupé sur un bord.
  useEffect(() => {
    const c = ref.current
    const b = c.children[actif]
    if (b) c.scrollTo({ left: b.offsetLeft - c.offsetLeft - (c.clientWidth - b.offsetWidth) / 2, behavior: douceur() })
  }, [actif])
  const glisser = (sens) => ref.current.scrollBy({ left: sens * ref.current.clientWidth * 0.7, behavior: douceur() })
  return (
    <div className="fp-rangee">
      {bords.deborde && <button type="button" className="fp-fleche" aria-label="Villes précédentes" disabled={bords.debut} onClick={() => glisser(-1)}><ChevronLeft size={22} aria-hidden="true" /></button>}
      <div className="fp-villes" role="group" aria-label={nom} ref={ref} onScroll={mesurer}>{children}</div>
      {bords.deborde && <button type="button" className="fp-fleche" aria-label="Villes suivantes" disabled={bords.fin} onClick={() => glisser(1)}><ChevronRight size={22} aria-hidden="true" /></button>}
    </div>
  )
}

function Aeroports({ trajets }) {
  const [choix, setChoix] = useState(0)
  const t = trajets[choix]
  return (
    <div className="fp-ligne">
      {trajets.length > 1 && (
        <Rangee nom="Ville d'arrivée" actif={choix}>
          {trajets.map((x, i) => <button key={x.ville} type="button" aria-pressed={i === choix} onClick={() => setChoix(i)}>{x.ville}</button>)}
        </Rangee>
      )}
      <div className="fp-trajet">
        <b>Aéroport</b>
        <div className="fp-rail"><span className="fp-train"><Icone cle={t.mode} /></span></div>
        <b>{t.ville}{t.duree && <small>{t.duree}</small>}</b>
      </div>
      <div className="fp-etapes" aria-live="polite">{phrases(t.texte).map((p) => <p key={p}>{p}</p>)}</div>
    </div>
  )
}

/** Liste à cocher, gardée dans le navigateur. */
function Depart({ slug, liste }) {
  const cle = `lvpt_depart_${slug}`
  const [faits, setFaits] = useState(() => { try { return JSON.parse(localStorage.getItem(cle)) ?? [] } catch { return [] } })
  const cocher = (texte) => {
    const suite = faits.includes(texte) ? faits.filter((f) => f !== texte) : [...faits, texte]
    setFaits(suite)
    try { localStorage.setItem(cle, JSON.stringify(suite)) } catch { /* stockage bloqué : la liste marche quand même */ }
  }
  const n = liste.filter((l) => faits.includes(l)).length
  return (
    <div className="fp-liste">
      <h3>Ta liste avant le départ</h3>
      <div className="fp-jauge"><i style={{ width: `${(n / liste.length) * 100}%` }} /></div>
      <p className="fp-petit mb-3" aria-live="polite">{n === liste.length ? 'Tout est prêt, bon voyage !' : `${n} sur ${liste.length} fait${n > 1 ? 's' : ''}`}</p>
      {liste.map((l) => (
        <label key={l}><input type="checkbox" checked={faits.includes(l)} onChange={() => cocher(l)} /><span>{l}</span></label>
      ))}
    </div>
  )
}

/** Rend les numéros « +221 33… » cliquables. */
function AvecNumeros({ texte }) {
  return texte.split(/(\+\d[\d ]{7,}\d)/).map((t, i) => (i % 2 ? <a key={i} href={`tel:${t.replace(/ /g, '')}`}>{t}</a> : t))
}

function Contenu({ fiche, connecte, setConnexion }) {
  const navigate = useNavigate()
  const r = fiche.rubriques
  const fixe = paysFixe(fiche.pays)
  const essentiel = resumer(r)
  const annee = useMemo(() => lireAnnee(r.quand_partir, r.fetes), [r])
  const destination = trouverDestination([fiche.pays])
  const ville = destination?.replace(/ \([A-Z]{3}\)$/, '')
  // La ville du bouton « Chercher un vol » d'abord, sinon la capitale.
  const premiere = ville && r.se_deplacer?.aeroports?.[ville] ? ville : fixe?.capitale
  const trajets = useMemo(() => lireAeroports(r.se_deplacer, premiere), [r, premiere])
  const liste = useMemo(() => listeDepart(r), [r])
  const numeros = lireNumeros(r.probleme?.urgences ?? r.securite?.urgence)
  const horsEuro = fixe && fixe.devise !== 'EUR'
  const moisActuel = new Date().getMonth()
  const transports = lignes('se_deplacer', r.se_deplacer, ['aeroport'])
  const tiroirs = ['formalites', 'telephone', 'bebe', 'pratique', 'douane'].filter((x) => lignes(x, r[x]).length)
  const derniere = [...fiche.dates].sort().pop()

  const menu = [
    r.quand_partir && ['quand', 'Quand partir'], r.argent && ['argent', 'Argent'], r.se_deplacer && ['bouger', 'Se déplacer'],
    r.sante && ['sante', 'Santé'], r.securite && ['securite', 'Sécurité'], tiroirs.length && ['pratique', 'Pratique'], r.probleme && ['sos', 'En cas de problème'],
  ].filter(Boolean)
  const [ici, setIci] = useState(menu[0]?.[0])
  const menuRef = useRef(null)

  // Rubrique en cours de lecture, mise en avant dans le menu.
  useEffect(() => {
    const vues = new IntersectionObserver((e) => e.forEach((x) => { if (x.isIntersecting) setIci(x.target.id) }), { rootMargin: '-30% 0px -65%' })
    menu.forEach(([id]) => { const s = document.getElementById(id); if (s) vues.observe(s) })
    return () => vues.disconnect()
  }, [fiche])
  useEffect(() => {
    const a = menuRef.current?.querySelector('[aria-current]')
    if (a) menuRef.current.scrollTo({ left: a.offsetLeft - 60, behavior: 'smooth' })
  }, [ici])

  // Un visiteur va sur le formulaire de /decouvrir, une personne connectée sur celui de son tableau de bord.
  const chercherVol = () => {
    window.gtag?.('event', 'fiche_recherche_vol', { destination })
    navigate(connecte ? '/dashboard' : '/decouvrir', { state: { destinationVol: destination } })
  }
  const allerA = (e, id) => {
    e.preventDefault()
    document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  const boutons = (
    <div className="fp-acts">
      {destination && <button type="button" className="fp-cta" onClick={chercherVol}><PlaneTakeoff size={20} aria-hidden="true" />Chercher un vol pour {ville}</button>}
      <button type="button" className={`fp-cta ${destination ? 'fp-clair' : ''}`} onClick={ouvrirChat}><MessageCircle size={20} aria-hidden="true" />Poser une question</button>
    </div>
  )

  return (
    <>
      <div className="fp-hero">
        <div className="fp-w">
          <Haut connecte={connecte} onConnexion={() => setConnexion(true)} liste />
          <div className="fp-duo">
            <div>
              <p className="fp-main">✦ avant de partir</p>
              <h1 className={fiche.pays.length > 10 ? 'fp-long' : ''}>{fiche.pays}</h1>
              <p className="fp-intro">Visa, argent, santé, transports : ce qu'il faut savoir avant de prendre l'avion.</p>
              {boutons}
            </div>
            <Timbre fixe={fixe} pays={fiche.pays} />
          </div>
        </div>
      </div>

      <div className="fp-w">
        <div className="fp-billet">
          {essentiel.visa && <div><Stamp size={22} aria-hidden="true" /><strong>{essentiel.visa}</strong><span>{essentiel.visaDetail}</span>{essentiel.prixVisa && <span>{essentiel.prixVisa}</span>}</div>}
          {essentiel.passeport && <div><BookUser size={22} aria-hidden="true" /><strong>{essentiel.identite ? "Carte d'identité ou passeport" : 'Passeport'}</strong><span>{essentiel.passeport}</span>{!essentiel.identite && <span>Carte d'identité refusée</span>}</div>}
          {essentiel.monnaie && <div><Banknote size={22} aria-hidden="true" /><strong>{essentiel.monnaie}</strong><span>{essentiel.paiement}</span></div>}
          {essentiel.periode && <div><Sun size={22} aria-hidden="true" /><strong>{essentiel.periode}</strong><span>La meilleure période</span></div>}
          {fixe && <Heure fixe={fixe} decalage={r.pratique?.decalage_horaire} />}
        </div>
      </div>

      <nav className="fp-nav" aria-label="Rubriques">
        <div className="fp-w" ref={menuRef}>
          {menu.map(([id, nom]) => <a key={id} href={`#${id}`} aria-current={ici === id || undefined} onClick={(e) => allerA(e, id)}>{nom}</a>)}
        </div>
      </nav>

      {r.quand_partir && (
        <section id="quand"><div className="fp-w">
          <p className="fp-main">✦ quand partir</p>
          <h2>{essentiel.periode ? `Le bon moment\u00a0: ${essentiel.periode.charAt(0).toLowerCase()}${essentiel.periode.slice(1)}` : 'Quand partir'}</h2>
          <div className="fp-annee">
            {annee.map((m, i) => (
              <div key={NOMS_MOIS[i]} className={`fp-mois ${m.bon ? 'fp-ok' : m.eviter ? 'fp-ko' : ''} ${i === moisActuel ? 'fp-ici' : ''}`}>
                <b>{NOMS_MOIS[i]}</b>
                <i>{[m.note, i === moisActuel && 'ce mois-ci'].filter(Boolean).join(', ')}</i>
                {m.fetes.map((f) => <em key={f.nom}>{f.nom}, {f.jour}</em>)}
              </div>
            ))}
          </div>
          <div className="fp-sous">
            {lignes('quand_partir', r.quand_partir, ['meilleure_periode']).map((l) => <p key={l.cle}><b>{l.nom} : </b>{l.texte}</p>)}
            {r.fetes?.a_savoir && <p><b>Fêtes : </b>{r.fetes.a_savoir}</p>}
          </div>
          <Sources de={['quand_partir', 'fetes']} sources={fiche.sources} />
        </div></section>
      )}

      {r.argent && (
        <section id="argent" className="fp-argent"><div className="fp-w">
          <div className={horsEuro ? 'fp-g2' : ''}>
            <div>
              <p className="fp-main">✦ argent sur place</p>
              <h2>{titreCourt(r.argent.carte_ou_especes, 'Payer sur place')}</h2>
              <ul className={`fp-faits ${horsEuro ? '' : 'fp-seul'}`}>
                {lignes('argent', r.argent).map((l) => <li key={l.cle}>{l.cle === 'monnaie' ? <Banknote size={22} strokeWidth={1.8} aria-hidden="true" /> : <Icone cle={l.cle} />}<div><b>{l.nom}</b>{l.texte}</div></li>)}
              </ul>
            </div>
            {horsEuro && <Convertisseur key={fixe.devise} devise={fixe.devise} monnaie={essentiel.monnaie} />}
          </div>
          <Sources de={['argent']} sources={fiche.sources} />
        </div></section>
      )}

      {r.se_deplacer && (
        <section id="bouger"><div className="fp-w">
          <p className="fp-main">✦ se déplacer</p>
          <h2>{trajets.length ? "De l'aéroport au centre, puis sur place" : 'Se déplacer sur place'}</h2>
          {trajets.length > 0 ? <Aeroports trajets={trajets} /> : <div className="h-6" />}
          <div className="fp-trans">
            {transports.map((l) => <div key={l.cle}><Icone cle={l.cle} taille={26} /><h3>{l.nom}</h3><p>{l.texte}</p></div>)}
          </div>
          <p className="fp-petit mt-3">Ces prix peuvent changer, vérifie-les avant de partir.</p>
          <Sources de={['se_deplacer']} sources={fiche.sources} />
        </div></section>
      )}

      {(r.sante || liste.length > 0) && (
        <section id="sante" className="fp-sante"><div className={`fp-w ${r.sante ? 'fp-g2' : ''}`}>
          {r.sante && (
            <div>
              <p className="fp-main">✦ santé</p>
              <h2>Vaccins et précautions</h2>
              <dl className="fp-rangs">{lignes('sante', r.sante, r.probleme ? ['urgence'] : []).map((l) => <div key={l.cle}><dt>{l.nom}</dt><dd>{l.texte}</dd></div>)}</dl>
              <p className="fp-petit mt-3">Demande l'avis d'un médecin ou d'un centre de vaccination avant de partir.</p>
              <Sources de={['sante']} sources={fiche.sources} />
            </div>
          )}
          {liste.length > 0 && <Depart key={fiche.slug} slug={fiche.slug} liste={liste} />}
        </div></section>
      )}

      {r.securite && (
        <section id="securite" className="fp-secu"><div className="fp-w">
          <p className="fp-main">✦ sécurité</p>
          <h2>{r.securite.niveau ? premierePhrase(r.securite.niveau).split(',')[0] : 'Sécurité'}</h2>
          {r.securite.niveau && /,/.test(premierePhrase(r.securite.niveau)) && <p className="mt-4 text-lg max-w-[62ch]">{r.securite.niveau}</p>}
          <div className="fp-cartes">
            {lignes('securite', r.securite, ['niveau', 'urgence']).map((l) => <div key={l.cle}><Icone cle={l.cle} taille={28} /><h3>{l.nom}</h3><p>{l.texte}</p></div>)}
          </div>
          <p className="mt-7"><a className="underline" href="https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/" target="_blank" rel="noopener noreferrer">Regarde les alertes du jour sur France Diplomatie</a> avant de partir.</p>
          <Sources de={['securite']} sources={fiche.sources} />
        </div></section>
      )}

      {tiroirs.length > 0 && (
        <section id="pratique"><div className="fp-w">
          <p className="fp-main">✦ bon à savoir</p>
          <h2 className="mb-6">Les détails pratiques</h2>
          <div className="fp-tiroirs">
            {tiroirs.map((x, i) => (
              <details key={x} className="fp-tiroir" open={i === 0}>
                <summary><Icone cle={x} taille={26} />{RUBRIQUES[x].titre}<ChevronDown size={22} aria-hidden="true" /></summary>
                <dl>{lignes(x, r[x]).map((l) => <div key={l.cle} className={l.texte.length > 190 ? 'fp-plein' : ''}><dt>{l.nom}</dt><dd>{l.texte}</dd></div>)}</dl>
                <Sources de={[x]} sources={fiche.sources} />
              </details>
            ))}
          </div>
        </div></section>
      )}

      {r.probleme && (
        <section id="sos" className="fp-sos"><div className="fp-w">
          <p className="fp-main">✦ en cas de problème</p>
          <h2>Les numéros à garder</h2>
          <div className="fp-nums">{numeros.map((n) => <a key={n.numero + n.nom} href={`tel:${n.numero}`}><b>{n.numero}</b>{n.nom}</a>)}</div>
          <div className="fp-g2">
            {[['passeport_vole', 'carte_volee'], ['consulat', 'avant_de_partir']].map((cles) => (
              <div key={cles[0]}>
                {lignes('probleme', r.probleme).filter((l) => cles.includes(l.cle)).map((l) => <div key={l.cle} className="fp-bloc"><h3>{l.nom}</h3><p><AvecNumeros texte={l.texte} /></p></div>)}
              </div>
            ))}
          </div>
          <Sources de={['probleme']} sources={fiche.sources} />
        </div></section>
      )}

      <section className="fp-fin"><div className="fp-w">
        <h2>{ville ? `On part à ${ville.replace(/^Le /, '')} ?`.replace('à Caire', 'au Caire') : 'On prépare la suite ?'}</h2>
        {boutons}
        <small>{derniere && `Informations mises à jour le ${dateLongue(derniere)}. `}<Link className="underline" to="/pays">Voir tous les pays</Link>. Contours : world-countries (ODbL).</small>
      </div></section>
    </>
  )
}

export default function FichePays() {
  const { slug } = useParams()
  const connecte = useConnecte()
  const [connexion, setConnexion] = useState(false)
  const [etat, setEtat] = useState({ slug: null })

  useEffect(() => {
    let annule = false
    setEtat({ slug: null })
    chargerFiche(slug)
      .then((fiche) => { if (!annule) setEtat({ slug, fiche }) })
      .catch((erreur) => { console.error('Fiche pays', erreur); if (!annule) setEtat({ slug, erreur }) })
    return () => { annule = true }
  }, [slug])

  const { fiche } = etat
  useEffect(() => {
    if (!fiche) return undefined
    signalerPays(fiche.pays)
    return () => signalerPays(null)
  }, [fiche])
  useMeta(
    fiche && `${fiche.pays} : visa, argent, santé, transports — Le Voyage Pour Tous`,
    fiche && `${fiche.pays} : visa et passeport, argent sur place, vaccins, sécurité, transports et numéros d'urgence. Les infos pratiques à connaître avant de partir.`,
    `/pays/${slug}`,
  )

  return (
    <PagePays connecte={connecte} connexion={connexion} setConnexion={setConnexion}>
      {fiche ? <Contenu key={fiche.slug} fiche={fiche} connecte={connecte} setConnexion={setConnexion} /> : (
        <section className="fp-tete min-h-[60vh]"><div className="fp-w">
          <Haut connecte={connecte} onConnexion={() => setConnexion(true)} liste />
          {!etat.slug && <p className="mt-16">Chargement…</p>}
          {etat.erreur && <p role="alert" className="mt-16">La fiche ne s'affiche pas pour le moment. Recharge la page dans un instant.</p>}
          {etat.slug && !etat.erreur && (
            <>
              <p className="fp-main">✦ bientôt</p>
              <h1>Pas encore de fiche pour ce pays</h1>
              <p className="fp-intro">En attendant, le chat peut déjà te répondre.</p>
              <div className="fp-acts">
                <button type="button" className="fp-cta" onClick={ouvrirChat}>Poser ma question</button>
                <Link className="fp-cta fp-clair" to="/pays">Voir les pays</Link>
              </div>
            </>
          )}
        </div></section>
      )}
    </PagePays>
  )
}
