// Destination citée dans le chat voyageurs, pour pré-remplir la recherche de vols.
// Une ville citée l'emporte ; sinon, la capitale du pays. Quand la capitale n'a presque
// pas de vols internationaux, c'est le principal aéroport du pays (Abidjan, Genève…).

// nom affiché dans le champ du formulaire -> façons de l'écrire (sans accents, en minuscules)
const VILLES = {
  'Le Caire (CAI)': ['le caire', 'caire', 'cairo'],
  'Hurghada (HRG)': ['hurghada'],
  'Louxor (LXR)': ['louxor', 'luxor'],
  'Charm el-Cheikh (SSH)': ['charm el cheikh', 'sharm el sheikh', 'charm el sheikh'],
  'Dakar (DSS)': ['dakar'],
  'Cap Skirring (CSK)': ['cap skirring'],
  'Madrid (MAD)': ['madrid'],
  'Barcelone (BCN)': ['barcelone', 'barcelona'],
  'Malaga (AGP)': ['malaga'],
  'Valence (VLC)': ['valence', 'valencia'],
  'Séville (SVQ)': ['seville', 'sevilla'],
  'Palma (PMI)': ['palma', 'majorque'],
  'Alicante (ALC)': ['alicante'],
  'Ibiza (IBZ)': ['ibiza'],
  'Bilbao (BIO)': ['bilbao'],
  'Tenerife Sud (TFS)': ['tenerife', 'tenerife sud'],
  'Tenerife Nord (TFN)': ['tenerife nord'],
  'Marrakech (RAK)': ['marrakech'],
  'Casablanca (CMN)': ['casablanca'],
  'New York (JFK)': ['new york'],
  'Los Angeles (LAX)': ['los angeles'],
  'San Francisco (SFO)': ['san francisco'],
  'Miami (MIA)': ['miami'],
  'Washington (IAD)': ['washington'],
  'Osaka (KIX)': ['osaka', 'kyoto'],
  'Phuket (HKT)': ['phuket'],
  'Chiang Mai (CNX)': ['chiang mai'],
  'Istanbul (IST)': ['istanbul'],
  'Ankara (ESB)': ['ankara'],
  'Dubaï (DXB)': ['dubai'],
  'Abou Dabi (AUH)': ['abou dabi', 'abu dhabi', 'abou dhabi'],
}

const CAPITALES = {
  'Le Caire (CAI)': ['egypte', 'egypt'],
  'Dakar (DSS)': ['senegal'],
  'Madrid (MAD)': ['espagne', 'spain'],
  'Rabat (RBA)': ['maroc', 'morocco'],
  'Tunis (TUN)': ['tunisie', 'tunisia'],
  'Alger (ALG)': ['algerie', 'algeria'],
  'Abidjan (ABJ)': ['cote d ivoire', 'ivory coast'],
  'Bamako (BKO)': ['mali'],
  'Cotonou (COO)': ['benin'],
  'Lomé (LFW)': ['togo'],
  'Praia (RAI)': ['cap vert', 'cape verde'],
  'Conakry (CKY)': ['guinee'],
  'Nouakchott (NKC)': ['mauritanie', 'mauritania'],
  'Yaoundé (NSI)': ['cameroun', 'cameroon'],
  'Libreville (LBV)': ['gabon'],
  'Accra (ACC)': ['ghana'],
  'Abuja (ABV)': ['nigeria'],
  'Nairobi (NBO)': ['kenya'],
  'Dar es Salaam (DAR)': ['tanzanie', 'tanzania'],
  'Johannesburg (JNB)': ['afrique du sud', 'south africa'],
  'Antananarivo (TNR)': ['madagascar'],
  'Île Maurice (MRU)': ['ile maurice', 'mauritius'],
  'Mahé (SEZ)': ['seychelles'],
  'Lisbonne (LIS)': ['portugal'],
  'Rome (FCO)': ['italie', 'italy'],
  'Athènes (ATH)': ['grece', 'greece'],
  'Londres (LHR)': ['royaume uni', 'angleterre', 'united kingdom', 'england'],
  'Dublin (DUB)': ['irlande', 'ireland'],
  'Bruxelles (BRU)': ['belgique', 'belgium'],
  'Amsterdam (AMS)': ['pays bas', 'hollande', 'netherlands'],
  'Berlin (BER)': ['allemagne', 'germany'],
  'Genève (GVA)': ['suisse', 'switzerland'],
  'Vienne (VIE)': ['autriche', 'austria'],
  'Prague (PRG)': ['republique tcheque', 'tchequie', 'prague', 'czech republic'],
  'Budapest (BUD)': ['hongrie', 'hungary'],
  'Varsovie (WAW)': ['pologne', 'poland'],
  'Zagreb (ZAG)': ['croatie', 'croatia'],
  'Bucarest (OTP)': ['roumanie', 'romania'],
  'Sofia (SOF)': ['bulgarie', 'bulgaria'],
  'Tirana (TIA)': ['albanie', 'albania'],
  'Malte (MLA)': ['malte', 'malta'],
  'Larnaca (LCA)': ['chypre', 'cyprus'],
  'Copenhague (CPH)': ['danemark', 'denmark'],
  'Stockholm (ARN)': ['suede', 'sweden'],
  'Oslo (OSL)': ['norvege', 'norway'],
  'Helsinki (HEL)': ['finlande', 'finland'],
  'Reykjavik (KEF)': ['islande', 'iceland'],
  'Istanbul (IST)': ['turquie', 'turkey'], // pas la capitale : la ville où l'on va le plus
  'New York (JFK)': ['etats unis', 'usa', 'united states'], // pas la capitale : la ville où l'on va le plus
  'Ottawa (YOW)': ['canada'],
  'Mexico (MEX)': ['mexique', 'mexico'],
  'La Havane (HAV)': ['cuba'],
  'Saint-Domingue (SDQ)': ['republique dominicaine', 'dominican republic'],
  'San José (SJO)': ['costa rica'],
  'Bogota (BOG)': ['colombie', 'colombia'],
  'Lima (LIM)': ['perou', 'peru'],
  'Buenos Aires (EZE)': ['argentine', 'argentina'],
  'Santiago (SCL)': ['chili', 'chile'],
  'Brasilia (BSB)': ['bresil', 'brazil'],
  'Tokyo (HND)': ['japon', 'japan'],
  'Séoul (ICN)': ['coree du sud', 'coree', 'south korea'],
  'Pékin (PEK)': ['chine', 'china'],
  'Hanoï (HAN)': ['vietnam', 'viet nam'],
  'Bangkok (BKK)': ['thailande', 'thailand'],
  'Jakarta (CGK)': ['indonesie', 'indonesia'],
  'Kuala Lumpur (KUL)': ['malaisie', 'malaysia'],
  'Singapour (SIN)': ['singapour', 'singapore'],
  'Manille (MNL)': ['philippines'],
  'Delhi (DEL)': ['inde', 'india'],
  'Colombo (CMB)': ['sri lanka'],
  'Katmandou (KTM)': ['nepal'],
  'Malé (MLE)': ['maldives'],
  'Dubaï (DXB)': ['emirats arabes unis', 'emirats'], // idem
  'Doha (DOH)': ['qatar'],
  'Mascate (MCT)': ['oman'],
  'Amman (AMM)': ['jordanie'],
  'Tbilissi (TBS)': ['georgie', 'georgia'],
  'Canberra (CBR)': ['australie', 'australia'],
  'Wellington (WLG)': ['nouvelle zelande', 'new zealand'],
}

