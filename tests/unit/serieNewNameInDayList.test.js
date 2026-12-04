/**
 * @jest-environment jsdom
 *
 * Demande utilisateur : un nom nouveau tapé dans « ✏️ Éditer la série » n'allait que
 * dans la série, pas dans « Participants disponibles » (impossible de le placer dans une
 * autre série depuis la liste, absent du décompte). Il y est maintenant ajouté, avec sa
 * série affichée sur sa ligne.
 */
const { loadModules, DEFAULT_ORDER } = require('../helpers/loadApp');

beforeAll(() => loadModules(DEFAULT_ORDER));

beforeEach(() => {
    window.alert = jest.fn();
    window.confirm = jest.fn(() => true);
    championship.config = { numberOfDivisions: 1, numberOfCourts: 4 };
    championship.currentDay = 1;
    championship.days = { 1: { dayType: 'chrono', players: {}, matches: {}, chronoData: {
        events: [{ id: 1, name: '50m libre', series: [] }],
        series: [{ id: 10, name: 'Série 1', eventId: 1, sportType: 'swimming', distance: 50, participants: [], status: 'pending' }],
        participants: [{ id: 1, name: 'Alice', bib: 1, club: 'Club A', category: '' }],
        nextEventId: 2, nextSerieId: 11, nextParticipantId: 2,
    } } };
    document.body.innerHTML = '<div id="chrono-content-1"></div>';
});

const cd = () => championship.days[1].chronoData;

function addInEditor(name, club) {
    editChronoSerie(1, 10);
    document.getElementById('se-add-1').value = name;
    addSerieEditorRow(1, 10);
    const row = [...document.querySelectorAll('#se-table-1 tbody tr')].pop();
    if (club) row.querySelector('.se-club').value = club;
    saveChronoSerieEditor(1, 10);
}

test('nom nouveau : ajouté à la série ET à « Participants disponibles », sans doublon', () => {
    addInEditor('Bob Durand', 'Club B');
    expect(cd().series[0].participants.map(p => p.name)).toEqual(['Bob Durand']);
    const bob = cd().participants.find(p => p.name === 'Bob Durand');
    expect(bob).toMatchObject({ club: 'Club B' });
    expect(bob.bib).toBe(cd().series[0].participants[0].bib);
    expect(cd().participants).toHaveLength(2);
});

test('nom déjà dans la liste : placé dans la série, la liste ne change pas', () => {
    addInEditor('Alice');
    expect(cd().series[0].participants.map(p => p.name)).toEqual(['Alice']);
    expect(cd().participants).toHaveLength(1);
});

test('la ligne de la liste montre l\'épreuve et la série', () => {
    addInEditor('Bob Durand');
    addInEditor('Alice');
    window.refreshChronoDisplay(1);
    const info = (p) => document.getElementById('participant-row-1-' + p.id).querySelector('.participant-entry-info');
    const bob = cd().participants.find(p => p.name === 'Bob Durand');
    expect(info(bob).textContent).toBe('🎯 50m libre · Série 1');
    expect(info(cd().participants[0]).textContent).toBe('🎯 50m libre · Série 1');
    expect(addParticipantToDayList(cd(), { name: 'bob durand' })).toBe(bob);
});
