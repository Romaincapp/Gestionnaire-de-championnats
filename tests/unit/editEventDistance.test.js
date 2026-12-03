/**
 * @jest-environment jsdom
 *
 * ✏️ d'une épreuve (demande utilisateur) : la distance se change dans la fenêtre
 * d'édition et s'applique à toutes les séries de l'épreuve (imbriquées et à plat),
 * distances déjà parcourues recalculées, refusé pendant une course.
 */
const { loadModules, DEFAULT_ORDER } = require('../helpers/loadApp');

beforeAll(() => { loadModules(DEFAULT_ORDER); });

function setup() {
    try { localStorage.clear(); } catch (e) { /* ignore */ }
    championship.config = { numberOfDivisions: 1, numberOfCourts: 4 };
    championship.days = {
        1: {
            dayType: 'chrono', players: {}, matches: {},
            chronoData: {
                events: [{ id: 1, name: '50m Brasse', series: [
                    { id: 1, name: 'Série 1', eventId: 1, distance: 50, participants: [{ bib: 1, name: 'A', totalDistance: 100 }], results: [{ name: 'A', totalDistance: 100 }] },
                ] }],
                series: [{ id: 2, name: 'Série 2', eventId: 1, distance: 50, participants: [], results: [] }],
                participants: [], nextEventId: 2, nextSerieId: 3, nextParticipantId: 1,
            },
        },
    };
    document.body.innerHTML = '<div id="chrono-content-1"></div>';
}

beforeEach(setup);

test('le champ distance est pré-rempli et le nom suit la nouvelle distance', () => {
    window.editEventForDay(1, 1);
    const d = document.getElementById('editEventDistance-1-1');
    expect(d.value).toBe('50');
    d.value = '100';
    window.onEditEventDistanceInput(1, 1);
    expect(document.getElementById('editEventName-1-1').value).toBe('100m Brasse');
});

test('la sauvegarde applique la distance à toutes les séries et recalcule les distances parcourues', () => {
    window.editEventForDay(1, 1);
    document.getElementById('editEventDistance-1-1').value = '100';
    window.onEditEventDistanceInput(1, 1);
    window.saveEditedEvent(1, 1);
    const cd = championship.days[1].chronoData;
    expect(cd.events[0].distance).toBe(100);
    expect(cd.events[0].name).toBe('100m Brasse');
    expect(cd.events[0].series[0].distance).toBe(100);
    expect(cd.series[0].distance).toBe(100);
    expect(cd.events[0].series[0].participants[0].totalDistance).toBe(200);
    expect(cd.events[0].series[0].results[0].totalDistance).toBe(200);
});

test('distance invalide refusée, rien ne change', () => {
    window.editEventForDay(1, 1);
    document.getElementById('editEventDistance-1-1').value = '-5';
    window.saveEditedEvent(1, 1);
    expect(championship.days[1].chronoData.events[0].series[0].distance).toBe(50);
});

test('distances différentes : champ vide = inchangé', () => {
    championship.days[1].chronoData.series[0].distance = 25;
    window.editEventForDay(1, 1);
    const d = document.getElementById('editEventDistance-1-1');
    expect(d.value).toBe('');
    expect(d.placeholder).toContain('25, 50');
    window.saveEditedEvent(1, 1);
    expect(championship.days[1].chronoData.series[0].distance).toBe(25);
    expect(championship.days[1].chronoData.events[0].series[0].distance).toBe(50);
});

test('refusé pendant une course de l\'épreuve', () => {
    window.raceData = window.raceData || {};
    const prev = window.raceData.currentSerie;
    window.raceData.currentSerie = { id: 2, dayNumber: 1, isRunning: true };
    window.editEventForDay(1, 1);
    document.getElementById('editEventDistance-1-1').value = '100';
    window.saveEditedEvent(1, 1);
    expect(championship.days[1].chronoData.series[0].distance).toBe(50);
    window.raceData.currentSerie = prev;
});
