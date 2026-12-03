/**
 * @jest-environment jsdom
 *
 * « Participants disponibles » après « 🏁 Séries automatiques » (demande utilisateur) :
 * la liste n'a plus qu'une fiche nom + club par inscription. Sur la même ligne (pas en
 * dessous, pour ne pas prendre de place) : l'épreuve, le temps d'engagement, la série et
 * le couloir. Les lignes non placées sont signalées en tête. La liste s'agrandit à la
 * souris (poignée en bas à droite) et garde sa hauteur.
 */
const { loadModules, DEFAULT_ORDER } = require('../helpers/loadApp');

beforeAll(() => {
    loadModules(DEFAULT_ORDER);
});

const LINES = [
    'Anne Martin 50m libre 32.50',
    'Anne Martin 50m dos 40.10',
    'Bob Durand 50m libre 30.00',
    'Chloé Petit 100m brasse 45.00', // comprise, mais aucune épreuve « 100m brasse »
    'Ligne sans info',               // non comprise
];

beforeEach(() => {
    try { localStorage.clear(); } catch (e) { /* ignore */ }
    championship.config = { numberOfDivisions: 1, numberOfCourts: 4 };
    championship.days = {
        1: {
            dayType: 'chrono', players: {}, matches: {},
            chronoData: {
                events: [{ id: 1, name: '50m libre', series: [] }, { id: 2, name: '50m dos', series: [] }],
                series: [], participants: LINES.map((name, i) => ({ id: i + 1, name, club: '', bib: i + 1 })),
                nextEventId: 3, nextSerieId: 1, nextParticipantId: LINES.length + 1,
            },
        },
    };
    window.generateSwimmingSeries(1, 1, 5);
    document.body.innerHTML = '<div id="chrono-content-1"></div>';
    window.refreshChronoDisplay(1);
});

const cd = () => championship.days[1].chronoData;
const rows = () => [...document.querySelectorAll('[id^="participant-row-1-"]')];
const rowOf = (p) => document.getElementById('participant-row-1-' + p.id);
const infoOf = (p) => (rowOf(p).querySelector('.participant-entry-info') || { textContent: '' }).textContent.replace(/\s+/g, ' ').trim();

describe('ligne d\'infos d\'une inscription (même ligne)', () => {
    test('nageur inscrit dans 2 épreuves : épreuve, temps d\'engagement, série et couloir de chaque inscription', () => {
        const [libre, dos] = cd().participants.filter(p => p.name === 'Anne Martin');
        expect(infoOf(libre)).toBe('🎯 50m libre · ⏱ 32,50s · Série 1, couloir 4');
        expect(infoOf(dos)).toBe('🎯 50m dos · ⏱ 40,10s · Série 1, couloir 3');
        // Dans une cellule de la ligne du participant, pas dans un bloc en dessous
        expect(rowOf(libre).querySelector('.participant-entry-info').closest('td.pt-info')).not.toBeNull();
    });

    test('ligne d\'origine en info-bulle sur le nom', () => {
        const bob = cd().participants.find(p => p.name === 'Bob Durand');
        expect(rowOf(bob).querySelector('[title^="Ligne d\'origine"]').getAttribute('title')).toBe('Ligne d\'origine : Bob Durand 50m libre 30.00');
    });

    test('série et couloir lus en direct : nageur déplacé dans une autre série de l\'épreuve', () => {
        const serie1 = cd().events[0].series[0];
        serie1.participants = serie1.participants.filter(p => p.name !== 'Anne Martin');
        cd().series.push({ id: 99, name: 'Série 2', eventId: 1, laneMode: true, participants: [{ id: 500, name: 'Anne Martin', laneNumber: 2 }] });
        window.refreshChronoDisplay(1);
        const libre = cd().participants.find(p => p.name === 'Anne Martin' && p.swimEventId === 1);
        expect(infoOf(libre)).toBe('🎯 50m libre · ⏱ 32,50s · Série 2, couloir 2');
    });

    test('retiré de toutes les séries de son épreuve : « hors série »', () => {
        const serie1 = cd().events[0].series[0];
        serie1.participants = serie1.participants.filter(p => p.name !== 'Bob Durand');
        window.refreshChronoDisplay(1);
        const bob = cd().participants.find(p => p.name === 'Bob Durand');
        expect(infoOf(bob)).toBe('🎯 50m libre · ⏱ 30,00s · ⚠️ hors série');
    });
});

