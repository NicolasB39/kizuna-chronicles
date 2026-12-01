import type { CharacterDef, HeroClass } from '../game/types';

/** Répliques par classe et par situation ({name} = prénom du héros, {player} = nom du joueur) */
export type LineKind = 'ult' | 'ko' | 'win' | 'tap' | 'greet';

const LINES: Record<HeroClass, Record<LineKind, string[]>> = {
  atk: {
    ult: ['À moi de jouer !', 'Rien ne m’arrête !', 'Prends ça !', 'Maintenant !'],
    ko: ['Je… me relèverai…', 'Pas encore…', 'Désolé·e, {player}…'],
    win: ['Trop facile !', 'Encore, encore !', 'On a gagné, {player} !'],
    tap: ['On va s’entraîner ?', 'Hé ! Ça chatouille !', 'Prêt·e pour le prochain combat !', 'Tu me regardes encore ?'],
    greet: ['Te revoilà, {player} !', 'J’ai aiguisé ma lame en t’attendant.'],
  },
  tank: {
    ult: ['Derrière moi !', 'Je tiendrai la ligne !', 'Aucun coup ne passera !'],
    ko: ['Mon bouclier… a cédé…', 'Protégez-vous…'],
    win: ['Tout le monde est sain et sauf.', 'La garde a tenu !'],
    tap: ['Je veille sur toi.', 'Mon bouclier est à toi, {player}.', 'Tu peux compter sur moi.'],
    greet: ['Bon retour, {player}. Le camp était calme.', 'Je montais la garde.'],
  },
  heal: {
    ult: ['Que la lumière vous soigne !', 'Tenez bon, je suis là !', 'Respirez… tout va bien.'],
    ko: ['Je ne peux plus… soigner…', 'Pardonnez-moi…'],
    win: ['Personne n’est blessé ? Tant mieux.', 'Belle victoire, tout le monde !'],
    tap: ['Tu as l’air fatigué·e, {player}. Repose-toi un peu.', 'Tu veux une tisane ?', 'Hihi, tu es gentil·le.'],
    greet: ['Bonjour {player} ! Tu as bien dormi ?', 'J’ai préparé des remèdes pour l’équipe.'],
  },
  sup: {
    ult: ['Écoutez ma chanson !', 'Je vous donne tout mon courage !', 'Tous ensemble !'],
    ko: ['Ma voix… s’éteint…', 'Continuez sans moi…'],
    win: ['Bravo l’équipe !', 'C’était un concert parfait !'],
    tap: ['Tu veux que je te chante quelque chose ?', 'On forme une super équipe, non ?', 'J’ai une idée de stratégie !'],
    greet: ['{player} ! Tu m’as manqué !', 'L’équipe t’attendait.'],
  },
};

const TIME_GREETS: Record<string, string[]> = {
  dawn: ['Déjà debout, {player} ? Le soleil se lève à peine.'],
  day: ['Belle journée pour combattre, {player} !'],
  dusk: ['Le ciel est magnifique ce soir, tu as vu ?'],
  night: ['Tu rentres tard, {player}… Ne te couche pas trop tard.', 'Les étoiles brillent fort cette nuit.'],
};

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

export function heroLine(def: CharacterDef, kind: LineKind, player: string): string {
  let pool = LINES[def.cls][kind];
  if (kind === 'greet' && Math.random() < 0.5) pool = TIME_GREETS[timeOfDay()];
  return pick(pool).replaceAll('{player}', player).replaceAll('{name}', def.name.split(' ')[0]);
}

