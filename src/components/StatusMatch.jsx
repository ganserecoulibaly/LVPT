import React, { useMemo, useState } from 'react'
import Sidebar from './Sidebar'
import PageHeader from './PageHeader'
import Footer from './Footer'

// Page réservée à l'admin (lien AdminOnlyNavItem dans la Sidebar + AdminRoute
// dans App.jsx). Schéma des status matchs possibles à partir des statuts
// actuels : à gauche les chaînes d'hôtels, au centre les statuts détenus, à
// droite les compagnies aériennes. Infos vérifiées le 20/12/2026 : les offres
// changent souvent, mettre à jour OWNED / TARGETS ci-dessous.

const VERIFIED_ON = '20 décembre 2026'

// Statuts détenus aujourd'hui (colonne du centre)
const OWNED = [
  { id: 'radisson', program: 'Radisson Rewards', tier: 'VIP', note: 'Obtenu via Club Avolta Platinum' },
  { id: 'hilton', program: 'Hilton Honors', tier: 'Gold' },
  { id: 'marriott', program: 'Marriott Bonvoy', tier: 'Gold' },
  { id: 'accor', program: 'ALL Accor', tier: 'Gold' },
]

// Types d'offres : couleur + libellé, utilisés partout sur la page
const KINDS = {
  free: { label: 'Gratuit, ouvert', dot: 'bg-teal', badge: 'bg-teal/10 text-teal', stroke: '#4a8c7a', dash: '' },
  deadline: { label: 'Ouvert, fin proche', dot: 'bg-coral', badge: 'bg-coral/10 text-coral', stroke: '#e8735a', dash: '' },
  paid: { label: 'Payant', dot: 'bg-sand', badge: 'bg-sand/40 text-navy/70', stroke: '#b9a58c', dash: '' },
  closed: { label: 'Fermé, revient parfois', dot: 'bg-navy/25', badge: 'bg-navy/5 text-navy/50', stroke: '#1e2d3d', dash: '6 6' },
}

// Passerelles possibles (colonnes gauche et droite du schéma)
const TARGETS = [
  {
    id: 'wyndham',
    side: 'hotel',
    program: 'Wyndham Rewards',
    tier: 'Diamond',
    kind: 'free',
    from: ['radisson', 'hilton', 'marriott'],
    summary: 'Le plus haut niveau Wyndham, sans rien payer.',
    conditions: [
      'Accepte Radisson VIP, Hilton Gold et Marriott Gold.',
      'Statut d\u2019essai de 90 jours : 10 nuits Wyndham dans ce délai pour le garder.',
      'Un Diamond obtenu par match ne permet pas de passer chez Caesars Rewards.',
    ],
    url: 'https://help.wyndhamrewards.com/s/status-match',
  },
  {
    id: 'gha',
    side: 'hotel',
    program: 'GHA Discovery',
    tier: 'Platinum',
    kind: 'closed',
    from: ['hilton', 'accor'],
    summary: 'Match payant, fermé depuis le 1er septembre 2026.',
    conditions: [
      'Accor Gold et Hilton Gold donnaient Platinum.',
      '100 $ pour Platinum, dont la moitié rendue en Discovery Dollars.',
      'La dernière édition allait du 1er mai au 1er septembre 2026 ; GHA la relance régulièrement.',
    ],
    url: 'https://ghadiscovery.statusmatch.com/',
  },
  {
    id: 'rj',
    side: 'air',
    program: 'Royal Jordanian',
    tier: 'Gold Sparrow',
    alliance: 'oneworld Sapphire',
    kind: 'closed',
    from: ['radisson', 'hilton', 'marriott', 'accor'],
    summary: 'oneworld Sapphire (salons) à partir d\u2019un statut hôtelier.',
    conditions: [
      'Campagne d\u2019une semaine, terminée le 5 novembre 2026.',
      'Acceptait Radisson Premium et VIP, Accor, Hilton, Marriott, entre autres.',
      'Revient de temps en temps : à surveiller.',
    ],
    url: 'https://www.headforpoints.com/2026/11/03/british-airways-status-from-hotel-match/',
  },
  {
    id: 'paid',
    side: 'air',
    program: 'Matchs payants',
    tier: 'Vietnam, Air Astana, Kenya, KM Malta',
    kind: 'paid',
    from: ['radisson', 'hilton', 'marriott', 'accor'],
    summary: 'Acceptent un statut hôtelier, contre des frais.',
    conditions: [
      'Vietnam Airlines Lotusmiles Titanium (SkyTeam Elite) : 149 $, 12 mois. Liste des 7 programmes hôteliers acceptés à vérifier ; peut exclure les membres SkyTeam.',
      'Air Astana Nomad Club Silver ou Gold : 49 $ de frais de dossier, résidents Europe, Moyen-Orient et Asie.',
      'Kenya Airways Asante Rewards et KM Malta : payant, prix non affiché.',
    ],
    url: 'https://awardtravelfinder.com/status-match/hotel-to-airline',
  },
  {
    id: 'qatar',
    side: 'air',
    program: 'Qatar Privilege Club',
    tier: 'Silver',
    alliance: 'oneworld Ruby',
    kind: 'deadline',
    from: ['accor'],
    summary: 'Via le partenariat Accor, dernière année annoncée : 2026.',
    conditions: [
      'Lier les comptes ALL et Privilege Club (mêmes nom et prénom).',
      'Le statut arrive après un premier vol Qatar payant.',
      'Places limitées (6 600 Silver en 2026).',
    ],
    url: 'https://awardwallet.com/hotels/accor-live-limitless/qatar-airways-partnership/',
  },
]