describe('lignes non placées', () => {
    test('signalées, avec la raison, et affichées en tête', () => {
        const order = rows().map(r => r.textContent);
        expect(order[0]).toContain('Chloé Petit 100m brasse');
        expect(order[1]).toContain('Ligne sans info');
        const [chloe, ligne] = rows().slice(0, 2).map(r => r.querySelector('.participant-unplaced'));
        expect(chloe.getAttribute('title')).toContain('aucune épreuve ne correspond');
        expect(ligne.getAttribute('title')).toContain('ligne non comprise');
        expect(document.querySelectorAll('.participant-unplaced')).toHaveLength(2);
    });

    test('liste sans « Séries automatiques » : ni infos ni badge', () => {
        cd().participants = [{ id: 1, name: 'Zoé Libre', club: '', bib: 1 }];
        cd().events.forEach(e => { e.series = []; });
        window.refreshChronoDisplay(1);
        expect(document.querySelector('.participant-entry-info')).toBeNull();
        expect(document.querySelector('.participant-unplaced')).toBeNull();
    });
});

describe('liste agrandissable à la souris', () => {
    const list = () => document.getElementById('participants-list-1');

    test('poignée de redimensionnement verticale', () => {
        expect(list().getAttribute('style')).toMatch(/resize:\s*vertical/);
    });

    test('la hauteur choisie est gardée après un rafraîchissement', () => {
        list().style.height = '420px'; // ce que fait la poignée du navigateur
        window.saveParticipantsListHeight(1, list());
        window.refreshChronoDisplay(1);
        expect(list().style.height).toBe('420px');
    });

    test('un simple clic dans la liste ne change pas la hauteur enregistrée', () => {
        window.saveParticipantsListHeight(1, list());
        expect(localStorage.getItem('chronoParticipantsListHeight')).toBeNull();
    });
});

