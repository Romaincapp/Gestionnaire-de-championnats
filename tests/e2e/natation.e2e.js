// ============================================
// Test de bout en bout d'une journée natation, piloté par l'interface
// (vrais clics / vraies touches dans un vrai navigateur).
//
//   npm run test:e2e                  (navigateur invisible)
//   HEADED=1 npm run test:e2e         (fenêtre visible, au ralenti)
//   CHROME_PATH=/chemin/chrome npm run test:e2e
//
// Données : les 150 lignes de tests/fixtures/natation test 2.json (format réel, noms anonymisés)
// (« Club Nom Prénom 25 M Brasse 0:00:35 »).
// Captures d'écran et rapport : tests/e2e/output/ (non versionné).
// Code de sortie 1 si un contrôle échoue — à lancer avant chaque compétition.
// Voir DEVLOG.md (2026-09-24) : ce scénario a révélé 4 bugs réels.
// ============================================
const { openBrowser } = require('./screens');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..', '..');
const APP = pathToFileURL(path.join(ROOT, 'index.html')).href;
const OUT = path.join(__dirname, 'output');
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'natation test 2.json'), 'utf8'));
const LINES = Object.values(DATA.championship.days['1'].players)
    .flat().map(p => (typeof p === 'string' ? p : p.name));
const EVENTS = ['50m brasse', '50m dos', '50m libre', '50m assisté', '25m brasse', '25m dos', '25m libre', '25m assisté'];
const HEADED = !!process.env.HEADED;

// ---------------------------------------------------------------
// Journal des contrôles
const log = [];
const problems = [];
function step(msg) { log.push('▶ ' + msg); console.log('▶ ' + msg); }
function ok(msg) { log.push('  ✅ ' + msg); console.log('  ✅ ' + msg); }
function bad(msg) { problems.push(msg); log.push('  ❌ ' + msg); console.log('  ❌ ' + msg); }
function check(cond, msg) { cond ? ok(msg) : bad(msg); }

function launchOptions() {
    const base = { headless: !HEADED, slowMo: HEADED ? 150 : 0 };
    if (process.env.CHROME_PATH) return Object.assign(base, { executablePath: process.env.CHROME_PATH });
    // Environnement Claude Code (Chromium préinstallé)
    if (fs.existsSync('/opt/pw-browsers/chromium')) return Object.assign(base, { executablePath: '/opt/pw-browsers/chromium' });
    // Poste de dev / runners GitHub : Google Chrome installé
    return Object.assign(base, { channel: 'chrome' });
}

async function btn(page, name) {
    await page.getByRole('button', { name, exact: true }).filter({ visible: true }).first().click();
    await page.waitForTimeout(250);
}
const state = (page, fn, arg) => page.evaluate(fn, arg);
const visibleText = async (page) => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
let shot = 0;
const snap = (page, name) => page.screenshot({ path: path.join(OUT, String(++shot).padStart(2, '0') + '-' + name + '.png') });

async function openFresh(browser) {
    const context = await browser.newContext({ viewport: { width: 1400, height: 1000 }, acceptDownloads: true });
    const page = await context.newPage();
    const jsErrors = [];
    const dialogs = [];
    page.on('pageerror', e => jsErrors.push(e.message));
    page.on('dialog', d => { dialogs.push(d.type() + ': ' + d.message().slice(0, 200)); d.accept(); });
    await page.goto(APP);
    await page.waitForTimeout(800);
    return { context, page, jsErrors, dialogs };
}

