import { freshStatus, type EnemyRole, type Unit } from './battle';

export const STAGES_PER_CHAPTER = 10;

export function stageInfo(stage: number) {
  const chapter = Math.floor((stage - 1) / STAGES_PER_CHAPTER) + 1;
  const index = ((stage - 1) % STAGES_PER_CHAPTER) + 1;
  return { chapter, index, boss: index === STAGES_PER_CHAPTER };
}

const ENEMY_NAMES = [
  'Slime d’ombre', 'Kitsune sauvage', 'Oni des forêts', 'Spectre errant', 'Golem de mousse',
  'Corbeau maudit', 'Tanuki farceur', 'Lanterne hantée', 'Serpent de brume', 'Samouraï vide',
];
const BOSS_NAMES = [
  'Orochi, l’Hydre', 'Reine Kitsune', 'Shogun Spectral', 'Dragon de Jade', 'Yuki-Onna',
  'Raiju Furieux', 'Gashadokuro', 'Tengu Suprême',
];

/** Difficulté des ennemis : 1 à l'étape 1, ~15 à l'étape 50, ~63 à l'étape 100, ~160 à l'étape 150 */
export function growth(stage: number): number {
  const x = stage - 1;
  return 1 + 0.05 * x + 0.0038 * x * x + 0.00002 * x * x * x;
}

/** Courbe des gains en or : croît un peu plus vite que la difficulté */
export function goldGrowth(stage: number): number {
  const x = stage - 1;
  return 1 + 0.2 * x + 0.01 * x * x;
}

/** Récompenses de victoire */
export function stageReward(stage: number) {
  const { boss } = stageInfo(stage);
  return {
    gold: Math.round(40 * goldGrowth(stage) * (boss ? 3 : 1)),
    crystals: boss ? 80 : 20,
  };
}

/** Attaque chargée de chaque boss (même ordre que BOSS_NAMES) */
const BOSS_CHARGES = [
  'Déluge des huit têtes', 'Feu follet royal', 'Lame du shogun', 'Souffle de jade', 'Tempête de neige',
  'Foudre sauvage', 'Pluie d’os', 'Ouragan du Tengu',
];

/** Rôles : modificateurs de stats (PV, ATQ, DÉF) */
const ROLE_STATS: Record<EnemyRole, [number, number, number]> = {
  guardian: [1.3, 0.85, 1.3],
  healer: [0.8, 0.8, 1],
  archer: [0.85, 1.1, 0.9],
};

/**
 * Rôles des ennemis d'une vague de `n` : un rôle dès la moitié du chapitre 1, deux à partir
 * du chapitre 3. Le gardien tient l'avant ; guérisseur et archer restent à l'arrière.
 */
function waveRoles(stage: number, n: number): Partial<Record<number, EnemyRole>> {
  const { chapter, index } = stageInfo(stage);
  if (chapter === 1 && index < 5) return {};
  const last = n - 1;
  const v = stage % 3;
  const roles: Partial<Record<number, EnemyRole>> = v === 0 ? { 0: 'guardian' } : v === 1 ? { [last]: 'archer' } : { [last]: 'healer' };
  if (chapter >= 3 && n >= 4) {
    if (v === 0) roles[last] = 'healer';
    else if (v === 1) roles[0] = 'guardian';
    else roles[last - 1] = 'archer';
  }
  return roles;
}

export interface EnemyOpts {
  stage: number;
  wave: number;
  /** Position dans la vague et taille de la vague (les premiers tiennent l'avant) */
  i: number;
  n: number;
  name: string;
  /** Multiplicateurs de stats : global, puis PV et ATQ en plus */
  mult?: number;
  hpMult?: number;
  atkMult?: number;
  boss?: boolean;
  role?: EnemyRole;
  charge?: string;
}

/** Crée un ennemi dont la force suit la courbe de difficulté de l'étape */
export function makeEnemy(o: EnemyOpts): Unit {
  const f = growth(o.stage);
  const mult = o.mult ?? 1;
  const [hpM, atkM, defM] = o.role ? ROLE_STATS[o.role] : [1, 1, 1];
  const hp = Math.round(700 * f * mult * hpM * (o.hpMult ?? 1) * (o.boss ? 5.5 : 1));
  return {
    uid: `e${o.wave}-${o.i}`,
    side: 'enemy',
    row: o.boss || o.i < Math.ceil(o.n / 2) ? 'front' : 'back',
    armor: 0,
    name: o.name,
    cls: 'enemy',
    boss: !!o.boss,
    role: o.role,
    maxHp: hp,
    hp,
    atk: Math.round(60 * f * mult * atkM * (o.atkMult ?? 1) * (o.boss ? 2.1 : 1)),
    def: Math.round(30 * f * mult * defM),
    spd: 90 + ((o.stage + o.i * 7) % 15),
    gauge: (o.i * 173) % 600,
    energy: 0,
    skill: o.boss ? { kind: 'storm', name: 'Fureur', power: 0.8 } : undefined,
    ...freshStatus(),
    charge: o.charge,
  };
}

/**
 * Ennemis de l'étape, vague par vague.
 * Étape normale : une vague. Étape de boss : une vague de sbires, puis le boss seul.
 */
export function makeWaves(stage: number): Unit[][] {
  const { chapter, boss } = stageInfo(stage);
  const count = chapter === 1 ? 3 : chapter <= 3 ? 4 : 5;
  const minions = (wave: number, n: number, mult: number) => {
    const roles = waveRoles(stage, n);
    return Array.from({ length: n }, (_, i) => makeEnemy({ stage, wave, i, n, name: ENEMY_NAMES[(stage * 3 + i) % ENEMY_NAMES.length], mult, role: roles[i] }));
  };
  if (!boss) return [minions(0, count, 1)];
  const bossIdx = (chapter - 1) % BOSS_NAMES.length;
  return [
    minions(0, Math.max(2, count - 1), 0.85),
    [makeEnemy({ stage, wave: 1, i: 0, n: 1, name: BOSS_NAMES[bossIdx], boss: true, charge: BOSS_CHARGES[bossIdx] })],
  ];
}
