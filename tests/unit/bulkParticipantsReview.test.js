/**
 * @jest-environment jsdom
 *
 * « ➕ Ajouter des participants » (journée Courses) : contrôle des noms et des clubs
 * à l'ajout. Corrections sûres faites d'office, cas douteux à cocher.
 */
const { loadModules, DEFAULT_ORDER } = require('../helpers/loadApp');

beforeAll(() => {
    loadModules(DEFAULT_ORDER);
});

beforeEach(() => {
    try { localStorage.clear(); } catch (e) { /* ignore */ }
    document.body.innerHTML = '<div id="chrono-content-1"></div>';
    championship.config = { numberOfDivisions: 1, numberOfCourts: 1 };
    championship.days = {
        1: { dayType: 'chrono', players: {}, matches: {},
             chronoData: { events: [], series: [], participants: [
                 { id: 1, name: 'Dupont Jean', club: 'CN Namur', bib: 1 },
                 { id: 2, name: 'Léa Martin', club: 'Aquaphiles SRA', bib: 2 }
             ], nextEventId: 1, nextSerieId: 1, nextParticipantId: 3 } },
    };
    window.showAddParticipantManualModal(1);
    window.setBulkParticipantsMode(1, 'list');
});
afterEach(() => window.closeAddParticipantsModal(1));

const cd = () => championship.days[1].chronoData;
const names = () => cd().participants.map(p => [p.name, p.club]);
const typeList = (text) => { document.getElementById('bulk-participants-1').value = text; };
const review = () => document.getElementById('bulk-review-1');

describe('corrections sûres, sans question', () => {
    test('club écrit autrement → orthographe connue ; nom inversé / sans accent → nom connu (doublon)', () => {
        typeList('Paul Petit, cn namur\nMartin Lea\nRoux Anne, AQUAPHILES sra');
        window.saveBulkParticipantsForDay(1);
        expect(review()).toBeNull();
        expect(names()).toEqual([
            ['Dupont Jean', 'CN Namur'], ['Léa Martin', 'Aquaphiles SRA'],
            ['Paul Petit', 'CN Namur'], ['Roux Anne', 'Aquaphiles SRA']
        ]); // « Martin Lea » = Léa Martin déjà inscrite : doublon ignoré
    });

    test('club manquant : repris de la même personne ailleurs', () => {
        championship.days[1].chronoData.participants = [];
        championship.days[2] = { dayType: 'chrono', chronoData: { events: [], series: [], participants: [{ id: 1, name: 'Dupont Jean', club: 'CN Namur' }] } };
        typeList('Jean Dupont');
        window.saveBulkParticipantsForDay(1);
        expect(names()).toEqual([['Dupont Jean', 'CN Namur']]);
    });

    test('ligne de natation : seul le nom est corrigé, l\'épreuve et le temps restent', () => {
        typeList('Jean Dupont 100m libre 1:05.30');
        window.saveBulkParticipantsForDay(1);
        expect(cd().participants[2].name).toBe('Dupont Jean 100m Libre 1:05.30');
        expect(cd().participants[2].club).toBe('CN Namur');
    });
});

