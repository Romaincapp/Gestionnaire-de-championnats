# 📚 Documentation Technique - Gestionnaire de Championnats

## 🎯 Vue d'ensemble

Application de gestion de championnats de tennis de table. Chaque **journée**
choisit indépendamment un type (`championship` ou `chrono`, voir `claude.md`
pour le détail de cette architecture par-journée) :
- 🎾 **Championship** : Matchs par tours (round-robin, suisse) + 🏆 **POOL** : Poules + phase finale
- ⏱️ **CHRONO** : Courses avec chronométrage
- 🏅 **Multisport** : onglet combiné qui apparaît automatiquement dès qu'il y a au moins une journée Matchs ET une journée Chrono — classement combiné entre les deux. Courses seules : pas d'onglet Multisport, « 🏆 Classement » ouvre le classement des courses

Ce fichier documente les modules `src/` un par un. **Attention** : les listes
de fonctions ci-dessous sont indicatives, pas exhaustives — certains modules
(`pools.iife.js`, `multisport.iife.js`) exposent 60+ fonctions et le code
évolue plus vite que cette doc. Avant de supposer qu'une fonction existe,
n'existe pas, ou est dans tel fichier, **grep son nom exact dans tout `src/`**
plutôt que de faire confiance à cette liste (voir issues #64/#65 sur GitHub
pour un exemple de dérive doc/code qui a causé de faux diagnostics).

## 📁 Architecture du projet

