import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { normaliser, resumer } from '../../data/fichesPays'
import { chargerPays, nomsDe, ouvrirChat, paysFixe } from './paysDuMonde'
import PagePays, { Haut, useConnecte, useMeta } from './PagePays'

// Page /pays : tous les pays qui ont une fiche, avec une recherche.
export default function ListePays() {
  const connecte = useConnecte()
  const [connexion, setConnexion] = useState(false)
  const [pays, setPays] = useState(null)
  const [erreur, setErreur] = useState(false)
  const [recherche, setRecherche] = useState('')
  useMeta('Infos pratiques par pays : visa, argent, santé — Le Voyage Pour Tous', 'Visa, passeport, argent sur place, vaccins, transports et sécurité : les infos pratiques à connaître avant de partir, pays par pays.', '/pays')

  useEffect(() => {
    chargerPays().then(setPays).catch((e) => { console.error('Liste des pays', e); setErreur(true) })
  }, [])

  const voulu = normaliser(recherche)
  const trouves = (pays ?? []).filter((f) => {
    const fixe = paysFixe(f.pays)
    const noms = [f.pays, ...(fixe ? nomsDe(fixe) : []), ...Object.keys(f.rubriques.se_deplacer?.aeroports ?? {})]
    return !voulu || noms.some((n) => ` ${normaliser(n)}`.includes(` ${voulu}`))
  })

  return (
    <PagePays connecte={connecte} connexion={connexion} setConnexion={setConnexion}>
      <section className="fp-tete">
        <div className="fp-w">
          <Haut connecte={connecte} onConnexion={() => setConnexion(true)} />
          <p className="fp-main">✦ avant de partir</p>
          <h1>Informations pays</h1>
          <div className="fp-filtre">
            <Search size={20} aria-hidden="true" />
            <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Un pays ou une ville" aria-label="Chercher un pays ou une ville" />
          </div>
        </div>
      </section>
      <section>
        <div className="fp-w">
          {erreur && <p role="alert">Les pays ne s'affichent pas pour le moment. Recharge la page dans un instant.</p>}
          {!pays && !erreur && <p className="fp-petit">Chargement…</p>}
          {pays && (
            <ul className="fp-pays">
              {trouves.map((f) => {
                const r = resumer(f.rubriques)
                return (
                  <li key={f.slug}>
                    <Link to={`/pays/${f.slug}`}>
                      <h2>{f.pays}</h2>
                      <p>{[r.visa, r.monnaie].filter(Boolean).join(' · ')}</p>
                      {r.periode && <p>{r.periode}</p>}
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
          {pays && !trouves.length && (
            <div>
              <p className="mb-4">Pas encore de fiche pour « {recherche} ». Le chat peut déjà te répondre.</p>
              <button type="button" className="fp-cta" onClick={ouvrirChat}>Poser ma question</button>
            </div>
          )}
        </div>
      </section>
    </PagePays>
  )
}
