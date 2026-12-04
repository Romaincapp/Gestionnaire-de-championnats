// ============================================
// MODULE LISTES (IIFE) — « 📋 Listes ▾ » des onglets de classement
// ============================================
// - 🪪 Fiche individuelle : tout le parcours d'une personne, journées Matchs
//   (classement du jour, matchs, scores) ET Courses (épreuves, temps, rang).
// - 🥇 Meilleures performances : toutes journées confondues, la meilleure
//   performance de chaque personne par épreuve (Courses) et par division (Matchs).
// Données calculées par des fonctions pures (testables), documents ouverts dans
// une fenêtre à imprimer / enregistrer en PDF, comme les autres classements.
(function(global) {
    'use strict';

    function champ() { return global.championship || { days: {} }; }

    function esc(v) {
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    // Même personne = même nom, sans casse, accents ni espaces en trop
    function personKey(name) {
        return String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
            .toLowerCase().replace(/\s+/g, ' ').trim();
    }

    function playerName(p) {
        return typeof global.getPlayerName === 'function' ? global.getPlayerName(p) : (p && p.name) || p || '';
    }

    function playerClub(p) {
        return p && typeof p === 'object' ? (p.club || '') : '';
    }

    function sortedDayNumbers() {
        return Object.keys(champ().days || {}).map(Number).sort(function(a, b) { return a - b; });
    }

    function isChronoDay(day) {
        return !!day && day.dayType === 'chrono';
    }

    function divisionNumbers(day) {
        var n = typeof global.getNumberOfDivisions === 'function' ? global.getNumberOfDivisions() : 3;
        var set = {};
        for (var i = 1; i <= n; i++) set[i] = true;
        Object.keys((day && day.players) || {}).forEach(function(d) {
            if (((day.players[d]) || []).length) set[d] = true;
        });
        return Object.keys(set).map(Number).sort(function(a, b) { return a - b; });
    }

    function formatTime(ms) {
        return typeof global.formatDurationHMS === 'function' ? global.formatDurationHMS(ms) : (Math.round(ms / 10) / 100) + 's';
    }

    function isSingle(dayNumber) {
        return typeof global.isSingleScoreMode === 'function' && global.isSingleScoreMode(dayNumber);
    }

    // ---------------------------------------------------------------
    // MATCHS
    // ---------------------------------------------------------------

    // Tous les matchs d'une division d'une journée, avec leur phase
    function divisionMatches(day, division) {
        var out = [];
        (day.matches && day.matches[division] || []).forEach(function(m) {
            out.push({ match: m, phase: m.tour ? 'Tour ' + m.tour : 'Match' });
        });
        var pool = day.pools && day.pools.divisions && day.pools.divisions[division];
        if (pool) {
            (pool.matches || []).forEach(function(m) { out.push({ match: m, phase: m.poolName || 'Poule' }); });
            (pool.finalPhase || []).forEach(function(m) { out.push({ match: m, phase: m.roundName || m.round || 'Phase finale' }); });
        }
        var finals = day.pools && day.pools.manualFinalPhase && day.pools.manualFinalPhase.divisions;
        var fdiv = finals && finals[division];
        if (fdiv && fdiv.rounds) {
            Object.keys(fdiv.rounds).forEach(function(roundName) {
                var round = fdiv.rounds[roundName];
                (round && round.matches || []).forEach(function(m) { out.push({ match: m, phase: roundName }); });
            });
        }
        return out;
    }

    function isBlank(v) { return v === undefined || v === null || v === ''; }

    // Un match vu par un joueur : adversaire, score de son point de vue, résultat
    function matchLine(entry, name) {
        var m = entry.match;
        var isP1 = m.player1 === name;
        var opponent = isP1 ? m.player2 : m.player1;
        var s1 = isP1 ? m.score1 : m.score2;
        var s2 = isP1 ? m.score2 : m.score1;
        var result = '', score = '';
        var mine = isP1 ? 'player1' : 'player2';
        if (m.forfaitBy) {
            result = m.forfaitBy === mine ? 'Forfait' : 'V (forfait)';
        } else if (!m.completed && (isBlank(m.score1) || isBlank(m.score2))) {
            result = 'À jouer';
        } else if (m.winner === null || m.winner === undefined) {
            result = m.completed ? 'N' : 'À jouer';
        } else {
            result = m.winner === name ? 'V' : 'D';
        }
        if (!isBlank(s1) && !isBlank(s2)) {
            score = s1 + '-' + s2;
            if (typeof global.setDetailSuffix === 'function') score += global.setDetailSuffix(m, isP1, ' ');
        }
        return { phase: entry.phase, opponent: opponent || '', score: score, result: result };
    }

    function dayRankOf(dayNumber, division, name) {
        if (isSingle(dayNumber)) {
            if (typeof global.singleScoreRanking !== 'function') return null;
            var rows = global.singleScoreRanking(dayNumber, division).filter(function(r) { return r.score !== null; });
            var row = rows.find(function(r) { return r.name === name; });
            return row ? { rank: row.rank, total: rows.length } : null;
        }
        if (typeof global.getDayDivisionRanking !== 'function') return null;
        var list = global.getDayDivisionRanking(dayNumber, division);
        var i = list.findIndex(function(p) { return p.name === name; });
        return i < 0 ? null : { rank: i + 1, total: list.length };
    }

    // ---------------------------------------------------------------
    // COURSES
    // ---------------------------------------------------------------

    function compareRace(a, b) {
        if ((b.distance || 0) !== (a.distance || 0)) return (b.distance || 0) - (a.distance || 0);
        return a.time - b.time;
    }

    function samePerf(a, b) {
        return (a.distance || 0) === (b.distance || 0) && Math.round(a.time / 10) === Math.round(b.time / 10);
    }

    // Rangs avec ex æquo (même distance, même centième)
    function assignRanks(list, same) {
        list.forEach(function(e, i) {
            e.rank = i > 0 && same(list[i - 1], e) ? list[i - 1].rank : i + 1;
        });
        return list;
    }

    // Classement d'une épreuve d'une journée (toutes ses séries), + hors course et à nager
    function rankEvent(chronoData, evt) {
        var entries = [], outOfRace = [], pending = [];
        var series = typeof global.getEventSeries === 'function' ? global.getEventSeries(chronoData, evt) : (evt.series || []);
        series.forEach(function(s) {
            var ranked = typeof global.rankSerieResults === 'function' ? global.rankSerieResults(s) : { entries: [], outOfRace: [] };
            var done = {};
            ranked.entries.forEach(function(e) {
                done[personKey(e.name)] = true;
                entries.push({ name: e.name, club: e.club || '', category: e.category || '', time: e.time, distance: e.distance || 0, serieName: s.name || '' });
            });
            ranked.outOfRace.forEach(function(o) {
                done[personKey(o.name)] = true;
                outOfRace.push({ name: o.name, club: o.club || '', status: o.status, serieName: s.name || '' });
            });
            (s.participants || []).forEach(function(p) {
                if (!p || !p.name || done[personKey(p.name)]) return;
                pending.push({ name: p.name, club: p.club || '', serieName: s.name || '', lane: s.laneMode ? p.laneNumber : null });
            });
        });
        entries.sort(compareRace);
        assignRanks(entries, samePerf);
        return { entries: entries, outOfRace: outOfRace, pending: pending };
    }

    // ---------------------------------------------------------------
    // FICHES INDIVIDUELLES
    // ---------------------------------------------------------------

    /**
     * Parcours de chaque personne, toutes journées : Matchs (par journée et division :
     * classement du jour, bilan, matchs) et Courses (épreuve, série, temps, rang).
     * Retourne { clé: { key, name, clubs[], matchDays[], races[] } } — clé = nom sans
     * casse ni accents (même personne dans les journées Matchs et Courses).
     */
    function collectPersonRecords() {
        var people = {};
        function person(name, club) {
            var key = personKey(name);
            if (!key) return null;
            if (!people[key]) people[key] = { key: key, name: name, clubs: [], matchDays: [], races: [] };
            var rec = people[key];
            if (club && rec.clubs.indexOf(club) < 0) rec.clubs.push(club);
            return rec;
        }
        var general = null;

        sortedDayNumbers().forEach(function(dayNumber) {
            var day = champ().days[dayNumber];
            if (!day) return;
            if (isChronoDay(day)) {
                var cd = day.chronoData;
                if (!cd) return;
                (cd.events || []).forEach(function(evt) {
                    var r = rankEvent(cd, evt);
                    var total = r.entries.length;
                    r.entries.forEach(function(e) {
                        var rec = person(e.name, e.club);
                        if (rec) rec.races.push({ dayNumber: dayNumber, eventName: evt.name, serieName: e.serieName, time: e.time, distance: e.distance, rank: e.rank, total: total, status: 'finished', category: e.category });
                    });
                    r.outOfRace.forEach(function(o) {
                        var rec = person(o.name, o.club);
                        if (rec) rec.races.push({ dayNumber: dayNumber, eventName: evt.name, serieName: o.serieName, status: o.status, total: total });
                    });
                    r.pending.forEach(function(p) {
                        var rec = person(p.name, p.club);
                        if (rec) rec.races.push({ dayNumber: dayNumber, eventName: evt.name, serieName: p.serieName, lane: p.lane, status: 'pending', total: total });
                    });
                });
                return;
            }
            divisionNumbers(day).forEach(function(division) {
                (day.players && day.players[division] || []).forEach(function(p) {
                    var name = playerName(p);
                    if (!name || name.toUpperCase() === 'BYE') return;
                    var rec = person(name, playerClub(p));
                    if (!rec) return;
                    var single = isSingle(dayNumber);
                    var stats = typeof global.calculatePlayerStats === 'function' ? global.calculatePlayerStats(dayNumber, division, name) : null;
                    var entry = { dayNumber: dayNumber, division: division, single: single, rank: dayRankOf(dayNumber, division, name) };
                    if (single) {
                        entry.score = stats ? stats.singleScore : null;
                    } else {
                        entry.wins = stats ? stats.wins : 0;
                        entry.draws = stats ? (stats.draws || 0) : 0;
                        entry.losses = stats ? stats.losses : 0;
                        entry.forfeits = stats ? (stats.forfeits || 0) : 0;
                        entry.points = stats ? stats.totalPoints : 0;
                        entry.pointsWon = stats ? stats.pointsWon : 0;
                        entry.pointsLost = stats ? stats.pointsLost : 0;
                        entry.matches = divisionMatches(day, division)
                            .filter(function(x) { return x.match && (x.match.player1 === name || x.match.player2 === name); })
                            .map(function(x) { return matchLine(x, name); });
                    }
                    rec.matchDays.push(entry);
                });
            });
        });

        // Place au classement général (journées Matchs seulement, par division)
        if (sortedDayNumbers().some(function(d) { return !isChronoDay(champ().days[d]); }) && typeof global.calculateGeneralRanking === 'function') {
            try { general = global.calculateGeneralRanking(); } catch (e) { general = null; }
        }
        if (general && general.hasData) {
            Object.keys(general.divisions).forEach(function(division) {
                var list = general.divisions[division] || [];
                list.forEach(function(p, i) {
                    var rec = people[personKey(p.name)];
                    if (rec) (rec.general = rec.general || []).push({ division: Number(division), rank: i + 1, total: list.length, points: p.totalPoints });
                });
            });
        }
        return people;
    }
    global.collectPersonRecords = collectPersonRecords;

    // Noms (triés) de toutes les personnes, pour le choix de la fiche
    function listPersonNames() {
        var people = collectPersonRecords();
        return Object.keys(people).map(function(k) { return people[k].name; })
            .sort(function(a, b) { return a.localeCompare(b, 'fr'); });
    }
    global.listPersonNames = listPersonNames;

    function ordinal(n) { return n === 1 ? '1er' : n + 'e'; }

    function raceResultText(r) {
        if (r.status === 'finished') return formatTime(r.time);
        if (r.status === 'dns') return 'Absent (DNS)';
        if (r.status === 'disq') return 'Disqualifié';
        return 'À nager' + (r.lane ? ' · couloir ' + r.lane : '');
    }

    function personSheetHTML(rec) {
        var html = '<section class="person-sheet">';
        html += '<h2>🪪 ' + esc(rec.name) + (rec.clubs.length ? ' <span class="muted">· ' + esc(rec.clubs.join(', ')) + '</span>' : '') + '</h2>';

        // Résumé
        var days = {};
        rec.matchDays.forEach(function(d) { days[d.dayNumber] = true; });
        rec.races.forEach(function(r) { days[r.dayNumber] = true; });
        var nDays = Object.keys(days).length;
        var w = 0, dr = 0, l = 0, played = 0;
        rec.matchDays.forEach(function(d) {
            if (d.single) return;
            w += d.wins; dr += d.draws; l += d.losses;
            played += (d.matches || []).filter(function(m) { return m.result !== 'À jouer'; }).length;
        });
        var finished = rec.races.filter(function(r) { return r.status === 'finished'; });
        var summary = [nDays + ' journée' + (nDays > 1 ? 's' : '')];
        if (played) summary.push(played + ' match' + (played > 1 ? 's' : '') + ' (' + w + ' V · ' + dr + ' N · ' + l + ' D)');
        if (rec.races.length) {
            var count = function(st) { return rec.races.filter(function(r) { return r.status === st; }).length; };
            var detail = [];
            if (finished.length !== rec.races.length) {
                if (finished.length) detail.push(finished.length + ' nagée' + (finished.length > 1 ? 's' : ''));
                if (count('pending')) detail.push(count('pending') + ' à nager');
                if (count('dns')) detail.push(count('dns') + ' absence' + (count('dns') > 1 ? 's' : ''));
                if (count('disq')) detail.push(count('disq') + ' disqualification' + (count('disq') > 1 ? 's' : ''));
            }
            summary.push(rec.races.length + ' course' + (rec.races.length > 1 ? 's' : '') + (detail.length ? ' (' + detail.join(', ') + ')' : ''));
        }
        var podiums = finished.filter(function(r) { return r.rank <= 3; }).length + rec.matchDays.filter(function(d) { return d.rank && d.rank.rank <= 3; }).length;
        if (podiums) summary.push('🏅 ' + podiums + ' podium' + (podiums > 1 ? 's' : ''));
        html += '<p class="summary">' + esc(summary.join(' · ')) + '</p>';
        (rec.general || []).forEach(function(g) {
            html += '<p class="summary">🏆 Classement général : <strong>' + ordinal(g.rank) + '</strong> sur ' + g.total + ' (Division ' + g.division + ', ' + g.points + ' pts)</p>';
        });

        // Matchs, journée par journée
        rec.matchDays.forEach(function(d) {
            var head = 'Journée ' + d.dayNumber + ' · Division ' + d.division;
            if (d.rank) head += ' · ' + ordinal(d.rank.rank) + ' sur ' + d.rank.total;
            html += '<h3>⚔️ ' + esc(head) + '</h3>';
            if (d.single) {
                html += '<p>Score : <strong>' + (d.score === null || d.score === undefined ? '—' : esc(d.score)) + '</strong></p>';
                return;
            }
            html += '<p class="muted">' + d.wins + ' V · ' + d.draws + ' N · ' + d.losses + ' D' + (d.forfeits ? ' · ' + d.forfeits + ' forfait' + (d.forfeits > 1 ? 's' : '') : '') +
                ' · ' + d.points + ' pts · ' + d.pointsWon + ' marqués / ' + d.pointsLost + ' encaissés</p>';
            if (!d.matches.length) { html += '<p class="muted">Aucun match.</p>'; return; }
            html += '<table><thead><tr><th>Phase</th><th>Adversaire</th><th>Score</th><th>Résultat</th></tr></thead><tbody>';
            d.matches.forEach(function(m) {
                var cls = m.result.charAt(0) === 'V' ? 'win' : m.result === 'D' || m.result === 'Forfait' ? 'loss' : '';
                html += '<tr><td>' + esc(m.phase) + '</td><td>' + esc(m.opponent) + '</td><td class="num">' + esc(m.score || '—') + '</td><td class="' + cls + '">' + esc(m.result) + '</td></tr>';
            });
            html += '</tbody></table>';
        });

        // Courses
        if (rec.races.length) {
            html += '<h3>🏁 Courses</h3>';
            html += '<table><thead><tr><th>Journée</th><th>Épreuve</th><th>Série</th><th>Résultat</th><th>Rang</th></tr></thead><tbody>';
            rec.races.forEach(function(r) {
                var rank = r.status === 'finished' ? (r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] + ' ' : '') + ordinal(r.rank) + ' sur ' + r.total : '—';
                html += '<tr><td>J' + r.dayNumber + '</td><td>' + esc(r.eventName) + '</td><td>' + esc(r.serieName) + '</td><td class="num">' + esc(raceResultText(r)) + '</td><td>' + esc(rank) + '</td></tr>';
            });
            html += '</tbody></table>';
        }
        if (!rec.matchDays.length && !rec.races.length) html += '<p class="muted">Aucune participation.</p>';
        return html + '</section>';
    }

    /** HTML des fiches : une personne (nom) ou toutes (names vide), une par page imprimée. */
    function buildPersonSheetsHTML(names) {
        var people = collectPersonRecords();
        var keys = names && names.length
            ? names.map(personKey).filter(function(k) { return people[k]; })
            : Object.keys(people).sort(function(a, b) { return people[a].name.localeCompare(people[b].name, 'fr'); });
        return keys.map(function(k) { return personSheetHTML(people[k]); }).join('');
    }
    global.buildPersonSheetsHTML = buildPersonSheetsHTML;

    // ---------------------------------------------------------------
    // MEILLEURES PERFORMANCES
    // ---------------------------------------------------------------

    /**
     * Performances par épreuve, toutes journées confondues.
     * - all = false (🥇 meilleures performances) : la meilleure de chaque personne ;
     * - all = true (📜 liste par épreuve) : toutes les performances (une personne peut
     *   apparaître une fois par journée), son record marqué `personalBest` quand elle
     *   en a plusieurs, et les absents / disqualifiés de l'épreuve (`outOfRace`).
     * races : par épreuve (même nom d'épreuve, sans casse ni accents, dans toutes les
     *   journées Courses), au temps (plus longue distance d'abord), avec la journée et
     *   la série. divisions : par division des journées Matchs, score (journées en score
     *   unique) et journée (points du jour, puis différence, puis victoires).
     */
    function calculateBestPerformances(all) {
        var events = {}, eventOrder = [];
        var divisions = {};
        function push(map, pk, item) { (map[pk] = map[pk] || []).push(item); }
        sortedDayNumbers().forEach(function(dayNumber) {
            var day = champ().days[dayNumber];
            if (!day) return;
            if (isChronoDay(day)) {
                var cd = day.chronoData;
                if (!cd) return;
                (cd.events || []).forEach(function(evt) {
                    var key = personKey(evt.name);
                    if (!key) return;
                    if (!events[key]) { events[key] = { eventName: evt.name, days: [], perfs: {}, outOfRace: [], fun: !!evt.fun }; eventOrder.push(key); }
                    var group = events[key];
                    var r = rankEvent(cd, evt);
                    if ((r.entries.length || r.outOfRace.length) && group.days.indexOf(dayNumber) < 0) group.days.push(dayNumber);
                    r.entries.forEach(function(e) {
                        push(group.perfs, personKey(e.name), { name: e.name, club: e.club, category: e.category, time: e.time, distance: e.distance, dayNumber: dayNumber, serieName: e.serieName });
                    });
                    r.outOfRace.forEach(function(o) {
                        group.outOfRace.push({ name: o.name, club: o.club, status: o.status, dayNumber: dayNumber, serieName: o.serieName });
                    });
                });
                return;
            }
            divisionNumbers(day).forEach(function(division) {
                var names = (day.players && day.players[division] || []).map(playerName)
                    .filter(function(n) { return n && n.toUpperCase() !== 'BYE'; });
                if (!names.length) return;
                var div = divisions[division] = divisions[division] || { division: division, scores: {}, days: {} };
                names.forEach(function(name) {
                    var pk = personKey(name);
                    if (isSingle(dayNumber)) {
                        var score = typeof global.getSingleScore === 'function' ? global.getSingleScore(dayNumber, division, name) : null;
                        if (score === null || score === undefined) return;
                        push(div.scores, pk, { name: name, score: score, dayNumber: dayNumber });
                        return;
                    }
                    var st = typeof global.calculatePlayerStats === 'function' ? global.calculatePlayerStats(dayNumber, division, name) : null;
                    if (!st || !(st.matchesPlayed > 0)) return;
                    push(div.days, pk, { name: name, dayNumber: dayNumber, points: st.totalPoints, wins: st.wins, draws: st.draws || 0, losses: st.losses, diff: st.pointsWon - st.pointsLost, played: st.matchesPlayed });
                });
            });
        });

        // Meilleure de chaque personne, ou toutes (record personnel marqué)
        function pick(map, compare) {
            var out = [];
            Object.keys(map).forEach(function(pk) {
                var list = map[pk].slice().sort(compare);
                if (!all) { out.push(list[0]); return; }
                list.forEach(function(item, i) { item.personalBest = list.length > 1 && i === 0; out.push(item); });
            });
            return out;
        }
        function byScore(a, b) { return b.score - a.score; }

        var races = eventOrder.map(function(key) {
            var g = events[key];
            var list = pick(g.perfs, compareRace).sort(function(a, b) { return compareRace(a, b) || a.dayNumber - b.dayNumber; });
            assignRanks(list, samePerf);
            var dist = {};
            list.forEach(function(e) { dist[e.distance || 0] = true; });
            return { eventName: g.eventName, days: g.days.sort(function(x, y) { return x - y; }), fun: g.fun, showDistance: Object.keys(dist).length > 1,
                showClub: list.some(function(e) { return !!e.club; }) || (all && g.outOfRace.some(function(o) { return !!o.club; })),
                people: Object.keys(g.perfs).length, entries: list, outOfRace: all ? g.outOfRace : [] };
        }).filter(function(g) { return g.entries.length > 0 || g.outOfRace.length > 0; });

        var divs = Object.keys(divisions).map(Number).sort(function(a, b) { return a - b; }).map(function(d) {
            var div = divisions[d];
            var scores = pick(div.scores, byScore)
                .sort(function(a, b) { return (b.score - a.score) || a.name.localeCompare(b.name, 'fr') || a.dayNumber - b.dayNumber; });
            assignRanks(scores, function(a, b) { return a.score === b.score; });
            var days = pick(div.days, compareDay)
                .sort(function(a, b) { return compareDay(a, b) || a.name.localeCompare(b.name, 'fr') || a.dayNumber - b.dayNumber; });
            assignRanks(days, function(a, b) { return compareDay(a, b) === 0; });
            return { division: d, scores: scores, days: days };
        }).filter(function(d) { return d.scores.length || d.days.length; });

        return { races: races, divisions: divs };
    }
    global.calculateBestPerformances = calculateBestPerformances;

    // Meilleure journée de matchs : points du jour, puis différence, puis victoires
    function compareDay(a, b) {
        return (b.points - a.points) || (b.diff - a.diff) || (b.wins - a.wins);
    }

    function medal(rank) {
        return rank <= 3 ? ['🥇', '🥈', '🥉'][rank - 1] + ' ' : '';
    }

    function nameCell(e) {
        return '<td><strong>' + esc(e.name) + '</strong>' + (e.personalBest ? ' <span class="pb" title="Meilleure performance de cette personne">★ record perso</span>' : '') + '</td>';
    }

    // all = false : meilleures performances ; true : toutes les performances par épreuve
    function buildBestPerformancesHTML(all) {
        var data = calculateBestPerformances(all);
        var html = '';
        if (data.races.length) {
            html += all ? '<h2>🏁 Courses — toutes les performances par épreuve</h2>' : '<h2>🏁 Courses — meilleure performance par épreuve</h2>';
            data.races.forEach(function(g) {
                var count = all
                    ? g.entries.length + ' performance' + (g.entries.length > 1 ? 's' : '') + ' · ' + g.people + ' personne' + (g.people > 1 ? 's' : '')
                    : g.entries.length + ' participant' + (g.entries.length > 1 ? 's' : '');
                html += '<div class="division"><h3>' + esc(g.eventName) + (g.fun ? ' 🎉' : '') +
                    ' <span class="muted">· ' + (g.days.length > 1 ? 'journées ' : 'journée ') + g.days.map(function(d) { return 'J' + d; }).join(', ') +
                    ' · ' + count + '</span></h3>';
                var cols = 4 + (g.showClub ? 1 : 0) + (g.showDistance ? 1 : 0);
                html += '<table><thead><tr><th>Rang</th><th>Nom</th>' + (g.showClub ? '<th>Club</th>' : '') + (g.showDistance ? '<th>Distance</th>' : '') + '<th>Temps</th><th>Réalisé</th></tr></thead><tbody>';
                g.entries.forEach(function(e) {
                    html += '<tr><td class="rank">' + medal(e.rank) + e.rank + '</td>' + nameCell(e) + (g.showClub ? '<td>' + esc(e.club || '—') + '</td>' : '') +
                        (g.showDistance ? '<td class="num">' + (e.distance || 0) + ' m</td>' : '') +
                        '<td class="num">' + esc(formatTime(e.time)) + '</td><td class="muted">J' + e.dayNumber + (e.serieName ? ' · ' + esc(e.serieName) : '') + '</td></tr>';
                });
                g.outOfRace.forEach(function(o) {
                    html += '<tr class="out"><td class="rank">—</td><td>' + esc(o.name) + '</td>' + (g.showClub ? '<td>' + esc(o.club || '—') + '</td>' : '') +
                        (g.showDistance ? '<td></td>' : '') + '<td>' + (o.status === 'disq' ? 'Disqualifié' : 'Absent (DNS)') + '</td><td class="muted">J' + o.dayNumber + (o.serieName ? ' · ' + esc(o.serieName) : '') + '</td></tr>';
                });
                if (!g.entries.length && !g.outOfRace.length) html += '<tr><td colspan="' + cols + '">—</td></tr>';
                html += '</tbody></table></div>';
            });
        }
        if (data.divisions.length) {
            html += all ? '<h2>⚔️ Matchs — toutes les journées par division</h2>' : '<h2>⚔️ Matchs — meilleure performance par division</h2>';
            data.divisions.forEach(function(d) {
                html += '<div class="division">';
                if (d.scores.length) {
                    html += '<h3>Division ' + d.division + (all ? ' · tous les scores' : ' · meilleur score') + '</h3>';
                    html += '<table><thead><tr><th>Rang</th><th>Joueur</th><th>Score</th><th>Réalisé</th></tr></thead><tbody>';
                    d.scores.forEach(function(e) {
                        html += '<tr><td class="rank">' + medal(e.rank) + e.rank + '</td>' + nameCell(e) + '<td class="num">' + esc(e.score) + '</td><td class="muted">J' + e.dayNumber + '</td></tr>';
                    });
                    html += '</tbody></table>';
                }
                if (d.days.length) {
                    html += '<h3>Division ' + d.division + (all ? ' · toutes les journées' : ' · meilleure journée') + '</h3>';
                    html += '<table><thead><tr><th>Rang</th><th>Joueur</th><th>Points</th><th>V · N · D</th><th>Diff</th><th>Réalisé</th></tr></thead><tbody>';
                    d.days.forEach(function(e) {
                        html += '<tr><td class="rank">' + medal(e.rank) + e.rank + '</td>' + nameCell(e) + '<td class="num">' + e.points + '</td><td class="num">' +
                            e.wins + ' · ' + e.draws + ' · ' + e.losses + '</td><td class="num">' + (e.diff > 0 ? '+' : '') + e.diff + '</td><td class="muted">J' + e.dayNumber + '</td></tr>';
                    });
                    html += '</tbody></table>';
                }
                html += '</div>';
            });
        }
        return html;
    }
    global.buildBestPerformancesHTML = buildBestPerformancesHTML;

    // ---------------------------------------------------------------
    // LISTE DE RÉINSCRIPTION (liste à cocher)
    // ---------------------------------------------------------------

    /**
     * Toutes les personnes déjà venues (journées Matchs et Courses), regroupées par club,
     * pour cocher qui réinscrire à la compétition suivante. Pour chacune : épreuves déjà
     * faites avec son meilleur temps (utile comme temps d'engagement), catégories,
     * divisions jouées et dernière journée.
     * → [{ club, people: [{ name, club, categories[], events: [{name, time, distance}], divisions[], lastDay }] }]
     * (clubs dans l'ordre alphabétique, « sans club » en dernier ; personnes par nom)
     */
    function buildReregistrationList() {
        var people = collectPersonRecords();
        var groups = {};
        Object.keys(people).forEach(function(k) {
            var rec = people[k];
            var events = {}, order = [], categories = [], divisions = [], lastDay = 0, lastDivision = null, lastMatchDay = 0;
            rec.races.forEach(function(r) {
                lastDay = Math.max(lastDay, r.dayNumber);
                if (r.category && categories.indexOf(r.category) < 0) categories.push(r.category);
                var ek = personKey(r.eventName);
                if (!events[ek]) { events[ek] = { name: r.eventName, time: null, distance: 0 }; order.push(ek); }
                var e = events[ek];
                if (r.status !== 'finished' || typeof r.time !== 'number') return;
                var cand = { time: r.time, distance: r.distance || 0 };
                if (e.time === null || compareRace(cand, e) < 0) { e.time = cand.time; e.distance = cand.distance; }
            });
            rec.matchDays.forEach(function(d) {
                lastDay = Math.max(lastDay, d.dayNumber);
                if (divisions.indexOf(d.division) < 0) divisions.push(d.division);
                if (d.dayNumber >= lastMatchDay) { lastMatchDay = d.dayNumber; lastDivision = d.division; }
            });
            var club = rec.clubs[0] || '';
            (groups[club] = groups[club] || []).push({
                name: rec.name,
                club: rec.clubs.join(', '),
                mainClub: club,
                lastDivision: lastDivision,
                categories: categories,
                events: order.map(function(ek) { return events[ek]; }),
                divisions: divisions.sort(function(a, b) { return a - b; }),
                lastDay: lastDay
            });
        });
        return Object.keys(groups)
            .sort(function(a, b) { return a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'fr'); })
            .map(function(club) {
                return {
                    club: club,
                    people: groups[club].sort(function(a, b) { return a.name.localeCompare(b.name, 'fr'); })
                };
            });
    }
    global.buildReregistrationList = buildReregistrationList;

    // Colonnes au choix, à chaque ouverture de la fenêtre « ☑️ Liste de réinscription »
    // (pas de mémorisation : tout est coché au départ, on décoche selon le besoin du moment)
    var REREG_OPTIONS = [
        { key: 'byClub', label: 'Regrouper par club', hint: 'Une section par club ; sinon une seule liste avec une colonne Club' },
        { key: 'category', label: 'Catégorie' },
        { key: 'events', label: 'Épreuves déjà faites' },
        { key: 'times', label: 'Meilleur temps de chaque épreuve', hint: 'Utile comme temps d\'engagement', needs: 'events' },
        { key: 'division', label: 'Division (journées Matchs)' },
        { key: 'lastDay', label: 'Dernière journée' },
        { key: 'write', label: 'Colonne « À inscrire / remarques »', hint: 'Vide, à remplir à la main' },
        { key: 'blanks', label: 'Lignes vides pour les nouveaux' }
    ];
    global.REREG_OPTIONS = REREG_OPTIONS;

    // Choix complets : une option absente vaut « oui »
    function normalizeReregistrationOptions(opts) {
        var out = {};
        REREG_OPTIONS.forEach(function(o) { out[o.key] = !(opts && opts[o.key] === false); });
        return out;
    }
    global.normalizeReregistrationOptions = normalizeReregistrationOptions;

    function eventsText(p, withTimes) {
        return p.events.map(function(e) { return e.name + (withTimes && e.time !== null ? ' ' + formatTime(e.time) : ''); }).join(' · ');
    }

    /**
     * Colonnes de la liste selon les choix (opts) et les données : une colonne cochée mais
     * vide pour tout le monde (aucune catégorie, une seule journée…) n'est pas affichée.
     * → [{ key, head, cell(p) }] (sans la case à cocher ni le nom)
     */
    function reregistrationColumns(groups, opts, forCSV) {
        var all = [];
        groups.forEach(function(g) { all = all.concat(g.people); });
        var cols = [];
        if (forCSV || !opts.byClub) {
            if (forCSV || all.some(function(p) { return p.club; })) cols.push({ key: 'club', head: 'Club', cell: function(p) { return p.club; } });
        }
        if (opts.category && all.some(function(p) { return p.categories.length; })) {
            cols.push({ key: 'category', head: 'Catégorie', cell: function(p) { return p.categories.join(', '); } });
        }
        if (opts.events && all.some(function(p) { return p.events.length; })) {
            var withTimes = opts.times && all.some(function(p) { return p.events.some(function(e) { return e.time !== null; }); });
            cols.push({ key: 'events', cls: 'events', head: 'Épreuves déjà faites' + (withTimes ? ' (meilleur temps)' : ''), cell: function(p) { return eventsText(p, withTimes); } });
        }
        if (opts.division && all.some(function(p) { return p.divisions.length; })) {
            cols.push({ key: 'division', head: 'Division', cell: function(p) { return p.divisions.map(function(d) { return 'D' + d; }).join(', '); } });
        }
        // Dernière journée : seulement si les personnes ne sont pas toutes venues au même moment
        if (opts.lastDay && all.some(function(p) { return p.lastDay !== all[0].lastDay; })) {
            cols.push({ key: 'lastDay', head: forCSV ? 'Dernière journée' : 'Dernière', cell: function(p) { return p.lastDay ? 'J' + p.lastDay : ''; } });
        }
        if (opts.write) cols.push({ key: 'write', cls: 'write', head: 'À inscrire / remarques', cell: function() { return ''; } });
        return cols;
    }
    global.reregistrationColumns = reregistrationColumns;

    /** Document à imprimer : une case ☐ par personne, colonnes au choix (opts, sinon tout). */
    function buildReregistrationHTML(opts) {
        opts = normalizeReregistrationOptions(opts);
        var groups = buildReregistrationList();
        if (!groups.length) return '';
        var cols = reregistrationColumns(groups, opts, false);
        var total = groups.reduce(function(n, g) { return n + g.people.length; }, 0);
        var head = '<table class="checklist"><thead><tr><th class="check">✓</th><th>Nom</th>' +
            cols.map(function(c) { return '<th' + (c.cls ? ' class="' + c.cls + '"' : '') + '>' + esc(c.head) + '</th>'; }).join('') +
            '</tr></thead><tbody>';
        function rows(people, groupClub) {
            return people.map(function(p) {
                return '<tr><td class="check"><span class="box"></span></td><td><strong>' + esc(p.name) + '</strong>' +
                    (opts.byClub && p.club && p.club !== groupClub ? ' <span class="muted">' + esc(p.club) + '</span>' : '') + '</td>' +
                    cols.map(function(c) { return '<td' + (c.cls ? ' class="' + c.cls + '"' : '') + '>' + esc(c.cell(p)) + '</td>'; }).join('') + '</tr>';
            }).join('');
        }
        var html = '<p class="summary">' + total + ' personne' + (total > 1 ? 's' : '') + ' · ' + groups.length + ' club' + (groups.length > 1 ? 's' : '') +
            ' — cochez les personnes à réinscrire.</p>';
        if (opts.byClub) {
            groups.forEach(function(g) {
                html += '<section class="club-block"><h2>' + esc(g.club || 'Sans club') + ' <span class="muted">(' + g.people.length + ')</span></h2>' +
                    head + rows(g.people, g.club) + '</tbody></table></section>';
            });
        } else {
            var everyone = [];
            groups.forEach(function(g) { everyone = everyone.concat(g.people); });
            everyone.sort(function(a, b) { return a.name.localeCompare(b.name, 'fr'); });
            html += '<section class="club-block">' + head + rows(everyone, '') + '</tbody></table></section>';
        }
        if (opts.blanks) {
            html += '<section class="club-block"><h2>Nouveaux</h2><table class="checklist"><thead><tr><th class="check">✓</th><th>Nom</th><th>Club</th>' +
                (opts.write ? '<th class="write">À inscrire / remarques</th>' : '') + '</tr></thead><tbody>';
            for (var i = 0; i < 8; i++) {
                html += '<tr class="blank"><td class="check"><span class="box"></span></td><td></td><td></td>' + (opts.write ? '<td class="write"></td>' : '') + '</tr>';
            }
            html += '</tbody></table></section>';
        }
        return html;
    }
    global.buildReregistrationHTML = buildReregistrationHTML;

    // ---------------------------------------------------------------
    // DOCUMENTS
    // ---------------------------------------------------------------

    function listDocCSS() {
        return `
            * { box-sizing: border-box; }
            body { font-family: 'Segoe UI', Arial, sans-serif; color: #1f2d3a; background: #f4f6f9; margin: 0; padding: 20px; font-size: 13px; }
            .content { max-width: 960px; margin: 0 auto; }
            .doc-toolbar { display: flex; gap: 8px; justify-content: flex-end; margin-bottom: 12px; }
            .doc-toolbar button { padding: 8px 14px; border: none; border-radius: 6px; background: #09679e; color: #fff; font-size: 13px; cursor: pointer; }
            h2 { font-size: 17px; margin: 22px 0 10px; color: #1a365d; }
            h3 { font-size: 14px; margin: 16px 0 6px; color: #1f2d3a; }
            .person-sheet, .division { background: #fff; border-radius: 10px; padding: 14px 18px; margin-bottom: 16px; box-shadow: 0 1px 4px rgba(0,0,0,0.08); }
            .person-sheet h2 { margin-top: 0; }
            .summary { margin: 4px 0; }
            .muted { color: #586566; font-weight: normal; font-size: 12px; }
            table { width: 100%; border-collapse: collapse; margin: 4px 0 8px; }
            th { background: #eef2f7; text-align: left; font-size: 12px; padding: 6px 8px; border-bottom: 2px solid #cfd8e3; }
            td { padding: 5px 8px; border-bottom: 1px solid #e5eaf0; }
            td.num { font-family: monospace; white-space: nowrap; }
            td.rank { white-space: nowrap; font-weight: 600; }
            td.win { color: #017239; font-weight: 600; }
            td.loss { color: #d03427; font-weight: 600; }
            .pb { color: #8b5700; font-size: 11px; font-weight: 600; white-space: nowrap; }
            tr.out td { color: #586566; }
            .club-block { background: #fff; border-radius: 10px; padding: 10px 18px; margin-bottom: 14px; box-shadow: 0 1px 4px rgba(0,0,0,0.08); }
            .club-block h2 { margin: 6px 0 8px; }
            table.checklist td { padding: 7px 8px; vertical-align: middle; }
            table.checklist th.check, table.checklist td.check { width: 34px; text-align: center; }
            table.checklist .box { display: inline-block; width: 16px; height: 16px; border: 2px solid #1f2d3a; border-radius: 3px; vertical-align: middle; }
            table.checklist td.events { font-size: 12px; }
            table.checklist .write { width: 28%; }
            table.checklist td.write { border-bottom: 1px solid #586566; }
            table.checklist tr.blank td { height: 30px; }
            table.checklist tr { break-inside: avoid; page-break-inside: avoid; }
            @media print {
                .doc-toolbar { display: none !important; }
                .person-sheet, .division, .club-block { box-shadow: none; padding: 0; margin-bottom: 12px; }
                .person-sheet ~ .person-sheet { break-before: page; page-break-before: always; }
            }`;
    }

    // csvArgs : arguments de downloadListCSV (ex. ['all'] ou ['sheets', ['Léa']]) → bouton
    // « 📊 Excel (CSV) » dans la barre du document (appelle l'application, window.opener)
    function buildListDocument(subtitle, bodyHTML, csvArgs) {
        var title = typeof global.rankingDocTitle === 'function' ? global.rankingDocTitle() : 'Championnat';
        var header = typeof global.rankingDocHeaderHTML === 'function' ? global.rankingDocHeaderHTML(subtitle)
            : '<h1>' + esc(title) + '</h1><p>' + esc(subtitle) + '</p>';
        return '<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">' +
            '<title>' + esc(subtitle + ' — ' + title) + '</title><style>' + listDocCSS() +
            (typeof global.rankingDocHeaderCSS === 'function' ? global.rankingDocHeaderCSS() : '') +
            (typeof global.rankingPrintCSS === 'function' ? global.rankingPrintCSS() : '') +
            '</style></head><body><div class="content">' +
            '<div class="doc-toolbar">' +
            (csvArgs ? '<button type="button" onclick="if (window.opener && !window.opener.closed && window.opener.downloadListCSV) { window.opener.downloadListCSV.apply(null, ' +
                esc(JSON.stringify(csvArgs)) + '); } else { alert(\'Fenêtre de l\\\'application fermée : exportez depuis le menu 📋 Listes.\'); }" title="Fichier à ouvrir dans Excel, LibreOffice ou Google Sheets">📊 Excel (CSV)</button>' : '') +
            '<button type="button" onclick="window.print()">🖨️ Imprimer / PDF</button></div>' +
            header + bodyHTML + '</div></body></html>';
    }
    global.buildListDocument = buildListDocument;

    function openDocument(html) {
        var w = global.open('', '_blank', 'width=1000,height=800,scrollbars=yes,resizable=yes');
        if (!w) {
            alert('Impossible d\'ouvrir une nouvelle fenêtre. Autorisez les fenêtres pop-up pour ce site.');
            return false;
        }
        w.document.write(html);
        w.document.close();
        w.focus();
        return true;
    }

    function openBestPerformances() {
        var body = buildBestPerformancesHTML(false);
        if (!body) {
            alert('Aucune performance à lister : saisissez des temps de course ou des scores de matchs.');
            return false;
        }
        return openDocument(buildListDocument('Meilleures performances — toutes journées', body, ['best']));
    }
    global.openBestPerformances = openBestPerformances;

    function openAllPerformances() {
        var body = buildBestPerformancesHTML(true);
        if (!body) {
            alert('Aucune performance à lister : saisissez des temps de course ou des scores de matchs.');
            return false;
        }
        return openDocument(buildListDocument('Toutes les performances par épreuve — toutes journées', body, ['all']));
    }
    global.openAllPerformances = openAllPerformances;

    function openReregistrationList(opts) {
        opts = normalizeReregistrationOptions(opts);
        var body = buildReregistrationHTML(opts);
        if (!body) {
            alert('Aucun joueur ni participant pour l\'instant.');
            return false;
        }
        return openDocument(buildListDocument('Liste de réinscription — à cocher', body, ['checklist', opts]));
    }
    global.openReregistrationList = openReregistrationList;

    // Fenêtre de choix des colonnes, puis liste à imprimer ou Excel
    function showReregistrationModal() {
        closeReregistrationModal();
        var opts = normalizeReregistrationOptions(null);
        var modal = document.createElement('div');
        modal.id = 'reregistrationModal';
        modal.innerHTML =
            '<div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; justify-content: center; align-items: center; z-index: 10000;">' +
            '<div style="background: white; padding: 24px; border-radius: 10px; width: 92%; max-width: 480px; max-height: 90vh; overflow-y: auto;">' +
            '<h3 style="margin-top: 0;">☑️ Liste de réinscription</h3>' +
            '<p style="color: #586566; font-size: 13px; margin: 0 0 12px;">Tous les athlètes déjà venus, avec une case à cocher, pour préparer la prochaine compétition. Choisissez ce qui apparaît :</p>' +
            REREG_OPTIONS.map(function(o) {
                var id = 'rereg-opt-' + o.key;
                return '<label for="' + id + '" style="display: flex; gap: 8px; align-items: flex-start; padding: 6px 0; cursor: pointer;' + (o.needs ? ' margin-left: 24px;' : '') + '">' +
                    '<input type="checkbox" id="' + id + '" data-rereg-opt="' + o.key + '"' + (opts[o.key] ? ' checked' : '') +
                    (o.needs && !opts[o.needs] ? ' disabled' : '') + ' onchange="onReregistrationOptionChange()" style="margin-top: 3px;">' +
                    '<span>' + esc(o.label) + (o.hint ? '<br><span style="color: #586566; font-size: 12px;">' + esc(o.hint) + '</span>' : '') + '</span></label>';
            }).join('') +
            '<div style="display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; margin-top: 16px;">' +
            '<button type="button" class="btn btn-secondary" onclick="closeReregistrationModal()">Annuler</button>' +
            '<button type="button" class="btn btn-secondary" onclick="confirmReregistrationModal(\'csv\')" title="Une ligne par personne, colonne « Réinscrire » à cocher">📊 Excel (CSV)</button>' +
            '<button type="button" class="btn btn-secondary" onclick="confirmReregistrationModal(\'import\')" title="Colonnes Nom, Prénom, Club, Catégorie, Épreuve (avec le meilleur temps), Division : à réimporter dans « ➕ Ajouter des participants » ou « ➕ Ajouter des joueurs »">📥 Fichier à importer</button>' +
            '<button type="button" class="btn btn-primary" onclick="confirmReregistrationModal(\'open\')">☑️ Ouvrir la liste</button>' +
            '</div>' +
            '<p style="color: #586566; font-size: 12px; margin: 12px 0 0;">📥 <strong>Fichier à importer</strong> : une ligne par personne et par épreuve, au format du tableau d\'ajout. ' +
            'Marquez d\'un « x » la colonne Réinscrire des lignes à garder (ou supprimez les autres), puis importez le fichier dans « ➕ Ajouter des participants » / « ➕ Ajouter des joueurs », ou collez-le dans leur onglet 📊 Tableau. Des choix ci-dessus, seul « Regrouper par club » (ordre des lignes) vaut pour ce fichier.</p>' +
            '</div></div>';
        document.body.appendChild(modal);
    }
    global.showReregistrationModal = showReregistrationModal;

    function readReregistrationModal() {
        var opts = {};
        document.querySelectorAll('#reregistrationModal [data-rereg-opt]').forEach(function(box) {
            opts[box.getAttribute('data-rereg-opt')] = box.checked;
        });
        return normalizeReregistrationOptions(opts);
    }

    // « Meilleur temps » n'a de sens qu'avec les épreuves
    function onReregistrationOptionChange() {
        var opts = readReregistrationModal();
        REREG_OPTIONS.forEach(function(o) {
            if (!o.needs) return;
            var box = document.getElementById('rereg-opt-' + o.key);
            if (box) box.disabled = !opts[o.needs];
        });
    }
    global.onReregistrationOptionChange = onReregistrationOptionChange;

    function closeReregistrationModal() {
        var m = document.getElementById('reregistrationModal');
        if (m) m.remove();
    }
    global.closeReregistrationModal = closeReregistrationModal;

    /** action = 'open' (document à imprimer), 'csv' ou 'import' (fichier à réimporter), avec les choix cochés. */
    function confirmReregistrationModal(action) {
        var opts = readReregistrationModal();
        closeReregistrationModal();
        return action === 'csv' ? downloadListCSV('checklist', opts)
            : action === 'import' ? downloadListCSV('import', opts)
            : openReregistrationList(opts);
    }
    global.confirmReregistrationModal = confirmReregistrationModal;

    function openPersonSheets(names) {
        var body = buildPersonSheetsHTML(names);
        if (!body) {
            alert(names && names.length ? 'Personne introuvable : ' + names.join(', ') : 'Aucun joueur ni participant pour l\'instant.');
            return false;
        }
        var subtitle = names && names.length === 1 ? 'Fiche individuelle' : 'Fiches individuelles';
        return openDocument(buildListDocument(subtitle, body, ['sheets', names && names.length ? names : []]));
    }
    global.openPersonSheets = openPersonSheets;

    // Fenêtre de choix de la personne
    function showPersonSheetModal() {
        closePersonSheetModal();
        var names = listPersonNames();
        if (!names.length) {
            alert('Aucun joueur ni participant pour l\'instant.');
            return;
        }
        var modal = document.createElement('div');
        modal.id = 'personSheetModal';
        modal.innerHTML =
            '<div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; justify-content: center; align-items: center; z-index: 10000;">' +
            '<div style="background: white; padding: 24px; border-radius: 10px; width: 92%; max-width: 480px;">' +
            '<h3 style="margin-top: 0;">🪪 Fiche individuelle</h3>' +
            '<p style="color: #586566; font-size: 13px; margin: 0 0 12px;">Tout le parcours d\'une personne : matchs (scores, adversaires, classement du jour) et courses (temps, rang dans l\'épreuve), toutes journées confondues.</p>' +
            '<label for="personSheetName" style="display: block; font-size: 13px; margin-bottom: 4px;">Nom (' + names.length + ' personnes)</label>' +
            '<input type="text" id="personSheetName" list="personSheetNames" autocomplete="off" placeholder="Tapez un nom…" ' +
            'onkeydown="if (event.key === \'Enter\') { event.preventDefault(); openSelectedPersonSheet(); }" ' +
            'style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 14px; box-sizing: border-box;">' +
            '<datalist id="personSheetNames">' + names.map(function(n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>' +
            '<div style="display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; margin-top: 16px;">' +
            '<button type="button" class="btn btn-secondary" onclick="closePersonSheetModal()">Annuler</button>' +
            '<button type="button" class="btn btn-secondary" onclick="closePersonSheetModal(); openPersonSheets([])" title="Une fiche par page, à imprimer ou à enregistrer en PDF">📚 Toutes les fiches</button>' +
            '<button type="button" class="btn btn-primary" onclick="openSelectedPersonSheet()">🪪 Ouvrir la fiche</button>' +
            '</div></div></div>';
        document.body.appendChild(modal);
        var input = document.getElementById('personSheetName');
        if (input) input.focus();
    }
    global.showPersonSheetModal = showPersonSheetModal;

    function closePersonSheetModal() {
        var m = document.getElementById('personSheetModal');
        if (m) m.remove();
    }
    global.closePersonSheetModal = closePersonSheetModal;

    function openSelectedPersonSheet() {
        var input = document.getElementById('personSheetName');
        var name = input ? input.value.trim() : '';
        if (!name) { if (input) input.focus(); return false; }
        var people = collectPersonRecords();
        if (!people[personKey(name)]) {
            if (typeof global.showNotification === 'function') global.showNotification('« ' + name + ' » introuvable : choisissez un nom dans la liste', 'warning');
            return false;
        }
        closePersonSheetModal();
        return openPersonSheets([name]);
    }
    global.openSelectedPersonSheet = openSelectedPersonSheet;

    // ---------------------------------------------------------------
    // EXPORT CSV (Excel)
    // ---------------------------------------------------------------
    // Point-virgule, virgule décimale, BOM UTF-8 et fins de ligne Windows : le fichier
    // s'ouvre directement dans Excel en français (accents compris), LibreOffice, Sheets.

    function csvCell(v) {
        if (v === null || v === undefined) return '';
        if (typeof v === 'number') return isFinite(v) ? String(v).replace('.', ',') : '';
        var t = String(v);
        // Texte pris pour une formule par le tableur (=, +, -, @) : neutralisé
        if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
        return /[";\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
    }

    function toCSV(header, rows) {
        return '﻿' + [header].concat(rows).map(function(r) { return r.map(csvCell).join(';'); }).join('\r\n') + '\r\n';
    }
    global.listsToCSV = toCSV;

    function seconds(ms) { return Math.round(ms / 10) / 100; }

    /** CSV des performances (all = toutes, sinon la meilleure de chacun) : une ligne par performance. */
    function buildPerformancesCSV(all) {
        var data = calculateBestPerformances(all);
        var header = ['Type', 'Épreuve / division', 'Rang', 'Nom', 'Club', 'Temps', 'Temps (s)', 'Distance (m)', 'Score', 'Points', 'V', 'N', 'D', 'Diff', 'Journée', 'Série', 'Statut'];
        if (all) header.push('Record perso');
        var rows = [];
        function row(cells, pb) { if (all) cells.push(pb ? 'oui' : ''); rows.push(cells); }
        data.races.forEach(function(g) {
            g.entries.forEach(function(e) {
                row(['Course', g.eventName, e.rank, e.name, e.club || '', formatTime(e.time), seconds(e.time), e.distance || null, null, null, null, null, null, null, 'J' + e.dayNumber, e.serieName || '', 'Terminé'], e.personalBest);
            });
            g.outOfRace.forEach(function(o) {
                row(['Course', g.eventName, null, o.name, o.club || '', '', null, null, null, null, null, null, null, null, 'J' + o.dayNumber, o.serieName || '', o.status === 'disq' ? 'Disqualifié' : 'Absent (DNS)'], false);
            });
        });
        data.divisions.forEach(function(d) {
            d.scores.forEach(function(e) {
                row(['Score', 'Division ' + d.division, e.rank, e.name, '', '', null, null, e.score, null, null, null, null, null, 'J' + e.dayNumber, '', ''], e.personalBest);
            });
            d.days.forEach(function(e) {
                row(['Matchs', 'Division ' + d.division, e.rank, e.name, '', '', null, null, null, e.points, e.wins, e.draws, e.losses, e.diff, 'J' + e.dayNumber, '', ''], e.personalBest);
            });
        });
        return rows.length ? toCSV(header, rows) : '';
    }
    global.buildPerformancesCSV = buildPerformancesCSV;

    /** CSV des fiches : une ligne par match ou par course (names vide = tout le monde). */
    function buildPersonSheetsCSV(names) {
        var people = collectPersonRecords();
        var keys = names && names.length
            ? names.map(personKey).filter(function(k) { return people[k]; })
            : Object.keys(people).sort(function(a, b) { return people[a].name.localeCompare(people[b].name, 'fr'); });
        // Score « 11–6 » (tiret long) et classement « 11e sur 27 » : « 11-6 » ou « 7 / 27 »
        // seraient pris pour des dates par Excel
        var header = ['Nom', 'Club', 'Type', 'Journée', 'Division / épreuve', 'Phase / série', 'Adversaire', 'Score', 'Résultat', 'Temps', 'Temps (s)', 'Rang (jour / épreuve)', 'Sur', 'Classement général'];
        var xlScore = function(t) { return String(t || '').replace(/(\d)-(\d)/g, '$1–$2'); };
        var rows = [];
        keys.forEach(function(k) {
            var rec = people[k];
            var club = rec.clubs.join(', ');
            rec.matchDays.forEach(function(d) {
                var general = (rec.general || []).find(function(g) { return g.division === d.division; });
                var gen = general ? ordinal(general.rank) + ' sur ' + general.total : '';
                var rank = d.rank ? d.rank.rank : null, total = d.rank ? d.rank.total : null;
                if (d.single) {
                    rows.push([rec.name, club, 'Score', 'J' + d.dayNumber, 'Division ' + d.division, '', '', d.score, '', '', null, rank, total, gen]);
                    return;
                }
                if (!d.matches.length) {
                    rows.push([rec.name, club, 'Match', 'J' + d.dayNumber, 'Division ' + d.division, '', '', '', 'Aucun match', '', null, rank, total, gen]);
                }
                d.matches.forEach(function(m) {
                    rows.push([rec.name, club, 'Match', 'J' + d.dayNumber, 'Division ' + d.division, m.phase, m.opponent, xlScore(m.score), m.result, '', null, rank, total, gen]);
                });
            });
            rec.races.forEach(function(r) {
                var done = r.status === 'finished';
                var result = done ? 'Terminé' : r.status === 'dns' ? 'Absent (DNS)' : r.status === 'disq' ? 'Disqualifié' : 'À nager';
                rows.push([rec.name, club, 'Course', 'J' + r.dayNumber, r.eventName, r.serieName, '', '', result, done ? formatTime(r.time) : '', done ? seconds(r.time) : null, done ? r.rank : null, done ? r.total : null, '']);
            });
        });
        return rows.length ? toCSV(header, rows) : '';
    }
    global.buildPersonSheetsCSV = buildPersonSheetsCSV;

    /** CSV de la liste de réinscription : une ligne par personne, colonnes « Réinscrire » et « À inscrire » vides. */
    function buildReregistrationCSV(opts) {
        opts = normalizeReregistrationOptions(opts);
        var groups = buildReregistrationList();
        var cols = reregistrationColumns(groups, opts, true);
        var header = ['Réinscrire', 'Nom'].concat(cols.map(function(c) { return c.head; }));
        var rows = [];
        var people = [];
        groups.forEach(function(g) { people = people.concat(g.people); });
        if (!opts.byClub) people.sort(function(a, b) { return a.name.localeCompare(b.name, 'fr'); });
        people.forEach(function(p) {
            rows.push(['', p.name].concat(cols.map(function(c) { return c.cell(p); })));
        });
        return rows.length ? toCSV(header, rows) : '';
    }
    global.buildReregistrationCSV = buildReregistrationCSV;

    // Colonnes du fichier à importer : celles du tableau « ➕ Ajouter des participants »
    // (Nom, Prénom, Club, Catégorie, Épreuve) dans le même ordre, puis Division (joueurs
    // Matchs) et Réinscrire (à marquer d'un x : seules les lignes marquées seront importées)
    var REREG_IMPORT_HEADER = ['Nom', 'Prénom', 'Club', 'Catégorie', 'Épreuve', 'Division', 'Réinscrire'];

    // Temps d'engagement lisible par « 🏁 Séries automatiques » : « 45.20 », « 1:05.30 »
    function entryTimeText(ms) {
        var cs = Math.round(ms / 10);
        var min = Math.floor(cs / 6000), sec = Math.floor((cs % 6000) / 100), cent = cs % 100;
        var pad = function(n) { return (n < 10 ? '0' : '') + n; };
        return (min > 0 ? min + ':' + pad(sec) : String(sec)) + '.' + pad(cent);
    }

    // Une épreuve avec une distance (« 100m Brasse ») est lue par les séries automatiques ;
    // une autre (« Cross ») ajoutée au nom fausserait la fiche : pas reprise
    function isEntryEvent(name) {
        return /\b\d{2,4}\s*(?:m|m[eè]tres?)\b/i.test(String(name || ''));
    }

    /**
     * Liste de réinscription au format d'import : [titres, ...lignes]. Une ligne par
     * personne et par épreuve à distance (Épreuve = « 100m Brasse 1:05.30 », meilleur
     * temps comme temps d'engagement), une seule ligne pour une personne sans épreuve.
     * Nom / Prénom découpés comme le tableau d'ajout (splitNomPrenom). byClub : rangé par club.
     */
    function buildReregistrationImportRows(opts) {
        opts = normalizeReregistrationOptions(opts);
        var people = [];
        buildReregistrationList().forEach(function(g) { people = people.concat(g.people); });
        if (!opts.byClub) people.sort(function(a, b) { return a.name.localeCompare(b.name, 'fr'); });
        var split = typeof global.splitNomPrenom === 'function' ? global.splitNomPrenom
            : function(n) { return { nom: n, prenom: '' }; };
        var rows = [];
        people.forEach(function(p) {
            var np = split(p.name);
            var base = [np.nom, np.prenom, p.mainClub || '', p.categories[0] || ''];
            var division = p.lastDivision ? String(p.lastDivision) : '';
            var events = p.events.filter(function(e) { return isEntryEvent(e.name); });
            if (!events.length) { rows.push(base.concat(['', division, ''])); return; }
            events.forEach(function(e) {
                rows.push(base.concat([e.name + (e.time !== null ? ' ' + entryTimeText(e.time) : ''), division, '']));
            });
        });
        return rows.length ? [REREG_IMPORT_HEADER.slice()].concat(rows) : [];
    }
    global.buildReregistrationImportRows = buildReregistrationImportRows;

    function buildReregistrationImportCSV(opts) {
        var rows = buildReregistrationImportRows(opts);
        return rows.length ? toCSV(rows[0], rows.slice(1)) : '';
    }
    global.buildReregistrationImportCSV = buildReregistrationImportCSV;

    function fileSlug(text) {
        return String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
            .replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 60);
    }

    /**
     * Télécharge une liste en CSV : kind = 'best' | 'all' | 'sheets' (names : une ou
     * plusieurs personnes, vide = tout le monde) | 'checklist' (names = choix de colonnes) | 'import'
     * (liste de réinscription au format de l'import des joueurs / participants). Appelée par le menu et par le bouton
     * « 📊 Excel (CSV) » des documents. Retourne le nom du fichier, ou false.
     */
    function downloadListCSV(kind, names) {
        var csv = kind === 'sheets' ? buildPersonSheetsCSV(names)
            : kind === 'checklist' ? buildReregistrationCSV(names)
            : kind === 'import' ? buildReregistrationImportCSV(names)
            : buildPerformancesCSV(kind === 'all');
        if (!csv) {
            alert(kind === 'sheets' || kind === 'checklist' || kind === 'import' ? 'Aucun joueur ni participant pour l\'instant.' : 'Aucune performance à exporter : saisissez des temps de course ou des scores de matchs.');
            return false;
        }
        var title = typeof global.rankingDocTitle === 'function' ? global.rankingDocTitle() : 'championnat';
        var what = kind === 'best' ? 'meilleures-performances' : kind === 'all' ? 'liste-par-epreuve'
            : kind === 'checklist' ? 'liste-reinscription'
            : kind === 'import' ? 'reinscription-a-importer'
            : (names && names.length === 1 ? 'fiche-' + fileSlug(names[0]) : 'fiches-individuelles');
        var fileName = [fileSlug(title), what, new Date().toISOString().slice(0, 10)].filter(Boolean).join('-') + '.csv';
        var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
        if (typeof global.showNotification === 'function') global.showNotification('📊 ' + fileName + ' téléchargé', 'success');
        return fileName;
    }
    global.downloadListCSV = downloadListCSV;

    // Menu « 📋 Listes ▾ » des onglets de classement
    function toggleListsMenu(button) {
        global.toggleActionMenu('listsMenu', button, 'Listes', [
            { icon: '🪪', label: 'Fiche individuelle', hint: 'Parcours d\'une personne : matchs et courses', onclick: 'showPersonSheetModal()' },
            { icon: '🥇', label: 'Meilleures performances', hint: 'La meilleure de chacun, par épreuve et par division', onclick: 'openBestPerformances()' },
            { icon: '📜', label: 'Liste par épreuve', hint: 'Toutes les performances, toutes journées', onclick: 'openAllPerformances()' },
            { icon: '☑️', label: 'Liste de réinscription', hint: 'À cocher pour la prochaine compétition, colonnes au choix (aussi en Excel)', onclick: 'showReregistrationModal()' },
            { icon: '📊', label: 'Excel : toutes les fiches', hint: 'CSV, une ligne par match ou par course', onclick: "downloadListCSV('sheets', [])" },
            { icon: '📊', label: 'Excel : meilleures performances', hint: 'CSV, la meilleure de chacun', onclick: "downloadListCSV('best')" },
            { icon: '📊', label: 'Excel : liste par épreuve', hint: 'CSV, toutes les performances', onclick: "downloadListCSV('all')" }
        ], 'lists');
    }
    global.toggleListsMenu = toggleListsMenu;

})(window);