```
.
├── index.html              # Point d'entrée principal
├── styles.css              # Styles globaux
├── script.js               # Legacy — dark mode uniquement (37 lignes), PAS la logique de l'app
├── AGENTS.md               # Cette documentation
├── claude.md                # Guide d'architecture pour agents IA (structure de données, patterns critiques)
├── src/                    # Toute la logique applicative (21 modules IIFE, ~31k lignes)
│   ├── config.iife.js      # Configuration (divisions, terrains)
│   ├── utils.iife.js       # Fonctions utilitaires
│   ├── notifications.iife.js # Système de notifications
│   ├── state.iife.js       # État global (championship) et localStorage
│   ├── clubs.iife.js       # Gestion des clubs
│   ├── multisport.iife.js  # Sélecteur de type par journée, UI Chrono par journée, classement combiné (le plus gros module fonctionnellement, ~3700 lignes)
│   ├── players.iife.js     # Gestion des joueurs (journées Championship)
│   ├── ui.iife.js          # Onglets/journées, addNewDay/removeDay/clearDayData, pont Chrono↔raceData
│   ├── scoring.iife.js     # Format de score par journée (2 scores / sets best-of N), règle de fin de match commune, saisie set par set, voir section 8 bis
│   ├── matches.iife.js     # Mode CHAMPIONSHIP (matchs par tours)
│   ├── pools.iife.js       # Mode POOL (poules + phase finale) — le plus gros fichier, ~7200 lignes
│   ├── ranking.iife.js     # Classements et statistiques Championship
│   ├── export-json.iife.js # Export/Import JSON du championnat
│   ├── export-print.iife.js # Impression / PDF (feuilles de match, récaps)
│   ├── chrono.iife.js      # Moteur de chronométrage live (raceData, timer, tours) — backend du mode CHRONO par journée, voir section 11
│   ├── lists.iife.js       # « 📋 Listes ▾ » : fiche individuelle, meilleures performances, voir section 12 bis
│   ├── search.iife.js      # Barre de recherche 🔍 dans la page (façon Ctrl+F), voir section 13 bis
│   ├── darkmode.iife.js    # Mode sombre : assombrit les couleurs inline claires, voir section 13 ter
│   ├── mobile.iife.js      # Téléphone : tableaux trop larges défilables, voir section 13 quater
│   ├── a11y.iife.js        # Clavier : fenêtres (dialog, focus, Tab, Échap) et éléments cliquables, voir section 13 quinquies
│   └── init.iife.js        # Bootstrap de l'application, chargé en dernier
├── examples/               # Exports JSON d'exemple (noms anonymisés)
├── scripts/                # Scripts utilitaires (fusion, extraction de clubs, fixtures)
└── tests/fixtures/         # Données de test (noms anonymisés)
```
Ordre de chargement dans `index.html` : config, utils, notifications, state,
clubs, multisport, players, ui, matches, pools, ranking, export-json,
export-print, chrono, lists, search, darkmode, mobile, a11y, init (puis `script.js`). Un script chargé plus tard peut écraser un
`window.x =` du même nom défini plus tôt — c'est ce qui rendait
`export.iife.js` (supprimé, issue #64) mort : ses fonctions étaient
écrasées par `export-json.iife.js`/`export-print.iife.js` chargés après.

## 🔧 Modules détaillés

### 1. config.iife.js
**Rôle** : Configuration globale de l'application

**Fonctions exposées** :
- `config` (objet global) - Configuration active
- `DEFAULT_CONFIG` - Configuration par défaut
- `initializeDivisions(n)` - Initialise les divisions
- `updateDivisionConfig()` / `updateCourtConfig()` - `onchange` des menus Divisions / Terrains : appliqués aussitôt (plus de bouton « Appliquer » depuis 2026-10-29), via `changeConfiguration`. Confirmation seulement si le changement touche l'existant (`configChangeWarning(div, terrains)` → texte ou null) : division retirée qui a des joueurs/matchs (masqués, jamais supprimés) ou matchs déjà générés qui changeraient de terrain (`countMatchesChangingCourt(div, terrains)`). Annuler remet le menu
- `getCourtsForDivision(div, nbDiv?, nbTerrains?)` - plage de terrains d'une division (configuration actuelle, ou hypothétique avec les 2 derniers arguments)
- `getNumberOfDivisions()` - Retourne le nombre de divisions
- `getNumberOfCourts()` - Retourne le nombre de terrains
- `applyConfiguration()` - Enregistre `config` dans `championship.config` et réaffiche sur place les journées Matchs (divisions, joueurs, matchs, poules, phase finale, stats, pastilles de terrains) — plus de `location.reload()` ; les journées Courses ne sont pas redessinées

### 2. utils.iife.js
**Rôle** : Fonctions utilitaires pures

**Fonctions exposées** :
- `formatProperName(name)` - Formate un nom (Nom Prénom)
- `hasReverseMatchInDay(matches, p1, p2)` - Vérifie si un match existe déjà
- `generateId()` - Génère un ID unique
- `formatTime(ms)` - Formate un temps en mm:ss.ms
- `calculateWinRate(wins, total)` - Calcule le % de victoires
- `shuffleArray(array)` - Mélange un tableau
- `isNewerVersion(newData, currentData)` - Compare les versions
- `rankingPrintCSS()` - règles `@media print` communes aux documents de classement (`window.open`) : tableaux sécables, `thead` répété, couleurs gardées, contrôles masqués, tableaux resserrés en portrait, chaque division à partir de la 2e sur une nouvelle page (`.division`, `.ranking-division`, `.division-ranking` : classe à poser sur tout nouveau bloc de division) ; aucun `@page size` (orientation au choix de l'utilisateur) ; à inclure dans tout nouveau document de classement
- `parseDelimitedText(texte)` (CSV / collage de tableur → lignes ; séparateur tabulation, `;` ou `,` deviné, guillemets, BOM), `readImportHeader(cellules)` (ligne de titres → sens des colonnes `nom`/`prenom`/`club`/`category`/`event`/`division`/`keep`, ou null), `importRowsFromTable(lignes)` (→ `[{nom, prenom, club, category, event, division}]` ou null sans titres ; colonne « Réinscrire » marquée : seules ces lignes). Utilisées par le collage des deux tableaux d'ajout (`onBulkGridPaste`, `onPlayerGridPaste` → `fillPlayerGridFromImport`), `loadBulkParticipantsText` / `importBulkParticipantsFile` (lien « 📁 ou importer un fichier CSV » des participants, rempli dans le tableau) et `handleFileInputForDay` (fichier joueurs : avec titres, club et division repris)
- `championshipSummaryText(stats)` - « 1 journée · 151 matchs » pour l'en-tête des exports (remplace les cartes de statistiques)
- **Sécurité des données externes** : `sanitizeText(str)` (`< > "` → `‹ › ″`, `&` d'entité → `＆` ; apostrophe gardée), `sanitizeStoredData(valeur)` (en profondeur, clés comprises ; dans les champs identifiants `id`/`bib`/`*Id`/`division`/`dayNumber`/`position`/`lane`, retire aussi `' ( ) ; , \\ ` { } =`), `parseStoredJSON(texte)` = `JSON.parse` + nettoyage. **Tout JSON venu d'un fichier ou du localStorage passe par `parseStoredJSON`** (contrôlé par `tests/unit/security.test.js`) ; `parseDelimitedText` nettoie ses cellules. `messageTargetOrigin()` : cible des `postMessage` vers les fenêtres de classement / second écran ; chaque écouteur `message` vérifie `event.source`

### 3. notifications.iife.js
**Rôle** : Système de notifications toast

**Fonctions exposées** :
- `showNotification(message, type)` - Affiche une notification
  - `type` : 'info' | 'success' | 'warning' | 'error'
- `reportSaveFailure(store, error)` / `reportSaveSuccess(store)` - Échec de
  sauvegarde localStorage (quota plein, navigation privée) : un seul bandeau
  rouge persistant avec bouton « Exporter maintenant », retiré automatiquement
  quand toutes les sauvegardes (`'championship'`, `'chrono'`) réussissent de
  nouveau. Appelées par `saveToLocalStorage()` et `saveChronoToLocalStorage()`
- `announce(message, assertive)` - Annonce aux lecteurs d'écran via deux zones permanentes et
  invisibles (`#a11yLiveStatus` polie, `#a11yLiveAlert` prioritaire) ; `showNotification`
  l'appelle (prioritaire pour `warning`/`error`). Couleurs des toasts prises dans la palette
- `appAlert(message)` - **remplace `window.alert`** : fenêtre de l'app `.app-alert`
  (`role="alertdialog"`, message en `aria-describedby`, retours à la ligne gardés, bouton OK
  focalisé, focus rendu à la fermeture), non bloquante (une boîte native gelait l'affichage,
  chrono compris). Les appels `alert(...)` des modules n'ont pas changé ; les tests qui
  remplacent `window.alert` par un `jest.fn()` continuent de marcher. `confirm()`/`prompt()`
  restent natifs (réponse attendue de façon synchrone)

### 4. state.iife.js
**Rôle** : Gestion de l'état global et persistance

**Variables exposées** :
- `championship` (objet global) - Données du championnat
- `importedChampionshipData` - Données importées temporairement
- `showForfaitButtons` - État des boutons de forfait

**Fonctions exposées** :
- `saveToLocalStorage()` - Sauvegarde dans le localStorage
- `loadFromLocalStorage()` - Charge depuis le localStorage
- `toggleForfaitButtons()` - Bouton des journées Matchs « 🔓 Modifier les matchs » / « 🔒 Verrouiller » (anciennement « ⚠️ Actions ON/OFF ») : déverrouillé, chaque match (normal, poule, phase finale) montre × (supprimer), des noms de joueurs modifiables et F1/F2 (forfait) ; au verrouillage, les joueurs saisis dans un match sont ajoutés au listing. Non mémorisé : verrouillé au chargement
- `forfaitToggleButtonState(unlocked)` - `{label, background, title}` du bouton, utilisé par `toggleForfaitButtons` et le gabarit des journées (`ui.iife.js`)
- **Boutons en cascade** : `dayActionFlags(day)`, `dayActionAttrs(day, needs)`, `refreshDayActionButtons()` - un bouton de barre d'actions porte `data-day="N" data-needs="clé|clé"` et reste masqué (`hidden`, + `[data-needs][hidden] { display: none !important }` dans `styles.css`) tant qu'aucune clé n'est vraie : `players`, `matches` (tours, poules ou phase finale), `poolsOn`, `unlocked`, `events`, `series`, `content` (participant, épreuve ou série). Rafraîchi à la fin de **chaque** `saveToLocalStorage()`, par `toggleForfaitButtons` et au démarrage (J1 écrite en dur dans `index.html`) ; les gabarits générés appellent `dayActionAttrs` pour être masqués d'emblée. Matchs : 🎯 Matchs / 👋 BYE `players`, 🏊 Poules `players|poolsOn`, 🏆 Classements `matches`, 🔓 Modifier `matches|unlocked` (🖨️ toujours visible : il propose les feuilles Boccia vierges). Courses : 🏁 Séries automatiques `events`, 📂 Tout déplier / 🖨️ Imprimer séries `series`, 💾 Exporter / 🗑️ Vider `content`. Pour un nouveau bouton conditionnel : ajouter `data-needs` (et une clé dans `dayActionFlags` si besoin)

### 5. clubs.iife.js
**Rôle** : Gestion des clubs. 6 assignations directes sur `window`, dont un
objet `clubsModule` regroupant 15 méthodes (pas des fonctions séparées) :

**Fonctions directes** :
- `showClubManagementModal()`, `closeClubManagementModal()`, `addNewClubFromModal()`, `removeClubFromModal()`, `handleClubSelectChange(select, inputId)`
- `renderAddPlayerClubsPanel()`, `refreshAddPlayerClubSelect(selected)`, `addClubFromAddPlayerModal()`, `removeClubFromAddPlayerModal(index)` - section « 🏢 Gérer les clubs » intégrée à la fenêtre « ➕ Ajouter des joueurs » (le sélecteur `#addPlayerClub` suit la liste). `showClubManagementModal()` n'a plus de bouton depuis 2026-10-02. Aucun club prédéfini (`DEFAULT_CLUBS = []`) : la liste (localStorage `customClubsList`) ne sert qu'aux menus de suggestion

**`window.clubsModule` (objet, méthodes)** :
- `getClubsList`, `addClub`, `removeClub`, `generateClubOptions`, `generateClubInputHtml`, `migratePlayerData`, `createPlayerObject`, `getPlayerName`, `getPlayerClub`, `getPlayerFullDisplay`, `getPlayerDisplayName`, `findPlayerByName`, `playerExists`, `getClubsStats`, `getPlayerClubByName`
- `clubsModule.migratePlayerData()` est appelée au démarrage par `init.iife.js` (section 14) pour migrer les anciennes données joueurs (string) vers le format `{name, club}`

### 6. multisport.iife.js
**Rôle** : Sélecteur de type par journée, UI Chrono par journée, classement
combiné Multisport. **97 fonctions exposées** — le plus gros module
fonctionnellement (~3700 lignes), et le plus critique : c'est lui qui décide
quelle UI (Championship/Chrono) s'affiche pour chaque journée et qui pilote
le pont vers `chrono.iife.js` via `ui.iife.js` (voir section 11). Une
fonction (`updateDayTypeUI`) est exposée deux fois de suite sur `window`
(même corps, pas un vrai conflit — juste redondant, contrairement aux
doublons réels de `pools.iife.js`/`chrono.iife.js` mentionnés ailleurs).
Une seconde interface de course live complète (`activeRaces`,
`startRaceForSerie`, `toggleRaceTimerForDay`, `showLiveRanking`...) a été
retirée (jamais atteignable depuis l'UI, son point d'entrée n'était appelé
nulle part) — ne pas chercher `toggleRaceTimerForDay`/`showLiveRanking` ici,
la vraie interface de course vit dans `chrono.iife.js` (section 11).

Un sous-ensemble représentatif :
- `setDayType(dayNumber, type)`, `getDayType(dayNumber)`, `isMultisportMode()`, `hasChronoDays()`, `hasChampionshipDays()`, `updateMultisportTabVisibility()`
- `nextFreeLane(serie)`, `ensureSerieLanes(serie)` - couloirs : `ensureSerieLanes` complète les couloirs manquants d'une série en mode couloirs ; appelée au départ de la course (`startChronoRaceForDay`) ET à l'impression (`printChronoCompetition`) pour que la feuille montre les couloirs des boutons d'arrêt
- `getEventSeries(chronoData, evt)` - séries d'une épreuve, imbriquées (`evt.series`, génération natation) + « à plat » (`chronoData.series`, créées via ➕ Série) ; à utiliser plutôt que `evt.series` seul
- `showAddEventModalForDay(dayNumber)`, `saveEventForDay(dayNumber)`, `showAddSerieModalForDay(dayNumber)`, `saveSerieForDay(dayNumber)` - équivalents par-journée des fonctions globales supprimées de `chrono.iife.js` (voir issue #65). `#eventName-N` est un `<textarea>` : `saveEventForDay` crée **une épreuve par ligne** (lignes vides/puces ignorées, épreuves déjà présentes non recréées). `showAddSerieModalForDay` (série sans épreuve) n'a plus de bouton depuis 2026-09-28 : les séries se créent via « ➕ Série » de l'épreuve
- `showAddSerieModalForDayAndEvent(dayNumber, eventId)`, `getSerieDefaultsForEvent(chronoData, event)` - fenêtre « ➕ Série » d'une épreuve, pré-remplie (réglages de la dernière série de l'épreuve, sinon déduits de son nom : « 100m Brasse » → natation, 100 m, couloirs ; nom « Série N+1 »)
- `attachSerieToEvent(dayNumber, serieId, eventId)`, `deleteSerieForDay(dayNumber, serieId)` - rattacher une série indépendante à une épreuve ; supprimer une série (imbriquée ou à plat, refusé pendant sa course)
- `enterSerieResults(dayNumber, serieId)`, `saveSerieResults(dayNumber, serieId)`, `manualResultNext(event, input)`, `parseTimeInput(text)` - saisie manuelle ⏱️ : colonne Couloir dans l'ordre du bassin (mode couloirs), champ = temps / `DNS` / `DISQ` / vide ; un temps = arrivée complète (statut, `finishTime`, `serie.results` avec club/catégorie) ; retire l'entrée de la série du cache `raceData` ; refusée pendant que la course de la série tourne
- `manageSerieParticipants(dayNumber, serieId)`, `addParticipantToSerie(dayNumber, serieId)`, `addExistingParticipantToSerie(dayNumber, participantId, serieId)`, `removeParticipantFromSerie(dayNumber, serieId, participantId)` - gestion des participants d'une série (modal "👥 Gérer les participants") ; tous propagent désormais `category` (voir feature Catégories ci-dessous)
- `showAddToSerieModal(dayNumber, participantId)`, `showBulkAddToSerieModal(dayNumber)`, `getDaySeriesByEvent(chronoData)` - « + » et « ➕ Ajouter à une série » des Participants disponibles : toutes les séries de la journée (générées comprises) groupées par épreuve ; un nageur déjà dans une autre série de la même épreuve y est **déplacé** (confirmation, refusé s'il y a déjà nagé) ; dossard du nageur s'il est libre dans la série, sinon plus grand + 1 (`nextFreeBib`, repli d'`addChronoParticipant`)
- **« Participants disponibles » en tableau** (mêmes classes `.player-table*` et fonctions de sélection / filtre que la liste des joueurs, `players.iife.js`) : `openParticipantRowMenu(bouton, day, id)` (menu « ⋯ » : Modifier, Ajouter à une série, Retirer de la liste), `removeSelectedParticipants(day)` / `removeParticipantsFromPool(day, ids, mode?)` (sans `mode` : si une personne est placée en série, fenêtre `#removeParticipantsDialog` « liste seulement » / « aussi des séries », sinon `confirm` ; `'list'` = liste seulement, `'series'` = aussi ses inscriptions en série et leurs résultats, sauf course en cours), `findSerieEntriesOfParticipants(chronoData, fiches, gardées)` (fiche générée → séries de son épreuve seulement), `countDistinctParticipants(fiches)` / `participantsCountLabel(fiches)` (titre « N inscriptions · M personnes » quand une personne a plusieurs fiches ; personne = nom + club sans casse ni accents), `participantEditKey(event, day, id)` (ligne en édition : Entrée enregistre, Échap annule), `toggleParticipantsList(day)` (titre ▾/▸ qui replie la liste, `localStorage` `chronoParticipantsCollapsed`) ; cases `.participant-check-N` conservées pour `assignClubToSelected` / `showBulkAddToSerieModal` ; actions groupées `.pt-needs-selection` visibles avec une sélection
- `saveParticipantsListHeight(dayNumber, el)`, `watchParticipantsListResize(dayNumber, el)` (relâchement écouté sur toute la fenêtre) - liste « Participants disponibles » agrandissable (`resize: vertical`, hauteur gardée dans `localStorage` `chronoParticipantsListHeight`). Chaque fiche générée par « 🏁 Séries automatiques » porte `swimEventId`/`seedTimeMs` (posés par `generateSwimmingSeries`) ; les fiches d'un même nageur (nom + club, sans casse ni accents) portent **le même dossard** (repris d'un participant conservé ou de la génération précédente) : `participantEntryInfo` affiche sur la ligne « 🎯 épreuve · ⏱ engagement · Série, couloir » (série/couloir lus en direct via `buildParticipantPlacement`, non exposées) ; lignes non placées en tête (« ⚠️ non placée », raison via `parseSwimmingEntry`, exposée par `chrono.iife.js`)
- `addParticipantToDayList(chronoData, fiche)` - un **nom nouveau** tapé dans « ✏️ Éditer la série » (`saveChronoSerieEditor`) est aussi ajouté à « Participants disponibles » (même nom, club, catégorie, dossard ; pas de doublon, nom sans casse). `participantEntryInfo` montre aussi, pour un participant ajouté à la main, ses séries lues par le nom (« 🎯 épreuve · Série, couloir », plusieurs séparées par « / ») ; rien pour un nom qui a des fiches de séries automatiques (`generatedNameKeys`)
- `refreshChronoDisplay(dayNumber)` - redessine l'écran Courses de la journée en gardant le défilement (page et éléments à `id` qui défilent, dont `#participants-list-N`) et le filtre tapé des tableaux : un nouvel élément défilant doit avoir un `id` stable pour garder sa position
- `toggleSerieDetails(dayNumber, serieId)`, `toggleEventSeriesDetails(dayNumber, eventId)`, `toggleAllSeriesDetails(dayNumber)`, `shiftSerieDetailsAfterDayRemoval(removedDay)` - accordéon de l'écran Courses (consultation) : clic sur la série / l'épreuve / bouton « 📂 Tout déplier » de la barre d'actions. Détails rendus masqués dans `#serie-details-J-S` (`renderSerieDetailsHTML`, non exposée), ouverture = simple `display`, état en mémoire (`openSerieDetails`) relu à chaque `refreshChronoDisplay`
- `rankSerieResults(serie)` - **seule règle de classement d'une série** (`{entries: [{rank, name, club, category, time, distance}], outOfRace}`) : DNS/DISQ exclus même avec une ancienne ligne de `serie.results`, une ligne par nom (sans casse), distance décroissante puis temps, ex æquo au centième. Utilisée par `showSerieRanking` (bouton 🏆 de la série ; colonne Points seulement en Chrono pur hors natation), `getChronoResultsForDay` (points par série) et `calculateEventRankings`
- `assignCategoryRanks(arr)`, `buildCategoryDatalist(dayNumber)`, `getSerieRanking(serie)` - feature "catégories multiples" (ex: Solo/Équipe) : `assignCategoryRanks` ajoute `catRank`/`catTotal`/`hasMultipleCategories` à un classement déjà trié ; utilisée par les 3 vues de classement chrono (`generateRaceRanking` et `buildLiveRaceDisplayContentHTML` dans `chrono.iife.js`, `showSerieRanking` ici)
- `calculateMultisportRanking()`, `renderMultisportRanking()`, `buildMultisportRankingDoc(autoPrint)`, `exportMultisportRankingToHTML()`, `showSerieRanking(dayNumber, serieId)` - classement combiné (voir "Rankings" plus bas dans `claude.md`)
- `isSwimmingOnlyCompetition()`, `calculateEventRankings()`, `buildEventRankingsHTML()`, `eventRankingTitle()` - **natation et séries automatiques en couloirs (athlétisme)** : pas de classement général (`isSwimmingOnlyCompetition` est vrai si toutes les séries sont natation OU `laneMode`) ; titre « natation » seulement si tout est de la natation ; toutes les séries d'une même épreuve regroupées et classées au temps (centièmes, ex æquo au centième, DNS/DISQ listés sans rang). Utilisé par l'onglet, l'impression/export HTML, le second écran « 📺 Afficher » (`buildMultisportRankingContentHTML`, `ui.iife.js`) et l'export JSON
- `editEventForDay(day, eventId)` / `saveEditedEvent(day, eventId)` - ✏️ d'une épreuve : nom, date, fun et **distance** (`getEventDistanceInfo(chronoData, event)` → distance commune des séries, `mixed` si elles diffèrent : champ vide = inchangé ; `setEventDistance(day, chronoData, event, m)` l'applique à `event.distance` et à toutes ses séries, `totalDistance` des participants/résultats mis à l'échelle, cache `raceData` compris, refusé pendant une course ; `onEditEventDistanceInput` fait suivre le nom « 50m Brasse » → « 100m Brasse » tant qu'il n'est pas modifié à la main)
- `calculateClubEventRanking(events)` - **points par épreuve et classement des clubs** : `calculateEventRankings()` ajoute à chaque classé `clubRank`/`clubPoints` (meilleur classé de chaque club, reclassé entre clubs, barème `calculateMultisportPositionPoints` 25-19-…-2 ; `null` pour les autres nageurs du club et les sans-club) ; `calculateClubEventRanking` en tire, par club, `perEvent` (points par épreuve alignés sur `events`, `null` si absent), `total`, `rank` (tri total, puis nombre de 25). Affiché en tête de `buildEventRankingsHTML()` et joint à l'export JSON (`clubs`). Une épreuve marquée `event.fun` (case « 🎉 Épreuve fun » de `showAddEventModalForDay` / `editEventForDay`) est classée au temps mais sans points, et `buildEventRankingsHTML` l'exclut du tableau des clubs
- `exportChronoDataForDay(dayNumber)`, `importChronoDataForDay(dayNumber)` - export/import par-journée des données chrono (le fichier ne contient que **cette** journée ; pour toutes les journées : « 💾 ▾ → Tout le championnat », voir section 7). L'import accepte aussi un championnat complet : `findChronoDataInImport(data)` prend `raceData`/`chronoData` ou la première journée Courses non vide ; à l'inverse `handleChampionshipImport` (« Un championnat ») accepte un export de journée via `extractDaysFromImportData`
- `showAddParticipantManualModal(dayNumber)`, `saveBulkParticipantsForDay(dayNumber)`, `showImportPlayersModal(dayNumber)`, `importPlayersFromDay(target, source)` - fenêtre « ➕ Ajouter des participants » à 2 onglets : « 📝 Liste » (`parseBulkParticipantLine`) et « 📊 Tableau » (grille Nom / Prénom / Club / Catégorie / Épreuve — fiche « Nom Prénom Épreuve » lue par les séries automatiques, qui reprennent club et catégorie de la fiche via `getSwimmingSourceInfo` (`chrono.iife.js`) : `setBulkParticipantsMode(day, 'list'|'table')`, `addBulkGridRow`, `removeBulkGridRow`, `onBulkGridInput`, `onBulkGridPaste`, `splitNomPrenom` ; dernier onglet dans `localStorage` `addParticipantsMode`). Pas de fermeture au clic à côté ; `cancelAddParticipantsModal(day)` (Annuler / Échap) confirme si une saisie est en cours
- **Contrôle à l'ajout** (`saveBulkParticipantsForDay`) : `analyzeNewParticipants(entries)` → `{entries, autoFixes, suggestions}` (suggestion `time` : temps resté dans le nom — ligne d'épreuve au temps illisible, cochée ; ligne sans épreuve avec un temps, décochée car la distance est sans doute oubliée ; nom nettoyé par `removeTimeFromName(name)`, exposée) (pur : corrections sûres appliquées aux copies — club à l'orthographe connue, nom identique aux accents / à l'ordre près, club de la même personne ; suggestions `name` / `split` / `club` avec `indexes` (toutes les lignes de la personne) et `checked`), `applyParticipantSuggestions(entries, suggestions, ids)`. Panneau « 🔍 À vérifier » dans la fenêtre (`showBulkReview`, non exposée ; saisie masquée via `[data-bulk-input]`), `confirmBulkReview(day)`, `backToBulkInput(day)`. Rapprochement des noms par `compareNamesForCheck` (`ranking.iife.js`). Partagés avec les joueurs Matchs : `renderNameReviewHTML(review, nom)`, `checkedReviewIds(racine)` ; `collectKnownClubs` compte aussi les clubs des joueurs Matchs
- `showClubHarmonizationModal()` / `applyClubHarmonization()` - **🏛️ Harmoniser les clubs** (bouton à côté de « Harmoniser les noms ») : `findClubOrphans()` liste par journée les nageurs sans club et propose nom nettoyé + club (club connu collé en fin/tête de nom — clubs de la compétition, `clubsModule.getClubsList()`, `window.KNOWN_SWIMMING_CLUBS` exposée par `chrono.iife.js` —, même nageur avec un club ailleurs, ou fin de nom commune à plusieurs orphelins) ; `assignClubToOrphan(fix)` l'applique partout dans la journée (`updateParticipantEverywhere`) ; `findClubVariantGroups(extraClubs)` + `renameClubEverywhere(old, new)` fusionnent les variantes d'un club. « 🔤 Harmoniser les noms » (`showNameHarmonizationModal`, groupes par faute de frappe) comme les clubs : deux noms aux **nombres différents** (« Équipe 1 » / « Équipe 2 », « Martin » / « Martin 2 ») ne sont jamais rapprochés — `sameNameNumbers(a, b)` (exposée ; ordre et zéros de tête ignorés)
- Pour la liste complète, `grep "^\s*(global|window)\.[a-zA-Z_]* =" src/multisport.iife.js`

### 7. players.iife.js
**Rôle** : Gestion des joueurs (journées Championship). ~19 fonctions exposées,
dont notamment :
- `addPlayer()`, `addPlayerToDay(dayNumber)`, `removePlayer(dayNumber, division, index)`, `editPlayer(dayNumber, division, index)`, `playerHasByeMatch(dayNumber, division, playerName)`
- **« ➕ Joueurs ▾ »** : menu déroulant `toggleAddPlayerMenu(day, bouton)` / `selectAddPlayerChoice(day, 'add'|'import'|'clubs')` (dans `init.iife.js`, comme « 🎯 Matchs ▾ ») : 👤 « Ajouter des joueurs » et 🏢 ouvrent `showAddPlayerModal` (sur la saisie / la section clubs), 📥 ouvre directement `showImportPlayersModal(day)`. Les deux menus utilisent `toggleActionMenu(id, bouton, label, items, key)` / `closeActionMenu(restoreFocus)` (classe `.action-menu` dans `styles.css`) : à réutiliser pour tout nouveau menu de barre d'actions
- **« 📥 Importer ▾ »** : menu déroulant `toggleImportMenu(day, bouton, 'championship'|'chrono')` (dans `init.iife.js`, même mécanisme `toggleActionMenu`). Journées Matchs : `openChampionshipImportPicker()` (un championnat), `openMultiDayImportPicker()` (plusieurs journées), `openAppendDaysPicker()` (ajouter à la suite) — chaque choix ouvre directement le sélecteur de fichiers (les anciennes fenêtres `#importModal` et « Importer plusieurs journées » sont supprimées ; les 3 `<input type=file>` cachés sont dans `index.html`). Journées Courses : `showImportPlayersModal(day)` (participants d'une autre journée), `importChronoDataForDay(day)` (compétition JSON), puis les 3 imports de championnat ci-dessus (une compétition 100 % Courses n'a pas de journée Matchs pour y accéder) ; les anciens boutons « Importer participants » et « Importer » sont fusionnés
- **« 💾 ▾ » des journées Courses** : `toggleChronoExportMenu(day, bouton)` (dans `init.iife.js`) ouvre `getChronoExportChoices(day)` : « Cette journée (JN) » → `exportChronoDataForDay(day)` (seulement si la journée a du contenu) et « Tout le championnat » → `exportChampionship()` (toutes les journées, à réimporter par « Un championnat »). Bouton toujours visible
- **Liste des joueurs en tableau** (façon shadcn data table) : `updatePlayersDisplay` → `renderPlayerTable(day, div, players)` ; sélection `onPlayerRowSelect` / `togglePlayerSelectAll` (lignes visibles) / `refreshPlayerTableSelection`, filtre `filterPlayerTable`, menu « ⋯ » `openPlayerRowMenu` (via `toggleActionMenu`), suppression groupée `removeSelectedPlayers` → `removePlayers(day, div, names)`. Sélection et filtre dans le DOM, remis à zéro à chaque rendu. « Colonnes ▾ » : `openPlayerTableColumnsMenu` / `togglePlayerTableColumn(kind, key)` (colonnes `data-col`, classe `pt-hide-<col>` sur `.player-table-wrap[data-table=players|participants]`, choix dans `localStorage` `playerTableHiddenColumns`, `PT_COLUMNS` liste les colonnes masquables). Tri : `playerTableSortHeader(label, col, class)` crée un titre triable, `sortPlayerTable(bouton)` trie dans le DOM (A→Z, Z→A, ordre d'origine via `data-order`, `aria-sort`)
- **Fenêtre « ➕ Ajouter des joueurs »** (depuis 2026-10-29) : une seule saisie toujours visible, `#addPlayerNames` (un nom ou une liste, un par ligne ; « Nom, Club » ou colonnes collées Nom⇥Club via `parseAddPlayerLine(line)` → `{name, club}`), Division et Club par défaut (lignes sans club) ; `addPlayerFromModal()` ajoute, signale les doublons, ajoute les nouveaux clubs à la liste et garde la fenêtre ouverte (saisie vidée) ; Ctrl+Entrée = Ajouter ; `closeAddPlayerModal()` confirme si des noms tapés n'ont pas été ajoutés. Onglets « 📝 Liste » / « 📊 Tableau » (`setAddPlayerMode('list'|'table')`, dernier onglet dans `localStorage` `addPlayersMode`) : grille `#apm-grid` (mêmes classes `.bulk-grid` que les Courses). **Colonnes** : `playerGridColumns` = liste de sens (`nom`, `prenom`, `club`, `division`, `ignore` ; `PLAYER_COLUMN_TYPES`), titre = menu du sens (`setPlayerGridColumnType(j, type)`), ◀ ▶ `movePlayerGridColumn(j, ±1)` (valeurs déplacées avec), × `removePlayerGridColumn(j)`, « ➕ Colonne » `addPlayerGridColumn(type?)` ; plusieurs colonnes Nom/Prénom bout à bout, Club/Division : la 1re non vide (`playerRowValues`) ; ordre gardé après un ajout. **Lignes** : `addPlayerGridRow`, `removePlayerGridRow`, `clearPlayerGrid` (🗑️ Tout vider), `onPlayerGridInput`, `onPlayerGridPaste` (collage tableur réparti depuis la case visée, colonnes « Ignorer » ajoutées si le bloc est plus large). **Sélection** : cases à cocher (`onPlayerGridRowCheck`, `togglePlayerGridSelectAll`), barre `#apm-grid-selection` : `applyPlayerGridBulk('division'|'club', valeur?)` (colonne créée si absente), `removeSelectedPlayerGridRows`. **Annuler** : `undoPlayerGrid()` (↶ et Ctrl+Z dans le tableau) — instantané colonnes + lignes (`capturePlayerGrid` / `renderPlayerGrid`) avant chaque modification, frappe retenue au focus (`notePlayerGridFocus`), 50 niveaux, remis à zéro à l'ouverture et après un ajout. **Résumé** `refreshPlayerGridSummary()` : répartition par division en direct, case Division vide montrant en gris la division du menu, case invalide en rouge (`aria-invalid`), lignes sans nom signalées, bouton « ➕ Ajouter N joueurs ». La division de la ligne (« 2 », « D2 », `parseGridDivision`) l'emporte sur le menu Division, qui ne vaut que pour les lignes sans division ; division inexistante ou illisible → rien n'est ajouté. Liste → Tableau découpe la liste tapée. Lien « 📁 fichier CSV / Excel » (`handleModalFileInput`). Les anciennes sections « un joueur » / « plusieurs joueurs » et la fenêtre `#bulkModal` (`showBulkInput`, `showBulkInputForDay`, `showBulkFromModal`, `closeBulkModal`, `addBulkPlayers`) sont supprimées
- **Contrôle des noms et des clubs à l'ajout** (comme les participants Courses, section 6) : `addPlayerFromModal` et le fichier CSV / Excel (`handleFileInputForDay`) passent par `submitAddPlayerEntries(entries, 'list'|'table'|'file')` → `analyzeNewParticipants` ; s'il reste des cas douteux, panneau `#apm-review` dans `#apm-main` (`confirmPlayerReview()`, `backToAddPlayerInput()`) ; ajout effectif dans `commitAddPlayers` (non exposée ; club par défaut appliqué après le contrôle)
- `showAddPlayerModal(dayNumber)`, `toggleAddPlayerSection(name, forceOpen)` (accordéon `import` / `clubs`, une section ouverte à la fois, toutes fermées à l'ouverture ; `add` — et les anciens `single` / `bulk` — referme tout et place le curseur dans la saisie), `importPlayersFromAddPlayerModal()` (section 📥 : ferme la fenêtre et ouvre `showImportPlayersModal(jour)` ; le bouton « 📥 Importer joueurs » n'est plus dans la barre d'actions des journées Matchs), `closeAddPlayerModal()`, `addPlayerFromModal()`, `showEditPlayerModal()`, `saveEditedPlayer()`, `updatePlayersDisplay()`

**Correction** : `copyPlayersFromPreviousDay()` et `updatePlayerCount()` sont
en réalité dans `ui.iife.js`, pas ici (attribution corrigée le 2026-09,
vérifiée par grep). `closePlayerModal()` est en réalité dans `ranking.iife.js`.

### 8. ui.iife.js
**Rôle** : Onglets/journées, pont Chrono↔raceData. ~23 fonctions exposées,
dont notamment :
- `addNewDay()`, `removeDay(dayNumber)` (renumérote les journées suivantes via `renumberDaysAfterRemoval(removed)`, exposée, qui décale aussi les `dayNumber` internes, le cache `raceData`, `collapseState` et l'accordéon des séries), `clearDayData(dayNumber)`, `switchTab(dayNumber)`, `switchToGeneralRanking()`, `updateDaySelectors()`, `updateTabsDisplay()`
- `copyPlayersFromPreviousDay(dayNumber)`, `updatePlayerCount(dayNumber)` (`quickCopyFromDay`/`generateQuickCopyButtons`, les boutons « 📋 J1, J2… » des journées Matchs, ont été supprimées le 2026-10-02)
- `handleDayTypeChange(dayNumber, type)`, `initializeDayTypeSelectorForDay1()` - intégration avec le sélecteur de type par journée (`multisport.iife.js`)
- `startChronoRaceForDay(dayNumber, serieId)`, `saveRaceResultsToDay()` - pont vers le moteur de course (`chrono.iife.js`), voir `claude.md`
- `updateMultisportRanking()`, `openMultisportRankingInNewWindow()`, `exportMultisportRanking()`, `toggleMultisportHub()`, `switchToMultisportRanking()`

**Correction** : `createDayTab`, `closeModal`, `closeImportModal`,
`showImportModal`, `processImport`, `clearAllData`, `toggleDayHub`,
`toggleGeneralHub`, `showAddPlayerModal`, `closeAddPlayerModal`,
`addPlayerFromModal`, `showBulkInput`, `closeBulkModal` ne sont **pas**
exposées depuis ce fichier (elles ont bougé vers `players.iife.js`,
`pools.iife.js` ou `export-json.iife.js` au fil du temps — vérifié par grep
le 2026-09).

### 8 bis. scoring.iife.js (format de score par journée)
**Rôle** : 2 scores (historique, nul permis) ou **sets best-of N** (BO3/BO5/BO7, points par set
optionnels). Config : `day.scoring` (`{mode:'simple'}` ou `{mode:'sets', setsToWin, pointsPerSet}`),
sinon `config.defaultScoring`, sinon 2 scores. En mode sets, `match.setScores = [{s1, s2}]` porte le
détail et `score1`/`score2` = **sets gagnés** (résumé) : tout le code qui lit `score1/score2/winner/
completed` reste valable.

**Fonctions exposées** (extraits) :
- `getDayScoring(day)`, `isSetsMode(day)`, `normalizeScoring(s)`, `scoringLabel(s)`
- `applyMatchResult(match, scoring)` / `computeMatchResult` - **règle de fin de match unique** des 3 contextes (`checkMatchCompletion`, `checkPoolMatchCompletion`, `checkManualMatchCompletion` l'appellent)
- `byeFieldsForDay(day, défautSimple, côtéGagnant)`, `forfeitResult(scoring, 'player1'|'player2')`, `assignResult`, `forfeitPenaltyForDay(day)` - BYE/forfait/journée manquée selon le format
- `renderSetScoreInputs(type, day, div, ref, match, {onkeydown})` - grille de sets (null en mode 2 scores : l'appelant garde ses 2 cases) ; `updateSetScore(type, day, div, ref, set, côté, valeur)`, `onSetScoreInput(input)`, `handleSetsKeydown(event, match, day)` (appelé en tête de `handleEnterKey` / `handlePoolMatchEnter` / `handleManualMatchEnter`)
- `setDayScoring(day, scoring)`, `changeDayScoringFromControl(day)`, `renderDayScoringControl(day)`, `refreshDayScoringControl(day)` - sélecteur « 🎯 Score » de l'en-tête de journée
- `gamePointsFor(match, isPlayer1)`, `gamePointsDiff(stats)` - points de jeu (départage après la différence de sets)
- `formatScoreDetail(match)`, `setDetailSuffix(match, isPlayer1)` - affichage « 2-1 : 11-8 9-11 11-5 »
- `migrateLegacySets(match)`, `normalizeDayScoring(day, défaut)` - reprise de l'ancien `sets[{player1Score, player2Score}]` de tennisdetable (import JSON et chargement localStorage)
- `evaluateSingleScoreInput(texte)` → `{value, formula}` (addition/soustraction tapée dans une case de score unique, sans eval), `getSingleScoreFormula(day, div, nom)` (calcul mémorisé dans `day.singleScoreFormulas`), `onSingleScoreFocus(input)` / `onSingleScoreBlur(input)` (le calcul revient dans la case au focus, le résultat au départ)
- `forEachDayMatch(dayData, fn)` - parcourt matchs par tours, de poule, `finalPhase` et rounds de `manualFinalPhase`

### 9. matches.iife.js (Mode Championship)
**Rôle** : Gestion des matchs par tours

**Fonctions exposées** :
- `updateMatchesDisplay(dayNumber)` - Met à jour l'affichage des matchs
- `showMatchGenerationModal(dayNumber, bouton?)` (alias `toggleMatchGenerationMenu`) - Ouvre/ferme le **menu déroulant** (`toggleActionMenu`, voir section 7) « 🎯 Matchs ▾ » sous le bouton (plus de fenêtre `#matchGenerationModal` depuis 2026-10-13) : Round-Robin, Optimisé 4-10, Par terrain, Système suisse → `selectMatchGenerationType(type)`. Sans bouton, retrouve `[data-match-gen-day="N"]`. Flèches / Début / Fin, Échap (focus rendu au bouton), clic extérieur ou second clic ferment. Défini dans `init.iife.js`
- `closeMatchGenerationModal(restoreFocus)` - Ferme le menu
- `generateMatchesForDay(dayNumber)` - Génère les matchs (round-robin)
- `generateMatchesSwissSystem(dayNumber)` - Génère les matchs (système suisse)
- `updateMatchScore(dayNumber, division, matchIndex, scoreField, value)` - Met à jour un score
- `handleEnterKey(event, dayNumber, division, matchIndex)` - Gère la touche Entrée
- `toggleTour(dayNumber, division, tour)` - Replie/déplie un tour
- `toggleMatchCollapse(element)` - Replie/déplie un match
- `deleteMatch(dayNumber, division, matchIndex)` - Supprime un match
- `organizeMatchesInTours(matches)` - Organise les matchs en tours
- `editMatchPlayerName(day, div, index, field, name)` (match ordinaire), `editPoolMatchPlayerName(day, div, matchId, field, name)` (match de poule, **par id** : avant, par position, d'abord cherchée dans les matchs ordinaires), `editFinalMatchPlayerName(day, div, matchId, field, name)` (phase finale) - champ nom d'un match en mode « 🔓 Modifier les matchs ». Si l'ancien nom est un vrai joueur (listing, poule ou autres matchs), fenêtre de choix `#renamePlayerChoiceModal` : **✏️ Renommer partout** (remplace l'ancien nom partout dans la division de la journée : matchs, poules, matchs de poule, phase finale — vainqueur, qualifiés, champion… — et l'entrée du listing, club conservé, fusionnée si le nouveau nom existe) ou **➕ Nouveau joueur** (ce match seulement ; ajouté au listing et à la poule de l'ancien). Annuler remet l'ancien nom. Cœur testable : `renamePlayerInMatch(day, div, match, field, name, 'all'|'single')` ; `resolveRenamePlayerChoice(scope)` répond à la fenêtre

### 10. pools.iife.js (Mode POOL)
**Rôle** : Gestion des poules et phase finale. ~62 fonctions exposées —
de loin le plus gros module (~7200 lignes). **Attention** : 16 d'entre elles
(ex. `generateFinalPhase`, `generatePools`, `updatePoolsDisplay`,
`togglePoolMode`, `handlePoolMatchEnter`...) sont définies **deux fois** dans
ce même fichier — la seconde définition écrase silencieusement la première
en JS. Même piège que `generateInterclubRanking` trouvé dans
`chrono.iife.js` (voir issue #65). Avant de modifier une de ces fonctions,
vérifier avec `grep -n "^function nomDeLaFonction\|^window.nomDeLaFonction ="
src/pools.iife.js` laquelle des deux définitions est réellement active
(la dernière du fichier).

Un sous-ensemble représentatif :
- `updatePoolsDisplay(dayNumber)`, `togglePoolSection(dayNumber)`, `togglePoolMode(dayNumber)`, `generatePools(dayNumber)`, `updatePoolMatchScore(dayNumber, matchId, scoreField, value)`, `handlePoolMatchEnter(event, dayNumber, matchId)`, `generateFinalPhase(dayNumber)`
- Panneau « 🏊 Poules » : classes `.pool-panel*` / `.pool-btn` / `.pool-card` dans `styles.css` (plus de couleurs inline). `generateRoundControlsHTML(day, div, round, name, faits, total)` (exposée) n'affiche plus « Passer aux … » quand le tour suivant existe
- « 📋 Depuis les classements » (`showImportPoolRankingsModal`) : menu « ↺ Reprendre… » par zone, `getImportRankingSources(jour)` (autres journées Matchs par division via `getDayDivisionRanking` de `ranking.iife.js`, + classement général), `fillPoolInputFromSource(jour, i, clé)`
- `toggleDayHub(dayNumber)`, `toggleGeneralHub()` - ces deux fonctions vivent ici, pas dans `ui.iife.js`
- Phase finale manuelle : `initializeManualFinalPhase`, `generateManualFinalPhase`, `generateNextManualRound`, `resetManualFinalPhase`, `exportManualFinalResults`
- Lancer une phase finale (`generateManualFinalPhase`, `generateDirectFinalPhase`, `generateDirectFromImportedRankings`, finale de saison) part d'une structure vide via `freshManualFinalPhase(day)` — `initializeManualFinalPhase` ne crée la structure que si elle manque (gardée pour le rechargement). Si l'ancienne phase finale a des matchs joués (`countPlayedFinalPhaseMatches(day)`), `confirmDiscardFinalPhase(day)` demande confirmation ; refus = rien ne change. Le podium (`generatePodiumHTML`, `getChampionFromFinalPhase`) n'apparaît qu'une fois la Finale jouée
- Répartition/pré-remplissage : `preFillFromGeneralRanking`, `applyPreFillStrategy`, `applyPoolRedistribution`, `previewPoolRedistribution`
- Pour la liste complète, `grep "^\s*(global|window)\.[a-zA-Z_]* =" src/pools.iife.js`

### 11. chrono.iife.js (Moteur de course, utilisé par le mode CHRONO par journée)
**Rôle** : Moteur de chronométrage live (timer, tours, saisie rapide, historique
d'actions annulable, bip sonore) utilisé comme backend par le mode Chrono par
journée du module `multisport.iife.js`. L'ancien menu global "tout-en-un"
(`#chronoModeSection`, ses écrans de gestion d'épreuves/séries/classements et
son export/import dédié) a été retiré en 2026-09 car inatteignable depuis
l'UI — voir issue #65. `raceData` sert toujours de format de pont interne
entre le stockage par jour (`championship.days[n].chronoData`) et ce moteur ;
`startSerie()`/`continueSerie()` évoqués dans une ancienne version de cette
doc n'existent plus (confirmé par grep, aucune trace nulle part) — retirés
lors du même nettoyage.

**Variables exposées** :
- `raceData` - Format de pont interne utilisé par le moteur de course live.
  Chaque event/série qui y est créé porte un champ `dayNumber` (depuis le
  correctif du cache non purgé par "Vider la journée") : les recherches par
  id doivent toujours filtrer aussi sur `dayNumber`, sinon un id réutilisé
  après un vidage de journée retombe sur une ancienne entrée du cache.

**Fonctions exposées** :
- `toggleRaceTimer()` - Démarre/pause le chrono
- `recordLap(bib)` / `finishParticipant(bib)` / `finishLane(laneNumber)` -
  Enregistrent un tour / une arrivée (mode normal / mode couloirs) ; alimentent
  aussi l'historique d'actions annulable (`serie.actionLog`) via
  `logRaceAction()` (non exposée) et déclenchent `playLapBeep()` sur un LAP réel
- `undoRaceAction(actionId)` - Annule une action de l'historique (et, en
  cascade, toutes celles enregistrées après elle) via un système de
  snapshots avant/après par participant. Si l'arrivée annulée avait arrêté
  automatiquement le chrono général (dernier arrivé), le chrono repart depuis
  l'instant de départ d'origine : le temps écoulé pendant l'arrêt est rattrapé
- `toggleActionHistoryPanel()` / `renderActionHistoryPanel()` - Panneau
  latéral "🕘 Historique" de l'écran de course
- `playLapBeep()` - Bip sonore (Web Audio, pas de fichier) à chaque LAP
- `restartParticipant(bib)`, `markAsDNS(bib)`, `markAsDISQ(bib)`,
  `cancelDNS(bib)`, `cancelDISQ(bib)` - Corrections de statut pendant/après
  la course
- `backToSeriesList()` - Retour à la liste des séries du jour (bouton
  "⬅️ Retour aux séries" et fin de `endSerie()`) ; persiste la progression
  en cours puis régénère la liste via `refreshChronoDisplay()`
  (`multisport.iife.js`)
- `endSerie()` - Termine une série
- `showRaceRanking()` - Affiche/masque le classement de la course en cours
  (dans l'écran de course lui-même)
- `openLiveRaceDisplayWindow()` / `buildLiveRaceDisplayContentHTML()` -
  Fenêtre "🖥️ Afficher" (classement live destiné à être projeté), avec
  auto-refresh par `postMessage` toutes les 3s ; inclut la colonne
  Catégorie quand 2+ catégories sont présentes (même logique que
  `generateRaceRanking()` et `showSerieRanking()`)
- `applySwimmingCorrections(chronoData, entries)` - à la régénération des « 🏁 Séries automatiques », reporte sur les entrées relues des lignes d'origine (`swimRaw`) le nom / club / catégorie actuels des fiches générées (corrections ✏️ et harmonisations gardées) ; appelée par `generateSwimmingSeries` et l'aperçu
- `parseSwimmingTime(text)` lit aussi les temps écrits à la main : `1min25`, `1 min 25`, `1mn25`, `1min25s30`, `1min`, `1m25` (minute d'un chiffre : `50m` reste une distance), `45s` / `45 sec` / `32,50 s`, `1'25`, `32"` ; un motif dont les secondes dépassent 59 est ignoré. `swimmingNameTimeResidue(name)` → temps resté dans un nom (« Thierry 1min25 ») ou `''` (un simple numéro n'en est pas un) : `applySwimmingCorrections` ne reprend pas un nom ainsi abîmé à la régénération ; `participantTimeInNameReason(p)` (`multisport.iife.js`) pose le badge « ⚠️ temps dans le nom ? » (`.participant-time-in-name`, ligne en tête) dans « Participants disponibles » ; `findNamesWithTime(noms)` alimente la section « ⏱️ Temps resté dans le nom » de « 🔤 Harmoniser les noms » (nom corrigé proposé, appliqué partout)
- `splitKnownSwimmingClub(text)` → `{club, rest}`, `KNOWN_SWIMMING_CLUBS` - club connu en tête ou en fin de nom (mot entier), utilisé par l'import natation (`parseSwimmingEntry`, `buildSwimmingFallbackEntry`)
- `printChronoCompetition(dayNumber)` - Imprime les séries d'une journée
  (appelée depuis `multisport.iife.js`)
- `displayRaceInterface(serie)` - Affiche l'interface de course live (appelée
  via `startChronoRaceForDay()` dans `ui.iife.js`)

### 12. ranking.iife.js
**Rôle** : Classements et statistiques Championship

**Fonctions exposées** :
- `calculatePlayerStats(dayNumber, division, playerName)`, `updateRankings()`, `updateRankingsForDay(dayNumber)`, `showRankings(type)`, `showRankingsForDay(dayNumber)`, `updateGeneralRanking()`, `showGeneralPlayerDetails(playerName)`
- `calculateGeneralStats()` - journées, joueurs, matchs (exposée pour `exportGeneralRankingToHTML`)
- `generalSingleOnly()`, `generalSingleDays()`, `generalSingleHead()`, `generalSingleCells(player)` - classement général en score unique : une colonne par journée (J1, J2…, 0 si absent, lu dans `player.singleScoresByDay`), puis Score total / Journées / Moyenne / Meilleure ; utilisées par l'onglet et les deux exports
- `generalSetsMode()`, `generalSetsHeaders(mode)`, `generalSetsCells(player, mode)` - colonnes de sets du classement général (`'none'` / `'all'` : Sets G/P, Diff sets, Pts jeu ± / `'mixed'` : PP/PC + Sets G/P + Pts jeu ±), utilisées par l'onglet et les deux exports HTML
- `rankingDocHeaderHTML(subtitle)`, `rankingDocHeaderCSS()`, `rankingDocTitle()`, `saveRankingTitle(text)`, `escapeDocText(text)` - en-tête compact des documents de classement (PDF, export HTML) : titre et sous-titre modifiables ; le titre modifié revient à l'application (`championship.rankingTitle`) via `window.opener.saveRankingTitle`
- `closePlayerModal()` - vit ici, pas dans `players.iife.js` (voir section 7)
- `toggleGeneralExportMenu(bouton)` - « 📤 Exporter ▾ » de l'onglet Classement général (menu PDF / HTML / JSON via `toggleActionMenu`)
- `showPlayerDetails()`, `exportGeneralRanking()`, `exportGeneralRankingToPDF()`, `toggleDayMatches()`, `updateStats()`
- **🔍 Vérifier les noms** : `showNameCheckModal()`, `applyNameCheckMerge(i)`, `ignoreNameCheckGroup(i)` (« 🙅 Personnes différentes », paires mémorisées dans `championship.nameCheckIgnored`). Moteur testable : `compareNamesForCheck(a, b)` (→ `null` ou `{score, reasons, weak}` : comparaison mot par mot dans n'importe quel ordre — inversion nom/prénom, fautes de frappe, articles/« club » ignorés, mots en plus (club), initiale ; numéros différents = entrées différentes), `collectChampionshipPlayerNames()` (occurrences, clubs, inscriptions par journée, adversaires), `groupSimilarPlayerNames(items, ignorés)` (jamais deux noms qui se sont affrontés ; liens fragiles — un seul mot, initiale — gardés seulement s'ils ne visent qu'une personne et pas deux inscrits du même jour ; clubs différents → incertain), `suggestNameForGroup(members)`. Après fusion, doublons de la liste d'une journée retirés. Tests : `tests/unit/nameCheck.test.js`

### 12 bis. lists.iife.js
**Rôle** : menu « 📋 Listes ▾ » (`toggleListsMenu(bouton)`) des onglets 🏆 Classement général et 🏅 Multisport (donc visible quel que soit le type de compétition). Documents ouverts dans une fenêtre à imprimer / enregistrer en PDF (`buildListDocument(sous-titre, corps)` : en-tête `rankingDocHeaderHTML`, `rankingPrintCSS`). Une **personne** = même nom sans casse ni accents (`personKey`), dans les journées Matchs ET Courses.
- **🪪 Fiche individuelle** : `showPersonSheetModal()` (nom à choisir dans une liste, Entrée = ouvrir ; « 📚 Toutes les fiches », une par page imprimée), `openSelectedPersonSheet()`, `openPersonSheets(noms)` (`[]` = tout le monde), `buildPersonSheetsHTML(noms)`. Données : `collectPersonRecords()` → `{clé: {name, clubs, matchDays, races, general}}` — Matchs : par journée et division, rang du jour (`getDayDivisionRanking` / `singleScoreRanking`), V/N/D, points, chaque match (phase : tour, poule, tour de phase finale ; adversaire ; score de son point de vue, sets compris ; résultat) ; place au classement général (`calculateGeneralRanking`) ; Courses : épreuve, série, temps, rang dans l'épreuve (toutes séries, `rankSerieResults`), DNS / DISQ / à nager
- **🥇 Meilleures performances** / **📜 Liste par épreuve** : `openBestPerformances()` / `openAllPerformances()`, `buildBestPerformancesHTML(all)`, `calculateBestPerformances(all)` → `{races, divisions}` (`all` = toutes les performances : une ligne par personne et par journée, record marqué `personalBest` si elle en a plusieurs, absents / disqualifiés en fin de liste `outOfRace` ; sinon la meilleure de chacun). Courses : épreuves regroupées par nom (sans casse ni accents) sur toutes les journées, meilleur temps de chaque personne (plus longue distance d'abord), journée + série où il a été fait ; colonnes Club / Distance seulement si utiles. Matchs, par division : meilleur score (journées en score unique) et meilleure journée (points du jour, puis différence, puis victoires)
- `listPersonNames()`, `closePersonSheetModal()`
- **☑️ Liste de réinscription** (à cocher pour la compétition suivante) : `showReregistrationModal()` (menu « 📋 Listes ▾ ») — fenêtre de choix des colonnes, **tout coché à chaque ouverture, rien de mémorisé** (`REREG_OPTIONS` : `byClub`, `category`, `events`, `times` (grisé sans `events`), `division`, `lastDay`, `write`, `blanks`) ; `onReregistrationOptionChange()`, `confirmReregistrationModal('open'|'csv')`, `closeReregistrationModal()`. `normalizeReregistrationOptions(opts)` (option absente = oui), `reregistrationColumns(groupes, opts, csv)` (colonne cochée mais vide pour tous non affichée). Données : `buildReregistrationList()` → `[{club, people: [{name, club, categories, events: [{name, time, distance}], divisions, lastDay}]}]` (toutes les personnes déjà venues, Matchs et Courses, par club, « sans club » en dernier ; meilleur temps par épreuve). `openReregistrationList(opts)`, `buildReregistrationHTML(opts)` (case ☐ par personne, 8 lignes vides « Nouveaux »), `buildReregistrationCSV(opts)` / `downloadListCSV('checklist', opts)` (le bouton Excel du document reprend les mêmes choix)
- **📥 Fichier à importer** (bouton de la même fenêtre) : `buildReregistrationImportRows(opts)` → `[titres, ...lignes]` (Nom, Prénom, Club, Catégorie, Épreuve, Division, Réinscrire ; une ligne par personne et par épreuve à distance, Épreuve = « 100m Brasse 1:05.30 » avec le meilleur temps, `splitNomPrenom` pour Nom/Prénom, division de la dernière journée Matchs), `buildReregistrationImportCSV(opts)`, `downloadListCSV('import', opts)`. Relu par les deux fenêtres d'ajout grâce à la ligne de titres (`importRowsFromTable`, `utils.iife.js`)
- **📊 Export CSV (Excel)** : `downloadListCSV('best'|'all'|'sheets', noms?)` — 3 entrées « 📊 Excel : … » du menu et bouton « 📊 Excel (CSV) » de chaque document (`buildListDocument(sous-titre, corps, csvArgs)`, appel via `window.opener`). `buildPerformancesCSV(all)` (une ligne par performance, colonnes communes Courses / Matchs / Score), `buildPersonSheetsCSV(noms)` (une ligne par match ou course), `listsToCSV(entête, lignes)` : BOM UTF-8, `;`, virgule décimale, CRLF (Excel en français), texte commençant par `= + - @` neutralisé, score « 11–6 » (tiret long) et « 11e sur 27 » pour ne pas devenir des dates dans Excel

### 13. export-json.iife.js et export-print.iife.js
**Rôle** : Export/Import JSON et impression/PDF. `export.iife.js` (l'ancien
fichier documenté ici) a été supprimé (issue #64 sur GitHub, 2026-09) : ses
5 fonctions étaient entièrement écrasées par ces deux modules-ci, chargés
après lui — c'était du code mort.

**export-json.iife.js** (19 fonctions/variables exposées, liste complète) :
- `exportChampionship()`, `confirmExportChampionship()` - Export JSON (avec choix du nom de fichier)
- `openChampionshipImportPicker()`, `openMultiDayImportPicker()`, `showImportConfigModal()`, `closeImportConfigModal()`, `applyImportConfig()` - Import JSON, configuration divisions/terrains avant import
- `handleChampionshipImport(event)`, `processImport()` - Traitement du fichier importé (remplace tout le championnat)
- `importMultipleDayFiles()` - Import multi-fichiers (remplace le championnat) : `appendDaysToChampionship` appliqué à un championnat vidé, J1, J2… sans écrasement, championnat restauré si rien d'importable
- `clearAllData()` - Efface tout (championnat + chrono + localStorage)
- `appendDaysFromFiles(event)`, `openAppendDaysPicker()`, `appendDaysToChampionship(sources)`, `extractDaysFromImportData(data)`, `renumberDayReferences(day, newDayNumber)` (aussi utilisée par `removeDay`) - « ➕ Ajouter à la suite » : ajoute les journées de fichiers **après** celles du championnat ouvert, renumérotées (une J1 d'un autre projet → J2), sans rien remplacer. `appendDaysToChampionship([{name, data}])` est le cœur testable (rapport `{added, skipped, errors, warnings}`) : refus si une course tourne, séries `isRunning` mises en pause, `purgeRaceCacheForDay` sur le nouveau numéro, divisions augmentées jamais réduites, `dayNumber` des matchs de poule renuméroté, journées vides ignorées/réutilisées
- `importedChampionshipData` (variable, réassignée à 3 endroits différents du fichier - normal, pas un bug)

**export-print.iife.js** (22 fonctions exposées). `generateMatchSheetHTML` et
`generateCompactMatchSheet` apparaissent deux fois dans les assignations
`window.x =` mais n'ont qu'**une seule** définition chacune (juste exposées
deux fois par redondance) — contrairement aux vrais doublons de
`pools.iife.js`/`chrono.iife.js`, ce n'est pas un bug fonctionnel.
- `showPrintOptionsModal(dayNumber)`, `printMatchSheets(dayNumber)`, `printRecapSheets(dayNumber)` - gère mode Pool vs Terrain
- **Feuilles de match (classiques `printMatchSheets`, 2 scores, Boccia, pétanque)** : toutes 4 par page A4 en grille 2×2 via `buildTourCornerPages` — coin HG T1, HD T3, BG T2, BD T4 (recto verso bord long : T3 au dos de T1, T4 au dos de T2), coin vide si le tour n'a plus de match, chaque division (et chaque bloc de tours 5-8) commence sur un recto ; chaque `.page` fait exactement la zone imprimable (sinon le recto verso se décale)
- `printBlankBocciaSheets()`, `generateBlankBocciaHTML(numPages)` - feuilles Boccia vierges : demande le nombre de matchs par tour (= pages) ; chaque page = coins pré-marqués Tour 1 / 3 / 2 / 4 (HG, HD, BG, BD). Les récapitulatifs (`printRecap*`) ne suivent volontairement **pas** cette disposition : une page A4 entière par terrain / tour / poule
- `printBocciaMatchSheets()`, `generateBocciaPages(dayData, day)`, `generateBocciaSheetHTML()`, `generateBocciaMatchCard()` - feuilles spécifiques au mode Boccia : mêmes coins par tour que la pétanque, division par division, chaque division sur un nouveau recto
- `printSimpleScoreSheets()`, `generateSimpleScoreSheetHTML()` - feuilles « 2 scores », 4 par page en coins (mêmes coins par tour que la pétanque, division par division) ; poules et phases finales sans coin réservé, dans l'ordre
- `printRecapByCourt()`, `printRecapByPool()` - récapitulatifs
- `printPetanqueMatchSheets(dayNumber)`, `buildTourCornerPages(matches, pages?, getTour?)` (partagée avec Boccia et 2 scores), `generatePetanqueSheetHTML(day, pages, points)` - feuilles pétanque 4 par page A4, **un coin par tour** (HG T1, HD T3, BG T2, BD T4 → recto verso : T3 au dos de T1, T4 au dos de T2) ; coin vide (`null`) si le tour n'a plus de match, jamais de décalage ; tours 5-8 mêmes coins sur un nouveau recto ; matchs sans tour (poules) dans l'ordre

### 13 bis. search.iife.js
**Rôle** : barre de recherche dans la page, ouverte par le bouton 🔍 de l'en-tête
(Ctrl+F natif volontairement non intercepté). Cherche dans ce qui est **affiché**
(onglet actif, modale, écran de course), insensible à la casse et aux accents ;
ignore les éléments `display:none`, les `<input>`/`<textarea>`/`<select>` et la barre.
**Ne modifie jamais le DOM** : surlignage via la CSS Custom Highlight API
(`::highlight(app-search)` / `app-search-current` dans `styles.css`), et un
`MutationObserver` (actif seulement barre ouverte, throttle 200 ms) relance la
recherche après chaque re-rendu `innerHTML` (`updateMatchesDisplay`,
`updatePoolsDisplay`, `refreshChronoDisplay`, `displayRaceInterface`...). Aucune
fonction d'affichage n'a donc besoin de connaître la recherche.
- `openAppSearch()`, `closeAppSearch()`, `appSearchNext()`, `appSearchPrev()`
- `onAppSearchInput(value)`, `onAppSearchKeydown(event)` (Entrée / Maj+Entrée / Échap)
- `findAppSearchMatches(root, query)` (→ `Range[]`), `getAppSearchState()` — pour les tests

### 13 ter. darkmode.iife.js
**Rôle** : rendre lisible en mode sombre tout ce qui est généré en JS avec des
couleurs inline claires (« background: white », « color: #2c3e50 »… plusieurs
centaines dans les modules). `script.js` ne fait que poser/retirer la classe
`body.dark-mode` ; ce module lit les couleurs **calculées** par le navigateur et
pose, en mode sombre seulement, des attributs que `styles.css` (section
« MODE SOMBRE AUTO ») traduit en couleurs sombres :
- `data-dm-bg` (`w` blanc, `n` gris, `g`/`y`/`r`/`b`/`p`/`o` teintes pâles) : fond clair → surface sombre de même teinte. Les fonds saturés (boutons, or) ne bougent pas
- `data-dm-fg` : texte foncé devenu illisible → version claire de même teinte (`k` : texte clair sur fond resté clair → texte sombre). Seulement si le remplacement est plus lisible
- `data-dm-bd` (`t`/`r`/`b`/`l`) : bordures claires → `#44445a`

Un `MutationObserver` traite chaque rendu (`innerHTML`, fenêtre créée, `style`
modifié) avant affichage ; un changement de `display` seul est ignoré (les
éléments masqués sont déjà traités). Le style inline n'est jamais modifié. Les
fenêtres `window.open` (impression, second écran) restent claires. **Limite** :
les `:hover` clairs des feuilles de style ne sont pas détectables → ajouter une
règle `body.dark-mode …:hover` dans `styles.css`. Pour une nouvelle fenêtre, rien
à faire : les couleurs inline sont prises en charge automatiquement.
- `refreshDarkModeColors()` (retraite toute la page), `darkModeColorRules` (règles pures, pour les tests)
- `body.dark-mode` porte aussi `color-scheme: dark` (contrôles natifs sombres) ; `script.js` accorde `<meta name="theme-color">` (barre d'adresse du téléphone)
- Audit complet en vrai navigateur : `npm run test:darkmode` et `npm run test:darkmode:mobile` (voir 🧪 Tests)

### 13 quater. mobile.iife.js
**Rôle** : sur écran étroit (`max-width: 768px`) seulement, repère les `<table>` plus
larges que leur place (dernières colonnes coupées : Rang, Temps, Total…) et leur pose
la classe `table-scroll-x` (`styles.css`, section « TÉLÉPHONE ») : `display: block;
overflow-x: auto; width: 0; min-width: 100%` → le tableau défile au doigt sans étirer
son parent. Les tableaux qui tiennent et tout l'affichage ordinateur restent intacts.
`MutationObserver` (rendus, fenêtres) + `resize` (rotation), mesures groupées dans un
`requestAnimationFrame`, classe changée seulement si nécessaire (le chrono redessine
10×/s). Rien à faire pour un nouveau tableau.
- `fitTablesToScreen()` (exposée, pour les tests)
- Autres règles téléphone : colonne `.divisions` en `minmax(0, 1fr)` (une colonne `1fr`
  ne rétrécit pas sous son contenu), grilles inline en `minmax(min(300px, 100%), 1fr)`,
  rangées flex en `flex-wrap: wrap`. Contrôle : `npm run test:darkmode:mobile` signale
  tout contenu qui dépasse de l'écran (« débordement » / « contenu coupé ») avec l'élément
  responsable

### 13 quinquies. a11y.iife.js
**Rôle** : clavier et lecteurs d'écran, sans toucher aux gabarits. Un `MutationObserver`
(comme `darkmode`/`mobile`) repère :
- **les fenêtres** : `.modal` / `.player-modal` affichées, ou calque `position: fixed` couvrant
  ≥ 90 % de l'écran (tous les fonds créés en JS). Elles reçoivent `role="dialog"`,
  `aria-modal="true"`, `aria-labelledby` (premier `h1`-`h4`) ; le focus va sur le premier champ
  texte (sur écran tactile : sur le panneau, pour ne pas sortir le clavier virtuel) ; Tab /
  Maj+Tab restent dans la fenêtre du dessus ; **Échap** clique son bouton de fermeture
  (× / ✕ d'abord, puis « Fermer » / « Annuler », émojis de tête ignorés) ou, à défaut, son fond
  cliquable (`onclick="if (event.target === this) …"`) : la fenêtre se ferme donc par sa propre
  logique. **Clic sur le fond** d'une fenêtre qui a un bouton de fermeture : ignoré (`onBackdropClick`, capture sur `document`, avant tous les gestionnaires `if (event.target === this) …`) ; seul le bouton ou Échap ferme. À la fermeture, le focus revient à l'élément d'origine (ou dans la fenêtre restée
  ouverte en dessous). Ancien gestionnaire Échap de `init.iife.js` retiré (remplacé)
- **les éléments cliquables non natifs** (`[onclick]` sur div/span/h2/td/tr…) : `tabindex="0"`,
  `role="button"` (pas sur `<tr>`), Entrée / Espace = clic. Ignorés : fonds de fenêtre,
  `onclick="event.stopPropagation()"`, barre de recherche, notifications
- **les champs sans libellé** (`data-a11y-name` posé une fois) : `aria-label` déduit du contexte,
  dans l'ordre — case de score (`onchange` avec `'score1'`/`'score2'`) « Score de A contre B »
  (noms lus dans `.player-name-left/right` ou les champs de nom du mode « Modifier ») ; champ de
  nom (`'player1'`/`'player2'`) « Nom du joueur 1 du match » ; `<label>` voisin non relié (relié
  par `for` si le champ a un id) ou texte court voisin sans bouton ; en-tête de colonne + nom de la
  ligne dans un tableau (« Temps – Lucie Vandamme ») ; placeholder parlant (pas « 0 », pas
  « ex: … » ; sur plusieurs lignes → « Liste, une entrée par ligne (ex. …) »). Un champ que le
  contexte ne nomme pas reçoit un `aria-label` dans son gabarit

Pour une nouvelle fenêtre : rien à faire si elle a un titre `h1`-`h4` et un bouton « × »,
« Fermer » ou « Annuler ». Pour un nouveau champ : un `<label for>` (ou `aria-label`) ; sinon
`npm run test:a11y` le signale (« champ sans nom accessible »). Pour un nouvel élément cliquable, préférer un vrai `<button>`.
Contour de focus : `:focus-visible` dans `styles.css` (bleu `#1d6fb8`, `#7cc4ff` en sombre).
**Réduire les animations** (réglage système) : section « MOINS D'ANIMATIONS » de `styles.css`
(animations et transitions instantanées) et, ici, `scrollIntoView` / `scrollTo` avec
`behavior: 'smooth'` rendus instantanés (`a11yRules.withoutSmooth`, exposée pour les tests).
- `getOpenDialogs()`, `closeTopDialog()`, `refreshA11y()` (exposées, pour les tests)
- Contrôle en vrai navigateur : `npm run test:a11y` et `npm run test:a11y:mobile` (voir 🧪 Tests)

### 14. init.iife.js
**Rôle** : Deux choses distinctes dans ce fichier, malgré son nom :
1. **Bootstrap réel** : un handler `DOMContentLoaded` qui orchestre le
   démarrage — `loadFromLocalStorage()` → `initMultisport()` →
   `clubsModule.migratePlayerData()` → `updateMultisportTabVisibility()` →
   initialisation des sélecteurs/onglets → `setupChronoProtection()` →
   `loadChronoFromLocalStorage()` + `restoreRunningTimers()` (restaure un
   chrono en cours après un rechargement de page)
2. **20 fonctions UI diverses** qui n'avaient pas de module dédié : gestion
   des BYE (`addByeMatchForPlayer`, `showByeScoreModal`, `confirmByeScore`,
   `showByeManagementModal`, `addByeToAll`...), menu déroulant de génération de
   matchs (`showMatchGenerationModal`, `selectMatchGenerationType`),
   fenêtres de classement (`openRankingInNewWindow`,
   `showCompleteDayRanking`, `openCompleteRankingInNewWindow`,
   `exportGeneralRankingToHTML`)

Le nom "init" ne reflète donc que la moitié du contenu réel du fichier.

## 🎨 Structure des données

**Voir `claude.md` pour la structure de données faisant foi** (section "Core
Data Structures"), tenue à jour en 2026-09 avec vérification directe du code.
Résumé : un seul objet `championship`, chaque journée a un `dayType`
(`'championship'` ou `'chrono'`), et les données Chrono d'une journée vivent
dans `championship.days[n].chronoData` — pas dans un objet `raceData` séparé
(celui-ci n'est qu'un pont interne utilisé pendant qu'une course tourne,
voir section 11 ci-dessus). Dupliquer cette structure ici créait exactement
le genre de divergence doc/code qui a causé de faux diagnostics cette
session (issues #64, #65) — ne pas la reproduire ici, une seule source de
vérité dans `claude.md`.

## 📝 Conventions de code

### Format des modules
Tous les modules utilisent le format **IIFE** (Immediately Invoked Function Expression) :

```javascript
(function(global) {
    'use strict';
    
    // Code du module
    
    // Exposition sur window
    global.nomFonction = nomFonction;
})(window);
```

### Dépendances entre modules
Les modules peuvent dépendre de fonctions exposées précédemment. Ordre de
chargement réel (voir `<script>` dans `index.html`) :
1. config, utils, notifications
2. state, clubs
3. multisport, players, ui
4. scoring, matches, pools, ranking
5. export-json, export-print, chrono, lists, search, darkmode, mobile, a11y
6. init (bootstrap), puis `script.js` (interrupteur du mode sombre)

Un module chargé plus tard écrase silencieusement un `window.x =` du même
nom défini par un module plus tôt — vérifier l'ordre réel avant de supposer
qu'une fonction "gagne".

### Nommage
- **Fonctions** : camelCase (`generateMatchesForDay`)
- **Variables globales** : exposées sur `window`
- **Modules** : suffixe `.iife.js`

## 🧪 Tests automatisés

**`npm test` doit tourner (et être vert) avant de considérer une modification terminée** — correction de bug, suppression de code mort, refactoring, tout y passe. Ce n'est pas optionnel : plusieurs bugs de ce repo (`clearDayData` qui perdait `dayType`, le doublon `generateInterclubRanking` qui cassait silencieusement le classement interclub) n'ont été détectés que parce qu'un test existait ou a été écrit pour eux.

```bash
npm test                    # Suite Jest (tests/unit/), 180+ tests
npm run check:duplicates    # Détection de doublons en CLI seule (déjà incluse dans npm test)
npm run test:e2e            # Journée natation complète dans un vrai navigateur (HEADED=1 pour regarder)
npm run browser:start       # Session navigateur persistante (un Chromium ouvert, port 9222) : à utiliser par défaut
                            #   pour tous les tests navigateur avec CDP_URL=http://127.0.0.1:9222 (voir claude.md)
npm run test:pools          # Mode Poules complet par clics : panneau, poules, scores, barrage, finale, rechargement
npm run test:sets           # Scores en sets (BO3/BO5) : saisie, poule, phase finale, forfait, classement, impression, import tennisdetable
npm run test:darkmode       # Audit du mode sombre : contraste de ~50 écrans/fenêtres dans un vrai navigateur
npm run test:darkmode:mobile # Même audit sur un téléphone (390×844, tactile) + contenu qui déborde de l'écran
npm run test:a11y            # Clavier : chaque fenêtre (dialog, titre, focus, Tab, Échap) et éléments cliquables
npm run test:a11y:mobile     # Même contrôle sur un téléphone
npm run test:contrast        # Contraste du texte en mode clair (WCAG AA 4,5:1) sur les mêmes écrans
npm run test:contrast:mobile # Même mesure sur un téléphone
npm run test:touch           # Téléphone : cibles tactiles ≥ 24 px, cases de score ≥ 44 px, texte ≥ 11 px
```

La CI (`.github/workflows/tests.yml`) lance `npm ci` + `npm test` sur chaque PR et
chaque push vers `main` : un check rouge est une vraie régression.

`npm run test:e2e` (`tests/e2e/natation.e2e.js`) rejoue par de vrais clics une journée
natation complète avec les 150 lignes au format réel de `tests/fixtures/natation test 2.json` (noms anonymisés). Il n'est
pas lancé en CI (il faut un navigateur) : à lancer avant chaque compétition et après toute
modification du flux Courses/natation/classements. Captures et rapport dans
`tests/e2e/output/`.

`npm run test:darkmode` (`tests/e2e/darkmode.e2e.js`) charge des données réelles (poules,
natation avec résultats, matchs), active le mode sombre par l'interrupteur et ouvre un à un
les onglets, classements, l'écran de course et ~40 fenêtres (statiques et dynamiques). Sur
chacun, il mesure les couleurs réellement affichées : texte moins lisible qu'en mode clair
(seuil 3:1), champ resté clair, grand panneau clair, contrôle natif clair (calendrier, cases à
cocher, listes du téléphone : `color-scheme: dark` sur `body.dark-mode`). Code de sortie 1 au
moindre défaut ; captures et rapport dans `tests/e2e/output-darkmode/` (`-mobile/` avec
`npm run test:darkmode:mobile`). À lancer après toute modification
d'affichage, et ajouter une ligne à `screens` (`tests/e2e/screens.js`, partagé avec
`npm run test:a11y`) pour toute nouvelle fenêtre. `npm run test:a11y` (`tests/e2e/a11y.e2e.js`)
ouvre les mêmes écrans et vérifie, sur chaque fenêtre : `role="dialog"`, titre, focus dedans,
Tab qui y reste, Échap qui la ferme ; sur chaque écran : aucun `[onclick]` inatteignable au
clavier, aucun champ sans nom accessible. Rapport dans `tests/e2e/output-a11y/`.

**Couleurs et contraste** : `styles.css` commence par la palette (`:root`, variables
`--color-primary`, `--color-success`, `--color-danger`, `--color-warning`, `--color-orange`,
`--color-accent`, `--color-text`, `--color-text-muted`, `--color-focus`). Toute couleur qui
porte du texte blanc ou sert de texte sur fond clair atteint 4,5:1 (WCAG AA). Les gabarits JS
utilisent les mêmes valeurs en hexadécimal (`#09679e` bleu, `#017239` vert, `#d03427` rouge,
`#8b5700` ocre, `#9c5003` orange, `#586566` gris secondaire…) : les fenêtres `window.open`
(impression, second écran) ne chargent pas `styles.css`. Les anciennes teintes vives
(`#3498db`, `#2ecc71`, `#f39c12`, `#7f8c8d`…) sont refusées par
`tests/unit/colorPalette.test.js`, qui indique la remplaçante. `npm run test:contrast`
(`tests/e2e/contrast.e2e.js`) mesure chaque texte affiché contre son fond réel (dégradés
compris, arrêt le plus défavorable, opacité de l'élément et de ses ancêtres comprise : ne pas
atténuer un texte par `opacity`, utiliser une couleur) sur les écrans de `screens.js` ; rapport regroupé par
couple de couleurs dans `tests/e2e/output-contrast/`.

**Tactile** : section « TACTILE » en fin de `styles.css`, active seulement sur écran au doigt
(`@media (pointer: coarse)`) : boutons, champs, liens et éléments cliquables (`[data-a11y-click]`,
posé par `a11y.iife.js`) d'au moins 24×24 px (WCAG 2.2 AA), cases à cocher 24 px, cases de score
(`.score-input`, poules, phase finale) de 44×44 px en 16 px. Ce sont des `min-width` /
`min-height` : ils l'emportent sur les tailles posées en ligne, rien à faire dans un nouveau
gabarit. Texte d'écran : 11 px minimum (les gabarits d'impression gardent leurs petites tailles).
`npm run test:touch` (`tests/e2e/touch.e2e.js`) mesure tout cela sur téléphone ; les débordements
éventuels sont vus par `npm run test:darkmode:mobile`.

Quand tu corriges un bug, ajoute un test de non-régression dans `tests/unit/` (voir `clearDayData.test.js` ou `interclubRanking.test.js`). Quand tu supprimes du code que tu penses mort, lance `npm test` avant ET après — une suite verte avant qui reste verte après est la vraie preuve que la suppression est sûre, pas juste le grep qui l'a justifiée. Voir `CONTRIBUTING.md` et `tests/helpers/loadApp.js` pour le détail.

## 🐛 Debugging

### Détecter les fonctions redéfinies (doublons silencieux)
```bash
npm run check:duplicates
# ou directement : node scripts/check-duplicate-functions.js
```
Repère les `function nom() {}` ou `window.nom = function() {}` déclarés deux
fois dans le même fichier `src/*.iife.js` — la seconde définition écrase la
première sans erreur ni avertissement. Distingue les vrais bugs (écrasement
silencieux, ex. `generateInterclubRanking` dans `chrono.iife.js`, issue #65)
des wrappers intentionnels qui capturent et appellent l'original (pattern
`originalX = window.x; window.x = function() { originalX(...); ... }`,
utilisé volontairement dans `pools.iife.js`).

### Vérifier que les modules sont chargés
```javascript
// Dans la console du navigateur
console.log(window.championship); // Doit afficher l'objet
console.log(typeof generateMatchesForDay); // Doit afficher "function"
```

### Localiser une fonction
```javascript
// Rechercher dans quel module est définie une fonction
console.log(generateMatchesForDay.toString().split('\n')[0]);
```

### Nettoyer le localStorage
```javascript
// En cas de problème de données corrompues
localStorage.removeItem('tennisTableChampionship');
localStorage.removeItem('chronoRaceData');
location.reload();
```

## 🚀 Guide d'ajout d'une fonctionnalité

### Étape 1 : Identifier le module
- Gestion des joueurs → `players.iife.js`
- Gestion des matchs → `matches.iife.js` (ou `pools.iife.js` pour le mode Poules)
- Onglets/journées, sauvegarde/chargement d'une journée → `ui.iife.js`
- Sélecteur de type par journée, UI Chrono par journée, classement Multisport → `multisport.iife.js`
- Export/Import JSON → `export-json.iife.js` ; Impression/PDF → `export-print.iife.js`
- Moteur de chronométrage live (timer, tours) → `chrono.iife.js`

### Étape 2 : Créer la fonction
```javascript
function maNouvelleFonction(param1, param2) {
    // Code ici
    // Accès aux données globales via window.championship
    showNotification('Succès !', 'success');
}
```

### Étape 3 : L'exposer
```javascript
global.maNouvelleFonction = maNouvelleFonction;
```

### Étape 4 : Tester
- Vérifier dans la console que `window.maNouvelleFonction` existe
- Tester l'appel direct dans la console
- Tester via l'interface (onclick)

## 🔄 Migration depuis script.js

Pour migrer une fonction du fichier legacy vers un module :

1. **Copier** la fonction dans le module approprié
2. **Adapter** les dépendances (utiliser `global.` pour accéder aux fonctions d'autres modules)
3. **L'exposer** sur `global`
4. **Commenter** la fonction dans `script.js`
5. **Tester** que tout fonctionne
6. **Supprimer** la fonction de `script.js` quand c'est stable

## 🗓️ Journal de développement & protocole de session

**`DEVLOG.md`** (racine du repo) est le journal chronologique des sessions de dev — qui a
fait quoi, quand, sur quels fichiers, avec quel commit. C'est la référence pour savoir
"où en est le code" sans relire tout l'historique git.

**En fin de session** (Claude ou humain), dans le même commit que le code — détail complet
dans `claude.md` § "Protocole de fin de session" :
1. Ajouter une entrée dans `DEVLOG.md` (date, résumé, fichiers touchés, commit).
2. Mettre à jour `CHANGELOG.md` si le changement est visible pour l'utilisateur final.
3. Mettre à jour **cette page** si un module est ajouté/renommé/scindé, ou si une fonction
   exposée sur `window` change.
4. `npm test` vert (voir "🧪 Tests automatisés").

Un workflow CI non bloquant (`.github/workflows/devlog-reminder.yml`) commente toute PR qui
modifie `src/`, `index.html` ou `script.js` sans toucher `DEVLOG.md`.

## 📞 Contact et maintenance

- **Dernière mise à jour** : 2026-09-15 (audit complet contre le code réel) — pour les
  évolutions suivantes, voir `DEVLOG.md`
- **Version** : 2.0+ (modulaire, migration de script.js terminée)
- **Auteur** : Romain & Rachel

### Suivi des tâches
Le suivi se fait via les
[GitHub Issues](https://github.com/Romaincapp/Gestionnaire-de-championnats/issues)
du repo, pas dans ce fichier (voir aussi `TODO.md`, qui ne fait plus que
pointer vers les Issues).
