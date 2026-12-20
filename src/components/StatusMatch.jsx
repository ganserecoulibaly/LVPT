import React, { useMemo, useState } from 'react'
import Sidebar from './Sidebar'
import PageHeader from './PageHeader'
import Footer from './Footer'

// Page réservée à l'admin (lien AdminOnlyNavItem dans la Sidebar + AdminRoute
// dans App.jsx). Schéma des status matchs possibles à partir des statuts
// actuels : vos statuts à gauche (point de départ), à droite les chaînes d'hôtels
// puis les compagnies aériennes. Infos vérifiées le 20/12/2026 : les offres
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

// Passerelles possibles (colonnes gauche et droite du schéma).
// group: 'skyteam' | 'oneworld' = alliance de la compagnie, mise en évidence sur la page.
const ALL_OWNED = ['radisson', 'hilton', 'marriott', 'accor']

const TARGETS = [
  // ---------- Hôtels ----------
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
    apply: [{ label: 'Faire la demande', href: 'https://help.wyndhamrewards.com/s/status-match' }],
  },
  {
    id: 'bestwestern',
    side: 'hotel',
    program: 'Best Western Rewards',
    tier: 'Jusqu\u2019à Diamond Select',
    kind: 'free',
    from: ALL_OWNED,
    summary: 'Gratuit, sans nuit à faire, valable jusqu\u2019à fin 2027.',
    conditions: [
      'Accepte le statut élite de n\u2019importe quelle chaîne : niveau équivalent, jamais au-dessus.',
      'Des membres Marriott Gold ou Hilton Gold ont obtenu Diamond ou Diamond Select.',
      'Un match fait en 2026 reste valable jusqu\u2019au 31 décembre 2027.',
      'Best Western Rewards devient WorldHotels Rewards le 5 janvier 2027 (3 niveaux au lieu de 5).',
    ],
    url: 'https://www.bestwestern.com/de_DE/best-western-rewards/status-match.html',
    apply: [{ label: 'Faire la demande', href: 'https://www.bestwestern.com/en_US/best-western-rewards/status-match.html' }],
  },
  {
    id: 'choice',
    side: 'hotel',
    program: 'Choice Privileges',
    tier: 'Jusqu\u2019à Platinum',
    kind: 'free',
    from: ALL_OWNED,
    summary: 'Gratuit, sans séjour, une seule fois dans sa vie.',
    conditions: [
      'Accepte les statuts des autres chaînes ; plafonné à Platinum (pas Diamond ni Titanium).',
      'Demande par e-mail pour l\u2019Europe : Status_Match_EU@choicehotels.com (nom, numéro de membre, preuve du statut).',
      'Un seul match possible par membre : à garder pour une période avec des séjours Choice (Comfort, Quality, Clarion).',
    ],
    url: 'https://awardwallet.com/blog/choice-privileges-status-match/',
    apply: [{ label: "Écrire à Choice (Europe)", href: 'mailto:Status_Match_EU@choicehotels.com?subject=Choice%20Privileges%20Status%20Match' }],
  },
  {
    id: 'sonesta',
    side: 'hotel',
    program: 'Sonesta Travel Pass',
    tier: 'Silver, Gold ou Platinum',
    kind: 'free',
    from: ALL_OWNED,
    summary: 'Gratuit, niveau équivalent à votre statut actuel.',
    conditions: [
      'Accepte les statuts des autres chaînes, à demander avant le premier séjour.',
      'Hôtels surtout aux États-Unis : utile seulement pour un voyage là-bas.',
    ],
    url: 'https://sonesta.com/travel-pass/status-match',
    apply: [{ label: 'Faire la demande', href: 'https://sonesta.com/travel-pass/status-match' }],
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
    apply: [{ label: "Page de la demande (fermée)", href: 'https://ghadiscovery.statusmatch.com' }],
  },
  // ---------- Compagnies aériennes ----------
  {
    id: 'kenya',
    side: 'air',
    program: 'Kenya Airways',
    tier: 'Asante Platinum',
    alliance: 'SkyTeam Elite Plus',
    group: 'skyteam',
    kind: 'paid',
    from: ['radisson', 'accor'],
    summary: 'Le plus haut niveau SkyTeam (salons) depuis Accor Gold ou Radisson VIP.',
    conditions: [
      '299 $ de frais, statut valable 12 mois ; frais remboursés si la demande est refusée.',
      'Accor Gold et Radisson VIP donnent Asante Platinum = SkyTeam Elite Plus.',
      '2 500 points Asante en bonus pour un match approuvé d\u2019ici le 31 décembre 2026 ; nombre de matchs limité.',
      'Sur Air France et KLM : salons, SkyPriority, bagage en plus. Ne donne pas d\u2019XP Flying Blue.',
    ],
    url: 'https://milesopedia.fr/aerien/status-match-kenya-airways-asante/',
    apply: [{ label: "1. Créer le compte Asante", href: 'https://asante.kenya-airways.com/enrollment/quick' }, { label: '2. Faire la demande', href: 'https://kenya-airways.statusmatch.com' }],
  },
  {
    id: 'vietnam',
    side: 'air',
    program: 'Vietnam Airlines',
    tier: 'Lotusmiles Titanium',
    alliance: 'SkyTeam Elite',
    group: 'skyteam',
    kind: 'paid',
    from: ALL_OWNED,
    summary: 'SkyTeam Elite depuis un statut hôtelier, sans accès aux salons.',
    conditions: [
      '149 $ pour Titanium, 239 $ pour Gold ; les deux donnent SkyTeam Elite. 12 mois.',
      'Accepte Accor, Hilton, Marriott, Radisson, Wyndham, Hyatt et IHG.',
      'Impossible depuis un statut hôtelier d\u2019aller jusqu\u2019à Platinum (SkyTeam Elite Plus).',
      'Moins intéressant que Kenya Airways si vous visez les salons.',
    ],
    url: 'https://awardwallet.com/news/airlines/vietnam-airlines-status-match/',
    apply: [{ label: 'Faire la demande', href: 'https://vietnamairlines.statusmatch.com' }],
  },
  {
    id: 'rj',
    side: 'air',
    program: 'Royal Jordanian',
    tier: 'Silver Jay',
    alliance: 'oneworld Ruby',
    group: 'oneworld',
    kind: 'paid',
    from: ALL_OWNED,
    summary: 'oneworld Ruby toute l\u2019année ; Sapphire (salons) seulement pendant certaines campagnes.',
    conditions: [
      'Offre permanente : un statut hôtelier donne Silver Jay (oneworld Ruby), sans salons.',
      'Gold Sparrow (oneworld Sapphire, salons) depuis un statut hôtelier : seulement pendant des campagnes ponctuelles, la dernière terminée le 5 novembre 2026 (199 $ lors de l\u2019édition de décembre 2025).',
      'Réservé aux résidents de certains pays ; statut valable 12 mois.',
    ],
    url: 'https://www.headforpoints.com/2026/11/03/british-airways-status-from-hotel-match/',
    apply: [{ label: 'Faire la demande', href: 'https://rj.statusmatch.com' }],
  },
  {
    id: 'paid',
    side: 'air',
    program: 'Autres matchs payants',
    tier: 'Air Astana, KM Malta',
    kind: 'paid',
    from: ALL_OWNED,
    summary: 'Hors alliance ; acceptent un statut hôtelier contre des frais.',
    conditions: [
      'Air Astana Nomad Club Silver ou Gold : 49 $ de frais de dossier, résidents Europe, Moyen-Orient et Asie.',
      'KM Malta Airlines KM Rewards : payant, prix non affiché ; pas de lien de demande officiel trouvé. Exclut les membres Flying Blue (partenaire de KM Malta).',
    ],
    url: 'https://awardtravelfinder.com/status-match/hotel-to-airline',
    apply: [{ label: 'Air Astana : faire la demande', href: 'https://airastana.statusmatch.com' }],
  },
  {
    id: 'qatar',
    side: 'air',
    program: 'Qatar Privilege Club',
    tier: 'Silver',
    alliance: 'oneworld Ruby',
    group: 'oneworld',
    kind: 'deadline',
    from: ['accor'],
    summary: 'Via le partenariat Accor, dernière année annoncée : 2026.',
    conditions: [
      'Lier les comptes ALL et Privilege Club (mêmes nom et prénom).',
      'Le statut arrive après un premier vol Qatar payant.',
      'Places limitées (6 600 Silver en 2026).',
    ],
    url: 'https://awardwallet.com/hotels/accor-live-limitless/qatar-airways-partnership/',
    apply: [{ label: 'Lier ALL et Privilege Club', href: 'https://www.qatarairways.com/en-gb/Privilege-Club/our-partners/accor.html' }],
  },
]