// ---------- Géométrie du schéma (desktop) ----------
const COL_W = 250
const GAP = 110
const NODE_H = 96
const X_HOTEL = 0
const X_OWNED = COL_W + GAP
const X_AIR = 2 * (COL_W + GAP)
const WIDTH = X_AIR + COL_W
const HEIGHT = 470

const OWNED_Y = { radisson: 0, hilton: 124, marriott: 248, accor: 372 }
const TARGET_Y = { wyndham: 70, gha: 300, rj: 0, paid: 170, qatar: 370 }

function centerY(y) {
  return y + NODE_H / 2
}

function linkPath(source, target) {
  const sy = centerY(OWNED_Y[source])
  const ty = centerY(TARGET_Y[target.id])
  if (target.side === 'hotel') {
    const x1 = X_OWNED
    const x2 = X_HOTEL + COL_W
    return `M ${x1} ${sy} C ${x1 - GAP / 2} ${sy}, ${x2 + GAP / 2} ${ty}, ${x2} ${ty}`
  }
  const x1 = X_OWNED + COL_W
  const x2 = X_AIR
  return `M ${x1} ${sy} C ${x1 + GAP / 2} ${sy}, ${x2 - GAP / 2} ${ty}, ${x2} ${ty}`
}

function KindBadge({ kind }) {
  const k = KINDS[kind]
  return (
    <span className={`inline-flex items-center gap-1.5 text-[10px] font-medium px-2 py-0.5 rounded-full ${k.badge}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${k.dot}`} />
      {k.label}
    </span>
  )
}

function OwnedNode({ status, active, dimmed, onClick, style }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={style}
      className={`text-left rounded-xl border px-4 py-3 transition-all ${
        active ? 'bg-navy text-white border-navy shadow-md' : 'bg-white border-navy/15 hover:border-navy/40'
      } ${dimmed ? 'opacity-40' : ''}`}
    >
      <p className={`text-[10px] tracking-[0.15em] uppercase ${active ? 'text-white/60' : 'text-navy/40'}`}>Vous l&apos;avez</p>
      <p className="font-serif text-[15px] leading-tight mt-1">{status.program}</p>
      <p className={`text-sm font-medium ${active ? 'text-coral-light' : 'text-coral'}`}>{status.tier}</p>
    </button>
  )
}

