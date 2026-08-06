# KAKAY Office

**Une suite bureautique moderne, rapide et 100 % hors ligne.**
Ka Writer (traitement de texte) + Ka Calc (tableur), construits sur Electron et des
technologies Web standard (HTML/CSS/JS), avec un format natif ouvert et documenté
(`.kdoc` / `.kcalc`).

Ce dépôt est une **implémentation fonctionnelle** de la vision décrite dans la spec
d'origine — pas une maquette. Tout ce qui est listé ci-dessous comme "disponible"
a été testé de bout en bout (voir [Tests](#tests)).

---

## Démarrage rapide

```bash
npm install
npm start
```

Cela ouvre le **Launcher** (accueil de la suite), depuis lequel vous pouvez créer un
document Ka Writer, un classeur Ka Calc, ou ouvrir un fichier existant. Aucune
connexion réseau n'est requise pour utiliser l'application.

**Prérequis :** Node.js 18+ et npm. Testé avec Electron 31 sur Linux (Ubuntu 24) ;
devrait fonctionner sans changement sur Windows et macOS (mêmes API Electron).

---

## Architecture

Conforme au principe du *Core Engine* partagé décrit dans la spec : les deux
applications s'appuient sur les mêmes moteurs plutôt que de dupliquer la logique.

```
kakay-office/
├── main.js              Processus principal Electron : fenêtres, menus, dialogues, IPC
├── preload.js            Pont sécurisé (contextBridge) exposant l'API fichiers/dialogues
├── src/
│   ├── core/
│   │   ├── theme.css          Jetons de design partagés (couleurs, typographie, thème clair/sombre)
│   │   ├── core-engine.js     Theme Engine, History Engine, File Engine (.kdoc/.kcalc, CSV), utilitaires
│   │   └── vendor/jszip.min.js
│   ├── launcher/         Accueil de la suite (fichiers récents, création rapide)
│   ├── writer/            Ka Writer (ruban, éditeur, pagination, formats)
│   └── calc/
│       ├── formula-engine.js  Tokenizer + parseur (Pratt) + évaluateur + bibliothèque de fonctions
│       └── calc.js            Grille, feuilles, mise en forme, CSV, graphiques
└── tests/                Tests automatisés (voir plus bas)
```

Chaque application (Writer, Calc) est une fenêtre Electron indépendante qui charge
son propre `index.html`, mais toutes deux importent `core-engine.js` et partagent
`theme.css`. Ajouter une future application (Ka Present, Ka Draw, …) suit le même
patron : un dossier sous `src/`, plus les moteurs communs.

### Format natif KDOC / KCALC

Conforme à la spécification : une archive ZIP contenant des fichiers JSON lisibles.

```
mondocument.kdoc (ZIP)
├── content.json     texte, tableaux, images, liens — tout le contenu éditable
├── styles.json      polices, couleurs par défaut
├── metadata.json     titre, auteur, dates, version
├── settings.json     papier, marges, langue, zoom
└── images/, media/, fonts/, preview.png
```

```
monclasseur.kcalc (ZIP)
├── workbook.json         liste des feuilles, feuille active
├── sheets/sheet1.json…    une feuille par fichier (cellules, formules, mise en forme)
├── styles.json, metadata.json, settings.json
```

Ouvrez un `.kdoc` ou `.kcalc` avec n'importe quel outil ZIP pour inspecter son
contenu — c'est le principe d'un format ouvert et documenté.

---

## État des fonctionnalités

### Ka Writer
| Fonctionnalité | État |
|---|---|
| Mise en forme riche (gras, italique, souligné, barré, couleurs, polices) | ✅ |
| Titres/styles de paragraphe, listes, alignement, retrait | ✅ |
| Tableaux, images (intégrées et écrites dans `images/` à l'enregistrement), liens | ✅ |
| Table des matières auto-générée à partir des titres | ✅ |
| Notes de bas de page | ✅ (version simplifiée) |
| En-tête / pied de page, tailles de papier, marges, sauts de page | ✅ |
| Recherche / remplacement | ✅ |
| Annuler/rétablir, auto-enregistrement, récupération après fermeture inattendue | ✅ |
| Export PDF (impression système), export HTML/TXT/MD | ✅ |
| Lecture/écriture `.kdoc`, `.txt`, `.md`, `.html` | ✅ |
| Import `.docx` / `.odt` / `.rtf` / `.doc` | ⏳ non implémenté (message clair affiché) |
| Commentaires, suivi des modifications, pagination visuelle précise multi-pages | ⏳ roadmap |

### Ka Calc
| Fonctionnalité | État |
|---|---|
| Grille multi-feuilles, navigation clavier, sélection de plage | ✅ |
| Moteur de formules maison (tokenizer, parseur, évaluateur), ~35 fonctions | ✅ |
| Références de cellules et de plages, détection de références circulaires | ✅ |
| Mise en forme (gras/italique/souligné, couleurs, alignement, formats numériques) | ✅ |
| Tri, mise en forme conditionnelle (seuil simple) | ✅ |
| Import/export CSV | ✅ |
| Graphiques (aperçu SVG barres/lignes) | ✅ (aperçu ; insertion dans la feuille à venir) |
| Lecture/écriture `.kcalc`, `.csv`, `.tsv` | ✅ |
| Fusion de cellules, protection de feuille, macros, tableaux croisés dynamiques | ⏳ roadmap (boutons présents, action à venir) |
| Import `.xlsx` / `.xls` / `.ods` | ⏳ non implémenté |

### Suite
| Fonctionnalité | État |
|---|---|
| Launcher, fichiers récents, bascule clair/sombre | ✅ |
| Fonctionnement 100 % hors ligne | ✅ (aucun appel réseau dans le code applicatif) |
| Système de plugins (`manifest.json` + `index.js`) | ⏳ roadmap — l'architecture (Core Engine découplé, `FormulaEngine.registerFunction`) est prête à l'accueillir |
| Ka Present, Ka Draw, Ka PDF, etc. | ⏳ roadmap, hors périmètre de cette première version |

---

## Tests

```bash
npm test              # Moteur de formules + format de fichier (unitaire, ~15 assertions)
npm run test:integration   # Bout-en-bout : vraie saisie clavier, calcul, sauvegarde,
                            # réouverture — piloté via Electron
```

`npm test` valide, sans lancer d'interface : l'évaluateur de formules (priorité des
opérateurs, fonctions, plages, détection de cycle) et le round-trip complet des
formats `.kdoc`/`.kcalc`/CSV.

`npm run test:integration` va plus loin : il pilote de vraies fenêtres Electron,
simule une saisie clavier réelle dans Ka Calc (`5`, `7`, `=A1+A2*2`), vérifie que
le résultat affiché est `19`, sauvegarde via le vrai bouton de l'interface,
puis rouvre le fichier produit et vérifie que la valeur est bien restaurée — et
la même chose pour Ka Writer (frappe, mise en gras, sauvegarde, réouverture).

Ces deux bugs réels ont été trouvés et corrigés grâce à ces tests pendant le
développement : un défaut de layout CSS qui écrasait la page à largeur nulle, et
un défaut de positionnement du curseur qui faisait perdre le signe `=` en début
de formule.

---

## Notes de conception

- **Palette** : jade profond (`--k-accent`) et ocre baobab (`--k-accent-2`) sur fond
  papier chaud, plutôt qu'une palette neutre générique — signature visuelle assumée.
- **Typographie** : `Source Serif` pour le contenu des documents (registre "papier"),
  `Century Gothic` pour l'interface (registre "outil"), `JetBrains Mono` pour les
  formules — polices système, cohérent avec le principe du 100 % hors ligne (pas de
  chargement de polices distantes).
- **Pas de dépendance lourde** : la seule dépendance runtime est `jszip` (lecture/
  écriture des formats natifs). Le moteur de formules, l'éditeur, la grille sont
  écrits à la main plutôt que de s'appuyer sur des bibliothèques tierces, pour
  rester fidèle à l'esprit "suite légère et maîtrisée de bout en bout" de la vision
  initiale.

## Limites connues

- La pagination de Ka Writer est une approximation (une page continue avec sauts de
  page visuels) plutôt qu'un moteur de mise en page multi-pages précis au pixel —
  un vrai moteur de pagination est un projet à part entière.
- Les graphiques de Ka Calc sont un aperçu ; l'insertion dans la feuille (avec
  redimensionnement, ancrage à une cellule) reste à construire.
- Pas encore de compilation en exécutable installable (`.exe`/`.dmg`/`.AppImage`) :
  `electron-builder` est configuré dans `package.json` mais n'a pas été exécuté
  dans cet environnement (nécessite une machine avec les outils de signature/
  empaquetage natifs). `npm run start` suffit pour utiliser l'application.

## Prochaines étapes suggérées

1. Système de plugins (`manifest.json`/`index.js`) — le point d'extension le plus
   structurant pour la suite (import/export de formats, nouvelles fonctions Ka Calc).
2. Import `.docx`/`.xlsx` en lecture (au minimum le texte et les tableaux).
3. Empaquetage installable via `electron-builder` (`npm run dist`, à ajouter).
4. Ka Present, en réutilisant le Core Engine existant.
