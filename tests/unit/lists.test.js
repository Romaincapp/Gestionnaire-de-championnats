/**
 * @jest-environment jsdom
 *
 * « 📋 Listes ▾ » des onglets de classement (demande utilisateur) :
 * - 🪪 fiche individuelle : parcours d'une personne, journées Matchs ET Courses ;
 * - 🥇 meilleures performances, toutes journées confondues : par épreuve (Courses)
 *   et par division (Matchs).
 */
const { loadModules, DEFAULT_ORDER } = require('../helpers/loadApp');

beforeAll(() => {
    loadModules(DEFAULT_ORDER);
});

const match = (p1, p2, s1, s2, extra = {}) => ({
    player1: p1, player2: p2, score1: s1, score2: s2, completed: true,
    winner: s1 > s2 ? p1 : s2 > s1 ? p2 : null, ...extra,
});

const serie = (id, name, results, participants = null) => ({
    id, name, distance: 50,
    participants: participants || results.map((r, i) => ({ id: id * 100 + i, name: r[0], club: r[2] || '', status: 'finished' })),
    results: results.map(r => ({ name: r[0], time: r[1], club: r[2] || '' })),
});

beforeEach(() => {
    championship.config = { numberOfDivisions: 1, numberOfCourts: 2 };
    championship.days = {
        1: {
            dayType: 'championship',
            players: { 1: [{ name: 'Léa Martin', club: 'CN Namur' }, { name: 'Tom Roux', club: '' }, { name: 'Ana Diaz', club: '' }] },
            matches: { 1: [
                match('Léa Martin', 'Tom Roux', 11, 5, { tour: 1 }),
                match('Ana Diaz', 'Léa Martin', 11, 9, { tour: 2 }),
                match('Tom Roux', 'Ana Diaz', 7, 11, { tour: 3 }),
            ] },
        },
        2: {
            dayType: 'chrono', players: {}, matches: {},
            chronoData: {
                events: [{ id: 1, name: '50m libre', series: [serie(1, 'Série 1', [['Lea Martin', 32000, 'CN Namur'], ['Bob Durand', 30000]])] }],
                series: [], participants: [],
            },
        },
        3: {
            dayType: 'chrono', players: {}, matches: {},
            chronoData: {
                events: [
                    { id: 1, name: '50M Libre', series: [serie(1, 'Série 2', [['Léa Martin', 31000, 'CN Namur'], ['Bob Durand', 33000]],
                        [{ id: 1, name: 'Léa Martin', status: 'finished' }, { id: 2, name: 'Bob Durand', status: 'finished' }, { id: 3, name: 'Zoé Petit', status: 'dns' }, { id: 4, name: 'Max Blanc' }])] },
                ],
                series: [], participants: [],
            },
        },
    };
});

describe('fiche individuelle', () => {
    test('une personne réunit ses journées Matchs et Courses (nom sans casse ni accents)', () => {
        const lea = collectPersonRecords()['lea martin'];
        expect(lea.clubs).toEqual(['CN Namur']);
        expect(lea.matchDays).toHaveLength(1);
        const d = lea.matchDays[0];
        expect([d.wins, d.losses]).toEqual([1, 1]);
        expect(d.matches.map(m => [m.phase, m.opponent, m.score, m.result])).toEqual([
            ['Tour 1', 'Tom Roux', '11-5', 'V'],
            ['Tour 2', 'Ana Diaz', '9-11', 'D'],
        ]);
        expect(d.rank).toEqual({ rank: 2, total: 3 });
        expect(lea.races.map(r => [r.dayNumber, r.serieName, r.time, r.rank, r.total])).toEqual([
            [2, 'Série 1', 32000, 2, 2],
            [3, 'Série 2', 31000, 1, 2],
        ]);
    });

    test('absent (DNS) et pas encore nagé apparaissent sur la fiche', () => {
        const people = collectPersonRecords();
        expect(people['zoe petit'].races[0].status).toBe('dns');
        expect(people['max blanc'].races[0].status).toBe('pending');
        expect(buildPersonSheetsHTML(['Zoé Petit'])).toMatch(/1 course \(1 absence\)/);
        expect(buildPersonSheetsHTML(['Max Blanc'])).toMatch(/1 course \(1 à nager\)/);
    });

    test('HTML : résumé, matchs et courses ; toutes les fiches = une section par personne', () => {
        const html = buildPersonSheetsHTML(['LEA MARTIN']);
        const box = document.createElement('div');
        box.innerHTML = html;
        expect(box.querySelectorAll('.person-sheet')).toHaveLength(1);
        expect(box.textContent).toMatch(/3 journées · 2 matchs \(1 V · 0 N · 1 D\) · 2 courses/);
        expect(box.textContent).toMatch(/Journée 1 · Division 1 · 2e sur 3/);
        expect(box.textContent).toMatch(/50M Libre/);
        expect(box.textContent).toMatch(/1er sur 2/);
        const all = document.createElement('div');
        all.innerHTML = buildPersonSheetsHTML([]);
        expect(all.querySelectorAll('.person-sheet')).toHaveLength(6);
    });

    test('les noms sont échappés', () => {
        championship.days[1].players[1].push({ name: '<b>X</b>' });
        expect(buildPersonSheetsHTML(['<b>X</b>'])).toContain('&lt;b&gt;X&lt;/b&gt;');
    });

    test('fenêtre de choix : ouvre la fiche de la personne tapée', () => {
        const write = jest.fn();
        window.open = jest.fn(() => ({ document: { write, close() {} }, focus() {} }));
        showPersonSheetModal();
        expect(document.querySelectorAll('#personSheetNames option')).toHaveLength(6);
        document.getElementById('personSheetName').value = 'tom roux';
        expect(openSelectedPersonSheet()).toBe(true);
        expect(document.getElementById('personSheetModal')).toBeNull();
        expect(write.mock.calls[0][0]).toMatch(/Tom Roux/);
        expect(write.mock.calls[0][0]).toMatch(/window\.print/);
    });
});

