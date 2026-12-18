# 🗓️ DEVLOG — Journal de développement

Ce fichier est la **source de vérité rapide** sur l'état du projet : ce qui a été fait,
quand, par quelle session, sur quels fichiers. Il complète (sans le remplacer)
`git log` — l'historique git donne le detail ligne par ligne, ce fichier donne le contexte
et le "pourquoi" en langage humain, lisible en 30 secondes par le prochain dev ou agent.

**Pourquoi ce fichier existe** : entre le 2024-02-02 (dernière mise à jour réelle de
`CHANGELOG.md`/`TODO.md`/`AGENTS.md`) et le 2026-09, plus de 50 commits ont fait évoluer le
code (clubs, multisport, mode couloirs natation, imports, statut DISQ, édition inline, etc.)
sans qu'aucune doc ne soit mise à jour. `DEVLOG.md` + le protocole décrit dans `CLAUDE.md`
(section "Protocole de fin de session") existent pour que ça ne se reproduise pas.

## 📋 Comment ajouter une entrée (à faire à CHAQUE session, dès qu'un commit est fait)

Ajouter un bloc en haut de la section "Journal", au format :

```markdown
### AAAA-MM-JJ — Titre court de la session

- **Contexte** : pourquoi cette session (bug rapporté, feature demandée, exploration...)
- **Fait** : résumé en 2-4 lignes de ce qui a été changé/débogué
- **Fichiers/modules touchés** : `src/xxx.iife.js`, `README.md`, ...
- **Commit(s)** : `<hash court>` ou lien PR
- **Doc à jour ?** : CHANGELOG ✅/❌ · AGENTS.md ✅/❌ · TODO.md ✅/❌ · claude.md ✅/❌
- **Suite possible** : ce qui reste ouvert / à surveiller (optionnel)
```

Ne pas réécrire les entrées passées — c'est un journal, pas une doc vivante (pour l'état
"vivant" à jour, voir `README.md` / `AGENTS.md` / `MULTISPORT.md` / `CLUBS.md`).

---

## Journal

### 2026-12-18 — Sécurité : données importées neutralisées, messages entre fenêtres filtrés

- **Contexte** : question « la page s'expose-t-elle à des risques ? ». Les noms (joueurs, clubs, participants) et les identifiants étaient insérés tels quels dans `innerHTML` et dans des `onclick` : un fichier JSON/CSV piégé (nom `<img onerror=…>`, id `x');…//`) exécutait du code dans la page et restait dans le localStorage et les exports. Vérifié dans Chromium : 3 exécutions au chargement avant, 0 après.
- **Fait** : `sanitizeText` / `sanitizeStoredData` / `parseStoredJSON` (`utils.iife.js`) : `< > "` → `‹ › ″`, `&` d'entité → `＆`, et dans les champs identifiants (`id`, `bib`, `*Id`, `division`, `dayNumber`, `position`, `lane`) retrait de `' ( ) ; , \ ` { } =`. Branché sur tous les JSON externes (localStorage championnat, chrono, clubs ; imports championnat, plusieurs journées / à la suite, journée Courses), `parseDelimitedText` (CSV, collages de tableur), import Excel/CSV des joueurs, saisies en liste (`parseAddPlayerLine`, `parseBulkParticipantLine`). L'apostrophe est gardée (D'Hondt, 1'25). Fenêtres de classement / second écran / multisport : `postMessage` vers l'origine de l'app (`messageTargetOrigin`, `'*'` seulement en file://) et chaque récepteur vérifie `event.source`.
- **Fichiers/modules touchés** : `src/utils.iife.js`, `src/state.iife.js`, `src/chrono.iife.js`, `src/clubs.iife.js`, `src/export-json.iife.js`, `src/multisport.iife.js`, `src/players.iife.js`, `src/ui.iife.js`, `src/init.iife.js`, `tests/unit/security.test.js`, `tests/unit/reregistrationImport.test.js`
- **Commit(s)** : voir branche `claude/awesome-gauss-6l0xym`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (rien à y mettre) · claude.md ❌
- **Suite possible** : un nom tapé à la main n'est pas nettoyé avant le premier rendu (seulement soi-même, sans risque réel) ; échapper aussi au rendu dans `matches.iife.js` / `pools.iife.js` (défense en profondeur) ; CSP à envisager si les `onclick` en ligne disparaissent un jour.

### 2026-12-04 — ✏️ Participant : nom déjà pris, « enregistrer quand même »

- **Contexte** : demande utilisateur — renommer « Henri Marc 0 » en « Henri Marc » était refusé (« Un participant porte déjà ce nom ») sans possibilité de passer outre.
- **Fait** : `saveParticipantInfo` (`src/multisport.iife.js`) demande confirmation (nom, club et dossard de l'autre participant, avertissement : même nom = une seule personne dans les séries et classements) au lieu de refuser ; Annuler ne change rien. Tests mis à jour dans `tests/unit/participantClubUpdate.test.js`.
- **Fichiers/modules touchés** : `src/multisport.iife.js`, `tests/unit/participantClubUpdate.test.js`, `CHANGELOG.md`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md — (aucune fonction exposée changée)

### 2026-12-04 — Liste de réinscription : fichier à réimporter

- **Contexte** : demande utilisateur — la liste de réinscription était faite pour être recopiée à la main ; il fallait un format que l'import des joueurs / participants comprend.
- **Fait** : `src/lists.iife.js` : bouton « 📥 Fichier à importer » dans la fenêtre de la liste (`buildReregistrationImportRows` / `buildReregistrationImportCSV`, `downloadListCSV('import')`) — colonnes du tableau d'ajout (Nom, Prénom, Club, Catégorie, Épreuve) puis Division et Réinscrire ; une ligne par personne et par épreuve à distance, meilleur temps comme engagement (« 100m Brasse 1:05.30 »). `src/utils.iife.js` : `parseDelimitedText`, `readImportHeader`, `importRowsFromTable` (titres reconnus sans casse ni accents ; colonne Réinscrire marquée = seules ces lignes). `src/multisport.iife.js` : collage avec titres dans le 📊 Tableau, lien « 📁 ou importer un fichier CSV » (`loadBulkParticipantsText`, `importBulkParticipantsFile`), rempli dans le tableau pour vérification. `src/players.iife.js` : collage avec titres (`fillPlayerGridFromImport`), fichier CSV avec titres (club et division repris, une personne une fois). Test `tests/unit/reregistrationImport.test.js` ; a11y et contraste : 0 défaut.
- **Fichiers/modules touchés** : `src/lists.iife.js`, `src/utils.iife.js`, `src/multisport.iife.js`, `src/players.iife.js`, `index.html`, `tests/unit/reregistrationImport.test.js`, `AGENTS.md`, `CHANGELOG.md`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅

### 2026-12-04 — Séries automatiques : temps écrits à la main, noms avec un temps signalés

- **Contexte** : demande utilisateur — des noms comme « Thierry 1min25 » apparaissaient : le temps n'était pas reconnu et restait dans le nom.
- **Fait** : `parseSwimmingTime` (`src/chrono.iife.js`) lit `1min25`, `1 min 25`, `1mn25`, `1min25s30`, `1m25`, `45s`/`45 sec`, `1'25`, `32"`. `swimmingNameTimeResidue` (nouvelle) repère un temps resté dans un nom ; `applySwimmingCorrections` ne reprend plus un nom abîmé à la régénération. `src/multisport.iife.js` : badge « ⚠️ temps dans le nom ? » (`participantTimeInNameReason`) et section « ⏱️ Temps resté dans le nom » dans « 🔤 Harmoniser les noms » (`findNamesWithTime`). Vérifié : les 150 lignes réelles de `natation test 2.json` ne donnent aucun nom avec un temps ; `npm run test:e2e` et `test:a11y` : 0 problème.
- **Contrôle à l'ajout** (demande suivante) : suggestion `time` dans `analyzeNewParticipants` (« 🔍 À vérifier ») ; ligne sans épreuve avec un temps : décochée (sur la liste réelle de l'e2e, « Cordée Sport… Libre. 01:02,00 » est ainsi signalée) ; `removeTimeFromName` (exposée) ; « 1min75 » retiré en entier.
- **Nom nouveau dans une série** (demande suivante) : `saveChronoSerieEditor` l'ajoute aussi à « Participants disponibles » (`addParticipantToDayList`) ; `participantEntryInfo` affiche les séries des participants ajoutés à la main (lues par le nom). Test `tests/unit/serieNewNameInDayList.test.js` ; e2e natation et a11y : 0 problème.
- **Fichiers/modules touchés** : `src/chrono.iife.js`, `src/multisport.iife.js`, `tests/unit/swimmingTimeInName.test.js`, `tests/unit/serieNewNameInDayList.test.js`, `AGENTS.md`, `CHANGELOG.md`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅

### 2026-12-04 — Harmoniser les noms : les nombres comptent

- **Contexte** : question utilisateur — « Harmoniser les noms prend-il en compte les chiffres ? » Non : « Equipe 1 » / « Equipe 2 » et « Relais 12 » / « Relais 13 » étaient proposés (cochés) à la fusion, un chiffre différent comptant comme une faute de frappe.
- **Fait** : `nameNumbers` / `sameNameNumbers` (exposée) dans `src/multisport.iife.js` ; appliquée à `groupSimilarNames` (Harmoniser les noms), `findClubVariantGroups` (Harmoniser les clubs) et `closeKnownClub` (contrôle des clubs à l'ajout). Fautes de frappe toujours détectées. Test `tests/unit/nameHarmonizationNumbers.test.js`.
- **Fichiers/modules touchés** : `src/multisport.iife.js`, `tests/unit/nameHarmonizationNumbers.test.js`, `AGENTS.md`, `CHANGELOG.md`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅

### 2026-12-04 — Listes : liste de réinscription à cocher

- **Contexte** : demande utilisateur — une liste à cocher pour réinscrire les athlètes à la compétition suivante.
- **Fait** : `buildReregistrationList` / `buildReregistrationHTML` / `buildReregistrationCSV` / `openReregistrationList` dans `src/lists.iife.js` ; `downloadListCSV('checklist')` ; 2 entrées dans « 📋 Listes ▾ ». Rendu vérifié dans Chromium avec `Natation Beauraing good (1).json`.
- **Colonnes au choix** (demande suivante) : fenêtre `showReregistrationModal` avant l'ouverture, tout coché à chaque fois, sans mémorisation (l'utilisateur veut choisir selon le besoin du moment). Excel = mêmes choix. Fenêtre ajoutée à `tests/e2e/screens.js` ; `test:a11y`, `test:darkmode`, `test:contrast` : 0 défaut.
- **Fichiers/modules touchés** : `src/lists.iife.js`, `tests/unit/lists.test.js`, `tests/e2e/screens.js`, `AGENTS.md`, `CHANGELOG.md`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅

### 2026-12-04 — Import : « Format de fichier non reconnu » avec un export de journée natation