function TargetNode({ target, active, dimmed, onClick, style }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={style}
      className={`text-left rounded-xl border px-4 py-3 bg-white transition-all ${
        active ? 'border-navy shadow-md ring-2 ring-navy/10' : 'border-navy/10 hover:border-navy/30'
      } ${dimmed ? 'opacity-35' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-serif text-[15px] leading-tight text-navy">{target.program}</p>
      </div>
      <p className="text-[13px] text-navy/70 leading-snug mt-0.5 line-clamp-2">
        {target.tier}
        {target.alliance ? ` · ${target.alliance}` : ''}
      </p>
      <div className="mt-1.5">
        <KindBadge kind={target.kind} />
      </div>
    </button>
  )
}

function Schema({ selectedOwned, selectedTarget, onSelectOwned, onSelectTarget }) {
  const linkActive = (sourceId, target) => {
    if (selectedTarget) return selectedTarget === target.id
    if (selectedOwned) return selectedOwned === sourceId
    return true
  }
  const targetDimmed = (target) => {
    if (selectedTarget) return selectedTarget !== target.id
    if (selectedOwned) return !target.from.includes(selectedOwned)
    return false
  }
  const ownedDimmed = (id) => {
    if (selectedTarget) return !TARGETS.find((t) => t.id === selectedTarget).from.includes(id)
    if (selectedOwned) return selectedOwned !== id
    return false
  }

  return (
    <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
      <div className="relative mx-auto" style={{ width: WIDTH, height: HEIGHT + 36 }}>
        {/* Titres de colonnes */}
        <p className="absolute text-[11px] tracking-[0.2em] uppercase text-navy/45" style={{ left: X_HOTEL, top: 0 }}>
          Chaînes d&apos;hôtels
        </p>
        <p className="absolute text-[11px] tracking-[0.2em] uppercase text-coral" style={{ left: X_OWNED, top: 0 }}>
          Vos statuts
        </p>
        <p className="absolute text-[11px] tracking-[0.2em] uppercase text-navy/45" style={{ left: X_AIR, top: 0 }}>
          Compagnies aériennes
        </p>

        <div className="absolute inset-x-0" style={{ top: 36, height: HEIGHT }}>
          <svg className="absolute inset-0 pointer-events-none" width={WIDTH} height={HEIGHT} aria-hidden="true">
            {TARGETS.flatMap((target) =>
              target.from.map((sourceId) => {
                const active = linkActive(sourceId, target)
                const k = KINDS[target.kind]
                return (
                  <path
                    key={`${sourceId}-${target.id}`}
                    d={linkPath(sourceId, target)}
                    fill="none"
                    stroke={k.stroke}
                    strokeWidth={active ? 2 : 1.5}
                    strokeDasharray={k.dash}
                    strokeOpacity={active ? (target.kind === 'closed' ? 0.45 : 0.85) : 0.08}
                    style={{ transition: 'stroke-opacity 150ms' }}
                  />
                )
              })
            )}
          </svg>

          {OWNED.map((status) => (
            <OwnedNode
              key={status.id}
              status={status}
              active={selectedOwned === status.id}
              dimmed={ownedDimmed(status.id)}
              onClick={() => onSelectOwned(status.id)}
              style={{ position: 'absolute', left: X_OWNED, top: OWNED_Y[status.id], width: COL_W, height: NODE_H }}
            />
          ))}

          {TARGETS.map((target) => (
            <TargetNode
              key={target.id}
              target={target}
              active={selectedTarget === target.id}
              dimmed={targetDimmed(target)}
              onClick={() => onSelectTarget(target.id)}
              style={{
                position: 'absolute',
                left: target.side === 'hotel' ? X_HOTEL : X_AIR,
                top: TARGET_Y[target.id],
                width: COL_W,
                height: NODE_H,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

function TargetCard({ target, highlight }) {
  const sources = target.from.map((id) => OWNED.find((o) => o.id === id))
  return (
    <div className={`bg-white rounded-2xl border p-5 transition-all ${highlight ? 'border-navy shadow-md' : 'border-navy/10'}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[10px] tracking-[0.15em] uppercase text-navy/40">
            {target.side === 'hotel' ? 'Hôtel' : 'Aérien'}
          </p>
          <h3 className="font-serif text-lg text-navy leading-tight mt-0.5">
            {target.program} <span className="text-coral">{target.id === 'paid' ? '' : target.tier}</span>
          </h3>
          {target.alliance && <p className="text-xs text-navy/55 mt-0.5">= {target.alliance}</p>}
        </div>
        <KindBadge kind={target.kind} />
      </div>
      <p className="text-sm text-navy/70 mt-3">{target.summary}</p>
      <ul className="mt-3 space-y-1.5">
        {target.conditions.map((c) => (
          <li key={c} className="text-[13px] text-navy/75 leading-snug flex gap-2">
            <span className="text-coral mt-[1px]">›</span>
            <span>{c}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-1.5 mt-4">
        <span className="text-[11px] text-navy/45 mr-1">Depuis :</span>
        {sources.map((s) => (
          <span key={s.id} className="text-[11px] px-2 py-0.5 rounded-full bg-cream text-navy/75">
            {s.program} {s.tier}
          </span>
        ))}
      </div>
      <a
        href={target.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-xs text-coral hover:underline mt-4"
      >
        Voir l&apos;offre
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 17 17 7M8 7h9v9" />
        </svg>
      </a>
    </div>
  )
}

const NEXT_STEPS = [
  {
    title: 'Qatar Silver avant le 31 décembre',
    text: 'Seulement si un vol Qatar payant est possible d\u2019ici là : liez d\u2019abord ALL et Privilege Club. 2026 est annoncée comme la dernière année du partenariat.',
    kind: 'deadline',
  },
  {
    title: 'Demander Wyndham Diamond',
    text: 'Gratuit, avec Radisson VIP, Hilton Gold ou Marriott Gold. À faire quand vous prévoyez 10 nuits Wyndham sur 90 jours, sinon le statut retombe.',
    kind: 'free',
  },
  {
    title: 'Surveiller Royal Jordanian et GHA',
    text: 'Les deux matchs les plus intéressants sont fermés aujourd\u2019hui mais reviennent régulièrement. Royal Jordanian donne oneworld Sapphire, utile avec vos Avios.',
    kind: 'closed',
  },
]

export default function StatusMatch() {
  const [selectedOwned, setSelectedOwned] = useState(null)
  const [selectedTarget, setSelectedTarget] = useState(null)

  function selectOwned(id) {
    setSelectedTarget(null)
    setSelectedOwned((current) => (current === id ? null : id))
  }

  function selectTarget(id) {
    setSelectedOwned(null)
    setSelectedTarget((current) => (current === id ? null : id))
  }

  const visibleTargets = useMemo(() => {
    if (selectedTarget) return TARGETS.filter((t) => t.id === selectedTarget)
    if (selectedOwned) return TARGETS.filter((t) => t.from.includes(selectedOwned))
    return TARGETS
  }, [selectedOwned, selectedTarget])

  const selectionLabel = selectedOwned
    ? (() => {
        const s = OWNED.find((o) => o.id === selectedOwned)
        return `Passerelles depuis ${s.program} ${s.tier}`
      })()
    : selectedTarget
      ? TARGETS.find((t) => t.id === selectedTarget).program
      : 'Toutes les passerelles'

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <Sidebar />

      <div className="flex-1 ml-0 sm:ml-16 px-4 sm:px-6 pt-20 sm:pt-10 pb-10">
        <div className="max-w-5xl mx-auto">
          <PageHeader />

          {/* ---------- En-tête ---------- */}
          <div className="mb-10">
            <p className="text-[11px] tracking-[0.2em] text-coral uppercase mb-3">Status match · admin</p>
            <h1 className="font-serif text-[32px] sm:text-[40px] leading-[1.1] text-navy">
              Où mènent vos statuts
            </h1>
            <p className="text-navy/65 text-[15px] leading-relaxed mt-4 max-w-2xl">
              À partir de Radisson VIP et de vos Gold chez Hilton, Marriott et Accor : le seul match gratuit ouvert
              est <strong className="text-navy font-medium">Wyndham Diamond</strong>. En aérien,{' '}
              <strong className="text-navy font-medium">Qatar Silver</strong> reste possible via Accor jusqu&apos;à fin
              2026, avec un vol Qatar payant. Le reste est payant ou fermé pour l&apos;instant.
            </p>
            <p className="text-xs text-navy/40 mt-3">Infos vérifiées le {VERIFIED_ON} · les offres changent souvent.</p>
          </div>

          {/* ---------- Schéma ---------- */}
          <div className="bg-white/60 rounded-2xl border border-navy/10 p-5 sm:p-6 mb-4">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <p className="text-sm text-navy/60">
                Cliquez sur un statut pour voir où il mène, ou sur une offre pour voir ce qui y donne accès.
              </p>
              <div className="flex flex-wrap gap-2">
                {Object.keys(KINDS).map((k) => (
                  <KindBadge key={k} kind={k} />
                ))}
              </div>
            </div>
            <Schema
              selectedOwned={selectedOwned}
              selectedTarget={selectedTarget}
              onSelectOwned={selectOwned}
              onSelectTarget={selectTarget}
            />
          </div>
          <p className="text-xs text-navy/45 mb-12">
            Vous avez aussi Club Avolta Platinum : c&apos;est lui qui vous a donné Radisson VIP.
          </p>

          {/* ---------- Détail des passerelles ---------- */}
          <div className="mb-14">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
              <h2 className="font-serif text-2xl text-navy">{selectionLabel}</h2>
              {(selectedOwned || selectedTarget) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOwned(null)
                    setSelectedTarget(null)
                  }}
                  className="text-xs text-coral hover:underline"
                >
                  Tout afficher
                </button>
              )}
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              {visibleTargets.map((t) => (
                <TargetCard key={t.id} target={t} highlight={selectedTarget === t.id} />
              ))}
            </div>
          </div>

          {/* ---------- Et ensuite ---------- */}
          <div className="mb-10">
            <p className="text-[11px] tracking-[0.2em] text-coral uppercase mb-2">Et ensuite</p>
            <h2 className="font-serif text-2xl text-navy mb-5">Ce qu&apos;il est possible de faire</h2>
            <ol className="space-y-3">
              {NEXT_STEPS.map((step, i) => (
                <li key={step.title} className="bg-white rounded-xl border border-navy/10 p-4 flex gap-4">
                  <span className="font-serif text-2xl text-navy/25 leading-none w-6 shrink-0">{i + 1}</span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-navy text-[15px]">{step.title}</p>
                      <KindBadge kind={step.kind} />
                    </div>
                    <p className="text-[13px] text-navy/70 leading-relaxed mt-1">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <Footer />
      </div>
    </div>
  )
}
