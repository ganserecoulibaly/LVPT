import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import Sidebar from '../Sidebar'
import PricingModal from '../PricingModal'
import ToolboxModal from '../ToolboxModal'
import AuthModal from '../AuthModal'
import Footer from '../Footer'
import './pays.css'

/** Vrai pour une personne connectée, faux pour un visiteur, null tant qu'on ne sait pas. */
export function useConnecte() {
  const [connecte, setConnecte] = useState(null)
  useEffect(() => {
    supabase.auth.getSession()
      .then(({ data: { session } }) => setConnecte(Boolean(session?.user)))
      .catch(() => setConnecte(false))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => setConnecte(Boolean(session?.user)))
    return () => subscription.unsubscribe()
  }, [])
  return connecte
}

const ORIGINE = 'https://levoyagepourtous.com'

/** Titre, description et adresse officielle de la page, remis comme avant en la quittant. */
export function useMeta(titre, description, chemin) {
  useEffect(() => {
    if (!titre) return undefined
    const meta = document.querySelector('meta[name="description"]')
    const lien = document.querySelector('link[rel="canonical"]')
    const avant = [document.title, meta?.content, lien?.href]
    document.title = titre
    if (meta) meta.content = description
    if (lien) lien.href = ORIGINE + chemin
    return () => {
      document.title = avant[0]
      if (meta) meta.content = avant[1]
      if (lien) lien.href = avant[2]
    }
  }, [titre, description, chemin])
}

export function Haut({ connecte, onConnexion, liste }) {
  return (
    <div className="fp-haut">
      <Link to={connecte ? '/dashboard' : '/'} className="font-serif text-lg">Le Voyage Pour Tous</Link>
      <span className="flex items-center gap-5">
        {liste && <Link to="/pays">Tous les pays</Link>}
        {connecte === false && <button type="button" onClick={onConnexion}>Se connecter</button>}
      </span>
    </div>
  )
}

/** Cadre commun : menu de l'espace membre pour une personne connectée, page simple pour un visiteur. */
export default function PagePays({ connecte, connexion, setConnexion, children }) {
  const [tarifs, setTarifs] = useState(false)
  const [outil, setOutil] = useState(null)
  return (
    <>
      <div className={`fp min-h-screen ${connecte ? 'fp-membre sm:pl-16' : ''}`}>
        {connecte && <Sidebar onLockedClick={() => setTarifs(true)} onToolboxClick={setOutil} />}
        {children}
        <Footer />
      </div>
      {connexion && <AuthModal onClose={() => setConnexion(false)} initialMode="login" />}
      {tarifs && <PricingModal onClose={() => setTarifs(false)} currentPlan="free" />}
      {outil && <ToolboxModal onClose={() => setOutil(null)} initialTab={outil} />}
    </>
  )
}
