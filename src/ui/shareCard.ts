import { CHAR_BY_ID } from '../data/characters';
import { factionOf } from '../game/factions';
import { ownedPower } from '../game/stats';
import { store } from '../game/store';
import { CLASS_LABEL } from '../game/types';
import { toast } from './dialog';
import { fmt } from './dom';
import { heroImage } from './portrait';

const W = 600;
const H = 860;
const RARITY_COLOR: Record<string, [string, string]> = {
  R: ['#7d8aa8', '#c5cee0'],
  SR: ['#4a8cff', '#9cc8ff'],
  SSR: ['#b18cff', '#ff8fd0'],
  UR: ['#ff4d8d', '#ffd36e'],
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Dessine la carte du héros (illustration, rareté, éveil, puissance) */
async function drawCard(id: string): Promise<HTMLCanvasElement> {
  const def = CHAR_BY_ID[id];
  const hero = store.s.heroes[id];
  const faction = factionOf(id);
  const [c1, c2] = RARITY_COLOR[def.rarity];
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  await document.fonts.ready;

  // Fond nuit et cadre de rareté
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1b1840');
  bg.addColorStop(1, '#0a0b1d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const frame = ctx.createLinearGradient(0, 0, W, H);
  frame.addColorStop(0, c1);
  frame.addColorStop(1, c2);
  ctx.lineWidth = 10;
  ctx.strokeStyle = frame;
  roundRect(ctx, 14, 14, W - 28, H - 28, 34);
  ctx.stroke();

  // Illustration (ou silhouette colorée si le héros n'en a pas encore)
  const src = heroImage(id);
  ctx.save();
  roundRect(ctx, 34, 34, W - 68, 560, 24);
  ctx.clip();
  if (src) {
    const img = await loadImage(src);
    const scale = Math.max((W - 68) / img.width, 560 / img.height);
    ctx.drawImage(img, 34 + (W - 68 - img.width * scale) / 2, 34, img.width * scale, img.height * scale);
  } else {
    const g = ctx.createRadialGradient(W / 2, 260, 40, W / 2, 300, 340);
    g.addColorStop(0, c2);
    g.addColorStop(1, '#1b1840');
    ctx.fillStyle = g;
    ctx.fillRect(34, 34, W - 68, 560);
    ctx.fillStyle = 'rgba(10,11,29,0.55)';
    ctx.beginPath();
    ctx.arc(W / 2, 250, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(W / 2 - 150, 360, 300, 240);
  }
  const fade = ctx.createLinearGradient(0, 430, 0, 594);
  fade.addColorStop(0, 'rgba(10,11,29,0)');
  fade.addColorStop(1, 'rgba(10,11,29,0.9)');
  ctx.fillStyle = fade;
  ctx.fillRect(34, 430, W - 68, 164);
  ctx.restore();

  // Rareté
  ctx.fillStyle = frame;
  roundRect(ctx, 50, 50, 86, 44, 12);
  ctx.fill();
  ctx.fillStyle = '#0a0b1d';
  ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(def.rarity, 93, 81);

  // Nom, titre, faction
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(def.name, 50, 570);
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#c9c4ee';
  ctx.fillText(`${def.title} · ${CLASS_LABEL[def.cls]}`, 50, 640);
  ctx.fillStyle = faction.color;
  ctx.fillText(faction.name, 50, 676);

  // Éveil et puissance
  const stars = hero?.stars ?? 0;
  ctx.font = '700 34px sans-serif';
  ctx.fillStyle = '#ffd36e';
  ctx.fillText('★'.repeat(Math.min(5, stars)) + '☆'.repeat(Math.max(0, 5 - stars)), 50, 732);
  if (stars > 5) {
    ctx.fillStyle = '#cdb6ff';
    ctx.fillText('◆'.repeat(stars - 5), 250, 732);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(hero ? `Nv ${hero.level} · ${fmt(ownedPower(hero))}` : '', W - 50, 732);

  // Signature
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Kizuna Chronicles · ${store.s.playerName}`, W / 2, H - 50);
  return canvas;
}

/** Partage la carte (menu de partage du téléphone) ou la télécharge si le partage n'est pas possible */
export async function shareHeroCard(id: string) {
  let file: File;
  try {
    const canvas = await drawCard(id);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
    if (!blob) throw new Error('image');
    file = new File([blob], `kizuna-${id}.png`, { type: 'image/png' });
  } catch {
    toast('Impossible de créer la carte', 'error');
    return;
  }
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: CHAR_BY_ID[id].name });
      return;
    } catch (e) {
      // Partage annulé par le joueur : rien à faire. Partage refusé : on télécharge à la place.
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Carte enregistrée');
}
