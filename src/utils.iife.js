// ============================================
// MODULE UTILITAIRES (IIFE)
// ============================================
(function(global) {
    'use strict';

    function formatProperName(name) {
        if (!name) return '';
        // Si c'est un objet joueur {name, club}, formater le nom dans l'objet et retourner l'objet
        if (typeof name === 'object' && name !== null) {
            if (name.name && typeof name.name === 'string') {
                name.name = formatProperName(name.name);
            }
            return name;
        }
        if (typeof name !== 'string') return '';
        return name.trim()
            .toLowerCase()
            .split(/(\s+|-|'|’)/)
            .map(part => {
                if (part.match(/^[\s\-'’]+$/)) return part;
                return part.charAt(0).toUpperCase() + part.slice(1);
            })
            .join('');
    }

    function escapeForOnclick(str) {
        if (!str) return '';
        return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    }

    function hasReverseMatchInDay(matches, player1, player2) {
        if (!matches || !Array.isArray(matches)) return false;
        return matches.some(match => {
            return (match.player1 === player1 && match.player2 === player2) ||
                   (match.player1 === player2 && match.player2 === player1);
        });
    }

    function getPlayerName(player) {
        if (typeof player === 'object' && player !== null) {
            return player.name || '';
        }
        return player || '';
    }

    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    function formatTime(ms) {
        if (!ms || ms < 0) return '00:00.00';
        const minutes = Math.floor(ms / 60000);
        const seconds = Math.floor((ms % 60000) / 1000);
        const milliseconds = Math.floor((ms % 1000) / 10);
        return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${milliseconds.toString().padStart(2, '0')}`;
    }

    function calculateWinRate(wins, total) {
        if (total === 0) return 0;
        return Math.round((wins / total) * 100);
    }

    function shuffleArray(array) {
        const newArray = [...array];
        for (let i = newArray.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
        }
        return newArray;
    }

    function isNewerVersion(newData, currentData) {
        if (!currentData.lastModified) return true;
        if (!newData.lastModified) return false;
        return new Date(newData.lastModified) > new Date(currentData.lastModified);
    }

    /**
     * Règles d'impression communes à tous les documents de classement (fenêtres
     * window.open : elles ne chargent pas styles.css). L'aperçu reprend l'affichage
     * écran (couleurs gardées, fond de page blanc) et un long tableau continue sur
     * la page suivante au lieu d'être repoussé en entier (grand blanc), en-tête de
     * colonnes répété, jamais de ligne coupée, titre gardé avec son tableau, chaque
     * division (à partir de la 2e) sur une nouvelle page.
     * Pas de format imposé (@page size) : Portrait/Paysage reste au choix dans la
     * fenêtre d'impression. En portrait, tableaux resserrés pour que 9-10 colonnes
     * tiennent (noms sur une ligne).
     */
    function rankingPrintCSS() {
        return `
        @page { margin: 1cm; }
        @media print and (orientation: portrait) {
            table { font-size: 9px !important; }
            th, td { padding: 5px 3px !important; font-size: 9px !important; letter-spacing: 0 !important; }
            th { font-size: 8px !important; }
            .ranking-table td:nth-child(2) { white-space: nowrap; }
        }
        @media print {
            * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            html, body { background: #fff !important; min-height: 0 !important; }
            body { padding: 0 !important; margin: 0 !important; }
            .export-info, .refresh-btn, .auto-refresh, button { display: none !important; }
            .container, .content, .section, .division, .division-ranking, .ranking-division {
                break-inside: auto !important; page-break-inside: auto !important;
                box-shadow: none !important; max-width: none !important;
            }
            table { break-inside: auto !important; page-break-inside: auto !important; }
            thead { display: table-header-group; }
            tr, th, td { break-inside: avoid; page-break-inside: avoid; }
            h1, h2, h3, h4, .header, .division-title { break-after: avoid; page-break-after: avoid; }
            /* Chaque division à partir de la 2e commence sur une nouvelle page : jamais un
               titre de division seul en bas de page (blanc à la fin de la précédente) */
            .division ~ .division,
            .ranking-division ~ .ranking-division,
            .division-ranking ~ .division-ranking { break-before: page; page-break-before: always; }
        }`;
    }

    /** « 1 journée · 151 matchs » (+ « dont N terminés » s'il en reste à jouer). */
    function championshipSummaryText(stats) {
        const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
        const parts = [plural(stats.totalDays, 'journée'), plural(stats.totalMatches, 'match')];
        if (stats.completedMatches < stats.totalMatches) parts[1] += ` dont ${stats.completedMatches} terminé${stats.completedMatches > 1 ? 's' : ''}`;
        return parts.join(' · ');
    }


    // ---------------------------------------------------------------
    // TABLEAUX À IMPORTER (CSV, collage depuis un tableur)
    // ---------------------------------------------------------------

    /**
     * Texte d'un fichier CSV ou d'un collage de tableur → lignes de cellules.
     * Séparateur deviné sur la 1re ligne non vide : tabulation, puis « ; », puis « , ».
     * Guillemets « "a;b" » et « "" » compris, BOM retiré, lignes vides écartées.
     */
    function parseDelimitedText(text) {
        text = String(text || '').replace(/^﻿/, '').replace(/\r\n?/g, '\n');
        const first = text.split('\n').find(l => l.trim()) || '';
        const sep = first.indexOf('\t') !== -1 ? '\t' : first.indexOf(';') !== -1 ? ';' : ',';
        const rows = [];
        let row = [], cell = '', quoted = false;
        for (let i = 0; i < text.length; i++) {
            const c = text[i];
            if (quoted) {
                if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
                else if (c === '"') quoted = false;
                else cell += c;
            } else if (c === '"' && cell.trim() === '') { quoted = true; cell = ''; }
            else if (c === sep) { row.push(cell.trim()); cell = ''; }
            else if (c === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
            else cell += c;
        }
        row.push(cell.trim());
        rows.push(row);
        return rows.filter(r => r.some(v => v)).map(r => r.map(sanitizeText));
    }

    // Titres de colonnes reconnus à l'import (sans casse ni accents)
    const IMPORT_HEADER_KEYS = {
        nom: ['nom', 'name', 'nom complet', 'nom prenom', 'joueur', 'participant', 'athlete', 'nageur'],
        prenom: ['prenom', 'first name', 'firstname'],
        club: ['club', 'clubs'],
        category: ['categorie', 'categories', 'cat'],
        event: ['epreuve', 'epreuves', 'event', 'course', 'nage'],
        division: ['division', 'div', 'divisions'],
        keep: ['reinscrire', 'a reinscrire', 'inscrire', 'inscrit', 'ok', 'x', '✓']
    };

    function headerKey(text) {
        const t = String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
            .toLowerCase().replace(/\(.*\)/g, '').replace(/[^a-z0-9✓ ]+/g, ' ').replace(/\s+/g, ' ').trim();
        return Object.keys(IMPORT_HEADER_KEYS).find(k => IMPORT_HEADER_KEYS[k].includes(t)) || null;
    }

    /**
     * Ligne de titres (« Nom ; Prénom ; Club ; … ») → sens de chaque colonne
     * (nom, prenom, club, category, event, division, keep, ou null si inconnu),
     * ou null si ce n'est pas une ligne de titres (il faut « Nom » et un 2e titre connu).
     */
    function readImportHeader(cells) {
        const keys = (cells || []).map(headerKey);
        const known = keys.filter(Boolean);
        return keys.includes('nom') && known.length >= 2 ? keys : null;
    }

    /**
     * Lignes d'un tableau dont la 1re est une ligne de titres → [{ nom, prenom, club,
     * category, event, division }] ; null sans ligne de titres. Colonne « Réinscrire »
     * (liste de réinscription) : si au moins une ligne y est marquée, seules les lignes
     * marquées sont gardées.
     */
    function importRowsFromTable(rows) {
        if (!rows || !rows.length) return null;
        const keys = readImportHeader(rows[0]);
        if (!keys) return null;
        let out = rows.slice(1).map(cells => {
            const v = { nom: '', prenom: '', club: '', category: '', event: '', division: '', keep: '' };
            keys.forEach((k, j) => {
                const val = String(cells[j] || '').trim();
                if (!k || !val) return;
                if (k === 'nom' || k === 'prenom') v[k] = v[k] ? v[k] + ' ' + val : val;
                else if (!v[k]) v[k] = val;
            });
            return v;
        }).filter(v => v.nom || v.prenom);
        if (out.some(v => v.keep)) out = out.filter(v => v.keep);
        return out;
    }

    // ============================================
    // SÉCURITÉ : données venues de l'extérieur (fichier, CSV, collage, localStorage)
    // ============================================
    // Beaucoup de gabarits insèrent les noms tels quels dans innerHTML ou dans des
    // attributs onclick (chaîne entre apostrophes). Un fichier piégé (nom « <img src=x onerror=…> »,
    // id « x');alert(1)// ») exécuterait alors du code dans la page. Plutôt que de
    // reprendre les centaines de gabarits, on neutralise les caractères dangereux
    // à l'entrée, une fois pour toutes, par des sosies typographiques :
    //   < > → ‹ ›   " → ″ (lu comme secondes par parseSwimmingTime)
    //   & devant une entité (&#39; &quot; …) → ＆ (sinon décodée dans un attribut)
    // L'apostrophe reste (D'Hondt, 1'25) : les noms passés à un onclick sont déjà
    // échappés (escapeForOnclick, encodeURIComponent). Les identifiants, eux, sont
    // insérés bruts dans les onclick : on y retire aussi ' ( ) ; , \ ` { } =.
    const ID_FIELD_RE = /^(id|bib|dayNumber|division|position|lane|laneNumber|[A-Za-z]+Id)$/;

    function sanitizeText(str) {
        if (typeof str !== 'string') return str;
        if (!/[<>"&]/.test(str)) return str;
        return str.replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '″')
            .replace(/&(?=#|[A-Za-z][A-Za-z0-9]*;)/g, '＆');
    }

    function sanitizeIdentifier(str) {
        if (typeof str !== 'string') return str;
        return sanitizeText(str).replace(/['()\\;,`{}=]/g, '');
    }

    /**
     * Nettoie en place (et renvoie) une donnée lue d'un fichier ou du localStorage :
     * toutes les chaînes et les clés d'objets, en profondeur.
     */
    function sanitizeStoredData(value, key) {
        if (typeof value === 'string') {
            return key && ID_FIELD_RE.test(key) ? sanitizeIdentifier(value) : sanitizeText(value);
        }
        if (Array.isArray(value)) {
            for (let i = 0; i < value.length; i++) value[i] = sanitizeStoredData(value[i]);
            return value;
        }
        if (value && typeof value === 'object') {
            Object.keys(value).forEach(k => {
                const clean = sanitizeStoredData(value[k], k);
                const safeKey = sanitizeText(k);
                if (safeKey !== k) {
                    delete value[k];
                    if (!(safeKey in value)) value[safeKey] = clean;
                } else if (clean !== value[k]) {
                    value[k] = clean;
                }
            });
        }
        return value;
    }

    /** JSON.parse + sanitizeStoredData : à utiliser pour tout JSON venu de l'extérieur. */
    function parseStoredJSON(text) {
        return sanitizeStoredData(JSON.parse(text));
    }

    /**
     * Cible de postMessage entre l'application et ses fenêtres (classement,
     * second écran) : leur propre origine, ou '*' en file:// (origine « null »,
     * refusée comme cible). Les récepteurs vérifient en plus event.source.
     */
    function messageTargetOrigin() {
        const o = global.origin;
        return o && o !== 'null' ? o : '*';
    }

    // Exposer sur window
    global.sanitizeText = sanitizeText;
    global.sanitizeStoredData = sanitizeStoredData;
    global.parseStoredJSON = parseStoredJSON;
    global.messageTargetOrigin = messageTargetOrigin;
    global.parseDelimitedText = parseDelimitedText;
    global.readImportHeader = readImportHeader;
    global.importRowsFromTable = importRowsFromTable;
    global.rankingPrintCSS = rankingPrintCSS;
    global.championshipSummaryText = championshipSummaryText;
    global.formatProperName = formatProperName;
    global.escapeForOnclick = escapeForOnclick;
    global.hasReverseMatchInDay = hasReverseMatchInDay;
    global.getPlayerName = getPlayerName;
    global.generateId = generateId;
    global.formatTime = formatTime;
    global.calculateWinRate = calculateWinRate;
    global.shuffleArray = shuffleArray;
    global.isNewerVersion = isNewerVersion;

})(window);