- **Contexte** : import d'une compétition natation par « 🗂️ Un championnat » → « Format de fichier non reconnu ». Le fichier était un export de journée (`raceData`), que seul « 📄 Une compétition » lisait.
- **Fait** : `handleChampionshipImport` se rabat sur `extractDaysFromImportData` (export de journée Courses → championnat d'une journée Courses). `importChronoDataForDay` passe par `findChronoDataInImport` (nouvelle, exposée) : `raceData`/`chronoData` ou première journée Courses non vide d'un championnat complet ; plus d'exigence de `version`. Test `tests/unit/importFormatsCrossed.test.js`.
- **Fichiers/modules touchés** : `src/export-json.iife.js`, `src/multisport.iife.js`, `tests/unit/importFormatsCrossed.test.js`, `CHANGELOG.md`, `AGENTS.md`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅

### 2026-12-03 — Distance modifiable dans le ✏️ d'une épreuve
- `src/multisport.iife.js` : champ « Distance (m) » dans `editEventForDay`, `getEventDistanceInfo`, `setEventDistance` (toutes les séries, `totalDistance` mis à l'échelle, cache `raceData`, refus pendant une course), `onEditEventDistanceInput` (le nom suit).
- Tests : `tests/unit/editEventDistance.test.js` (5).

### 2026-12-03 — Listes : export CSV / Excel

- **Contexte** : demande utilisateur — exporter en Excel les fiches et listes du menu « 📋 Listes ▾ ».
- **Fait** : `downloadListCSV(kind, noms)`, `buildPerformancesCSV(all)`, `buildPersonSheetsCSV(noms)`, `listsToCSV` dans `src/lists.iife.js` ; CSV pour Excel français (BOM, `;`, virgule décimale, CRLF), formules neutralisées, scores et rangs écrits pour ne pas être convertis en dates. 3 entrées de menu + bouton dans chaque document (via `window.opener`). Vérifié dans Chromium (téléchargement depuis le menu et depuis la fenêtre du document).
- **Fichiers/modules touchés** : `src/lists.iife.js`, `tests/unit/lists.test.js`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ · claude.md ❌

### 2026-12-03 — Classement : « 📋 Listes ▾ » (fiche individuelle, meilleures performances)

- **Contexte** : demande utilisateur — extraire des listes depuis le classement général : fiche individuelle et meilleures performances par épreuve, Matchs et Courses.
- **Fait** : nouveau module `src/lists.iife.js` (chargé après `chrono`). `collectPersonRecords()` (parcours par personne, nom sans casse ni accents) → `buildPersonSheetsHTML` ; `calculateBestPerformances()` (Courses : épreuves regroupées par nom sur toutes les journées, meilleur temps de chacun ; Matchs : par division, meilleure journée / meilleur score) → `buildBestPerformancesHTML` ; avec `all` = true, 📜 liste par épreuve (toutes les performances, record perso marqué, absents en fin). Menu `toggleListsMenu` dans les onglets Classement général et Multisport, fenêtre `#personSheetModal`, documents imprimables. Fenêtre ajoutée à `tests/e2e/screens.js` (a11y et mode sombre : 0 défaut).
- **Fichiers/modules touchés** : `src/lists.iife.js` (nouveau), `index.html`, `tests/helpers/loadApp.js`, `tests/unit/lists.test.js`, `tests/e2e/screens.js`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ · claude.md ❌
- **Suite possible** : export CSV / Excel de ces listes ; autres listes proposées (podiums, présences, montées / descentes).

### 2026-12-03 — Courses : l'écran ne remonte plus après une modification

- **Contexte** : demande utilisateur — modifier ou retirer un participant renvoyait la liste « Participants disponibles » en haut.
- **Fait** : `refreshChronoDisplay(day)` garde le défilement de la page et de chaque élément à `id` qui défile (dont `#participants-list-N`) et le filtre `.pt-filter` des tableaux (réappliqué par `filterPlayerTable`). `participantEditKey(event, day, id)` : Entrée = `saveParticipantInfo`, Échap = annuler ; focus de l'édition sans défilement.
- **Fichiers/modules touchés** : `src/multisport.iife.js`, `tests/unit/participantsListInfo.test.js`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ · claude.md ❌

### 2026-12-03 — Courses : nombre réel de personnes dans « Participants disponibles »

- **Contexte** : demande utilisateur — une personne inscrite à plusieurs épreuves gonflait le total affiché.
- **Fait** : `countDistinctParticipants(fiches)` (clé nom + club sans casse ni accents ; fiche non générée lue par `parseSwimmingEntry` pour ignorer épreuve/temps) et `participantsCountLabel(fiches)` → « N » ou « N inscriptions · M personnes » dans le titre de la liste.
- **Fichiers/modules touchés** : `src/multisport.iife.js`, `tests/unit/participantsListInfo.test.js`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ · claude.md ❌

### 2026-12-03 — Courses : retirer aussi des séries, liste des participants repliable

- **Contexte** : demande utilisateur — supprimer un joueur de « Participants disponibles » ne le retirait pas de ses séries ; la liste prend beaucoup de place.
- **Fait** : `removeParticipantsFromPool(day, ids, mode)` — sans `mode`, fenêtre `#removeParticipantsDialog` si la personne est en série (`findSerieEntriesOfParticipants` : fiche générée → séries de son épreuve seulement ; autre fiche → même id ou nom), sinon `confirm` ; `'list'` / `'series'` appliquent directement (séries en course ignorées, copies du cache `raceData` retirées). Titre de la liste = bouton ▾/▸ `toggleParticipantsList(day)` (localStorage `chronoParticipantsCollapsed`).
- **Fichiers/modules touchés** : `src/multisport.iife.js`, `styles.css`, `tests/unit/participantsListInfo.test.js`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ · claude.md ❌

### 2026-12-01 — Matchs : même contrôle des noms et des clubs à l'ajout des joueurs

- **Contexte** : suite de l'entrée précédente, demande utilisateur « fais pareil pour les joueurs en mode Matchs ».
- **Fait** : `addPlayerFromModal` → `submitAddPlayerEntries(entries, source)` → `analyzeNewParticipants` (moteur commun de `multisport.iife.js`) ; panneau « 🔍 À vérifier » dans `#apm-main` (saisie masquée, `confirmPlayerReview` / `backToAddPlayerInput`), ajout effectif dans `commitAddPlayers` (club par défaut appliqué après le contrôle : le club connu de la même personne passe avant). Le fichier CSV / Excel de la fenêtre passe par le même contrôle (`handleFileInputForDay` → `submitAddPlayerEntries(…, 'file')`, joueurs enregistrés en `{name, club}`). Commun : `renderNameReviewHTML`, `checkedReviewIds` ; `collectKnownClubs` compte désormais aussi les clubs des joueurs Matchs (sert aussi à 🏛️ Harmoniser les clubs). Deux garde-fous trouvés sur données réelles : pas de correction quand seule la casse diffère (on gardait la moins bonne orthographe), pas de « club collé au nom » sur une ligne avec des chiffres.
- **Fichiers/modules touchés** : `src/players.iife.js`, `src/multisport.iife.js`, `tests/unit/addPlayerReview.test.js`, `tests/unit/bulkParticipantsReview.test.js`, `tests/e2e/screens.js` (écran `modal-ajout-joueurs-verifier`), `AGENTS.md`, `CHANGELOG.md`
- **Commit(s)** : voir branche `claude/focused-volta-z8njwh`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (rien) · claude.md ❌ (rien)

### 2026-12-01 — Courses : contrôle des noms et des clubs à l'ajout des participants

- **Contexte** : demande utilisateur — rendre la détection / harmonisation des clubs et des noms automatique dès l'ajout (et pas seulement après coup via 🔤 / 🏛️ Harmoniser). Choix : corrections sûres d'office + cas douteux à confirmer, seulement pour « ➕ Ajouter des participants » (Courses).
- **Fait** : `saveBulkParticipantsForDay` passe par `analyzeNewParticipants(entries)` (pur, testable) : comparaison aux personnes connues (toutes journées Courses + joueurs Matchs), aux clubs connus (`collectKnownClubs`) et aux lignes précédentes du même ajout. Sûr : club à l'orthographe connue, nom identique aux accents / à l'ordre des mots près, club repris de la même personne. Douteux (panneau « 🔍 À vérifier » dans la fenêtre, cases à cocher, `confirmBulkReview` / `backToBulkInput`) : nom proche (`compareNamesForCheck` de `ranking.iife.js` ; liens fragiles et noms composés d'un autre club écartés), club connu collé au nom, club proche d'un club connu. Une suggestion par personne / club pour toutes ses lignes. Lignes de natation : seul le nom de la personne est remplacé (`replacePersonInLine`), épreuve et temps gardés. Sur la liste réelle de 150 nageurs : 1 correction sûre, 3 rapprochements proposés décochés.
- **Fichiers/modules touchés** : `src/multisport.iife.js`, `styles.css`, `tests/unit/bulkParticipantsReview.test.js`, `tests/e2e/natation.e2e.js` (valide le panneau), `tests/e2e/screens.js` (écran `modal-chrono-participants-verifier`), `AGENTS.md`, `CHANGELOG.md`
- **Commit(s)** : voir branche `claude/focused-volta-z8njwh`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (rien) · claude.md ❌ (rien)
- **Suite possible** : même contrôle pour « ➕ Ajouter des joueurs » (Matchs) et l'import d'une autre journée, si demandé.

### 2026-12-01 — Séries automatiques : les corrections de noms / clubs survivent à une régénération

- **Contexte** : question utilisateur — « si j'édite des noms, harmonise clubs et noms en Courses puis ajoute des gens, ça reste ? ». Vérifié : non, relancer « 🏁 Séries automatiques » relisait la ligne d'origine (`swimRaw`) des fiches générées et remettait l'ancien nom, sans club (le club saisi dans le tableau « Ajouter des participants » était aussi perdu, `getSwimmingSourceInfo` ignorant les fiches générées).
- **Fait** : `applySwimmingCorrections(chronoData, entries)` (`chrono.iife.js`, exposée) reporte sur les entrées relues le nom, le club et la catégorie actuels de la fiche générée de même `swimRaw` ; appelée par `generateSwimmingSeries` et par l'aperçu `previewSwimmingImport`. Dossards inchangés (clé nom + club déjà corrigée).
- **Fichiers/modules touchés** : `src/chrono.iife.js`, `tests/unit/swimmingRegenKeepsCorrections.test.js`, `AGENTS.md`, `CHANGELOG.md`
- **Commit(s)** : voir branche `claude/focused-volta-z8njwh`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (rien) · claude.md ❌ (rien)

### 2026-12-01 — Courses : export / import de tout le championnat

- **Contexte** : compétition 100 % Courses (J1 + J2). Le 💾 d'une journée Courses n'exporte que cette journée, et « Exporter le championnat » / « Un championnat » / « Plusieurs journées » n'existaient que dans la barre des journées Matchs : impossible de sauvegarder les deux journées en un fichier.
- **Fait** : 💾 des Courses → menu « 💾 ▾ » (`toggleChronoExportMenu`, `getChronoExportChoices`) : « Cette journée » / « Tout le championnat ». « 📥 Importer ▾ » chrono : + « Un championnat », « Plusieurs journées », « Ajouter à la suite ». Aller-retour vérifié dans un vrai navigateur (2 journées Courses → export championnat → réimport : J1 et J2 retrouvées).
- **Fichiers/modules touchés** : `src/init.iife.js`, `src/multisport.iife.js`, `tests/unit/chronoExportImportMenus.test.js`, `tests/e2e/natation.e2e.js` (étape 10 passe par le menu), `tests/e2e/screens.js`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md — · claude.md —

### 2026-11-19 — Score unique : additions dans la case

- **Contexte** : demande utilisateur — en mode score unique, pouvoir taper une addition dans la case, voir le résultat dans la case et garder un aperçu du calcul en gris clair entre le nom et la case.
- **Fait** : la case passe de `type="number"` à `type="text"` (le `+` n'était pas accepté). `evaluateSingleScoreInput` calcule les sommes/différences (virgules, opérateur final ignoré, pas d'eval) ; le résultat va dans `singleScores`, le calcul normalisé dans le nouveau `day.singleScoreFormulas[div][nom]` (suit `renameSingleScore`). Au focus la case remontre le calcul, au départ le résultat ; garde-fou contre le « change » que le navigateur émet avec le résultat affiché après Entrée (il effaçait le calcul — non visible dans jsdom, repéré au test Chromium).
- **Fichiers/modules touchés** : `src/scoring.iife.js`, `styles.css`, `tests/unit/singleScore.test.js`, `AGENTS.md`, `claude.md`, `CHANGELOG.md`
- **Commit(s)** : voir la branche `claude/single-score-addition`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (rien à cocher) · claude.md ✅
- **Suite possible** : sur mobile la case ouvre le clavier texte complet (le pavé numérique n'a pas de `+`). Le calcul n'apparaît pas dans les impressions / fiches joueur.

### 2026-11-16 — Harmoniser les clubs (nageurs orphelins)

- **Contexte** : classement des clubs vide pour J2 d'une compétition natation. Cause : la liste d'inscriptions J2 portait le club en fin de ligne (« 25m Libre Vervekken Jérôme Boulaie 0:18.45 ») ; `parseSwimmingEntry` ne reconnaît un club connu qu'en tête → `club: ''` pour tous, donc aucun `clubPoints` (`assignEventClubPoints` ignore les sans-club). « La Cordée », « Sari », « Aquaphiles Sra » absents de `KNOWN_SWIMMING_CLUBS` en plus.
- **Fait** : bouton « 🏛️ Harmoniser les clubs » (onglet classement, à côté de « Harmoniser les noms ») : fenêtre listant les orphelins avec nom nettoyé + club proposés (club connu en fin/tête de nom, même nageur ailleurs, fin de nom récurrente), éditables/décochables, et fusion des variantes de club. `KNOWN_SWIMMING_CLUBS` exposée sur `window`. Vérifié sur l'export J2 réel : 69/69 orphelins avec suggestion, colonnes J2 remplies.
- **Fichiers/modules touchés** : `src/multisport.iife.js`, `src/chrono.iife.js`, `tests/unit/clubHarmonization.test.js`, `AGENTS.md`, `CHANGELOG.md`
- **Commit(s)** : voir branche
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)
- **Correctif à la source** : `splitKnownSwimmingClub(text)` (`chrono.iife.js`, exposée) — club connu en tête, sinon en fin de nom, mot entier seulement (la tête mordait avant sur un mot plus long : « Sari » sur « Sarina ») ; utilisée par `parseSwimmingEntry` et `buildSwimmingFallbackEntry`. Tests dans `swimmingImport.test.js`. `npm test` 668 ✅, `npm run test:e2e` 0 problème.
- **Suite possible** : « La Cordée », « Sari », « Aquaphiles Sra » ne sont pas dans `KNOWN_SWIMMING_CLUBS` (noms officiels à confirmer) : la fenêtre « Harmoniser les clubs » les détecte quand même.

### 2026-11-06 — Score unique : une colonne par journée au classement général

- **Contexte** : demande utilisateur — voir le score de chaque journée dans le classement général en score unique.
- **Fait** : colonnes J1, J2… (avant « Score total ») dans l'onglet, le PDF et l'export HTML ; 0 si le joueur était absent. `GENERAL_SINGLE_HEAD` (constante) remplacée par `generalSingleHead()` ; `calculateGeneralRanking` remplit `singleScoresByDay`.
- **Fichiers/modules touchés** : `src/ranking.iife.js`, `src/init.iife.js`, `tests/unit/singleScore.test.js`
- **Commit(s)** : voir branche `claude/keen-fermi-raqv0i`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ · claude.md ❌

### 2026-11-06 — Sets : Tab bloqué dans les matchs par tours

- **Contexte** : en mode sets, Tab depuis la 2e case d'un set ne passait pas à la suivante.
- **Fait** : `handleEnterKey` (`matches.iife.js`) retombait, pour un Tab « naturel » dans une grille de sets, dans le code 2 scores : il lisait les 2 premières cases de la grille (`.score-center`) comme `score1`/`score2`, puis `preventDefault` + validation avec ces faux scores. Retour anticipé quand la cible est dans `.set-score-grid` et que `handleSetsKeydown` n'a pas demandé la validation (même garde que `handlePoolMatchEnter` / `handleManualMatchEnter`, déjà corrects). Vérifié au clavier en vrai navigateur : 2 scores, BO3/BO5 par tours, poule, phase finale.
- **Fichiers/modules touchés** : `src/matches.iife.js`, `tests/unit/setsTabNavigation.test.js` (échoue sans le correctif), `CHANGELOG.md`
- **Commit(s)** : voir branche `claude/blissful-albattani-8w5o15`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ❌ (n/a, aucune fonction exposée changée) · TODO.md ❌ (n/a) · claude.md ❌ (n/a)
- **Vérifs** : `npm test` 658 ✅, `npm run test:sets` 0 problème

### 2026-11-06 — Fenêtres : un clic à côté ne les ferme plus

- **Contexte** : la fenêtre « Modifier le joueur » (et beaucoup d'autres) se fermait au moindre clic à côté, saisie perdue.
- **Fait** : un seul garde-fou dans `a11y.iife.js` (`onBackdropClick`, écouteur `click` en capture sur `document`) : un clic dont la cible est le fond d'une fenêtre (`isDialog`) ayant un bouton de fermeture (`findCloseControl`) est stoppé, quel que soit le gestionnaire de fond (≈ 20 variantes dans les modules). Fenêtres sans bouton inchangées. Échap passe toujours par le bouton.
- **Fichiers/modules touchés** : `src/a11y.iife.js`, `tests/unit/a11yKeyboard.test.js` (+4 tests), `AGENTS.md`, `CHANGELOG.md`
- **Commit(s)** : voir branche `claude/blissful-albattani-8w5o15`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)
- **Vérifs** : `npm test` 656 ✅, `npm run test:a11y` 0 défaut, essai réel « Modifier le joueur » (clic à côté, sélection relâchée dehors)

### 2026-11-06 — « Vérifier les noms » : scénarios humains (inversion, déterminant, initiale…)

- **Contexte** : affûter « 🔍 Vérifier les noms » (classement général) sur les saisies réelles : déterminant en plus devant le club, nom/prénom inversés d'une journée à l'autre, etc.
- **Fait** : moteur réécrit en comparaison mot par mot (`compareNamesForCheck`) au lieu d'une distance sur la chaîne entière : ordre libre, articles/« club » ignorés, mots en plus (club), initiale, mots collés. Regroupement par paires (union) avec garde-fous : adversaires jamais reliés (même par transitivité), liens fragiles uniques et pas deux inscrits du même jour, numéros différents = entrées différentes, clubs différents → incertain. Raisons affichées par variante, club visible, bouton « 🙅 Personnes différentes » (`championship.nameCheckIgnored`), dédoublonnage des listes après fusion. Vérifié sur tous les JSON de `examples/` et `tests/fixtures/` : les faux positifs d'équipes numérotées ont disparu, seul un vrai doublon de casse reste signalé.
- **Fichiers/modules touchés** : `src/ranking.iife.js`, `tests/unit/nameCheck.test.js` (45 tests), `AGENTS.md`, `CHANGELOG.md`
- **Commit(s)** : voir branche `claude/blissful-albattani-8w5o15`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-11-02 — Score unique : impressions, fiche joueur, égalités au général

- **Contexte** : suite du format « Score unique » (points laissés ouverts par l'entrée précédente).
- **Fait** : 🖨️ d'une journée en score unique ouvre `showSingleScorePrintModal` (au lieu des
  feuilles de match) : feuille de saisie (une page par division, case vide + signature,
  `printSingleScoreEntrySheet`) et résultats de la journée (`printSingleScoreResults`), dans
  `export-print.iife.js`. Fiche joueur 👤 : `showPlayerDetails` → score, rang, écart au 1er et
  classement de la journée ; `showGeneralPlayerDetails` (si toutes les journées Matchs sont en
  score unique) → total, rang général, moyenne, meilleure journée, score/rang par journée
  (« Absent » sinon). Le titre du bas de la fiche est remis à « 📋 Historique des matchs » dans les
  chemins classiques. Classement général : départage par la meilleure journée
  (`bestSingleScore`), puis même rang (`player.rank`, utilisé par l'écran, le PDF et l'export
  HTML) ; colonne « Meilleure » ajoutée.
- **Fichiers/modules touchés** : `src/ranking.iife.js`, `src/export-print.iife.js`,
  `src/init.iife.js`, `tests/unit/singleScore.test.js`
- **Doc à jour ?** : CHANGELOG ✅ · claude.md ✅
- **Suite possible** : championnat mixte matchs + score unique (le général additionne points et
  scores tels quels) — laissé de côté volontairement par l'utilisateur.

### 2026-11-02 — Format de score « Score unique » (bowling…)

- **Contexte** : ouvrir l'appli à des sports sans adversaire direct (bowling, fléchettes, tir) :
  une seule case de score par joueur, sans matchs.
- **Fait** : nouveau format `scoring = { mode: 'single' }` dans « 🎯 Score ». Scores dans
  `day.singleScores[division][nom]` (helpers `getSingleScore`/`setSingleScore`/`singleScoreRanking`,
  `scoring.iife.js`). La zone des matchs de chaque division affiche la liste des joueurs avec une
  case (Entrée → joueur suivant, rang mis à jour en direct). Le plus haut gagne, ex æquo au même
  rang. `calculatePlayerStats` renvoie le score comme `totalPoints`/`pointsWon` : le classement
  général fait la somme des journées (choix de l'utilisateur), une journée manquée vaut 0 sans
  forfait. Tableau simplifié (Score total, Journées, Moyenne) sur l'écran, le PDF et l'export HTML
  quand toutes les journées Matchs sont en score unique. Boutons propres aux matchs (🎯 Matchs,
  🏊 Poules, 👋 BYE, 🔓) masqués (`data-match-only`, `state.iife.js`). Changer de format garde les
  matchs / scores existants (masqués, avec confirmation). Renommer un joueur renomme sa clé de
  score. Au passage : « Vider la journée » garde désormais le format de score.
- **Fichiers/modules touchés** : `src/scoring.iife.js`, `src/ranking.iife.js`, `src/init.iife.js`,
  `src/matches.iife.js`, `src/players.iife.js`, `src/state.iife.js`, `src/ui.iife.js`, `index.html`,
  `styles.css`, `tests/unit/singleScore.test.js`
- **Doc à jour ?** : CHANGELOG ✅ · claude.md ✅
- **Suite possible** : feuilles imprimées et fiche joueur (👤) ne sont pas adaptées au score unique ;
  classement général mixte (journées en matchs + en score unique) additionne points et scores tel
  quel ; pas de réglage « le plus bas gagne » (golf).

### 2026-10-29 — Changer le nombre de divisions ne cache plus la phase finale

- Retirer une division (ex. D2 oubliée) pendant la phase finale de D1 la faisait disparaître de
  l'écran jusqu'au rechargement : `applyConfiguration` reconstruit le bloc de chaque division
  (`initializeDivisionsDisplay`) mais ne redessinait pas la phase finale qui s'y trouve. Appel
  d'`updateManualFinalPhaseDisplay` ajouté (`config.iife.js`), comme le fait déjà le bouton
  « Modifier les matchs ». Données jamais perdues. Test : `tests/unit/liveDivisionConfig.test.js`.

### 2026-10-29 — Phase finale relancée : plus de podium hérité de la précédente

- Relancer la phase finale affichait un podium dès le départ (0 match joué) : `initializeManualFinalPhase`
  ne crée la structure que si elle manque, donc les tours de la phase finale précédente (Finale
  jouée comprise) restaient. Les 4 lancements passent par `freshManualFinalPhase` (structure vide),
  avec confirmation `confirmDiscardFinalPhase` si l'ancienne a des matchs joués (`pools.iife.js`).
- Test : `tests/unit/poolFinalPhase.test.js` (relancer la phase finale).

### 2026-10-29 — « Depuis les classements » : reprendre les classements des autres journées

- Fenêtre « 🏆 Phase finale depuis vos classements » (`showImportPoolRankingsModal`,
  `src/pools.iife.js`) : chaque zone a un menu « ↺ Reprendre un classement existant… »
  (`getImportRankingSources(jour)` : classement de chaque autre journée Matchs par division,
  joueurs ayant joué, + classement général ; `fillPoolInputFromSource(jour, i, clé)`,
  confirmation si la zone est déjà remplie). Changer le nombre de classements garde la saisie.
- `src/ranking.iife.js` : tri du classement de journée extrait (`dayDivisionPlayerStats`,
  `dayPointsComparator`, sans changement de comportement) et nouvelle
  `getDayDivisionRanking(jour, div)` exposée.
- Test : `tests/unit/importRankingSources.test.js`.

### 2026-10-29 — Phase finale : confirmation avant de regénérer la finale / petite finale

- `generateFinale` / `generatePetiteFinale` (`src/pools.iife.js`) recréaient le match sans
  prévenir (boutons « Regénérer … » restés sous les demi-finales) : nouvelle
  `confirmRegenerateRound(day, div, tour)` appelée avant `createManualRound` ; refus → rien
  ne change. Test ajouté dans `tests/unit/poolFinalPhase.test.js`.

### 2026-10-29 — Phase finale : même design sobre que le panneau Poules

- `generateManualFinalPhaseHTML`, `generateRoundsHTML`, `generateManualMatchHTML`,
  `generateRoundControlsHTML`, `generatePodiumHTML` (`src/pools.iife.js`) : couleurs inline
  remplacées par des classes `.fp-*` (`styles.css`, mode sombre compris). En-tête en carte à
  liseré, qualifiés repliables, tours à liseré d'état (en cours / terminé), matchs en cartes
  neutres, boutons `.pool-btn`, podium compact affiché en tête une fois la finale jouée.
  Logique, ids, `onclick` et classes existantes (`.manual-match`, `.match-result`…) inchangés.
- Vérifié : `npm test` (584), `npm run test:pools`, `test:contrast`, `test:darkmode` : 0 défaut.

### 2026-10-29 — Mode Poules : panneau redessiné + 2 bugs de phase finale

- Panneau « 🏊 Poules » (`addPoolToggleToInterface`) réécrit avec des classes `.pool-panel*`
  / `.pool-btn` (`styles.css`, mode sombre compris) : carte blanche à liseré, Simple / Avancé
  en sélecteur segmenté, boutons en 2 groupes (Poules / Phase finale), aide en `<details>`.
  Ids et `onclick` inchangés. Cartes de poule (`.pool-card`, état par le liseré) et bandeau de
  qualification (`.pool-qualif-banner`) allégés.
- Bug : `generateManualFinalPhase` appelait `generateFinalPhase` sans barrage → 6 qualifiés
  = 3 quarts → 3 vainqueurs → un joueur perdu en demi. Passe maintenant par
  `startEliminationBracket` (comme les autres chemins).
- Bug : « 🚀 Passer aux … » restait sous un tour terminé ; recliqué, il régénérait le tour
  suivant et effaçait ses scores. Bouton remplacé par « ✅ Tour terminé » si le tour suivant
  existe (`generateRoundControlsHTML`, exposée) + confirmation dans `generateNextManualRound`.
- Nouveau test navigateur `npm run test:pools` (`tests/e2e/pools.e2e.js`) : 12 joueurs,
  poules, scores, barrage, demies, finale, champion, rechargement. Test unitaire
  `tests/unit/poolFinalPhase.test.js`.
- Fichiers : `src/pools.iife.js`, `styles.css`, `package.json`, `.gitignore`, tests, docs.

### 2026-10-29 — Courses : la ligne en modification ne grossit plus au survol

- « ⋯ » → ✏️ Modifier d'un participant : au survol, la ligne entière grossissait de 20 % et
  sortait du cadre (💾 / ✖️ cachés). Cause : effet de l'écran de course
  `[id^="participant-"]:hover td:first-child { scale(1.2) }` qui attrapait aussi les lignes
  `participant-row-…` (une seule case en modification). Règles limitées par
  `:not([id^="participant-row-"])` (`styles.css`) ; boutons qui passent à la ligne sur
  téléphone (`editParticipantInfo`, `flex-wrap`). Test : `tests/unit/participantRowNoZoom.test.js`.

### 2026-10-29 — Courses : formulaire « un participant à la fois » retiré

- La ligne « Nom du participant / Club / Ajouter » au-dessus de « Participants disponibles »
  doublait « ➕ Participants » (qui accepte un nom ou une liste) : retirée avec
  `quickAddParticipantToDay` (`multisport.iife.js`). `tests/e2e/natation.e2e.js` passe par la fenêtre.

### 2026-10-29 — Tableau « Ajouter des joueurs » : résumé, annuler, sélection, colonnes modifiables

- Résumé en direct sous le tableau (« ✅ 3 joueurs seront ajoutés : D1 × 1 · D2 × 1 · D3 × 1 »),
  case Division vide affichant en gris la division du menu, case invalide en rouge, bouton
  « ➕ Ajouter N joueurs » : on voit où ira chaque joueur avant d'ajouter.
- ↶ Annuler (et Ctrl+Z dans le tableau, 50 niveaux), 🗑️ Tout vider, cases à cocher avec barre
  d'actions groupées (Division, Club, Supprimer).
- Colonnes : sens choisi dans le titre (Nom, Prénom, Club, Division, Ignorer), ◀ ▶ pour les
  déplacer, × pour les supprimer, ➕ Colonne ; collage plus large → colonnes « Ignorer ».
- Fichiers : `index.html`, `styles.css`, `src/players.iife.js`, `tests/unit/addPlayerModalAccordion.test.js`.

### 2026-10-29 — « ➕ Ajouter des joueurs » (Matchs) : une seule saisie pour un nom ou une liste

- Fenêtre `#addPlayerModal` : les sections « 👤 Ajouter un joueur » et « 📋 Ajouter plusieurs
  joueurs » remplacées par une grande zone de saisie toujours visible (`#addPlayerNames`, un nom
  par ligne, « Nom, Club » / colonnes collées acceptés, comme « ➕ Participants » des Courses),
  Division + Club par défaut, bouton « ➕ Ajouter » (Ctrl+Entrée). La fenêtre reste ouverte
  pour enchaîner ; doublons signalés ; nouveaux clubs ajoutés à la liste ; fermer avec une
  saisie en cours demande confirmation. Restent en accordéon : 📥 Reprendre, 🏢 Clubs.
- Onglet « 📊 Tableau » (comme en Courses) : grille Nom / Prénom / Club / Division, collage
  depuis un tableur ; la division de la ligne l'emporte sur le menu Division (libellé « si la
  ligne n'en a pas » en mode Tableau) ; division inexistante refusée. Dernier onglet mémorisé.
- Menu « ➕ Joueurs ▾ » : 3 choix (👤 Ajouter des joueurs, 📥 D'une autre journée, 🏢 Clubs).
- Supprimés (plus atteignables) : `#bulkModal`, `showBulkInput`, `showBulkInputForDay`,
  `showBulkFromModal`, `closeBulkModal`, `addBulkPlayers`.
- Fichiers : `index.html`, `styles.css`, `src/players.iife.js`, `src/init.iife.js`,
  `tests/unit/addPlayerModalAccordion.test.js`, `tests/unit/actionMenus.test.js`, `tests/e2e/screens.js`.

### 2026-10-29 — Courses : « ➕ Participants » à côté de « 📥 Importer ▾ »

- Le bouton « ➕ Ajouter » de l'en-tête « Participants disponibles » (à l'écart, à droite) devient
  « ➕ Participants » en tête de la barre d'actions, collé à « 📥 Importer ▾ » (même place et
  même vert que « ➕ Joueurs ▾ » des journées Matchs) : `renderChronoInterfaceForDay`
  (`multisport.iife.js`). Le formulaire rapide (nom, club, Ajouter) ne change pas.
- `tests/e2e/natation.e2e.js` : bouton renommé ; étape 9 adaptée à l'onglet 🏅 Multisport masqué
  sans journée Matchs (changement précédent, le scénario cliquait encore dessus).

### 2026-10-29 — Icône ⏱️ du libellé « Mode: » en journée Courses

- Le libellé `#day-type-icon-N` (« 🎾 Mode: ») restait 🎾 après avoir choisi « ⏱️ Courses » :
  mis à jour par `handleDayTypeChange` et `initializeDayTypeSelectorForDay1` (`ui.iife.js`),
  id ajouté dans `index.html` (J1) et `generateDayContentHTML`.
- Test : `tests/unit/dayTypeIcon.test.js`.

### 2026-10-29 — Divisions / Terrains appliqués dès le changement, bouton « Appliquer » retiré

- `updateDivisionConfig` / `updateCourtConfig` (`config.iife.js`) appellent directement
  `applyConfiguration`, qui ne recharge plus la page : sauvegarde puis réaffichage des journées
  Matchs (`initializeDivisionsDisplay`, joueurs, matchs, poules, stats, `initializeDivisionSelects`).
  Les deux valeurs sont resynchronisées depuis `championship.config` (le `config` du module
  pouvait être en retard). Réduction des divisions : confirmation seulement si une division
  retirée a du contenu, données conservées.
- `#applyConfigBtn` supprimé (`index.html`, `styles.css`).
- Protection journée en cours : `configChangeWarning` demande confirmation si des matchs déjà
  générés changeraient de terrain (`countMatchesChangingCourt`, plages calculées par
  `getCourtsForDivision(div, nbDiv, nbTerrains)`) ou si une division retirée a du contenu ;
  annuler remet le menu. Sans matchs : immédiat, sans question.
- Test : `tests/unit/liveDivisionConfig.test.js`.

### 2026-10-29 — Onglet « 🏅 Multisport » seulement pour un mélange Matchs + Courses

- `updateMultisportTabVisibility` : onglet visible seulement avec des journées Matchs ET Courses.
  Courses seules : « 🏆 Classement » (`switchToGeneralRanking`) ouvre le classement des courses,
  marqué actif (`switchToMultisportRanking`) ; titre « 🏆 Classement des Courses », barème
  combiné masqué (`updateMultisportRanking`).
- Test : `tests/unit/multisportTabChronoOnly.test.js` ; `eventRanking.test.js` adapté.
- Fichiers : `src/multisport.iife.js`, `src/ui.iife.js`, `AGENTS.md`.

### 2026-10-29 — En-tête de journée plus sobre : Divisions/Terrains fusionné avec « Mode »

- La barre verte « Divisions / Terrains » (`#championshipConfigBar`) prend le style neutre du
  bandeau « Mode / Score » et s'y colle (une seule carte, séparation pointillée) ; l'attribution
  des terrains devient de petites pastilles « 🥇 D1 : Terrains 1-2 » sur la même ligne.
- Journée Courses : barre toujours masquée (`updateDayTypeUI`), le bandeau garde ses coins.
  Onglets Classement / Multisport : barre masquée (CSS `:has`), elle s'y affichait avant.
- Aucun déplacement DOM (la barre reste globale) : fusion purement CSS, ids inchangés.
- Fichiers : `index.html`, `styles.css`, `src/init.iife.js` (`updateCourtAssignmentInfo`).

### 2026-10-27 — Colonne Épreuve dans le tableau ; fenêtre protégée contre les fermetures involontaires

- **Colonne Épreuve** (tableau « Ajouter des participants ») : épreuve + temps d'engagement
  (« 50m brasse 45.20 », exemple sur la 1re ligne seulement). Fiche enregistrée « Nom Prénom
  Épreuve », comme une ligne de la Liste, lue par « 🏁 Séries automatiques ». Liste → Tableau :
  une ligne de natation est découpée (nom / prénom / club connu / épreuve + temps,
  `swimEventText`). Astuce ajoutée aussi dans l'onglet Tableau.
- **Séries automatiques** (`chrono.iife.js`) : le club et la catégorie saisis à part sur la fiche
  (`getSwimmingSourceInfo`) sont repris quand la ligne n'en donne pas : avant, seul un club
  « connu » en tête de ligne était lu, et la catégorie était toujours vide.
- **Fermeture protégée** : plus de fermeture au clic à côté de la fenêtre ; « Annuler » (et Échap,
  qui clique ce bouton) demande confirmation si une saisie est en cours
  (`cancelAddParticipantsModal`).
- **Fichiers** : `src/multisport.iife.js`, `src/chrono.iife.js`, `styles.css`,
  `tests/unit/bulkParticipantsTable.test.js`
- **Tests** : `npm test` vert (553).

### 2026-10-27 — Astuce « Séries automatiques » dans « Ajouter des participants »

- **Quoi** : sous la zone de texte de l'onglet « 📝 Liste », une astuce (`.bulk-tip`) : ajouter
  l'épreuve en fin de ligne, et même le temps d'engagement (ex. « Dupont Jean 50m brasse 45.20 »),
  pour que « 🏁 Séries automatiques » crée les séries en un clic. Test : l'exemple est compris par
  `parseSwimmingEntry`.
- **Fichiers** : `src/multisport.iife.js`, `styles.css`, `tests/unit/bulkParticipantsTable.test.js`
- **Tests** : `npm test` vert (548).

### 2026-10-27 — « ➕ Ajouter des participants » : onglet Tableau

- **Quoi** : la fenêtre (journée Courses) propose deux onglets (`role="tablist"`) : « 📝 Liste »
  (zone de texte, inchangée, par défaut) et « 📊 Tableau » : grille éditable Nom / Prénom / Club /
  Catégorie, une ligne ajoutée quand on remplit la dernière, « ➕ Ligne », × par ligne, collage
  depuis un tableur réparti dans les cellules (lignes + tabulations). Passer de Liste à Tableau
  découpe la liste dans la grille (si elle est vide) : `splitNomPrenom` (dernier mot = prénom ;
  nom d'équipe « X - Y » ou un seul mot gardé dans Nom). Nom enregistré = « Nom Prénom »
  (`toTitleCase`), catégorie de la ligne sinon catégorie par défaut. Dernier onglet gardé
  (`localStorage` `addParticipantsMode`).
- **Ajouts** (`multisport.iife.js`) : `setBulkParticipantsMode`, `addBulkGridRow`,
  `removeBulkGridRow`, `onBulkGridInput`, `onBulkGridPaste`, `parseBulkParticipantLine` (analyse
  d'une ligne de Liste, sortie de `saveBulkParticipantsForDay`), `splitNomPrenom`.
- **Clavier** (`a11y.iife.js`) : Échap cliquait le « × » d'une ligne de la grille (retrait de la
  ligne) au lieu de fermer la fenêtre → `findCloseControl` ignore les boutons placés dans une
  cellule de tableau (`td`, `th`). Test ajouté dans `a11yKeyboard.test.js`.
- **Contraste** : gris `#9aa5b1` (2,5:1) des numéros de ligne et des × de la grille, du « — » des
  cases vides et des icônes de tri des tableaux → `var(--color-text-muted)`.
- **Fichiers** : `src/multisport.iife.js`, `src/a11y.iife.js`, `styles.css`,
  `tests/unit/bulkParticipantsTable.test.js`, `tests/unit/a11yKeyboard.test.js`,
  `tests/e2e/screens.js` (écran `modal-chrono-participants-tableau`)
- **Vérifié** : Chromium (clair / sombre, Tab entre cellules, ajout), `test:a11y`, `test:contrast`,
  `test:darkmode` : 0 défaut ; `test:e2e` vert. **Tests** : `npm test` vert (547).

### 2026-10-26 — Classement général : « 📤 Exporter ▾ »

- **Quoi** : les boutons « 📊 JSON », « 📄 PDF » et « 📄 HTML » de l'onglet Classement général sont
  regroupés dans un seul bouton « 📤 Exporter ▾ » (menu `toggleActionMenu` : PDF, HTML, JSON).
- **Ajout** (`ranking.iife.js`) : `toggleGeneralExportMenu(bouton)`.
- **Fichiers** : `index.html`, `src/ranking.iife.js`, `tests/unit/rankingPrintDocs.test.js`
- **Vérifié** : Chromium (menu, « PDF » ouvre la fenêtre d'export). **Tests** : `npm test` vert (539).

### 2026-10-26 — Impression : chaque division sur une nouvelle page

- **Quoi** : dans les classements imprimés, un titre de division pouvait rester seul en bas de
  page. `rankingPrintCSS()` fait maintenant commencer chaque division, à partir de la 2e, sur une
  nouvelle page (`.division ~ .division`, `.ranking-division ~ .ranking-division`,
  `.division-ranking ~ .division-ranking` : `break-before: page`). Classe `ranking-division`
  ajoutée aux blocs de division du classement de journée, du général à l'écran (repris par la
  fenêtre « Afficher ») et du classement complet.
- **Fichiers** : `src/utils.iife.js`, `src/ranking.iife.js`, `src/init.iife.js`,
  `tests/unit/rankingPrintDocs.test.js`
- **Vérifié** : PDF Chromium (40 + 30 joueurs) : D2 en haut de la page 3, blanc à la fin de la D1.
  **Tests** : `npm test` vert (538).

### 2026-10-26 — Tri par colonne des tableaux joueurs / participants

- **Quoi** : clic sur un titre de colonne (Joueur, Club ; #, Participant, Club, Épreuve · série ·
  couloir) : A→Z, Z→A, puis ordre d'origine (`aria-sort` + icône ↕ / ↑ / ↓, un seul titre trié à la
  fois). Tri dans le DOM (`sortPlayerTable`), sans casse ni accents, numérique (dossard 2 avant 10),
  cellules vides en bas ; ordre d'origine via `data-order` ; remis à zéro à chaque rendu.
- **Ajouts** (`players.iife.js`) : `playerTableSortHeader(label, col, class)`, `sortPlayerTable(bouton)`.
- **Fichiers** : `src/players.iife.js`, `src/multisport.iife.js`, `styles.css`,
  `tests/unit/playerTable.test.js`, `tests/unit/participantsListInfo.test.js`
- **Tests** : `npm test` vert (538).

### 2026-10-26 — « Colonnes ▾ » des tableaux joueurs / participants

- **Quoi** : bouton « Colonnes ▾ » (comme le data table shadcn) dans la barre d'outils des deux
  tableaux : menu des colonnes masquables (joueurs : Club ; participants : Dossard, Club,
  Épreuve · série · couloir — seulement celles présentes) avec ☑ / ☐ ; le menu reste ouvert
  pour enchaîner (focus remis sur la colonne cliquée). Choix gardé dans le navigateur
  (`localStorage` `playerTableHiddenColumns`, par type de tableau) et appliqué à chaque rendu :
  classe `pt-hide-<colonne>` sur `.player-table-wrap[data-table]`, cellules `data-col`.
- **Ajouts** (`players.iife.js`) : `playerTableHiddenClasses(kind)`, `playerTableColumnsButtonHTML()`,
  `openPlayerTableColumnsMenu(bouton)`, `togglePlayerTableColumn(kind, key, reopen)`.
- **Fichiers** : `src/players.iife.js`, `src/multisport.iife.js`, `styles.css`,
  `tests/unit/playerTable.test.js`, `tests/unit/participantsListInfo.test.js`
- **Vérifié** : Chromium (menu, clavier, choix gardé après rechargement). **Tests** : `npm test` vert (535).

### 2026-10-26 — Participants des journées Courses en tableau

- **Quoi** : « 👥 Participants disponibles » passe au même tableau que la liste des joueurs
  (classes `.player-table*`, sélection / filtre de `players.iife.js`) : colonnes sélection, `#`
  (dossard), Participant (ligne d'origine en info-bulle, badge « ⚠️ non placée »), Club,
  « Épreuve · série · couloir » (si au moins une fiche en a), « ⋯ ». Menu « ⋯ »
  (`openParticipantRowMenu`) : Modifier (édition dans la ligne, une cellule `colspan`),
  Ajouter à une série (remplace le « + »), Retirer de la liste. Barre d'outils : filtre, puis,
  dès qu'une ligne est cochée, club à affecter + « 🏷️ Affecter aux cochés », « ➕ Ajouter à une
  série », « 🗑️ Retirer de la liste (n) » (`.pt-needs-selection`, généralisé dans
  `refreshPlayerTableSelection`). Ancienne case « Tout » → case de l'en-tête. Liste toujours
  agrandissable (en-tête collant), pied « n sur N sélectionné ».
- **Nouveau** : `removeParticipantsFromPool(day, ids)` / `removeSelectedParticipants(day)` — retire
  des fiches de la liste (une confirmation) ; séries, résultats et classements inchangés.
- **Bug corrigé** : la hauteur de la liste n'était pas gardée si la souris était relâchée hors de
  la liste (poignée tirée sous le bas de la fenêtre) → `watchParticipantsListResize` écoute le
  relâchement sur toute la fenêtre dès l'appui.
- **Fichiers** : `src/multisport.iife.js`, `src/players.iife.js`, `styles.css`,
  `tests/unit/participantsListInfo.test.js`, `tests/unit/addToGeneratedSerie.test.js`,
  `tests/e2e/natation.e2e.js`
- **Vérifié** : `npm run test:e2e` (natation complète) vert. **Tests** : `npm test` vert (532).

### 2026-10-26 — Liste des joueurs en tableau (data table)

- **Quoi** : les pastilles bleues des joueurs (`.player-tag`, boutons ✏️ / ×) sont remplacées, par
  division, par un tableau façon shadcn « data table » (`renderPlayerTable`) : colonne de sélection
  (cases + « tout sélectionner » cochée / indéterminée, appliquée aux lignes visibles), Joueur
  (clic = détails, badge « BYE »), Club, bouton « ⋯ » par ligne ouvrant un menu Modifier / Détails /
  Supprimer (`toggleActionMenu`, mêmes clavier et Échap que les menus « ▾ ») ; barre d'outils avec
  filtre (sans casse ni accents) et « 🗑️ Supprimer la sélection (n) » visible dès qu'une ligne est
  cochée ; pied « n sur N sélectionné(s) ». Sélection et filtre vivent dans le DOM (remis à zéro à
  chaque re-rendu). CSS `.player-tag` / `.edit-player` / `.remove-player` supprimé ; règles mode
  sombre ajoutées ; « Supprimer » en rouge dans les menus (`[data-type="danger"]`).
- **Ajouts** (`players.iife.js`) : `renderPlayerTable`, `refreshPlayerTableSelection`,
  `onPlayerRowSelect`, `togglePlayerSelectAll`, `filterPlayerTable`, `openPlayerRowMenu`,
  `removeSelectedPlayers`, `removePlayers(day, div, names)` (une confirmation, joueurs et matchs).
- **Fichiers** : `src/players.iife.js`, `styles.css`, `tests/unit/playerTable.test.js`
- **Vérifié** : Chromium (sélection, menu, filtre, suppression groupée, nom avec apostrophe, clair /
  sombre / téléphone), `npm run test:a11y` 0 défaut. **Tests** : `npm test` vert (526).

### 2026-10-26 — Classement multisport sobre

- **Quoi** : même présentation que les classements général et de journée. Section blanche (ombre
  légère, titre gris foncé) ; encadré du barème gris clair au lieu du dégradé violet ; boutons
  `.ranking-action-btn` (seul « Mettre à jour » en couleur), y compris la barre « Harmoniser /
  Normaliser / Imprimer » ; bandeaux violet (multisport) et vert (natation) remplacés par un titre
  `h3` gris foncé ; en-tête de tableau gris clair ; podium : plus de lignes or / argent / bronze,
  seul le rang est coloré ; badge club violet → texte ; colonne Total sans fond bleu. Noms alignés
  à gauche. Règles mode sombre mises à jour (anciennes règles podium supprimées).
- **Fichiers** : `index.html`, `styles.css`, `src/multisport.iife.js`
- **Vérifié** : captures clair / sombre d'un multisport Matchs + Courses. **Tests** : `npm test` vert (520).

### 2026-10-26 — Boutons des classements sobres

- **Quoi** : boutons de l'onglet Classement général (6 boutons colorés dans un grand cadre blanc,
  `.control-buttons`) remplacés par une rangée `.ranking-actions` de boutons `.ranking-action-btn`
  (fond blanc, bordure grise fine) ; seul « Mettre à jour » est en couleur (`.primary`, bleu).
  Classement de journée : « 📺 Afficher » et « 📊 Complet » (violet / vert) passent au même style
  (et ne sont plus des `.toggle-btn`, que `showRankingsForDay` basculait en « actif »). Règles mode
  sombre ajoutées.
- **Fichiers** : `index.html`, `styles.css`, `src/ui.iife.js`
- **Vérifié** : captures clair / sombre. **Tests** : `npm test` vert (520).

### 2026-10-26 — Onglet Classement général : présentation sobre

- **Quoi** : fond jaune dégradé et bordure ocre de `.general-ranking-section` remplacés par la
  présentation du classement de journée (`.rankings-section` : fond blanc, coins arrondis, ombre
  légère) ; titre de section et titres de division en gris foncé (`#2c3e50`) au lieu d'orange.
  Mode sombre : surface `#252538` comme le classement de journée.
- **Fichiers** : `styles.css`, `src/ranking.iife.js`
- **Tests** : `npm test` vert (520).

### 2026-10-26 — En-tête des classements imprimés : compact et modifiable

- **Quoi** : PDF et export HTML du classement général : grand bandeau (trophée 48 px, titre 32 px,
  ~250 px de haut) remplacé par une ligne compacte (`.doc-header`, ~60 px). Titre et sous-titre
  `contenteditable` dans la fenêtre (cadre au survol, écran seulement) ; le titre modifié est
  renvoyé à l'application par `window.opener.saveRankingTitle` (au blur / Entrée), stocké dans
  `championship.rankingTitle` (vide = titre par défaut) et repris aux exports suivants (et dans
  `<title>`, donc le nom proposé du PDF). Encadré « Export PDF » déplacé en bas à droite.
- **Ajouts** (`ranking.iife.js`) : `rankingDocTitle()`, `saveRankingTitle(text)`, `escapeDocText`,
  `rankingDocHeaderCSS()`, `rankingDocHeaderHTML(subtitle)`.
- **Fichiers** : `src/ranking.iife.js`, `src/init.iife.js`, `tests/unit/rankingPrintDocs.test.js`
- **Vérifié** : Chromium, titre modifié dans la fenêtre PDF → `championship.rankingTitle` et
  localStorage mis à jour, repris à la réouverture ; aperçu PDF.
- **Tests** : `npm test` vert (520).

### 2026-10-26 — Impression des classements : orientation au choix

- **Quoi** : plus de `@page { size: A4 landscape }` imposé (PDF général, `rankingPrintCSS({landscape})`
  des documents de `init.iife.js`) : Chrome/Edge ignoraient alors le choix Portrait/Paysage de la
  fenêtre d'impression. `rankingPrintCSS()` (sans option) ajoute `@media print and (orientation:
  portrait)` : tableaux resserrés (9 px, marges réduites, noms sur une ligne) pour que 9-10 colonnes
  tiennent en portrait.
- **Fichiers** : `src/utils.iife.js`, `src/ranking.iife.js`, `src/init.iife.js`,
  `tests/unit/rankingPrintDocs.test.js`, `AGENTS.md`
- **Vérifié** : PDF Chromium en A4 portrait et paysage (40 + 30 joueurs), lisibles.
- **Tests** : `npm test` vert (517).

### 2026-10-26 — Impression des classements

- **Quoi** : règles d'impression communes `rankingPrintCSS({landscape})` (`utils.iife.js`)
  ajoutées aux 7 documents de classement (`exportGeneralRankingToPDF`, `exportGeneralRankingToHTML`,
  `refreshRankingWindow`, `openCompleteRankingInNewWindow`, `openMultisportRankingInNewWindow`,
  `buildMultisportRankingDoc`, `exportRaceRankingToPDF`) : couleurs gardées, fond blanc, tableaux
  sécables (`.division { page-break-inside: avoid }` repoussait une division entière → grand blanc),
  `thead` répété, lignes jamais coupées, contrôles masqués. Cartes de statistiques retirées des
  exports général PDF/HTML et course : `championshipSummaryText(stats)` dans l'en-tête. Paysage pour
  les classements à 8+ colonnes ; l'ancien `@media print` du PDF général (en-tête et cartes
  rétrécis) est supprimé pour que l'aperçu ressemble à l'écran.
  Onglet Classement général : cartes `.general-stat-card` remplacées par une ligne de texte
  (`#generalStats`, `<p class="general-stats">`), CSS des cartes retiré de `styles.css`.
- **Bug corrigé** : `exportGeneralRankingToHTML` (bouton de l'onglet général) appelait
  `calculateGeneralStats`, non exposée → ReferenceError. Exposée dans `ranking.iife.js`.
- **Fichiers** : `index.html`, `styles.css`, `src/utils.iife.js`, `src/ranking.iife.js`, `src/init.iife.js`, `src/ui.iife.js`,
  `src/multisport.iife.js`, `src/chrono.iife.js`, `tests/unit/rankingPrintDocs.test.js`
- **Vérifié** : PDF générés dans Chromium (40 + 30 joueurs) : plus de blanc, en-tête répété.
- **Tests** : `npm test` vert (517).

### 2026-10-26 — Classement général : colonnes de sets

- **Quoi** : le classement général (onglet, export HTML, export depuis `init.iife.js`) reprend les
  colonnes du classement de journée en mode sets. Toutes les journées Matchs en sets : « Sets G/P »,
  « Diff sets », « Pts jeu ± ». Journées mélangées (2 scores + sets) : PP/PC et Diff gardés, plus
  « Sets G/P » (journées en sets seulement, forfaits de journée manquée compris) et « Pts jeu ± ».
- **Ajouts** : `totalSetsWon`/`totalSetsLost` dans `calculateGeneralRanking` ; `generalSetsMode()`,
  `generalSetsHeaders(mode)`, `generalSetsCells(player, mode)` exposées (`ranking.iife.js`).
- **Fichiers** : `src/ranking.iife.js`, `src/init.iife.js`, `tests/unit/generalSetsColumns.test.js`
- **Tests** : `npm test` vert (511).

### 2026-10-26 — Cases de score en sets plus compactes

- **Quoi** : en mode sets, cases réduites (30 px, 13 px) et espacements resserrés : un BO3 tient
  sur une seule ligne dans une carte de terrain (BO5/BO7 passent à la ligne si la place manque).
  Sur écran tactile, les cases gardent 44 px (section « TACTILE »).
- **Fichiers** : `styles.css`
- **Tests** : `npm test` vert (508).

### 2026-10-23 — Session de navigateur persistante pour les tests

- **Contexte** : demande de l'utilisateur d'utiliser par défaut une session de navigateur unique
  (façon « dev-browser ») pour tous les tests en vrai navigateur.
- **Fait** : `scripts/dev-browser.sh` (`npm run browser:start` / `browser:stop`) lance un Chromium
  persistant (CDP port 9222, PID et profil dans `tests/e2e/output-devbrowser/`). `openBrowser()`
  dans `tests/e2e/screens.js` : avec `CDP_URL`, les 6 scripts e2e s'y connectent (un contexte par
  test), sinon lancement classique (CI inchangée). Règle ajoutée dans `claude.md`.
- **Fichiers/modules touchés** : `scripts/dev-browser.sh`, `tests/e2e/*.e2e.js`, `tests/e2e/screens.js`,
  `package.json`, `.gitignore`, `claude.md`, `AGENTS.md`
- **Commit(s)** : branche `claude/intelligent-dijkstra-1e6wb9`
- **Doc à jour ?** : CHANGELOG — (outillage) · AGENTS.md ✅ · TODO.md — · claude.md ✅

### 2026-10-20 — Scores en sets (best-of N) par journée

- **Contexte** : préparer la fusion avec tennisdetable (scores en 3 sets) ; le gestionnaire ne
  savait faire que 2 scores et supprimait les sets des vieilles données (`delete match.sets`).
  Issue #59 (« Matchs en 5 sets »). Plan validé avec l'utilisateur : format par journée, saisie
  set par set, best-of configurable, départage points > V > diff sets > diff points de jeu.
- **Fait** : nouveau module `scoring.iife.js` (format `day.scoring`, `setScores`, règle de fin de
  match unique `applyMatchResult` pour matchs/poules/phase finale, BYE/forfait/pénalité de
  journée manquée selon le format, grille de saisie + clavier, sélecteur « 🎯 Score », migration
  du format tennisdetable à l'import et au chargement). Classements : points de jeu en départage
  partout (journée, général, poules, qualification, ordre multisport) + colonnes dédiées.
  Affichages avec détail des sets, feuilles imprimées à N colonnes. `generateManualMatchHTMLImproved`
  (code mort) supprimé. Corrigés au passage : import d'un fichier sans `config` (plantait
  `addNewDay`), `calculateGeneralRanking` non exposée (export HTML du général, pré-remplissage
  des poules).
- **Vérifié** : 497 tests Jest ; e2e natation, a11y, darkmode, contrast, touch (+ mobile) à 0 ;
  import de tous les `examples/*.json` : classements identiques à avant (mode 2 scores) ;
  scénarios navigateur BO3/BO5 en matchs, poules, phase finale, import tennisdetable.
- **Fichiers/modules touchés** : `src/scoring.iife.js` (nouveau), `src/matches.iife.js`,
  `src/pools.iife.js`, `src/ranking.iife.js`, `src/init.iife.js`, `src/export-json.iife.js`,
  `src/export-print.iife.js`, `src/multisport.iife.js`, `src/ui.iife.js`, `src/state.iife.js`,
  `index.html`, `styles.css`, `tests/unit/scoring.test.js`, `tests/unit/setsRanking.test.js`,
  `tests/helpers/loadApp.js`
- **Commit(s)** : branche `claude/intelligent-dijkstra-1e6wb9`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md — · claude.md ✅ · README ✅
- **Ajouté ensuite (même session)** : `npm run test:sets` (`tests/e2e/sets.e2e.js`, 10 étapes en
  vrai navigateur, stable sur 2 passages) ; récapitulatifs imprimés en mode sets (en-tête
  « Sets », mention du format) + tests Jest des feuilles.
- **Suite possible** : pas d'import CSV de scores (n'existait pas) ; feuilles Boccia/Pétanque
  indépendantes du format. Tranché par l'utilisateur : le BYE est modifiable, la fenêtre BYE
  propose les points des sets (11-0 par défaut, 11-5, ou Libre = sets gagnés sans points de jeu)
  via `buildSetScores()` (`scoring.iife.js`) ; forfaits et BYE générés automatiquement restent
  à 11-0, modifiables. Tests : `byeSetPoints.test.js`, étape 8 bis de `test:sets`.

### 2026-10-20 — « 📥 Importer ▾ » : menu déroulant

- Journées Matchs : Un championnat / Plusieurs journées / Ajouter à la suite. Journées Courses : les deux boutons « Importer » fusionnés (participants d'une autre journée / compétition JSON).
- Les choix ouvrent directement le sélecteur de fichiers : fenêtres `#importModal` et « Importer plusieurs journées » supprimées (doublon).
- `toggleImportMenu(day, bouton, 'championship'|'chrono')` dans `init.iife.js` (réutilise `toggleActionMenu`). Fichiers : `init.iife.js`, `ui.iife.js`, `index.html`, `multisport.iife.js`, `tests/e2e/screens.js`.

### 2026-10-13 — « ➕ Joueurs » : menu déroulant, menu générique

- **Contexte** : suite du menu « 🎯 Matchs ▾ » (PR #116), même demande pour « ➕ Joueurs ».
- **Fait** : code du menu rendu générique dans `init.iife.js` (`toggleActionMenu` / `closeActionMenu`, un seul menu ouvert à la fois, classe `.action-menu`). « ➕ Joueurs ▾ » (`toggleAddPlayerMenu`) : 👤 Un joueur / 📋 Plusieurs joueurs / 🏢 Gérer les clubs ouvrent la fenêtre sur la section choisie, 📥 D'une autre journée ouvre directement `showImportPlayersModal`. La fenêtre et son accordéon restent inchangés. Test renommé `actionMenus.test.js` ; écran `menu-ajout-joueurs` dans `screens.js`. test:a11y / darkmode (+ mobile) / contrast / touch à 0 défaut.
- **Fichiers/modules touchés** : `src/init.iife.js`, `src/ui.iife.js`, `index.html`, `styles.css`, `tests/unit/actionMenus.test.js`, `tests/e2e/screens.js`
- **Commit(s)** : voir branche `claude/youthful-wozniak-xe2vdr`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md — · claude.md —

### 2026-10-13 — « 🎯 Matchs » : menu déroulant au lieu d'une fenêtre

- **Contexte** : la fenêtre « Génération de Matchs » (4 grosses tuiles colorées) jugée lourde ; demande d'un menu déroulant plus sobre sous le bouton.
- **Fait** : `#matchGenerationModal` supprimé de `index.html` ; `showMatchGenerationModal(jour, bouton)` ouvre un menu (`role="menu"`, créé une fois dans `body`, positionné sous le bouton) — clavier (flèches, Échap → focus rendu), clic extérieur / second clic ferment. Bouton renommé « 🎯 Matchs ▾ » avec `aria-haspopup`/`aria-expanded` (index.html + gabarit `ui.iife.js`). Styles clair/sombre dans `styles.css`. Test `matchGenerationMenu.test.js` ; écran `menu-generation-matchs` dans `tests/e2e/screens.js`. test:a11y / darkmode / contrast / touch à 0 défaut.
- **Fichiers/modules touchés** : `src/init.iife.js`, `src/ui.iife.js`, `index.html`, `styles.css`, `tests/unit/matchGenerationMenu.test.js`, `tests/e2e/screens.js`
- **Commit(s)** : voir branche `claude/youthful-wozniak-xe2vdr`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md — · claude.md —

### 2026-10-13 — Barre « Mode » sobre

- **Contexte** : après le fond de page, la barre « 🎾 Mode : Matchs/Courses » en dégradé bleu (orange en Courses) restait trop voyante.
- **Fait** : barre gris clair `#f8f9fa`, bordure fine, texte foncé ; le type de journée reste repérable par un
  liseré gauche de 4 px (bleu `#09679e` Matchs, orange `#9c5003` Courses) que `handleDayTypeChange` /
  `initializeDayTypeSelectorForDay1` changent via `borderLeftColor` au lieu du fond. Liste déroulante bordée.
  Mode sombre pris en charge par `darkmode.iife.js` (vérifié par capture).
- **Fichiers/modules touchés** : `index.html`, `src/ui.iife.js`
- **Commit(s)** : voir branche `claude/dreamy-carson-cszy17`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md — · TODO.md — · claude.md —

### 2026-10-13 — Fond de page sobre (gris clair au lieu du dégradé bleu)

- **Contexte** : le dégradé bleu vif derrière l'application était jugé trop chargé.
- **Fait** : fond `body` en gris clair uni `#e9ecef` (ombre du panneau adoucie), même fond dans
  l'export HTML du classement général (`init.iife.js`) ; `theme-color` du téléphone aligné sur
  l'en-tête ardoise `#2c3e50`. Mode sombre inchangé.
- **Fichiers/modules touchés** : `styles.css`, `index.html`, `script.js`, `src/init.iife.js`,
  `tests/unit/darkModeThemeColor.test.js`
- **Commit(s)** : voir branche `claude/dreamy-carson-cszy17`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md — · TODO.md — · claude.md —

### 2026-10-13 — Badges terrains : plus de « Terrains 2-1 » avec moins de terrains que de divisions

- **Contexte** : 3 divisions sur 1 terrain → badges « Division 2: Terrains 2-1 », « Division 3: Terrains 3-1 ».
- **Fait** : `getCourtsForDivision` répartit les terrains sans jamais dépasser leur nombre : surplus aux
  premières divisions (4 terrains / 3 divisions → 1-2, 3, 4, la division 3 était « 5-4 » avant) ; moins
  de terrains que de divisions → partage à tour de rôle (1 terrain → tout le monde sur le terrain 1).
  Corrige aussi le nombre de terrains (`count` ≤ 0) utilisé par la génération par terrain.
- **Fichiers/modules touchés** : `src/config.iife.js`, `tests/unit/courtsForDivision.test.js`
- **Commit(s)** : voir branche `claude/dreamy-carson-cszy17`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md — (pas de changement d'API) · TODO.md — · claude.md —

### 2026-10-13 — Impeccable « polish » : finitions sans changer l'identité

- **Contexte** : passe `polish` demandée après les P1/P2 ; captures ordinateur + téléphone des
  écrans principaux pour juger du rendu réel.
- **Fait** : `.btn` sans `text-transform: uppercase` / `letter-spacing` (casse unifiée) ;
  `.app-search-toggle` sans le padding global des boutons (loupe centrée) ; en-tête plus compact
  et libellé de type de journée masqué sous 768 px ; dégradé de l'en-tête du classement
  Multisport porté par la rangée (`!important`, les gabarits posent un fond en ligne) ;
  38 dégradés à deux arrêts identiques (issus de `colorize`) remplacés par une couleur pleine ;
  dernier `opacity` sur texte (libellé de type de J1, `index.html`). Conservé volontairement :
  bordures latérales épaisses (état des séries, identité des panneaux), émojis, palette.
- **Fichiers/modules touchés** : `styles.css`, `index.html`, `src/*.iife.js` (dégradés)
- **Commit(s)** : voir branche `claude/upbeat-hopper-8x2hjp`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md — · TODO.md — · claude.md —

### 2026-10-13 — P2 de l'audit Impeccable : opacité, annonces, animations, alert()

- **Contexte** : P2 restants après le nouvel audit (12/20) et les libellés des champs.
- **Fait** : (1) `test:contrast` compte l'opacité du texte : 465 textes sous le seuil révélés
  (lignes atténuées par `opacity`, sous-titres blancs à 85-90 %) → opacités retirées ou
  remplacées (couleur, bordure en pointillés pour les BYE, liseré pour les journées forfait) :
  0 ; notifications incluses dans l'audit. (2) `announce()` + zones d'annonce permanentes ;
  toasts aux couleurs de la palette. (3) `prefers-reduced-motion` : CSS + défilements JS
  « smooth » neutralisés (`a11y.iife.js`). (4) `window.alert` remplacé par `appAlert`
  (fenêtre de l'app non bloquante) ; `confirm`/`prompt` volontairement natifs (38 appels dont
  la réponse est attendue de façon synchrone : les remplacer imposerait de réécrire chaque
  enchaînement).
- **Fichiers/modules touchés** : `src/notifications.iife.js`, `src/a11y.iife.js`, `styles.css`,
  `index.html`, `src/{chrono,matches,multisport,pools,ranking,ui}.iife.js` (opacités),
  `tests/e2e/contrast.e2e.js`, `tests/unit/notificationsLive.test.js` (nouveau),
  `tests/unit/a11yKeyboard.test.js`
- **Commit(s)** : voir branche `claude/upbeat-hopper-8x2hjp`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md — · claude.md —
- **Suite possible** : relancer `audit` ; `polish` (bordures latérales épaisses, dégradés
  devenus unis, cartes imbriquées).

### 2026-10-13 — Nouvel audit Impeccable (12/20) puis libellés des champs

- **Contexte** : audit relancé après les 3 P1 : 9/20 → 12/20 (accessibilité 2, perf 3, thème 2,
  téléphone 3, cohérence 2 ; détecteur 147 → 59 constats). Plus gros manque restant : 2 469 champs
  visibles sur 4 717 sans nom accessible (dont 2 214 cases de score, placeholder « 0 » seul).
- **Fait** : `a11y.iife.js` nomme les champs sans libellé à partir du contexte (voir AGENTS.md
  section 13 quinquies) ; `aria-label` explicite pour 2 champs que le contexte ne nomme pas
  (fusion de noms, dossard en édition) ; `npm run test:a11y` signale désormais tout champ sans
  nom : **2 469 → 0**.
- **Fichiers/modules touchés** : `src/a11y.iife.js`, `src/ranking.iife.js`, `src/multisport.iife.js`,
  `tests/unit/a11yKeyboard.test.js`, `tests/e2e/a11y.e2e.js`
- **Commit(s)** : voir branche `claude/upbeat-hopper-8x2hjp`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md — · claude.md —
- **Suite possible** : P2 de l'audit — textes blanc cassé à 90 % d'opacité à 4,3-4,4:1 (et
  `test:contrast` qui ignore l'opacité du texte), `alert`/`confirm` natifs, `prefers-reduced-motion`,
  notifications sans `aria-live` ; puis `polish`.

### 2026-10-13 — Impeccable P1 « adapt » : cibles tactiles et texte minimum (via APEX)

- **Contexte** : 3e et dernière correction P1 de l'audit Impeccable (cases de score 40×32,
  textes 10 px). Les audits mode sombre lancés après `colorize` avaient aussi relevé 7 défauts,
  corrigés ici d'abord.
- **Fait** : (1) mode sombre : `darkmode.iife.js` ignorait le texte inséré après coup dans un
  élément vide (libellé « - Journée N » de « Ajouter des joueurs ») → premier texte d'un élément
  désormais revu, une seule fois (le chrono change ses textes 10×/s) ; podium Multisport en blanc
  en mode sombre (cellules comprises). (2) nouvel audit `npm run test:touch` (téléphone, 48 écrans) :
  **3 968 → 0** défauts. Section « TACTILE » de `styles.css` (`pointer: coarse`) : cibles ≥ 24 px,
  cases de score 44 px / 16 px ; textes d'écran 10 px → 11 px (35 endroits, gabarits
  d'impression exclus).
- **Fichiers/modules touchés** : `styles.css`, `index.html`, `src/darkmode.iife.js`,
  `src/{chrono,init,matches,multisport,players,pools,ranking,ui}.iife.js` (tailles de texte),
  `tests/e2e/touch.e2e.js` (nouveau), `tests/unit/darkModeLateText.test.js` (nouveau),
  `package.json`, `.gitignore`
- **Commit(s)** : voir branche `claude/upbeat-hopper-8x2hjp`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ (Tests → Tactile) · TODO.md — · claude.md —
- **Suite possible** : les 3 P1 de l'audit Impeccable sont faits ; relancer `audit` pour la
  nouvelle note, puis P2 (`alert`/`confirm` natifs, `prefers-reduced-motion`) et `polish`.

### 2026-10-13 — Impeccable P1 « colorize » : contraste WCAG AA en mode clair (via APEX)

- **Contexte** : 2e correction P1 de l'audit Impeccable (texte blanc sur boutons/bandeaux à
  2,1-3,8:1, gris secondaire `#7f8c8d` à 3,5:1). Méthode APEX comme pour `harden`.
- **Fait** : nouvel audit navigateur `npm run test:contrast` (texte affiché vs fond réel, arrêt
  le plus défavorable des dégradés, 48 écrans) : **4 751 → 0** textes sous le seuil. Teintes
  remplacées partout par une version plus foncée de même ton (OKLCH, ≥ 5:1 avec le blanc ;
  ≥ 4,5:1 aussi sur les fonds clairs teintés pour les gris, verts, bleu principal, ocre,
  orange). Corrections de contexte : badge « Terminé », boutons `.remove-player` /
  `.edit-player` (voile noir au lieu de blanc), « × » des matchs (opacité 0,9), pastilles des
  bandeaux de poules, titre et « Total » du classement Multisport, podium en encre foncée
  (mode clair seulement), chiffres or/bronze. Palette en variables `:root` dans `styles.css`.
  Garde-fou `tests/unit/colorPalette.test.js` (anciennes teintes refusées).
- **Fichiers/modules touchés** : `styles.css`, `index.html`, 14 modules `src/*.iife.js`
  (couleurs seulement), `tests/e2e/contrast.e2e.js` (nouveau), `tests/unit/colorPalette.test.js`
  (nouveau), `tests/unit/manualResults.test.js` (vert attendu), `package.json`, `.gitignore`
- **Commit(s)** : voir branche `claude/upbeat-hopper-8x2hjp`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ (Tests → Couleurs et contraste) · TODO.md — · claude.md —
- **Suite possible** : dernier P1 `adapt` (cases de score 44 px, textes 10 px). Les dégradés
  bicolores sont devenus presque unis (les deux teintes convergent) : à reprendre dans
  `polish` si on veut garder un relief.

### 2026-10-13 — Audit Impeccable + P1 « harden » (clavier, fenêtres, focus) via APEX

- **Contexte** : audit du skill de design Impeccable (pbakaus/impeccable) sur l'app :
  9/20 (accessibilité 1, perf 3, thème 1, téléphone 2, cohérence 2). Correction des P1 une
  par une, menée avec la méthode APEX (Analyze → Plan → Execute → eXamine, Melvynx/aiblueprint).
  Première passe : `harden` (fenêtres et clavier).
- **Fait** : nouveau module `src/a11y.iife.js` (MutationObserver, aucun gabarit modifié) :
  toute fenêtre affichée (.modal ou calque fixe plein écran) → `role="dialog"`, `aria-modal`,
  titre, focus dedans, Tab piégé, Échap = son bouton ×/Fermer/Annuler (ou son fond cliquable),
  focus rendu à la fermeture ; `[onclick]` non natifs → `tabindex`, `role="button"`,
  Entrée/Espace. Gestionnaire Échap de `init.iife.js` retiré (remplacé). Contour
  `:focus-visible` et halo des champs renforcés (`styles.css`, `pools.iife.js`). Liste des
  écrans de l'audit mode sombre extraite dans `tests/e2e/screens.js`, réutilisée par le
  nouveau `npm run test:a11y` (32 fenêtres vérifiées, 0 défaut).
- **Fichiers/modules touchés** : `src/a11y.iife.js` (nouveau), `index.html`, `styles.css`,
  `src/init.iife.js`, `src/pools.iife.js`, `tests/unit/a11yKeyboard.test.js`,
  `tests/e2e/a11y.e2e.js`, `tests/e2e/screens.js`, `tests/e2e/darkmode.e2e.js`,
  `tests/helpers/loadApp.js`, `package.json`, `.gitignore`
- **Commit(s)** : voir branche `claude/upbeat-hopper-8x2hjp`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ (section 13 quinquies) · TODO.md — · claude.md ✅
- **Suite possible** : P1 restants de l'audit : `colorize` (variables de couleur, texte blanc
  à 4,5:1 sur les boutons/bandeaux, gris secondaire `#7f8c8d`) puis `adapt` (cases de score
  44 px, textes 10 px de la génération de matchs). Note : `modal-bye` n'ouvre parfois rien
  dans les audits navigateur (aucun joueur n'a besoin d'un BYE selon le tirage des matchs).

### 2026-10-12 — Nettoyage du dépôt public et anonymisation des données

- **Contexte** : le dépôt est mis en avant sur le portfolio de Romain ; les exports JSON
  contenaient de vrais noms de participants (natation, course, badminton).
- **Fait** : noms de personnes remplacés par des noms fictifs, mot par mot (clubs, nages,
  distances et temps conservés, donc les formats de lignes réels restent testés) ;
  `jsondetest/*.json` → `tests/fixtures/`, `json/` + `testjoueurs.txt` → `examples/`,
  scripts Python/Node de la racine et de `jsondetest/` → `scripts/` (chemins mis à jour) ;
  `.claude/settings.local.json` retiré du suivi. Les anciennes versions restent dans l'historique git.
- **Fichiers/modules touchés** : `tests/fixtures/`, `examples/`, `scripts/`, `tests/e2e/*.e2e.js`,
  `tests/unit/swimmingResultsIntegrity.test.js`, `AGENTS.md`, `claude.md`, `.gitignore`
- **Commit(s)** : branche `claude/repo-cleanup`
- **Doc à jour ?** : CHANGELOG ❌ (pas de changement fonctionnel) · AGENTS.md ✅ · TODO.md ❌ · claude.md ✅

### 2026-10-12 — Feuilles Boccia (avec noms et vierges) : textes agrandis

- **Contexte** : même demande des arbitres que pour la pétanque.
- **Fait** : `generateBocciaSheetHTML` et `generateBlankBocciaHTML` — titre 12→15 px, ligne
  journée 8→12 px (terrain en 16 px gras via `.match-court` sur les feuilles avec noms),
  identifiant 9→13 px, noms des joueurs 10→17 px, libellés 7-8→10-11 px, en-têtes du tableau
  et « Manche N » 8→10 px. Cases de score inchangées (la place suffisait). Aucune carte ne
  déborde (contrôle Chromium, noms longs), 1 page HTML = 1 feuille A4.
- **Fichiers/modules touchés** : `src/export-print.iife.js`
- **Commit(s)** : voir branche `claude/wonderful-euler-h2wktx`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ❌ (n/a) · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-10-12 — Feuilles pétanque : textes agrandis pour les arbitres

- **Contexte** : des arbitres trouvent titres, terrain et équipes trop petits.
- **Fait** : `generatePetanqueSheetHTML` — titre 11→15 px, ligne journée 8→12 px avec le
  terrain en 16 px gras (`.match-court`), identifiant du match 9→13 px, noms d'équipe 10→17 px,
  libellés 7-8→10-11 px. Cases de score : `aspect-ratio: 1` remplacé par une hauteur de 7 mm
  (cases moins hautes) pour garder la mise en page. Aucune carte ne déborde (contrôle Chromium
  avec des noms d'équipe longs), 1 page HTML = 1 feuille A4.
- **Fichiers/modules touchés** : `src/export-print.iife.js`
- **Commit(s)** : voir branche `claude/wonderful-euler-h2wktx`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ❌ (n/a) · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-10-12 — Feuilles Boccia vierges : un coin de page par tour (recto verso)

- **Contexte** : même disposition que les feuilles avec noms (PR #109), pour les feuilles
  Boccia vierges. Les récapitulatifs restent inchangés (demande explicite de l'utilisateur).
- **Fait** : chaque page porte un match de chaque tour, coin pré-imprimé « Tour N • Match N° k »
  (HG T1, HD T3, BG T2, BD T4). La question devient « Combien de matchs par tour ? » (= nombre
  de pages, 4 feuilles chacune) au lieu d'un nombre total de feuilles. `generateBlankBocciaHTML(numPages)`
  (signature changée, exposée pour les tests). Page ramenée à 190×276 mm, vérifié en PDF.
- **Fichiers/modules touchés** : `src/export-print.iife.js`, `tests/unit/tourCornerSheets.test.js`
- **Commit(s)** : voir branche `claude/wonderful-euler-h2wktx`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-10-12 — Feuilles de match classiques : 4 coins par page, un par tour (recto verso)

- **Contexte** : même demande que pétanque/Boccia/2 scores, pour « 📋 Feuilles de match ».
- **Fait** : `printMatchSheets` passe de 5 bandes empilées par page à une grille 2×2 via
  `buildTourCornerPages` (HG T1, HD T3, BG T2, BD T4, coin vide sinon ; poules dans l'ordre),
  division par division sur un recto. Page ramenée à 194×280 mm (marges 8 mm, le `padding`
  du `body` qui s'y ajoutait est retiré), vérifié en PDF. `groupMatchesIntoPages` (plus
  aucun appelant) supprimée.
- **Fichiers/modules touchés** : `src/export-print.iife.js`, `tests/unit/tourCornerSheets.test.js`
- **Commit(s)** : voir branche `claude/wonderful-euler-h2wktx`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-10-12 — Feuilles 2 scores : 4 coins par page, un par tour (recto verso)

- **Contexte** : même demande que pétanque/Boccia, pour les feuilles « 📝 2 scores ».
- **Fait** : `printSimpleScoreSheets` passe de 5 bandes empilées par page à une grille 2×2 :
  matchs à tours sur leur coin (HG T1, HD T3, BG T2, BD T4, coin vide sinon), division par
  division sur un recto. Poules et phases finales (ancienne et manuelle, dont le `tour` est
  un numéro/nom de manche) n'ont pas de coin réservé : remplissage dans l'ordre (marqueur
  interne `hasCornerTour`). `buildTourCornerPages` prend un 3e paramètre `getTour`. Page
  ramenée à 200×286 mm (zone imprimable, marges 5 mm), vérifié en PDF.
- **Fichiers/modules touchés** : `src/export-print.iife.js`, `tests/unit/tourCornerSheets.test.js`
- **Commit(s)** : voir branche `claude/wonderful-euler-h2wktx`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-10-12 — Feuilles Boccia : un coin de page par tour (recto verso)

- **Contexte** : même demande que pour la pétanque, appliquée aux feuilles Boccia.
- **Fait** : `buildPetanquePages` renommée `buildTourCornerPages(matches, pages)` (partagée) ;
  nouvelle `generateBocciaPages(dayData, dayNumber)` : coins HG T1 / HD T3 / BG T2 / BD T4,
  division par division, chaque division commençant sur un recto (page blanche ajoutée si la
  précédente a un nombre impair de pages). `reorganizeMatchesByTour` (seul appelant : Boccia)
  supprimée. Même correctif de taille de page que la pétanque (190×276 mm, vérifié en PDF).
- **Fichiers/modules touchés** : `src/export-print.iife.js`, `tests/unit/tourCornerSheets.test.js`
  (ex-`petanqueSheetLayout.test.js`)
- **Commit(s)** : voir branche `claude/wonderful-euler-h2wktx`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-10-12 — Feuilles pétanque : un coin de page par tour (recto verso)

- **Contexte** : demande utilisateur — imprimer les feuilles pétanque en recto verso puis
  découper la page en 4, avec le tour 3 au dos du tour 1 et le tour 4 au dos du tour 2.
- **Fait** : `buildPetanquePages(matches)` (nouvelle, exposée) remplace
  `reorganizeMatchesForPetanque` + `groupMatchesIntoPages` : chaque coin est réservé à un tour
  (HG = T1, HD = T3, BG = T2, BD = T4 ; tours 5-8 sur les mêmes coins, bloc démarrant sur un
  recto) ; un tour sans match laisse son coin **vide** (`.match-slot-empty`, sans cadre) au
  lieu de décaler les autres. Matchs sans tour (poules) : remplissage dans l'ordre. La page
  HTML faisait 210×297 mm dans une zone imprimable de 190×277 mm (marges 10 mm) : ramenée à
  190×276 mm, contrôlé par PDF Chromium (1 page HTML = 1 feuille, condition du recto verso).
- **Fichiers/modules touchés** : `src/export-print.iife.js`, `tests/unit/petanqueSheetLayout.test.js`
- **Commit(s)** : voir branche `claude/wonderful-euler-h2wktx`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)
- **Suite possible** : même logique pour les feuilles Boccia / simples si souhaité.

### 2026-10-09 — Renommer un joueur dans un match : « partout » ou « nouveau joueur »

- **Contexte** : bug rapporté — renommer un joueur dans un match ne proposait aucun choix.
- **Fait** : `editMatchPlayerName` ne changeait que ce match mais renommait le listing : les autres matchs
  gardaient l'ancien nom, ré-ajouté au listing au verrouillage (deux joueurs mélangés). La phase finale ne
  touchait pas le listing ; les poules (tableaux de noms) n'étaient jamais renommées (`pool.players`
  n'existe pas) ; un match de poule était retrouvé par position dans les matchs ordinaires d'abord.
  Nouveau cœur commun (matches) : fenêtre « ✏️ Renommer partout » / « ➕ Nouveau joueur » dès que
  l'ancien nom est un vrai joueur, `renamePlayerInMatch` (scope `all` : toute la division de la journée,
  phase finale comprise ; `single` : ce match + listing + poule), `editPoolMatchPlayerName` par id.
  Vérifié par vrais clics (choix, annulation, verrouillage) et en mode sombre.
- **Fichiers/modules touchés** : `src/matches.iife.js`, `src/pools.iife.js`, `tests/unit/renamePlayerInMatch.test.js`,
  `tests/e2e/darkmode.e2e.js`
- **Commit(s)** : voir branche `claude/affectionate-euler-418ejm`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)
- **Suite possible** : « Renommer partout » couvre la journée ; pour les autres journées, « Vérifier les
  noms » (classement général) fusionne les variantes.

### 2026-10-09 — Boutons en cascade dans les barres d'actions

- **Contexte** : n'afficher que les boutons qui ont un sens (pas 🎯 Matchs sans joueur, pas 🏁 Séries
  automatiques sans épreuve…).
- **Fait** : `dayActionFlags` / `dayActionAttrs` / `refreshDayActionButtons` (state, exposées) ; boutons
  marqués `data-day` + `data-needs` (index.html pour J1, gabarit ui, barre Courses multisport), masqués
  par `hidden`. Rafraîchi après chaque `saveToLocalStorage()`, au (dé)verrouillage des matchs et au
  démarrage (init). 🖨️ des journées Matchs laissé toujours visible (feuilles Boccia vierges). Vérifié par
  vrais clics de J1 vide jusqu'à une série créée en Courses.
- **Fichiers/modules touchés** : `src/state.iife.js`, `src/ui.iife.js`, `src/multisport.iife.js`,
  `src/init.iife.js`, `index.html`, `styles.css`, `tests/unit/dayActionButtons.test.js`
- **Commit(s)** : voir branche `claude/affectionate-euler-418ejm`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-10-09 — Bouton « ⚠️ Actions » renommé « 🔓 Modifier les matchs »

- **Contexte** : « Actions ON/OFF » ne disait pas ce que le bouton active.
- **Fait** : verrouillé « 🔓 Modifier les matchs » (gris), déverrouillé « 🔒 Verrouiller » (rouge), infobulle
  détaillant suppression / noms modifiables / forfaits, notification explicite. Libellé centralisé dans
  `forfaitToggleButtonState` (state, exposée) ; le gabarit des journées (ui) reflète l'état courant (une
  journée créée pendant le déverrouillage affichait « ⚠️ Actions »). Comportement inchangé.
- **Fichiers/modules touchés** : `src/state.iife.js`, `src/ui.iife.js`, `index.html`, `tests/unit/matchEditToggle.test.js`
- **Commit(s)** : voir branche `claude/affectionate-euler-418ejm`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-10-09 — Téléphone : plus de tableaux ni de contenus coupés

- **Contexte** : sur téléphone, des tableaux larges (séries, classements) avaient leurs dernières
  colonnes coupées.
- **Fait** : l'audit `--mobile` signale maintenant tout contenu qui dépasse de l'écran, avec l'élément
  responsable (26 défauts trouvés). Nouveau module `src/mobile.iife.js` : sur écran étroit, un tableau
  trop large reçoit `table-scroll-x` (défilement horizontal, sans étirer son parent). Rangée « Ajouter un
  participant » (multisport) en `flex-wrap`, `.divisions` en `minmax(0, 1fr)` sur téléphone (la J1 en
  poules débordait, et décalait la page en phase finale), manches de phase finale en
  `minmax(min(300px, 100%), 1fr)` (pools), en-tête des journées de la fiche joueur en `flex-wrap`
  (ranking). Audit téléphone et ordinateur : 0 défaut.
- **Fichiers/modules touchés** : `src/mobile.iife.js` (nouveau), `index.html`, `styles.css`,
  `src/multisport.iife.js`, `src/pools.iife.js`, `src/ranking.iife.js`, `tests/e2e/darkmode.e2e.js`,
  `tests/unit/mobileTables.test.js`, `tests/helpers/loadApp.js`
- **Commit(s)** : voir branche `claude/affectionate-euler-418ejm`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ✅ · CONTRIBUTING.md ✅

### 2026-10-09 — Import depuis une autre journée : divisions respectées

- **Contexte** : bug rapporté — « 📥 Reprendre d'une autre journée » importait bien les joueurs mais
  tous dans la même division.
- **Fait** : `importPlayersFromDay` (multisport) forçait `targetDivision = 1` pour Matchs → Matchs ;
  chaque joueur va maintenant dans sa division d'origine (club conservé). La détection des doublons
  regarde toutes les divisions de la journée cible (avant : D1 seule, d'où des doublons possibles),
  aussi pour Courses → Matchs (qui reste en D1, faute de division connue). Vérifié aussi par vrais clics
  (« ➕ Joueurs » → « 📥 Reprendre d'une autre journée »).
- **Fichiers/modules touchés** : `src/multisport.iife.js`, `tests/unit/importPlayersDivisions.test.js`
- **Commit(s)** : voir branche `claude/affectionate-euler-418ejm`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ❌ (n/a, aucune fonction exposée modifiée) · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-10-09 — Mode sombre vérifié sur téléphone

- **Contexte** : suite de la PR #104, vérifier le mode sombre sur mobile.
- **Fait** : `tests/e2e/darkmode.e2e.js --mobile` (`npm run test:darkmode:mobile`, 390×844 tactile) :
  les ~50 écrans passent sans défaut de couleur. Trouvé : les contrôles natifs (icône calendrier noire
  sur fond sombre, cases à cocher blanches, listes déroulantes du téléphone) restaient clairs →
  `color-scheme: dark` sur `body.dark-mode` (162 défauts → 0, nouveau contrôle « contrôle natif clair »
  dans l'audit) ; `<meta name="theme-color">` ajouté et accordé par `script.js` (barre d'adresse).
- **Fichiers/modules touchés** : `styles.css`, `index.html`, `script.js`, `tests/e2e/darkmode.e2e.js`,
  `tests/unit/darkModeThemeColor.test.js`, `package.json`, `.gitignore`
- **Commit(s)** : voir branche `claude/affectionate-euler-418ejm`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)
- **Suite possible** : sur téléphone, quelques tableaux larges débordent (classements, course live) —
  mise en page, identique en mode clair, hors périmètre.

### 2026-10-09 — Mode sombre : toutes les fenêtres, champs, boutons et classements lisibles

- **Contexte** : « le dark mode fonctionne pas top ». Un audit en vrai navigateur (nouveau
  `tests/e2e/darkmode.e2e.js`, ~50 écrans/fenêtres avec données réelles) relevait **~3 100 défauts** :
  panneaux blancs, textes foncés sur fond sombre, champs blancs. Cause : plusieurs centaines de
  couleurs inline claires dans les gabarits JS, hors de portée des règles `body.dark-mode`.
- **Fait** : nouveau module `src/darkmode.iife.js` (chargé avant init) : lit les couleurs calculées
  et pose `data-dm-bg` / `data-dm-fg` / `data-dm-bd`, traduits par `styles.css` (section « MODE SOMBRE
  AUTO ») ; MutationObserver sur chaque rendu, changement de `display` seul ignoré, transitions coupées
  pendant la mesure, style inline jamais modifié. Règles CSS ajoutées pour les survols clairs non
  détectables et le podium du classement Multisport (or/argent/bronze assombris). Audit : **0 défaut**.
  Au passage : `showAddPoolMatchModal` (« ➕ Match » d'une poule) levait une ReferenceError
  (`poolPlayers` inexistant) → `realPlayers`, test ajouté.
- **Fichiers/modules touchés** : `src/darkmode.iife.js` (nouveau), `styles.css`, `index.html`,
  `src/matches.iife.js`, `tests/e2e/darkmode.e2e.js` (nouveau, `npm run test:darkmode`),
  `tests/unit/darkModeAdapter.test.js`, `tests/unit/addPoolMatchModal.test.js`, `tests/helpers/loadApp.js`,
  `package.json`, `.gitignore`
- **Commit(s)** : voir branche `claude/affectionate-euler-418ejm`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ✅ · CONTRIBUTING.md ✅
- **Suite possible** : les fenêtres `window.open` (impression, second écran) restent claires
  volontairement ; un `:hover` clair ajouté dans une feuille de style demande sa règle sombre.

### 2026-10-02 — Boutons de copie rapide « 📋 J1, J2… » retirés (journées Matchs)

- **Contexte** : doublon de « 📥 Reprendre d'une autre journée » (fenêtre « ➕ Joueurs »), place dans la barre.
- **Fait** : span `#quick-copy-buttons-N` retiré du gabarit (`generateDayContentHTML`, ui) ;
  `generateQuickCopyButtons` et `quickCopyFromDay` supprimées (ui) avec leurs 5 appels (ui, init).
  Les boutons équivalents de l'écran Courses (`generateChronoQuickCopyButtons`, multisport) restent.
- **Fichiers/modules touchés** : `src/ui.iife.js`, `src/init.iife.js`, `tests/unit/addPlayerModalAccordion.test.js`
- **Commit(s)** : voir branche `claude/exciting-dirac-j151ws`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-10-02 — « 📥 Importer joueurs » déplacé dans la fenêtre « ➕ Joueurs »

- **Contexte** : faire de la place dans la barre d'actions des journées Matchs.
- **Fait** : bouton retiré de la barre de J1 (écrite en dur, `index.html`) et des journées générées
  (`generateDayContentHTML`, ui) ; 4e section `#apm-section-import` dans `#addPlayerModal`, dont le
  bouton appelle `importPlayersFromAddPlayerModal()` (players, exposée) : ferme la fenêtre puis
  ouvre `showImportPlayersModal(jour)` (multisport, inchangée). Le bouton « 📥 Importer participants »
  de l'écran Courses est inchangé.
- **Fichiers/modules touchés** : `index.html`, `src/ui.iife.js`, `src/players.iife.js`,
  `tests/unit/addPlayerModalAccordion.test.js`
- **Commit(s)** : voir branche `claude/exciting-dirac-j151ws`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-10-02 — Suppression d'une journée : renumérotation des suivantes

- **Contexte** : J1…J5, supprimer J2 et J3 laissait « J1, J4, J5 ».
- **Fait** : `renumberDaysAfterRemoval(removed)` (ui, exposée, sans DOM) supprime la journée et
  décale les suivantes : clés de `championship.days`, champs `dayNumber` internes
  (`renumberDayReferences`, export-json, désormais exposée), cache `raceData` (events/series,
  `currentDayNumber`, `_raceDayNumber`), `collapseState` (localStorage), séries ouvertes de
  l'accordéon (`shiftSerieDetailsAfterDayRemoval`, multisport), `currentDay`. `removeDay` retire
  les contenus concernés puis reconstruit onglets/contenus (`updateTabsDisplay`,
  `initializeAllDaysContent`) ; refus si une course tourne sur une journée ≥ supprimée ;
  confirmation qui annonce la renumérotation.
- **Fichiers/modules touchés** : `src/ui.iife.js`, `src/export-json.iife.js`, `src/multisport.iife.js`,
  `tests/unit/removeDayRenumber.test.js`
- **Commit(s)** : voir branche `claude/exciting-dirac-j151ws`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-10-02 — Accordéon « Ajouter des joueurs » fermé par défaut, plus de clubs prédéfinis

- **Contexte** : demande utilisateur — toutes les sections fermées à l'ouverture ; question « est-ce
  grave de n'avoir aucun club par défaut ? » → non : la liste ne sert qu'aux menus de suggestion,
  aucun calcul n'en dépend et le club est facultatif partout.
- **Fait** : `showAddPlayerModal` ferme toutes les `.apm-section` ; `DEFAULT_CLUBS = []` (clubs) et
  repli `[]` dans `generateClubOptionsForEdit` (players). Une liste `customClubsList` déjà en
  localStorage n'est pas touchée.
- **Bug corrigé dans la foulée** : un club créé via « + Ajouter un nouveau club… » en ajoutant un
  joueur était bien enregistré mais la fenêtre (restée ouverte) n'était pas rafraîchie.
  `addPlayerFromModal` ajoute le club seulement si le joueur est accepté, puis
  `refreshAddPlayerClubSelect(club)` (clubs, exposée) le sélectionne et masque le champ, et
  `renderAddPlayerClubsPanel()` met à jour la section 🏢.
- **Fichiers/modules touchés** : `src/players.iife.js`, `src/clubs.iife.js`, `tests/unit/addPlayerModalAccordion.test.js`
- **Commit(s)** : voir branche `claude/exciting-dirac-j151ws`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-10-02 — Fenêtre « ➕ Ajouter des joueurs » en accordéon

- **Contexte** : fenêtre jugée chargée pour un utilisateur non initié.
- **Fait** : `#addPlayerModal` (index.html) en 3 sections `.apm-section` (styles `apm-*` dans
  `styles.css`, mode sombre compris) ; `toggleAddPlayerSection(name, forceOpen)` (players) ouvre une
  section et ferme les autres, `showAddPlayerModal` rouvre toujours sur « 👤 Ajouter un joueur ».
  Gestion des clubs intégrée : `renderAddPlayerClubsPanel`, `addClubFromAddPlayerModal`,
  `removeClubFromAddPlayerModal(index)` (clubs ; boutons par index, un nom avec apostrophe ne casse
  plus l'onclick) et le sélecteur de club suit la liste. Ids des champs inchangés.
  `showClubManagementModal` n'a plus de bouton (fonction gardée, exposée).
- **Fichiers/modules touchés** : `index.html`, `styles.css`, `src/players.iife.js`, `src/clubs.iife.js`,
  `tests/unit/addPlayerModalAccordion.test.js`
- **Commit(s)** : voir branche `claude/exciting-dirac-j151ws`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-10-02 — Bouton « 🏁 Séries automatiques » retiré de l'écran Matchs

- **Contexte** : le bouton s'affichait aussi en mode championnat (Matchs), où il n'a pas de sens.
- **Fait** : retiré de la barre d'actions générée par `generateDayContentHTML` (`ui.iife.js`) ;
  celui de l'écran Courses (`renderChronoInterfaceForDay`, multisport) est inchangé.
- **Fichiers/modules touchés** : `src/ui.iife.js`, `tests/unit/autoSeriesButtonChronoOnly.test.js`
- **Commit(s)** : voir branche `claude/exciting-dirac-j151ws`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ❌ (aucune fonction exposée modifiée) · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-10-02 — Séries automatiques : un seul dossard par nageur

- **Contexte** : un nageur faisant deux nages recevait deux dossards (un par inscription).
- **Fait** : `generateSwimmingSeries` (chrono) attribue le dossard par nageur (clé nom + club
  normalisés) : dossard d'un participant conservé, sinon celui de la génération précédente
  (1re passe, s'il est libre), sinon nouveau numéro après le plus grand pris. Un nageur inscrit
  deux fois à la même épreuve reçoit deux dossards (le moteur de course identifie par dossard
  dans une série). Fiches « une par inscription » inchangées, avec le même numéro.
- **Fichiers/modules touchés** : `src/chrono.iife.js`, `tests/unit/swimmingImport.test.js`,
  `tests/e2e/natation.e2e.js` (contrôle sur les données réelles : 107 nageurs dont 42 multi-nages)
- **Commit(s)** : voir branche `claude/exciting-dirac-j151ws`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-10-02 — Accordéon des séries dans l'écran Courses

- **Contexte** : voir les participants de chaque série sans ouvrir de fenêtre, par série,
  par épreuve ou tout d'un coup (consultation seulement).
- **Fait** : `renderSerieCard` ajoute un en-tête cliquable (chevron) et un bloc
  `#serie-details-J-S` toujours rendu mais masqué (`renderSerieDetailsHTML`, rang/temps via
  `rankSerieResults`). Ouvrir/fermer ne change qu'un `display` (pas de re-rendu) ; état en
  mémoire (`openSerieDetails`, clé « jour-série ») relu à chaque rendu. Clic sur l'épreuve
  (`toggleEventSeriesDetails`) et bouton de la barre d'actions (`toggleAllSeriesDetails`).
- **Fichiers/modules touchés** : `src/multisport.iife.js`, `tests/unit/serieAccordion.test.js`
- **Commit(s)** : voir branche `claude/exciting-dirac-j151ws`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)

### 2026-10-02 — Bouton 🏆 de série fiabilisé, import multi-journées sur le moteur « à la suite »

- **Contexte** : « le petit bouton voir le classement de chaque série se trompe parfois » ;
  import multi-journées pouvant écraser une journée (fichier multi-journées + fichiers « J1 »).
- **Fait** : nouveau `rankSerieResults(serie)` (multisport) = seule règle de classement d'une
  série : DNS/DISQ exclus même avec ancienne ligne de résultat, une ligne par nom, distance
  puis temps, ex æquo au centième. Utilisé par `showSerieRanking` (fenêtre remplacée si déjà
  ouverte, Points seulement en Chrono pur hors natation, colonnes Club/Distance, DNS/DISQ en
  bas), par `getChronoResultsForDay` (points par série) et `calculateEventRankings`.
  `removeParticipantFromSerie` retire aussi la ligne de résultat. `importMultipleDayFiles` =
  `appendDaysToChampionship` sur un championnat vidé (restauré si rien d'importable) ; helpers
  communs `readJsonFiles`, `refreshAfterDaysImport`, `daysImportSummary` (non exposés).
- **Fichiers/modules touchés** : `src/multisport.iife.js`, `src/export-json.iife.js`,
  `tests/unit/serieRankingModal.test.js`, `tests/unit/importMultipleDays.test.js`
- **Commit(s)** : voir branche `claude/exciting-dirac-j151ws`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)
- **Tests** : `npm test` 332 ✅ · `npm run test:e2e` 0 problème

### 2026-10-02 — Import « ➕ Ajouter à la suite » (journées d'un autre projet)

- **Contexte** : une Journée 1 refaite par erreur dans un autre projet au lieu d'une Journée 2.
  L'import existant remplace tout ; l'import multi-fichiers renumérote mais remplace aussi.
- **Fait** : `appendDaysToChampionship(sources)` (cœur testable, sans fichiers) +
  `appendDaysFromFiles(event)` (lecture des fichiers, rafraîchissement UI) +
  `extractDaysFromImportData(data)` (tous les formats d'import → liste de journées). Numérotation
  après la dernière journée non vide (journées vides de fin réutilisées). Matchs : divisions
  augmentées si besoin (jamais réduites), structures complétées sur toutes les journées,
  `dayNumber` des matchs de poule renuméroté, `initializePoolSystem`. Courses : refus si une
  course tourne (`raceData.currentSerie`), séries `isRunning` du fichier mises en pause,
  `purgeRaceCacheForDay` sur le nouveau numéro. Avertissements : noms à variante de casse/accents,
  terrains différents, classement Multisport mixte. Clubs du fichier ajoutés à la liste.
- **Fichiers/modules touchés** : `src/export-json.iife.js`, `index.html`, `tests/unit/appendDays.test.js`
- **Commit(s)** : voir branche `claude/exciting-dirac-j151ws`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)
- **Suite possible** : `importMultipleDayFiles` (mode « remplacer ») garde les numéros d'origine
  des fichiers multi-journées et peut écraser une journée d'un autre fichier ; il pourrait
  réutiliser `appendDaysToChampionship` sur un championnat vidé.

### 2026-10-01 — Barre de recherche 🔍 dans la page (façon Ctrl+F)

- **Contexte** : demande d'une petite recherche intégrée pour retrouver vite un nom dans l'écran affiché.
- **Fait** : nouveau module `src/search.iife.js` + bouton 🔍 dans l'en-tête. Recherche limitée
  à ce qui est visible, insensible casse/accents, compteur « 2 / 4 », Entrée / Maj+Entrée / Échap.
  Surlignage par CSS Custom Highlight API (aucun `<mark>` injecté) + `MutationObserver` qui
  re-surligne après chaque re-rendu : aucune fonction d'affichage existante modifiée.
- **Fichiers/modules touchés** : `src/search.iife.js` (nouveau), `index.html`, `styles.css`,
  `tests/helpers/loadApp.js`, `tests/unit/appSearch.test.js`
- **Commit(s)** : voir branche `claude/clever-dijkstra-gsf1ab`
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ❌ (n/a) · claude.md ❌ (n/a)
- **Suite possible** : le texte des champs `<input>` (scores, noms en édition) n'est pas trouvé.

### 2026-09-28 (suite 13) — Participants disponibles : infos d'inscription sur la ligne, liste agrandissable

- **Contexte** : « quand j'ai ajouté des séries automatiques, ma liste de nageurs est
  modifiée : il ne reste que nom, prénom et club, alors qu'avant la liste comportait
  visuellement distance et temps ». Vérifié (150 lignes réelles) : voulu —
  `generateSwimmingSeries` remplace chaque ligne comprise par une fiche par inscription
  (nom, club, nouveau dossard ; ligne brute gardée dans `swimRaw` pour une régénération),
  les lignes non comprises ou sans épreuve restent brutes. Mais épreuve et temps
  d'engagement n'étaient plus visibles, les 42 nageurs inscrits dans deux épreuves avaient
  deux lignes identiques, et les lignes non placées étaient noyées. Choix de l'utilisateur :
  infos **sur la même ligne** (pas en dessous), et liste agrandissable à la souris.
- **Fait** :
  - `src/chrono.iife.js` : `generateSwimmingSeries` pose `swimEventId` et `seedTimeMs` sur
    chaque fiche ; `parseSwimmingEntry` exposée.
  - `src/multisport.iife.js` (`renderParticipantsSection`) : `participantEntryInfo` →
    « 🎯 épreuve · ⏱ engagement · Série N, couloir C » à droite de la ligne (série et
    couloir lus en direct par `buildParticipantPlacement` : par id, sinon épreuve + nom après
    un déplacement ; « ⚠️ hors série » sinon) ; nom avec info-bulle « Ligne d'origine » ;
    lignes non placées après une génération en tête, fond jaune, « ⚠️ non placée » + raison
    (ligne non comprise / aucune épreuve) ; liste `resize: vertical`, hauteur gardée en
    `localStorage` (`saveParticipantsListHeight`, au relâchement de la souris).
- **Tests** : nouveau `participantsListInfo.test.js` (9 tests, 8 échouaient avant) ; e2e
  natation étape 4b : 149 fiches avec leur ligne d'infos sur la même ligne, 1 non placée en
  tête, liste agrandie **à la souris** (200 → 400 px) et gardée après 🔄.
- **Vu, non traité** : une ligne sans distance collée via « ➕ Ajouter » est coupée à la
  virgule du temps (« … 01:02,00 » → club « 00 », `saveBulkParticipantsForDay`).
- **Fichiers touchés** : `src/chrono.iife.js`, `src/multisport.iife.js`,
  `tests/unit/participantsListInfo.test.js`, `tests/e2e/natation.e2e.js`, `CHANGELOG.md`,
  `MULTISPORT.md`, `AGENTS.md`, ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (nouvelle PR, la #94 étant mergée).
- **Doc à jour ?** : CHANGELOG ✅ · MULTISPORT.md ✅ · AGENTS.md ✅ · tests ✅

### 2026-09-28 (suite 12) — « 🏁 Séries automatiques » : la journée ouverte par défaut

- **Contexte** : « si je suis dans la J2 et que je clique sur ce bouton, c'est logique que
  je souhaite des séries dans cette journée précisément ».
- **Diagnostic** (`showSwimmingImportModal`, `src/chrono.iife.js`) : la source était triée
  par nombre de lignes lisibles, la journée ouverte ne servant qu'à départager (depuis la J2,
  la liste plus longue de la J1 passait devant) ; une journée ouverte sans épreuve prenait
  silencieusement pour destination la première journée Courses avec épreuves (risque de
  remplacer les séries de la J1 depuis la J2).
- **Fait** : destination = journée ouverte quand c'est une journée Courses (sans épreuve :
  `alert` « Créez d'abord une épreuve dans la Journée N », pas de fenêtre) ; depuis une
  journée Matchs (bouton de sa barre d'outils, `ui.iife.js`) : inchangé, première journée
  Courses avec épreuves. Source = la journée ouverte si sa liste a au moins une ligne
  comprise, sinon la plus lisible des autres, avec la ligne « La Journée N n'a pas de liste
  de participants reconnue : liste prise par défaut dans la Journée X » (`#swimSourceHint`).
- **Tests** : `autoSeries.test.js` + 4 (J2 avec sa liste → J2/J2 ; J2 sans liste → autre
  journée + explication, destination J2 ; bouton d'une journée Matchs → inchangé ; J2 sans
  épreuve → message, rien de généré dans la J1).
- **Fichiers touchés** : `src/chrono.iife.js`, `tests/unit/autoSeries.test.js`,
  `CHANGELOG.md`, `MULTISPORT.md`, ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (nouvelle PR, la #93 étant mergée).
- **Doc à jour ?** : CHANGELOG ✅ · MULTISPORT.md ✅ · AGENTS.md (pas de fonction exposée nouvelle) · tests ✅

### 2026-09-28 (suite 11) — Classement par épreuve : le club du participant de la série fait foi

- **Contexte** : export utilisateur (`competition-chrono-J1-…_6.json`, non versionné :
  données personnelles) — « Les Aquaphiles » renommé « Aquaphiles » et « IMPH APRIS »
  renommé « Apris » dans « Participants disponibles », mais les anciens noms restaient au
  classement général (tableau des clubs : « Les Aquaphiles » 52, « Aquaphiles » 19,
  « IMPH APRIS » 12).
- **Diagnostic** : liste et participants des séries corrects ; 13 `serie.results` de
  séries déjà nagées gardaient l'ancien club — trace de « 🏷️ Affecter aux cochés » avant
  la PR #92 (ou de l'ancienne version encore chargée dans le navigateur). Pas le stockage
  local : c'est dans les données de la compétition. `calculateEventRankings()` lisait
  `r.club || p.club` (résultat d'abord), alors que le classement général des courses
  (`getChronoResultsForDay`) lit déjà `p.club || result.club`.
- **Fait** (`src/multisport.iife.js`, une ligne) : `calculateEventRankings()` prend le club
  du participant de la série en priorité, le résultat en repli. Les données existantes
  s'affichent justes sans rien refaire.
- **Vérifié** : sur le fichier de l'utilisateur (simulation jsdom), 7 clubs, « Aquaphiles »
  3e (73), plus de « Les Aquaphiles » ni « IMPH APRIS ».
- **Tests** : `clubRanking.test.js` + 2 (club renommé après la course → club du
  participant, un seul club, bons points — échouait avant ; repli sur le résultat sans
  participant correspondant).
- **Fichiers touchés** : `src/multisport.iife.js`, `tests/unit/clubRanking.test.js`,
  `CHANGELOG.md`, `claude.md` (piège n° 15), ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (nouvelle PR, la #92 étant mergée).
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md (pas de fonction exposée nouvelle) · tests ✅

### 2026-09-28 (suite 10) — Changer un club depuis « Participants disponibles » : suivi partout

- **Contexte** : « j'ai mis à jour les clubs dans la liste des participants disponibles, ça
  impacte bien le reste dans l'app ? les séries, les classements ? »
- **Diagnostic** (simulation sur les 150 lignes réelles de `jsondetest/natation test 2.json`
  après « 🏁 Séries automatiques ») :
  - ✏️ sur un nageur inscrit dans une seule épreuve : OK partout ;
  - ✏️ sur un nageur inscrit dans plusieurs épreuves (42 dans les données de test : la liste
    a une ligne par inscription) : **refusé**, « Un participant porte déjà ce nom » ;
  - « 🏷️ Affecter aux cochés » : liste et séries mises à jour, mais pas `serie.results` →
    le classement par épreuve et le tableau des clubs gardaient **l'ancien club** pour les
    séries déjà nagées (le classement lit `r.club || p.club`) ; cache `raceData` non mis à
    jour (un club vidé revenait à la fin de la course suivante) ;
  - `applyParticipantRename` modifiait le cache de course de **toutes** les journées, où un
    même id peut désigner un autre nageur ; et un ✏️ de club réécrivait le dossard du
    nageur dans ses autres épreuves.
- **Fait** (`src/multisport.iife.js`) : helper `updateParticipantEverywhere(dayNumber,
  chronoData, match, changes)` — liste, séries (participants **et** résultats), cache de
  course de cette journée seulement (sauvegardé) ; `applyParticipantRename` passe par lui
  (id ou ancien nom) ; `nameTakenByOther` (doublon = nom d'un **autre** nageur) ;
  `editedChanges` (dossard propagé seulement s'il a changé). Utilisés par ✏️ de la liste
  (`saveParticipantInfo`), ✏️ d'une série (`saveSerieParticipant`), fenêtre 🏊
  (`saveLaneSwimmer`), 🏷️ (`assignClubToSelected`) et l'harmonisation des noms.
- **Tests** : nouveau `participantClubUpdate.test.js` (9 tests, 6 échouaient avant) ; e2e
  natation étape 9c : ✏️ club d'un nageur classé inscrit dans 2 épreuves → liste, séries,
  résultats, classement par épreuve et tableau des clubs à jour.
- **Hors périmètre** : une journée importée depuis une autre (J2 ← J1) garde ses copies.
- **Fichiers touchés** : `src/multisport.iife.js`, `tests/unit/participantClubUpdate.test.js`,
  `tests/e2e/natation.e2e.js`, `CHANGELOG.md`, `claude.md` (piège n° 15), ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (nouvelle PR, la #91 étant mergée).
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md (pas de fonction exposée nouvelle) · tests ✅

### 2026-09-28 (suite 9) — Épreuves « fun » hors classement des clubs

- **Contexte** : après la PR #90, « il y a certaines épreuves qui ne doivent pas entrer dans le
  classement, c'est des épreuves "fun" ». Choix de l'utilisateur : une case à cocher, à la
  création de l'épreuve et en édition ; les résultats restent affichés.
- **Fait** (`src/multisport.iife.js`) :
  - case « 🎉 Épreuve fun » dans `showAddEventModalForDay` (s'applique à toutes les lignes
    saisies, `addChronoEvent(..., fun)`) et dans `editEventForDay` / `saveEditedEvent`
    (coche / décoche) → champ `event.fun` (absent si non coché) ;
  - badge « 🎉 Fun » sur la carte de l'épreuve (`renderEventCard`) ;
  - `calculateEventRankings()` : `fun` sur chaque épreuve ; une épreuve fun garde rangs et
    temps mais aucun `clubPoints` / `clubRank` ;
  - `buildEventRankingsHTML()` : pas de colonne dans le tableau des clubs (qui disparaît si
    toutes les épreuves sont fun), tableau de l'épreuve sans colonne « Points », avec le
    badge et « 🎉 Épreuve fun — hors classement des clubs ».
- **Tests** : nouveau `funEvents.test.js` (8 tests, 7 échouaient avant) ; e2e natation,
  étape 9b : ✏️ cocher « Épreuve fun » sur 50m brasse → badge, résultats affichés sans
  Points, absente du classement des clubs ; décocher → elle revient.
- **Fichiers touchés** : `src/multisport.iife.js`, `src/ui.iife.js` (commentaire export
  JSON), `tests/unit/funEvents.test.js`, `tests/e2e/natation.e2e.js`, `CHANGELOG.md`,
  `MULTISPORT.md`, `AGENTS.md`, `claude.md`, ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (nouvelle PR, la #90 étant mergée).
- **Doc à jour ?** : CHANGELOG ✅ · MULTISPORT.md ✅ · AGENTS.md ✅ · tests ✅

### 2026-09-28 (suite 8) — Points par épreuve et classement des clubs

- **Contexte** : « il serait possible d'ajouter une colonne "point" dans le général ? cela
  pour générer un classement par club toutes épreuves. Un club marque une seule fois des
  points par épreuve (le meilleur positionné du club) ». Choix de l'utilisateur : barème
  25-19-17-15-12-10-8-6-4-2 ; les meilleurs de chaque club sont **reclassés entre clubs**
  (« le club B est deuxième meilleur classé par club donc il reçoit 19 ») ; un **tableau
  supplémentaire** Club · une colonne par épreuve · Total.
- **Fait** (`src/multisport.iife.js`) :
  - `calculateEventRankings()` ajoute à chaque classé `clubRank` / `clubPoints`
    (`assignEventClubPoints`) : premier classé de chaque club = son meilleur, rang parmi les
    clubs (ex æquo au centième → même rang), points `calculateMultisportPositionPoints`
    (0 au-delà du 10e club) ; les autres nageurs du club et les sans-club → `null`. Clubs
    regroupés sans tenir compte des majuscules/espaces.
  - `calculateClubEventRanking(events)` (exposée) : par club, points de chaque épreuve
    (`null` si absent), total ; tri total ↓, puis nombre de 25 points, puis nom ; même rang
    si total et nombre de 25 égaux.
  - `buildEventRankingsHTML()` : tableau « 🏆 Classement des clubs (toutes épreuves) » en
    tête (Rang · Club · une colonne par épreuve, « (Jn) » si plusieurs journées · Total) +
    colonne **Points** dans chaque tableau d'épreuve (« – » pour un nageur déjà compté ou
    sans club). Vaut pour l'onglet, l'impression/export HTML et le second écran 📺.
  - `src/ui.iife.js` : l'export JSON par épreuve joint `clubs`.
- **Tests** : nouveau `clubRanking.test.js` (8 tests : cas de l'utilisateur, sans club,
  ex æquo, 11e club, casse/espaces, tableau des clubs, départage, HTML, export JSON) ;
  `eventRanking.test.js` compte désormais 2 tableaux d'épreuve + 1 tableau des clubs ; e2e
  natation : le tableau des clubs s'affiche, chaque total = somme de ses colonnes, tri par
  total, un club marque au plus une fois par épreuve.
- **Fichiers touchés** : `src/multisport.iife.js`, `src/ui.iife.js`,
  `tests/unit/clubRanking.test.js`, `tests/unit/eventRanking.test.js`,
  `tests/e2e/natation.e2e.js`, `CHANGELOG.md`, `MULTISPORT.md`, `AGENTS.md`, `claude.md`,
  ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (nouvelle PR, la #89 étant mergée).
- **Doc à jour ?** : CHANGELOG ✅ · MULTISPORT.md ✅ · AGENTS.md ✅ · tests ✅

### 2026-09-28 (suite 7) — Série terminée avec des DNS / DISQ

- **Contexte** : retour de l'utilisateur après la PR #88 : « si je mets un DNS ou un DISQ cela
  ne termine pas la série, si je mets des temps à tout le monde par contre la série se
  termine bien ».
- **Diagnostic** : la carte de série (`renderSerieCard`) comptait `serie.results` contre le
  nombre de participants : un DNS/DISQ n'a pas de ligne de résultats → « 4/5 résultats »,
  bordure bleue, jamais « terminée » à l'écran (même quand `serie.status` valait
  `completed`). Et `saveSerieResults` ne marquait pas terminée une série où tout le monde
  est DNS/DISQ.
- **Fait** (`src/multisport.iife.js`) : `serieProgress(serie)` — un participant est « réglé »
  s'il est arrivé, a une ligne de résultats, ou est DNS/DISQ ; la carte affiche
  « ✅ 5/5 résultats (dont 1 DNS, 1 DISQ) » en vert quand tout est réglé (ou série
  `completed`) ; la saisie manuelle marque la série terminée selon la même règle.
- **Tests** : `manualResults.test.js` passe à 15 (temps + DNS + DISQ → terminée, carte verte
  « 5/5 » ; tout le monde DNS/DISQ → terminée ; incomplète → « 4/5 », bleue ; les 3
  échouaient avant).
- **Fichiers touchés** : `src/multisport.iife.js`, `tests/unit/manualResults.test.js`,
  `CHANGELOG.md`, ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (nouvelle PR, la #88 étant mergée).
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md (pas de fonction exposée nouvelle) · tests ✅

### 2026-09-28 (suite 6) — Saisie manuelle des résultats (⏱️) : ordre des couloirs, DNS/DISQ, fiabilité

- **Contexte** : « tu vois le bouton "saisie manuelle des résultats" ? vérifie la manière dont
  il récolte ses données ». Problème vécu : « je les vois dans un mauvais ordre, il faudrait
  une colonne couloir dans ce modal pour les avoir dans le bon ordre ». Proposition de
  l'utilisateur retenue : « écrire DNS ou DISQ dans ce champ ».
- **Diagnostic** (`enterSerieResults` → `renderResultsForm` → `saveSerieResults` →
  `recordChronoResult`) : ordre de la série + dossard seul ; champs identifiés par le seul
  dossard ; **TypeError** sur une série générée (pas de `serie.results`) ; seul
  `totalTime` écrit (statut « prêt » → feuille imprimée « - », `getSerieRanking` distance 0) ;
  DNS/DISQ avec champ, ancien temps ré-enregistré ; champ vidé ignoré ; saisie illisible
  ignorée en silence (`1'02"35` → 1 s, `1:02:35` → 1 min 02) ; cache `raceData` repris à la
  réouverture puis « Terminer » réécrivait les résultats.
- **Fait** (`src/multisport.iife.js`) : colonne Couloir + tri par couloir en mode couloirs
  (`ensureSerieLanes` avant affichage), champs `result-time-<jour>-<série>-<id>` avec
  `data-initial`, Entrée → ligne suivante (`manualResultNext`, exposée) ; `parseManualResult`
  (vide / DNS / DISQ-DSQ-DQ / temps / illisible) et `parseTimeInput` réécrit (1'02"35,
  h:mm:ss, validation stricte, exposé) ; `applyManualResult` : temps = arrivée complète
  (`finished`, `finishTime`, `totalTime`, distance, ligne de résultats avec club/catégorie),
  DNS/DISQ = statut + retiré des résultats, vide = retour « prêt » ; champs inchangés non
  réécrits (précision du chrono) sauf ancien temps « à moitié » ; saisie illisible → rien
  d'enregistré, champ en rouge ; statut de série recalculé ; `dropSerieFromRaceCache` retire
  l'entrée de la série du cache (réouverture = série de la journée via `toRaceParticipant`) ;
  saisie refusée pendant que la course de la série tourne (`isSerieRaceRunning`) ;
  `recordChronoResult` crée `serie.results` s'il manque.
- **Tests** : `manualResults.test.js` (12 ; 11 échouaient avant, dont le TypeError).
  `npm test` : 256/256. `npm run test:e2e` : étape 12b (⏱️ sur une série générée : colonne
  Couloir dans l'ordre du bassin, 4 temps + DNS, série terminée) : 0 problème.
- **Fichiers touchés** : `src/multisport.iife.js`, `tests/unit/manualResults.test.js`,
  `tests/e2e/natation.e2e.js`, `MULTISPORT.md`, `AGENTS.md`, `claude.md`, `CHANGELOG.md`,
  ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (nouvelle PR, la #87 étant mergée).
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · MULTISPORT.md ✅ · claude.md ✅ · tests ✅

### 2026-09-28 (suite 5) — Séries automatiques : relais (4x400m, 4x400m mixte, 4x50m libre)

- **Contexte** : question de l'utilisateur : « 4x400m et 4x400m mixte ça passerait ? ».
  Sonde : non — « 4x400m » n'était pas lu (`\b` entre « x » et « 400 » : pas de distance),
  les lignes étaient ignorées, une épreuve « 4x400m » (distance lue 400) rendait le 400m
  individuel ambigu, et « 4x400m mixte » passait par hasard avec un nom pollué
  (« Rfc Namur 4x »).
- **Fait** (`src/chrono.iife.js`) : `parseRelay` (« 4x400m », « 4 x 100 m », « 4×50m » →
  clé `4x400`, distance totale 1600) utilisé par `parseSwimmingEntry` (champ `relay`, zone
  retirée du nom), `deriveSwimmingEventInfo` (épreuve : `relay`, distance totale), le mode
  colonnes (`buildSwimmingEntryFromColumns`, `applySwimmingDefaultEvent`) ;
  `matchEntryToEvent` exige la même clé de relais (distance seule, distance + nage, repli
  historique) ; « x » ajouté aux mots vides des noms d'épreuve ; libellés d'aperçu/alerte
  via `entryEventLabel`. `raceType` reste « individuel » (le type « relay » de l'app est le
  relais à durée limitée). `multisport.iife.js` : la fenêtre ➕ Série lit la distance du nom
  de l'épreuve même hors natation (« 4x100m » → 400, « 200m » → 200).
- **Tests** : `autoSeries.test.js` passe à 13 (4x400m + 4x400m mixte + 400m le même jour,
  4x50m libre + 50m libre, ➕ Série sur un relais ; 3 échouaient avant). `npm test` :
  244/244. `npm run test:e2e` : mêmes résultats sur les 150 lignes réelles (149 lues,
  33 séries) : 0 problème.
- **Fichiers touchés** : `src/chrono.iife.js`, `src/multisport.iife.js`,
  `tests/unit/autoSeries.test.js`, `MULTISPORT.md`, `CHANGELOG.md`, ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (nouvelle PR, la #86 étant mergée).
- **Doc à jour ?** : CHANGELOG ✅ · MULTISPORT.md ✅ · AGENTS.md (pas de fonction exposée
  nouvelle) · tests ✅

### 2026-09-28 (suite 4) — Séries automatiques : athlétisme sans ses deux limites

- **Contexte** : « Oui corrige les deux limites puis merge » (limites notées en suite 3).
  Remarque de l'utilisateur : « c'est bizarre la limite car ça fonctionnait bien avant avec
  20m libre et 20m brasse » → exact : la **nage** écrite sur la ligne départage déjà ; la
  limite ne touchait que les lignes **sans nage** (athlétisme). Cas ajouté aux tests.
- **Fait** :
  - `chrono.iife.js` / `matchEntryToEvent` : ligne sans nage et plusieurs épreuves à la même
    distance → l'épreuve dont tous les mots (hors distance, mots vides, sans accents :
    `eventQualifierWords`) sont sur la ligne, la plus précise l'emporte ; sinon l'unique
    épreuve sans précision ; sinon non placée. Les mots de l'épreuve sont retirés du nom
    (`stripEventWordsFromName` : « Emma Roux Haies » → « Emma Roux »). Natation : « 50m » sans
    nage entre 50m libre et 50m dos reste ambigu (inchangé).
  - `generateSwimmingSeries` : `sportType` = celui de l'épreuve, sinon `swimming` si l'épreuve
    ou ses lignes donnent une nage, sinon `running` (toujours `laneMode`). Le classement par
    épreuve (`isSwimmingOnlyCompetition`, qui accepte déjà `laneMode`) s'applique donc aussi
    à l'athlétisme.
  - `multisport.iife.js` : `eventRankingTitle()` (exposée) → « 🏊 Résultats natation par
    épreuve » si toutes les séries sont de la natation, sinon « 🏁 Résultats par épreuve » ;
    utilisée par l'onglet et la fenêtre de classement (`ui.iife.js`).
- **Tests** : `autoSeries.test.js` passe à 10 (100m / 100m haies, Benjamins / Minimes,
  20m libre / 20m brasse, 50m sans nage ambigu, type de sport, titre, ➕ Série sur une épreuve
  d'athlétisme ; 5 échouaient avant). `npm test` : 241/241. `npm run test:e2e` : 0 problème.
- **Fichiers touchés** : `src/chrono.iife.js`, `src/multisport.iife.js`, `src/ui.iife.js`,
  `tests/unit/autoSeries.test.js`, `MULTISPORT.md`, `AGENTS.md`, `CHANGELOG.md`, ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (PR #86).
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · MULTISPORT.md ✅ · tests ✅

### 2026-09-28 (suite 3) — « Séries natation » renommé « Séries automatiques »

- **Contexte** : demande utilisateur : « la modal série natation, ça peut également servir
  pour des séries d'athlétisme il me semble, on pourrait juste l'appeler séries
  automatiques ? »
- **Vérifié avant de renommer** (sonde jsdom avec 100m, 200m, 100m haies, 400m) : le
  générateur marche pour l'athlétisme quand la distance est **unique** dans la journée (200m,
  400m → séries par couloirs triées au temps). Limites : (1) « 100m » et « 100m haies » ont la
  même distance → une ligne « Nom 100m 12.45 » n'est placée nulle part (ambigu, même règle
  que « 50m » sans nage en natation) ; (2) les séries générées portent `sportType:
  'swimming'` → classement par épreuve titré « Résultats natation » ; (3) un nom contenant un
  mot de nage près de la distance (« Dos Santos ») peut être pris pour une nage (préexistant).
  Non modifié ici : proposé à l'utilisateur.
- **Fait** : libellés visibles uniquement (fonctions internes `generateSwimmingSeries`,
  `showSwimmingImportModal`… inchangées) — bouton « 🏁 Séries automatiques » (journée Courses
  `multisport.iife.js` et barre d'une journée Matchs `ui.iife.js`, avec info-bulle), titre de
  la fenêtre, « Participants par série », « 🏁 Générer les séries », aperçu / notification /
  alertes en « participants », exemple d'athlétisme dans l'aide ; case « Mode couloirs (un
  bouton d'arrêt par couloir) » de la fenêtre ➕ Série ; « déjà nagée(s) » → « déjà
  disputée(s) » dans l'avertissement et les messages de déplacement.
- **Tests** : `autoSeries.test.js` (3 : libellés, fenêtre, athlétisme 200m/400m ; les 3
  échouaient avant). `npm test` : 234/234. `npm run test:e2e` (libellés mis à jour) : 0
  problème.
- **Fichiers touchés** : `src/chrono.iife.js`, `src/multisport.iife.js`, `src/ui.iife.js`,
  `tests/unit/autoSeries.test.js`, `tests/e2e/natation.e2e.js`, `MULTISPORT.md`,
  `claude.md`, `CHANGELOG.md`, ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (ajouté à la PR #86, pas encore
  mergée).
- **Doc à jour ?** : CHANGELOG ✅ · MULTISPORT.md ✅ · claude.md ✅ · AGENTS.md (pas de
  changement d'API) · tests ✅
- **Suite possible** : épreuves de même distance départagées par les mots du nom (« haies ») ;
  type de sport déduit de l'épreuve (athlétisme ≠ natation) avec un titre de classement
  neutre.

### 2026-09-28 (suite 2) — Épreuves en masse (une par ligne)

- **Contexte** : demande utilisateur : « ça serait bien de pouvoir ajouter des épreuves en
  masse également, une épreuve par ligne au lieu d'une épreuve à la fois. Insère ça dans le
  modal existant. »
- **Fait** (`src/multisport.iife.js`) : dans `showAddEventModalForDay`, le champ
  `#eventName-N` devient un `<textarea>` (même id, « une épreuve par ligne », Ctrl+Entrée
  valide) ; `saveEventForDay` crée une épreuve par ligne via `addChronoEvent` (même date),
  ignore lignes vides et puces (`-`, `•`, `*`) et ne recrée pas une épreuve déjà présente
  (dans la liste ou la journée, sans tenir compte des majuscules). Messages : « Épreuve
  créée ! » (une seule, comme avant), « 3 épreuves créées (2 déjà existantes, ignorées) »,
  « … existe déjà » (rien de créé, fenêtre laissée ouverte).
- **Tests** : `bulkEvents.test.js` (6 ; 4 échouaient avant, les 2 autres gardent le
  comportement à une ligne / champ vide). `npm test` : 231/231. `npm run test:e2e` : l'étape 3
  crée désormais les 8 épreuves en un seul collage : 0 problème.
- **Fichiers touchés** : `src/multisport.iife.js`, `tests/unit/bulkEvents.test.js`,
  `tests/e2e/natation.e2e.js`, `AGENTS.md`, `MULTISPORT.md`, `CHANGELOG.md`, ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (ajouté à la PR #86, pas encore
  mergée).
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · MULTISPORT.md ✅ · tests ✅

### 2026-09-28 (suite) — « + » des Participants disponibles vers les séries générées

- **Contexte** : signalé par l'utilisateur : « le bouton "+" sur la ligne du participant dans
  "participants disponibles" est lié aux séries créées manuellement […] je ne sais pas ajouter
  à des séries qui ont été créées via le bouton "série natation" ; vérifie si c'est possible
  de les ajouter aussi sans tout casser ». Choix validé : un nageur déjà dans une autre série
  de la même épreuve est **déplacé** (confirmation), refusé s'il y a déjà nagé.
- **Diagnostic** : `showAddToSerieModal` et `showBulkAddToSerieModal` ne listaient que
  `chronoData.series` (séries « à plat »), et `renderParticipantsSection` ne comptait qu'elles
  (« Créez une série » après une génération). Piège : `addChronoParticipant` donnait
  `bib = nombre de participants + 1`, déjà pris dans une série générée (dossards continus :
  Série 2 = 6..10 → nouveau dossard 6), or le dossard est la clé des actions de course.
- **Fait** (`src/multisport.iife.js`) : `getDaySeriesByEvent` (exposée ; séries par épreuve
  via `getEventSeries`, puis séries sans épreuve) ; `renderSeriePickerHTML` partagé par les
  deux fenêtres (titre par épreuve, nombre, « ✅ terminée », « → couloir N » via
  `nextFreeLane`, « ⚠️ déjà en Série X : sera déplacé ici », `data-serie-id`) ;
  `placeParticipantInSerie` (ajout ou déplacement, dossard du nageur s'il est libre dans la
  série) ; `nextFreeBib` (plus grand dossard + 1) comme repli d'`addChronoParticipant` ;
  `addExistingParticipantToSerie` : refus si déjà dans la série, confirmation de
  déplacement, refus si déjà nagé (arrivé, DISQ, tours ou résultat ; DNS déplaçable) ;
  `bulkAddParticipantsToSerie` : une seule confirmation listant les déplacés, compte-rendu
  ajoutés / déplacés / déjà présents / non déplacés.
- **Tests** : `addToGeneratedSerie.test.js` (15 ; 14 échouaient avant). `npm test` :
  225/225. `npm run test:e2e` : nouvelle étape 12 (retardataire ajouté via « + » à une série
  générée : couloir et dossard uniques, bouton d'arrêt ; déplacement d'un nageur de Série 3
  vers Série 7) : 0 problème.
- **Fichiers touchés** : `src/multisport.iife.js`, `tests/unit/addToGeneratedSerie.test.js`,
  `tests/e2e/natation.e2e.js`, `AGENTS.md`, `MULTISPORT.md`, `CHANGELOG.md`, ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (nouvelle PR, la #85 étant mergée).
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · MULTISPORT.md ✅ · claude.md (piège n°14
  déjà général : toujours `getEventSeries`) · tests ✅

### 2026-09-28 — Séries natation : ajouter / modifier sur place sans risque

- **Contexte** : cas vécu par l'utilisateur en compétition. Séries générées par « 🏊 Séries
  natation », puis, sur place, une série ajoutée avec le bouton du haut « 🏃 Série » ; il n'a
  pas osé recliquer « Séries natation » de peur de tout refaire. Demande : « un bouton à
  chaque épreuve pour ajouter une série directement à cette épreuve », vérifier l'utilité du
  bouton du haut, et « réfléchis à ce cas de figure car c'est toujours pratique d'ajouter ou
  modifier des séries natation sur place ».
- **Diagnostic** : (1) « 🏃 Série » (haut) créait une série sans épreuve — sa fenêtre n'a
  pas de choix d'épreuve — donc ni imprimée ni classée par épreuve ; (2) le « + Série » de
  l'épreuve existait (gris, en bas de carte) mais `renderEventCard` n'affichait que
  `event.series` s'il n'était pas vide, alors que `addChronoSerie` range la série « à plat »
  → série ajoutée à une épreuve générée **invisible** ; (3) fenêtre toujours « Course à pied,
  1000 m, sans couloirs » ; (4) régénérer « Séries natation » efface toutes les séries des
  épreuves, même nagées, **sans confirmation** ; (5) aucun moyen de supprimer une série.
- **Fait** :
  - `multisport.iife.js` : bouton « ➕ Série » vert dans l'en-tête de `renderEventCard`
    (ancien « + Série » du bas retiré), séries via `getEventSeries` ; nouvelle
    `getSerieDefaultsForEvent` (réglages de la dernière série de l'épreuve, sinon déduits
    du nom via `deriveSwimmingEventInfo` : natation seulement si nage ET distance) +
    `showAddSerieModalForDayAndEvent` pré-remplie (titre = nom de l'épreuve, « Série N+1 ») ;
    bouton « 🏃 Série » retiré de la barre ; `attachSerieToEvent` (sélecteur « 📎 Rattacher à
    une épreuve… » sur les séries indépendantes) ; `deleteSerieForDay` (🗑️ sur chaque carte
    de série, confirmation avec nombre de temps perdus, refus pendant la course) ;
    `deleteEventForDay` compte les séries imbriquées.
  - `chrono.iife.js` : `existingSwimmingSeriesWarning` → encadré dans la fenêtre « Séries
    natation » (mis à jour au changement de journée cible) + `confirm()` au clic « Générer » ;
    la régénération retire aussi les séries « à plat » des épreuves régénérées (cohérent avec
    le message) ; `deriveSwimmingEventInfo` exposée sur `window`.
- **Tests** : `addSerieOnSite.test.js` (18 ; 16 échouaient avant le correctif). `npm test` :
  210/210. `npm run test:e2e` : nouvelle étape 11 (➕ Série sur place dans « 50m brasse » →
  fenêtre pré-remplie → série visible → 🏊 couloirs 3-4 → boutons d'arrêt = couloirs choisis
  → course → avertissement de « Séries natation » → Annuler) ; la feuille imprimée couvre 34
  séries : 0 problème.
- **Fichiers touchés** : `src/multisport.iife.js`, `src/chrono.iife.js`,
  `tests/unit/addSerieOnSite.test.js`, `tests/e2e/natation.e2e.js`, `MULTISPORT.md`,
  `AGENTS.md`, `claude.md`, `CHANGELOG.md`, ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (nouvelle PR, la #84 étant mergée).
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · MULTISPORT.md ✅ · claude.md ✅ · tests ✅
- **Suite possible** : déplacer un nageur d'une série à une autre en un geste (aujourd'hui :
  🏊 dans les deux séries) ; renommer une série.

### 2026-09-24 (suite 5) — Couloirs sans ambiguïté (écran de course, boutons, feuille imprimée)

- **Contexte** : signalé par l'utilisateur. « Les boutons du mode couloir affichent le numéro
  du couloir en petit ; le grand chiffre au-dessus n'est pas juste : le bouton 1 pour le
  nageur qui est au couloir 5, et 5 sur ce même bouton. » Puis, après échange : « je ne
  comprends pas d'où vient le grand chiffre, le but est qu'il soit le couloir, mais il n'est
  pas cohérent avec l'attribution du bouton "Séries natation" et les éditions effectuées. Je
  veux que les données couloir soient ajoutées à la feuille PDF et soient les mêmes que les
  boutons d'arrêt des couloirs pour éviter la mauvaise manip. »
- **Diagnostic** : le grand chiffre EST le couloir enregistré (celui qui pilote le
  chronométrage) ; le petit est le **dossard**. À la génération natation, les dossards suivent
  l'ordre des temps (1..5) et les couloirs « le plus rapide au centre » (3, 4, 2, 5, 1) : le
  5e a le dossard 5 au couloir 1. Le tableau affiché avant le départ ne montrait que le dossard
  (« #5 ») sans couloir, donc « 5 » était pris pour le couloir. Risque réel : un nageur placé
  au couloir 5 alors que l'app l'attend au couloir 1 → temps attribués au mauvais nageur.
- **Fait** (`src/chrono.iife.js`) :
  1. `laneButtonInnerHTML()` (rendu initial + après arrivée) : légende « Couloir », grand
     numéro, nom (`.lane-name`), sans dossard.
  2. Tableau de course en mode couloirs : 1re colonne « Couloir » au lieu de « Dossard »
     (`raceIdCellContent`, même nombre de cellules, car l'édition inline cible `cells[3..8]`),
     lignes triées par couloir.
  3. Second écran 🖥️ Afficher (course) : Couloir au lieu du dossard.
  4. « 🖨️ Imprimer séries » : colonne Couloir ; feuille de départ triée par couloir, Pos. « - »
     et pas de couleurs de médaille tant que personne n'est arrivé ; en-tête d'épreuve sans
     « Distance: undefinedm | Type: undefined » (distance lue sur les séries).
  5. **Feuille = boutons** : `ensureSerieLanes(serie)` (`multisport.iife.js`, à côté de
     `nextFreeLane`) complète les couloirs manquants (séries antérieures à l'attribution
     automatique) et est appelée **au départ de la course** (`startChronoRaceForDay`,
     `ui.iife.js`, remplace le bloc inline) **et à l'impression** ; l'attribution est
     enregistrée dans la journée. Avant, une telle série sortait sans couloir sur la feuille et
     recevait ses couloirs seulement au départ.
  6. La feuille imprimait uniquement les séries imbriquées (`event.series`, génération
     natation) : une série créée via ➕ Série (rangée « à plat » dans `chronoData.series`)
     sortait « Aucune série ». Elle lit désormais `getEventSeries()` (exposée sur `window`).
     Club : celui de la série d'abord (le cache `raceData` peut porter le même id pour un
     nageur d'une autre journée).
- **Tests** : `laneNumbersUnambiguous.test.js` (11, avec le cas exact de l'utilisateur :
  dossard 5 / couloir 1 ; série ancienne sans couloir → feuille = boutons ; série ➕ imprimée ;
  les 2 derniers échouent sans le correctif). `swimmingLanesAtRaceStart.test.js` lit le nom via
  `.lane-name` au lieu d'une position d'élément. `npm test` : 192/192. `npm run test:e2e`
  étendu (colonne Couloir avant départ, boutons, feuille imprimée dont couloirs identiques aux
  données des boutons pour les 33 séries) : 0 problème.
- **Fichiers touchés** : `src/chrono.iife.js`, `src/multisport.iife.js`, `src/ui.iife.js`,
  2 tests unitaires, `tests/e2e/natation.e2e.js`, `claude.md`, `AGENTS.md`, `CHANGELOG.md`,
  ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (PR #84).
- **Doc à jour ?** : CHANGELOG ✅ · claude.md ✅ · AGENTS.md ✅ (`ensureSerieLanes`,
  `getEventSeries`) · tests ✅
- **Suite possible** : les dossards natation restent attribués dans l'ordre des temps ; ils ne
  sont plus affichés en mode couloirs, mais restent la clé interne des actions (DNS, ✏️…).

### 2026-09-24 (suite 4) — Classement par épreuve (natation), centièmes, test e2e dans le repo

- **Contexte** : demandes de l'utilisateur après le test de bout en bout. Pour la natation,
  « un classement par épreuve, un général n'est pas nécessaire, il faut regrouper les mêmes
  épreuves pour comparer ce qui est comparable ». Plus les centièmes et le test e2e à garder.
- **Fait** :
  1. `multisport.iife.js` : `isSwimmingOnlyCompetition()` (uniquement des journées Courses
     dont toutes les séries avec participants sont `swimming` ou `laneMode`),
     `calculateEventRankings()` (séries imbriquées ET « à plat » par `eventId` regroupées par
     épreuve, tri au temps, ex æquo au centième = même rang 1-2-2-4, DNS/DISQ listés sans
     rang ; un ancien résultat d'un DISQ reste exclu), `buildEventRankingsHTML()` et
     `renderEventRankingsPanel()`. Branchés dans `renderMultisportRanking()` (les deux onglets)
     et `buildMultisportRankingDoc()` (impression + export HTML).
  2. `ui.iife.js` : second écran « 📺 Afficher » (`buildMultisportRankingContentHTML`, désormais
     exposé) et son titre, export JSON (`{ type: 'classement-par-epreuve', events }`), en-tête
     statique de l'onglet (titre adapté, encadré « barème Matchs + Courses » masqué) ;
     `index.html` : id `multisport-hub-title`.
  3. `formatDurationHMS` : centièmes (« 4,20s », « 1m02,35s »), calculés sur les centièmes
     totaux (59,999 s → « 1m00,00s »).
  4. `tests/e2e/natation.e2e.js` + `npm run test:e2e` (`playwright-core` en devDependency) :
     le scénario de la session précédente, étendu au classement par épreuve (regroupement
     séries 1 + 2, ordre au temps, DISQ non classé, centièmes, clubs, second écran,
     impression). Non lancé en CI (il faut un navigateur).
- **Tests** : `eventRanking.test.js` (10), `durationHundredths.test.js` (7). `npm test` :
  181/181. `npm run test:e2e` : 0 problème.
- **Décision de conception** : seules les compétitions 100 % natation changent. Course à pied
  et compétitions mixtes (matchs + courses) gardent leur classement général.
- **Fichiers touchés** : `src/multisport.iife.js`, `src/ui.iife.js`, `index.html`, 2 tests
  unitaires, `tests/e2e/natation.e2e.js`, `package.json`, `package-lock.json`, `.gitignore`,
  `claude.md`, `AGENTS.md`, `README.md`, `CHANGELOG.md`, ce fichier.
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · claude.md ✅ · README ✅ · tests ✅
- **Suite possible** : lancer le test e2e en CI (les runners GitHub ont Google Chrome) si l'on
  veut une vérification systématique. Reste ouvert : annuler un DNS/DISQ qui avait arrêté le
  chrono ne le relance pas.

### 2026-09-24 (suite 3) — Test de bout en bout d'une journée natation + 4 correctifs

- **Contexte** : avant la prochaine compétition, l'utilisateur a demandé un test complet
  d'une journée natation dans un vrai navigateur.
- **Test** (Playwright + Chromium, script hors repo, piloté par de VRAIS clics) : les 150
  lignes réelles de `jsondetest/natation test 2.json` (« Club Nom Prénom 25 M Brasse
  0:00:35 »). Parcours : J1 → Courses, ➕ Ajouter (collage des 150 lignes), 8 épreuves via
  🎯, 🏊 Séries natation (aperçu + génération, 5 couloirs → 33 séries), 👥 couloirs, course 1
  au clic (mauvais clic annulé via 🕘, DNS, arrêt auto), course 2 au clavier avec
  **rechargement de la page en pleine course**, 🖥️ Afficher, classement de série, onglets
  🏆 Classement et 🏅 Multisport, 💾 Exporter puis 📥 Importer dans un navigateur vierge
  (données identiques), 🖨️ Imprimer. Contre-épreuve : le même scénario échoue sur `main`.
- **Bugs trouvés et corrigés** :
  1. Onglet 🏅 Multisport supprimé définitivement par `updateTabsDisplay()` (`ui.iife.js`),
     qui retirait tous les `.tab` sauf « Classement ». Ça arrivait au chargement de la page
     avec des données, après « + » et après un import. Ne retire plus que les onglets de
     journée (`.tab[data-day]`).
  2. DISQ après arrivée gardé dans `serie.results` (seul DNS était exclu) → classé, même 1er,
     dans le classement de série et le Multisport. Exclu dans `saveRaceResultsToDay`.
  3. Distance des séries natation : 0 pour une épreuve créée via 🎯 (nom seul), puis repli
     à 1000 m au lancement. Déduite du nom (`deriveSwimmingEventInfo`) à la génération.
  4. Club absent du classement Multisport (Courses) : `serie.results` ne portait pas le club
     et `calculateMultisportRanking` passait `''`. Le club est repris des participants de
     série.
- **Tests** : `tabsRebuildKeepsFixedTabs.test.js` (3) et `swimmingResultsIntegrity.test.js`
  (5), en échec avant les correctifs. `npm test` : 164/164. Scénario de bout en bout : 0
  problème, aucune erreur JS.
- **Fichiers touchés** : `src/ui.iife.js`, `src/chrono.iife.js`, `src/multisport.iife.js`,
  2 tests, `claude.md`, `CHANGELOG.md`, ce fichier.
- **Doc à jour ?** : CHANGELOG ✅ · claude.md ✅ · AGENTS.md (pas de changement d'API) · tests ✅
- **Observations non corrigées** :
  - La ligne `Cordée Sport Ifa Bouge. Dormal Guillaume. Libre. 01:02` des données n'a pas de
    distance : elle n'est pas placée, ce qui est normal (l'aperçu la signale, l'option
    « Épreuve par défaut » permet de la placer).
  - Le classement général des Courses (onglet Multisport) affiche le temps total à la seconde
    (« 4s »), sans centièmes, alors qu'ils départagent en natation.
  - Ce classement général trie par distance puis temps, toutes séries confondues : pensé pour
    la course à pied, peu parlant pour des épreuves de natation différentes.

### 2026-09-24 (suite 2) — Échec de sauvegarde visible + tests en CI

- **Contexte** : les deux points prioritaires du bilan « il reste quoi ? » (liés aux issues
  #50 et #55), validés par l'utilisateur avant la prochaine compétition.
- **Fait** :
  1. `src/notifications.iife.js` : `reportSaveFailure(store, error)` /
     `reportSaveSuccess(store)`. En cas d'échec, un seul bandeau rouge persistant en bas de
     l'écran (pas un toast : la sauvegarde a lieu à chaque modification, un toast se
     répéterait sans cesse et disparaîtrait en 3 s), avec la cause (stockage plein ou
     indisponible) et un bouton « 💾 Exporter maintenant » (`exportChampionship`).
     Retiré automatiquement quand toutes les sauvegardes en échec réussissent de nouveau.
     En bas pour ne pas masquer les notifications de course en haut à droite.
  2. `saveToLocalStorage()` (`state.iife.js`) et `saveChronoToLocalStorage()`
     (`chrono.iife.js`) les appellent (avant : `console.warn` seul, invisible).
  3. `.github/workflows/tests.yml` : `npm ci` + `npm test` (Node 22) sur chaque PR et
     chaque push vers `main`. Étapes rejouées dans une copie propre du repo : 156/156.
- **Tests** : `tests/unit/saveFailureWarning.test.js` (7 ; 6 en échec avant le correctif).
  `npm test` : 156/156. Vérifié dans Chromium avec un VRAI dépassement de quota (stockage
  rempli jusqu'au `QuotaExceededError`) : bandeau visible, puis retiré après libération.
- **Fichiers touchés** : `src/notifications.iife.js`, `src/state.iife.js`,
  `src/chrono.iife.js`, le test, le workflow, `claude.md`, `AGENTS.md`, `CHANGELOG.md`,
  ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (nouvelle PR, la #48 étant mergée).
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · claude.md ✅ · tests ✅
- **Suite possible** : d'autres `localStorage.setItem` non critiques (liste des clubs,
  état replié des sections) gardent un `console.warn` seul. Restent aussi ouverts :
  l'annulation DNS/DISQ qui ne relance pas le chrono, et la relecture manuelle du
  localStorage dans `showImportPlayersModal` (`multisport.iife.js`, issue #58).

### 2026-09-24 (suite) — Arrivées en mode couloirs annulables

- **Contexte** : point resté ouvert dans l'entrée précédente, demandé par l'utilisateur :
  une arrivée par clic sur un couloir (ou touche) ne pouvait pas être annulée depuis
  l'historique 🕘, contrairement au mode normal (#77).
- **Fait** (`src/chrono.iife.js`) :
  1. `finishLane` prend un instantané du nageur avant l'arrivée et l'inscrit dans
     l'historique (`logRaceAction`, qui renvoie désormais l'entrée créée).
  2. L'arrivée qui provoque l'arrêt automatique du chrono est marquée `stoppedRace`
     (`stopRaceIfAllDone(serie, action)`). Son annulation relance le chrono depuis le
     `startTime` d'origine (`resumeRaceClockAfterUndo`) : le temps de l'arrêt est rattrapé.
     Sans ça, un mauvais clic sur le dernier couloir faisait perdre au nageur tout le temps
     écoulé jusqu'à la correction (« ▶️ Reprendre » repart du temps figé). Le cas existait
     aussi en mode normal : même correctif. Pas de relance si la série a été terminée.
  3. En mode couloirs, l'annulation redessine l'écran de course (boutons de couloir) en
     gardant le panneau d'historique ouvert (`refreshRaceInterfaceKeepingHistory`).
  4. Le tick du chrono est extrait dans `runRaceClock` (partagé par `toggleRaceTimer` et la
     relance). `toggleRaceTimer` ne plante plus si le bouton ▶️ est absent du DOM.
  5. Bouton FIN du tableau en mode couloirs : le couloir passe aussi au vert.
- **Tests** : `tests/unit/laneFinishUndo.test.js` (9, tous en échec avant le correctif).
  `npm test` : 149/149. Vérifié aussi dans Chromium (Playwright, hors repo) : mauvais clic
  sur le dernier couloir à 2,2 s, annulation 4 s plus tard → chrono à 6,2 s, couloir de
  nouveau actif, vraie arrivée à 7,39 s, aucune erreur JS.
- **Fichiers touchés** : `src/chrono.iife.js`, le test, `claude.md`, `AGENTS.md`,
  `CHANGELOG.md`, ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (PR #48).
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · claude.md ✅ · tests ✅
- **Suite possible** : annuler un DNS/DISQ (↩️ dans le tableau) qui avait arrêté le chrono
  ne le relance pas. Ces statuts ne passent pas par l'historique 🕘 ; cas rare, non traité.

### 2026-09-24 — Couloirs faux au lancement d'une course + arrêt auto du chrono (DNS/DISQ)

- **Contexte** : bug signalé — après « 🏊 Séries natation », les séries sont correctes mais
  au lancement (▶️ Course) les nageurs ne sont plus dans les bons couloirs. Puis demande :
  en mode couloirs, le chrono général doit s'arrêter à l'arrivée du dernier, comme en mode
  normal.
- **Diagnostic couloirs** : la génération et l'affichage de course sont corrects (le
  parcours « à neuf » passe). Le bug vient du cache de course live `raceData` (persisté à
  part dans localStorage) : `startChronoRaceForDay` réutilisait la **liste de nageurs du
  cache** dès qu'une entrée existait pour (id série, id épreuve, journée), et ne
  resynchronisait que les nageurs qu'il y retrouvait. Deux façons d'y tomber :
  (1) série déjà ouverte une fois puis modifiée (modale 🏊, 👥, régénération) → l'ancien
  occupant garde son couloir, le nouveau n'apparaît pas ; (2) id de série réutilisé —
  surtout via le bouton **🗑️ Vider** d'une journée Courses (`clearChronoDataForDay`), qui
  remet les compteurs à 1 **sans purger le cache** (seul « Vider la journée » le faisait
  depuis #78) → nageurs fantômes et anciens temps.
- **Fait** :
  1. `ui.iife.js` : `reconcileRaceParticipants` — la série du jour fait foi pour la
     composition et les couloirs ; le cache ne garde la progression que des nageurs de même
     id **et** même nom ; entrée sans aucun nageur commun = jetée. Purge du cache
     factorisée dans `purgeRaceCacheForDay` (utilisée par `clearDayData`).
  2. `multisport.iife.js` : `clearChronoDataForDay` appelle `purgeRaceCacheForDay`.
  3. `chrono.iife.js` : règle d'arrêt unique `stopRaceIfAllDone` (arrivées + DNS/DISQ,
     au moins une arrivée), appelée par `finishLane`, `finishParticipant`, `markAsDNS`,
     `markAsDISQ`. Avant, un seul DNS/DISQ empêchait l'arrêt, dans les deux modes.
     Suppression de `checkAllFinished` (code mort).
  4. Tests : `swimmingLanesAtRaceStart.test.js` (10) et `raceAutoStopWhenAllDone.test.js`
     (5). Contre-épreuve faite : les cas du bug échouent sur le code de `main`.
     `npm test` : 140/140.
  5. Fusion de `main` (#49→#81) dans la branche de doc (PR #48) : conflits de doc résolus
     en gardant les versions de #80 (plus à jour) + ajout du journal/protocole ;
     correction « 16 → 15 modules » (`export.iife.js` supprimé sur main).
- **Fichiers/modules touchés** : `src/ui.iife.js`, `src/multisport.iife.js`,
  `src/chrono.iife.js`, 2 tests, `claude.md` (piège #12 + protocole), `AGENTS.md`,
  `CHANGELOG.md`, `README.md`, `CONTRIBUTING.md`, ce fichier.
- **Commit(s)** : branche `claude/quirky-cori-mwceum` (PR #48).
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · claude.md ✅ · tests ✅
- **Suite possible** :
  - Les arrivées en mode couloirs (`finishLane`) ne sont pas inscrites dans l'historique
    annulable (#77), contrairement à `finishParticipant` : un clic sur le mauvais couloir
    ne peut être annulé que via 🔄 Relancer.
  - Les changements #49→#81 (2026-09-15 → 24) n'ont pas d'entrée ici ; ils sont résumés
    dans `CHANGELOG.md` (2.5.0) et détaillés dans `git log`.

### 2026-09-11 — Remise à niveau de la documentation (constat + réécriture)

- **Contexte** : l'utilisateur soupçonnait que la doc n'était plus tenue à jour depuis
  longtemps ("plus d'un an et demi sans doc claire").
- **Fait** :
  1. Audit du repo : confirmation que `README.md`, `CHANGELOG.md`, `TODO.md`, `AGENTS.md`,
     `claude.md`, `MULTISPORT.md`, `CLUBS.md`, `CONTRIBUTING.md` n'avaient été touchés
     qu'une seule fois depuis juin (un seul commit), alors que 58 commits de fond ont suivi ;
     `CHANGELOG.md`/`TODO.md` se sont avérés figés depuis le **2024-02-02** (daté
     explicitement dans `TODO.md`), et `claude.md` décrivait encore un `script.js` monolithique
     de 10 000+ lignes sans modules — alors que la migration vers `src/*.iife.js` (16 modules)
     était en réalité terminée (`script.js` ne fait plus que ~37 lignes) et que `claude.md`
     mentionnait une checkbox globale "Mode Chrono" **supprimée** depuis l'introduction du
     mode Multisport.
  2. Réécriture de `AGENTS.md` : architecture réelle à 16 modules (ajout de
     `clubs.iife.js`, `multisport.iife.js`, `init.iife.js`, `export-json.iife.js`,
     `export-print.iife.js` qui n'apparaissaient nulle part), section migration marquée
     "terminée", ajout d'un protocole de fin de session.
  3. Réécriture de `claude.md` : correction du mode de sélection (per-day, plus de
     checkbox globale), structure de fichiers à jour, structures de données `championship`/
     `raceData` enrichies (club, statut DISQ, lanes/couloirs), nouveaux pièges documentés
     (ne pas écrire dans `script.js`, ne pas fusionner les données Championship/Chrono même
     en Multisport), et ajout de la section "Protocole de fin de session" (ce fichier).
  4. Création de ce fichier `DEVLOG.md` comme journal chronologique.
  5. *(à suivre dans cette même session)* : mise à jour de `CHANGELOG.md`, `TODO.md`,
     `README.md`, `CONTRIBUTING.md` pour refléter l'état réel du code.
- **Fichiers/modules touchés** : `AGENTS.md`, `claude.md`, `DEVLOG.md` (+ `CHANGELOG.md`,
  `TODO.md`, `README.md`, `CONTRIBUTING.md` dans la suite de la session).
- **Commit(s)** : voir l'historique git de la branche `claude/quirky-cori-mwceum`.
- **Doc à jour ?** : CHANGELOG ✅ · AGENTS.md ✅ · TODO.md ✅ · claude.md ✅ (toute la doc a
  été reprise dans cette session, précisément pour repartir sur une base saine).
- **Suite possible** : tenir ce fichier à jour à partir de maintenant — voir le protocole
  dans `claude.md`. Envisager d'automatiser un rappel (hook `Stop` / CI) qui vérifie qu'un
  commit touchant `src/` s'accompagne d'une entrée `DEVLOG.md` récente.

---

## 📚 Reconstitution rétroactive (résumé, pas un vrai journal de session)

L'historique git visible dans cet environnement remonte à **2026-04-21** (dépôt cloné en
mode shallow) ; l'historique complet est sur `main` côté GitHub. Ce qui suit résume, par
grands blocs de dates, les 58 commits de fond faits sans mise à jour de doc — pour ne pas
perdre cette information au moment où la doc reprend vie. Le détail exact reste dans
`git log`.

- **2026-06-01/02** — Mode Chrono : édition inline (tours/distance/temps), affectation de
  club aux participants par cases à cocher, harmonisation des noms (casse), classement
  chrono par distance/temps, correctifs classement combiné.
- **2026-06-04/05** — Corrections mode Pool (attribution de scores à la mauvaise division,
  navigation clavier, listing des joueurs saisis directement dans un match).
- **2026-06-11** — Détection de noms de joueurs similaires (score de similitude,
  transpositions), affichage dynamique du nombre de tours, export PDF du classement général.
- **2026-06-19** — Compactage de l'export PDF, import de classements de pools + auto-config
  JSON.
- **2026-07-02** — Corrections du tableau à élimination directe (tour de barrage au lieu
  d'un tour saturé de BYE, croisement correct des classements importés).
- **2026-08-07** — Gros lot Multisport/Natation : barème de position pour le classement
  multisport, exports alignés sur le barème, mode couloirs (assignation manuelle, arrêt du
  chrono général au dernier couloir), import "Séries natation" façon Excel (séparateur,
  mapping de colonnes, tolérance aux données manquantes), édition club/nom/dossard des
  nageurs.
- **2026-09-03/07** — Choix du score à la création d'un match BYE ; en mode Courses :
  ajout en masse de participants (y compris format dossard+tabulation), bouton "Afficher"
  (second écran temps réel), suppression d'une épreuve, correctifs édition inline pendant
  une course en cours.
- **2026-09-10** — Ajout du statut **DISQ** (disqualifié) en mode course.

*(Cette section peut être laissée telle quelle ; elle documente une période, elle n'a pas
vocation à être mise à jour — contrairement au Journal ci-dessus.)*