describe('tableau des participants (façon « data table »)', () => {
    beforeAll(() => { loadModules(['players', 'init']); });
    const wrap = () => document.querySelector('.participant-table-wrap');
    const checkRow = (p) => {
        const cb = rowOf(p).querySelector('.participant-check-1');
        cb.checked = true;
        window.onPlayerRowSelect(cb);
    };

    test('colonnes : sélection, dossard, participant, club, épreuve · série · couloir, actions', () => {
        expect([...wrap().querySelectorAll('thead th')].map(th => th.textContent.replace(/[↕↑↓]/g, '').trim()))
            .toEqual(['', '#', 'Participant', 'Club', 'Épreuve · série · couloir', 'Actions']);
    });

    test('actions groupées (club, série, retrait) visibles seulement avec une sélection', () => {
        const groupActions = () => [...wrap().querySelectorAll('.pt-needs-selection, .pt-bulk-delete')];
        expect(groupActions().length).toBeGreaterThanOrEqual(3);
        expect(groupActions().every(el => el.hidden)).toBe(true);
        checkRow(cd().participants[0]);
        expect(groupActions().every(el => !el.hidden)).toBe(true);
        expect(wrap().querySelector('.pt-count').textContent).toBe('1 sur 5 sélectionné');
        expect(wrap().querySelector('.pt-bulk-delete').textContent).toBe('🗑️ Retirer de la liste (1)');
    });

    test('tri par dossard : numérique (2 avant 10)', () => {
        cd().participants[0].bib = 10;
        window.refreshChronoDisplay(1);
        const th = [...wrap().querySelectorAll('thead th')].find(h => h.dataset.col === 'bib');
        th.querySelector('.pt-sort').click();
        const bibs = [...wrap().querySelectorAll('tbody td.pt-bib')].map(td => td.textContent.trim());
        expect(bibs.indexOf('10')).toBeGreaterThan(bibs.indexOf('2'));
    });

    test('menu « ⋯ » : Modifier, Ajouter à une série, Retirer de la liste', () => {
        const p = cd().participants.find(x => x.name === 'Bob Durand');
        rowOf(p).querySelector('.pt-menu-btn').click();
        expect([...document.querySelectorAll('#participantRowMenu [role="menuitem"] .am-label')].map(e => e.textContent))
            .toEqual(['Modifier', 'Ajouter à une série', 'Retirer de la liste']);
        window.closeActionMenu(false);
    });

    test('« Modifier » : édition dans la ligne du tableau (une cellule sur toute la largeur)', () => {
        const p = cd().participants.find(x => x.name === 'Bob Durand');
        window.editParticipantInfo(1, p.id);
        const cell = rowOf(p).querySelector('td[colspan]');
        expect(cell.getAttribute('colspan')).toBe('6');
        expect(cell.querySelector('#edit-pname-1-' + p.id).value).toBe('Bob Durand');
    });

    const inSeries = (name) => cd().events.flatMap(e => e.series).filter(s => s.participants.some(p => p.name === name)).length;

    test('retirer une personne placée : fenêtre de choix ; « liste seulement » garde les séries', () => {
        window.confirm = jest.fn(() => true);
        const placed = cd().participants.find(x => x.name === 'Bob Durand');
        const seriesBefore = JSON.stringify(cd().events.map(e => e.series));
        checkRow(placed);
        checkRow(cd().participants.find(x => x.name === 'Ligne sans info'));
        expect(window.removeSelectedParticipants(1)).toBeUndefined();
        expect(window.confirm).not.toHaveBeenCalled();
        const dialog = document.getElementById('removeParticipantsDialog');
        expect(dialog.textContent).toMatch(/ces 2 participants/);
        expect(dialog.textContent).toMatch(/Bob Durand — 50m libre, Série 1/);
        [...dialog.querySelectorAll('button')].find(b => /liste seulement/.test(b.textContent)).click();
        expect(document.getElementById('removeParticipantsDialog')).toBeNull();
        expect(cd().participants.map(x => x.name)).not.toContain('Bob Durand');
        expect(cd().participants.map(x => x.name)).not.toContain('Ligne sans info');
        expect(JSON.stringify(cd().events.map(e => e.series))).toBe(seriesBefore);
    });

    test('« Retirer aussi des séries » : la personne et son résultat quittent sa série', () => {
        const bob = cd().participants.find(x => x.name === 'Bob Durand');
        const serie = cd().events[0].series.find(s => s.participants.some(p => p.name === 'Bob Durand'));
        serie.results = [{ name: 'Bob Durand', time: 30000 }];
        expect(window.removeParticipantsFromPool(1, [bob.id])).toBeNull();
        expect(document.getElementById('removeParticipantsDialog').textContent).toMatch(/résultat déjà saisi/);
        [...document.querySelectorAll('#removeParticipantsDialog button')].find(b => /aussi des séries/.test(b.textContent)).click();
        expect(cd().participants.map(x => x.name)).not.toContain('Bob Durand');
        expect(inSeries('Bob Durand')).toBe(0);
        expect(serie.results).toHaveLength(0);
    });

    test('nageur dans 2 épreuves : retirer une seule fiche ne touche que la série de son épreuve', () => {
        const [libre] = cd().participants.filter(p => p.name === 'Anne Martin');
        expect(inSeries('Anne Martin')).toBe(2);
        expect(window.removeParticipantsFromPool(1, [libre.id], 'series')).toBe(true);
        expect(inSeries('Anne Martin')).toBe(1);
        expect(cd().events[1].series[0].participants.map(p => p.name)).toContain('Anne Martin');
        expect(cd().participants.filter(p => p.name === 'Anne Martin')).toHaveLength(1);
    });

    test('personne non placée : simple confirmation ; annulée, rien ne change', () => {
        const lone = cd().participants.find(x => x.name === 'Ligne sans info');
        window.confirm = jest.fn(() => false);
        expect(window.removeParticipantsFromPool(1, [lone.id])).toBe(false);
        expect(window.confirm).toHaveBeenCalledTimes(1);
        expect(cd().participants).toHaveLength(5);
        window.confirm = jest.fn(() => true);
        expect(window.removeParticipantsFromPool(1, [lone.id])).toBe(true);
        expect(cd().participants).toHaveLength(4);
    });

    test('fenêtre annulée : rien ne change', () => {
        const bob = cd().participants.find(x => x.name === 'Bob Durand');
        window.removeParticipantsFromPool(1, [bob.id]);
        [...document.querySelectorAll('#removeParticipantsDialog button')].find(b => b.textContent === 'Annuler').click();
        expect(document.getElementById('removeParticipantsDialog')).toBeNull();
        expect(cd().participants).toHaveLength(5);
        expect(inSeries('Bob Durand')).toBe(1);
    });
});