// ---------- Géométrie du schéma (desktop) ----------
// Vos statuts à gauche (point de départ), toutes les passerelles à droite :
// chaînes d'hôtels en haut, compagnies aériennes en dessous.
const OWNED_W = 240
const OWNED_H = 96
const GAP = 180
const X_OWNED = 0
const X_TARGET = OWNED_W + GAP
const TARGET_W = 400
const TARGET_H = 72
const T_ROW = 84
const LABEL_H = 28
const HOTELS_TOP = LABEL_H
const AIR_LABEL_TOP = HOTELS_TOP + 5 * T_ROW + 22
const AIR_TOP = AIR_LABEL_TOP + LABEL_H
const WIDTH = X_TARGET + TARGET_W
const HEIGHT = AIR_TOP + 5 * T_ROW - (T_ROW - TARGET_H)

const OWNED_Y = { radisson: 70, hilton: 300, marriott: 530, accor: 760 }
const TARGET_ORDER = {
  hotel: ['wyndham', 'bestwestern', 'choice', 'sonesta', 'gha'],
  air: ['kenya', 'vietnam', 'rj', 'paid', 'qatar'],
}
const TARGET_Y = Object.fromEntries([
  ...TARGET_ORDER.hotel.map((id, i) => [id, HOTELS_TOP + i * T_ROW]),
  ...TARGET_ORDER.air.map((id, i) => [id, AIR_TOP + i * T_ROW]),
])
const ALLIANCES = {
  skyteam: { label: 'SkyTeam', color: '#2b5fa8', bg: '#eef3fb' },
  oneworld: { label: 'oneworld', color: '#6b3a8c', bg: '#f4eef8' },
}

