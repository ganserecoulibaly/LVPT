import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { MessageCircle, Send, X } from 'lucide-react'
import { supabase } from './supabaseClient'
import AuthModal from './AuthModal'
import PricingModal from './PricingModal'
import { saveReturnTo } from './returnTo'
import { demandeItineraire, trouverComptoir, trouverDestination } from '../data/destinationsChat'

// Bulle de chat « infos pratiques » (Edge Function chat-voyageurs).
// Affichée sur l'accueil et /decouvrir pour les visiteurs, et sur le tableau de
// bord pour les inscrits (ces deux pages y renvoient les personnes connectées).
// Les pages /pays l'affichent pour tout le monde et l'ouvrent avec l'événement « lvpt:ouvrir-chat ».
//
// MODE_TEST à true : seul un compte admin voit la bulle. À changer ici ET
// dans l'Edge Function.
const MODE_TEST = false
const PAGES = ['/', '/decouvrir', '/dashboard']

// Variable posée par CookieConsent tant que son bandeau est affiché.
const AU_DESSUS_DU_BANDEAU = { marginBottom: 'var(--bandeau-cookies, 0px)' }

const MAX_CARACTERES = 1000
const ECHANGES_AVANT_INVITATION = 3
const CLE_VISITEUR = 'lvpt_chat_visiteur'

// Le choix d'une catégorie se fait dans la page, sans appeler le chat :
// il ne compte donc pas dans les questions du jour.
const CATEGORIES = [
  { emoji: '🛂', nom: 'Visa et passeport', pays: ['Égypte', 'Sénégal', 'Espagne'] },
  { emoji: '☀️', nom: 'Quand partir', pays: ['Sénégal', 'Égypte', 'Espagne'] },
  { emoji: '🚕', nom: 'Se déplacer', pays: ['Égypte', 'Sénégal', 'Espagne'] },
  { emoji: '💶', nom: 'Argent sur place', pays: ['Sénégal', 'Égypte', 'Espagne'] },
]

// Question posée depuis une fiche pays : le chat reçoit le pays de la page avec elle, sans que le visiteur le voie.
// Une seule fois tant que la page ne change pas, et jamais si la question dépasse alors la longueur permise.
function pourLeChat(messages) {
  let page = null
  return messages.map(({ role, content, page: p }) => {
    if (role !== 'user') return { role, content }
    const note = p && p !== page ? `\n\n(Je regarde la page « ${p} » du site. Si ma question parle d'un autre pays ou d'un autre lieu, ne tiens pas compte de cette page.)` : ''
    page = p ?? page
    return { role, content: content.length + note.length <= MAX_CARACTERES ? content + note : content }
  })
}

const formatDate = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR')

// Identifiant aléatoire du navigateur, pour compter les questions d'un visiteur sans compte.
let visiteurEnMemoire = null
function lireVisiteur() {
  if (visiteurEnMemoire) return visiteurEnMemoire
  try {
    visiteurEnMemoire = localStorage.getItem(CLE_VISITEUR)
    if (!visiteurEnMemoire) {
      visiteurEnMemoire = crypto.randomUUID()
      localStorage.setItem(CLE_VISITEUR, visiteurEnMemoire)
    }
  } catch {
    // Stockage bloqué : le serveur comptera par connexion.
  }
  return visiteurEnMemoire
}

async function lireErreur(error) {
  try {
    const corps = await error.context.json()
    if (corps?.limite) return { limite: corps.limite }
    if (corps?.error) return { texte: corps.error }
  } catch {
    // Réponse illisible ou réseau coupé : message générique ci-dessous.
  }
  return { texte: 'Le chat ne répond pas. Réessaie dans un instant.' }
}

function Puce({ children, ...props }) {
  return (
    <button
      type="button"
      className="text-left border border-navy/20 bg-white rounded-full px-4 py-2 hover:border-coral hover:text-coral transition-colors"
      {...props}
    >
      {children}
    </button>
  )
}

