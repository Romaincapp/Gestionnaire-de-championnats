/**
 * @jest-environment jsdom
 *
 * Sécurité : un fichier importé (JSON, CSV, Excel), un collage ou le localStorage
 * pouvait contenir un nom « <img src=x onerror=…> » ou un identifiant
 * « x');alert(1)// » : plusieurs gabarits les insèrent tels quels dans innerHTML ou
 * dans un onclick, le code s'exécutait. Les données externes passent désormais par
 * sanitizeStoredData / parseStoredJSON / sanitizeText (utils.iife.js), dans tous les
 * modes (Matchs, Poules, Courses, Multisport). Les fenêtres de classement et de second
 * écran n'acceptent plus que les messages de la fenêtre qui les a ouvertes.
 */
const fs = require('fs');
const path = require('path');
const { loadModules, DEFAULT_ORDER, SRC_DIR } = require('../helpers/loadApp');

beforeAll(() => {
    loadModules([...DEFAULT_ORDER, 'init']);
});

const PAYLOAD = '<img src=x onerror="window.__pwned=1">';

describe('sanitizeText', () => {
    test('neutralise < > " et les entités, garde le reste', () => {
        expect(sanitizeText(PAYLOAD)).toBe('‹img src=x onerror=″window.__pwned=1″›');
        expect(sanitizeText('&#39;);alert(1)//')).toBe('＆#39;);alert(1)//');
        expect(sanitizeText('&quot;')).toBe('＆quot;');
    });

    test("ne touche pas aux noms ordinaires (apostrophe, &, accents, temps)", () => {
        ['D\'Hondt Éloïse', 'Ath & Co', 'Natation Club (Lille)', '1\'25', '32,50'].forEach(s => {
            expect(sanitizeText(s)).toBe(s);
        });
    });

    test('un temps « 32"50 » reste lisible à la relecture des séries automatiques', () => {
        const raw = 'Martin Léa 50m Brasse 32"50';
        const avant = parseSwimmingEntry(raw);
        const apres = parseSwimmingEntry(sanitizeText(raw));
        expect(avant.timeMs).toBeTruthy();
        expect(apres.timeMs).toBe(avant.timeMs);
    });
});

describe('sanitizeStoredData / parseStoredJSON', () => {
    test('nettoie valeurs et clés en profondeur, identifiants compris', () => {
        const data = parseStoredJSON(JSON.stringify({
            championship: {
                days: {
                    1: {
                        players: { 1: [PAYLOAD, { name: PAYLOAD, club: 'Ath "B"' }] },
                        matches: { 1: [{ id: "m1');alert(1);//", player1: PAYLOAD, player2: 'Bob', division: '1);alert(1' }] },
                        singleScoreFormulas: { [PAYLOAD]: '10+2' },
                        chronoData: { participants: [{ bib: "7');alert(1)//", name: 'Léa', eventId: 'e(1)' }] },
                    },
                },
            },
        }));
        const day = data.championship.days[1];
        const json = JSON.stringify(data);
        expect(json).not.toMatch(/[<>]/);
        expect(day.players[1][0]).toBe('‹img src=x onerror=″window.__pwned=1″›');
        expect(day.players[1][1].club).toBe('Ath ″B″');
        expect(day.matches[1][0].id).toBe('m1alert1//');
        expect(day.matches[1][0].division).toBe('1alert1');
        expect(day.chronoData.participants[0].bib).toBe('7alert1//');
        expect(day.chronoData.participants[0].eventId).toBe('e1');
        expect(Object.keys(day.singleScoreFormulas)).toEqual([sanitizeText(PAYLOAD)]);
        // nombres et booléens intacts
        expect(parseStoredJSON('{"a":3,"b":true,"c":null}')).toEqual({ a: 3, b: true, c: null });
    });

    test('CSV / collage de tableur nettoyés (parseDelimitedText)', () => {
        const rows = parseDelimitedText('Nom;Club\n' + PAYLOAD.replace(/"/g, '') + ';X');
        expect(rows[1][0]).toBe('‹img src=x onerror=window.__pwned=1›');
    });

    test('tous les JSON.parse de données externes passent par parseStoredJSON', () => {
        // Seuls restent autorisés : copies profondes et petits réglages d'affichage.
        const allowed = /JSON\.parse\(JSON\.stringify|PT_HIDDEN_KEY|collapseState/;
        const offenders = [];
        fs.readdirSync(SRC_DIR).filter(f => f.endsWith('.js')).forEach(f => {
            fs.readFileSync(path.join(SRC_DIR, f), 'utf8').split('\n').forEach((line, i) => {
                if (/JSON\.parse\(/.test(line) && !allowed.test(line) && !/function parseStoredJSON|return sanitizeStoredData\(JSON\.parse/.test(line)) {
                    offenders.push(f + ':' + (i + 1) + ' ' + line.trim());
                }
            });
        });
        expect(offenders).toEqual([]);
    });
});

describe('rendu après chargement du localStorage', () => {
    beforeEach(() => {
        window.__pwned = 0;
        document.body.innerHTML = `
            <div id="generalStats"></div><div id="generalRankingContent"></div>
            <div id="division1-1-matches"></div><div id="division1-1-players"></div><span id="player-count-1-1"></span>
            <div id="rankings-1" style="display:none"><div id="rankingsContent-1"></div></div>
            <div id="stats-1" style="display:none"><div id="statsContent-1"></div></div>`;
        localStorage.setItem('tennisTableChampionship', JSON.stringify({
            config: { numberOfDivisions: 1, numberOfCourts: 1 },
            currentDay: 1,
            days: { 1: {
                players: { 1: [PAYLOAD, 'Bob'] },
                matches: { 1: [{ player1: PAYLOAD, player2: 'Bob', tour: 1, court: 1, score1: 3, score2: 1, completed: true, winner: PAYLOAD }] },
            } },
        }));
    });

    afterEach(() => localStorage.clear());

    test("un nom piégé s'affiche comme du texte, sans créer de balise", () => {
        loadFromLocalStorage();
        updateMatchesDisplay(1);
        const zone = document.getElementById('division1-1-matches');
        expect(zone.querySelector('img')).toBeNull();
        expect(zone.querySelector('[onerror]')).toBeNull();
        expect(zone.textContent).toContain('‹img src=x');
        expect(window.__pwned).toBe(0);
    });
});

describe('messages entre fenêtres', () => {
    test("la fenêtre principale ignore un message d'une autre fenêtre", () => {
        const spy = jest.spyOn(window, 'updateGeneralRanking').mockImplementation(() => {});
        window.dispatchEvent(new MessageEvent('message', { data: { action: 'refreshRanking', target: 'general' }, source: null }));
        expect(spy).not.toHaveBeenCalled();
        spy.mockRestore();
    });

    test("les fenêtres ouvertes vérifient l'expéditeur et ne visent plus '*'", () => {
        ['init', 'ui', 'chrono'].forEach(name => {
            const code = fs.readFileSync(path.join(SRC_DIR, name + '.iife.js'), 'utf8');
            expect(code).not.toMatch(/postMessage\([^;]*,\s*'\*'\)/);
            const listeners = code.split("addEventListener('message'").length - 1;
            const checks = (code.match(/event\.source !==/g) || []).length;
            expect(checks).toBe(listeners);
        });
    });
});