describe('cas douteux : panneau à cocher', () => {
    test('faute de frappe dans le nom → proposé (coché), appliqué à la validation', () => {
        typeList('Dupond Jean');
        window.saveBulkParticipantsForDay(1);
        expect(review()).not.toBeNull();
        expect(cd().participants).toHaveLength(2); // rien d'ajouté avant validation
        const items = [...review().querySelectorAll('li')].map(li => li.textContent);
        expect(items[0]).toMatch(/Dupond Jean.*Dupont Jean.*CN Namur/);
        expect(review().querySelector('.bulk-review-check').checked).toBe(true);
        window.confirmBulkReview(1);
        expect(names()).toHaveLength(2); // devenu Dupont Jean, déjà inscrit
    });

    test('décoché : la ligne est ajoutée telle quelle', () => {
        typeList('Dupond Jean');
        window.saveBulkParticipantsForDay(1);
        review().querySelector('.bulk-review-check').checked = false;
        window.confirmBulkReview(1);
        expect(names()).toContainEqual(['Dupond Jean', '']);
    });

    test('club connu collé au nom → nom et club séparés', () => {
        typeList('Durand Sophie Cn Namur');
        window.saveBulkParticipantsForDay(1);
        expect(review().textContent).toMatch(/Durand Sophie, club CN Namur/);
        window.confirmBulkReview(1);
        expect(names()).toContainEqual(['Durand Sophie', 'CN Namur']);
    });

    test('club proche d\'un club connu → proposé', () => {
        typeList('Roux Anne, Aquaphiles');
        window.saveBulkParticipantsForDay(1);
        expect(review().textContent).toMatch(/Aquaphiles.*Aquaphiles SRA/);
        window.confirmBulkReview(1);
        expect(names()).toContainEqual(['Roux Anne', 'Aquaphiles SRA']);
    });

    test('dans le même ajout : la 2e orthographe est rapprochée de la 1re', () => {
        typeList('Bernard Camille 50m brasse\nBernart Camille 100m libre');
        window.saveBulkParticipantsForDay(1);
        expect(review().textContent).toMatch(/Bernart Camille.*Bernard Camille/);
        window.confirmBulkReview(1);
        expect(cd().participants.map(p => p.name)).toContain('Bernard Camille 100m Libre');
    });

    test('« ← Modifier la saisie » : retour à la saisie, rien de perdu ni d\'ajouté', () => {
        typeList('Dupond Jean');
        window.saveBulkParticipantsForDay(1);
        expect(document.getElementById('bulk-panel-list-1').style.display).toBe('none');
        window.backToBulkInput(1);
        expect(review()).toBeNull();
        expect(document.getElementById('bulk-panel-list-1').style.display).toBe('');
        expect(document.getElementById('bulk-participants-1').value).toBe('Dupond Jean');
        expect(cd().participants).toHaveLength(2);
    });

    test('personne inconnue et club nouveau : ajout direct, sans question', () => {
        typeList('Lefebvre Hugo, Gai Séjour\nNguyen Linh');
        window.saveBulkParticipantsForDay(1);
        expect(review()).toBeNull();
        expect(names()).toContainEqual(['Lefebvre Hugo', 'Gai Séjour']);
        expect(names()).toContainEqual(['Nguyen Linh', '']);
    });
});

describe('une suggestion par personne, pour toutes ses lignes', () => {
    test('nageur à 3 épreuves avec une faute : 1 seule question, les 3 lignes corrigées', () => {
        typeList('Dupond Jean 50m brasse\nDupond Jean 100m libre\nDupond Jean 50m dos');
        window.saveBulkParticipantsForDay(1);
        expect(review().querySelectorAll('li')).toHaveLength(1);
        expect(review().textContent).toMatch(/lignes 1, 2, 3/);
        window.confirmBulkReview(1);
        const added = cd().participants.slice(2);
        expect(added.map(p => p.name)).toEqual(['Dupont Jean 50m Brasse', 'Dupont Jean 100m Libre', 'Dupont Jean 50m Dos']);
        expect(added.every(p => p.club === 'CN Namur')).toBe(true);
    });

    test('même club presque connu sur plusieurs lignes : 1 question, toutes corrigées', () => {
        typeList('Roux Anne, Aquaphiles\nBlanc Eva, Aquaphiles');
        window.saveBulkParticipantsForDay(1);
        expect(review().querySelectorAll('li')).toHaveLength(1);
        window.confirmBulkReview(1);
        expect(names().slice(2)).toEqual([['Roux Anne', 'Aquaphiles SRA'], ['Blanc Eva', 'Aquaphiles SRA']]);
    });
});

test('boutons du panneau dans la barre du bas, retirés au retour à la saisie', () => {
    typeList('Dupond Jean');
    window.saveBulkParticipantsForDay(1);
    const footer = () => [...document.querySelectorAll('#bulk-footer-1 button')].filter(b => b.style.display !== 'none').map(b => b.textContent);
    expect(footer()).toEqual(['← Modifier la saisie', 'Annuler', '💾 Ajouter']);
    window.backToBulkInput(1);
    expect(footer()).toEqual(['Annuler', '💾 Ajouter']);
});

describe('pas de fausse correction', () => {
    test('seule la casse diffère d\'un nom connu : la saisie mise en forme est gardée', () => {
        cd().participants.push({ id: 9, name: 'Dominique Chloe-alex', club: '', bib: 9 });
        const r = window.analyzeNewParticipants([{ name: 'Dominique Chloe-Alex', club: '' }]);
        expect(r.autoFixes).toEqual([]);
        expect(r.entries[0].name).toBe('Dominique Chloe-Alex');
    });

    test('ligne avec des chiffres (temps mal lu) : pas de « club collé au nom »', () => {
        const r = window.analyzeNewParticipants([{ name: 'Cn Namur. Durand Sophie. Libre. 01:02,00', club: '' }]);
        expect(r.suggestions.filter(s => s.kind === 'split')).toEqual([]);
    });
});
