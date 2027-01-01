import React, { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from './supabaseClient'
import AuthModal from './AuthModal'
import FlightHotelSearch from './FlightHotelSearch'
import Footer from './Footer'
import GlobePays from './pays/GlobePays'

// Page publique unique pour le trafic des ads et des réseaux sociaux.
// Le contenu vient de deux vues Supabase lisibles sans connexion :
//   v_public_itineraire_vedette (jour 1 seulement) et v_public_posts_vedette
//   (dernier post modéré de chaque catégorie). Si une vue ne répond pas, la
//   section correspondante disparaît et le reste de la page fonctionne.

const CATEGORIES = {
  Conseil: { label: 'Conseil', badge: 'bg-teal/15 text-teal' },
  'Bon plan': { label: 'Bon plan', badge: 'bg-green-600/15 text-green-700' },
  Arnaque: { label: 'Arnaque', badge: 'bg-red-600/15 text-red-700' },
}
const ORDRE = ['Conseil', 'Bon plan', 'Arnaque']

function hasStoredSession() {
  try {
    return Object.keys(localStorage).some((k) => k.startsWith('sb-') && k.endsWith('-auth-token'))
  } catch {
    return false
  }
}

function Eyebrow({ children }) {
  return <p className="section-eyebrow text-center">{children}</p>
}

export default function PageDecouvrir() {
  const [check, setCheck] = useState(hasStoredSession() ? 'checking' : 'guest')
  const [authMode, setAuthMode] = useState(null) // null | 'signup' | 'login'
  const [showForm, setShowForm] = useState(false)
  const [destination, setDestination] = useState('')
  const rechercheRef = useRef(null)
  const location = useLocation()
  const navigate = useNavigate()
  const destinationDuChat = location.state?.destinationVol
  const [itineraire, setItineraire] = useState(null)
  const [posts, setPosts] = useState([])

  // Une personne déjà connectée est envoyée sur son tableau de bord.
  useEffect(() => {
    if (check !== 'checking') return undefined
    let cancelled = false
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!cancelled) setCheck(session ? 'authed' : 'guest')
    }).catch(() => { if (!cancelled) setCheck('guest') })
    return () => { cancelled = true }
  }, [check])

  // Arrivée depuis le bouton « billet » du chat : formulaire déplié et destination remplie.
  // L'information est ensuite retirée de l'historique, pour ne pas rouvrir au rechargement.
  useEffect(() => {
    if (check !== 'guest' || !destinationDuChat) return
    setDestination(destinationDuChat)
    setShowForm(true)
    navigate(location.pathname + location.search, { replace: true, state: null })
  }, [check, destinationDuChat])

  useEffect(() => {
    if (destination && showForm) rechercheRef.current?.scrollIntoView({ block: 'start' })
  }, [destination, showForm])

  useEffect(() => {
    let cancelled = false
    async function charger() {
      const [it, po] = await Promise.all([
        supabase.from('v_public_itineraire_vedette').select('*').order('no_ordre'),
        supabase.from('v_public_posts_vedette').select('*'),
      ])
      if (cancelled) return
      if (!it.error && it.data && it.data.length > 0) {
        const premiere = it.data[0]
        setItineraire({
          titre: premiere.titre,
          ville: premiere.ville,
          pays: premiere.pays,
          description: premiere.description,
          nbJours: Number(premiere.nb_jours) || 0,
          nbEtapes: Number(premiere.nb_etapes) || 0,
          titreJour: premiere.titre_jour,
          sousTitreJour: premiere.sous_titre_jour,
          etapes: it.data,
        })
      }
      if (!po.error && po.data) {
        const tries = ORDRE
          .map((nom) => po.data.find((p) => p.categorie === nom))
          .filter(Boolean)
        setPosts(tries)
      }
    }
    charger().catch(() => {})
    return () => { cancelled = true }
  }, [])

  if (check === 'checking') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-cream">
        <div className="w-8 h-8 border-2 border-coral border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }
  if (check === 'authed') return <Navigate to="/dashboard" replace />

  const ouvrirInscription = () => setAuthMode('signup')
  const etapesCachees = itineraire ? Math.max(itineraire.nbEtapes - itineraire.etapes.length, 0) : 0

  return (
    <div className="min-h-screen bg-cream">
      {/* En-tête */}
      <header className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
        <a href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-coral flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              <line x1="2" y1="12" x2="22" y2="12" />
            </svg>
          </div>
          <span className="font-serif text-navy font-medium text-lg">Le Voyage Pour Tous</span>
        </a>
        <button
          type="button"
          onClick={() => setAuthMode('login')}
          className="font-sans text-sm text-navy/70 hover:text-coral transition-colors"
        >
          Se connecter
        </button>
      </header>

      {/* Hero */}
      <section className="max-w-3xl mx-auto px-6 pt-12 pb-14 text-center">
        <h1 className="font-serif text-4xl md:text-6xl text-navy font-medium leading-tight mb-5">
          Voyage <em className="text-coral not-italic">mieux</em>, dépense moins
        </h1>
        <p className="section-subtitle max-w-xl mx-auto mb-8">
          Des itinéraires prêts à suivre, les conseils et les pièges des voyageurs, et la recherche de vols et d'hébergements, au même endroit.
        </p>
        <button type="button" onClick={ouvrirInscription} className="btn-primary text-base px-8 py-3.5">
          Créer mon compte gratuit
        </button>
      </section>

      {/* Un voyage en tête ? */}
      <section className="max-w-3xl mx-auto px-6 pb-14 text-center">
        <Eyebrow>✦ un voyage en tête ?</Eyebrow>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          aria-expanded={showForm}
          aria-controls="decouvrir-recherche"
          className="inline-flex items-center justify-center gap-2 bg-navy text-white font-sans font-medium px-7 py-3 rounded-full hover:bg-navy-light transition-colors"
        >
          Chercher un vol ou un hébergement
          <svg
            width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
            className={`transition-transform ${showForm ? 'rotate-180' : ''}`}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>
        {showForm && (
          <div id="decouvrir-recherche" ref={rechercheRef} className="mt-6 text-left">
            <FlightHotelSearch key={destination} source="decouvrir" destinationInitiale={destination} />
          </div>
        )}
      </section>

      {/* Infos par pays */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-14">
        <h2 className="section-title text-3xl md:text-4xl text-center mb-2">L'essentiel, pays par pays</h2>
        <p className="section-subtitle text-center max-w-xl mx-auto mb-8">Visa, monnaie, meilleure période : tape un pays, le globe t'y emmène.</p>
        <GlobePays />
      </section>

      {/* Itinéraire */}
      {itineraire && (
        <section className="max-w-3xl mx-auto px-6 pb-14">
          <Eyebrow>✦ un itinéraire pour s'inspirer</Eyebrow>
          <h2 className="section-title text-3xl md:text-4xl text-center mb-2">{itineraire.titre}</h2>
          {itineraire.description && (
            <p className="section-subtitle text-center max-w-xl mx-auto mb-8">{itineraire.description}</p>
          )}

          <div className="bg-white rounded-2xl shadow-sm border border-navy/10 p-6 md:p-8">
            <p className="font-sans text-xs uppercase tracking-widest text-navy/50 mb-1">Jour 1</p>
            {itineraire.titreJour && (
              <h3 className="font-serif text-xl text-navy font-medium mb-1">{itineraire.titreJour}</h3>
            )}
            {itineraire.sousTitreJour && (
              <p className="font-sans text-sm text-navy/60 mb-5">{itineraire.sousTitreJour}</p>
            )}
            <ol className="space-y-4">
              {itineraire.etapes.map((e, i) => (
                <li key={`${e.no_ordre}-${i}`} className="flex gap-4">
                  <span className="flex-shrink-0 w-8 h-8 rounded-full bg-coral/15 text-coral font-sans text-sm font-medium flex items-center justify-center">
                    {i + 1}
                  </span>
                  <div>
                    {e.heure && (
                      <p className="font-sans text-xs uppercase tracking-wider text-navy/50">{e.heure}</p>
                    )}
                    <p className="font-sans text-navy font-medium">{e.nom_etape}</p>
                    {e.lieu && e.lieu.trim().toLowerCase() !== (e.nom_etape || '').trim().toLowerCase() && <p className="font-sans text-sm text-navy/60">{e.lieu}</p>}
                  </div>
                </li>
              ))}
            </ol>

            {(itineraire.nbJours > 1 || etapesCachees > 0) && (
              <div className="mt-6 rounded-xl bg-cream border border-dashed border-sand p-5 text-center">
                <p className="font-sans text-navy mb-3">
                  <span aria-hidden="true">🔒 </span>
                  {itineraire.nbJours > 1 ? 'Jour 2 et toutes les étapes' : 'Toutes les étapes'} : crée ton compte gratuit
                </p>
                <button type="button" onClick={ouvrirInscription} className="btn-primary">
                  Voir l'itinéraire complet
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Comptoir */}
      {posts.length > 0 && (
        <section className="max-w-5xl mx-auto px-6 pb-14">
          <Eyebrow>✦ du comptoir voyage</Eyebrow>
          <h2 className="section-title text-3xl md:text-4xl text-center mb-8">
            Ce que les voyageurs se disent entre eux
          </h2>
          <div className="grid md:grid-cols-3 gap-5">
            {posts.map((p) => {
              const cat = CATEGORIES[p.categorie] || { label: p.categorie, badge: 'bg-navy/10 text-navy' }
              return (
                <article key={p.categorie} className="bg-white rounded-2xl shadow-sm border border-navy/10 p-6 flex flex-col">
                  <span className={`self-start font-sans text-xs font-medium px-3 py-1 rounded-full mb-3 ${cat.badge}`}>
                    {cat.label}
                  </span>
                  <h3 className="font-serif text-lg text-navy font-medium mb-2">{p.titre}</h3>
                  <p
                    className="font-sans text-sm text-navy/70 leading-relaxed mb-3"
                    style={{ display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                  >
                    {p.description}
                  </p>
                  {(p.ville || p.pays) && (
                    <p className="font-sans text-xs text-navy/50 mt-auto">
                      {[p.ville, p.pays].filter(Boolean).join(', ')}
                    </p>
                  )}
                </article>
              )
            })}
          </div>
          <p className="text-center mt-6">
            <button type="button" onClick={ouvrirInscription} className="btn-ghost">
              Voir tous les conseils
            </button>
          </p>
        </section>
      )}

      {/* Bandeau final */}
      <section className="bg-navy text-white">
        <div className="max-w-3xl mx-auto px-6 py-14 text-center">
          <h2 className="font-serif text-3xl md:text-4xl font-medium mb-3">Rejoins les voyageurs</h2>
          <p className="font-sans text-white/70 mb-7">
            Itinéraires complets, conseils et pièges à éviter. Sans carte bancaire.
          </p>
          <button type="button" onClick={ouvrirInscription} className="btn-primary text-base px-8 py-3.5">
            Créer mon compte gratuit
          </button>
        </div>
      </section>

      <Footer />

      {authMode && <AuthModal onClose={() => setAuthMode(null)} initialMode={authMode} />}
    </div>
  )
}