function linkPath(source, target) {
  const sy = OWNED_Y[source] + OWNED_H / 2
  const ty = TARGET_Y[target.id] + TARGET_H / 2
  const x1 = X_OWNED + OWNED_W
  const x2 = X_TARGET
  return `M ${x1} ${sy} C ${x1 + GAP / 2} ${sy}, ${x2 - GAP / 2} ${ty}, ${x2} ${ty}`
}

function AllianceBadge({ group }) {
  const al = ALLIANCES[group]
  return (
    <span
      className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full text-white whitespace-nowrap"
      style={{ backgroundColor: al.color }}
    >
      <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" />
      </svg>
      {al.label}
    </span>
  )
}

function highlightOf(target, highlightOn) {
  return target.group && highlightOn[target.group] ? ALLIANCES[target.group] : null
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

function TargetNode({ target, active, dimmed, onClick, style, highlightOn }) {
  const hl = highlightOf(target, highlightOn)
  return (
    <button
      type="button"
      onClick={onClick}
      style={hl ? { ...style, borderColor: hl.color, backgroundColor: hl.bg } : style}
      className={`text-left rounded-xl px-4 py-2.5 bg-white transition-all flex items-center justify-between gap-3 ${hl ? 'border-2' : 'border'} ${
        active ? 'border-navy shadow-md ring-2 ring-navy/10' : 'border-navy/10 hover:border-navy/30'
      } ${dimmed ? 'opacity-35' : ''}`}
    >
      <div className="min-w-0">
        <p className="font-serif text-[15px] leading-tight text-navy truncate">{target.program}</p>
        <p className="text-[13px] text-navy/70 leading-snug mt-0.5 truncate">
          {target.tier}
          {target.alliance ? ` · ${hl ? target.alliance.replace(/^(SkyTeam|oneworld) /, '') : target.alliance}` : ''}
        </p>
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        {hl && <AllianceBadge group={target.group} />}
        <KindBadge kind={target.kind} />
      </div>
    </button>
  )
}

function Schema({ selectedOwned, selectedTarget, onSelectOwned, onSelectTarget, highlightOn }) {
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
        <p className="absolute text-[11px] tracking-[0.2em] uppercase text-coral" style={{ left: X_OWNED, top: 0 }}>
          Vos statuts · point de départ
        </p>
        <p className="absolute text-[11px] tracking-[0.2em] uppercase text-navy/45" style={{ left: X_TARGET, top: 0 }}>
          Où ils mènent
        </p>

        <div className="absolute inset-x-0" style={{ top: 36, height: HEIGHT }}>
          <p className="absolute text-[10px] tracking-[0.18em] uppercase text-navy/40" style={{ left: X_TARGET, top: 4 }}>
            Chaînes d&apos;hôtels
          </p>
          <p className="absolute text-[10px] tracking-[0.18em] uppercase text-navy/40" style={{ left: X_TARGET, top: AIR_LABEL_TOP + 4 }}>
            Compagnies aériennes
          </p>
          <svg className="absolute inset-0 pointer-events-none" width={WIDTH} height={HEIGHT} aria-hidden="true">
            {TARGETS.flatMap((target) =>
              target.from.map((sourceId) => {
                const active = linkActive(sourceId, target)
                const k = KINDS[target.kind]
                const hl = highlightOf(target, highlightOn)
                return (
                  <path
                    key={`${sourceId}-${target.id}`}
                    d={linkPath(sourceId, target)}
                    fill="none"
                    stroke={hl ? hl.color : k.stroke}
                    strokeWidth={active ? (hl ? 3 : 2) : 1.5}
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
              style={{ position: 'absolute', left: X_OWNED, top: OWNED_Y[status.id], width: OWNED_W, height: OWNED_H }}
            />
          ))}

          {TARGETS.map((target) => (
            <TargetNode
              key={target.id}
              target={target}
              active={selectedTarget === target.id}
              dimmed={targetDimmed(target)}
              highlightOn={highlightOn}
              onClick={() => onSelectTarget(target.id)}
              style={{
                position: 'absolute',
                left: X_TARGET,
                top: TARGET_Y[target.id],
                width: TARGET_W,
                height: TARGET_H,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

function TargetCard({ target, highlight, highlightOn }) {
  const sources = target.from.map((id) => OWNED.find((o) => o.id === id))
  const hl = highlightOf(target, highlightOn)
  return (
    <div
      className={`bg-white rounded-2xl p-5 transition-all ${hl ? 'border-2' : 'border'} ${highlight ? 'border-navy shadow-md' : 'border-navy/10'}`}
      style={hl && !highlight ? { borderColor: hl.color } : undefined}
    >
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
        <div className="flex flex-wrap gap-1.5 justify-end">
          {hl && <AllianceBadge group={target.group} />}
          <KindBadge kind={target.kind} />
        </div>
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
      {target.apply?.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-4">
          {target.apply.map((a) => (
            <a
              key={a.href}
              href={a.href}
              target={a.href.startsWith('mailto:') ? undefined : '_blank'}
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full transition-colors ${
                target.kind === 'closed' ? 'border border-navy/15 text-navy/60 hover:bg-navy/5' : 'bg-navy text-white hover:bg-navy-light'
              }`}
            >
              {a.label}
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M7 17 17 7M8 7h9v9" />
              </svg>
            </a>
          ))}
        </div>
      )}
      <a
        href={target.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-xs text-coral hover:underline mt-3"
      >
        En savoir plus
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 17 17 7M8 7h9v9" />
        </svg>
      </a>
    </div>
  )
}

const NEXT_STEPS = [
  {
    title: 'SkyTeam Elite Plus via Kenya Airways',
    text: 'Avec Accor Gold ou Radisson VIP : 299 $ pour 12 mois de SkyTeam Elite Plus, donc les salons et SkyPriority sur Air France et KLM. 2 500 points Asante en bonus si le match est approuvé d\u2019ici le 31 décembre.',
    kind: 'paid',
    group: 'skyteam',
  },
  {
    title: 'Qatar Silver avant le 31 décembre',
    text: 'Seulement si un vol Qatar payant est possible d\u2019ici là : liez d\u2019abord ALL et Privilege Club. 2026 est annoncée comme la dernière année du partenariat.',
    kind: 'deadline',
    group: 'oneworld',
  },
  {
    title: 'Les matchs hôteliers gratuits',
    text: 'Best Western (valable jusqu\u2019à fin 2027, sans nuit à faire) et Choice (une seule fois dans sa vie, plafonné à Platinum) se demandent sans contrepartie. Wyndham Diamond est à demander quand vous prévoyez 10 nuits Wyndham sur 90 jours.',
    kind: 'free',
  },
  {
    title: 'Surveiller Royal Jordanian et GHA',
    text: 'La campagne hôtels de Royal Jordanian (oneworld Sapphire, utile avec vos Avios) et le match GHA sont fermés aujourd\u2019hui mais reviennent régulièrement.',
    kind: 'closed',
    group: 'oneworld',
  },
]

const ABOVE_GOLD = [
  {
    chain: 'Hilton',
    target: 'Diamond',
    text: 'Le status match Hilton (qui mène à Diamond avec 12 nuits en 90 jours) est réservé aux membres Base ou Silver : avec votre Gold, la demande est refusée. Diamond ne s\u2019obtient qu\u2019avec les nuits habituelles.',
    url: 'https://hilton.com/en/p/hilton-honors/status-match/faq',
  },
  {
    chain: 'Marriott',
    target: 'Platinum',
    text: 'Pas de status match public. Marriott propose un challenge non publié, à demander par téléphone au service client : environ 16 nuits en 3 mois pour Platinum, sans avoir à prouver un autre statut.',
    url: 'https://onemileatatime.com/guides/marriott-bonvoy-status-challenge/',
  },
  {
    chain: 'Accor',
    target: 'Platinum',
    text: 'Pas de status match. Offre ciblée « Push to Upgrade » : si vous êtes à moins de 10 % des points du niveau suivant, vous pouvez payer la différence en points Reward via le service client, jusqu\u2019au 31 décembre 2026.',
    url: 'https://thepointsparty.com/articles/all-accor-push-to-upgrade-reward-points-status-december-2026',
  },
]

export default function StatusMatch() {
  const [selectedOwned, setSelectedOwned] = useState(null)
  const [selectedTarget, setSelectedTarget] = useState(null)
  const [highlightOn, setHighlightOn] = useState({ skyteam: true, oneworld: true })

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
              À partir de Radisson VIP et de vos Gold chez Hilton, Marriott et Accor : quatre chaînes d&apos;hôtels
              s&apos;obtiennent gratuitement (<strong className="text-navy font-medium">Wyndham Diamond</strong>, Best
              Western, Choice, Sonesta). Côté SkyTeam, <strong className="text-navy font-medium">Kenya Airways</strong>{' '}
              donne SkyTeam Elite Plus (salons Air France-KLM) pour 299 $ depuis Accor Gold ou Radisson VIP. En
              oneworld, Qatar Silver reste possible via Accor jusqu&apos;à fin 2026, avec un vol Qatar payant.
            </p>
            <p className="text-xs text-navy/40 mt-3">Infos vérifiées le {VERIFIED_ON} · les offres changent souvent.</p>
          </div>

          {/* ---------- Schéma ---------- */}
          <div className="bg-white/60 rounded-2xl border border-navy/10 p-5 sm:p-6 mb-4">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <p className="text-sm text-navy/60">
                Cliquez sur un statut pour voir où il mène, ou sur une offre pour voir ce qui y donne accès.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {Object.keys(KINDS).map((k) => (
                  <KindBadge key={k} kind={k} />
                ))}
                {Object.entries(ALLIANCES).map(([key, al]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setHighlightOn((h) => ({ ...h, [key]: !h[key] }))}
                    aria-pressed={highlightOn[key]}
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full border transition-colors"
                    style={
                      highlightOn[key]
                        ? { backgroundColor: al.color, borderColor: al.color, color: 'white' }
                        : { borderColor: al.color, color: al.color }
                    }
                  >
                    {highlightOn[key] ? `${al.label} en évidence` : `Mettre ${al.label} en évidence`}
                  </button>
                ))}
              </div>
            </div>
            <Schema
              selectedOwned={selectedOwned}
              selectedTarget={selectedTarget}
              onSelectOwned={selectOwned}
              onSelectTarget={selectTarget}
              highlightOn={highlightOn}
            />
          </div>
          <p className="text-xs text-navy/45 mb-8">
            Vous avez aussi Club Avolta Platinum : c&apos;est lui qui vous a donné Radisson VIP.
          </p>

          {/* ---------- Encadré SkyTeam ---------- */}
          <div className="rounded-2xl p-5 sm:p-6 mb-6 border-2" style={{ borderColor: ALLIANCES.skyteam.color, backgroundColor: ALLIANCES.skyteam.bg }}>
            <div className="flex items-center gap-2 mb-2">
              <AllianceBadge group="skyteam" />
              <p className="text-[11px] tracking-[0.2em] uppercase" style={{ color: ALLIANCES.skyteam.color }}>Partenaires d&apos;Air France-KLM</p>
            </div>
            <h2 className="font-serif text-xl text-navy">Deux portes d&apos;entrée vers SkyTeam depuis vos statuts hôteliers</h2>
            <div className="grid sm:grid-cols-2 gap-4 mt-4 text-[13px] text-navy/75 leading-relaxed">
              <p>
                <strong className="text-navy font-medium">Kenya Airways, Asante Platinum = SkyTeam Elite Plus.</strong>{' '}
                Salons SkyTeam en voyage international, SkyPriority, bagage en plus, y compris sur Air France et KLM.
                299 $ depuis Accor Gold ou Radisson VIP.
              </p>
              <p>
                <strong className="text-navy font-medium">Vietnam Airlines, Titanium = SkyTeam Elite.</strong>{' '}
                Priorités et bagage en plus, mais pas de salons. 149 $ depuis n&apos;importe lequel de vos statuts.
              </p>
            </div>
            <p className="text-xs text-navy/55 mt-4">
              Aucun de ces deux matchs ne fait monter votre statut Flying Blue : ils donnent un statut SkyTeam reconnu
              par Air France et KLM, pas des XP.
            </p>
          </div>

          {/* ---------- Encadré oneworld ---------- */}
          <div className="rounded-2xl p-5 sm:p-6 mb-12 border-2" style={{ borderColor: ALLIANCES.oneworld.color, backgroundColor: ALLIANCES.oneworld.bg }}>
            <div className="flex items-center gap-2 mb-2">
              <AllianceBadge group="oneworld" />
              <p className="text-[11px] tracking-[0.2em] uppercase" style={{ color: ALLIANCES.oneworld.color }}>
                Partenaires de British Airways, Iberia et Qatar
              </p>
            </div>
            <h2 className="font-serif text-xl text-navy">Comment accéder à oneworld depuis vos statuts hôteliers</h2>
            <div className="grid sm:grid-cols-2 gap-4 mt-4 text-[13px] text-navy/75 leading-relaxed">
              <p>
                <strong className="text-navy font-medium">Qatar Privilege Club Silver = oneworld Ruby.</strong>{' '}
                Le seul accès sans frais de dossier : liez ALL Accor et Privilege Club, puis faites un vol Qatar payant.
                2026 est annoncée comme la dernière année du partenariat.
              </p>
              <p>
                <strong className="text-navy font-medium">Royal Jordanian Silver Jay = oneworld Ruby.</strong>{' '}
                Match payant depuis n&apos;importe lequel de vos statuts hôteliers, toute l&apos;année. Gold Sparrow
                (oneworld Sapphire, avec les salons) n&apos;est ouvert aux statuts hôteliers que pendant des campagnes
                ponctuelles : à guetter.
              </p>
            </div>
            <p className="text-xs text-navy/55 mt-4">
              oneworld Ruby donne l&apos;enregistrement prioritaire et le choix du siège, mais pas les salons : il faut
              Sapphire pour y entrer. Un statut oneworld est reconnu sur British Airways, Iberia et Qatar, où vous
              cumulez déjà des Avios.
            </p>
          </div>

          {/* ---------- Au-dessus de Gold chez Hilton, Marriott, Accor ---------- */}
          <div className="mb-14">
            <p className="text-[11px] tracking-[0.2em] text-coral uppercase mb-2">Au-dessus de Gold</p>
            <h2 className="font-serif text-2xl text-navy">Hilton, Marriott, Accor : Radisson VIP ne fait pas monter plus haut</h2>
            <p className="text-sm text-navy/65 mt-2 max-w-2xl">
              Aucune de ces trois chaînes n&apos;accepte Radisson VIP pour donner plus que Gold. Les seules pistes passent
              par des nuits ou des offres ciblées :
            </p>
            <div className="grid sm:grid-cols-3 gap-4 mt-5">
              {ABOVE_GOLD.map((c) => (
                <div key={c.chain} className="bg-white rounded-2xl border border-navy/10 p-5">
                  <p className="font-serif text-lg text-navy">
                    {c.chain} <span className="text-coral">{c.target}</span>
                  </p>
                  <p className="text-[13px] text-navy/75 leading-relaxed mt-2">{c.text}</p>
                  <a
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-coral hover:underline mt-3"
                  >
                    En savoir plus
                  </a>
                </div>
              ))}
            </div>
          </div>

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
                <TargetCard key={t.id} target={t} highlight={selectedTarget === t.id} highlightOn={highlightOn} />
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
                      {step.group && highlightOn[step.group] && <AllianceBadge group={step.group} />}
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
