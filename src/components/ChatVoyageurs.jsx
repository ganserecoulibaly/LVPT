import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { MessageCircle, Send, X } from 'lucide-react'
import { supabase } from './supabaseClient'
import AuthModal from './AuthModal'

// Bulle de chat « infos pratiques » (Edge Function chat-voyageurs).
//
// Phase de test : la bulle n'apparaît que pour un compte admin, sur le
// tableau de bord, car l'accueil redirige les personnes connectées.
// À l'ouverture : passer MODE_TEST à false ici ET dans l'Edge Function
// (après y avoir ajouté la limite par visiteur). La bulle s'affichera
// alors sur l'accueil, pour tout le monde.
const MODE_TEST = true
const PAGES = MODE_TEST ? ['/dashboard'] : ['/']

const MAX_CARACTERES = 1000
const ECHANGES_AVANT_INVITATION = 3

const SUGGESTIONS = [
  "Il me faut un visa pour l'Égypte ?",
  'Je pars 2 semaines au Sénégal, visa ?',
  "La carte d'identité suffit pour l'Espagne ?",
]

const formatDate = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR')

async function lireErreur(error) {
  try {
    const corps = await error.context.json()
    if (corps?.error) return corps.error
  } catch {
    // Réponse illisible ou réseau coupé : message générique ci-dessous.
  }
  return 'Le chat ne répond pas. Réessaie dans un instant.'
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
  const [autorise, setAutorise] = useState(!MODE_TEST)
  const [ouvert, setOuvert] = useState(false)
  const [messages, setMessages] = useState([]) // { role, content, sources? }
  const [saisie, setSaisie] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const [inscription, setInscription] = useState(false)
  const champRef = useRef(null)
  const filRef = useRef(null)

  const surLaPage = PAGES.includes(pathname)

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
    if (!ouvert) return undefined
    champRef.current?.focus()
    const surTouche = (e) => { if (e.key === 'Escape') setOuvert(false) }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [ouvert])

  useEffect(() => {
    if (filRef.current) filRef.current.scrollTop = filRef.current.scrollHeight
  }, [messages, envoi, erreur, ouvert])

  if (!autorise || !surLaPage) return null

  const envoyer = async (texte) => {
    const question = texte.trim()
    if (!question || envoi) return

    const avant = messages
    const suite = [...avant, { role: 'user', content: question }]
    setMessages(suite)
    setSaisie('')
    setErreur('')
    setEnvoi(true)

    let probleme = ''
    try {
      const { data, error } = await supabase.functions.invoke('chat-voyageurs', {
        body: { messages: suite.map(({ role, content }) => ({ role, content })) },
      })
      if (error) probleme = await lireErreur(error)
      else if (!data?.reponse) probleme = 'Je n\'ai pas réussi à répondre. Réessaie dans un instant.'
      else setMessages([...suite, { role: 'assistant', content: data.reponse, sources: data.sources }])
    } catch {
      probleme = 'Le chat ne répond pas. Réessaie dans un instant.'
    }

    // En cas d'échec, la question revient dans le champ pour être renvoyée.
    if (probleme) {
      setMessages(avant)
      setSaisie(question)
      setErreur(probleme)
    }
    setEnvoi(false)
    champRef.current?.focus()
  }

  const nbReponses = messages.filter((m) => m.role === 'assistant').length

  return createPortal(
    <>
      {!ouvert && (
        <button
          type="button"
          onClick={() => setOuvert(true)}
          className="fixed bottom-24 right-4 sm:bottom-6 sm:right-6 z-40 h-14 px-5 rounded-full bg-navy text-white font-sans text-sm font-medium shadow-lg hover:bg-navy-light transition-colors flex items-center gap-2"
        >
          <MessageCircle size={20} aria-hidden="true" />
          Une question sur ton voyage ?
        </button>
      )}

      {ouvert && (
        <section
          role="dialog"
          aria-label="Assistant voyage"
          className="fixed inset-0 sm:inset-auto sm:bottom-6 sm:right-6 z-50 sm:w-96 sm:h-[34rem] sm:max-h-[calc(100vh-3rem)] bg-white sm:rounded-2xl shadow-2xl border border-navy/10 flex flex-col overflow-hidden font-sans"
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
              Salut ! Dans quel pays pars-tu ? Pose-moi ta question sur le visa ou le passeport.
            </p>

            {messages.length === 0 && (
              <div className="flex flex-col items-start gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => envoyer(s)}
                    disabled={envoi}
                    className="text-left border border-navy/20 rounded-full px-4 py-2 hover:border-coral hover:text-coral transition-colors"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {messages.map((m, i) => (
              <div
                key={i}
                className={m.role === 'user'
                  ? 'ml-auto w-fit max-w-[85%] bg-navy text-white rounded-2xl rounded-tr-sm px-4 py-3'
                  : 'w-fit max-w-[85%] bg-white rounded-2xl rounded-tl-sm px-4 py-3'}
              >
                <p className="whitespace-pre-line break-words">{m.content}</p>
                {m.role === 'assistant' && <Sources sources={m.sources} />}
              </div>
            ))}

            {envoi && (
              <p className="w-fit bg-white rounded-2xl rounded-tl-sm px-4 py-3 text-navy/60">Je regarde…</p>
            )}

            {erreur && <p role="alert" className="text-red-700">{erreur}</p>}

            {nbReponses >= ECHANGES_AVANT_INVITATION && !envoi && (
              <div className="border border-coral/40 rounded-2xl px-4 py-3">
                <p>Crée ton compte gratuit pour préparer la suite de ton voyage.</p>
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
              onChange={(e) => setSaisie(e.target.value)}
              maxLength={MAX_CARACTERES}
              placeholder="Écris ta question"
              aria-label="Ta question"
              className="flex-1 min-w-0 text-base sm:text-sm text-navy bg-cream border border-navy/10 rounded-full px-4 py-2.5 focus:outline-none focus:border-coral"
            />
            <button
              type="submit"
              disabled={envoi || !saisie.trim()}
              aria-label="Envoyer"
              className="w-11 h-11 shrink-0 rounded-full bg-coral text-white flex items-center justify-center disabled:opacity-40 hover:bg-coral/90 transition-colors"
            >
              <Send size={18} aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      {inscription && <AuthModal onClose={() => setInscription(false)} initialMode="signup" />}
    </>,
    document.body,
  )
}