// Pays des villes ci-dessus, tels qu'écrits dans le Comptoir.
const PAYS_DES_VILLES = {
  'Égypte': ['CAI', 'HRG', 'LXR', 'SSH'],
  'Sénégal': ['DSS', 'CSK'],
  'Espagne': ['MAD', 'BCN', 'AGP', 'VLC', 'SVQ', 'PMI', 'ALC', 'IBZ', 'BIO', 'TFS', 'TFN'],
  'Maroc': ['RAK', 'CMN'],
  'États-Unis': ['JFK', 'LAX', 'SFO', 'MIA', 'IAD'],
  'Japon': ['KIX'],
  'Thaïlande': ['HKT', 'CNX'],
  'Turquie': ['IST', 'ESB'],
  'Émirats arabes unis': ['DXB', 'AUH'],
}

// Papiers volés, accident, agression… : ce n'est pas le moment de proposer un billet.
const PROBLEME = /\b(m a vole|ont vole|vole (mon|ma|mes)|vole[es]? (a|au|en)|perdu|perte|accident|agress\w*|bless\w*|hopital|urgence|arnaqu\w*|stolen|lost)\b/

const DEPART = /(depuis|pars de|pars du|pars d|part de|part du|partir de|partir du|depart de|depart du|from)( l| la| le| les)? $/

const normaliser = (texte) =>
  texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

// Dernier nom cité dans la phrase, sans compter une ville de départ (« depuis Madrid »).
function chercher(phrase, noms) {
  let trouve = null
  for (const [destination, variantes] of Object.entries(noms)) {
    for (const nom of variantes) {
      const debut = ` ${phrase} `.lastIndexOf(` ${nom} `)
      if (debut < 0 || DEPART.test(phrase.slice(0, debut))) continue
      const fin = debut + nom.length
      if (!trouve || fin > trouve.fin || (fin === trouve.fin && debut < trouve.debut)) trouve = { destination, debut, fin }
    }
  }
  return trouve?.destination ?? null
}

// Demande d'itinéraire (et non de trajet depuis l'aéroport ou la gare).
const ITINERAIRE = /\b(itineraires?|itinerary|itineraries|circuits? (de|touristique|en|au|a|dans|pour)|road ?trip|(programme|planning) (de (voyage|visites?|sejour)|sur \d+ jours|pour \d+ jours))\b/
const TRAJET = /\b(aeroport|gare|airport|station)\b/

/** Vrai si la question demande un itinéraire de voyage. */
export function demandeItineraire(question) {
  const phrase = normaliser(question)
  return ITINERAIRE.test(phrase) && !TRAJET.test(phrase)
}

// Dernière destination citée, en remontant les questions.
function derniereDestination(questions) {
  for (const phrase of questions.map(normaliser).reverse()) {
    const destination = chercher(phrase, VILLES) ?? chercher(phrase, CAPITALES)
    if (destination) return destination
  }
  return null
}

/**
 * @param {string[]} questions questions du visiteur, de la plus ancienne à la plus récente
 * @returns {string|null} par exemple « Dakar (DSS) », ou null s'il n'y a rien à proposer
 */
export function trouverDestination(questions) {
  const derniere = questions[questions.length - 1]
  if (!derniere || PROBLEME.test(normaliser(derniere))) return null
  return derniereDestination(questions)
}

/** Nom normalisé du pays dont on parle (« egypte »), ou null. */
function trouverPays(questions) {
  const destination = derniereDestination(questions)
  if (!destination) return null
  const code = destination.slice(-4, -1)
  const pays = Object.keys(PAYS_DES_VILLES).find((p) => PAYS_DES_VILLES[p].includes(code))
  return pays ? normaliser(pays) : CAPITALES[destination][0]
}

/** Ligne du Comptoir ({ pays, nb_posts, titre }) du pays dont on parle, ou null. */
export function trouverComptoir(questions, lignes) {
  const pays = trouverPays(questions)
  return lignes.find((l) => normaliser(l.pays) === pays) ?? null
}