describe('nombre réel de participants', () => {
    test('une personne inscrite à 2 épreuves compte une fois : « 5 inscriptions · 4 personnes »', () => {
        expect(document.getElementById('participants-toggle-1').textContent)
            .toMatch(/Participants disponibles \(5 inscriptions · 4 personnes\)/);
    });

    test('nom + club, sans casse ni accents ; même nom dans un autre club = autre personne', () => {
        const count = window.countDistinctParticipants;
        expect(count([{ name: 'Léa Martin', club: 'CN Namur' }, { name: 'lea  martin', club: 'cn namur' }])).toBe(1);
        expect(count([{ name: 'Léa Martin', club: 'CN Namur' }, { name: 'Léa Martin', club: 'Dauphins' }])).toBe(2);
        // Fiche pas encore générée : l'épreuve et le temps de la ligne ne font pas une autre personne
        expect(count([{ name: 'Dupont Jean 50m brasse 45.20' }, { name: 'Dupont Jean 100m libre 1:20.00' }])).toBe(1);
    });

    test('une fiche par personne : le nombre seul', () => {
        expect(window.participantsCountLabel([{ name: 'A' }, { name: 'B' }])).toBe('2');
        expect(window.participantsCountLabel([{ name: 'A' }, { name: 'a' }])).toBe('2 inscriptions · 1 personne');
    });
});

describe('modifier / retirer sans perdre sa place', () => {
    test('le filtre tapé et le défilement de la liste restent après un rafraîchissement', () => {
        const filter = () => document.querySelector('.participant-table-wrap .pt-filter');
        filter().value = 'anne';
        window.filterPlayerTable(filter());
        const list = document.getElementById('participants-list-1');
        Object.defineProperty(list, 'scrollTop', { value: 120, configurable: true });
        let restored = null;
        const proto = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop');
        Object.defineProperty(Element.prototype, 'scrollTop', {
            configurable: true,
            get() { return proto.get.call(this); },
            set(v) { if (this.id === 'participants-list-1') restored = v; proto.set.call(this, v); },
        });
        try {
            const bob = cd().participants.find(x => x.name === 'Bob Durand');
            window.editParticipantInfo(1, bob.id);
            document.getElementById('edit-pname-1-' + bob.id).value = 'Bob Dupont';
            window.saveParticipantInfo(1, bob.id);
        } finally {
            Object.defineProperty(Element.prototype, 'scrollTop', proto);
        }
        expect(restored).toBe(120);
        expect(filter().value).toBe('anne');
        const visible = [...document.querySelectorAll('[id^="participant-row-1-"]')].filter(tr => !tr.hidden).map(tr => tr.dataset.name);
        expect(visible).toEqual(['Anne Martin', 'Anne Martin']);
    });

    test('ligne en édition : Entrée enregistre, Échap annule', () => {
        const bob = cd().participants.find(x => x.name === 'Bob Durand');
        window.editParticipantInfo(1, bob.id);
        const input = document.getElementById('edit-pname-1-' + bob.id);
        input.value = 'Bob Entrée';
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        expect(bob.name).toBe('Bob Entrée');
        window.editParticipantInfo(1, bob.id);
        const again = document.getElementById('edit-pname-1-' + bob.id);
        again.value = 'Pas gardé';
        again.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect(bob.name).toBe('Bob Entrée');
        expect(document.getElementById('edit-pname-1-' + bob.id)).toBeNull();
    });
});

describe('repli de « Participants disponibles »', () => {
    test('la flèche replie la liste, sur place, et le choix reste après un rafraîchissement', () => {
        const btn = () => document.getElementById('participants-toggle-1');
        const body = () => document.getElementById('participants-body-1');
        expect(body().hidden).toBe(false);
        expect(btn().getAttribute('aria-expanded')).toBe('true');
        btn().click();
        expect(body().hidden).toBe(true);
        expect(btn().getAttribute('aria-expanded')).toBe('false');
        expect(btn().textContent).toMatch(/^▸ 👥 Participants disponibles \(/);
        window.refreshChronoDisplay(1);
        expect(body().hidden).toBe(true);
        btn().click();
        expect(body().hidden).toBe(false);
        expect(body().querySelector('.participant-table-wrap')).not.toBeNull();
    });
});

describe('« Colonnes ▾ » des participants', () => {
    beforeAll(() => { loadModules(['players', 'init']); });

    test('dossard, club et épreuve masquables ; choix gardé après un rafraîchissement', () => {
        const wrap = () => document.querySelector('.participant-table-wrap');
        wrap().querySelector('.pt-columns-btn').click();
        expect([...document.querySelectorAll('#playerTableColumnsMenu .am-label')].map(e => e.textContent))
            .toEqual(['Dossard (#)', 'Club', 'Épreuve · série · couloir']);
        window.closeActionMenu(false);
        window.togglePlayerTableColumn('participants', 'info');
        expect(wrap().classList.contains('pt-hide-info')).toBe(true);
        window.refreshChronoDisplay(1);
        expect(wrap().classList.contains('pt-hide-info')).toBe(true);
        expect(wrap().querySelector('th[data-col="info"]')).not.toBeNull();
    });
});
