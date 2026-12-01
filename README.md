# Kizuna Chronicles

Gacha idle de style anime, installable sur Android en PWA.

- **Invocation** : raretés R / SR / SSR / UR (75 / 20 / 4 / 1 %), SR+ garanti tous les 10 tirages, UR garanti au 90ᵉ tirage (chances augmentées dès le 75ᵉ).
- **Combat idle** : l'équipe de 5 héros enchaîne les étapes toute seule, avec un boss toutes les 10 étapes.
- **Progression** : montée de niveau avec l'or, éveil (★) grâce aux doublons, coffre de patrouille (gains hors ligne, jusqu'à 12 h), quêtes quotidiennes.
- **Sauvegarde** : locale sur l'appareil, avec synchronisation dans un dépôt GitHub privé.

## Développement

```bash
npm install
npm run dev      # http://localhost:5173/kizuna-chronicles/
npm run build    # vérification TypeScript + build dans dist/
```

Pour tester sur le téléphone en Wi-Fi : `npm run dev`, puis ouvrir l'adresse « Network » affichée, avec `/kizuna-chronicles/` à la fin.

## Déploiement

Chaque push sur `main` déclenche `.github/workflows/deploy.yml`, qui construit le site et le publie sur GitHub Pages.
Dans les réglages du dépôt, il faut choisir **Settings → Pages → Source : GitHub Actions**.

## Sauvegarde GitHub

1. Sur GitHub : **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Dans **Repository access**, choisis **Only select repositories**, puis le dépôt privé `kizuna-save`.
3. Dans **Permissions → Repository permissions → Contents**, choisis **Read and write**.
4. Dans le jeu, ouvre la roue dentée, puis renseigne le propriétaire (ton pseudo GitHub), le dépôt (`kizuna-save`) et le jeton.
5. **Envoyer** écrit `save.json` dans le dépôt (un commit par envoi). **Récupérer** remplace la partie locale.

Le jeton reste dans le stockage local du navigateur de l'appareil. Il n'est jamais inclus dans la sauvegarde.

## Illustrations

Les prompts Copilot sont dans `art/prompts.md` : 14 planches de 4 personnages (2 × 2).
Enregistre chaque planche dans `art/sheets/sheet-XX.png`, puis lance `npm run portraits` pour la découper en portraits
(`src/assets/characters/<id>.webp`). Ils remplacent automatiquement les visuels provisoires.

## Structure

| Dossier | Contenu |
|---|---|
| `src/data/characters.ts` | Les 54 personnages (nom, titre, classe, rareté) |
| `src/game/` | Règles : tirages, combat, étapes, idle, quêtes, état et sauvegarde locale |
| `src/save/github.ts` | Synchronisation avec l'API GitHub |
| `src/ui/` | Interface : écrans, fenêtres, portraits |

L'équilibrage se règle dans `src/game/stages.ts` (courbes `growth` et `goldGrowth`), `src/game/stats.ts` (niveaux, coûts) et `src/game/gacha.ts` (taux).
