/**
 * @jest-environment jsdom
 *
 * Liste de réinscription « 📥 Fichier à importer » (demande utilisateur : la liste à cocher
 * devait être recopiée à la main) : un fichier au format du tableau d'ajout, que
 * « ➕ Ajouter des participants » et « ➕ Ajouter des joueurs » relisent directement.
 */
const fs = require('fs');
const path = require('path');
const { loadModules, DEFAULT_ORDER } = require('../helpers/loadApp');

const BODY = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8')
    .replace(/^[\s\S]*<body[^>]*>/, '').replace(/<\/body>[\s\S]*$/, '').replace(/<script[\s\S]*?<\/script>/g, '');

beforeAll(() => {
    loadModules(DEFAULT_ORDER);
});

const serie = (id, name, results) => ({
    id, name, distance: 100,
    participants: results.map((r, i) => ({ id: id * 100 + i, name: r[0], club: r[2] || '', status: 'finished' })),
    results: results.map(r => ({ name: r[0], time: r[1], club: r[2] || '' })),
});

beforeEach(() => {
    try { localStorage.clear(); } catch (e) { /* ignore */ }
    document.body.innerHTML = '<div id="chrono-content-4"></div>';
    championship.config = { numberOfDivisions: 2, numberOfCourts: 2 };
    championship.days = {
        1: {
            dayType: 'championship',
            players: { 2: [{ name: 'Roux Tom', club: 'TT Ciney' }, { name: 'Diaz Ana', club: '' }] },
            matches: { 2: [{ player1: 'Roux Tom', player2: 'Diaz Ana', score1: 11, score2: 5, completed: true, winner: 'Roux Tom' }] },
        },
        2: {
            dayType: 'chrono', players: {}, matches: {},
            chronoData: {
                events: [
                    { id: 1, name: '100m Brasse', series: [serie(1, 'Série 1', [['Martin Léa', 65300, 'CN Namur'], ['Durand Bob', 72010, 'CN Namur']])] },
                    { id: 2, name: '50m Libre', series: [serie(2, 'Série 1', [['Martin Léa', 31500, 'CN Namur']])] },
                    { id: 3, name: 'Cross', series: [serie(3, 'Série 1', [['Petit Zoé', 600000, 'AC Huy']])] },
                ],
                series: [], participants: [],
            },
        },
        4: { dayType: 'chrono', players: {}, matches: {}, chronoData: { events: [], series: [], participants: [], nextParticipantId: 1 } },
    };
});

describe('fichier à importer', () => {
    test('une ligne par personne et par épreuve à distance, meilleur temps comme engagement', () => {
        const [head, ...rows] = buildReregistrationImportRows();
        expect(head).toEqual(['Nom', 'Prénom', 'Club', 'Catégorie', 'Épreuve', 'Division', 'Réinscrire']);
        expect(rows).toContainEqual(['Martin', 'Léa', 'CN Namur', '', '100m Brasse 1:05.30', '', '']);
        expect(rows).toContainEqual(['Martin', 'Léa', 'CN Namur', '', '50m Libre 31.50', '', '']);
        expect(rows).toContainEqual(['Durand', 'Bob', 'CN Namur', '', '100m Brasse 1:12.01', '', '']);
        // épreuve sans distance (Cross) : pas ajoutée au nom de la fiche
        expect(rows).toContainEqual(['Petit', 'Zoé', 'AC Huy', '', '', '', '']);
        // joueur Matchs : sa division
        expect(rows).toContainEqual(['Roux', 'Tom', 'TT Ciney', '', '', '2', '']);
    });

    test('le CSV (Excel) garde l\'épreuve et son temps en texte', () => {
        const csv = buildReregistrationImportCSV();
        expect(csv.startsWith('﻿Nom;Prénom;Club;Catégorie;Épreuve;Division;Réinscrire\r\n')).toBe(true);
        expect(csv).toContain('Martin;Léa;CN Namur;;100m Brasse 1:05.30;;');
    });
});