describe('liste par épreuve (toutes les performances)', () => {
    test('Courses : chaque performance de chaque journée, record perso marqué, absents en fin de liste', () => {
        const { races } = calculateBestPerformances(true);
        expect(races[0].entries.map(e => [e.rank, e.name, e.dayNumber, !!e.personalBest])).toEqual([
            [1, 'Bob Durand', 2, true],
            [2, 'Léa Martin', 3, true],
            [3, 'Lea Martin', 2, false],
            [4, 'Bob Durand', 3, false],
        ]);
        expect(races[0].people).toBe(2);
        expect(races[0].outOfRace.map(o => [o.name, o.status, o.dayNumber])).toEqual([['Zoé Petit', 'dns', 3]]);
    });

    test('document : compte des performances et des personnes, absent signalé', () => {
        const box = document.createElement('div');
        box.innerHTML = buildBestPerformancesHTML(true);
        expect(box.textContent).toMatch(/toutes les performances par épreuve/);
        expect(box.textContent).toMatch(/4 performances · 2 personnes/);
        expect(box.textContent).toMatch(/record perso/);
        expect(box.textContent).toMatch(/Zoé Petit.*Absent \(DNS\)/);
        expect(box.textContent).toMatch(/Division 1 · toutes les journées/);
    });
});

describe('export CSV (Excel)', () => {
    const parse = (csv) => csv.replace(/^﻿/, '').trim().split('\r\n').map(l => l.split(';'));

    test('format Excel français : BOM, point-virgule, virgule décimale, fins de ligne Windows', () => {
        const csv = buildPerformancesCSV(false);
        expect(csv.startsWith('﻿')).toBe(true);
        expect(csv).toContain('\r\n');
        const rows = parse(csv);
        expect(rows[0].slice(0, 7)).toEqual(['Type', 'Épreuve / division', 'Rang', 'Nom', 'Club', 'Temps', 'Temps (s)']);
        const bob = rows.find(r => r[3] === 'Bob Durand');
        expect(bob.slice(0, 7)).toEqual(['Course', '50m libre', '1', 'Bob Durand', '', '30,00s', '30']);
        expect(rows.find(r => r[0] === 'Matchs' && r[3] === 'Ana Diaz')).toBeTruthy();
    });

    test('liste par épreuve : toutes les performances, record perso et absents', () => {
        const rows = parse(buildPerformancesCSV(true));
        expect(rows[0][rows[0].length - 1]).toBe('Record perso');
        expect(rows.filter(r => r[0] === 'Course' && /^L[ée]a Martin$/.test(r[3]))).toHaveLength(2);
        expect(rows.find(r => r[3] === 'Zoé Petit')[16]).toBe('Absent (DNS)');
        expect(rows.find(r => r[3] === 'Léa Martin' && r[0] === 'Course')[17]).toBe('oui');
    });

    test('fiches : une ligne par match ou par course ; une seule personne possible', () => {
        const rows = parse(buildPersonSheetsCSV(['Léa Martin']));
        expect(rows.slice(1).map(r => [r[2], r[3], r[6] || r[4], r[8]])).toEqual([
            ['Match', 'J1', 'Tom Roux', 'V'],
            ['Match', 'J1', 'Ana Diaz', 'D'],
            ['Course', 'J2', '50m libre', 'Terminé'],
            ['Course', 'J3', '50M Libre', 'Terminé'],
        ]);
        expect(rows[1][1]).toBe('CN Namur');
        expect(rows[1].slice(7, 13)).toEqual(['11–5', 'V', '', '', '2', '3']); // tiret long : pas une date dans Excel
    });

    test('texte avec point-virgule ou guillemets entre guillemets ; formule neutralisée', () => {
        const csv = listsToCSV(['a', 'b'], [['x;y', 'dit "oui"'], ['=SOMME(A1)', -3]]);
        expect(csv).toContain('"x;y";"dit ""oui"""');
        expect(csv).toContain("'=SOMME(A1);-3");
    });

    test('téléchargement : nom de fichier lisible, bouton dans les documents', () => {
        URL.createObjectURL = jest.fn(() => 'blob:x');
        URL.revokeObjectURL = jest.fn();
        const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
        const name = downloadListCSV('sheets', ['Léa Martin']);
        expect(name).toMatch(/-fiche-lea-martin-\d{4}-\d{2}-\d{2}\.csv$/);
        expect(click).toHaveBeenCalled();
        click.mockRestore();
        const write = jest.fn();
        window.open = jest.fn(() => ({ document: { write, close() {} }, focus() {} }));
        openAllPerformances();
        expect(write.mock.calls[0][0]).toMatch(/downloadListCSV\.apply\(null, \[&quot;all&quot;\]\)/);
        expect(write.mock.calls[0][0]).toMatch(/📊 Excel \(CSV\)/);
    });
});

