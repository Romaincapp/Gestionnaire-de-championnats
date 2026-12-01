/**
 * @jest-environment jsdom
 *
 * Compétition 100 % Courses : le 💾 de la barre d'une journée Courses ouvre un menu
 * « Cette journée » / « Tout le championnat », et « 📥 Importer ▾ » propose aussi
 * « Un championnat », « Plusieurs journées » et « Ajouter à la suite ».
 * Avant, ces exports/imports complets n'existaient que dans les journées Matchs :
 * impossible de sauvegarder J1 + J2 en un seul fichier.
 */
const { loadModules, DEFAULT_ORDER } = require('../helpers/loadApp');

beforeAll(() => {
    loadModules([...DEFAULT_ORDER, 'init']);
});

const emptyCd = () => ({ events: [], series: [], participants: [], nextEventId: 1, nextSerieId: 1, nextParticipantId: 1 });

beforeEach(() => {
    window.closeActionMenu && window.closeActionMenu(false);
    window.championship.days = {
        1: { dayType: 'chrono', players: {}, matches: {}, chronoData: Object.assign(emptyCd(), { participants: [{ id: 1, name: 'A' }] }) },
        2: { dayType: 'chrono', players: {}, matches: {}, chronoData: emptyCd() },
    };
    document.body.innerHTML = '<button id="exp">💾 ▾</button><button id="imp">📥 Importer ▾</button>';
    window.exportChronoDataForDay = jest.fn();
    window.exportChampionship = jest.fn();
    window.openChampionshipImportPicker = jest.fn();
    window.openMultiDayImportPicker = jest.fn();
    window.openAppendDaysPicker = jest.fn();
});

const items = (id) => [...document.getElementById(id).querySelectorAll('[role="menuitem"]')];
const labelOf = (b) => b.querySelector('.am-label').textContent;

test('💾 d\'une journée Courses avec contenu : cette journée ou tout le championnat', () => {
    window.toggleChronoExportMenu(1, document.getElementById('exp'));
    const its = items('exportMenu');
    expect(its.map(labelOf)).toEqual(['Cette journée (J1)', 'Tout le championnat']);
    its[0].click();
    expect(window.exportChronoDataForDay).toHaveBeenCalledWith(1);
    window.toggleChronoExportMenu(1, document.getElementById('exp'));
    items('exportMenu')[1].click();
    expect(window.exportChampionship).toHaveBeenCalled();
});

test('journée vide : seul « Tout le championnat » est proposé', () => {
    window.toggleChronoExportMenu(2, document.getElementById('exp'));
    expect(items('exportMenu').map(labelOf)).toEqual(['Tout le championnat']);
});

test('le bouton 💾 de la barre Courses ouvre le menu (toujours visible)', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../../src/multisport.iife.js'), 'utf8');
    expect(src).toContain('toggleChronoExportMenu(\' + dayNumber + \', this)');
    expect(src).not.toMatch(/onclick="exportChronoDataForDay\(/);
});

test('📥 Importer ▾ d\'une journée Courses propose les imports de championnat', () => {
    window.toggleImportMenu(2, document.getElementById('imp'), 'chrono');
    const labels = items('importMenu').map(labelOf);
    expect(labels).toEqual(expect.arrayContaining(['Une compétition', 'Un championnat', 'Plusieurs journées', 'Ajouter à la suite']));
    items('importMenu').find((b) => labelOf(b) === 'Un championnat').click();
    expect(window.openChampionshipImportPicker).toHaveBeenCalled();
});
