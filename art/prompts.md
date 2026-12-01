# Prompts d'illustrations — Copilot

Chaque prompt produit **une planche de 4 personnages** (grille 2 × 2), soit 14 images pour les 54 héros.
Le script `npm run portraits` découpe ensuite chaque planche et place les portraits dans le jeu.

## Marche à suivre

1. Ouvre Copilot (copilot.microsoft.com ou l'app) et colle un prompt tel quel.
2. Si l'image sort carrée ou horizontale, redemande : « Même image, au format portrait vertical 2:3 ».
   La planche 14 est l'exception : elle est **horizontale** (2 personnages côte à côte).
3. Vérifie la planche :
   - la grille est bien régulière (4 cases de même taille, ou 2 pour la planche 14) ;
   - chaque personnage est dans la bonne case (l'ordre compte, voir le tableau sous chaque prompt) ;
   - il n'y a ni texte, ni cadre.
   Sinon, régénère.
4. Télécharge l'image et enregistre-la dans `art/sheets/` sous le nom indiqué (par exemple `sheet-01.png`, `.jpg` ou `.webp` acceptés).
5. Lance `npm run portraits` : les portraits sont découpés, recadrés en 3:4 et écrits dans `src/assets/characters/`.
6. Vérifie le rendu avec `npm run dev`, puis commit et push pour les mettre en ligne.

Astuce : pour garder un style homogène, fais toutes les planches dans la **même conversation Copilot**
et commence par : « Je vais te demander plusieurs planches de personnages dans le même style. »

Les cadres de rareté, badges et icônes de classe sont ajoutés par le jeu : ne les demande pas dans l'image.
Le fond de chaque case suit la couleur de la classe (rouge = Attaquant, bleu = Tank, vert = Soigneur, violet = Soutien).

## Planche 01 → `art/sheets/sheet-01.png`

| Case | Héros | Rareté |
|---|---|---|
| Haut gauche | Amaterasu Hikari | UR |
| Haut droite | Kuroha Yami | UR |
| Bas gauche | Kagura Mai | UR |
| Bas droite | Raijin Takeru | UR |

```text
Anime gacha game character art, high-quality cel shading with soft painterly lighting, vibrant colors, clean line art, expressive eyes, same art style and lighting in every panel.
One vertical portrait image (2:3 aspect ratio) divided into a 2×2 grid of four equal panels separated by thin dark gutters.
Each panel contains exactly one character, half-body portrait (head to waist), facing the viewer, centered, with the head in the upper third and a little space above it. Each panel has its own simple soft gradient background in the color indicated, with a few light particles. No text, no letters, no names, no numbers, no logos, no borders, no frames, no watermark.

Top-left panel: Amaterasu Hikari, sun empress: young woman with long flowing golden-orange hair and a radiant sun crown, amber eyes, white and gold ceremonial kimono-armor with flame patterns, holding a blazing sun-blade, confident regal smile, glowing solar halo behind her. Legendary look: very ornate outfit, strong magical glow and sparkling particles. Background: deep crimson red.
Top-right panel: Kuroha Yami, blade of the void: young man with messy black hair and a single silver streak, glowing violet eyes, long black coat with torn edges, dark katana trailing purple void energy, cool stern expression. Legendary look: very ornate outfit, strong magical glow and sparkling particles. Background: deep crimson red.
Bottom-left panel: Kagura Mai, star dancer: young woman with lavender twin tails and star hairpins, pink eyes, elegant indigo and white shrine-dancer outfit with flowing ribbons, twin fans glowing with starlight, playful wink. Legendary look: very ornate outfit, strong magical glow and sparkling particles. Background: deep crimson red.
Bottom-right panel: Raijin Takeru, thunder shield: broad-shouldered young man with spiky blond hair, gold eyes, heavy ornate armor with taiko drum motifs, huge round shield crackling with lightning, determined grin. Legendary look: very ornate outfit, strong magical glow and sparkling particles. Background: steel blue.
```

## Planche 02 → `art/sheets/sheet-02.png`

| Case | Héros | Rareté |
|---|---|---|
| Haut gauche | Seraphine Aoi | UR |
| Haut droite | Tsukuyomi Rei | UR |
| Bas gauche | Akane Homura | SSR |
| Bas droite | Shiro Fubuki | SSR |

```text
Anime gacha game character art, high-quality cel shading with soft painterly lighting, vibrant colors, clean line art, expressive eyes, same art style and lighting in every panel.
One vertical portrait image (2:3 aspect ratio) divided into a 2×2 grid of four equal panels separated by thin dark gutters.
Each panel contains exactly one character, half-body portrait (head to waist), facing the viewer, centered, with the head in the upper third and a little space above it. Each panel has its own simple soft gradient background in the color indicated, with a few light particles. No text, no letters, no names, no numbers, no logos, no borders, no frames, no watermark.

Top-left panel: Seraphine Aoi, saint of the tides: young woman with long wavy aqua-blue hair, sea-green eyes, white and turquoise priestess robes with pearl ornaments, staff topped with a glowing seashell, gentle serene smile, water droplets floating around her. Legendary look: very ornate outfit, strong magical glow and sparkling particles. Background: soft mint green.
Top-right panel: Tsukuyomi Rei, lunar oracle: young woman with straight silver hair and a crescent moon ornament, pale violet eyes, dark navy robes with silver embroidery and a sheer veil, holding a glowing crystal orb, calm mysterious expression. Legendary look: very ornate outfit, strong magical glow and sparkling particles. Background: violet purple.
Bottom-left panel: Akane Homura, scarlet flame: young woman with a short fiery red bob, orange eyes, red and black battle kimono with burning sleeves, flaming spear, fierce excited grin. Epic look: detailed outfit, magical glow. Background: deep crimson red.
Bottom-right panel: Shiro Fubuki, frost princess: young woman with long white hair and an ice crystal tiara, icy blue eyes, pale blue royal dress with an armored bodice, ice rapier, cold elegant gaze, snowflakes around her. Epic look: detailed outfit, magical glow. Background: deep crimson red.
```

## Planche 03 → `art/sheets/sheet-03.png`

| Case | Héros | Rareté |
|---|---|---|
| Haut gauche | Kaito Arashi | SSR |
| Haut droite | Sora Amane | SSR |
| Bas gauche | Ayame Kirishima | SSR |
| Bas droite | Ren Kurogane | SSR |

```text
Anime gacha game character art, high-quality cel shading with soft painterly lighting, vibrant colors, clean line art, expressive eyes, same art style and lighting in every panel.
One vertical portrait image (2:3 aspect ratio) divided into a 2×2 grid of four equal panels separated by thin dark gutters.
Each panel contains exactly one character, half-body portrait (head to waist), facing the viewer, centered, with the head in the upper third and a little space above it. Each panel has its own simple soft gradient background in the color indicated, with a few light particles. No text, no letters, no names, no numbers, no logos, no borders, no frames, no watermark.

Top-left panel: Kaito Arashi, storm knight: young man with short teal hair swept by the wind, grey eyes, silver knight armor with a dark blue cape, greatsword wrapped in swirling wind, heroic determined look. Epic look: detailed outfit, magical glow. Background: deep crimson red.
Top-right panel: Sora Amane, sky archer: young woman with a sky-blue ponytail, light blue eyes, white and sky-blue hunter outfit with feather accessories, elegant longbow, focused gaze, feathers drifting around. Epic look: detailed outfit, magical glow. Background: deep crimson red.
Bottom-left panel: Ayame Kirishima, mist ninja: young woman with dark purple hair in a high ponytail, magenta eyes, black and purple ninja outfit with a lowered face scarf, kunai in hand, sly smile, mist swirling around. Epic look: detailed outfit, magical glow. Background: deep crimson red.
Bottom-right panel: Ren Kurogane, steel wall: tall young man with short dark grey hair, steel-colored eyes, heavy black-iron plate armor, large tower shield, calm stoic expression. Epic look: detailed outfit, magical glow. Background: steel blue.
```

## Planche 04 → `art/sheets/sheet-04.png`

| Case | Héros | Rareté |
|---|---|---|
| Haut gauche | Mikoto Shirogane | SSR |
| Haut droite | Hana Sakuraba | SSR |
| Bas gauche | Rin Tachibana | SSR |
| Bas droite | Yuki Mizore | SSR |

```text
Anime gacha game character art, high-quality cel shading with soft painterly lighting, vibrant colors, clean line art, expressive eyes, same art style and lighting in every panel.
One vertical portrait image (2:3 aspect ratio) divided into a 2×2 grid of four equal panels separated by thin dark gutters.
Each panel contains exactly one character, half-body portrait (head to waist), facing the viewer, centered, with the head in the upper third and a little space above it. Each panel has its own simple soft gradient background in the color indicated, with a few light particles. No text, no letters, no names, no numbers, no logos, no borders, no frames, no watermark.

Top-left panel: Mikoto Shirogane, sanctuary guardian: young woman with long silver-white hair in a braid, gold eyes, white and red shrine-guardian armor, naginata and a shield covered in paper talismans, resolute look. Epic look: detailed outfit, magical glow. Background: steel blue.
Top-right panel: Hana Sakuraba, petal priestess: young woman with long soft pink hair and cherry blossom ornaments, pink eyes, white and sakura-pink miko outfit, staff with a blossoming branch, warm smile, petals floating. Epic look: detailed outfit, magical glow. Background: soft mint green.
Bottom-left panel: Rin Tachibana, battlefield medic: young woman with short dark green hair and glasses, green eyes, military-style medic coat with a white cross armband, medical satchel and a glowing syringe, confident smirk. Epic look: detailed outfit, magical glow. Background: soft mint green.
Bottom-right panel: Yuki Mizore, winter singer: young woman with shoulder-length light blue hair and a snowflake clip, blue eyes, fluffy white winter idol outfit with a scarf, holding a microphone, singing joyfully. Epic look: detailed outfit, magical glow. Background: violet purple.
```

## Planche 05 → `art/sheets/sheet-05.png`

| Case | Héros | Rareté |
|---|---|---|
| Haut gauche | Nanami Kotone | SSR |
| Haut droite | Haruto Kagami | SSR |
| Bas gauche | Natsu Hinata | SR |
| Bas droite | Momo Kasugai | SR |

```text
Anime gacha game character art, high-quality cel shading with soft painterly lighting, vibrant colors, clean line art, expressive eyes, same art style and lighting in every panel.
One vertical portrait image (2:3 aspect ratio) divided into a 2×2 grid of four equal panels separated by thin dark gutters.
Each panel contains exactly one character, half-body portrait (head to waist), facing the viewer, centered, with the head in the upper third and a little space above it. Each panel has its own simple soft gradient background in the color indicated, with a few light particles. No text, no letters, no names, no numbers, no logos, no borders, no frames, no watermark.

Top-left panel: Nanami Kotone, celestial idol: young woman with long golden-to-pink gradient hair in a side ponytail, star-shaped pupils, sparkling white and gold idol stage costume, heart-shaped microphone, bright wink and peace sign. Epic look: detailed outfit, magical glow. Background: violet purple.
Top-right panel: Haruto Kagami, master of mirrors: young man with neat dark blue hair, one eye hidden behind long bangs, silver eyes, elegant magician coat decorated with mirror shards, floating hexagonal mirrors around him, smug smile. Epic look: detailed outfit, magical glow. Background: violet purple.
Bottom-left panel: Natsu Hinata, solar swordsman: young man with spiky orange hair, amber eyes, light leather armor over a red tunic, sword glowing with warm light, energetic grin. Rare look: well-detailed outfit, light magical accents. Background: deep crimson red.
Bottom-right panel: Momo Kasugai, apprentice mage: girl with fluffy peach-colored hair, big pink eyes, oversized witch hat and purple apprentice robe, small sparking wand, slightly nervous smile. Rare look: well-detailed outfit, light magical accents. Background: deep crimson red.
```

## Planche 06 → `art/sheets/sheet-06.png`

| Case | Héros | Rareté |
|---|---|---|
| Haut gauche | Riku Saotome | SR |
| Haut droite | Genji Okami | SR |
| Bas gauche | Aiko Murasaki | SR |
| Bas droite | Shun Kazama | SR |

```text
Anime gacha game character art, high-quality cel shading with soft painterly lighting, vibrant colors, clean line art, expressive eyes, same art style and lighting in every panel.
One vertical portrait image (2:3 aspect ratio) divided into a 2×2 grid of four equal panels separated by thin dark gutters.
Each panel contains exactly one character, half-body portrait (head to waist), facing the viewer, centered, with the head in the upper third and a little space above it. Each panel has its own simple soft gradient background in the color indicated, with a few light particles. No text, no letters, no names, no numbers, no logos, no borders, no frames, no watermark.

Top-left panel: Riku Saotome, wind lancer: young man with messy green hair, green eyes, light green and white armor, long spear with fluttering wind ribbons, calm focused look. Rare look: well-detailed outfit, light magical accents. Background: deep crimson red.
Top-right panel: Genji Okami, wandering samurai: young man with long black hair tied back and a small scar on the cheek, dark eyes, worn indigo hakama and haori, katana resting on his shoulder, laid-back smile. Rare look: well-detailed outfit, light magical accents. Background: deep crimson red.
Bottom-left panel: Aiko Murasaki, violet witch: young woman with long straight purple hair, violet eyes, dark purple lace witch dress, spellbook with glowing purple runes, mischievous smile. Rare look: well-detailed outfit, light magical accents. Background: deep crimson red.
Bottom-right panel: Shun Kazama, scout: young man with short brown hair and goggles on his forehead, hazel eyes, practical brown scout jacket with many pouches, twin daggers, alert expression. Rare look: well-detailed outfit, light magical accents. Background: deep crimson red.
```

## Planche 07 → `art/sheets/sheet-07.png`

| Case | Héros | Rareté |
|---|---|---|
| Haut gauche | Ichika Ryugasaki | SR |
| Haut droite | Daichi Iwamoto | SR |
| Bas gauche | Tomoe Shimizu | SR |
| Bas droite | Kenta Mori | SR |

```text
Anime gacha game character art, high-quality cel shading with soft painterly lighting, vibrant colors, clean line art, expressive eyes, same art style and lighting in every panel.
One vertical portrait image (2:3 aspect ratio) divided into a 2×2 grid of four equal panels separated by thin dark gutters.
Each panel contains exactly one character, half-body portrait (head to waist), facing the viewer, centered, with the head in the upper third and a little space above it. Each panel has its own simple soft gradient background in the color indicated, with a few light particles. No text, no letters, no names, no numbers, no logos, no borders, no frames, no watermark.

Top-left panel: Ichika Ryugasaki, dragon tamer: young woman with red braided hair, golden eyes, dragon-scale leather outfit, a small red baby dragon perched on her shoulder, whip in hand, bold smile. Rare look: well-detailed outfit, light magical accents. Background: deep crimson red.
Top-right panel: Daichi Iwamoto, stone guard: big young man with short brown hair, brown eyes, rocky stone-plated armor, massive stone shield, gentle steady smile. Rare look: well-detailed outfit, light magical accents. Background: steel blue.
Bottom-left panel: Tomoe Shimizu, temple guardian: young woman with a dark blue bob, blue eyes, white and navy temple guard uniform with light armor, round bronze shield and short spear, serious expression. Rare look: well-detailed outfit, light magical accents. Background: steel blue.
Bottom-right panel: Kenta Mori, blacksmith: muscular young man with short black hair and a headband, brown eyes, leather apron over armor plates, giant forge hammer, cheerful grin with soot on his cheek. Rare look: well-detailed outfit, light magical accents. Background: steel blue.
```

## Planche 08 → `art/sheets/sheet-08.png`

| Case | Héros | Rareté |
|---|---|---|
| Haut gauche | Chiyo Fujimiya | SR |
| Haut droite | Yui Haneda | SR |
| Bas gauche | Haru Nishimura | SR |
| Bas droite | Kotori Asahi | SR |

```text
Anime gacha game character art, high-quality cel shading with soft painterly lighting, vibrant colors, clean line art, expressive eyes, same art style and lighting in every panel.
One vertical portrait image (2:3 aspect ratio) divided into a 2×2 grid of four equal panels separated by thin dark gutters.
Each panel contains exactly one character, half-body portrait (head to waist), facing the viewer, centered, with the head in the upper third and a little space above it. Each panel has its own simple soft gradient background in the color indicated, with a few light particles. No text, no letters, no names, no numbers, no logos, no borders, no frames, no watermark.

Top-left panel: Chiyo Fujimiya, devoted nurse: young woman with light brown hair in a low bun, kind brown eyes, white and soft green nurse uniform with a short cape, glowing healing bandage, caring smile. Rare look: well-detailed outfit, light magical accents. Background: soft mint green.
Top-right panel: Yui Haneda, flower-shop healer: young woman with wavy orange-blonde hair and a flower crown, green eyes, apron dress with flower patterns, basket of glowing flowers, sweet smile. Rare look: well-detailed outfit, light magical accents. Background: soft mint green.
Bottom-left panel: Haru Nishimura, peaceful monk: young man with a shaved head, calm half-closed eyes, orange and brown monk robes, softly glowing prayer beads, serene smile. Rare look: well-detailed outfit, light magical accents. Background: soft mint green.
Bottom-right panel: Kotori Asahi, morning bard: young woman with short golden hair and a feathered hat, orange eyes, colorful bard outfit, playing a lute, cheerful singing expression. Rare look: well-detailed outfit, light magical accents. Background: violet purple.
```

## Planche 09 → `art/sheets/sheet-09.png`

| Case | Héros | Rareté |
|---|---|---|
| Haut gauche | Emi Hoshizora | SR |
| Haut droite | Misaki Tanabe | SR |
| Bas gauche | Taro Yamada | R |
| Bas droite | Yuto Sasaki | R |

```text
Anime gacha game character art, high-quality cel shading with soft painterly lighting, vibrant colors, clean line art, expressive eyes, same art style and lighting in every panel.
One vertical portrait image (2:3 aspect ratio) divided into a 2×2 grid of four equal panels separated by thin dark gutters.
Each panel contains exactly one character, half-body portrait (head to waist), facing the viewer, centered, with the head in the upper third and a little space above it. Each panel has its own simple soft gradient background in the color indicated, with a few light particles. No text, no letters, no names, no numbers, no logos, no borders, no frames, no watermark.

Top-left panel: Emi Hoshizora, astrologer: young woman with long navy hair and star-shaped clips, purple eyes, starry dark blue cloak, holding a brass astrolabe, dreamy curious look. Rare look: well-detailed outfit, light magical accents. Background: violet purple.
Top-right panel: Misaki Tanabe, street singer: young woman with short pink and black two-tone hair, pink eyes, casual streetwear with a hoodie and headphones, microphone in hand, energetic smile. Rare look: well-detailed outfit, light magical accents. Background: violet purple.
Bottom-left panel: Taro Yamada, recruit: young man with short black hair, brown eyes, simple recruit uniform with a light chestplate, basic sword, eager smile. Common look: simple, clean outfit, no magical effects. Background: deep crimson red.
Bottom-right panel: Yuto Sasaki, archer: young man with short dark brown hair, brown eyes, green hunter tunic, wooden bow, calm look. Common look: simple, clean outfit, no magical effects. Background: deep crimson red.
```

## Planche 10 → `art/sheets/sheet-10.png`

| Case | Héros | Rareté |
|---|---|---|
| Haut gauche | Nao Fujita | R |
| Haut droite | Rina Hayashi | R |
| Bas gauche | Saki Ueda | R |
| Bas droite | Asuka Nakano | R |

```text
Anime gacha game character art, high-quality cel shading with soft painterly lighting, vibrant colors, clean line art, expressive eyes, same art style and lighting in every panel.
One vertical portrait image (2:3 aspect ratio) divided into a 2×2 grid of four equal panels separated by thin dark gutters.
Each panel contains exactly one character, half-body portrait (head to waist), facing the viewer, centered, with the head in the upper third and a little space above it. Each panel has its own simple soft gradient background in the color indicated, with a few light particles. No text, no letters, no names, no numbers, no logos, no borders, no frames, no watermark.

Top-left panel: Nao Fujita, brawler: young woman with short messy red-brown hair, orange eyes, sporty martial-arts outfit, bandaged fists raised, cocky grin. Common look: simple, clean outfit, no magical effects. Background: deep crimson red.
Top-right panel: Rina Hayashi, fencer: young woman with a blonde ponytail, blue eyes, white fencing jacket with a red sash, rapier, proud look. Common look: simple, clean outfit, no magical effects. Background: deep crimson red.
Bottom-left panel: Saki Ueda, knife thrower: young woman with a dark teal bob, green eyes, traveling performer outfit with a knife belt, fanned throwing knives, playful smirk. Common look: simple, clean outfit, no magical effects. Background: deep crimson red.
Bottom-right panel: Asuka Nakano, kendoka: young woman with long black hair in a high ponytail, dark eyes, navy kendo uniform, bamboo shinai, focused expression. Common look: simple, clean outfit, no magical effects. Background: deep crimson red.
```

## Planche 11 → `art/sheets/sheet-11.png`

| Case | Héros | Rareté |
|---|---|---|
| Haut gauche | Kenji Ishida | R |
| Haut droite | Hiro Matsuda | R |
| Bas gauche | Daisuke Shimada | R |
| Bas droite | Goro Takeda | R |

```text
Anime gacha game character art, high-quality cel shading with soft painterly lighting, vibrant colors, clean line art, expressive eyes, same art style and lighting in every panel.
One vertical portrait image (2:3 aspect ratio) divided into a 2×2 grid of four equal panels separated by thin dark gutters.
Each panel contains exactly one character, half-body portrait (head to waist), facing the viewer, centered, with the head in the upper third and a little space above it. Each panel has its own simple soft gradient background in the color indicated, with a few light particles. No text, no letters, no names, no numbers, no logos, no borders, no frames, no watermark.

Top-left panel: Kenji Ishida, novice guardian: young man with short light brown hair, brown eyes, slightly oversized helmet and simple armor, wooden shield, nervous but brave smile. Common look: simple, clean outfit, no magical effects. Background: steel blue.
Top-right panel: Hiro Matsuda, city guard: young man with short dark hair, grey eyes, blue city-guard uniform with metal shoulder plates, halberd and kite shield, dutiful expression. Common look: simple, clean outfit, no magical effects. Background: steel blue.
Bottom-left panel: Daisuke Shimada, shield bearer: young man with buzz-cut black hair, brown eyes, sturdy leather and chain armor, large rectangular shield, stubborn look. Common look: simple, clean outfit, no magical effects. Background: steel blue.
Bottom-right panel: Goro Takeda, wrestler: big young man with short spiky black hair, brown eyes, sumo-inspired outfit with a rope belt, arms crossed, confident grin. Common look: simple, clean outfit, no magical effects. Background: steel blue.
```

## Planche 12 → `art/sheets/sheet-12.png`

| Case | Héros | Rareté |
|---|---|---|
| Haut gauche | Takumi Fukuda | R |
| Haut droite | Sakura Ono | R |
| Bas gauche | Kana Inoue | R |
| Bas droite | Mio Aoki | R |

```text
Anime gacha game character art, high-quality cel shading with soft painterly lighting, vibrant colors, clean line art, expressive eyes, same art style and lighting in every panel.
One vertical portrait image (2:3 aspect ratio) divided into a 2×2 grid of four equal panels separated by thin dark gutters.
Each panel contains exactly one character, half-body portrait (head to waist), facing the viewer, centered, with the head in the upper third and a little space above it. Each panel has its own simple soft gradient background in the color indicated, with a few light particles. No text, no letters, no names, no numbers, no logos, no borders, no frames, no watermark.

Top-left panel: Takumi Fukuda, sturdy fisherman: tanned young man with short sea-blue hair and a bandana, blue eyes, fisherman coat, holding a big wooden oar like a shield, relaxed smile. Common look: simple, clean outfit, no magical effects. Background: steel blue.
Top-right panel: Sakura Ono, healer student: girl with pink hair in two short pigtails, pink eyes, white and pink healer school uniform, small glowing staff, shy smile. Common look: simple, clean outfit, no magical effects. Background: soft mint green.
Bottom-left panel: Kana Inoue, herbalist: young woman with long green hair in a loose braid, green eyes, earthy apron with herb pouches, bundle of fresh herbs, gentle smile. Common look: simple, clean outfit, no magical effects. Background: soft mint green.
Bottom-right panel: Mio Aoki, apprentice priestess: girl with straight black hair and a red ribbon, dark eyes, simple red and white miko outfit, gohei wand, earnest look. Common look: simple, clean outfit, no magical effects. Background: soft mint green.
```

## Planche 13 → `art/sheets/sheet-13.png`

| Case | Héros | Rareté |
|---|---|---|
| Haut gauche | Hina Ogawa | R |
| Haut droite | Mei Kobayashi | R |
| Bas gauche | Sota Kimura | R |
| Bas droite | Yota Endo | R |

```text
Anime gacha game character art, high-quality cel shading with soft painterly lighting, vibrant colors, clean line art, expressive eyes, same art style and lighting in every panel.
One vertical portrait image (2:3 aspect ratio) divided into a 2×2 grid of four equal panels separated by thin dark gutters.
Each panel contains exactly one character, half-body portrait (head to waist), facing the viewer, centered, with the head in the upper third and a little space above it. Each panel has its own simple soft gradient background in the color indicated, with a few light particles. No text, no letters, no names, no numbers, no logos, no borders, no frames, no watermark.

Top-left panel: Hina Ogawa, acolyte: young woman with a light blonde bob, blue eyes, white acolyte robe with blue trim, holding a small lantern, kind smile. Common look: simple, clean outfit, no magical effects. Background: soft mint green.
Top-right panel: Mei Kobayashi, studious student: young woman with brown hair in a low ponytail and round glasses, brown eyes, school uniform with a cardigan, stack of books, thoughtful smile. Common look: simple, clean outfit, no magical effects. Background: violet purple.
Bottom-left panel: Sota Kimura, messenger: young man with short light brown hair, brown eyes, courier outfit with a cap and messenger bag, letter in hand, cheerful expression. Common look: simple, clean outfit, no magical effects. Background: violet purple.
Bottom-right panel: Yota Endo, war drummer: young man with spiky red hair and a headband, red eyes, festival happi coat, taiko drumsticks raised, shouting with energy. Common look: simple, clean outfit, no magical effects. Background: violet purple.
```

## Planche 14 → `art/sheets/sheet-14.png` (horizontale)

| Case | Héros | Rareté |
|---|---|---|
| Gauche | Jun Maeda | R |
| Droite | Nene Shibata | R |

```text
Anime gacha game character art, high-quality cel shading with soft painterly lighting, vibrant colors, clean line art, expressive eyes, same art style and lighting in every panel.
One horizontal landscape image (3:2 aspect ratio) divided into two equal side-by-side panels separated by a thin dark gutter.
Each panel contains exactly one character, half-body portrait (head to waist), facing the viewer, centered, with the head in the upper third and a little space above it. Each panel has its own simple soft gradient background in the color indicated, with a few light particles. No text, no letters, no names, no numbers, no logos, no borders, no frames, no watermark.

Left panel: Jun Maeda, cook: young man with short black hair under a white bandana, brown eyes, chef jacket, holding a ladle and a steaming bowl, warm smile. Common look: simple, clean outfit, no magical effects. Background: violet purple.
Right panel: Nene Shibata, mountain guide: young woman with short auburn hair, green eyes, hiking outfit with a backpack and rope, holding a map and compass, friendly smile. Common look: simple, clean outfit, no magical effects. Background: violet purple.
```