export function timeOfDay(d = new Date()): 'dawn' | 'day' | 'dusk' | 'night' {
  const h = d.getHours();
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

export function season(d = new Date()): 'spring' | 'summer' | 'autumn' | 'winter' {
  const m = d.getMonth();
  if (m >= 2 && m <= 4) return 'spring';
  if (m >= 5 && m <= 7) return 'summer';
  if (m >= 8 && m <= 10) return 'autumn';
  return 'winter';
}

// ---------- Histoire : une courte scène au début de chaque chapitre ----------

export interface StoryLine {
  /** 'hero' = le héros favori (ou le premier de l'équipe), 'narr' = narration */
  who: 'hero' | 'narr';
  text: string;
}

const CHAPTER_SCENES: StoryLine[][] = [
  [
    { who: 'narr', text: 'Le ciel s’est fissuré au-dessus de la forêt de bambous. Des ombres en tombent comme des gouttes d’encre.' },
    { who: 'hero', text: '{player}, tu les vois ? Ce sont des yôkai… et ils viennent vers le village.' },
    { who: 'hero', text: 'Seuls, on ne tiendra pas. Mais avec les liens que tu tisses, on peut repousser n’importe quoi.' },
  ],
  [
    { who: 'narr', text: 'Au temple du crépuscule, les cloches sonnent toutes seules depuis trois jours.' },
    { who: 'hero', text: 'Quelqu’un veut réveiller ce qui dort sous le temple. Il faut aller voir.' },
  ],
  [
    { who: 'narr', text: 'Les cols enneigés sont bloqués par une tempête qui ne s’arrête jamais.' },
    { who: 'hero', text: 'Couvre-toi bien, {player}. Et reste près de moi.' },
  ],
  [
    { who: 'narr', text: 'Le cratère ardent gronde. La lave dessine des symboles anciens sur la roche.' },
    { who: 'hero', text: 'Ces symboles… ce sont les mêmes que sur la fissure du ciel. Tout est lié.' },
  ],
  [
    { who: 'narr', text: 'La cité nocturne ne dort jamais. Ses lanternes cachent des yeux qui nous observent.' },
    { who: 'hero', text: 'On approche du cœur du problème. Je le sens. Merci d’être là, {player}.' },
  ],
];

export function chapterScene(chapter: number): StoryLine[] {
  return CHAPTER_SCENES[(chapter - 1) % CHAPTER_SCENES.length];
}

/** Réplique du boss à son apparition */
export const BOSS_QUOTES: Record<string, string> = {
  'Orochi, l’Hydre': 'Huit têtes, huit fois plus de colère !',
  'Reine Kitsune': 'Mes neuf queues vous envoûteront…',
  'Shogun Spectral': 'Mon armée ne connaît pas la mort.',
  'Dragon de Jade': 'Vous osez troubler mon sommeil ?',
  'Yuki-Onna': 'Laissez le froid vous endormir…',
  'Raiju Furieux': 'GRRRAAAH !',
  'Gashadokuro': 'Vos os rejoindront les miens.',
  'Tengu Suprême': 'Le ciel m’appartient !',
};

// ---------- Liens (affinité) ----------

export const BOND_THRESHOLDS = [0, 5, 15, 35, 70, 120];
export const BOND_MAX = BOND_THRESHOLDS.length - 1;

export function bondLevel(points: number): number {
  let lvl = 0;
  for (let i = 1; i < BOND_THRESHOLDS.length; i++) if (points >= BOND_THRESHOLDS[i]) lvl = i;
  return lvl;
}

const BOND_FLAVOR: Record<HeroClass, string[]> = {
  atk: ['s’entraîne seul·e au lever du jour', 'garde une vieille lame ébréchée', 'rêve de battre un dragon', 'cache une peur du noir', 'veut devenir plus fort·e pour protéger les autres'],
  tank: ['répare son armure tous les soirs', 'collectionne les petits cailloux brillants', 'ne dort que d’un œil', 'a promis de protéger quelqu’un, autrefois', 'se sent enfin à sa place'],
  heal: ['cultive des herbes sur le rebord de la fenêtre', 'connaît le nom de chaque étoile', 'a peur de ne pas en faire assez', 'écrit des lettres qu’elle n’envoie jamais', 'veut soigner le ciel fissuré'],
  sup: ['fredonne en permanence', 'compose une chanson pour l’équipe', 'a le trac avant chaque combat', 'cherche un public qui l’écoute vraiment', 'chante maintenant pour toi'],
};

/** Petite scène de lien débloquée à chaque niveau (1 à 5) */
export function bondScene(def: CharacterDef, level: number, player: string): StoryLine[] {
  const first = def.name.split(' ')[0];
  const flavor = BOND_FLAVOR[def.cls][level - 1];
  const scenes: StoryLine[][] = [
    [
      { who: 'narr', text: `Après le combat, ${first} reste un peu en retrait.` },
      { who: 'hero', text: `Merci de m’avoir choisi·e, {player}. On ne se connaît pas encore très bien…` },
    ],
    [
      { who: 'narr', text: `Tu découvres que ${first} ${flavor}.` },
      { who: 'hero', text: 'Ne le répète à personne, d’accord ? C’est notre secret.' },
    ],
    [
      { who: 'narr', text: `${first}, « ${def.title} », te raconte d’où vient ce surnom.` },
      { who: 'hero', text: 'Avant, je n’avais confiance en personne. Avec toi, c’est différent.' },
    ],
    [
      { who: 'narr', text: `Un soir, ${first} t’attend devant le camp.` },
      { who: 'hero', text: 'Ce que je t’ai confié l’autre jour… merci de ne pas m’avoir jugé·e. Ça compte beaucoup pour moi.' },
    ],
    [
      { who: 'narr', text: `Le lien entre toi et ${first} brille comme une étoile.` },
      { who: 'hero', text: 'Quoi qu’il arrive, {player}, je serai à tes côtés. C’est une promesse.' },
    ],
  ];
  return scenes[level - 1].map((l) => ({ ...l, text: l.text.replaceAll('{player}', player) }));
}

// ---------- Duos : bonus quand deux héros liés sont dans la même équipe ----------

export interface Duo {
  a: string;
  b: string;
  name: string;
  line: string;
}

export const DUOS: Duo[] = [
  { a: 'akane-homura', b: 'shiro-fubuki', name: 'Feu et Glace', line: 'Rivales depuis toujours, inséparables au combat.' },
  { a: 'hana-sakuraba', b: 'rin-tachibana', name: 'Pétales et Bandages', line: 'Une prêtresse et une médecin : rien ne leur résiste.' },
  { a: 'amaterasu-hikari', b: 'tsukuyomi-rei', name: 'Soleil et Lune', line: 'Deux sœurs que tout oppose, sauf leur lien.' },
  { a: 'raijin-takeru', b: 'kaito-arashi', name: 'Orage', line: 'Le tonnerre et la tempête, côte à côte.' },
  { a: 'yuki-mizore', b: 'nanami-kotone', name: 'Duo d’idols', line: 'Leur concert donne des ailes à toute l’équipe.' },
  { a: 'kuroha-yami', b: 'ayame-kirishima', name: 'Ombres jumelles', line: 'On ne les voit jamais venir.' },
  { a: 'ren-kurogane', b: 'mikoto-shirogane', name: 'Remparts', line: 'Le fer noir et l’argent sacré.' },
  { a: 'taro-yamada', b: 'kenji-ishida', name: 'Promotion', line: 'Recrues de la même promotion, amis pour la vie.' },
  { a: 'sakura-ono', b: 'mio-aoki', name: 'Apprenties', line: 'Elles révisent toujours ensemble.' },
  { a: 'genji-okami', b: 'asuka-nakano', name: 'Voie du sabre', line: 'Le maître errant et la jeune kendoka.' },
  { a: 'kotori-asahi', b: 'misaki-tanabe', name: 'Chorale', line: 'Le matin et la rue chantent à l’unisson.' },
  { a: 'daichi-iwamoto', b: 'kenta-mori', name: 'Forge et Pierre', line: 'L’un forge, l’autre encaisse.' },
];

export const DUO_ATK_BONUS = 0.08;

// ---------- Expéditions ----------

export const EXPEDITION_NAMES = [
  'Ronde dans les bambous', 'Escorte d’un marchand', 'Cueillette d’herbes rares', 'Fouille d’un sanctuaire',
  'Chasse aux lucioles', 'Patrouille sur le col', 'Livraison au village', 'Exploration d’une grotte',
  'Pêche au lac gelé', 'Veille au phare', 'Récolte de cristaux', 'Enquête en ville',
];
