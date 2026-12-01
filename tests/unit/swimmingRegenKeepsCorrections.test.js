// Non-régression : relancer « 🏁 Séries automatiques » (par ex. après avoir ajouté
// des participants) relisait les lignes d'origine des fiches générées et effaçait
// les corrections faites entre-temps (✏️, Harmoniser les noms / les clubs).
const { loadModules } = require('../helpers/loadApp');

beforeAll(() => { loadModules(); });

const cd = () => championship.days[1].chronoData;
const names = () => cd().participants.map(p => [p.name, p.club]);
const serieNames = () => cd().events[0].series[0].participants.map(p => [p.name, p.club]);

beforeEach(() => {
    championship.config = { numberOfDivisions: 1, numberOfCourts: 4 };
    championship.days = {
        1: {
            dayType: 'chrono', players: {}, matches: {},
            chronoData: {
                events: [{ id: 1, name: '50m Brasse', series: [] }], series: [],
                nextEventId: 2, nextSerieId: 1, nextParticipantId: 3,
                participants: [
                    { id: 1, name: 'Dupont Jean 50m Brasse 45.20', club: '', category: '', bib: 1 },
                    { id: 2, name: 'Martin Lea 50m Brasse 50.00', club: 'USBW', category: '', bib: 2 }
                ]
            }
        }
    };
    window.generateSwimmingSeries(1, 1, 5);
});

test('nom et club corrigés (harmonisation) gardés après ajout + régénération', () => {
    window.renameNameEverywhere('Dupont Jean', 'Dupond Jean');
    window.assignClubToOrphan({ day: 1, name: 'Dupond Jean', newName: 'Dupond Jean', club: 'CN Namur' });
    window.renameClubEverywhere('USBW', 'US Bruxelles');

    cd().participants.push({ id: 99, name: 'Petit Paul 50m Brasse 48.00', club: '', bib: 50 });
    window.generateSwimmingSeries(1, 1, 5);

    expect(names()).toEqual(expect.arrayContaining([
        ['Dupond Jean', 'CN Namur'], ['Martin Lea', 'US Bruxelles'], ['Petit Paul', '']
    ]));
    expect(cd().participants).toHaveLength(3);
    expect(serieNames()).toEqual(expect.arrayContaining([['Dupond Jean', 'CN Namur'], ['Martin Lea', 'US Bruxelles']]));
});

test('correction ✏️ (nom, club, catégorie) gardée ; dossard inchangé', () => {
    const fiche = cd().participants.find(p => p.name === 'Martin Lea');
    const bib = fiche.bib;
    fiche.name = 'Martin Léa'; fiche.club = 'CN Liège'; fiche.category = 'Solo';

    window.generateSwimmingSeries(1, 1, 5);

    const after = cd().participants.find(p => p.name === 'Martin Léa');
    expect([after.club, after.category, after.bib]).toEqual(['CN Liège', 'Solo', bib]);
});

test('sans correction, la régénération ne change rien', () => {
    const before = names();
    window.generateSwimmingSeries(1, 1, 5);
    expect(names()).toEqual(before);
});