describe('liste de réinscription (à cocher)', () => {
    test('toutes les personnes, par club, épreuves avec meilleur temps, divisions et dernière journée', () => {
        const groups = buildReregistrationList();
        expect(groups.map(g => g.club)).toEqual(['CN Namur', '']);
        const lea = groups[0].people[0];
        expect(lea.name).toBe('Léa Martin');
        expect(lea.events).toEqual([{ name: '50m libre', time: 31000, distance: 50 }]);
        expect(lea.divisions).toEqual([1]);
        expect(lea.lastDay).toBe(3);
        const sansClub = groups[1].people;
        expect(sansClub.map(p => p.name)).toEqual(['Ana Diaz', 'Bob Durand', 'Max Blanc', 'Tom Roux', 'Zoé Petit']);
        // Absent (DNS) ou pas encore nagé : l'épreuve est listée, sans temps
        expect(sansClub.find(p => p.name === 'Zoé Petit').events).toEqual([{ name: '50M Libre', time: null, distance: 0 }]);
    });

    test('document : une case par personne, lignes vides pour les nouveaux ; CSV', () => {
        const box = document.createElement('div');
        box.innerHTML = buildReregistrationHTML();
        expect(box.querySelectorAll('h2')[0].textContent).toMatch(/CN Namur \(1\)/);
        expect(box.querySelectorAll('h2')[1].textContent).toMatch(/Sans club \(5\)/);
        expect(box.querySelectorAll('tbody tr:not(.blank) .box')).toHaveLength(6);
        expect(box.querySelectorAll('tr.blank')).toHaveLength(8);
        expect(box.textContent).toMatch(/6 personnes · 2 clubs/);
        const csv = buildReregistrationCSV().replace(/^\uFEFF/, '').trim().split('\r\n').map(l => l.split(';'));
        expect(csv[0][0]).toBe('Réinscrire');
        expect(csv[1].slice(0, 3)).toEqual(['', 'Léa Martin', 'CN Namur']);
        expect(csv[0]).toEqual(['Réinscrire', 'Nom', 'Club', 'Épreuves déjà faites (meilleur temps)', 'Division', 'Dernière journée', 'À inscrire / remarques']);
        expect(csv[1][3]).toMatch(/^50m libre \S+/);
        expect(csv).toHaveLength(7);
    });

    test('colonnes au choix : décochées = absentes du document et du CSV ; liste sans regroupement', () => {
        const box = document.createElement('div');
        box.innerHTML = buildReregistrationHTML({ byClub: false, events: false, division: false, write: false, blanks: false });
        const heads = [...box.querySelectorAll('thead th')].map(t => t.textContent);
        expect(heads).toEqual(['✓', 'Nom', 'Club', 'Dernière']);
        expect(box.querySelectorAll('h2')).toHaveLength(0);
        expect(box.querySelectorAll('tr.blank')).toHaveLength(0);
        expect([...box.querySelectorAll('tbody td strong')].map(e => e.textContent)[0]).toBe('Ana Diaz');
        // Épreuves sans temps
        box.innerHTML = buildReregistrationHTML({ times: false });
        expect(box.textContent).not.toMatch(/meilleur temps/);
        expect(box.textContent).toMatch(/50m libre/);
        const csv = buildReregistrationCSV({ events: false, division: false, lastDay: false, write: false });
        expect(csv.replace(/^\uFEFF/, '').split('\r\n')[0]).toBe('Réinscrire;Nom;Club');
    });

    test('fenêtre de choix : tout coché à chaque ouverture, « meilleur temps » suit « épreuves »', () => {
        const write = jest.fn();
        window.open = jest.fn(() => ({ document: { write, close() {} }, focus() {} }));
        showReregistrationModal();
        const box = (k) => document.getElementById('rereg-opt-' + k);
        expect(REREG_OPTIONS.every(o => box(o.key).checked)).toBe(true);
        box('events').checked = false;
        onReregistrationOptionChange();
        expect(box('times').disabled).toBe(true);
        box('division').checked = false;
        confirmReregistrationModal('open');
        expect(document.getElementById('reregistrationModal')).toBeNull();
        const html = write.mock.calls[0][0];
        expect(html).not.toMatch(/Épreuves déjà faites/);
        expect(html).toMatch(/&quot;division&quot;:false/);
        // Rouverte : de nouveau tout coché (pas de mémorisation)
        showReregistrationModal();
        expect(box('events').checked && box('division').checked).toBe(true);
        closeReregistrationModal();
    });

    test('ouverture et téléchargement', () => {
        const write = jest.fn();
        window.open = jest.fn(() => ({ document: { write, close() {} }, focus() {} }));
        expect(openReregistrationList()).toBe(true);
        expect(write.mock.calls[0][0]).toMatch(/Liste de réinscription/);
        expect(write.mock.calls[0][0]).toMatch(/downloadListCSV\.apply\(null, \[&quot;checklist&quot;,\{&quot;byClub&quot;:true/);
        URL.createObjectURL = jest.fn(() => 'blob:x');
        URL.revokeObjectURL = jest.fn();
        const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
        expect(downloadListCSV('checklist')).toMatch(/-liste-reinscription-\d{4}-\d{2}-\d{2}\.csv$/);
        click.mockRestore();
    });
});

describe('meilleures performances', () => {
    test('Courses : même épreuve sur plusieurs journées, meilleur temps de chacun', () => {
        const { races } = calculateBestPerformances();
        expect(races).toHaveLength(1);
        expect(races[0].days).toEqual([2, 3]);
        expect(races[0].entries.map(e => [e.rank, e.name, e.time, e.dayNumber])).toEqual([
            [1, 'Bob Durand', 30000, 2],
            [2, 'Léa Martin', 31000, 3],
        ]);
    });

    test('Matchs : meilleure journée de chaque joueur par division ; score unique : meilleur score', () => {
        const { divisions } = calculateBestPerformances();
        expect(divisions[0].days.map(e => e.name)).toEqual(['Ana Diaz', 'Léa Martin', 'Tom Roux']);
        championship.days[1].scoring = { mode: 'single' };
        championship.days[1].singleScores = { 1: { 'Léa Martin': 40, 'Tom Roux': 55 } };
        expect(isSingleScoreMode(1)).toBe(true);
        const res = calculateBestPerformances().divisions[0];
        expect(res.scores.map(e => [e.rank, e.name, e.score])).toEqual([[1, 'Tom Roux', 55], [2, 'Léa Martin', 40]]);
    });

    test('document : sections Courses et Matchs', () => {
        const box = document.createElement('div');
        box.innerHTML = buildBestPerformancesHTML();
        expect(box.textContent).toMatch(/Courses — meilleure performance par épreuve/);
        expect(box.textContent).toMatch(/journées J2, J3/);
        expect(box.textContent).toMatch(/Division 1 · meilleure journée/);
    });
});

test('menu « 📋 Listes ▾ » : fiche individuelle et meilleures performances', () => {
    loadModules(['init']);
    document.body.innerHTML = '<button id="b">📋 Listes ▾</button>';
    toggleListsMenu(document.getElementById('b'));
    expect([...document.querySelectorAll('#listsMenu [role="menuitem"] .am-label')].map(e => e.textContent))
        .toEqual(['Fiche individuelle', 'Meilleures performances', 'Liste par épreuve',
            'Liste de réinscription',
            'Excel : toutes les fiches', 'Excel : meilleures performances', 'Excel : liste par épreuve']);
    closeActionMenu(false);
});
