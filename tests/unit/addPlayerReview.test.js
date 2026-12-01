/**
 * @jest-environment jsdom
 *
 * « ➕ Ajouter des joueurs » (journée Matchs) : même contrôle des noms et des clubs
 * que les participants Courses. Corrections sûres d'office, cas douteux à cocher.
 */
const fs = require('fs');
const path = require('path');
const { loadModules } = require('../helpers/loadApp');

const BODY = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8')
    .replace(/^[\s\S]*<body[^>]*>/, '').replace(/<\/body>[\s\S]*$/, '').replace(/<script[\s\S]*?<\/script>/g, '');

beforeAll(() => loadModules());

beforeEach(() => {
    document.body.innerHTML = BODY;
    localStorage.clear();
    window.confirm = jest.fn(() => true);
    championship.config = { numberOfDivisions: 2, numberOfCourts: 4 };
    championship.days = {
        // Journée précédente : les joueurs « de référence »
        1: { dayType: 'championship', players: { 1: [{ name: 'Dupont Jean', club: 'CTT Ciney' }], 2: [{ name: 'Léa Martin', club: 'TT Namur' }] }, matches: { 1: [], 2: [] } },
        2: { dayType: 'championship', players: { 1: [], 2: [] }, matches: { 1: [], 2: [] } },
    };
    showAddPlayerModal(2);
});

const typeNames = (text) => { document.getElementById('addPlayerNames').value = text; };
const players = (div) => championship.days[2].players[div].map((p) => [p.name, p.club]);
const review = () => document.getElementById('apm-review');

describe('corrections sûres', () => {
    test('nom connu sans accent / inversé et club écrit autrement : orthographe connue, sans question', () => {
        typeNames('Martin Lea\nPetit Paul, ctt ciney');
        addPlayerFromModal();
        expect(review()).toBeNull();
        expect(players(1)).toEqual([['Léa Martin', 'TT Namur'], ['Petit Paul', 'CTT Ciney']]);
        expect(document.getElementById('addPlayerNames').value).toBe('');
    });

    test('club manquant repris de la journée précédente, même avec un club par défaut', () => {
        document.getElementById('addPlayerClub').innerHTML += '<option value="Autre Club">Autre Club</option>';
        document.getElementById('addPlayerClub').value = 'Autre Club';
        typeNames('Jean Dupont\nNguyen Linh');
        addPlayerFromModal();
        expect(players(1)).toEqual([['Dupont Jean', 'CTT Ciney'], ['Nguyen Linh', 'Autre Club']]);
    });
});

describe('cas douteux : panneau à cocher', () => {
    test('faute de frappe : saisie masquée, rien d\'ajouté avant validation, puis corrigé', () => {
        typeNames('Dupond Jean');
        addPlayerFromModal();
        expect(review()).not.toBeNull();
        expect(review().textContent).toMatch(/Dupond Jean.*Dupont Jean.*CTT Ciney/);
        expect(document.getElementById('apm-panel-list').style.display).toBe('none');
        expect(players(1)).toEqual([]);
        confirmPlayerReview();
        expect(review()).toBeNull();
        expect(players(1)).toEqual([['Dupont Jean', 'CTT Ciney']]);
        expect(document.getElementById('apm-panel-list').style.display).toBe('');
    });

    test('décoché : ajouté tel quel', () => {
        typeNames('Dupond Jean');
        addPlayerFromModal();
        review().querySelector('.bulk-review-check').checked = false;
        confirmPlayerReview();
        expect(players(1)).toEqual([['Dupond Jean', '']]);
    });

    test('club connu collé au nom (onglet Tableau) : séparé', () => {
        setAddPlayerMode('table', true);
        const cell = (col) => document.querySelector(`#apm-grid tbody tr input[data-col="${col}"]`)
            || document.querySelectorAll('#apm-grid tbody tr input')[['nom', 'prenom', 'club', 'division'].indexOf(col)];
        cell('nom').value = 'Durand Sophie Ctt Ciney';
        addPlayerFromModal();
        expect(review().textContent).toMatch(/Durand Sophie, club CTT Ciney/);
        confirmPlayerReview();
        expect(players(1)).toEqual([['Durand Sophie', 'CTT Ciney']]);
    });

    test('« ← Modifier la saisie » : retour sans rien perdre', () => {
        typeNames('Dupond Jean');
        addPlayerFromModal();
        backToAddPlayerInput();
        expect(review()).toBeNull();
        expect(document.getElementById('addPlayerNames').value).toBe('Dupond Jean');
        expect(players(1)).toEqual([]);
    });

    test('fermer la fenêtre pendant la vérification puis la rouvrir : saisie normale', () => {
        typeNames('Dupond Jean');
        addPlayerFromModal();
        closeAddPlayerModal();
        showAddPlayerModal(2);
        expect(review()).toBeNull();
        expect(document.getElementById('apm-panel-list').style.display).toBe('');
    });

    test('fichier CSV / Excel : passe par le même contrôle', () => {
        submitAddPlayerEntries([{ name: 'Dupond Jean', club: '', division: 2 }], 'file');
        expect(review()).not.toBeNull();
        confirmPlayerReview();
        expect(players(2)).toEqual([['Dupont Jean', 'CTT Ciney']]);
    });
});