(async () => {
    fs.mkdirSync(OUT, { recursive: true });
    fs.readdirSync(OUT).forEach(f => fs.unlinkSync(path.join(OUT, f)));
    const browser = await openBrowser(launchOptions());
    const { context, page, jsErrors, dialogs } = await openFresh(browser);

    const serieOf = (id) => state(page, (sid) => {
        for (const e of championship.days[1].chronoData.events) {
            const s = (e.series || []).find(x => x.id === sid);
            if (s) return JSON.parse(JSON.stringify(s));
        }
        return null;
    }, id);
    const race = () => state(page, () => {
        const s = raceData.currentSerie;
        return s && { running: s.isRunning, time: s.currentTime, ps: s.participants.map(p => ({ lane: p.laneNumber, name: p.name, bib: p.bib, status: p.status, finish: p.finishTime })) };
    });
    const byLane = (r, lane) => r.ps.find(p => p.lane === lane);
    const laneBox = (lane) => page.locator('#lane-' + lane);

    // ---------------------------------------------------------------
    step('1. Journée 1 → mode Courses (sélecteur)');
    await page.selectOption('#day-type-select-1', 'chrono');
    await page.waitForTimeout(500);
    check(await state(page, () => championship.days[1].dayType === 'chrono'), 'J1 en mode Courses');

    step(`2. Ajouter les ${LINES.length} nageurs (➕ Participants, collage des lignes brutes)`);
    await btn(page, '➕ Participants');
    await page.fill('#bulk-participants-1', LINES.join('\n'));
    await btn(page, '💾 Ajouter');
    // Contrôle des noms / clubs : sur cette liste, seulement des rapprochements
    // incertains (noms composés), proposés décochés → on ajoute tel quel
    if (await page.locator('#bulk-review-1').count()) {
        const checked = await page.locator('#bulk-review-1 .bulk-review-check:checked').count();
        check(checked === 0, `contrôle à l'ajout : aucune correction cochée d'office sur la liste réelle (${checked})`);
        await snap(page, 'controle-ajout');
        await btn(page, '💾 Ajouter');
    }
    const nPart = await state(page, () => championship.days[1].chronoData.participants.length);
    check(nPart === LINES.length, `participants disponibles : ${nPart}/${LINES.length}`);

    step('3. Créer les 8 épreuves d\'un coup (🎯 Épreuve, une par ligne)');
    await btn(page, '🎯 Épreuve');
    await page.fill('#eventName-1', EVENTS.join('\n'));
    await btn(page, 'Sauvegarder');
    const evNames = await state(page, () => championship.days[1].chronoData.events.map(e => e.name));
    check(JSON.stringify(evNames) === JSON.stringify(EVENTS), 'épreuves créées en un seul collage : ' + evNames.join(', '));

    step('4. 🏁 Séries automatiques : aperçu puis génération (5 couloirs)');
    await btn(page, '🏁 Séries automatiques');
    await page.selectOption('#swimSourceDay', '1');
    await page.selectOption('#swimTargetDay', '1');
    await page.selectOption('#swimLanesPerSerie', '5');
    await btn(page, '👁️ Aperçu');
    const preview = (await page.textContent('#swimPreviewContent')).replace(/\s+/g, ' ');
    const nonParsed = preview.match(/Non parsées :(.*?)(⚠️|$)/);
    ok('aperçu : ' + preview.slice(0, 70) + '…' + (nonParsed ? ' | non parsées : ' + nonParsed[1].trim() : ''));
    await snap(page, 'apercu-import');
    await btn(page, '🏁 Générer les séries');
    await page.waitForTimeout(500);
    const gen = await state(page, () => {
        const cd = championship.days[1].chronoData;
        const series = cd.events.flatMap(e => (e.series || []).map(s => ({ ev: e.name, id: s.id, name: s.name, n: s.participants.length, distance: s.distance, lanes: s.participants.map(p => p.laneNumber) })));
        return { series, placed: series.reduce((t, s) => t + s.n, 0) };
    });
    ok(`${gen.series.length} séries générées, ${gen.placed}/${LINES.length} nageurs placés (1 ligne sans distance dans les données)`);
    const bibs = await state(page, () => {
        const key = p => p.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim() + '|' + (p.club || '').toLowerCase().trim();
        const bibsOf = {}, namesOf = {};
        championship.days[1].chronoData.events.flatMap(e => e.series || []).flatMap(s => s.participants).forEach(p => {
            (bibsOf[key(p)] = bibsOf[key(p)] || new Set()).add(p.bib);
            (namesOf[p.bib] = namesOf[p.bib] || new Set()).add(key(p));
        });
        const multi = Object.keys(bibsOf).filter(k => championship.days[1].chronoData.events.flatMap(e => e.series || []).flatMap(s => s.participants).filter(p => key(p) === k).length > 1);
        return { swimmers: Object.keys(bibsOf).length, multi: multi.length,
            oneBibEach: Object.values(bibsOf).every(s => s.size === 1), oneSwimmerPerBib: Object.values(namesOf).every(s => s.size === 1) };
    });
    check(bibs.oneBibEach && bibs.oneSwimmerPerBib,
        `un seul dossard par nageur : ${bibs.swimmers} nageurs, dont ${bibs.multi} inscrits à plusieurs nages (même dossard), aucun dossard partagé`);
    check(gen.series.every(s => new Set(s.lanes).size === s.lanes.length && s.lanes.every(Boolean)), 'chaque nageur a un couloir distinct dans sa série');
    check(gen.series.every(s => s.distance === parseInt(s.ev, 10)), 'distance de chaque série = distance de l\'épreuve (25 / 50 m)');
    await snap(page, 'series-generees');

    // ---------------------------------------------------------------
    step('4b. 👥 Participants disponibles : infos de chaque inscription sur la ligne, non placées en tête, liste agrandie à la souris');
    const listInfo = await page.locator('#participants-list-1').evaluate(el => {
        const rows = [...el.querySelectorAll('tbody tr')];
        const infos = rows.map(r => r.querySelector('.participant-entry-info')).filter(Boolean);
        const sameLine = infos.every(i => Math.abs(i.getBoundingClientRect().top - i.closest('[id^="participant-row-"]').querySelector('input').getBoundingClientRect().top) < 12);
        return {
            rows: rows.length, infos: infos.length, sameLine,
            sample: infos[0] ? infos[0].textContent : '',
            firstUnplaced: !!rows[0].querySelector('.participant-unplaced'),
            unplaced: el.querySelectorAll('.participant-unplaced').length,
        };
    });
    check(listInfo.infos === gen.placed && listInfo.sameLine && /🎯 .+ · ⏱ .+ · Série \d+, couloir \d/.test(listInfo.sample),
        `${listInfo.infos} fiches avec épreuve · engagement · série, couloir, sur la même ligne (ex. « ${listInfo.sample} »)`);
    check(listInfo.firstUnplaced && listInfo.unplaced === LINES.length - gen.placed, `${listInfo.unplaced} ligne(s) non placée(s) signalée(s) en tête de liste`);
    const listBox = await page.locator('#participants-list-1').boundingBox();
    await page.mouse.move(listBox.x + listBox.width - 3, listBox.y + listBox.height - 3);
    await page.mouse.down();
    await page.mouse.move(listBox.x + listBox.width - 3, listBox.y + listBox.height + 197, { steps: 8 });
    await page.mouse.up();
    const grown = Math.round((await page.locator('#participants-list-1').boundingBox()).height);
    await btn(page, 'Actualiser l\'affichage');
    const kept = Math.round((await page.locator('#participants-list-1').boundingBox()).height);
    check(grown >= listBox.height + 150 && Math.abs(kept - grown) <= 2,
        `liste agrandie à la souris (${Math.round(listBox.height)} → ${grown} px) et gardée après 🔄 (${kept} px)`);
    await snap(page, 'participants-disponibles');

    const brasse50 = gen.series.filter(s => s.ev === '50m brasse');
    const serieA = brasse50[0];
    const serieB = brasse50[1];

    // ---------------------------------------------------------------
    step(`5. 👥 « ${serieA.ev} / ${serieA.name} » : couloirs affichés = couloirs générés`);
    await page.click(`button[onclick="editChronoSerie(1, ${serieA.id})"]`);
    await page.waitForTimeout(300);
    const editorLanes = await page.locator('#se-table-1 tbody tr').evaluateAll(trs => trs.map(tr => tr.querySelector('.se-name').value + ':' + tr.querySelector('.se-lane').value));
    const sA = await serieOf(serieA.id);
    check(sA.participants.every(p => editorLanes.includes(p.name + ':' + p.laneNumber)), 'couloirs affichés dans ✏️ Éditer la série pour les ' + sA.participants.length + ' nageurs');
    await btn(page, 'Annuler');

    // ---------------------------------------------------------------
    step(`6. Course 1 (${serieA.name}) : clics sur les couloirs, mauvais clic annulé, DNS`);
    await page.click(`button[onclick="startChronoRaceForDay(1, ${serieA.id})"]`);
    await page.waitForTimeout(400);
    let r = await race();
    check(JSON.stringify(r.ps.map(p => p.lane + ':' + p.name).sort()) === JSON.stringify(sA.participants.map(p => p.laneNumber + ':' + p.name).sort()),
        'la course reprend exactement les nageurs et couloirs de la série');
    check((await page.locator('#raceInterface').innerText()).includes('Distance: 50m'), 'écran de course : « Distance: 50m »');
    // Avant le départ : le tableau montre le COULOIR (pas le dossard), dans l'ordre du bassin
    const firstCol = await page.locator('#participantsTableBody tr').evaluateAll(trs => trs.map(tr => tr.cells[0].textContent.trim()));
    const header0 = (await page.locator('#raceInterface thead th').first().textContent()).trim();
    check(header0 === 'Couloir' && JSON.stringify(firstCol) === JSON.stringify(sA.participants.map(p => String(p.laneNumber)).sort()),
        'avant le départ : colonne « Couloir » triée dans l\'ordre du bassin (' + firstCol.join(', ') + ')');
    await page.click('#startStopBtn');
    await page.waitForTimeout(1200);
    check((await page.locator('[id^="lane-"]').count()) === sA.participants.length, 'un bouton par couloir');
    // Gros boutons : « COULOIR » + numéro + nom, pas de dossard pris pour un couloir
    const buttonsOk = await page.locator('[id^="lane-"]').evaluateAll((els, parts) => els.every(el => {
        const lane = el.id.replace('lane-', '');
        const p = parts.find(x => String(x.laneNumber) === lane);
        const divs = [...el.querySelectorAll('div')].map(d => d.textContent.trim());
        return /couloir/i.test(el.textContent) && divs.includes(lane) && divs.includes(p.name)
            && (String(p.bib) === lane || !divs.includes(String(p.bib)));
    }), sA.participants);
    check(buttonsOk, 'gros boutons : légende « Couloir », bon numéro et bon nageur, sans dossard ambigu');
    await snap(page, 'boutons-couloirs');
    const order = sA.participants.map(p => p.laneNumber);
    await laneBox(order[0]).click(); await page.waitForTimeout(400);
    await laneBox(order[1]).click(); await page.waitForTimeout(400);
    const wrong = order[order.length - 1];
    await laneBox(wrong).click(); await page.waitForTimeout(300);
    await page.click('button:has-text("Historique")');
    await page.locator('#raceActionHistoryPanel button:has-text("Annuler")').first().click();
    await page.waitForTimeout(300);
    r = await race();
    check(byLane(r, wrong).status === 'running', `mauvais clic sur le couloir ${wrong} annulé : nageur de nouveau en course`);
    await page.evaluate(() => toggleActionHistoryPanel());
    const dnsLane = order[2];
    await page.locator(`#participant-${byLane(r, dnsLane).bib} button:has-text("DNS")`).click();
    await page.waitForTimeout(300);
    for (const lane of order.slice(3)) { await page.waitForTimeout(500); await laneBox(lane).click(); }
    await page.waitForTimeout(300);
    r = await race();
    check(byLane(r, dnsLane).status === 'dns', `couloir ${dnsLane} marqué DNS`);
    check(!r.running, 'chrono général arrêté automatiquement à la dernière arrivée (malgré le DNS)');
    await snap(page, 'course1-terminee');
    await btn(page, '🏁 Terminer la Série');
    await page.waitForTimeout(400);
    const sA2 = await serieOf(serieA.id);
    check(sA2.status === 'completed' && (sA2.results || []).length === 4, 'série 1 terminée, 4 résultats (DNS exclu)');

    // ---------------------------------------------------------------
    const sB = await serieOf(serieB.id);
    step(`7. Course 2 (${serieB.name}) : clavier, second écran, rechargement en pleine course, DISQ après arrivée`);
    await page.click(`button[onclick="startChronoRaceForDay(1, ${serieB.id})"]`);
    await page.waitForTimeout(400);
    await page.click('#startStopBtn');
    await page.waitForTimeout(1000);
    const orderB = sB.participants.map(p => p.laneNumber);
    await page.keyboard.press(String(orderB[0] % 10)); await page.waitForTimeout(400);
    await page.keyboard.press(String(orderB[1] % 10)); await page.waitForTimeout(300);
    r = await race();
    check(byLane(r, orderB[0]).status === 'finished' && byLane(r, orderB[1]).status === 'finished', 'touches clavier : arrivées enregistrées');
    const beforeReload = { time: r.time, first: byLane(r, orderB[0]).finish };

    const [racePopup] = await Promise.all([context.waitForEvent('page'), btn(page, '🖥️ Afficher')]);
    await racePopup.waitForTimeout(800);
    const racePopupText = (await racePopup.textContent('body')).replace(/\s+/g, ' ');
    check(sB.participants.every(p => racePopupText.includes(p.name)), '🖥️ Afficher (course) : tous les nageurs visibles sur le second écran');
    await racePopup.close();

    await page.reload();
    await page.waitForTimeout(1500);
    await page.click(`button[onclick="startChronoRaceForDay(1, ${serieB.id})"]`);
    await page.waitForTimeout(1200);
    r = await race();
    check(byLane(r, orderB[0]).finish === beforeReload.first, 'après rechargement : arrivées déjà saisies conservées');
    const t1 = r.time; await page.waitForTimeout(1000); const t2 = (await race()).time;
    check(r.running && t2 > t1 && t1 >= beforeReload.time, 'après rechargement : le chrono tourne toujours, sans repartir de zéro');
    for (const lane of orderB.slice(2)) { await page.keyboard.press(String(lane % 10)); await page.waitForTimeout(300); }
    r = await race();
    check(r.ps.every(p => p.status === 'finished') && !r.running, 'course 2 : tous arrivés, chrono arrêté au dernier');
    const winnerB = r.ps.slice().sort((a, b) => a.finish - b.finish)[0];
    await page.locator(`#participant-${winnerB.bib} button[title="Éditer le temps"]`).click();
    await page.waitForTimeout(300);
    await page.click('#editTimeModal button[onclick*="disqualifyFromEditTimeModal"]');
    await page.waitForTimeout(300);
    check((await race()).ps.find(p => p.bib === winnerB.bib).status === 'disq', `vainqueur (${winnerB.name}) disqualifié après son arrivée via ✏️ → Disqualifier`);
    await btn(page, '🏁 Terminer la Série');
    await page.waitForTimeout(400);

    // ---------------------------------------------------------------
    step('8. 🏆 Classement de la série 1');
    await page.click(`button[onclick="showSerieRanking(1, ${serieA.id})"]`);
    await page.waitForTimeout(400);
    const finishedA = sA2.participants.filter(p => p.status === 'finished').sort((a, b) => a.finishTime - b.finishTime).map(p => p.name);
    const rankText = await visibleText(page);
    const pos = finishedA.map(n => rankText.indexOf(n));
    check(pos.every(p => p >= 0) && pos.every((p, i) => i === 0 || p > pos[i - 1]), 'classement de série dans l\'ordre des temps : ' + finishedA.join(' > '));
    await page.evaluate(() => typeof closeRankingModal === 'function' && closeRankingModal(1));

    // ---------------------------------------------------------------
    step('9. Classement par épreuve (onglet 🏆 Classement ; pas d\'onglet 🏅 Multisport sans journée Matchs)');
    // Attendu : les séries 1 et 2 du 50m brasse regroupées, classées au temps, DISQ/DNS non classés
    const expected = await state(page, (ids) => {
        const evt = championship.days[1].chronoData.events.find(e => e.name === '50m brasse');
        const rows = [];
        evt.series.filter(s => ids.includes(s.id)).forEach(s => s.participants.forEach(p => {
            if (p.status === 'finished') rows.push({ name: p.name, time: p.finishTime, serie: s.name });
        }));
        return rows.sort((a, b) => a.time - b.time);
    }, [serieA.id, serieB.id]);
    check(!(await page.locator('#multisportTab').isVisible()), 'courses seules : pas d\'onglet 🏅 Multisport');
    for (const tab of ['🏆 Classement']) {
        await page.getByText(tab, { exact: true }).filter({ visible: true }).first().click();
        await page.waitForTimeout(700);
        const txt = await visibleText(page);
        check(txt.includes('Classement par épreuve') && !txt.includes('Classement Général des Courses'), `${tab} : classement par épreuve, sans classement général`);
        if (tab.includes('Multi')) {
            const card = page.locator('.event-ranking', { hasText: '50m brasse' }).filter({ visible: true }).first();
            const rows = await card.locator('tbody tr').allInnerTexts();
            const ranked = rows.map(t => t.split('\t')).filter(c => /^\D*\d+$/.test(c[0].trim())).map(c => c[1].trim());
            check(JSON.stringify(ranked) === JSON.stringify(expected.map(e => e.name)),
                '50m brasse : séries 1 et 2 regroupées et classées au temps (' + ranked.length + ' nageurs)');
            const disqRow = rows.map(t => t.split('\t')).find(c => c[1] && c[1].trim() === winnerB.name);
            check(!!disqRow && disqRow[0].trim() === 'DISQ', `${winnerB.name} listé « DISQ », non classé`);
            check(/\d,\d\ds/.test(rows.join(' ')), 'temps affichés au centième');
            check(/Marthe Et Marie|Boulaie|Carpe Mosane|Apris/.test(rows.join(' ')), 'clubs affichés');
            check(!txt.includes('barème commun'), 'encadré « barème Matchs + Courses » masqué');
            // Classement des clubs : une colonne par épreuve, total = somme des colonnes,
            // et chaque club ne marque qu'une fois par épreuve
            const clubCheck = await page.locator('.club-ranking').filter({ visible: true }).first().evaluate(el => {
                const heads = [...el.querySelectorAll('thead th')].map(th => th.textContent.trim());
                const rows = [...el.querySelectorAll('tbody tr')].map(tr => [...tr.cells].map(td => td.textContent.trim()));
                const sumsOk = rows.every(r => r.slice(2, -1).reduce((t, v) => t + (v === '–' ? 0 : +v), 0) === +r[r.length - 1]);
                const sorted = rows.every((r, i) => i === 0 || +rows[i - 1][rows[i - 1].length - 1] >= +r[r.length - 1]);
                return { heads, n: rows.length, sumsOk, sorted, top: rows[0] && rows[0][1] + ' ' + rows[0][rows[0].length - 1] };
            });
            const brasseCard = page.locator('.event-ranking', { hasText: '50m brasse' }).filter({ visible: true }).first();
            const onePerClub = await brasseCard.evaluate(el => {
                const heads = [...el.querySelectorAll('thead th')].map(th => th.textContent.trim());
                const ci = heads.indexOf('Club'), pi = heads.indexOf('Points');
                const scored = [...el.querySelectorAll('tbody tr')].map(tr => [...tr.cells]).filter(c => c[pi] && /^\d+$/.test(c[pi].textContent.trim()));
                const clubs = scored.map(c => c[ci].textContent.trim().toLowerCase());
                return pi !== -1 && clubs.length > 0 && new Set(clubs).size === clubs.length && scored[0][pi].textContent.trim() === '25';
            });
            check(clubCheck.heads[0] === 'Rang' && clubCheck.heads[1] === 'Club' && clubCheck.heads.includes('50m brasse')
                && clubCheck.heads[clubCheck.heads.length - 1] === 'Total' && clubCheck.sumsOk && clubCheck.sorted && onePerClub,
                `classement des clubs : ${clubCheck.n} clubs, une colonne par épreuve, total = somme, 1 club = 1 fois par épreuve (1er : ${clubCheck.top})`);
            await snap(page, 'classement-par-epreuve');

            const [live] = await Promise.all([context.waitForEvent('page'), btn(page, '📺 Afficher')]);
            await live.waitForTimeout(800);
            const liveText = (await live.locator('body').innerText()).replace(/\s+/g, ' ');
            check(liveText.includes('50m brasse') && liveText.includes(expected[0].name), '📺 Afficher : classement par épreuve sur le second écran');
            await live.screenshot({ path: path.join(OUT, 'second-ecran-classement.png') });
            await live.close();

            const [printWin] = await Promise.all([context.waitForEvent('page'), btn(page, '🖨️ Imprimer')]);
            await printWin.waitForTimeout(800);
            const printText = (await printWin.locator('body').innerText()).replace(/\s+/g, ' ');
            check(printText.includes('Résultats par épreuve') && printText.includes('50m brasse'), '🖨️ Imprimer : résultats par épreuve');
            await printWin.close();
        }
    }
    await page.getByText('Journée 1', { exact: true }).first().click();
    await page.waitForTimeout(500);

    // ---------------------------------------------------------------
    step('9b. 🎉 Épreuve fun : ✏️ cocher « Épreuve fun » sur 50m brasse, puis décocher');
    const brasseEventCard = () => page.locator('.chrono-event-card', { hasText: '50m brasse' }).filter({ visible: true }).first();
    const setFun = async (on) => {
        await brasseEventCard().locator('button[title="Modifier l\'épreuve"]').click();
        await page.waitForTimeout(250);
        await page.locator('[id^="editEventFun-1-"]').filter({ visible: true }).first().setChecked(on);
        await btn(page, '💾 Sauvegarder');
    };
    await setFun(true);
    check(await brasseEventCard().locator('.fun-event-badge').count() === 1
        && await state(page, () => championship.days[1].chronoData.events.find(e => e.name === '50m brasse').fun === true),
        'case cochée : badge « 🎉 Fun » sur la carte de l\'épreuve');
    await page.getByText('🏆 Classement', { exact: true }).filter({ visible: true }).first().click();
    await page.waitForTimeout(700);
    const funView = await page.locator('#multisportRankingContent').evaluate(el => {
        const card = [...el.querySelectorAll('.event-ranking')].find(c => c.textContent.includes('50m brasse'));
        const clubHeads = [...el.querySelectorAll('.club-ranking thead th')].map(th => th.textContent.trim());
        return {
            shown: !!card && card.querySelectorAll('tbody tr').length > 0,
            points: !!card && [...card.querySelectorAll('thead th')].some(th => th.textContent.trim() === 'Points'),
            note: !!card && card.textContent.includes('hors classement des clubs'),
            inClubs: clubHeads.includes('50m brasse'),
        };
    });
    check(funView.shown && !funView.points && funView.note && !funView.inClubs,
        'épreuve fun : résultats affichés, sans colonne Points, absente du classement des clubs');
    await snap(page, 'epreuve-fun');
    await page.getByText('Journée 1', { exact: true }).first().click();
    await page.waitForTimeout(500);
    await setFun(false);
    await page.getByText('🏆 Classement', { exact: true }).filter({ visible: true }).first().click();
    await page.waitForTimeout(700);
    const backInClubs = await page.locator('#multisportRankingContent .club-ranking thead th', { hasText: '50m brasse' }).count();
    check(backInClubs === 1 && await brasseEventCard().locator('.fun-event-badge').count() === 0,
        'case décochée : 50m brasse revient dans le classement des clubs');
    await page.getByText('Journée 1', { exact: true }).first().click();
    await page.waitForTimeout(500);

    // ---------------------------------------------------------------
    step('9c. ✏️ Changer le club d\'un nageur classé (inscrit dans plusieurs épreuves) → classements à jour');
    // Après « Séries automatiques », la liste a une ligne par inscription : un nageur
    // inscrit dans 2 épreuves y figure 2 fois (✏️ était refusé : « porte déjà ce nom »)
    const clubTarget = await state(page, (ranked) => {
        const list = championship.days[1].chronoData.participants;
        const count = n => list.filter(p => p.name === n).length;
        const name = ranked.find(n => count(n) > 1) || ranked[0];
        const p = list.find(x => x.name === name);
        return { name, id: p.id, club: p.club, entries: count(name) };
    }, expected.map(e => e.name));
    const editClub = async (club) => {
        await page.locator(`#participant-row-1-${clubTarget.id} .pt-menu-btn`).click();
        await page.locator('#participantRowMenu [role="menuitem"]', { hasText: 'Modifier' }).click();
        await page.fill(`#edit-pclub-1-${clubTarget.id}`, club);
        await page.locator(`#participant-row-1-${clubTarget.id} button[title="Enregistrer"]`).click();
        await page.waitForTimeout(300);
    };
    await editClub('Club Test E2E');
    const propagated = await state(page, (name) => {
        const cd = championship.days[1].chronoData;
        const clubs = [];
        cd.participants.forEach(p => { if (p.name === name) clubs.push(p.club); });
        cd.events.forEach(e => (e.series || []).forEach(s => {
            (s.participants || []).forEach(p => { if (p.name === name) clubs.push(p.club); });
            (s.results || []).forEach(r => { if (r.name === name) clubs.push(r.club); });
        }));
        return clubs;
    }, clubTarget.name);
    check(propagated.length > clubTarget.entries && propagated.every(c => c === 'Club Test E2E'),
        `✏️ ${clubTarget.name} (${clubTarget.entries} inscription(s)) : club changé dans la liste, les séries et les résultats (${propagated.length} fiches)`);
    await page.getByText('🏆 Classement', { exact: true }).filter({ visible: true }).first().click();
    await page.waitForTimeout(700);
    const clubView = await page.locator('#multisportRankingContent').evaluate((el, name) => {
        const clubRows = [...el.querySelectorAll('.club-ranking tbody tr')].map(tr => tr.cells[1].textContent.trim());
        const card = [...el.querySelectorAll('.event-ranking')].find(c => c.textContent.includes('50m brasse'));
        const heads = [...card.querySelectorAll('thead th')].map(th => th.textContent.trim());
        const row = [...card.querySelectorAll('tbody tr')].find(tr => tr.textContent.includes(name));
        return { inClubs: clubRows.includes('Club Test E2E'), rowClub: row ? row.cells[heads.indexOf('Club')].textContent.trim() : null };
    }, clubTarget.name);
    check(clubView.inClubs && clubView.rowClub === 'Club Test E2E', 'classement par épreuve et tableau des clubs : nouveau club affiché');
    await page.getByText('Journée 1', { exact: true }).first().click();
    await page.waitForTimeout(500);
    await editClub(clubTarget.club); // retour au club d'origine pour la suite

    // ---------------------------------------------------------------
    step('10. 💾 Exporter la journée, puis 📥 Importer dans un navigateur vierge');
    const [download] = await Promise.all([page.waitForEvent('download'), (async () => { await page.getByRole('button', { name: 'Exporter', exact: true }).first().click(); await page.getByRole('menuitem', { name: /Cette journée/ }).click(); })()]);
    const file = path.join(OUT, 'export-J1.json');
    await download.saveAs(file);
    ok('fichier exporté : ' + download.suggestedFilename() + ' (' + Math.round(fs.statSync(file).size / 1024) + ' Ko)');
    const snapshotOf = (p) => p.evaluate(() => championship.days[1].chronoData.events.map(e => ({
        name: e.name,
        series: (e.series || []).map(s => ({ name: s.name, status: s.status, lanes: s.participants.map(x => x.laneNumber + ':' + x.name + ':' + x.status).join('|'), results: (s.results || []).map(x => x.name + '@' + x.time).join('|') })),
    })));
    const orig = await snapshotOf(page);
    const fresh = await openFresh(browser);
    await fresh.page.selectOption('#day-type-select-1', 'chrono');
    await fresh.page.waitForTimeout(400);
    const [chooser] = await Promise.all([fresh.page.waitForEvent('filechooser'), (async () => { await fresh.page.getByRole('button', { name: '📥 Importer ▾' }).first().click(); await fresh.page.getByRole('menuitem', { name: /Une compétition/ }).click(); })()]);
    await chooser.setFiles(file);
    await fresh.page.waitForTimeout(1200);
    check(JSON.stringify(await snapshotOf(fresh.page)) === JSON.stringify(orig), 'réimport : épreuves, séries, couloirs, statuts et résultats identiques');
    check(fresh.jsErrors.length === 0, 'réimport : aucune erreur JavaScript' + (fresh.jsErrors.length ? ' : ' + fresh.jsErrors.join(' | ') : ''));
    await fresh.context.close();

    // ---------------------------------------------------------------
    step('11. Sur place : ➕ Série dans « 50m brasse », 🏊 couloirs, course — sans relancer « Séries automatiques »');
    const brasseId = await state(page, () => championship.days[1].chronoData.events.find(e => e.name === '50m brasse').id);
    const brasseSeries = (id) => state(page, (evId) => {
        const cd = championship.days[1].chronoData;
        return getEventSeries(cd, cd.events.find(e => e.id === evId)).map(s => JSON.parse(JSON.stringify(s)));
    }, id);
    const nBefore = (await brasseSeries(brasseId)).length;
    check(!(await page.locator('button[onclick="showAddSerieModalForDay(1)"]').count()), 'plus de bouton « 🏃 Série » sans épreuve dans la barre d\'actions');
    await page.click(`button[onclick="showAddSerieModalForDayAndEvent(1, ${brasseId})"]`);
    await page.waitForTimeout(300);
    const form = await state(page, () => ({
        name: document.getElementById('serieName-1').value, sport: document.getElementById('serieSportType-1').value,
        distance: document.getElementById('serieDistance-1').value, lanes: document.getElementById('serieLaneMode-1').checked,
    }));
    check(form.name === 'Série ' + (nBefore + 1) && form.sport === 'swimming' && form.distance === '50' && form.lanes,
        'fenêtre pré-remplie depuis l\'épreuve : ' + JSON.stringify(form));
    await btn(page, 'Sauvegarder');
    const added = (await brasseSeries(brasseId)).pop();
    const brasseCard = page.locator('.chrono-event-card').filter({ has: page.locator('h4', { hasText: /^🎯 50m brasse$/ }) });
    check((await brasseCard.innerText()).includes(added.name), `« ${added.name} » apparaît sous « 50m brasse »`);
    await page.click(`button[onclick="editChronoSerie(1, ${added.id})"]`);
    await page.waitForTimeout(300);
    // Deux nageurs du jour absents du 50m brasse (sinon ils seraient déplacés d'une autre
    // série de l'épreuve, ou refusés s'ils y ont déjà nagé)
    const pool = await state(page, (eventId) => {
        const cd = championship.days[1].chronoData;
        const inEvent = new Set(getEventSeries(cd, cd.events.find(e => e.id === eventId)).flatMap(s => s.participants.map(p => p.name.toLowerCase())));
        return cd.participants.filter(p => p.swimImport && !inEvent.has(p.name.toLowerCase())).slice(0, 2).map(p => ({ id: p.id, name: p.name }));
    }, brasseId);
    await page.check('#se-lanes-1');
    for (const [i, lane] of [[0, '3'], [1, '4']]) {
        await page.fill('#se-add-1', pool[i].name);
        await page.press('#se-add-1', 'Enter');
        await page.locator('#se-table-1 tbody tr').last().locator('.se-lane').selectOption(lane);
    }
    await btn(page, '💾 Enregistrer');
    await page.click(`button[onclick="startChronoRaceForDay(1, ${added.id})"]`);
    await page.waitForTimeout(400);
    await page.click('#startStopBtn');
    await page.waitForTimeout(800);
    const laneNames = await page.locator('[id^="lane-"]').evaluateAll(els => els.map(el => el.id.replace('lane-', '') + ':' + el.querySelector('.lane-name').textContent));
    check(JSON.stringify(laneNames) === JSON.stringify(['3:' + pool[0].name, '4:' + pool[1].name]), 'boutons d\'arrêt = couloirs choisis dans 🏊 (' + laneNames.join(', ') + ')');
    await laneBox(3).click(); await page.waitForTimeout(300);
    await laneBox(4).click(); await page.waitForTimeout(300);
    await btn(page, '🏁 Terminer la Série');
    await page.waitForTimeout(400);
    const addedDone = (await brasseSeries(brasseId)).pop();
    check((addedDone.results || []).length === 2, `« ${added.name} » nagée : ${(addedDone.results || []).length} temps enregistrés`);
    await btn(page, '🏁 Séries automatiques');
    const warn = (await page.locator('#swimExistingWarning').innerText()).replace(/\s+/g, ' ');
    check(/séries existantes seront remplacées/.test(warn) && /déjà disputées/.test(warn) && warn.includes('➕ Série'),
        '« Séries automatiques » prévient avant de tout remplacer : ' + warn.slice(0, 110) + '…');
    await page.locator('#swimmingImportModal').getByRole('button', { name: 'Annuler', exact: true }).click();
    await page.waitForTimeout(250);
    await snap(page, 'serie-ajoutee-sur-place');

    // ---------------------------------------------------------------
    step('12. « + » des Participants disponibles vers une série générée (retardataire, puis déplacement)');
    const notSwum = (await brasseSeries(brasseId)).filter(s => s.id !== added.id && s.status !== 'completed' && !(s.results || []).length);
    const target = notSwum[notSwum.length - 1];
    await btn(page, '➕ Participants');
    await page.click('#bulk-tab-list-1');
    await page.fill('#bulk-participants-1', 'Nageur Retardataire');
    await btn(page, '💾 Ajouter');
    await page.waitForTimeout(300);
    const poolId = (name) => state(page, (n) => championship.days[1].chronoData.participants.find(p => p.name === n).id, name);
    const lateId = await poolId('Nageur Retardataire');
    // « Ajouter à une série » d'une ligne : menu « ⋯ » de la ligne
    const addToSerieViaMenu = async (id) => {
        await page.click(`#participant-row-1-${id} .pt-menu-btn`);
        await page.locator('#participantRowMenu [role="menuitem"]', { hasText: 'Ajouter à une série' }).click();
    };
    await addToSerieViaMenu(lateId);
    await page.waitForTimeout(300);
    const pickerText = (await page.locator('#addToSerieModal-1').innerText()).replace(/\s+/g, ' ');
    check(pickerText.includes('🎯 50m brasse') && pickerText.includes(target.name) && /→ couloir \d+/.test(pickerText),
        'la fenêtre « + » propose les séries générées, groupées par épreuve, avec le couloir proposé');
    await snap(page, 'fenetre-plus-series-generees');
    await page.click(`#addToSerieModal-1 [data-serie-id="${target.id}"]`);
    await page.waitForTimeout(300);
    const unique = (arr) => new Set(arr).size === arr.length;
    let tgt = (await brasseSeries(brasseId)).find(s => s.id === target.id);
    const late = tgt.participants.find(p => p.name === 'Nageur Retardataire');
    check(!!late && !!late.laneNumber && unique(tgt.participants.map(p => p.bib)) && unique(tgt.participants.map(p => p.laneNumber)),
        `retardataire ajouté en « ${target.name} » : couloir ${late && late.laneNumber}, dossard ${late && late.bib} (uniques dans la série)`);
    const src = notSwum.find(s => s.id !== target.id);
    if (src) {
        const mover = src.participants[0].name;
        await addToSerieViaMenu(await poolId(mover));
        await page.waitForTimeout(300);
        const hint = await page.locator(`#addToSerieModal-1 [data-serie-id="${target.id}"]`).innerText();
        await page.click(`#addToSerieModal-1 [data-serie-id="${target.id}"]`); // confirmation acceptée
        await page.waitForTimeout(300);
        const after = await brasseSeries(brasseId);
        tgt = after.find(s => s.id === target.id);
        const srcAfter = after.find(s => s.id === src.id);
        check(hint.includes('déjà en ' + src.name) && !srcAfter.participants.some(p => p.name === mover) && tgt.participants.some(p => p.name === mover)
            && unique(tgt.participants.map(p => p.laneNumber)),
            `déplacement : ${mover} passe de « ${src.name} » à « ${target.name} » (une seule fois dans l'épreuve)`);
    }
    await page.click(`button[onclick="startChronoRaceForDay(1, ${target.id})"]`);
    await page.waitForTimeout(400);
    await page.click('#startStopBtn');
    await page.waitForTimeout(600);
    const lateButton = await page.locator('#lane-' + late.laneNumber + ' .lane-name').textContent();
    check(lateButton === 'Nageur Retardataire', `bouton d'arrêt du couloir ${late.laneNumber} = Nageur Retardataire`);
    await page.click('#startStopBtn'); // pause
    await btn(page, '⬅️ Retour aux séries');
    await page.waitForTimeout(300);

    // ---------------------------------------------------------------
    step('12b. ⏱️ Saisie manuelle d\'une série générée (ordre des couloirs, temps, DNS)');
    const dosSerie = await state(page, () => {
        const cd = championship.days[1].chronoData;
        const s = getEventSeries(cd, cd.events.find(e => e.name === '50m dos'))[0];
        return { id: s.id, name: s.name, lanes: s.participants.map(p => ({ lane: p.laneNumber, name: p.name })).sort((a, b) => a.lane - b.lane) };
    });
    await page.click(`button[onclick="enterSerieResults(1, ${dosSerie.id})"]`);
    await page.waitForTimeout(300);
    const manualRows = await page.locator('#resultsModal-1 tbody tr').evaluateAll(trs => trs.map(tr => tr.cells[0].textContent.trim() + ':' + tr.cells[1].textContent.trim()));
    const manualHeader = (await page.locator('#resultsModal-1 thead th').first().textContent()).trim();
    check(manualHeader === 'Couloir' && JSON.stringify(manualRows) === JSON.stringify(dosSerie.lanes.map(l => l.lane + ':' + l.name)),
        'fenêtre ⏱️ : colonne Couloir, lignes dans l\'ordre du bassin (' + manualRows.map(r => r.split(':')[0]).join(', ') + ')');
    const manualInputs = page.locator('#resultsModal-1 tbody input');
    const nManual = await manualInputs.count();
    for (let i = 0; i < nManual; i++) {
        await manualInputs.nth(i).fill(i === nManual - 1 ? 'DNS' : '0:4' + i + '.5' + i);
    }
    await page.locator('#resultsModal-1').getByRole('button', { name: '💾 Sauvegarder', exact: true }).click();
    await page.waitForTimeout(300);
    const dosAfter = await state(page, (id) => {
        const cd = championship.days[1].chronoData;
        const s = getEventSeries(cd, cd.events.find(e => e.name === '50m dos')).find(x => x.id === id);
        return { results: (s.results || []).length, statuses: s.participants.map(p => p.status).sort(), status: s.status };
    }, dosSerie.id);
    check(dosAfter.results === nManual - 1 && dosAfter.statuses.filter(x => x === 'finished').length === nManual - 1
        && dosAfter.statuses.includes('dns') && dosAfter.status === 'completed',
        `saisie manuelle enregistrée : ${dosAfter.results} temps, 1 DNS, série terminée`);

    // ---------------------------------------------------------------
    step('13. 🖨️ Imprimer séries');
    const [printPopup] = await Promise.all([context.waitForEvent('page', { timeout: 5000 }).catch(() => null), btn(page, 'Imprimer les séries')]);
    check(!!printPopup, 'fenêtre d\'impression des séries ouverte');
    if (printPopup) {
        await printPopup.waitForTimeout(500);
        const sheet = await printPopup.locator('body').innerText();
        check(sheet.includes('Couloir') && !sheet.includes('undefined'), 'feuille imprimée : colonne Couloir, aucun « undefined »');
        // Mêmes couloirs que les boutons d'arrêt (qui lisent la série de la journée, cf. étape 6)
        const dayLanes = await page.evaluate(() => {
            const cd = championship.days[1].chronoData;
            return cd.events.flatMap(e => getEventSeries(cd, e))
                .map(s => ({ name: s.name, laneMode: !!s.laneMode, lanes: s.participants.map(p => p.laneNumber + ':' + p.name).sort() }));
        });
        const printedLanes = await printPopup.locator('.serie').evaluateAll(blocks => blocks.map(b => {
            const heads = [...b.querySelectorAll('th')].map(th => th.textContent.trim());
            const lc = heads.indexOf('Couloir'), nc = heads.indexOf('Nom');
            return { name: b.querySelector('h3').textContent, lanes: [...b.querySelectorAll('tbody tr')].map(tr => tr.cells[lc].textContent.trim() + ':' + tr.cells[nc].textContent.trim()).sort() };
        }));
        // Comparaison série par série, dans l'ordre (plusieurs épreuves ont une « Série 1 »)
        const laneSeries = dayLanes.filter(s => s.laneMode);
        const mismatches = dayLanes.map((s, i) => ({ s, printed: printedLanes[i] })).filter(({ s, printed }) => s.laneMode
            && (!printed || !printed.name.startsWith(s.name + ' - ') || JSON.stringify(printed.lanes) !== JSON.stringify(s.lanes)));
        check(printedLanes.length === dayLanes.length && laneSeries.length > 0 && mismatches.length === 0,
            `feuille imprimée : couloirs identiques à ceux des boutons d'arrêt (${laneSeries.length} séries)`
            + (mismatches.length ? ' — écarts : ' + mismatches.slice(0, 3).map(m => m.s.name + ' ' + JSON.stringify(m.s.lanes) + ' ≠ ' + JSON.stringify(m.printed && m.printed.lanes)).join(' ; ') : ''));
        await printPopup.close();
    }

    // ---------------------------------------------------------------
    step('Bilan');
    check(jsErrors.length === 0, 'aucune erreur JavaScript' + (jsErrors.length ? ' : ' + jsErrors.join(' | ') : ''));
    fs.writeFileSync(path.join(OUT, 'rapport.txt'), log.join('\n') + '\n\nDIALOGUES:\n' + dialogs.join('\n') + '\n\nERREURS JS:\n' + jsErrors.join('\n'));
    console.log(`\n=== ${problems.length} problème(s) ===` + (problems.length ? '\n' + problems.join('\n') : '') + `\nCaptures et rapport : ${path.relative(ROOT, OUT)}/`);
    await browser.close();
    process.exit(problems.length ? 1 : 0);
})().catch(e => { console.error('ÉCHEC DU SCÉNARIO :', e); process.exit(1); });
