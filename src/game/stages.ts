import type { Unit } from './battle';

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

/** Difficulté des ennemis : 1 à l'étape 1, ~15 à l'étape 50, ~41 à l'étape 100 */
export function growth(stage: number): number {
  const x = stage - 1;
  return 1 + 0.16 * x + 0.0025 * x * x;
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

export function makeEnemies(stage: number): Unit[] {
  const { chapter, boss } = stageInfo(stage);
  const f = growth(stage);
  const count = boss ? 2 : chapter === 1 ? 3 : chapter <= 3 ? 4 : 5;
  const units: Unit[] = [];
  const base = (i: number, name: string, mult: number, isBoss = false): Unit => {
    const hp = Math.round(700 * f * mult * (isBoss ? 4 : 1));
    return {
      uid: `e${i}`,
      side: 'enemy',
      name,
      cls: 'enemy',
      boss: isBoss,
      maxHp: hp,
      hp,
      atk: Math.round(60 * f * mult * (isBoss ? 1.5 : 1)),
      def: Math.round(30 * f * mult),
      spd: 90 + ((stage + i * 7) % 15),
      gauge: (i * 173) % 600,
      energy: 0,
      skill: isBoss ? { kind: 'storm', name: 'Fureur', power: 0.8 } : undefined,
      tauntUntil: 0,
      drUntil: 0,
      dr: 0,
      buffUntil: 0,
      buff: 0,
    };
  };
  if (boss) units.push(base(0, BOSS_NAMES[(chapter - 1) % BOSS_NAMES.length], 1, true));
  for (let i = 0; i < count; i++) {
    units.push(base(i + 1, ENEMY_NAMES[(stage * 3 + i) % ENEMY_NAMES.length], boss ? 0.8 : 1));
  }
  return units;
}
