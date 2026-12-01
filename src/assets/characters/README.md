# Illustrations des personnages

Ce dossier contient un portrait par personnage, nommé avec l'identifiant du héros (`amaterasu-hikari.webp`…).
Chaque image présente ici remplace automatiquement le visuel provisoire au prochain build.

## Méthode conseillée : les planches

1. Génère les planches avec les prompts de `art/prompts.md` (4 personnages par image, 14 images au total).
2. Enregistre-les dans `art/sheets/` (`sheet-01.png`, `sheet-02.png`…).
3. Lance `npm run portraits` : le script découpe chaque planche et écrit les portraits ici, en 480 × 640 (WebP).

Pour refaire une seule planche : `npm run portraits sheet-03`.

## Image isolée

Tu peux aussi déposer directement un fichier `<id>.webp` (ou `.png`, `.jpg`), au format portrait 3:4.
Les identifiants sont listés dans `art/sheets.json`. Attention : `npm run portraits` réécrit les portraits des planches présentes dans `art/sheets/`.
