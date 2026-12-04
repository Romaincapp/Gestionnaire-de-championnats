/**
 * @jest-environment jsdom
 *
 * Import croisé des deux formats d'export :
 * - « 🗂️ Un championnat » avec un export d'une journée Courses (raceData) affichait
 *   « Format de fichier non reconnu » : il crée maintenant une journée Courses ;
 * - « 📄 Une compétition » avec un championnat complet disait « version manquante »
 *   ou « données chrono introuvables » : il prend la première journée Courses.
 */
const fs = require('fs');
const path = require('path');
const { loadModules } = require('../helpers/loadApp');

const BODY = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8')
    .replace(/^[\s\S]*<body[^>]*>/, '').replace(/<\/body>[\s\S]*$/, '').replace(/<script[\s\S]*?<\/script>/g, '');
const fixture = (name) => fs.readFileSync(path.join(__dirname, '..', 'fixtures', name), 'utf8');

beforeAll(() => loadModules());

beforeEach(() => {
    window.alert = jest.fn();
    window.confirm = jest.fn(() => true);
    document.body.innerHTML = BODY;
    raceData.currentSerie = null;
    championship.config = { numberOfDivisions: 3, numberOfCourts: 4 };
    championship.days = { 1: { dayType: 'championship', players: { 1: [], 2: [], 3: [] }, matches: { 1: [], 2: [], 3: [] } } };
});

function readAsChampionship(text) {
    const OrigReader = window.FileReader;
    window.FileReader = function () {
        this.readAsText = () => this.onload({ target: { result: text } });
    };
    try {
        handleChampionshipImport({ target: { files: [new File([text], 'f.json')] } });
    } finally {
        window.FileReader = OrigReader;
    }
}

test('« Un championnat » accepte un export de journée Courses (raceData)', () => {
    const text = fixture('Natation Beauraing good (1).json');
    const source = JSON.parse(text).raceData;
    readAsChampionship(text);
    expect(window.alert).not.toHaveBeenCalled();
    const d1 = championship.days[1];
    expect(d1.dayType).toBe('chrono');
    expect(d1.chronoData.participants.length).toBe(source.participants.length);
    expect(d1.chronoData.events.length).toBe(source.events.length);
});

test('« Un championnat » refuse toujours un fichier sans données', () => {
    readAsChampionship(JSON.stringify({ foo: 1 }));
    expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('Format de fichier non reconnu'));
});

test('« Une compétition » trouve les données Courses d\'un championnat complet', () => {
    const data = JSON.parse(fixture('natation test 2.json'));
    const found = findChronoDataInImport(data);
    const chronoDay = Object.values(data.championship.days).find((d) => d.chronoData && d.chronoData.participants && d.chronoData.participants.length);
    expect(found).toBe(chronoDay.chronoData);
    expect(findChronoDataInImport({ raceData: { events: [] } })).toEqual({ events: [] });
    expect(findChronoDataInImport({ championship: { days: { 1: { dayType: 'championship' } } } })).toBeNull();
});
