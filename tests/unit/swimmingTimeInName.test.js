/**
 * @jest-environment jsdom
 *
 * « Thierry 1min25 » (demande utilisateur) : « 🏁 Séries automatiques » ne lisait pas
 * certains temps écrits à la main (1min25, 1 min 25, 1m25, 45 sec, 1'25…) ; ils restaient
 * dans le nom. Ces formats sont maintenant lus comme temps d'engagement, et un nom qui
 * contient encore un temps est signalé (liste des participants, « 🔤 Harmoniser les noms »).
 */
const { loadModules, DEFAULT_ORDER } = require('../helpers/loadApp');

beforeAll(() => loadModules(DEFAULT_ORDER));

const parse = (line) => { const e = parseSwimmingEntry(line); return e && [e.swimmerName, e.timeMs]; };

describe('temps écrits à la main', () => {
    test.each([
        ['Thierry 50m Brasse 1min25', ['Thierry', 85000]],
        ['Thierry 50m Brasse 1min25,30', ['Thierry', 85300]],
        ['Dupont Léa 25m Dos 1 min 05', ['Dupont Léa', 65000]],
        ['Martin Tom 50m libre 1mn25', ['Martin Tom', 85000]],
        ['Durand Bob 100m dos 1min25s30', ['Durand Bob', 85300]],
        ['Leroy Ana 50m Brasse 1min', ['Leroy Ana', 60000]],
        ['Petit Zoé 25m dos 45s', ['Petit Zoé', 45000]],
        ['Petit Zoé 25m dos 45 sec', ['Petit Zoé', 45000]],
        ['Petit Zoé 25m dos 32,50 s', ['Petit Zoé', 32500]],
        ['Roux Ana 50m brasse 1m25', ['Roux Ana', 85000]],
        ["Roux Ana 50m brasse 1'25", ['Roux Ana', 85000]],
        ['Roux Ana 25m brasse 32"', ['Roux Ana', 32000]],
    ])('%s', (line, expected) => {
        expect(parse(line)).toEqual(expected);
    });

    test('formats déjà lus inchangés ; un nom avec « Sec » ou un numéro reste intact', () => {
        expect(parse('Blanc Max 50m Libre 0:01:25,30')).toEqual(['Blanc Max', 85300]);
        expect(parse('Blanc Max 50m Libre 32,50')).toEqual(['Blanc Max', 32500]);
        expect(parse("Blanc Max 50m Libre 1'05\"30")).toEqual(['Blanc Max', 65300]);
        expect(parse('Sophie Sec 50m dos 1:05')).toEqual(['Sophie Sec', 65000]);
        expect(parse('Equipe 1 4x50m libre 2:10')).toEqual(['Equipe 1', 130000]);
        expect(parse('Jean Simon 50m Dos')).toEqual(['Jean Simon', 0]);
    });
});

test('swimmingNameTimeResidue : temps trouvé dans un nom, pas un simple numéro', () => {
    expect(swimmingNameTimeResidue('Thierry 1min25')).toBe('1min 25');
    expect(swimmingNameTimeResidue('Léa 0:45')).toBe('0:45');
    expect(swimmingNameTimeResidue('Tom 32"50')).toBe('32"50');
    ['Equipe 1', 'Nageur 12', 'Martin', 'Jean Sec', ''].forEach(n => expect(swimmingNameTimeResidue(n)).toBe(''));
});