describe('relecture par « ➕ Ajouter des participants »', () => {
    const openModal = () => { showAddParticipantManualModal(4); };
    afterEach(() => closeAddParticipantsModal(4));
    const gridValues = () => [...document.querySelectorAll('#bulk-grid-4 tbody tr')]
        .map(tr => [...tr.querySelectorAll('input[data-col]')].map(i => i.value))
        .filter(v => v.some(Boolean));

    test('le fichier exporté remplit le tableau, puis « 💾 Ajouter » crée les fiches des séries automatiques', () => {
        openModal();
        const n = loadBulkParticipantsText(4, buildReregistrationImportCSV());
        expect(n).toBe(6);
        expect(gridValues()).toContainEqual(['Martin', 'Léa', 'CN Namur', '', '100m Brasse 1:05.30']);
        saveBulkParticipantsForDay(4);
        const parts = championship.days[4].chronoData.participants;
        expect(parts.map(p => [p.name, p.club])).toContainEqual(['Martin Léa 100m Brasse 1:05.30', 'CN Namur']);
        const entry = parseSwimmingEntry(parts.find(p => /^Martin Léa 100m/.test(p.name)).name);
        expect([entry.swimmerName, entry.distance, entry.timeMs]).toEqual(['Martin Léa', 100, 65300]);
    });

    test('colonne Réinscrire marquée : seules les lignes marquées sont reprises', () => {
        openModal();
        const csv = 'Nom;Prénom;Club;Catégorie;Épreuve;Division;Réinscrire\r\n' +
            'Martin;Léa;CN Namur;;100m Brasse 1:05.30;;x\r\nDurand;Bob;CN Namur;;100m Brasse 1:12.01;;\r\n';
        expect(loadBulkParticipantsText(4, csv)).toBe(1);
        expect(gridValues()).toEqual([['Martin', 'Léa', 'CN Namur', '', '100m Brasse 1:05.30']]);
    });

    test('collage depuis Excel avec la ligne de titres, colonnes dans un autre ordre', () => {
        openModal();
        setBulkParticipantsMode(4, 'table');
        const target = document.querySelector('#bulk-grid-4 tbody input[data-col="club"]');
        const text = 'Club\tNom\tÉpreuve\tPrénom\nCN Namur\tMartin\t50m Libre 31.50\tLéa\n';
        const event = { clipboardData: { getData: () => text }, target, preventDefault: jest.fn() };
        onBulkGridPaste(4, event);
        expect(gridValues()).toEqual([['Martin', 'Léa', 'CN Namur', '', '50m Libre 31.50']]);
    });

    test('sans ligne de titres : colonnes dans l\'ordre du tableau', () => {
        openModal();
        expect(loadBulkParticipantsText(4, 'Martin;Léa;CN Namur\nDurand;Bob\n')).toBe(2);
        expect(gridValues()).toEqual([['Martin', 'Léa', 'CN Namur', '', ''], ['Durand', 'Bob', '', '', '']]);
    });
});

describe('relecture par « ➕ Ajouter des joueurs »', () => {
    beforeEach(() => {
        document.body.innerHTML = BODY;
        window.confirm = jest.fn(() => true);
        championship.days[5] = { dayType: 'championship', players: { 1: [], 2: [] }, matches: { 1: [], 2: [] } };
    });

    test('fichier CSV avec titres : club et division repris, une personne une fois', async () => {
        showAddPlayerModal(5);
        const csv = 'Nom;Prénom;Club;Catégorie;Épreuve;Division;Réinscrire\r\n' +
            'Roux;Tom;TT Ciney;;;2;x\r\nMartin;Léa;CN Namur;;100m Brasse 1:05.30;;x\r\nMartin;Léa;CN Namur;;50m Libre 31.50;;x\r\nDiaz;Ana;;;;2;\r\n';
        const input = { files: [new File([csv], 'reinscription.csv', { type: 'text/csv' })], value: 'x' };
        handleFileInputForDay(5, { target: input });
        // FileReader est asynchrone (plus lent en CI) : attendre l'ajout ou le panneau « À vérifier »
        const added = () => document.getElementById('apm-review') || championship.days[5].players[2].length;
        for (let i = 0; i < 100 && !added(); i++) await new Promise(r => setTimeout(r, 20));
        if (document.getElementById('apm-review')) confirmPlayerReview();
        const day = championship.days[5].players;
        expect(day[2].map(p => [p.name, p.club])).toEqual([['Roux Tom', 'TT Ciney']]);
        expect(day[1].map(p => [p.name, p.club])).toEqual([['Martin Léa', 'CN Namur']]);
        closeAddPlayerModal();
    });

    test('collage avec titres : une personne une fois (plusieurs épreuves), club et division repris', () => {
        showAddPlayerModal(5);
        setAddPlayerMode('table');
        const rows = buildReregistrationImportRows();
        const text = rows.map(r => r.join('\t')).join('\n');
        const target = document.querySelector('#apm-grid tbody input[data-col]');
        onPlayerGridPaste({ clipboardData: { getData: () => text }, target, preventDefault: jest.fn() });
        const grid = [...document.querySelectorAll('#apm-grid tbody tr')]
            .map(tr => Object.fromEntries([...tr.querySelectorAll('input[data-col]')].map(i => [i.dataset.col, i.value])))
            .filter(v => v.nom);
        expect(grid.filter(v => v.nom === 'Martin')).toHaveLength(1);
        expect(grid).toContainEqual({ nom: 'Roux', prenom: 'Tom', club: 'TT Ciney', division: '2' });
        expect(grid).toContainEqual({ nom: 'Martin', prenom: 'Léa', club: 'CN Namur', division: '' });
        closeAddPlayerModal();
    });
});

describe('lecture du texte', () => {
    test('séparateur deviné, guillemets et BOM', () => {
        expect(parseDelimitedText('﻿Nom;Club\r\n"Durand; Bob";"Le ""Club"""\r\n\r\n')).toEqual([['Nom', 'Club'], ['Durand; Bob', 'Le ″Club″']]);   // " → ″ : voir security.test.js
        expect(parseDelimitedText('a\tb, c\n')).toEqual([['a', 'b, c']]);
    });

    test('ligne de titres reconnue sans casse ni accents ; une simple ligne de noms non', () => {
        expect(readImportHeader(['NOM', 'prenom', 'Club'])).toEqual(['nom', 'prenom', 'club']);
        expect(readImportHeader(['Dupont', 'Jean', 'CN Namur'])).toBeNull();
        expect(readImportHeader(['Nom'])).toBeNull();
    });
});
