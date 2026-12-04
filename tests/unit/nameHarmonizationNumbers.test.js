/**
 * @jest-environment jsdom
 *
 * « 🔤 Harmoniser les noms » proposait (coché d'office) de fusionner « Equipe 1 » et
 * « Equipe 2 », ou « Relais 12 » et « Relais 13 » : un chiffre différent comptait comme
 * une faute de frappe. Deux noms aux nombres différents sont maintenant deux entrées
 * différentes, comme dans « 🔍 Vérifier les noms ». Même règle pour les clubs.
 */
const { loadModules } = require('../helpers/loadApp');

beforeAll(() => loadModules());

function harmonizationGroups(names) {
    document.body.innerHTML = '';
    championship.config = { numberOfDivisions: 1, numberOfCourts: 1 };
    championship.days = { 1: { dayType: 'chrono', players: {}, matches: {}, chronoData: {
        events: [], series: [], participants: names.map((n, i) => ({ id: i + 1, name: n, bib: i + 1 })),
    } } };
    showNameHarmonizationModal();
    const groups = [...document.querySelectorAll('.harmo-variants')].map(e => e.value.split('||').sort());
    closeNameHarmonizationModal();
    return groups;
}

test('noms aux nombres différents : jamais proposés à la fusion', () => {
    expect(harmonizationGroups(['Equipe 1', 'Equipe 2', 'Relais 12', 'Relais 13', 'Martin', 'Martin 2'])).toEqual([]);
});

test('les fautes de frappe restent détectées, nombres compris', () => {
    expect(harmonizationGroups(['Dupont Jeanne', 'Dupont Jeane', 'Equipe 1', 'Equippe 1', 'Relais 07', 'Relais 7'])).toEqual([
        ['Dupont Jeane', 'Dupont Jeanne'],
        ['Equipe 1', 'Equippe 1'],
        ['Relais 07', 'Relais 7'],
    ]);
});

test('sameNameNumbers : ordre et zéros de tête sans importance', () => {
    expect(sameNameNumbers('Relais 1 2', '2 relais 1')).toBe(true);
    expect(sameNameNumbers('Relais 07', 'relais 7')).toBe(true);
    expect(sameNameNumbers('Martin', 'Martin 2')).toBe(false);
});

test('clubs : « CN Namur 1 » et « CN Namur 2 » ne sont pas des variantes', () => {
    championship.days = { 1: { dayType: 'chrono', players: {}, matches: {}, chronoData: {
        events: [], series: [], participants: [
            { id: 1, name: 'A', club: 'CN Namur 1' }, { id: 2, name: 'B', club: 'CN Namur 2' },
            { id: 3, name: 'C', club: 'CN Namurr 1' }, { id: 4, name: 'D', club: 'CN Namur' },
        ],
    } } };
    const groups = findClubVariantGroups([]).map(g => g.members.map(m => m.club).sort());
    expect(groups).toEqual([['CN Namur 1', 'CN Namurr 1']]);
});