function Sources({ sources }) {
  if (!sources?.length) return null
  return (
    <div className="mt-2 pt-2 border-t border-navy/10 text-xs text-navy/60 space-y-1">
      <p>{sources.length > 1 ? 'Sources :' : 'Source :'}</p>
      {sources.map((s) => (
        <p key={s.url}>
          <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-coral break-words">
            {s.titre}
          </a>
          {s.verifie_le && ` (vérifié le ${formatDate(s.verifie_le)})`}
        </p>
      ))}
    </div>
  )
}

export default function ChatVoyageurs() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [autorise, setAutorise] = useState(!MODE_TEST)
  const [ouvert, setOuvert] = useState(false)
  const [messages, setMessages] = useState([]) // { role, content, page?, sources?, vol?, itineraires? }
  const [saisie, setSaisie] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const [inscription, setInscription] = useState(false)
  const [tarifs, setTarifs] = useState(false)
  const [connecte, setConnecte] = useState(false)
  const [categorie, setCategorie] = useState(null)
  const [choix, setChoix] = useState(true) // les catégories sont affichées
  const [limite, setLimite] = useState(null) // 'visiteur' | 'inscrit'
  const [lignesComptoir, setLignesComptoir] = useState(null) // posts du Comptoir par pays
  const [paysPage, setPaysPage] = useState(null) // pays de la fiche ouverte
  const champRef = useRef(null)
  const filRef = useRef(null)

  const surPays = /^\/pays(\/|$)/.test(pathname)
  const surLaPage = PAGES.includes(pathname) || surPays
  // Sur mobile, /decouvrir et /pays gardent une bulle ronde : elle cacherait sinon le contenu.
  const compacte = pathname === '/decouvrir' || surPays

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_evenement, session) => {
      setConnecte(Boolean(session?.user))
      // Nouvelle inscription : la limite des visiteurs ne s'applique plus.
      if (session?.user) setLimite((l) => (l === 'visiteur' ? null : l))
    })
    return () => subscription.unsubscribe()
  }, [])

  // En phase de test, seul un admin voit la bulle. L'Edge Function refait
  // la même vérification côté serveur.
  useEffect(() => {
    if (!MODE_TEST || !surLaPage) return undefined
    let annule = false
    async function verifier() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user) return false
      const { data } = await supabase.from('lvpt').select('is_admin').eq('id', session.user.id).single()
      return data?.is_admin === true
    }
    verifier()
      .then((ok) => { if (!annule) setAutorise(ok) })
      .catch(() => { if (!annule) setAutorise(false) })
    return () => { annule = true }
  }, [surLaPage])

  useEffect(() => {
    const ouvrir = () => setOuvert(true)
    const changerPays = (e) => setPaysPage(e.detail)
    window.addEventListener('lvpt:ouvrir-chat', ouvrir)
    window.addEventListener('lvpt:pays-page', changerPays)
    return () => {
      window.removeEventListener('lvpt:ouvrir-chat', ouvrir)
      window.removeEventListener('lvpt:pays-page', changerPays)
    }
  }, [])

  useEffect(() => {
    if (!ouvert) return undefined
    champRef.current?.focus()
    const surTouche = (e) => { if (e.key === 'Escape') setOuvert(false) }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [ouvert])

  const nbReponses = messages.filter((m) => m.role === 'assistant').length
  // Une seule invitation à la fois : l'encadré des itinéraires remplace les autres.
  const invitation = nbReponses >= ECHANGES_AVANT_INVITATION && !messages[messages.length - 1]?.itineraires

  // Nombre de posts par pays (vue publique). Si elle ne répond pas, l'invitation générale reste.
  useEffect(() => {
    if (!invitation || lignesComptoir) return
    supabase.from('v_public_comptoir_pays').select('pays, nb_posts, titre')
      .then(({ data, error }) => setLignesComptoir(error ? [] : data ?? []))
  }, [invitation, lignesComptoir])

  useEffect(() => {
    if (filRef.current) filRef.current.scrollTop = filRef.current.scrollHeight
  }, [messages, envoi, erreur, ouvert, categorie, choix, limite, lignesComptoir])

  if (!autorise || !surLaPage) return null

  const envoyer = async (texte) => {
    const saisi = texte.trim()
    if (!saisi || envoi || limite) return
    const question = categorie ? `${categorie.nom} : ${saisi}` : saisi

    // Trop long : on répond ici, sans appeler le chat ni compter de question.
    if (question.length > MAX_CARACTERES) {
      setErreur(`Ton message est trop long : ${question.length} caractères, pour ${MAX_CARACTERES} maximum. Raccourcis-le et renvoie-le.`)
      return
    }

    const avant = messages
    const suite = [...avant, { role: 'user', content: question, page: paysPage }]
    setMessages(suite)
    setSaisie('')
    setCategorie(null)
    setChoix(false)
    setErreur('')
    setEnvoi(true)

    let probleme = null
    try {
      const { data, error } = await supabase.functions.invoke('chat-voyageurs', {
        body: { messages: pourLeChat(suite), visiteur: lireVisiteur() },
      })
      if (error) probleme = await lireErreur(error)
      else if (!data?.reponse) probleme = { texte: 'Je n\'ai pas réussi à répondre. Réessaie dans un instant.' }
      else {
        // Billet d'avion : proposé une seule fois par conversation.
        // Demande d'itinéraire : l'encadré dédié passe avant.
        const itineraires = demandeItineraire(question)
        const vol = itineraires || avant.some((m) => m.vol)
          ? null
          : trouverDestination(suite.filter((m) => m.role === 'user').map((m) => m.content))
        setMessages([...suite, { role: 'assistant', content: data.reponse, sources: data.sources, vol, itineraires }])
      }
    } catch {
      probleme = { texte: 'Le chat ne répond pas. Réessaie dans un instant.' }
    }

    // En cas d'échec, la question revient dans le champ pour être renvoyée.
    if (probleme) {
      setMessages(avant)
      setSaisie(saisi)
      setCategorie(categorie)
      if (probleme.limite) setLimite(probleme.limite)
      else setErreur(probleme.texte)
    }
    setEnvoi(false)
    champRef.current?.focus()
  }

  // Un visiteur va sur le formulaire de /decouvrir ; une personne connectée, qui en serait
  // renvoyée, ouvre le même formulaire sur son tableau de bord.
  const chercherVol = (destination) => {
    window.gtag?.('event', 'chat_recherche_vol', { destination })
    setOuvert(false)
    navigate(connecte ? '/dashboard' : '/decouvrir', { state: { destinationVol: destination } })
  }

  const choisirCategorie = (c) => {
    setCategorie(c)
    setChoix(false)
    setErreur('')
    // Présent seulement si le visiteur a accepté la mesure d'audience.
    window.gtag?.('event', 'chat_categorie', { categorie: c.nom })
    champRef.current?.focus()
  }

  const comptoir = invitation && lignesComptoir
    ? trouverComptoir(messages.filter((m) => m.role === 'user').map((m) => m.content), lignesComptoir)
    : null

  // Visiteur : après son inscription, il arrive sur les posts du pays.
  const ouvrirComptoir = () => {
    const chemin = `/voyage-commun?pays=${encodeURIComponent(comptoir.pays)}`
    window.gtag?.('event', 'chat_comptoir', { pays: comptoir.pays })
    if (connecte) {
      setOuvert(false)
      navigate(chemin)
    } else {
      saveReturnTo(chemin)
      setInscription(true)
    }
  }

  const ouvrirItineraires = () => {
    window.gtag?.('event', 'chat_itineraires')
    if (connecte) {
      setOuvert(false)
      navigate('/itineraires')
    } else {
      saveReturnTo('/itineraires')
      setInscription(true)
    }
  }

  return createPortal(
    <>
      {!ouvert && (
        <button
          type="button"
          onClick={() => setOuvert(true)}
          style={AU_DESSUS_DU_BANDEAU}
          className={`fixed right-4 sm:bottom-6 sm:right-6 z-40 h-14 rounded-full bg-navy text-white font-sans text-sm font-medium shadow-lg hover:bg-navy-light transition-colors flex items-center justify-center gap-2 sm:w-auto sm:px-5 ${compacte ? 'bottom-4 w-14' : 'bottom-24 px-5'}`}
        >
          <MessageCircle size={20} aria-hidden="true" />
          <span className={compacte ? 'sr-only sm:not-sr-only' : ''}>Une question sur ton voyage ?</span>
        </button>
      )}

      {ouvert && (
        <section
          role="dialog"
          aria-label="Assistant voyage"
          style={AU_DESSUS_DU_BANDEAU}
          className="fixed inset-0 sm:inset-auto sm:bottom-6 sm:right-6 z-50 sm:w-96 sm:h-[34rem] sm:max-h-[calc(100vh-3rem-var(--bandeau-cookies,0px))] bg-white sm:rounded-2xl shadow-2xl border border-navy/10 flex flex-col overflow-hidden font-sans"
        >
          <header className="bg-navy text-white px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <p className="font-serif text-lg leading-tight">Assistant voyage</p>
              <p className="text-xs text-white/70">Je suis une IA, je peux me tromper.</p>
            </div>
            <button
              type="button"
              onClick={() => setOuvert(false)}
              aria-label="Fermer le chat"
              className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </header>

          <div ref={filRef} aria-live="polite" className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-cream text-sm text-navy">
            <p className="max-w-[85%] bg-white rounded-2xl rounded-tl-sm px-4 py-3">
              Salut ! Tu prépares un voyage ? Choisis un sujet ou pose-moi ta question.
            </p>

            {messages.map((m, i) => (
              <React.Fragment key={i}>
                <div
                  className={m.role === 'user'
                    ? 'ml-auto w-fit max-w-[85%] bg-navy text-white rounded-2xl rounded-tr-sm px-4 py-3'
                    : 'w-fit max-w-[85%] bg-white rounded-2xl rounded-tl-sm px-4 py-3'}
                >
                  <p className="whitespace-pre-line break-words">{m.content}</p>
                  {m.role === 'assistant' && <Sources sources={m.sources} />}
                </div>
                {m.vol && (
                  <button
                    type="button"
                    onClick={() => chercherVol(m.vol)}
                    className="w-full text-left bg-coral text-white font-medium rounded-2xl px-4 py-3 hover:bg-coral/90 transition-colors"
                  >
                    <span aria-hidden="true">✈️</span> Je te cherche un billet pour {m.vol.replace(/ \([A-Z]{3}\)$/, '')} ? C'est gratuit
                  </button>
                )}
                {m.itineraires && (
                  <div className="border border-coral/40 rounded-2xl px-4 py-3">
                    <p>
                      <span aria-hidden="true">🗺️</span> {connecte
                        ? 'Retrouve les itinéraires jour par jour sur le site.'
                        : 'Avec un compte gratuit, tu vois les 3 derniers itinéraires publiés. Pour les voir tous, il faut un abonnement.'}
                    </p>
                    <button
                      type="button"
                      onClick={ouvrirItineraires}
                      className="mt-2 font-medium text-coral underline underline-offset-4"
                    >
                      {connecte ? 'Voir les itinéraires' : 'Créer mon compte gratuit'}
                    </button>
                  </div>
                )}
              </React.Fragment>
            ))}

            {envoi && (
              <p className="w-fit bg-white rounded-2xl rounded-tl-sm px-4 py-3 text-navy/60">Je regarde…</p>
            )}

            {erreur && <p role="alert" className="text-red-700">{erreur}</p>}

            {choix && !limite && !envoi && (
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => (
                  <Puce key={c.nom} onClick={() => choisirCategorie(c)}>
                    <span aria-hidden="true">{c.emoji}</span> {c.nom}
                  </Puce>
                ))}
              </div>
            )}

            {categorie && !limite && !envoi && (
              <div className="space-y-2">
                <p className="w-fit max-w-[85%] bg-white rounded-2xl rounded-tl-sm px-4 py-3">
                  {categorie.emoji} {categorie.nom} : pour quel pays ?
                </p>
                <div className="flex flex-wrap gap-2">
                  {[...new Set([paysPage, ...categorie.pays])].filter(Boolean).map((p) => <Puce key={p} onClick={() => envoyer(p)}>{p}</Puce>)}
                </div>
              </div>
            )}

            {!choix && !limite && !envoi && (messages.length > 0 || categorie) && (
              <button
                type="button"
                onClick={() => { setCategorie(null); setChoix(true) }}
                className="text-navy/60 underline underline-offset-4 hover:text-coral"
              >
                Choisir un autre sujet
              </button>
            )}

            {limite === 'inscrit' && (
              <div className="border border-coral/40 rounded-2xl px-4 py-3">
                <p>Tu as utilisé tes 15 questions du jour. Reviens demain, ou passe à un abonnement pour ne plus avoir de limite.</p>
                <button
                  type="button"
                  onClick={() => setTarifs(true)}
                  className="mt-2 font-medium text-coral underline underline-offset-4"
                >
                  Voir les abonnements
                </button>
              </div>
            )}

            {comptoir && !limite && !envoi && (
              <div className="border border-coral/40 rounded-2xl px-4 py-3">
                <p>
                  <span aria-hidden="true">💬</span> {comptoir.pays} : {comptoir.nb_posts > 1
                    ? `${comptoir.nb_posts} conseils à lire, dont « ${comptoir.titre} ».`
                    : `un conseil à lire, « ${comptoir.titre} ».`}
                </p>
                <button
                  type="button"
                  onClick={ouvrirComptoir}
                  className="mt-2 font-medium text-coral underline underline-offset-4"
                >
                  {connecte ? 'Voir les conseils' : 'Les lire avec un compte gratuit'}
                </button>
              </div>
            )}

            {!connecte && !envoi && (limite === 'visiteur' || (invitation && lignesComptoir && !comptoir)) && (
              <div className="border border-coral/40 rounded-2xl px-4 py-3">
                <p>
                  {limite === 'visiteur'
                    ? 'Tu as utilisé tes 5 questions du jour. Crée ton compte gratuit pour en avoir 15 par jour.'
                    : 'Crée ton compte gratuit pour préparer la suite de ton voyage, avec 15 questions par jour.'}
                </p>
                <button
                  type="button"
                  onClick={() => setInscription(true)}
                  className="mt-2 font-medium text-coral underline underline-offset-4"
                >
                  Créer mon compte
                </button>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); envoyer(saisie) }}
            className="p-3 border-t border-navy/10 flex items-center gap-2"
          >
            <input
              ref={champRef}
              value={saisie}
              onChange={(e) => { setSaisie(e.target.value); setErreur('') }}
              placeholder={categorie ? 'Écris le pays' : 'Écris ta question'}
              disabled={Boolean(limite)}
              aria-label="Ta question"
              className="flex-1 min-w-0 text-base sm:text-sm text-navy bg-cream border border-navy/10 rounded-full px-4 py-2.5 focus:outline-none focus:border-coral"
            />
            <button
              type="submit"
              disabled={envoi || Boolean(limite) || !saisie.trim()}
              aria-label="Envoyer"
              className="w-11 h-11 shrink-0 rounded-full bg-coral text-white flex items-center justify-center disabled:opacity-40 hover:bg-coral/90 transition-colors"
            >
              <Send size={18} aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      {inscription && <AuthModal onClose={() => setInscription(false)} initialMode="signup" />}
      {tarifs && <PricingModal onClose={() => setTarifs(false)} currentPlan="free" />}
    </>,
    document.body,
  )
}