describe('journée natation', () => {
    const cd = () => championship.days[1].chronoData;
    beforeEach(() => {
        championship.config = { numberOfDivisions: 1, numberOfCourts: 4 };
        championship.days = { 1: { dayType: 'chrono', players: {}, matches: {}, chronoData: {
            events: [{ id: 1, name: '50m brasse', series: [] }], series: [],
            participants: [
                { id: 1, name: 'Thierry 50m brasse 1min25', club: '', bib: 1 },
                { id: 2, name: 'Anne Martin 50m brasse 40.10', club: '', bib: 2 },
            ],
            nextEventId: 2, nextSerieId: 1, nextParticipantId: 3,
        } } };
        window.generateSwimmingSeries(1, 1, 5);
        document.body.innerHTML = '<div id="chrono-content-1"></div>';
    });

    test('séries automatiques : nom propre et temps d\'engagement', () => {
        const thierry = cd().participants.find(p => p.swimRaw === 'Thierry 50m brasse 1min25');
        expect(thierry.name).toBe('Thierry');
        expect(thierry.seedTimeMs).toBe(85000);
    });

    test('nom abîmé par une ancienne lecture : signalé, puis réparé en relançant les séries automatiques', () => {
        const thierry = cd().participants.find(p => p.swimRaw === 'Thierry 50m brasse 1min25');
        thierry.name = 'Thierry 1min25';
        thierry.seedTimeMs = 0;
        window.refreshChronoDisplay(1);
        const rows = [...document.querySelectorAll('[id^="participant-row-1-"]')];
        expect(rows[0].textContent).toContain('Thierry 1min25');
        expect(rows[0].classList.contains('pt-warning')).toBe(true);
        expect(rows[0].querySelector('.participant-time-in-name').getAttribute('title')).toContain('« 1min 25 » ressemble à un temps');
        expect(document.querySelectorAll('.participant-time-in-name')).toHaveLength(1);

        window.generateSwimmingSeries(1, 1, 5);
        const again = cd().participants.find(p => p.swimRaw === 'Thierry 50m brasse 1min25');
        expect(again.name).toBe('Thierry');
        expect(again.seedTimeMs).toBe(85000);
    });

    test('une correction ✏️ sans temps reste gardée à la régénération', () => {
        cd().participants.find(p => p.swimRaw === 'Thierry 50m brasse 1min25').name = 'Thierry Dupont';
        window.generateSwimmingSeries(1, 1, 5);
        expect(cd().participants.find(p => p.swimRaw === 'Thierry 50m brasse 1min25').name).toBe('Thierry Dupont');
    });

    test('lignes brutes pas encore réparties : leur temps n\'est pas signalé', () => {
        cd().participants = [{ id: 1, name: 'Thierry 50m brasse 1min25', club: '', bib: 1 }];
        cd().events[0].series = [];
        window.refreshChronoDisplay(1);
        expect(document.querySelector('.participant-time-in-name')).toBeNull();
    });

    test('« 🔤 Harmoniser les noms » propose le nom sans le temps et le corrige partout', () => {
        cd().participants.find(p => p.swimRaw === 'Thierry 50m brasse 1min25').name = 'Thierry 1min25';
        cd().events[0].series.forEach(s => s.participants.forEach(p => { if (p.name === 'Thierry') p.name = 'Thierry 1min25'; }));
        expect(findNamesWithTime(collectNamesForTest())).toEqual([
            { name: 'Thierry 1min25', count: expect.any(Number), residue: '1min 25', suggestion: 'Thierry' },
        ]);
        showNameHarmonizationModal();
        expect(document.querySelector('.harmo-time-name').value).toBe('Thierry');
        applyNameHarmonization();
        expect(document.getElementById('nameHarmonizationModal')).toBeNull();
        expect(cd().participants.some(p => p.name === 'Thierry 1min25')).toBe(false);
        expect(cd().events[0].series[0].participants.some(p => p.name === 'Thierry')).toBe(true);
    });

    function collectNamesForTest() {
        return cd().participants.map(p => ({ name: p.name, count: 1 }));
    }
});

describe('contrôle à l\'ajout des participants (« 🔍 À vérifier »)', () => {
    beforeEach(() => {
        championship.config = { numberOfDivisions: 1, numberOfCourts: 1 };
        championship.days = { 1: { dayType: 'chrono', players: {}, matches: {}, chronoData: { events: [], series: [], participants: [] } } };
    });
    const timeSuggestions = (r) => r.suggestions.filter(s => s.kind === 'time');

    test('ligne sans épreuve avec un temps : signalée (décochée : distance sans doute oubliée), nom proposé sans le temps', () => {
        const entries = [{ name: 'Thierry 1min25', club: '' }, { name: 'Anne Martin', club: '' }];
        const r = analyzeNewParticipants(entries);
        const [t] = timeSuggestions(r);
        expect(timeSuggestions(r)).toHaveLength(1);
        expect(t).toMatchObject({ from: 'Thierry 1min25', to: 'Thierry', checked: false, indexes: [0] });
        expect(t.reason).toMatch(/sans épreuve/);
        expect(applyParticipantSuggestions(r.entries, r.suggestions, [t.id])[0].name).toBe('Thierry');
        // Décochée : ligne gardée telle quelle
        expect(applyParticipantSuggestions(r.entries, r.suggestions, [])[0].name).toBe('Thierry 1min25');
    });

    test('ligne de natation dont le temps est lu : rien à signaler', () => {
        const r = analyzeNewParticipants([{ name: 'Thierry 50m brasse 1min25', club: '' }, { name: 'Léa Petit 25m dos 45 sec', club: '' }]);
        expect(timeSuggestions(r)).toEqual([]);
    });

    test('ligne de natation avec un temps illisible : signalée, le reste de la ligne gardé', () => {
        const r = analyzeNewParticipants([{ name: 'Thierry 1min75 50m brasse', club: '' }]);
        const [t] = timeSuggestions(r);
        expect(t.reason).toMatch(/non compris/);
        expect(t.checked).toBe(true);
        const fixed = applyParticipantSuggestions(r.entries, r.suggestions, [t.id])[0].name;
        expect(fixed).toMatch(/^Thierry .*50m brasse$/);
        expect(swimmingNameTimeResidue(parseSwimmingEntry(fixed).swimmerName)).toBe('');
    });

    test('simple numéro dans un nom : pas signalé', () => {
        expect(timeSuggestions(analyzeNewParticipants([{ name: 'Equipe 1', club: '' }, { name: 'Relais 12', club: '' }]))).toEqual([]);
    });

    test('dans la fenêtre : le panneau « À vérifier » s\'ouvre avant l\'ajout', () => {
        document.body.innerHTML = '';
        showAddParticipantManualModal(1);
        setBulkParticipantsMode(1, 'list');
        document.getElementById('bulk-participants-1').value = 'Thierry 1min25\nAnne Martin';
        saveBulkParticipantsForDay(1);
        expect(championship.days[1].chronoData.participants).toHaveLength(0);
        expect(document.getElementById('bulk-review-1').textContent).toContain('« Thierry 1min25 » → « Thierry »');
        document.querySelector('#bulk-review-1 .bulk-review-check').checked = true;
        confirmBulkReview(1);
        expect(championship.days[1].chronoData.participants.map(p => p.name).sort()).toEqual(['Anne Martin', 'Thierry']);
    });
});
