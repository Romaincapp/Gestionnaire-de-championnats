// ============================================
// MODULE CHRONO - MODE COURSE (IIFE)
// ============================================
(function(global) {
    'use strict';

    // Références aux fonctions utilitaires globales
    var showNotification = global.showNotification;
    var generateId = global.generateId;
    var formatProperName = global.formatProperName;
    var championship = global.championship;
    var saveToLocalStorage = function() { if (typeof global.saveToLocalStorage === 'function') global.saveToLocalStorage(); };

// ============================================
// MODE CHRONO - GESTION DE COURSES MULTIPLES
// ============================================

let raceData = {
    events: [], // Liste de toutes les épreuves (ex: 400m Dames)
    currentEvent: null, // Épreuve actuellement affichée
    editingEventId: null, // ID de l'épreuve en cours d'édition
    nextEventId: 1,
    series: [], // Liste de toutes les séries (DEPRECATED - sera migré vers events[].series)
    currentSerie: null, // Série en cours d'exécution
    editingSerieId: null, // ID de la série en cours d'édition
    nextSerieId: 1,
    participants: [], // Liste des participants du mode chrono (athlètes ou équipes)
    nextParticipantId: 1,
    customFields: [], // Colonnes personnalisées (âge, nationalité, club, etc.)
    nextCustomFieldId: 1
};

window.raceData = raceData;

// SAUVEGARDE DONNÉES CHRONO
function saveChronoToLocalStorage() {
    try {
        localStorage.setItem('chronoRaceData', JSON.stringify(raceData));
        if (window.reportSaveSuccess) window.reportSaveSuccess('chrono');
    } catch (error) {
        console.warn("Erreur sauvegarde chrono:", error);
        // Sans ça, l'échec est invisible : la course en cours n'est plus sauvegardée
        if (window.reportSaveFailure) window.reportSaveFailure('chrono', error);
    }
}
window.saveChronoToLocalStorage = saveChronoToLocalStorage;

// CHARGEMENT DONNÉES CHRONO
function loadChronoFromLocalStorage() {
    try {
        var saved = localStorage.getItem('chronoRaceData');
        if (saved) {
            var loadedData = window.parseStoredJSON(saved);
            raceData.events = loadedData.events || [];
            raceData.series = loadedData.series || [];
            raceData.participants = loadedData.participants || [];
            raceData.nextEventId = loadedData.nextEventId || 1;
            raceData.nextSerieId = loadedData.nextSerieId || 1;
            raceData.nextParticipantId = loadedData.nextParticipantId || 1;
            raceData.customFields = loadedData.customFields || [];
            raceData.nextCustomFieldId = loadedData.nextCustomFieldId || 1;
            return true;
        }
    } catch (error) {
        console.warn("Erreur chargement chrono:", error);
    }
    return false;
}
window.loadChronoFromLocalStorage = loadChronoFromLocalStorage;

// Restaurer les chronos en cours après rechargement de page
function restoreRunningTimers() {
    raceData.series.forEach(function(serie) {
        if (serie.isRunning && serie.startTime) {
            console.log('Restauration du chrono en cours pour:', serie.name);
            serie.currentTime = Date.now() - serie.startTime;
            serie.timerInterval = setInterval(function() {
                serie.currentTime = Date.now() - serie.startTime;
                if (raceData.currentSerie && raceData.currentSerie.id === serie.id) {
                    var display = document.getElementById('mainChronoDisplay');
                    if (display) {
                        display.textContent = formatTime(serie.currentTime || 0);
                    }
                    serie.participants.forEach(function(p) {
                        if (p.status === 'running') {
                            var timeDisplay = document.getElementById('time-' + p.bib);
                            if (timeDisplay) {
                                timeDisplay.textContent = formatTime(serie.currentTime - p.lastLapStartTime + (p.totalTime || 0));
                            }
                        }
                    });
                }
            }, 100);
            if (typeof showNotification === 'function') showNotification('⚠️ Chrono "' + serie.name + '" restauré et en cours!', 'warning');
        }
    });
}
window.restoreRunningTimers = restoreRunningTimers;

// Protection contre le rafraîchissement accidentel
function setupChronoProtection() {
    window.addEventListener('beforeunload', function(e) {
        var hasRunningTimer = raceData.series && raceData.series.some(function(s) { return s.isRunning; });
        if (hasRunningTimer) {
            saveChronoToLocalStorage();
            var message = '⚠️ Un chrono est en cours! Êtes-vous sûr de vouloir quitter?';
            e.preventDefault();
            e.returnValue = message;
            return message;
        }
    });
}
window.setupChronoProtection = setupChronoProtection;

function displayRaceInterface(serie) {
    if (!serie) serie = raceData.currentSerie;
    if (!serie) return;

    const raceInterface = document.getElementById('raceInterface');
    if (!raceInterface) {
        // Le conteneur #raceInterface est injecté dynamiquement dans l'onglet de la
        // journée par startChronoRaceForDay(). S'il est absent, il n'y a nulle part
        // où afficher la course : on évite un crash sur raceInterface.innerHTML.
        console.warn('displayRaceInterface: conteneur #raceInterface introuvable');
        return;
    }
    var eventsListEl = document.getElementById('eventsList');
    var eventsList = eventsListEl ? eventsListEl.parentElement : null;

    if (eventsList) eventsList.style.display = 'none';
    raceInterface.style.display = 'block';

    const sportEmoji = {
        running: '🏃',
        cycling: '🚴',
        swimming: '🏊'
    };

    let html = `
        <div style="background: white; padding: 20px; border-radius: 10px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 15px;">
                <div>
                    <h3 style="margin: 0;">
                        ${sportEmoji[serie.sportType]} ${serie.name}
                    </h3>
                    <p style="color: #586566; margin: 5px 0 0 0;">
                        Distance: ${serie.distance}m | ${serie.raceType === 'relay' ? `Relais ${serie.relayDuration} min` : 'Course individuelle'}
                    </p>
                </div>
                <div style="text-align: right;">
                    <div id="mainChronoDisplay" style="font-size: 48px; font-weight: bold; color: #2c3e50; font-family: monospace;">
                        ${formatTime(serie.currentTime || 0)}
                    </div>
                    <button id="startStopBtn" class="btn ${serie.isRunning ? 'btn-warning' : 'btn-success'}" onclick="toggleRaceTimer()" style="font-size: 18px; padding: 12px 30px;">
                        ${serie.isRunning ? '⏸️ Pause' : '▶️ Démarrer'}
                    </button>
                </div>
            </div>

            <!-- Mode Couloirs (visible si laneMode activé et course lancée) -->
            ${serie.laneMode && serie.isRunning ? `
                <div style="background: linear-gradient(135deg, #08689d, #09679e); padding: 20px; border-radius: 10px; margin-bottom: 20px;">
                    <div style="text-align: center; margin-bottom: 15px;">
                        <h4 style="color: white; margin: 0 0 8px 0; font-size: 18px;">🏊 MODE COULOIRS ACTIF</h4>
                        <p style="color: #ecf0f1; margin: 0; font-size: 13px;">Appuyez sur les touches <strong>1-9</strong> du clavier (<strong>0</strong> = couloir 10) pour arrêter les chronos instantanément</p>
                    </div>
                    <div style="display: flex; flex-wrap: wrap; gap: 10px; justify-content: center;">
                        ${[...new Set(serie.participants.filter(p => p.laneNumber).map(p => p.laneNumber))]
                            .sort((a, b) => a - b)
                            .map(laneNumber => {
                            // Un bouton par couloir, même s'il est partagé par plusieurs nageurs
                            const isFinished = laneOccupants(serie, laneNumber).every(p => p.status === 'finished');
                            const bgColor = isFinished ? '#017239' : '#d03427';
                            return `
                                <div id="lane-${laneNumber}"
                                     onclick="finishLane(${laneNumber})"
                                     style="background: ${bgColor}; color: white; padding: 15px 20px; border-radius: 10px; cursor: ${isFinished ? 'default' : 'pointer'}; min-width: 120px; text-align: center; transition: transform 0.1s, background 0.2s; ${!isFinished ? 'box-shadow: 0 4px 15px rgba(231, 76, 60, 0.4);' : ''}">
                                    ${laneGroupInnerHTML(serie, laneNumber)}
                                </div>
                            `;
                        }).join('')}
                    </div>
                    <div style="text-align: center; margin-top: 15px;">
                        <span style="color: #ecf0f1; font-size: 12px; background: rgba(0,0,0,0.2); padding: 5px 15px; border-radius: 15px;">
                            Clavier: touches des couloirs assignés | Clic: sur le couloir
                        </span>
                    </div>
                </div>
            ` : ''}

            <!-- Saisie rapide dossard (visible uniquement si course lancée ET pas en mode couloirs) -->
            ${serie.isRunning && !serie.laneMode ? `
                <div style="background: #057e68; padding: 15px; border-radius: 10px; margin-bottom: 20px;">
                    <div style="display: flex; align-items: center; gap: 15px; flex-wrap: wrap;">
                        <label style="color: white; font-weight: bold; font-size: 16px;">⚡ Saisie Rapide:</label>
                        <input
                            type="text"
                            id="quickFinishInput"
                            placeholder="Dossard + Enter (ou L+Dossard pour LAP)"
                            style="padding: 12px; border-radius: 8px; border: 3px solid white; font-size: 18px; font-weight: bold; width: 350px; text-align: center;"
                            onkeypress="if(event.key === 'Enter') quickAction()"
                        >
                        <div style="color: white; font-size: 13px; line-height: 1.5;">
                            ${serie.raceType === 'relay' ? `
                                <div style="margin-bottom: 8px; background: rgba(255,255,255,0.2); padding: 8px; border-radius: 5px;">
                                    <strong>🤖 MODE RELAIS - DÉTECTION AUTOMATIQUE</strong>
                                </div>
                                <div>⏱️ <strong>Dossard + Enter</strong> = LAP (si temps &lt; ${serie.relayDuration} min)</div>
                                <div>🏁 <strong>Dossard + Enter</strong> = FINISH (si temps ≥ ${serie.relayDuration} min)</div>
                                <div style="margin-top: 5px; opacity: 0.8; font-size: 11px;">💡 Plus besoin de taper "L" !</div>
                            ` : `
                                <div>✅ <strong>Dossard + Enter</strong> = FINISH</div>
                                <div>⏱️ <strong>L + Dossard + Enter</strong> = LAP</div>
                            `}
                        </div>
                    </div>
                </div>
            ` : ''}

            <div style="margin-bottom: 20px;">
                <button class="btn" onclick="backToSeriesList()" style="background: #566566; margin-right: 10px;">
                    ⬅️ Retour aux séries
                </button>
                <button class="btn" onclick="showRaceRanking()" style="background: #057e68; margin-right: 10px;">
                    🏆 Voir Classement
                </button>
                <button class="btn" onclick="openLiveRaceDisplayWindow()" style="background: linear-gradient(135deg, #9654b1, #8e44ad); margin-right: 10px;">
                    🖥️ Afficher
                </button>
                <button class="btn" onclick="toggleActionHistoryPanel()" style="background: #34495e; margin-right: 10px; position: relative;">
                    🕘 Historique
                    <span id="raceHistoryBadge" style="background: #d03427; color: white; font-size: 11px; font-weight: bold; padding: 1px 6px; border-radius: 10px; margin-left: 6px;"></span>
                </button>
                <button class="btn btn-danger" onclick="endSerie()">
                    🏁 Terminer la Série
                </button>
            </div>

            <!-- Panneau latéral : historique des actions de course (lap/finish), annulables -->
            <div id="raceActionHistoryPanel" style="display: none; position: fixed; top: 0; right: 0; width: 320px; max-width: 90vw; height: 100%; background: white; box-shadow: -4px 0 15px rgba(0,0,0,0.2); z-index: 9999; overflow-y: auto; padding: 15px;"></div>

            <div style="overflow-x: auto;">
                <table style="width: 100%; border-collapse: collapse; background: white;">
                    <thead>
                        <tr style="background: #057e68; color: white;">
                            <th style="padding: 12px; text-align: center;">${serie.laneMode ? 'Couloir' : 'Dossard'}</th>
                            <th style="padding: 12px; text-align: left;">Participant</th>
                            <th style="padding: 12px; text-align: left;">Club</th>
                            <th style="padding: 12px; text-align: center;">Tours</th>
                            <th style="padding: 12px; text-align: center;">Distance</th>
                            <th style="padding: 12px; text-align: center;">Temps Total</th>
                            <th style="padding: 12px; text-align: center;">Meilleur Tour</th>
                            <th style="padding: 12px; text-align: center;">Statut</th>
                            <th style="padding: 12px; text-align: center;">Actions</th>
                        </tr>
                    </thead>
                    <tbody id="participantsTableBody">
                        ${generateParticipantsRows(serie)}
                    </tbody>
                </table>
            </div>

            <div id="raceRankingSection" style="display: none; margin-top: 30px;">
                <!-- Classement sera affiché ici -->
            </div>
        </div>
    `;

    raceInterface.innerHTML = html;

    // Idempotent ; couvre aussi une course restaurée après rechargement de la page
    if (serie.laneMode) addLaneModeKeyListener();

    // Initialiser le badge/contenu du panneau d'historique (fonction définie plus bas dans ce fichier)
    if (typeof renderActionHistoryPanel === 'function') renderActionHistoryPanel();
}
// Exposer pour les autres modules (ex. startChronoRaceForDay dans ui.iife.js)
window.displayRaceInterface = displayRaceInterface;

// Retour à la liste des séries de la journée (bouton "Retour aux séries" pendant
// une course, et appelée automatiquement par endSerie() une fois la série terminée).
window.backToSeriesList = function() {
    var dayNumber = raceData.currentDayNumber;

    // Persister la progression en cours vers la journée, même si la série n'est
    // pas terminée (ex: on quitte l'écran de course puis on y revient plus tard).
    if (raceData.currentSerie && typeof saveRaceResultsToDay === 'function') {
        saveRaceResultsToDay();
    }

    raceData.currentSerie = null;

    if (dayNumber && typeof refreshChronoDisplay === 'function') {
        refreshChronoDisplay(dayNumber);
    }
};

// Retour à la liste des épreuves
window.finishLane = function(laneNumber) {
    const serie = raceData.currentSerie;
    if (!serie || !serie.laneMode || !serie.isRunning) return;

    // Couloirs 1 à 10 (l'import natation propose jusqu'à 10 couloirs)
    if (laneNumber < 1 || laneNumber > 10) {
        return;
    }

    // Participant du couloir : le prochain encore en course si le couloir est partagé
    const occupants = laneOccupants(serie, laneNumber);
    const participant = occupants.find(p => p.status !== 'finished') || occupants[0];
    if (!participant) {
        // Aucun participant assigné à ce couloir
        return;
    }

    // Vérifier si le participant n'a pas déjà terminé
    if (participant.status === 'finished') {
        showNotification(`Couloir ${laneNumber} (${participant.name}) a déjà terminé!`, 'warning');
        return;
    }

    // Arrêter le chrono pour ce participant
    const currentTime = serie.currentTime;
    // État d'avant l'arrivée, pour pouvoir l'annuler depuis l'historique 🕘
    const snapshotBefore = snapshotParticipantRaceState(participant);

    // Si le participant était en attente, le démarrer d'abord
    if (participant.status === 'ready') {
        participant.status = 'running';
        participant.lastLapStartTime = 0;
    }

    // Initialiser les valeurs si elles sont null/undefined
    if (participant.totalTime == null) participant.totalTime = 0;
    if (participant.totalDistance == null) participant.totalDistance = 0;
    if (!participant.laps) participant.laps = [];
    if (participant.lastLapStartTime == null) participant.lastLapStartTime = 0;

    // Calculer le temps du dernier tour
    const lapTime = currentTime - participant.lastLapStartTime;

    participant.laps.push({
        lapNumber: participant.laps.length + 1,
        time: lapTime,
        timestamp: currentTime
    });

    participant.totalTime = (participant.totalTime || 0) + lapTime;
    participant.totalDistance = (participant.totalDistance || 0) + serie.distance;

    if (!participant.bestLap || lapTime < participant.bestLap) {
        participant.bestLap = lapTime;
    }

    participant.status = 'finished';
    participant.finishTime = currentTime;

    // Mettre à jour l'affichage du couloir
    updateLaneDisplay(laneNumber, participant, currentTime);

    // Mettre à jour la ligne du participant dans le tableau
    updateParticipantRow(participant);

    showNotification(`Couloir ${laneNumber} - ${participant.name}: ${formatTime(currentTime)}`, 'success');
    const action = logRaceAction(serie, participant, `Arrivée couloir ${laneNumber} : ${formatTime(currentTime)}`, snapshotBefore);
    saveChronoToLocalStorage();

    // Dernier couloir arrivé : arrêter aussi le chrono général de la série
    stopRaceIfAllDone(serie, action);
};

// Vrai quand plus personne n'est dans la course : chacun a franchi l'arrivée
// ou en est sorti (DNS/DISQ) — avec au moins une arrivée, sinon rien à clôturer.
function allParticipantsDone(serie) {
    const participants = serie.participants || [];
    return participants.some(p => p.status === 'finished') &&
        participants.every(p => p.status === 'finished' || isOutOfRaceStatus(p.status));
}

// Arrête le chrono général (temps figé sur la dernière arrivée) quand le dernier
// participant encore en course a terminé — mode couloirs comme mode normal.
// À appeler après chaque arrivée et après chaque DNS/DISQ. `triggeringAction`
// (entrée de l'historique qui a provoqué l'arrêt) est marquée pour que son
// annulation relance le chrono (voir undoRaceAction).
function stopRaceIfAllDone(serie, triggeringAction) {
    if (!serie || !serie.isRunning || !allParticipantsDone(serie)) return false;
    if (triggeringAction) triggeringAction.stoppedRace = true;
    toggleRaceTimer();
    saveChronoToLocalStorage();
    showNotification(serie.laneMode ? 'Tous les couloirs ont terminé! 🎉' : 'Tous les participants ont terminé! 🎉', 'success');
    return true;
}

// Nageurs d'un couloir (plusieurs si la série autorise les couloirs partagés)
function laneOccupants(serie, laneNumber) {
    return (serie.participants || []).filter(p => p.laneNumber === laneNumber);
}

// Contenu du bouton d'un couloir : un nageur (affichage habituel) ou plusieurs
function laneGroupInnerHTML(serie, laneNumber) {
    const occupants = laneOccupants(serie, laneNumber);
    if (occupants.length <= 1) {
        const p = occupants[0];
        return p ? laneButtonInnerHTML(laneNumber, p, p.finishTime || p.totalTime) : '';
    }
    return `
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Couloir</div>
        <div style="font-size: 36px; font-weight: bold; line-height: 1;">${laneNumber}</div>
        ${occupants.map(p => `
            <div class="lane-name" style="font-size: 12px; margin-top: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 140px;">
                ${p.status === 'finished' ? '✅' : '🏃'} ${p.name}${p.status === 'finished' ? ` <span style="font-family: monospace; font-size: 11px;">${formatTime(p.finishTime || p.totalTime)}</span>` : ''}
            </div>`).join('')}
    `;
}

// Mettre à jour l'affichage d'un couloir après finish
function updateLaneDisplay(laneNumber, participant, finishTime) {
    const laneElement = document.getElementById(`lane-${laneNumber}`);
    if (!laneElement) return;

    const serie = raceData.currentSerie;
    const occupants = serie ? laneOccupants(serie, laneNumber) : [participant];
    if (occupants.every(p => p.status === 'finished')) {
        laneElement.style.background = '#017239';
        laneElement.style.cursor = 'default';
        laneElement.style.boxShadow = 'none';
    }

    // Mettre à jour le contenu
    laneElement.innerHTML = occupants.length > 1 ? laneGroupInnerHTML(serie, laneNumber)
        : laneButtonInnerHTML(laneNumber, participant, finishTime);
}

// Contenu d'un gros bouton de couloir : légende « Couloir », grand numéro, nom.
// Pas de dossard : attribué automatiquement dans l'ordre des temps (1..5) alors
// que les couloirs suivent « le plus rapide au centre » (3, 4, 2, 5, 1), il se
// lisait comme un 2e numéro de couloir (« le bouton 1 affiche 5 »).
function laneButtonInnerHTML(laneNumber, participant, finishTime) {
    const isFinished = participant.status === 'finished';
    return `
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Couloir</div>
        <div style="font-size: 36px; font-weight: bold; line-height: 1;">${laneNumber}</div>
        <div class="lane-name" style="font-size: 12px; margin-top: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100px;">${participant.name}</div>
        <div style="font-size: 18px; margin-top: 5px;">${isFinished ? '✅' : '🏃'}</div>
        ${isFinished ? `<div style="font-size: 11px; font-family: monospace; margin-top: 3px;">${formatTime(finishTime)}</div>` : ''}
    `;
}

var laneModeKeyHandler = null;

// Ajouter l'écouteur clavier pour le mode couloirs
function addLaneModeKeyListener() {
    if (laneModeKeyHandler) return; // Déjà actif

    laneModeKeyHandler = function(event) {
        const serie = raceData.currentSerie;
        if (!serie || !serie.laneMode || !serie.isRunning) return;

        // Ignorer si on est dans un champ de saisie
        if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') return;

        // Touches 1-9, et 0 pour le couloir 10
        const key = event.key;
        if (key.length === 1 && key >= '0' && key <= '9') {
            const laneNumber = key === '0' ? 10 : parseInt(key);
            // Vérifier si un participant est assigné à ce couloir
            const hasParticipant = serie.participants.some(p => p.laneNumber === laneNumber);
            if (hasParticipant) {
                event.preventDefault();
                finishLane(laneNumber);
            }
        }
    };

    document.addEventListener('keydown', laneModeKeyHandler);
}

// Retirer l'écouteur clavier du mode couloirs
function removeLaneModeKeyListener() {
    if (laneModeKeyHandler) {
        document.removeEventListener('keydown', laneModeKeyHandler);
        laneModeKeyHandler = null;
    }
}

// Terminer la série
window.endSerie = function() {
    if (!raceData.currentSerie) return;

    if (!confirm('Voulez-vous vraiment terminer cette série? Elle ne pourra plus être modifiée.')) return;

    if (raceData.currentSerie.isRunning) {
        clearInterval(raceData.currentSerie.timerInterval);
    }

    raceData.currentSerie.status = 'completed';
    raceData.currentSerie.isRunning = false;
    raceData.currentSerie.endTime = new Date().toISOString();

    // Sauvegarder les résultats vers le stockage par jour (si course lancée depuis un jour)
    if (typeof saveRaceResultsToDay === 'function') {
        saveRaceResultsToDay();
    }

    saveChronoToLocalStorage();
    showNotification('Série terminée!', 'success');
    
    // Retourner à la liste des séries (qui gèrera le retour à la journée si nécessaire)
    backToSeriesList();
};

// Statuts qui sortent le participant de la course (non partant / disqualifié) :
// exclus du classement au chrono, affichés à part et à la fin.
function isOutOfRaceStatus(status) {
    return status === 'dns' || status === 'disq';
}

// Libellé court affiché pour ces statuts (position dans le classement, badge...)
function outOfRaceLabel(status) {
    return status === 'disq' ? 'DISQ' : 'DNS';
}

// 1re colonne du tableau de course : en mode couloirs, le COULOIR (le dossard,
// attribué automatiquement, se lisait comme un numéro de couloir) ; sinon le
// dossard, utilisé pour la saisie rapide. Même nombre de cellules dans les deux
// cas : l'édition en ligne cible les cellules par position (cells[3..8]).
function raceIdCellContent(p, serie) {
    if (serie && serie.laneMode) return p.laneNumber != null ? String(p.laneNumber) : '-';
    return '#' + p.bib;
}

// Générer les lignes de participants
function generateParticipantsRows(serie) {
    if (!serie) serie = raceData.currentSerie;
    if (!serie) return '';

    // Mode couloirs : lignes dans l'ordre des couloirs (celui du bassin)
    const list = serie.laneMode
        ? [...serie.participants].sort((a, b) => (a.laneNumber || 99) - (b.laneNumber || 99))
        : serie.participants;

    return list.map(p => {
        const statusColor = {
            ready: '#566566',
            running: '#09679e',
            finished: '#017239',
            dns: '#d03427',
            disq: '#8e44ad'
        };

        const statusText = {
            ready: '⏸️ Prêt',
            running: '▶️ En course',
            finished: '🏁 Terminé',
            dns: '🚫 DNS',
            disq: '⛔ DISQ'
        };

        return `
            <tr id="participant-${p.bib}" style="border-bottom: 1px solid #ecf0f1;">
                <td style="padding: 12px; text-align: center; font-weight: bold; font-size: 20px; color: ${statusColor[p.status]};">
                    ${raceIdCellContent(p, serie)}
                </td>
                <td style="padding: 12px;">
                    <div style="font-weight: bold;">${p.name}</div>
                    ${p.category ? `<div style="font-size: 12px; color: #586566;">${p.category}</div>` : ''}
                </td>
                <td style="padding: 12px;">
                    <div style="font-weight: bold; color: #057e68;">${p.club || '-'}</div>
                </td>
                <td style="padding: 12px; text-align: center; font-weight: bold; font-size: 18px;">
                    ${(p.laps || []).length}
                </td>
                <td style="padding: 12px; text-align: center; font-weight: bold;">
                    ${((p.totalDistance || 0) / 1000).toFixed(2)} km
                </td>
                <td id="time-${p.bib}" style="padding: 12px; text-align: center; font-family: monospace; font-weight: bold;">
                    ${formatTime(p.totalTime || p.finishTime || 0)}
                </td>
                <td style="padding: 12px; text-align: center; font-family: monospace;">
                    ${p.bestLap ? formatTime(p.bestLap) : (p.finishTime ? formatTime(p.finishTime) : '-')}
                </td>
                <td style="padding: 12px; text-align: center;">
                    <span style="background: ${statusColor[p.status]}; color: white; padding: 5px 10px; border-radius: 5px; font-size: 12px;">
                        ${statusText[p.status]}
                    </span>
                </td>
                <td style="padding: 8px; text-align: center;">
                    ${isOutOfRaceStatus(p.status) ? `
                        <div style="display: flex; gap: 4px; justify-content: center; align-items: center;">
                            <button onclick="${p.status === 'disq' ? 'cancelDISQ' : 'cancelDNS'}('${p.bib}')" style="background: #566566; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 12px;" title="Annuler ${outOfRaceLabel(p.status)}">↩️</button>
                        </div>
                    ` : p.status === 'finished' ? `
                        <div style="display: flex; gap: 4px; justify-content: center; align-items: center;">
                            <button onclick="editParticipantTime('${p.bib}')" style="background: #8b5700; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 12px;" title="Éditer le temps">✏️</button>
                            <button onclick="restartParticipant('${p.bib}')" style="background: #d03427; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 12px;" title="Relancer">🔄</button>
                        </div>
                    ` : `
                        <div style="display: flex; gap: 4px; justify-content: center; align-items: center;">
                            <button onclick="recordLap('${p.bib}')" style="background: #09679e; color: white; border: none; padding: 4px 10px; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: bold;" title="Enregistrer un tour">LAP</button>
                            <button onclick="finishParticipant('${p.bib}')" style="background: #017239; color: white; border: none; padding: 4px 10px; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: bold;" title="Terminer">FIN</button>
                            <button onclick="markAsDNS('${p.bib}')" style="background: none; border: 1px solid #ccc; color: #626262; padding: 3px 6px; border-radius: 3px; cursor: pointer; font-size: 11px;" title="Non partant">DNS</button>
                            <button onclick="markAsDISQ('${p.bib}')" style="background: none; border: 1px solid #d03427; color: #d03427; padding: 3px 6px; border-radius: 3px; cursor: pointer; font-size: 11px;" title="Disqualifier">DISQ</button>
                            <button onclick="editParticipantRowInline('${p.bib}')" style="background: #8b5700; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 12px;" title="Éditer tours / distance / temps">✏️</button>
                        </div>
                    `}
                </td>
            </tr>
        `;
    }).join('');
}

// Fait tourner le chrono général : currentTime = maintenant - serie.startTime
// (startTime = instant de départ effectif, qu'une pause ne modifie pas).
function runRaceClock(serie) {
    serie.isRunning = true;
    if (serie.timerInterval) clearInterval(serie.timerInterval);
    serie.timerInterval = setInterval(() => {
        serie.currentTime = Date.now() - serie.startTime;
        updateMainChronoDisplay();
        updateParticipantsTimes();
    }, 100);
}

// Relance le chrono arrêté automatiquement à la dernière arrivée (stopRaceIfAllDone)
// quand cette arrivée est annulée : on repart de l'instant de départ d'origine, comme
// si le chrono ne s'était jamais arrêté — le nageur, lui, n'a pas cessé de nager.
// (« ▶️ Reprendre » fait l'inverse : il repart du temps figé, pour une vraie pause.)
function resumeRaceClockAfterUndo(serie) {
    if (!serie.startTime) serie.startTime = Date.now() - (serie.currentTime || 0);
    serie.currentTime = Date.now() - serie.startTime;
    runRaceClock(serie);
    if (serie.laneMode) addLaneModeKeyListener();
}

// Démarrer/Arrêter le chrono
window.toggleRaceTimer = function() {
    const serie = raceData.currentSerie;
    if (!serie) return;

    const btn = document.getElementById('startStopBtn');

    if (!serie.isRunning) {
        // Démarrer
        serie.isRunning = true;
        serie.startTime = Date.now() - (serie.currentTime || 0);

        // Démarrer tous les participants automatiquement s'ils sont en statut 'ready'
        const currentTime = serie.currentTime;
        serie.participants.forEach(p => {
            if (p.status === 'ready') {
                p.status = 'running';
                p.lastLapStartTime = currentTime;
            }
        });

        runRaceClock(serie);

        if (btn) {
            btn.textContent = '⏸️ Pause';
            btn.className = 'btn btn-warning';
        }
        showNotification('Course démarrée! Tous les participants sont lancés!', 'success');

        // Rafraîchir l'affichage de tous les participants
        displayRaceInterface(serie);

        // Activer l'écouteur clavier si mode couloirs
        if (serie.laneMode) {
            addLaneModeKeyListener();
        } else {
            // Focus automatique sur le champ de saisie rapide (mode normal)
            setTimeout(() => {
                const quickInput = document.getElementById('quickFinishInput');
                if (quickInput) quickInput.focus();
            }, 100);
        }

        // Sauvegarder l'état dans le localStorage
        saveChronoToLocalStorage();
    } else {
        // Pause
        serie.isRunning = false;
        clearInterval(serie.timerInterval);

        // Désactiver l'écouteur clavier du mode couloirs
        if (serie.laneMode) {
            removeLaneModeKeyListener();
        }

        if (btn) {
            btn.textContent = '▶️ Reprendre';
            btn.className = 'btn btn-success';
        }
        showNotification('Course en pause', 'warning');

        // Rafraîchir l'affichage (pour cacher les couloirs pendant la pause)
        displayRaceInterface(serie);

        // Sauvegarder l'état dans le localStorage
        saveChronoToLocalStorage();
    }
};

// Mettre à jour l'affichage du chrono principal
function updateMainChronoDisplay() {
    const serie = raceData.currentSerie;
    if (!serie) return;

    const display = document.getElementById('mainChronoDisplay');
    if (display) {
        display.textContent = formatTime(serie.currentTime || 0);
    }
}

// Mettre à jour les temps des participants en cours
function updateParticipantsTimes() {
    const serie = raceData.currentSerie;
    if (!serie) return;

    serie.participants.forEach(p => {
        if (p.status === 'running') {
            // Ne pas écraser la cellule si sa ligne est en cours d'édition inline
            // (editParticipantRowInline y a placé un <input id="edit-time-...">) :
            // sinon le tick de 100ms efface le champ avant que "Enregistrer" ne s'exécute.
            if (document.getElementById(`edit-time-${p.bib}`)) return;
            const timeDisplay = document.getElementById(`time-${p.bib}`);
            if (timeDisplay) {
                timeDisplay.textContent = formatTime(serie.currentTime - p.lastLapStartTime + p.totalTime);
            }
        }
    });
}

// Enregistrer un tour
// ============================================
// HISTORIQUE DES ACTIONS DE COURSE (LAP/FINISH) + ANNULATION
// ============================================

// Copie des champs d'un participant qui changent lors d'une action de
// course (lap/finish), pour pouvoir les restaurer tels quels lors d'une
// annulation.
function snapshotParticipantRaceState(p) {
    return {
        status: p.status,
        laps: (p.laps || []).map(l => ({ ...l })),
        totalTime: p.totalTime,
        totalDistance: p.totalDistance,
        bestLap: p.bestLap,
        lastLapStartTime: p.lastLapStartTime,
        finishTime: p.finishTime
    };
}

function restoreParticipantRaceState(p, snapshot) {
    p.status = snapshot.status;
    p.laps = snapshot.laps.map(l => ({ ...l }));
    p.totalTime = snapshot.totalTime;
    p.totalDistance = snapshot.totalDistance;
    p.bestLap = snapshot.bestLap;
    p.lastLapStartTime = snapshot.lastLapStartTime;
    p.finishTime = snapshot.finishTime;
}

let nextRaceActionId = 1;

// Petit bip sonore de confirmation à chaque LAP (feedback immédiat pour
// l'utilisateur, en plus de la notification visuelle). Généré via Web Audio
// (pas de fichier son à charger) ; échoue silencieusement si l'API n'est
// pas disponible (navigateur, contexte non déclenché par un geste, etc.).
let raceAudioCtx = null;
function playLapBeep() {
    try {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return;
        if (!raceAudioCtx) raceAudioCtx = new AudioCtx();
        if (raceAudioCtx.state === 'suspended') raceAudioCtx.resume();

        const osc = raceAudioCtx.createOscillator();
        const gain = raceAudioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.15, raceAudioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, raceAudioCtx.currentTime + 0.15);
        osc.connect(gain);
        gain.connect(raceAudioCtx.destination);
        osc.start();
        osc.stop(raceAudioCtx.currentTime + 0.15);
    } catch (e) {
        // Audio non disponible : pas bloquant pour l'enregistrement du tour
    }
}
window.playLapBeep = playLapBeep;

// Enregistre une action annulable dans l'historique de la série en cours.
// `snapshotBefore` doit être capturé AVANT la mutation du participant.
// Retourne l'entrée créée.
function logRaceAction(serie, participant, label, snapshotBefore) {
    if (!serie.actionLog) serie.actionLog = [];
    const action = {
        id: nextRaceActionId++,
        bib: participant.bib,
        participantName: participant.name,
        label: label,
        snapshotBefore: snapshotBefore
    };
    serie.actionLog.push(action);
    renderActionHistoryPanel();
    return action;
}

// Redessine l'interface de course (gros boutons de couloir compris) sans
// refermer le panneau d'historique s'il était ouvert.
function refreshRaceInterfaceKeepingHistory(serie) {
    const panel = document.getElementById('raceActionHistoryPanel');
    const panelWasOpen = !!panel && panel.style.display === 'block';
    displayRaceInterface(serie);
    const newPanel = document.getElementById('raceActionHistoryPanel');
    if (panelWasOpen && newPanel) newPanel.style.display = 'block';
}

// Annule une action de l'historique. Si des actions plus récentes existent
// (sur ce participant ou un autre), elles sont annulées aussi (dans l'ordre
// inverse) pour revenir proprement à l'état d'avant l'action choisie.
window.undoRaceAction = function(actionId) {
    const serie = raceData.currentSerie;
    if (!serie || !serie.actionLog) return;

    const index = serie.actionLog.findIndex(a => a.id === actionId);
    if (index === -1) return;

    const undone = serie.actionLog.splice(index);
    // L'arrivée annulée avait arrêté le chrono général (dernier arrivé) : il faut
    // le relancer, sauf si la série a été terminée entre-temps.
    const resumeClock = undone.some(a => a.stoppedRace) && !serie.isRunning && serie.status !== 'completed';

    // Rejouer les annulations de la plus récente à la plus ancienne
    for (let i = undone.length - 1; i >= 0; i--) {
        const action = undone[i];
        const participant = serie.participants.find(p => String(p.bib) === String(action.bib));
        if (participant) {
            restoreParticipantRaceState(participant, action.snapshotBefore);
            updateParticipantRow(participant);
        }
    }

    if (resumeClock) resumeRaceClockAfterUndo(serie);
    // En mode couloirs, les gros boutons reflètent le statut des nageurs : les
    // redessiner (et ils réapparaissent si le chrono repart)
    if (serie.laneMode || resumeClock) refreshRaceInterfaceKeepingHistory(serie);

    saveChronoToLocalStorage();
    renderActionHistoryPanel();
    showNotification(resumeClock ? 'Action annulée — chrono relancé' : 'Action annulée', 'info');
};

// Affiche/masque le panneau latéral d'historique
window.toggleActionHistoryPanel = function() {
    const panel = document.getElementById('raceActionHistoryPanel');
    if (!panel) return;
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    if (panel.style.display === 'block') renderActionHistoryPanel();
};

// Reconstruit le contenu du panneau d'historique (et le badge de comptage)
// à partir de raceData.currentSerie.actionLog. Ne fait rien si le panneau
// n'est pas présent dans le DOM (course pas démarrée / interface fermée).
function renderActionHistoryPanel() {
    const serie = raceData.currentSerie;
    const log = (serie && serie.actionLog) || [];

    const badge = document.getElementById('raceHistoryBadge');
    if (badge) badge.textContent = log.length > 0 ? String(log.length) : '';

    const panel = document.getElementById('raceActionHistoryPanel');
    if (!panel) return;

    const listHtml = log.length === 0
        ? '<p style="color: #566566; text-align: center; margin-top: 20px;">Aucune action pour le moment</p>'
        : log.slice().reverse().map(a => `
            <div style="background: #f8f9fa; border-radius: 8px; padding: 10px 12px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                <div>
                    <div style="font-weight: bold; font-size: 13px;">#${a.bib} ${a.participantName}</div>
                    <div style="font-size: 12px; color: #586566;">${a.label}</div>
                </div>
                <button onclick="undoRaceAction(${a.id})" style="background: #d03427; color: white; border: none; padding: 6px 10px; border-radius: 5px; cursor: pointer; font-size: 12px; white-space: nowrap;" title="Revenir à l'état d'avant cette action">↩️ Annuler</button>
            </div>
        `).join('');

    panel.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
            <h4 style="margin: 0;">🕘 Historique</h4>
            <button onclick="toggleActionHistoryPanel()" style="background: none; border: none; font-size: 20px; cursor: pointer; color: #586566;" title="Fermer">✖️</button>
        </div>
        ${listHtml}
    `;
}
window.renderActionHistoryPanel = renderActionHistoryPanel;

window.recordLap = function(bib) {
    const serie = raceData.currentSerie;
    if (!serie) return;

    if (!serie.isRunning) {
        showNotification('Démarrez la course d\'abord!', 'warning');
        return;
    }

    // Comparer en string pour supporter les dossards alphanumériques
    const participant = serie.participants.find(p => String(p.bib) === String(bib));
    if (!participant) return;

    const currentTime = serie.currentTime;
    const snapshotBefore = snapshotParticipantRaceState(participant);

    if (participant.status === 'ready') {
        // Si le participant n'est pas encore démarré (cas rare), le démarrer
        participant.status = 'running';
        participant.lastLapStartTime = currentTime;
        showNotification(`${participant.name} démarré!`, 'info');
        logRaceAction(serie, participant, 'Départ', snapshotBefore);
    } else if (participant.status === 'running') {
        // Enregistrer le tour : calculer le temps depuis le dernier LAP (ou depuis le départ)
        const lapTime = currentTime - participant.lastLapStartTime;

        participant.laps.push({
            lapNumber: participant.laps.length + 1,
            time: lapTime,
            timestamp: currentTime
        });

        participant.totalTime += lapTime;
        participant.totalDistance += serie.distance;

        // Meilleur tour
        if (!participant.bestLap || lapTime < participant.bestLap) {
            participant.bestLap = lapTime;
        }

        // Réinitialiser le chrono pour le prochain tour
        participant.lastLapStartTime = currentTime;

        showNotification(`${participant.name} - Tour ${participant.laps.length}: ${formatTime(lapTime)}`, 'info');
        logRaceAction(serie, participant, `Tour ${participant.laps.length} : ${formatTime(lapTime)}`, snapshotBefore);
        playLapBeep();
    }

    // Rafraîchir l'affichage
    updateParticipantRow(participant);
    saveChronoToLocalStorage();
};

// Terminer un participant
window.finishParticipant = function(bib) {
    const serie = raceData.currentSerie;
    if (!serie) return;

    if (!serie.isRunning) {
        showNotification('Démarrez la course d\'abord!', 'warning');
        return;
    }

    // Comparer en string pour supporter les dossards alphanumériques
    const participant = serie.participants.find(p => String(p.bib) === String(bib));
    if (!participant || participant.status === 'finished') return;

    // Initialiser les valeurs si elles sont null/undefined
    if (participant.totalTime == null) participant.totalTime = 0;
    if (participant.totalDistance == null) participant.totalDistance = 0;
    if (!participant.laps) participant.laps = [];
    if (participant.lastLapStartTime == null) participant.lastLapStartTime = 0;

    const snapshotBefore = snapshotParticipantRaceState(participant);

    // Enregistrer le dernier tour si en cours
    if (participant.status === 'running') {
        const lapTime = serie.currentTime - participant.lastLapStartTime;

        participant.laps.push({
            lapNumber: participant.laps.length + 1,
            time: lapTime,
            timestamp: serie.currentTime
        });

        participant.totalTime = (participant.totalTime || 0) + lapTime;
        participant.totalDistance = (participant.totalDistance || 0) + serie.distance;

        if (!participant.bestLap || lapTime < participant.bestLap) {
            participant.bestLap = lapTime;
        }
    }

    participant.status = 'finished';
    participant.finishTime = serie.currentTime;

    showNotification(`${participant.name} a terminé! 🏁`, 'success');
    const action = logRaceAction(serie, participant, `Arrivée : ${formatTime(participant.finishTime)}`, snapshotBefore);

    // Rafraîchir l'affichage (et le gros bouton du couloir en mode couloirs)
    updateParticipantRow(participant);
    if (serie.laneMode && participant.laneNumber) {
        updateLaneDisplay(participant.laneNumber, participant, participant.finishTime);
    }
    saveChronoToLocalStorage();

    // Dernier arrivé : arrêter le chrono général
    stopRaceIfAllDone(serie, action);
};

// Relancer un participant (annuler son finish)
window.restartParticipant = function(bib) {
    const serie = raceData.currentSerie;
    if (!serie) return;

    const participant = serie.participants.find(p => String(p.bib) === String(bib));
    if (!participant) return;

    if (!confirm(`Voulez-vous vraiment relancer ${participant.name} ?\n\nCela annulera son temps actuel et le remettra en course.`)) {
        return;
    }

    // Remettre le participant en course
    participant.status = 'running';
    participant.finishTime = null;
    participant.lastLapStartTime = serie.currentTime;

    showNotification(`${participant.name} a été relancé! 🔄`, 'info');
    updateParticipantRow(participant);
};

// Marquer un participant comme DNS (Did Not Start)
window.markAsDNS = function(bib) {
    const serie = raceData.currentSerie;
    if (!serie) return;

    const participant = serie.participants.find(p => String(p.bib) === String(bib));
    if (!participant) return;

    participant.status = 'dns';
    participant.totalTime = 0;
    participant.laps = [];
    participant.totalDistance = 0;

    saveChronoToLocalStorage();
    updateParticipantRow(participant);
    showNotification(`${participant.name} marqué DNS (non partant)`, 'info');
    // S'il était le dernier encore en course, la série est terminée
    stopRaceIfAllDone(serie);
};

// Annuler le DNS d'un participant
window.cancelDNS = function(bib) {
    const serie = raceData.currentSerie;
    if (!serie) return;

    const participant = serie.participants.find(p => String(p.bib) === String(bib));
    if (!participant) return;

    // Remettre en statut 'ready' ou 'running' selon si la course est en cours
    participant.status = serie.isRunning ? 'running' : 'ready';
    if (serie.isRunning) {
        participant.lastLapStartTime = serie.currentTime;
    }

    saveChronoToLocalStorage();
    updateParticipantRow(participant);
    showNotification(`${participant.name} remis en course`, 'success');
};

// Marquer un participant comme disqualifié (DISQ). Contrairement au DNS, on
// conserve ses tours/distance/temps déjà enregistrés (utile pour justifier
// la disqualification a posteriori) — seul le statut change.
window.markAsDISQ = function(bib) {
    const serie = raceData.currentSerie;
    if (!serie) return;

    const participant = serie.participants.find(p => String(p.bib) === String(bib));
    if (!participant) return;

    participant.status = 'disq';

    saveChronoToLocalStorage();
    if (typeof saveRaceResultsToDay === 'function') saveRaceResultsToDay();
    updateParticipantRow(participant);
    showNotification(`${participant.name} disqualifié`, 'warning');
    // S'il était le dernier encore en course, la série est terminée
    stopRaceIfAllDone(serie);
};

// Annuler la disqualification d'un participant
window.cancelDISQ = function(bib) {
    const serie = raceData.currentSerie;
    if (!serie) return;

    const participant = serie.participants.find(p => String(p.bib) === String(bib));
    if (!participant) return;

    // S'il avait déjà un temps d'arrivée (disqualifié après coup depuis le
    // modal d'édition), on le remet "Terminé" plutôt qu'en course.
    if (participant.finishTime) {
        participant.status = 'finished';
    } else {
        participant.status = serie.isRunning ? 'running' : 'ready';
        if (serie.isRunning) {
            participant.lastLapStartTime = serie.currentTime;
        }
    }

    saveChronoToLocalStorage();
    if (typeof saveRaceResultsToDay === 'function') saveRaceResultsToDay();
    updateParticipantRow(participant);
    showNotification(`${participant.name} réintégré`, 'success');
};

// Éditer le temps d'un participant
let editingParticipantBib = null;

window.editParticipantTime = function(bib) {
    const serie = raceData.currentSerie;
    if (!serie) return;

    const participant = serie.participants.find(p => String(p.bib) === String(bib));
    if (!participant) return;

    editingParticipantBib = bib;

    // Afficher les infos du participant
    document.getElementById('editTimeParticipantName').textContent = participant.name;
    document.getElementById('editTimeParticipantBib').textContent = `#${participant.bib}`;
    document.getElementById('editTimeCurrentTime').textContent = formatTime(participant.totalTime);
    document.getElementById('editTimeCurrentLaps').textContent = participant.laps.length;
    document.getElementById('editTimeDistancePerLap').textContent = `${(serie.distance / 1000).toFixed(2)} km`;

    // Remplir le nombre de tours actuel
    document.getElementById('editTimeLaps').value = participant.laps.length;

    // Convertir le temps actuel en heures/minutes/secondes/centièmes
    const totalMs = participant.totalTime;
    const hours = Math.floor(totalMs / 3600000);
    const minutes = Math.floor((totalMs % 3600000) / 60000);
    const seconds = Math.floor((totalMs % 60000) / 1000);
    const centiseconds = Math.floor((totalMs % 1000) / 10);

    document.getElementById('editTimeHours').value = hours;
    document.getElementById('editTimeMinutes').value = minutes;
    document.getElementById('editTimeSeconds').value = seconds;
    document.getElementById('editTimeCentiseconds').value = centiseconds;

    updateTimePreview();

    // Ajouter les listeners pour la prévisualisation en temps réel
    ['editTimeHours', 'editTimeMinutes', 'editTimeSeconds', 'editTimeCentiseconds'].forEach(id => {
        document.getElementById(id).addEventListener('input', updateTimePreview);
    });

    // Ajouter listener pour le nombre de tours
    document.getElementById('editTimeLaps').addEventListener('input', updateDistancePreview);
    updateDistancePreview();

    document.getElementById('editTimeModal').style.display = 'block';
};

function updateTimePreview() {
    const hours = parseInt(document.getElementById('editTimeHours').value) || 0;
    const minutes = parseInt(document.getElementById('editTimeMinutes').value) || 0;
    const seconds = parseInt(document.getElementById('editTimeSeconds').value) || 0;
    const centiseconds = parseInt(document.getElementById('editTimeCentiseconds').value) || 0;

    const totalMs = (hours * 3600000) + (minutes * 60000) + (seconds * 1000) + (centiseconds * 10);
    document.getElementById('editTimePreview').textContent = formatTime(totalMs);
}

function updateDistancePreview() {
    const serie = raceData.currentSerie;
    if (!serie) return;

    const laps = parseInt(document.getElementById('editTimeLaps').value) || 0;
    const totalDistance = (laps * serie.distance) / 1000;
    document.getElementById('editTimeTotalDistance').textContent = `${totalDistance.toFixed(2)} km`;
}

window.closeEditTimeModal = function() {
    document.getElementById('editTimeModal').style.display = 'none';
    editingParticipantBib = null;
};

// Disqualifier le participant depuis le modal d'édition (accessible même
// quand sa course est déjà terminée, pour disqualifier a posteriori).
window.disqualifyFromEditTimeModal = function() {
    if (!editingParticipantBib) return;
    if (!confirm('Disqualifier ce participant ?')) return;

    const bib = editingParticipantBib;
    window.closeEditTimeModal();
    window.markAsDISQ(bib);
};

window.saveEditedTime = function() {
    if (!editingParticipantBib) return;

    const serie = raceData.currentSerie;
    if (!serie) return;

    const participant = serie.participants.find(p => String(p.bib) === String(editingParticipantBib));
    if (!participant) return;

    const hours = parseInt(document.getElementById('editTimeHours').value) || 0;
    const minutes = parseInt(document.getElementById('editTimeMinutes').value) || 0;
    const seconds = parseInt(document.getElementById('editTimeSeconds').value) || 0;
    const centiseconds = parseInt(document.getElementById('editTimeCentiseconds').value) || 0;
    const newLaps = parseInt(document.getElementById('editTimeLaps').value) || 0;

    const newTotalTime = (hours * 3600000) + (minutes * 60000) + (seconds * 1000) + (centiseconds * 10);

    if (newTotalTime <= 0) {
        showNotification('Le temps doit être supérieur à 0', 'error');
        return;
    }

    // Sauvegarder les anciennes valeurs pour l'historique
    const oldTime = participant.totalTime;
    const oldLaps = participant.laps.length;
    const oldDistance = participant.totalDistance;

    // Mettre à jour le temps
    participant.totalTime = newTotalTime;
    participant.finishTime = newTotalTime; // Mettre à jour aussi le finish time

    // Mettre à jour le nombre de tours et la distance
    const newDistance = newLaps * serie.distance;
    participant.totalDistance = newDistance;

    // Recréer les tours avec le nouveau nombre
    if (newLaps > 0) {
        const avgLapTime = newTotalTime / newLaps;
        participant.laps = [];

        for (let i = 0; i < newLaps; i++) {
            participant.laps.push({
                lapNumber: i + 1,
                time: avgLapTime,
                timestamp: avgLapTime * (i + 1)
            });
        }

        // Recalculer le meilleur tour
        participant.bestLap = avgLapTime;
    } else {
        participant.laps = [];
        participant.bestLap = null;
    }

    // Message de notification détaillé
    let message = `Modifications enregistrées:\n`;
    if (oldTime !== newTotalTime) {
        message += `Temps: ${formatTime(oldTime)} → ${formatTime(newTotalTime)}\n`;
    }
    if (oldLaps !== newLaps) {
        message += `Tours: ${oldLaps} → ${newLaps}\n`;
    }
    if (oldDistance !== newDistance) {
        message += `Distance: ${(oldDistance / 1000).toFixed(2)} km → ${(newDistance / 1000).toFixed(2)} km`;
    }

    showNotification(message.trim(), 'success');
    updateParticipantRow(participant);
    closeEditTimeModal();
    saveChronoToLocalStorage();
};

// Saisie rapide pour LAP ou FINISH via dossard
window.quickAction = function() {
    const input = document.getElementById('quickFinishInput');
    if (!input) return;

    const value = input.value.trim().toUpperCase();

    if (!value) {
        input.value = '';
        input.focus();
        return;
    }

    let isLap = false;
    let bibNumber;

    // Vérifier si c'est un LAP (commence par L)
    if (value.startsWith('L')) {
        isLap = true;
        bibNumber = value.substring(1).trim();
    } else {
        bibNumber = value.trim();
    }

    if (!bibNumber) {
        showNotification('Format invalide. Utilisez: Dossard ou L+Dossard', 'warning');
        input.value = '';
        input.focus();
        return;
    }

    const serie = raceData.currentSerie;
    if (!serie) return;

    // Comparer en string pour supporter les dossards alphanumériques
    const participant = serie.participants.find(p => String(p.bib).toUpperCase() === bibNumber.toUpperCase());

    if (!participant) {
        showNotification(`Dossard #${bibNumber} introuvable`, 'error');
        input.value = '';
        input.focus();
        return;
    }

    if (participant.status === 'finished') {
        showNotification(`${participant.name} (#${bibNumber}) a déjà terminé`, 'warning');
        input.value = '';
        input.focus();
        return;
    }

    // LOGIQUE AUTOMATIQUE POUR LES RELAIS
    // Si c'est un relais ET que l'utilisateur n'a pas tapé "L", on détecte automatiquement
    if (serie.raceType === 'relay' && !value.startsWith('L')) {
        const relayDurationMs = serie.relayDuration * 60 * 1000; // Durée du relais en millisecondes
        const currentTime = serie.currentTime;

        // Si le temps actuel est inférieur à la durée du relais → c'est un LAP
        // Si le temps actuel est >= à la durée du relais → c'est un FINISH
        if (currentTime < relayDurationMs) {
            isLap = true;
            showNotification(`⏱️ Détection auto: LAP pour ${participant.name}`, 'info');
        } else {
            isLap = false;
            showNotification(`🏁 Détection auto: FINISH pour ${participant.name}`, 'info');
        }
    }

    // Exécuter l'action
    if (isLap) {
        recordLap(participant.bib);
    } else {
        finishParticipant(participant.bib);
    }

    // Réinitialiser et refocus sur l'input pour saisie suivante
    input.value = '';
    input.focus();
};

// Mettre à jour une ligne de participant
function updateParticipantRow(participant) {
    const row = document.getElementById(`participant-${participant.bib}`);
    if (!row) return;

    const serie = raceData.currentSerie;
    if (!serie) return;

    const statusColor = {
        ready: '#566566',
        running: '#09679e',
        finished: '#017239',
        dns: '#d03427',
        disq: '#8e44ad'
    };

    const statusText = {
        ready: '⏸️ Prêt',
        running: '▶️ En course',
        finished: '🏁 Terminé',
        dns: '🚫 DNS',
        disq: '⛔ DISQ'
    };

    // Reconstruire la ligne complète du participant
    row.innerHTML = `
        <td style="padding: 12px; text-align: center; font-weight: bold; font-size: 20px; color: ${statusColor[participant.status]};">
            ${raceIdCellContent(participant, serie)}
        </td>
        <td style="padding: 12px;">
            <div style="font-weight: bold;">${participant.name}</div>
            ${participant.category ? `<div style="font-size: 12px; color: #586566;">${participant.category}</div>` : ''}
        </td>
        <td style="padding: 12px;">
            <div style="font-weight: bold; color: #057e68;">${participant.club || '-'}</div>
        </td>
        <td style="padding: 12px; text-align: center; font-weight: bold; font-size: 18px;">
            ${(participant.laps || []).length}
        </td>
        <td style="padding: 12px; text-align: center; font-weight: bold;">
            ${((participant.totalDistance || 0) / 1000).toFixed(2)} km
        </td>
        <td id="time-${participant.bib}" style="padding: 12px; text-align: center; font-family: monospace; font-weight: bold;">
            ${formatTime(participant.totalTime || participant.finishTime || 0)}
        </td>
        <td style="padding: 12px; text-align: center; font-family: monospace;">
            ${participant.bestLap ? formatTime(participant.bestLap) : (participant.finishTime ? formatTime(participant.finishTime) : '-')}
        </td>
        <td style="padding: 12px; text-align: center;">
            <span style="background: ${statusColor[participant.status]}; color: white; padding: 5px 10px; border-radius: 5px; font-size: 12px;">
                ${statusText[participant.status]}
            </span>
        </td>
        <td style="padding: 8px; text-align: center;">
            ${isOutOfRaceStatus(participant.status) ? `
                <div style="display: flex; gap: 4px; justify-content: center; align-items: center;">
                    <button onclick="${participant.status === 'disq' ? 'cancelDISQ' : 'cancelDNS'}('${participant.bib}')" style="background: #566566; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 12px;" title="Annuler ${outOfRaceLabel(participant.status)}">↩️</button>
                </div>
            ` : participant.status === 'finished' ? `
                <div style="display: flex; gap: 4px; justify-content: center; align-items: center;">
                    <button onclick="editParticipantTime('${participant.bib}')" style="background: #8b5700; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 12px;" title="Éditer le temps">✏️</button>
                    <button onclick="restartParticipant('${participant.bib}')" style="background: #d03427; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 12px;" title="Relancer">🔄</button>
                </div>
            ` : `
                <div style="display: flex; gap: 4px; justify-content: center; align-items: center;">
                    <button onclick="recordLap('${participant.bib}')" style="background: #09679e; color: white; border: none; padding: 4px 10px; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: bold;" title="Enregistrer un tour">LAP</button>
                    <button onclick="finishParticipant('${participant.bib}')" style="background: #017239; color: white; border: none; padding: 4px 10px; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: bold;" title="Terminer">FIN</button>
                    <button onclick="markAsDNS('${participant.bib}')" style="background: none; border: 1px solid #ccc; color: #626262; padding: 3px 6px; border-radius: 3px; cursor: pointer; font-size: 11px;" title="Non partant">DNS</button>
                    <button onclick="markAsDISQ('${participant.bib}')" style="background: none; border: 1px solid #d03427; color: #d03427; padding: 3px 6px; border-radius: 3px; cursor: pointer; font-size: 11px;" title="Disqualifier">DISQ</button>
                    <button onclick="editParticipantRowInline('${participant.bib}')" style="background: #8b5700; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 12px;" title="Éditer tours / distance / temps">✏️</button>
                </div>
            `}
        </td>
    `;
}

// Parser un temps saisi "HH:MM:SS.cc" / "MM:SS.cc" / "SS.cc" en millisecondes
function parseTimeString(str) {
    if (!str) return 0;
    str = String(str).trim();
    if (!str) return 0;

    var parts = str.split(':').map(function(s) { return s.trim(); });
    var h = 0, m = 0, secPart = '0';

    if (parts.length === 3) {
        h = parseInt(parts[0], 10) || 0;
        m = parseInt(parts[1], 10) || 0;
        secPart = parts[2];
    } else if (parts.length === 2) {
        m = parseInt(parts[0], 10) || 0;
        secPart = parts[1];
    } else {
        secPart = parts[0];
    }

    var sp = secPart.split('.');
    var s = parseInt(sp[0], 10) || 0;
    var cc = 0;
    if (sp.length > 1) {
        var frac = (sp[1] + '00').slice(0, 2); // normaliser en centièmes
        cc = parseInt(frac, 10) || 0;
    }

    return (h * 3600000) + (m * 60000) + (s * 1000) + (cc * 10);
}

// Passer une ligne de participant en mode édition inline (Tours / Distance / Temps Total)
window.editParticipantRowInline = function(bib) {
    var serie = raceData.currentSerie;
    if (!serie) return;

    var participant = serie.participants.find(function(p) { return String(p.bib) === String(bib); });
    if (!participant) return;

    var row = document.getElementById('participant-' + bib);
    if (!row) return;

    var cells = row.children;
    // Ordre des colonnes : 0=Dossard 1=Participant 2=Club 3=Tours 4=Distance 5=Temps Total 6=Meilleur tour 7=Statut 8=Actions
    var lapsCount = (participant.laps || []).length;
    var distanceKm = ((participant.totalDistance || 0) / 1000).toFixed(2);
    var timeStr = formatTime(participant.totalTime || participant.finishTime || 0);

    cells[3].innerHTML = '<input type="number" min="0" id="edit-laps-' + bib + '" value="' + lapsCount + '" style="width: 60px; padding: 4px; text-align: center; border: 1px solid #8b5700; border-radius: 4px; font-size: 14px;">';
    cells[4].innerHTML = '<input type="number" min="0" step="0.01" id="edit-dist-' + bib + '" value="' + distanceKm + '" style="width: 65px; padding: 4px; text-align: center; border: 1px solid #8b5700; border-radius: 4px; font-size: 14px;"> km';
    cells[5].innerHTML = '<input type="text" id="edit-time-' + bib + '" value="' + timeStr + '" placeholder="MM:SS.cc" style="width: 95px; padding: 4px; text-align: center; font-family: monospace; border: 1px solid #8b5700; border-radius: 4px; font-size: 14px;">';
    cells[8].innerHTML = '<div style="display: flex; gap: 4px; justify-content: center; align-items: center;">' +
        '<button onclick="saveParticipantRowInline(\'' + bib + '\')" style="background: #017239; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 12px;" title="Enregistrer">💾</button>' +
        '<button onclick="cancelParticipantRowInline(\'' + bib + '\')" style="background: #566566; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 12px;" title="Annuler">✖️</button>' +
        '</div>';

    var timeInput = document.getElementById('edit-time-' + bib);
    if (timeInput) { timeInput.focus(); timeInput.select(); }
};

// Annuler l'édition inline : redessiner la ligne telle quelle
window.cancelParticipantRowInline = function(bib) {
    var serie = raceData.currentSerie;
    if (!serie) return;
    var participant = serie.participants.find(function(p) { return String(p.bib) === String(bib); });
    if (participant) updateParticipantRow(participant);
};

// Enregistrer l'édition inline
window.saveParticipantRowInline = function(bib) {
    var serie = raceData.currentSerie;
    if (!serie) return;

    var participant = serie.participants.find(function(p) { return String(p.bib) === String(bib); });
    if (!participant) return;

    var lapsEl = document.getElementById('edit-laps-' + bib);
    var distEl = document.getElementById('edit-dist-' + bib);
    var timeEl = document.getElementById('edit-time-' + bib);
    if (!lapsEl || !distEl || !timeEl) return;

    var newLaps = parseInt(lapsEl.value, 10) || 0;
    var newDistanceKm = parseFloat(distEl.value) || 0;
    var newTotalTime = parseTimeString(timeEl.value);

    // Appliquer le temps. Cette édition sert à corriger tours/distance/temps
    // (ex: clic LAP accidentel) — elle ne doit jamais terminer la course pour
    // ce participant : son statut (ex: "En course") reste inchangé.
    participant.totalTime = newTotalTime;
    if (participant.status === 'finished') {
        participant.finishTime = newTotalTime > 0 ? newTotalTime : null;
    }

    // Appliquer la distance (saisie en km, stockée en mètres)
    participant.totalDistance = Math.round(newDistanceKm * 1000);

    // Recréer les tours pour refléter le nombre saisi
    if (newLaps > 0) {
        var avgLapTime = newTotalTime > 0 ? newTotalTime / newLaps : 0;
        participant.laps = [];
        for (var i = 0; i < newLaps; i++) {
            participant.laps.push({
                lapNumber: i + 1,
                time: avgLapTime,
                timestamp: avgLapTime * (i + 1)
            });
        }
        participant.bestLap = avgLapTime > 0 ? avgLapTime : null;
    } else {
        participant.laps = [];
        participant.bestLap = null;
    }

    // Le temps de la série correspond au temps du plus lent participant arrivé
    recomputeSerieTime(serie);

    saveChronoToLocalStorage();
    // Répercuter immédiatement dans le stockage par journée (carte de série + classement)
    if (typeof saveRaceResultsToDay === 'function') {
        saveRaceResultsToDay();
    }
    updateParticipantRow(participant);
    showNotification(participant.name + ' mis à jour', 'success');
};

// Recalcule le temps de la série = temps du plus lent participant arrivé,
// et met à jour l'affichage du chrono principal si présent.
function recomputeSerieTime(serie) {
    if (!serie) return;
    var times = (serie.participants || [])
        .filter(function(p) { return p.status !== 'dns' && (p.finishTime || p.totalTime) > 0; })
        .map(function(p) { return p.finishTime || p.totalTime; });
    serie.currentTime = times.length ? Math.max.apply(null, times) : 0;

    var mainDisplay = document.getElementById('mainChronoDisplay');
    if (mainDisplay && !serie.isRunning) {
        mainDisplay.textContent = formatTime(serie.currentTime);
    }
}
window.recomputeSerieTime = recomputeSerieTime;

// Afficher le classement
window.showRaceRanking = function() {
    const rankingSection = document.getElementById('raceRankingSection');

    if (rankingSection.style.display === 'none') {
        rankingSection.style.display = 'block';
        generateRaceRanking();
    } else {
        rankingSection.style.display = 'none';
    }
};

// Distance lisible : « 50 m », « 1,50 km »
function raceDistanceLabel(meters) {
    meters = meters || 0;
    return meters >= 1000 ? (meters / 1000).toFixed(2).replace('.', ',') + ' km' : Math.round(meters) + ' m';
}

// Résumé d'une série : distance DE LA COURSE (pas la somme des participants), sauf en
// relais où chacun parcourt une distance différente (meilleure distance) ; colonnes
// Tours / Meilleur tour seulement si des tours ont été enregistrés.
function raceRankingSummary(serie) {
    const participants = serie.participants || [];
    const finished = participants.filter(p => p.status === 'finished');
    const distances = [...new Set(participants.map(p => p.totalDistance || 0).filter(d => d > 0))];
    const relay = serie.raceType === 'relay';
    const best = finished.reduce((min, p) => {
        const t = p.finishTime || p.totalTime;
        return t && (min == null || t < min) ? t : min;
    }, null);
    return {
        finished: finished.length,
        hasLaps: participants.some(p => (p.laps || []).length > 0),
        showDistance: relay || distances.length > 1,
        distanceLabel: relay ? 'Meilleure distance' : 'Distance',
        distance: raceDistanceLabel(relay ? Math.max(0, ...distances) : (serie.distance || Math.max(0, ...distances))),
        bestTime: best != null ? formatTime(best) : '-'
    };
}

// Générer le classement
function generateRaceRanking() {
    const serie = raceData.currentSerie;
    if (!serie) return;

    const rankingSection = document.getElementById('raceRankingSection');

    // Trier les participants
    const ranked = [...serie.participants].sort((a, b) => {
        // Les DNS à la fin
        if (isOutOfRaceStatus(a.status) && !isOutOfRaceStatus(b.status)) return 1;
        if (isOutOfRaceStatus(b.status) && !isOutOfRaceStatus(a.status)) return -1;

        // Les terminés d'abord
        if (a.status === 'finished' && b.status !== 'finished') return -1;
        if (b.status === 'finished' && a.status !== 'finished') return 1;

        // Pour les courses relais (durée limitée), trier par distance puis temps
        // Pour les courses individuelles (distance fixe), trier par temps
        if (serie.raceType === 'relay') {
            // Course relais : priorité à la distance (plus c'est grand, mieux c'est)
            if (a.totalDistance !== b.totalDistance) {
                return b.totalDistance - a.totalDistance;
            }
            return a.totalTime - b.totalTime; // En cas d'égalité, temps le plus court
        } else {
            // Course individuelle : priorité au temps (le plus rapide gagne)
            // Mais si distances différentes, priorité à la distance quand même
            if (a.totalDistance !== b.totalDistance) {
                return b.totalDistance - a.totalDistance;
            }
            return a.totalTime - b.totalTime;
        }
    });

    const medals = ['🥇', '🥈', '🥉'];
    if (typeof assignCategoryRanks === 'function') assignCategoryRanks(ranked);
    const showCategory = !!ranked.hasMultipleCategories;
    const sum = raceRankingSummary(serie);
    const cell = 'text-align: center;';

    let html = `
        <div class="rankings-section" style="margin-top: 0;">
            <div class="rankings-header">
                <div class="rankings-title">🏆 Classement de la série</div>
                <div class="rankings-toggle">
                    <button class="ranking-action-btn" onclick="exportRaceRankingToPDF()">📄 PDF</button>
                </div>
            </div>
            <div style="overflow-x: auto;">
                <table class="ranking-table">
                    <thead>
                        <tr>
                            <th style="${cell}">${showCategory ? 'Pos. scratch' : 'Place'}</th>
                            <th style="${cell}">Dossard</th>
                            <th>Participant</th>
                            <th>Club</th>
                            ${showCategory ? '<th>Catégorie</th>' : ''}
                            ${sum.hasLaps ? `<th style="${cell}">Tours</th>` : ''}
                            ${sum.showDistance ? `<th style="${cell}">Distance</th>` : ''}
                            <th style="${cell}">Temps</th>
                            ${sum.hasLaps ? `<th style="${cell}">Meilleur tour</th>` : ''}
                            <th style="${cell}">Statut</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${ranked.map((p, index) => {
                            const position = index + 1;
                            const isDNS = isOutOfRaceStatus(p.status);
                            const place = isDNS ? outOfRaceLabel(p.status) : (position <= 3 ? medals[position - 1] + ' ' + position : position);
                            return `
                                <tr class="${!isDNS && position <= 3 ? 'rank-' + position : ''}">
                                    <td style="${cell} font-weight: bold; ${isDNS ? 'color: #d03427;' : ''}">${place}</td>
                                    <td style="${cell} color: #586566;">#${p.bib}</td>
                                    <td>
                                        <div style="font-weight: bold;">${p.name}</div>
                                        ${p.category && !showCategory ? `<div style="font-size: 12px; color: #586566;">${p.category}</div>` : ''}
                                    </td>
                                    <td>${p.club || '-'}</td>
                                    ${showCategory ? `<td>${p.category || '-'}${p.category ? ` <span style="color: #586566;">(${p.catRank}e/${p.catTotal})</span>` : ''}</td>` : ''}
                                    ${sum.hasLaps ? `<td style="${cell}">${p.laps.length}</td>` : ''}
                                    ${sum.showDistance ? `<td style="${cell}">${raceDistanceLabel(p.totalDistance)}</td>` : ''}
                                    <td style="${cell} font-family: monospace; font-weight: bold;">${p.status === 'finished' ? formatTime(p.finishTime) : formatTime(p.totalTime)}</td>
                                    ${sum.hasLaps ? `<td style="${cell} font-family: monospace;">${p.bestLap ? formatTime(p.bestLap) : '-'}</td>` : ''}
                                    <td style="${cell}">
                                        ${p.status === 'finished' ? '<span style="color: #017239;">✅ Terminé</span>' :
                                            p.status === 'dns' ? '<span style="color: #d03427;">🚫 DNS</span>' :
                                            p.status === 'disq' ? '<span style="color: #8e44ad;">⛔ DISQ</span>' :
                                            '<span style="color: #9c5003;">⏳ En cours</span>'}
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
            <div style="display: flex; flex-wrap: wrap; gap: 8px 28px; margin-top: 16px; font-size: 14px; color: #586566;">
                <span>Participants : <strong style="color: var(--color-text);">${serie.participants.length}</strong></span>
                <span>Terminés : <strong style="color: var(--color-text);">${sum.finished}</strong></span>
                <span>${sum.distanceLabel} : <strong style="color: var(--color-text);">${sum.distance}</strong></span>
                <span>Meilleur temps : <strong style="color: var(--color-text); font-family: monospace;">${sum.bestTime}</strong></span>
            </div>
        </div>
    `;

    // Ajouter le classement par club si mode interclub
    const parentEvent = raceData.events.find(e => e.id === serie.eventId);
    if (parentEvent && parentEvent.raceType === 'interclub') {
        html += generateInterclubRanking(ranked, parentEvent);
    }

    rankingSection.innerHTML = html;
}

// ============================================
// AFFICHAGE LIVE (2e ÉCRAN) DE LA COURSE EN COURS
// ============================================

// Construit le contenu (chrono + tableau de classement) affiché dans la
// fenêtre "🖥️ Afficher", à partir de l'état courant de la course.
function buildLiveRaceDisplayContentHTML() {
    const serie = raceData.currentSerie;
    if (!serie) {
        return { title: 'Aucune course en cours', body: '<p style="text-align:center; padding:40px; color:#586566;">Aucune course en cours.</p>' };
    }

    const ranked = [...serie.participants].sort((a, b) => {
        if (isOutOfRaceStatus(a.status) && !isOutOfRaceStatus(b.status)) return 1;
        if (isOutOfRaceStatus(b.status) && !isOutOfRaceStatus(a.status)) return -1;
        if (a.status === 'finished' && b.status !== 'finished') return -1;
        if (b.status === 'finished' && a.status !== 'finished') return 1;
        if (a.totalDistance !== b.totalDistance) return b.totalDistance - a.totalDistance;
        return a.totalTime - b.totalTime;
    });

    const medals = ['🥇', '🥈', '🥉'];

    if (typeof assignCategoryRanks === 'function') assignCategoryRanks(ranked);
    const showCategory = !!ranked.hasMultipleCategories;

    const rows = ranked.map((p, index) => {
        const position = index + 1;
        const isDNS = isOutOfRaceStatus(p.status);
        const medal = isDNS ? outOfRaceLabel(p.status) : (position <= 3 ? medals[position - 1] : position);
        const rowBg = isDNS ? 'background: rgba(231,76,60,0.15);' : (position <= 3 ? 'background: rgba(255,215,0,0.12);' : '');
        const statusHtml = p.status === 'finished'
            ? '<span style="color: #017239; font-weight: bold;">✅ Terminé</span>'
            : p.status === 'disq'
            ? '<span style="color: #c39bd3; font-weight: bold;">⛔ DISQ</span>'
            : (isDNS ? '<span style="color: #d03427; font-weight: bold;">🚫 DNS</span>' : '<span style="color: #8b5700; font-weight: bold;">⏳ En cours</span>');
        const categoryCell = showCategory
            ? `<td style="padding: 12px; text-align: left;">${p.category || '-'}${p.category ? ` (${p.catRank}e/${p.catTotal})` : ''}</td>`
            : '';

        return `
            <tr style="${rowBg} border-bottom: 1px solid rgba(255,255,255,0.1);">
                <td style="padding: 12px; text-align: center; font-size: ${isDNS ? '14px' : '22px'}; font-weight: bold;">${medal}</td>
                <td style="padding: 12px; text-align: center; font-weight: bold; font-size: 18px; color: #09679e;">${serie.laneMode ? (p.laneNumber != null ? p.laneNumber : '-') : '#' + p.bib}</td>
                <td style="padding: 12px; font-weight: bold;">${p.name}${p.club ? '<div style="font-size:11px; color:#566376; font-weight:normal;">' + p.club + '</div>' : ''}</td>
                ${categoryCell}
                <td style="padding: 12px; text-align: center; font-weight: bold;">${p.laps.length}</td>
                <td style="padding: 12px; text-align: center; font-weight: bold;">${(p.totalDistance / 1000).toFixed(2)} km</td>
                <td style="padding: 12px; text-align: center; font-family: monospace; font-weight: bold;">${p.status === 'finished' ? formatTime(p.finishTime) : formatTime(p.totalTime)}</td>
                <td style="padding: 12px; text-align: center;">${statusHtml}</td>
            </tr>`;
    }).join('');

    const body = `
        <div style="text-align: center; font-family: 'Courier New', monospace; font-size: 48px; font-weight: bold; color: #00ff88; text-shadow: 0 0 20px rgba(0,255,136,0.3); margin-bottom: 25px; letter-spacing: 3px;">
            ${formatTime(serie.currentTime || 0)}
        </div>
        <table style="width: 100%; border-collapse: collapse;">
            <thead>
                <tr style="background: rgba(255,255,255,0.08);">
                    <th style="padding: 12px; text-align: center;">Pos.</th>
                    <th style="padding: 12px; text-align: center;">${serie.laneMode ? 'Couloir' : 'Dossard'}</th>
                    <th style="padding: 12px; text-align: left;">Participant</th>
                    ${showCategory ? '<th style="padding: 12px; text-align: left;">Catégorie</th>' : ''}
                    <th style="padding: 12px; text-align: center;">Tours</th>
                    <th style="padding: 12px; text-align: center;">Distance</th>
                    <th style="padding: 12px; text-align: center;">Temps</th>
                    <th style="padding: 12px; text-align: center;">Statut</th>
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>`;

    return { title: serie.name, body: body };
}
window.buildLiveRaceDisplayContentHTML = buildLiveRaceDisplayContentHTML;

let liveRaceDisplayWindow = null;

window.openLiveRaceDisplayWindow = function() {
    const data = buildLiveRaceDisplayContentHTML();

    const html = `<!DOCTYPE html>
    <html><head><meta charset="UTF-8"><title>🖥️ ${data.title}</title>
    <style>
        * { box-sizing: border-box; }
        body { margin: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%); color: #fff; padding: 25px; }
        h1 { text-align: center; margin: 0 0 5px 0; font-size: 26px; }
        .update-time { text-align: center; font-size: 0.85em; color: #566376; margin-bottom: 20px; }
        table { width: 100%; }
        td, th { font-size: 15px; }
        .auto-refresh { position: fixed; bottom: 20px; left: 20px; background: rgba(255,255,255,0.1); padding: 10px 15px; border-radius: 25px; font-size: 13px; }
        .refresh-btn { position: fixed; bottom: 20px; right: 20px; background: #017239; color: white; border: none; padding: 15px 25px; border-radius: 50px; font-size: 16px; cursor: pointer; }
        .refreshing { animation: pulse 1s ease-in-out; }
        @keyframes pulse { 0% { opacity: 1; } 50% { opacity: 0.5; } 100% { opacity: 1; } }
    </style></head><body>
        <h1>🏁 ${data.title}</h1>
        <div class="update-time" id="updateTime">Mis à jour : ${new Date().toLocaleTimeString('fr-FR')}</div>
        <div id="liveRaceContent">${data.body}</div>
        <div class="auto-refresh"><label><input type="checkbox" id="autoRefresh" checked> Auto-refresh (3s)</label></div>
        <button class="refresh-btn" onclick="requestRefresh()">🔄 Rafraîchir</button>
        <script>
            let autoRefreshInterval;
            const checkbox = document.getElementById('autoRefresh');

            function requestRefresh() {
                if (window.opener && !window.opener.closed) {
                    document.body.classList.add('refreshing');
                    window.opener.postMessage({ action: 'refreshLiveRaceDisplay' }, (self.origin && self.origin !== 'null' ? self.origin : '*'));
                }
            }

            function startAutoRefresh() { autoRefreshInterval = setInterval(requestRefresh, 3000); }
            function stopAutoRefresh() { clearInterval(autoRefreshInterval); }

            checkbox.addEventListener('change', function(e) {
                if (e.target.checked) startAutoRefresh(); else stopAutoRefresh();
            });

            window.addEventListener('message', function(event) {
                if (event.source !== window.opener) return;
                if (event.data && event.data.action === 'updateLiveRaceDisplay') {
                    document.title = '🖥️ ' + event.data.title;
                    document.querySelector('h1').textContent = '🏁 ' + event.data.title;
                    document.getElementById('liveRaceContent').innerHTML = event.data.body;
                    document.getElementById('updateTime').textContent = 'Mis à jour : ' + new Date().toLocaleTimeString('fr-FR');
                    document.body.classList.remove('refreshing');
                }
            });

            startAutoRefresh();
        <\/script>
    </body></html>`;

    if (liveRaceDisplayWindow && !liveRaceDisplayWindow.closed) {
        liveRaceDisplayWindow.document.open();
        liveRaceDisplayWindow.document.write(html);
        liveRaceDisplayWindow.document.close();
        liveRaceDisplayWindow.focus();
    } else {
        liveRaceDisplayWindow = window.open('', 'LiveRaceDisplay', 'width=900,height=700,menubar=no,toolbar=no,location=no,status=no');
        if (liveRaceDisplayWindow) {
            liveRaceDisplayWindow.document.write(html);
            liveRaceDisplayWindow.document.close();
        }
    }
};

// Répond aux demandes de rafraîchissement envoyées par la fenêtre d'affichage
window.addEventListener('message', function(event) {
    if (!liveRaceDisplayWindow || event.source !== liveRaceDisplayWindow) return;
    if (event.data && event.data.action === 'refreshLiveRaceDisplay') {
        if (liveRaceDisplayWindow && !liveRaceDisplayWindow.closed) {
            const data = buildLiveRaceDisplayContentHTML();
            liveRaceDisplayWindow.postMessage({ action: 'updateLiveRaceDisplay', title: data.title, body: data.body }, window.messageTargetOrigin());
        }
    }
});

// Exporter le classement général de la série en PDF
window.exportRaceRankingToPDF = function() {
    const serie = raceData.currentSerie;
    if (!serie) return;

    const ranked = [...serie.participants].sort((a, b) => {
        if (isOutOfRaceStatus(a.status) && !isOutOfRaceStatus(b.status)) return 1;
        if (isOutOfRaceStatus(b.status) && !isOutOfRaceStatus(a.status)) return -1;
        if (a.status === 'finished' && b.status !== 'finished') return -1;
        if (b.status === 'finished' && a.status !== 'finished') return 1;
        if (a.totalDistance !== b.totalDistance) return b.totalDistance - a.totalDistance;
        return a.totalTime - b.totalTime;
    });

    const currentDate = new Date().toLocaleDateString('fr-FR', {
        year: 'numeric', month: 'long', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });

    const medals = ['🥇', '🥈', '🥉'];
    const serieName = serie.name || 'Série';

    const rows = ranked.map((p, index) => {
        const position = index + 1;
        const isDNS = isOutOfRaceStatus(p.status);
        const medal = isDNS ? outOfRaceLabel(p.status) : (position <= 3 ? medals[position - 1] : position);
        const rowBg = isDNS ? '#fdeaea' : (position <= 3 ? '#fff9e6' : (index % 2 === 0 ? '#f8f9fa' : 'white'));
        const timeDisplay = p.status === 'finished' ? formatTime(p.finishTime) : formatTime(p.totalTime);
        const statusText = p.status === 'finished' ? 'Terminé' : (p.status === 'disq' ? 'DISQ' : (p.status === 'dns' ? 'DNS' : 'En cours'));
        const statusColorForText = p.status === 'finished' ? '#017239' : (p.status === 'disq' ? '#8e44ad' : (p.status === 'dns' ? '#d03427' : '#9c5003'));

        return `<tr style="background: ${rowBg}; border-bottom: 1px solid #dee2e6;">
            <td style="padding: 10px; text-align: center; font-size: ${isDNS ? '13px' : '20px'}; font-weight: bold; color: ${isDNS ? '#d03427' : 'inherit'};">${medal}</td>
            <td style="padding: 10px; text-align: center; font-weight: bold; color: #09679e;">#${p.bib}</td>
            <td style="padding: 10px;">
                <div style="font-weight: bold;">${p.name}</div>
                <div style="font-size: 11px; color: #586566;">${p.category || '-'}</div>
            </td>
            <td style="padding: 10px; color: #057e68; font-weight: bold;">${p.club || '-'}</td>
            <td style="padding: 10px; text-align: center; font-weight: bold;">${p.laps.length}</td>
            <td style="padding: 10px; text-align: center; font-weight: bold;">${(p.totalDistance / 1000).toFixed(2)} km</td>
            <td style="padding: 10px; text-align: center; font-family: monospace; font-weight: bold;">${timeDisplay}</td>
            <td style="padding: 10px; text-align: center; font-family: monospace;">${p.bestLap ? formatTime(p.bestLap) : '-'}</td>
            <td style="padding: 10px; text-align: center; font-weight: bold; color: ${statusColorForText};">${statusText}</td>
        </tr>`;
    }).join('');

    const sum = raceRankingSummary(serie);

    const printWindow = window.open('', '_blank');
    printWindow.document.write(`<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <title>Classement Général - ${serieName}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; color: #2c3e50; }
        h1 { text-align: center; color: #057e68; margin-bottom: 5px; }
        .subtitle { text-align: center; color: #586566; font-size: 13px; margin-bottom: 20px; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        thead tr { background: #057e68; color: white; }
        th { padding: 10px 8px; text-align: center; font-weight: bold; }
        th:nth-child(3) { text-align: left; }
        th:nth-child(4) { text-align: left; }
        td { border-bottom: 1px solid #dee2e6; }
        .footer { text-align: center; margin-top: 20px; font-size: 11px; color: #566566; }
        ${window.rankingPrintCSS()}
    </style>
</head>
<body>
    <h1>🏆 Classement Général</h1>
    <p class="subtitle">${serieName} &nbsp;|&nbsp; ${serie.participants.length} participants · ${sum.finished} terminés · ${sum.distanceLabel.toLowerCase()} ${sum.distance} · meilleur temps ${sum.bestTime} &nbsp;|&nbsp; Généré le ${currentDate}</p>
    <table>
        <thead>
            <tr>
                <th>Pos.</th>
                <th>Dossard</th>
                <th style="text-align: left;">Participant</th>
                <th style="text-align: left;">Club</th>
                <th>Tours</th>
                <th>Distance</th>
                <th>Temps</th>
                <th>Meilleur Tour</th>
                <th>Statut</th>
            </tr>
        </thead>
        <tbody>${rows}</tbody>
    </table>
    <p class="footer">Gestionnaire de Championnats</p>
    <script>window.onload = function() { window.print(); }<\/script>
</body>
</html>`);
    printWindow.document.close();
};

// Afficher le classement par club pour une série
window.showSerieClubRanking = function() {
    const serie = raceData.currentSerie;
    if (!serie) return;

    const rankingSection = document.getElementById('raceRankingSection');

    // Trier les participants terminés
    const rankedFinished = [...serie.participants]
        .filter(p => p.status === 'finished')
        .sort((a, b) => {
            if (serie.raceType === 'relay') {
                if (a.totalDistance !== b.totalDistance) {
                    return b.totalDistance - a.totalDistance;
                }
                return a.totalTime - b.totalTime;
            } else {
                if (a.totalDistance !== b.totalDistance) {
                    return b.totalDistance - a.totalDistance;
                }
                return a.totalTime - b.totalTime;
            }
        });

    // Barème de points (comme en F1 ou athlétisme)
    const pointsScale = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

    // Calculer les points par club
    const clubStats = {};

    rankedFinished.forEach((p, index) => {
        const club = p.club || 'Sans club';
        const points = pointsScale[index] || 0; // 0 points après la 10e place

        if (!clubStats[club]) {
            clubStats[club] = {
                clubName: club,
                totalPoints: 0,
                participants: [],
                positions: []
            };
        }

        clubStats[club].totalPoints += points;
        clubStats[club].participants.push(p.name);
        clubStats[club].positions.push({ position: index + 1, points: points, name: p.name });
    });

    // Trier les clubs par points
    const rankedClubs = Object.values(clubStats).sort((a, b) => b.totalPoints - a.totalPoints);

    const medals = ['🥇', '🥈', '🥉'];

    let html = `
        <div style="background: #017239; padding: 20px; border-radius: 10px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                <h3 style="color: white; margin: 0;">🏅 Classement par Club</h3>
                <button class="btn" onclick="showRaceRanking()" style="background: #057e68; color: white; font-weight: bold;">
                    👤 Classement Individuel
                </button>
            </div>

            <div style="background: white; border-radius: 10px; padding: 20px;">
                <p style="color: #586566; margin-bottom: 20px; text-align: center;">
                    Attribution de points selon la position : 1er=25pts, 2e=18pts, 3e=15pts, 4e=12pts, 5e=10pts, 6e=8pts, 7e=6pts, 8e=4pts, 9e=2pts, 10e=1pt
                </p>

                <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px;">
                    <thead>
                        <tr style="background: #017239; color: white;">
                            <th style="padding: 12px; text-align: center;">Position</th>
                            <th style="padding: 12px; text-align: left;">Club</th>
                            <th style="padding: 12px; text-align: center;">Points</th>
                            <th style="padding: 12px; text-align: center;">Participants</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rankedClubs.map((club, index) => {
                            const position = index + 1;
                            const medal = position <= 3 ? medals[position - 1] : position;
                            const rowBg = position <= 3 ? 'background: linear-gradient(135deg, #fff9e6, #ffe9b3);' : (index % 2 === 0 ? 'background: #f8f9fa;' : '');

                            return `
                                <tr style="${rowBg} border-bottom: 1px solid #ecf0f1;">
                                    <td style="padding: 12px; text-align: center; font-size: 24px; font-weight: bold;">
                                        ${medal}
                                    </td>
                                    <td style="padding: 12px;">
                                        <div style="font-weight: bold; font-size: 18px; color: #017239;">
                                            🏅 ${club.clubName}
                                        </div>
                                    </td>
                                    <td style="padding: 12px; text-align: center; font-weight: bold; font-size: 24px; color: #017239;">
                                        ${club.totalPoints} pts
                                    </td>
                                    <td style="padding: 12px; text-align: center;">
                                        <div style="font-weight: bold; color: #09679e; font-size: 16px;">
                                            ${club.participants.length} participant(s)
                                        </div>
                                    </td>
                                </tr>
                                <tr style="${rowBg}">
                                    <td colspan="4" style="padding: 0 12px 12px 60px;">
                                        <div style="font-size: 13px; color: #586566;">
                                            ${club.positions.map(pos =>
                                                `<span style="display: inline-block; margin-right: 15px; margin-bottom: 5px;">
                                                    <strong>${pos.position}e</strong> - ${pos.name}
                                                    <span style="color: #017239;">(${pos.points} pts)</span>
                                                </span>`
                                            ).join('')}
                                        </div>
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>

                <div style="margin-top: 20px; padding: 15px; background: #ecf0f1; border-radius: 8px;">
                    <h4 style="margin: 0 0 10px 0; color: #2c3e50;">📊 Statistiques</h4>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px;">
                        <div>
                            <strong>Clubs présents:</strong> ${rankedClubs.length}
                        </div>
                        <div>
                            <strong>Participants terminés:</strong> ${rankedFinished.length}
                        </div>
                        <div>
                            <strong>Points attribués:</strong> ${rankedClubs.reduce((sum, c) => sum + c.totalPoints, 0)}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

    rankingSection.innerHTML = html;
};

// Générer le classement par club pour le mode interclub
function generateInterclubRanking(rankedParticipants, event) {
    const pointsScale = event.interclubPoints || [10, 8, 6, 5, 4, 3, 2, 1];

    // Étape 1: Identifier le meilleur participant de chaque club
    const clubBest = {};
    rankedParticipants.forEach((p, index) => {
        if (p.status !== 'finished') return;

        // Récupérer le club du participant
        const participantData = raceData.participants.find(rp => rp.id === p.id);
        const club = participantData?.club || p.club || 'Sans club';

        if (!club || club.trim() === '') return;

        // Garder seulement le meilleur participant du club (premier rencontré car déjà trié)
        if (!clubBest[club]) {
            clubBest[club] = {
                participant: p,
                individualPosition: index + 1,
                time: p.finishTime || p.totalTime
            };
        }
    });

    // Étape 2: Classer les clubs par le temps de leur meilleur participant
    const rankedClubs = Object.entries(clubBest).sort(([clubA, dataA], [clubB, dataB]) => {
        // Comparer les temps (plus rapide = meilleur)
        return dataA.time - dataB.time;
    });

    // Étape 3: Attribuer les points selon le classement par club
    const clubPoints = {};
    const clubDetails = {};

    rankedClubs.forEach(([club, data], clubIndex) => {
        const clubPosition = clubIndex + 1;
        const clubPointsValue = clubPosition <= pointsScale.length ? pointsScale[clubPosition - 1] : 0;

        clubPoints[club] = clubPointsValue;
        clubDetails[club] = [{
            name: data.participant.name,
            position: clubPosition,  // Position du club
            individualPosition: data.individualPosition,  // Position individuelle
            points: clubPointsValue,  // Points du club
            time: data.time
        }];
    });

    // Trier les clubs par points décroissants (déjà triés mais pour cohérence)
    const sortedClubs = Object.entries(clubPoints)
        .sort((a, b) => b[1] - a[1])
        .map(([club, points], index) => ({
            club,
            points,
            position: index + 1,
            athletes: clubDetails[club]
        }));

    if (sortedClubs.length === 0) {
        return `
            <div style="margin-top: 20px; background: linear-gradient(135deg, #9654b1, #8e44ad); padding: 20px; border-radius: 10px;">
                <h3 style="color: white; text-align: center; margin-bottom: 15px;">🏅 Classement Interclub</h3>
                <div style="background: white; border-radius: 10px; padding: 20px; text-align: center; color: #586566;">
                    Aucun club trouvé. Assurez-vous que les participants ont un club assigné.
                </div>
            </div>
        `;
    }

    const clubMedals = ['🥇', '🥈', '🥉'];

    return `
        <div style="margin-top: 20px; background: linear-gradient(135deg, #9654b1, #8e44ad); padding: 20px; border-radius: 10px;">
            <h3 style="color: white; text-align: center; margin-bottom: 15px;">🏅 Classement Interclub</h3>
            <p style="color: rgba(255,255,255,0.8); text-align: center; margin-bottom: 15px; font-size: 13px;">
                Barème: ${pointsScale.map((p, i) => `${i + 1}er=${p}pts`).join(', ')}
            </p>
            <div style="background: white; border-radius: 10px; padding: 20px;">
                <table style="width: 100%; border-collapse: collapse;">
                    <thead>
                        <tr style="background: #f8f9fa; border-bottom: 2px solid #dee2e6;">
                            <th style="padding: 12px; text-align: center;">Pos.</th>
                            <th style="padding: 12px; text-align: left;">Club</th>
                            <th style="padding: 12px; text-align: center;">Points</th>
                            <th style="padding: 12px; text-align: center;">Athlètes</th>
                            <th style="padding: 12px; text-align: left;">Détails</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${sortedClubs.map(c => {
                            const medal = c.position <= 3 ? clubMedals[c.position - 1] : c.position;
                            const rowBg = c.position <= 3 ? 'background: linear-gradient(135deg, #f5e6ff, #e8d4f8);' : '';

                            return `
                                <tr style="${rowBg} border-bottom: 1px solid #ecf0f1;">
                                    <td style="padding: 12px; text-align: center; font-size: 24px; font-weight: bold;">
                                        ${medal}
                                    </td>
                                    <td style="padding: 12px; font-weight: bold; font-size: 16px; color: #9654b1;">
                                        ${c.club}
                                    </td>
                                    <td style="padding: 12px; text-align: center; font-weight: bold; font-size: 24px; color: #d03427;">
                                        ${c.points}
                                    </td>
                                    <td style="padding: 12px; text-align: center; font-weight: bold;">
                                        ${c.athletes.length}
                                    </td>
                                    <td style="padding: 12px; font-size: 12px; color: #586566;">
                                        ${c.athletes.map(a => {
                                            const individualInfo = a.individualPosition && a.individualPosition !== a.position
                                                ? ` - ${a.individualPosition}e indiv.`
                                                : '';
                                            return `${a.name} (${a.position}e club: ${a.points}pts${individualInfo})`;
                                        }).join(', ')}
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

// Afficher le classement général de toutes les séries avec sélection intelligente
function generateFilteredRanking(filterFunc, title, type) {
    const allParticipants = [];

    raceData.events.forEach(event => {
        event.series.forEach(serie => {
            if (serie.status === 'completed' && filterFunc(event, serie)) {
                serie.participants.forEach(participant => {
                    if (participant.status === 'finished') {
                        const existingIndex = allParticipants.findIndex(p => p.bib === participant.bib);

                        if (existingIndex !== -1) {
                            allParticipants[existingIndex].series.push({
                                eventName: event.name,
                                serieName: serie.name,
                                distance: participant.totalDistance,
                                time: participant.finishTime || participant.totalTime,
                                laps: participant.laps.length
                            });
                            allParticipants[existingIndex].totalDistance += participant.totalDistance;
                            allParticipants[existingIndex].totalTime += (participant.finishTime || participant.totalTime);
                            allParticipants[existingIndex].totalLaps += participant.laps.length;
                        } else {
                            allParticipants.push({
                                name: participant.name,
                                bib: participant.bib,
                                category: participant.category,
                                series: [{
                                    eventName: event.name,
                                    serieName: serie.name,
                                    distance: participant.totalDistance,
                                    time: participant.finishTime || participant.totalTime,
                                    laps: participant.laps.length
                                }],
                                totalDistance: participant.totalDistance,
                                totalTime: participant.finishTime || participant.totalTime,
                                totalLaps: participant.laps.length
                            });
                        }
                    }
                });
            }
        });
    });

    if (allParticipants.length === 0) {
        displayEmptyRanking(title, 'Aucune série terminée pour ce type.');
        return;
    }

    // Trier par distance puis temps
    const ranked = allParticipants.sort((a, b) => {
        if (a.totalDistance !== b.totalDistance) {
            return b.totalDistance - a.totalDistance;
        }
        return a.totalTime - b.totalTime;
    });

    displayRanking(ranked, title, type);
}

// Fonction pour fermer le classement et retourner aux séries
window.printChronoCompetition = function(dayNumber) {
    // Chercher les données chrono : d'abord dans la journée, puis dans raceData global
    var printEvents = raceData.events;
    var printParticipants = raceData.participants;

    // Si un dayNumber est fourni, ou si raceData est vide, chercher dans les journées
    if (printEvents.length === 0 || dayNumber) {
        // Chercher la première journée chrono avec des épreuves
        var days = championship ? championship.days : {};
        for (var d in days) {
            if (days.hasOwnProperty(d)) {
                var dd = days[d];
                if (dd.dayType === 'chrono' && dd.chronoData && dd.chronoData.events && dd.chronoData.events.length > 0) {
                    if (!dayNumber || parseInt(d) === dayNumber) {
                        const dayChrono = dd.chronoData;
                        // Séries imbriquées (génération natation) ET « à plat » créées via
                        // ➕ Série : sans ces dernières, la feuille affichait « Aucune série ».
                        printEvents = dayChrono.events.map(evt => Object.assign({}, evt, {
                            series: typeof getEventSeries === 'function' ? getEventSeries(dayChrono, evt) : (evt.series || [])
                        }));
                        // Couloirs complétés par la même fonction qu'au départ de la course :
                        // la feuille montre exactement les couloirs des boutons d'arrêt.
                        let lanesAdded = false;
                        if (typeof ensureSerieLanes === 'function') {
                            printEvents.forEach(evt => evt.series.forEach(serie => {
                                if (ensureSerieLanes(serie)) lanesAdded = true;
                            }));
                        }
                        if (lanesAdded) saveToLocalStorage();
                        printParticipants = dayChrono.participants || [];
                        break;
                    }
                }
            }
        }
    }

    if (printEvents.length === 0) {
        showNotification('Aucune épreuve à imprimer', 'warning');
        return;
    }

    const sportEmoji = {
        running: '🏃',
        cycling: '🚴',
        swimming: '🏊',
        multisport: '🏅'
    };

    const raceTypeLabels = {
        individual: 'Individuelle',
        relay: 'Relais',
        interclub: 'Interclub'
    };

    // Générer le HTML pour l'impression
    let printContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Compétition Chrono - ${new Date().toLocaleDateString('fr-FR')}</title>
            <style>
                * { margin: 0; padding: 0; box-sizing: border-box; }
                body { font-family: Arial, sans-serif; padding: 20px; font-size: 12px; }
                h1 { text-align: center; margin-bottom: 20px; font-size: 24px; }
                h2 { margin: 20px 0 10px 0; font-size: 18px; border-bottom: 2px solid #333; padding-bottom: 5px; }
                h3 { margin: 15px 0 8px 0; font-size: 14px; color: #555; }
                .event { margin-bottom: 30px; page-break-inside: avoid; }
                .serie { margin: 10px 0 20px 20px; }
                .info { color: #666; font-size: 11px; margin-bottom: 10px; }
                table { width: 100%; border-collapse: collapse; margin-top: 8px; }
                th, td { border: 1px solid #ccc; padding: 6px 8px; text-align: left; }
                th { background: #f0f0f0; font-weight: bold; }
                .rank { text-align: center; font-weight: bold; }
                .time { font-family: monospace; }
                .finished { color: green; }
                .running { color: orange; }
                .ready { color: gray; }
                .medal-1 { background: #fff9e6; }
                .medal-2 { background: #f5f5f5; }
                .medal-3 { background: #fdf5e6; }
                .club-ranking { margin-top: 15px; background: #f9f0ff; padding: 10px; border-radius: 5px; }
                .club-ranking h4 { margin-bottom: 8px; color: #8e44ad; }
                .stats { display: flex; gap: 20px; margin: 10px 0; flex-wrap: wrap; }
                .stat { background: #f5f5f5; padding: 8px 15px; border-radius: 5px; }
                .print-date { text-align: right; color: #626262; font-size: 10px; margin-bottom: 10px; }
                @media print {
                    .event { page-break-inside: avoid; }
                    body { padding: 10px; }
                }
            </style>
        </head>
        <body>
            <div class="print-date">Imprimé le ${new Date().toLocaleString('fr-FR')}</div>
            <h1>🏆 Compétition Chrono</h1>
            <div class="stats">
                <div class="stat"><strong>${printEvents.length}</strong> épreuve(s)</div>
                <div class="stat"><strong>${printEvents.reduce((c, e) => c + (e.series ? e.series.length : 0), 0)}</strong> série(s)</div>
                <div class="stat"><strong>${printParticipants.length}</strong> participant(s)</div>
            </div>
    `;

    // Parcourir les épreuves
    printEvents.forEach(event => {
        // Une épreuve créée via « 🎯 Épreuve » n'a qu'un nom : distance lue sur ses
        // séries (générées depuis le nom), type seulement s'il est connu — sinon la
        // feuille affichait « Distance: undefinedm | Type: undefined ».
        const eventDistance = event.distance || ((event.series || []).find(s => s.distance) || {}).distance;
        const eventType = raceTypeLabels[event.raceType] || event.raceType;
        const eventInfo = [eventDistance ? `Distance: ${eventDistance}m` : '', eventType ? `Type: ${eventType}` : '']
            .filter(Boolean).join(' | ');
        printContent += `
            <div class="event">
                <h2>${sportEmoji[event.sportType] || '🏅'} ${event.name}</h2>
                <div class="info">
                    ${eventInfo}
                    ${event.raceType === 'relay' ? ` | Durée: ${event.relayDuration} min` : ''}
                    ${event.raceType === 'interclub' ? ` | Barème: ${(event.interclubPoints || [10,8,6,5,4,3,2,1]).join(', ')}` : ''}
                </div>
        `;

        if (event.series.length === 0) {
            printContent += `<p style="color: #626262; margin-left: 20px;">Aucune série</p>`;
        } else {
            // Parcourir les séries
            event.series.forEach(serie => {
                const statusLabel = serie.status === 'completed' ? '✅ Terminée' :
                                   serie.status === 'running' ? '⏳ En cours' : '⏸️ En attente';

                printContent += `
                    <div class="serie">
                        <h3>${serie.name} - ${statusLabel}</h3>
                `;

                if (serie.participants.length === 0) {
                    printContent += `<p style="color: #626262;">Aucun participant</p>`;
                } else {
                    // Mode couloirs sans arrivée : feuille de départ, dans l'ordre des couloirs
                    // (la position et le dossard, sans couloir, faisaient placer les nageurs
                    // au mauvais couloir). Sinon : tri par résultat.
                    const laneMode = !!serie.laneMode;
                    const startList = laneMode && !serie.participants.some(p => p.status === 'finished');
                    const sorted = startList
                        ? [...serie.participants].sort((a, b) => (a.laneNumber || 99) - (b.laneNumber || 99))
                        : [...serie.participants].sort((a, b) => {
                        if (a.status === 'finished' && b.status !== 'finished') return -1;
                        if (b.status === 'finished' && a.status !== 'finished') return 1;
                        if (a.totalDistance !== b.totalDistance) return b.totalDistance - a.totalDistance;
                        return (a.finishTime || a.totalTime) - (b.finishTime || b.totalTime);
                    });
                    if (typeof assignCategoryRanks === 'function') assignCategoryRanks(sorted);
                    const showCategory = !!sorted.hasMultipleCategories;

                    printContent += `
                        <table>
                            <thead>
                                <tr>
                                    <th style="width: 40px;">${showCategory ? 'Pos. Scratch' : 'Pos.'}</th>
                                    <th style="width: 60px;">${laneMode ? 'Couloir' : 'Dossard'}</th>
                                    <th>Nom</th>
                                    <th>Club</th>
                                    ${showCategory ? '<th>Catégorie</th>' : ''}
                                    <th style="width: 60px;">Tours</th>
                                    <th style="width: 80px;">Temps</th>
                                    <th style="width: 70px;">Statut</th>
                                </tr>
                            </thead>
                            <tbody>
                    `;

                    sorted.forEach((p, index) => {
                        const position = index + 1;
                        // Pas de couleur de médaille sur une feuille de départ (personne n'a nagé)
                        const medalClass = startList ? '' : position === 1 ? 'medal-1' : position === 2 ? 'medal-2' : position === 3 ? 'medal-3' : '';
                        const statusClass = p.status === 'finished' ? 'finished' : p.status === 'running' ? 'running' : 'ready';

                        // Club de la série d'abord : les id de participants sont propres à chaque
                        // journée, le cache raceData peut contenir le même id pour un autre nageur.
                        const participantData = raceData.participants.find(rp => rp.id === p.id);
                        const club = p.club || participantData?.club || '-';
                        const categoryCell = showCategory
                            ? `<td>${p.category || '-'}${p.category ? ` (${p.catRank}e/${p.catTotal})` : ''}</td>`
                            : '';

                        printContent += `
                            <tr class="${medalClass}">
                                <td class="rank">${laneMode && p.status !== 'finished' ? '-' : position}</td>
                                <td>${laneMode ? (p.laneNumber != null ? p.laneNumber : '-') : p.bib}</td>
                                <td>${p.name}</td>
                                <td>${club}</td>
                                ${categoryCell}
                                <td style="text-align: center;">${p.laps ? p.laps.length : 0}</td>
                                <td class="time">${p.status === 'finished' ? formatTime(p.finishTime || p.totalTime) : '-'}</td>
                                <td class="${statusClass}">${p.status === 'finished' ? 'Terminé' : p.status === 'running' ? 'En cours' : 'Prêt'}</td>
                            </tr>
                        `;
                    });

                    printContent += `</tbody></table>`;

                    // Ajouter classement interclub si applicable
                    if (event.raceType === 'interclub' && serie.status === 'completed') {
                        const clubRanking = calculateClubRanking(sorted, event.interclubPoints || [10,8,6,5,4,3,2,1]);
                        if (clubRanking.length > 0) {
                            printContent += `
                                <div class="club-ranking">
                                    <h4>🏅 Classement Interclub</h4>
                                    <table>
                                        <thead>
                                            <tr>
                                                <th style="width: 40px;">Pos.</th>
                                                <th>Club</th>
                                                <th style="width: 60px;">Points</th>
                                                <th style="width: 60px;">Athlètes</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                            `;
                            clubRanking.forEach((c, i) => {
                                printContent += `
                                    <tr>
                                        <td class="rank">${i + 1}</td>
                                        <td>${c.club}</td>
                                        <td style="text-align: center; font-weight: bold;">${c.points}</td>
                                        <td style="text-align: center;">${c.count}</td>
                                    </tr>
                                `;
                            });
                            printContent += `</tbody></table></div>`;
                        }
                    }
                }

                printContent += `</div>`; // fin serie
            });
        }

        printContent += `</div>`; // fin event
    });

    printContent += `
        </body>
        </html>
    `;

    // Ouvrir la fenêtre d'impression
    const printWindow = window.open('', '_blank');
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
        printWindow.print();
    }, 250);
};

// Fonction helper pour calculer le classement par club (pour l'impression)
function calculateClubRanking(sortedParticipants, pointsScale) {
    const clubPoints = {};

    sortedParticipants.forEach((p, index) => {
        if (p.status !== 'finished') return;

        const participantData = raceData.participants.find(rp => rp.id === p.id);
        const club = participantData?.club || p.club;
        if (!club || club.trim() === '') return;

        const position = index + 1;
        const points = position <= pointsScale.length ? pointsScale[position - 1] : 0;

        if (!clubPoints[club]) {
            clubPoints[club] = { points: 0, count: 0 };
        }
        clubPoints[club].points += points;
        clubPoints[club].count++;
    });

    return Object.entries(clubPoints)
        .map(([club, data]) => ({ club, points: data.points, count: data.count }))
        .sort((a, b) => b.points - a.points);
}

// Importer une compétition chrono depuis JSON
function formatTime(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const milliseconds = Math.floor((ms % 1000) / 10);

    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${milliseconds.toString().padStart(2, '0')}`;
}


// ============================================
// IMPORT NATATION - PARSING ET GÉNÉRATION DE SÉRIES
// ============================================

// Liste des clubs connus (triée par longueur décroissante pour matching glouton)
var KNOWN_SWIMMING_CLUBS = [
    'Cordée Sport Ifa Bouge',
    'Cordee Sports',
    'Aquaphile Saja',
    'Carpe Mosane',
    'Gai Séjour',
    'Marthe Et Marie',
    'Sra Goélands',
    'SRA Goélands',
    'Batoulu',
    'Boulaie',
    'Trucket',
    'Renards',
    'Apris',
    'Jalon'
].sort(function(a, b) { return b.length - a.length; });
// Exposée : « 🏛️ Harmoniser les clubs » (multisport.iife.js) y cherche les clubs collés au nom
global.KNOWN_SWIMMING_CLUBS = KNOWN_SWIMMING_CLUBS;

// Sépare un club connu du nom : en tête (« Boulaie Rogge Maxime ») ou, sinon, en fin
// (« Rogge Maxime Boulaie »), en gardant au moins un mot de nom. Mot entier seulement
// (« Batoulu » ne mord pas sur « Batoulux »). Sans club connu :
// { club: '', rest: texte }. Le club en fin de ligne n'était pas reconnu : tous les
// nageurs d'une liste « 25m Libre Nom Prénom Club 0:18.45 » restaient sans club.
function splitKnownSwimmingClub(text) {
    text = String(text || '').trim();
    for (var i = 0; i < KNOWN_SWIMMING_CLUBS.length; i++) {
        var escaped = KNOWN_SWIMMING_CLUBS[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        var head = new RegExp('^' + escaped + '(?:\\s+|$)', 'i');
        if (head.test(text)) return { club: KNOWN_SWIMMING_CLUBS[i], rest: text.replace(head, '').trim() };
    }
    for (var j = 0; j < KNOWN_SWIMMING_CLUBS.length; j++) {
        var esc = KNOWN_SWIMMING_CLUBS[j].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        var tail = new RegExp('\\s+' + esc + '$', 'i');
        if (tail.test(text)) return { club: KNOWN_SWIMMING_CLUBS[j], rest: text.replace(tail, '').trim() };
    }
    return { club: '', rest: text };
}
global.splitKnownSwimmingClub = splitKnownSwimmingClub;

// Ordres de couloirs partagés (le plus rapide au centre) — source unique de vérité
// utilisée à la fois par l'aperçu et la génération, pour qu'ils ne divergent jamais.
var SWIMMING_LANE_ORDERS = {
    3: [2, 3, 1],
    4: [2, 3, 1, 4],
    5: [3, 4, 2, 5, 1],
    6: [3, 4, 2, 5, 1, 6],
    7: [4, 5, 3, 6, 2, 7, 1],
    8: [4, 5, 3, 6, 2, 7, 1, 8],
    9: [5, 6, 4, 7, 3, 8, 2, 9, 1],
    10: [5, 6, 4, 7, 3, 8, 2, 9, 1, 10]
};
function getSwimmingLaneOrder(lanesPerSerie) {
    return SWIMMING_LANE_ORDERS[lanesPerSerie] || SWIMMING_LANE_ORDERS[5];
}

// Nages reconnues — source unique de vérité (fautes de frappe fréquentes incluses).
// Ordre important : les motifs les plus longs/spécifiques d'abord.
var SWIMMING_STROKE_PATTERN =
    'papillon|butterfly|pap\\b|4\\s*nages|quatre\\s*nages|4\\s*styles|nage\\s*libre|' +
    'libre|crawl|brasse|breaststroke|dos|backstroke|freestyle|' +
    'assist[eéè]\\w*|asssit[eéè]\\w*|assit[eéè]\\w*';
var SWIMMING_STROKE_REGEX = new RegExp('(' + SWIMMING_STROKE_PATTERN + ')', 'i');
var SWIMMING_STROKE_REGEX_G = new RegExp('(' + SWIMMING_STROKE_PATTERN + ')', 'gi');

// Normaliser un libellé de nage vers une forme canonique
function normalizeSwimmingStroke(raw) {
    var s = (raw || '').toLowerCase().trim();
    if (/^ass|^asss|^assit/.test(s)) return 'assisté';
    if (/^pap|butterfly/.test(s)) return 'papillon';
    if (/nages|styles|^4|quatre/.test(s)) return '4 nages';
    if (/nage\s*libre|crawl|freestyle/.test(s)) return 'libre';
    if (/^libre/.test(s)) return 'libre';
    if (/brasse|breaststroke/.test(s)) return 'brasse';
    if (/dos|backstroke/.test(s)) return 'dos';
    return s;
}

// Termes à chercher dans le nom d'une épreuve pour matcher une nage canonique
var SWIMMING_STROKE_ALIASES = {
    'assisté': ['assist', 'assisté', 'assiste'],
    'libre': ['libre', 'crawl', 'freestyle', 'nage libre'],
    'papillon': ['papillon', 'pap', 'butterfly'],
    '4 nages': ['4 nages', 'quatre nages', '4nages', '4 styles'],
    'brasse': ['brasse', 'breaststroke'],
    'dos': ['dos', 'backstroke']
};

// "5" → 500 ms (dixièmes), "50" → 500 ms (centièmes)
function swimFracToMs(frac) {
    return frac.length === 1 ? +frac * 100 : +frac * 10;
}

// Parse un temps de natation depuis divers formats → millisecondes
function parseSwimmingTime(text) {
    if (!text) return { timeMs: 0, timeStr: '' };
    // Nettoyer espaces dans les temps comme "00: 45,00"
    text = text.replace(/:\s+/g, ':');

    var UNIT_S = '(?:s|sec|secs|secondes?)';
    var patterns = [
        // 1min25, 1 min 25, 1mn25, 1min 25s, 1min25,30, 1 min 25 sec, 1min (minutes écrites en toutes lettres)
        { r: new RegExp('(?<![\\d:.,])(\\d{1,2})\\s*(?:min|mn)\\b\\.?(?:\\s*(\\d{1,2})(?:\\s*(?:[,.]|' + UNIT_S + '\\b)\\s*(\\d{1,2}))?(?:\\s*' + UNIT_S + '\\b\\.?)?)?(?!\\d)', 'i'), fn: function(m) {
            var sec = m[2] ? +m[2] : 0;
            if (sec > 59) return null;
            return (+m[1]) * 60000 + sec * 1000 + (m[3] ? swimFracToMs(m[3]) : 0);
        }},
        // 1m25, 1m 25s, 1m25,30 (minute d'un seul chiffre : « 50m » reste une distance)
        { r: new RegExp('(?<![\\d:.,])(\\d)\\s?m\\s?(\\d{2})(?:\\s*(?:[,.]|s\\b)\\s*(\\d{1,2}))?(?:\\s*' + UNIT_S + '\\b)?(?![\\d:])', 'i'), fn: function(m) {
            if (+m[2] > 59) return null;
            return (+m[1]) * 60000 + (+m[2]) * 1000 + (m[3] ? swimFracToMs(m[3]) : 0);
        }},
        // 45s, 45 sec, 32,50 s, 32.5 secondes (secondes seules, avec l'unité)
        { r: new RegExp('(?<![\\d:.,\'’])(\\d{1,3})(?:\\s*[,.]\\s*(\\d{1,2}))?\\s*' + UNIT_S + '\\b', 'i'), fn: function(m) {
            return (+m[1]) * 1000 + (m[2] ? swimFracToMs(m[2]) : 0);
        }},
        // 0:00:35,493 ou 0:01:10,000 (H:MM:SS,ms)
        { r: /(\d{1,2}):(\d{1,2}):(\d{2})[,.](\d{1,3})/, fn: function(m) {
            var h = +m[1], min = +m[2], sec = +m[3], frac = m[4];
            var fracMs = frac.length === 3 ? +frac : frac.length === 2 ? +frac * 10 : +frac * 100;
            if (h === 0) return min * 60000 + sec * 1000 + fracMs;
            // h > 0 : probablement M:SS:cc (natation courte distance)
            return h * 60000 + min * 1000 + sec * 10;
        }},
        // 0:00:28 ou 0:01:16 ou 1:34:00 (H:MM:SS ou M:SS:cc)
        { r: /(\d{1,2}):(\d{1,2}):(\d{2})/, fn: function(m) {
            var a = +m[1], b = +m[2], c = +m[3];
            if (a === 0) return b * 60000 + c * 1000;
            // Si H:MM:SS donnerait > 5 min, c'est M:SS:cc
            var asHMS = a * 3600 + b * 60 + c;
            if (asHMS > 300) return a * 60000 + b * 1000 + c * 10;
            return asHMS * 1000;
        }},
        // 01:06,50 ou 00:52,40 ou 01:10.3 (MM:SS,cc)
        { r: /(\d{1,2}):(\d{2})[,.](\d{1,2})/, fn: function(m) {
            var min = +m[1], sec = +m[2], frac = m[3];
            var fracMs = frac.length === 1 ? +frac * 100 : +frac * 10;
            return min * 60000 + sec * 1000 + fracMs;
        }},
        // 0.50.00 ou 3.25.00 (M.SS.cc)
        { r: /(\d{1,2})\.(\d{2})\.(\d{2})/, fn: function(m) {
            return (+m[1]) * 60000 + (+m[2]) * 1000 + (+m[3]) * 10;
        }},
        // 1,24,11 (M,SS,cc)
        { r: /(\d{1,2}),(\d{2}),(\d{2})/, fn: function(m) {
            return (+m[1]) * 60000 + (+m[2]) * 1000 + (+m[3]) * 10;
        }},
        // 1'05"30 ou 1'05''30 (M'SS"cc, notation manuscrite)
        { r: /(\d{1,2})['’](\d{2})(?:"|''|’’|″)(\d{1,2})/, fn: function(m) {
            return (+m[1]) * 60000 + (+m[2]) * 1000 + swimFracToMs(m[3]);
        }},
        // 1'25 ou 1'25'' (M'SS sans centièmes)
        { r: /(?<!\d)(\d{1,2})['’](\d{2})(?!\d)(?:\s*(?:"|''|’’|″))?/, fn: function(m) {
            if (+m[2] > 59) return null;
            return (+m[1]) * 60000 + (+m[2]) * 1000;
        }},
        // 32"50 ou 32''50 (SS"cc)
        { r: /(\d{1,2})(?:"|''|’’|″)(\d{1,2})/, fn: function(m) {
            return (+m[1]) * 1000 + swimFracToMs(m[2]);
        }},
        // 45" ou 45'' (SS sans centièmes)
        { r: /(?<![\d'’])(\d{1,2})(?:"|''|’’|″)(?!\d)/, fn: function(m) {
            return (+m[1]) * 1000;
        }},
        // 0:45 ou 1:05 (M:SS sans centièmes)
        { r: /(?<![\d:])(\d{1,2}):(\d{2})(?![\d:.,])/, fn: function(m) {
            return (+m[1]) * 60000 + (+m[2]) * 1000;
        }},
        // 32.50, 32,50 ou 32.5 (SS.cc sans minutes, courant sur 25/50m)
        { r: /(?<![\d:.,'’"])(\d{1,2})[,.](\d{1,2})(?![\d:.,'’"])/, fn: function(m) {
            return (+m[1]) * 1000 + swimFracToMs(m[2]);
        }}
    ];

    for (var i = 0; i < patterns.length; i++) {
        var match = text.match(patterns[i].r);
        if (match) {
            var ms = patterns[i].fn(match);
            if (ms === null) continue; // « 1min75 » : pas un temps
            return { timeMs: ms, timeStr: match[0] };
        }
    }
    return { timeMs: 0, timeStr: '' };
}

/**
 * Temps resté collé dans un nom de nageur (« Thierry 1min25 », « Léa 0:45 », « Tom 32"50 ») :
 * le texte trouvé, ou '' si le nom n'en contient pas. Un simple numéro (« Équipe 1 »,
 * « Nageur 12 ») n'en est pas un. Sert à signaler les noms abîmés par une ligne mal lue.
 */
function swimmingNameTimeResidue(name) {
    if (!name) return '';
    var text = String(name).replace(/([a-zéèêàùç])(\d)/gi, '$1 $2');
    var t = parseSwimmingTime(text);
    if (t.timeStr) return t.timeStr.trim();
    // Temps mal écrit (« 1min75 ») : minutes et nombre qui suit, ensemble
    var m = text.match(/\d+\s*(?:min|mn)\b\.?(?:\s*\d+)?|\d+\s*(?:sec|secs|s)\b|\d+\s*['’"″](?:\s*\d+)?|\d{1,2}\s*[:.,]\s*\d{1,3}/i);
    return m ? m[0].trim() : '';
}
window.swimmingNameTimeResidue = swimmingNameTimeResidue;

// Occurrences de nages en mots entiers ({start, end, text}) ; à défaut, en
// sous-chaînes (tolérance historique pour les saisies collées)
var SWIMMING_STROKE_WORD_REGEX_G = new RegExp(
    '(^|[^A-Za-zÀ-ÿ])(' + SWIMMING_STROKE_PATTERN + ')(?=$|[^A-Za-zÀ-ÿ])', 'gi');
function findSwimmingStrokeSpans(text) {
    var spans = [], m;
    SWIMMING_STROKE_WORD_REGEX_G.lastIndex = 0;
    while ((m = SWIMMING_STROKE_WORD_REGEX_G.exec(text)) !== null) {
        var start = m.index + m[1].length;
        spans.push({ start: start, end: start + m[2].length, text: m[2] });
    }
    if (spans.length > 0) return spans;
    SWIMMING_STROKE_REGEX_G.lastIndex = 0;
    while ((m = SWIMMING_STROKE_REGEX_G.exec(text)) !== null) {
        spans.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
    }
    return spans;
}

function swimSpanGap(a, b) {
    if (a.end <= b.start) return b.start - a.end;
    if (b.end <= a.start) return a.start - b.end;
    return 0;
}

// Parse une entrée brute de natation → objet structuré
// Relais : « 4x400m », « 4 x 100 m », « 4×50m » → { key: '4x400', total: 1600, index, length }.
// Un relais n'est jamais confondu avec l'épreuve individuelle (« 400m ») : la distance
// retenue est la distance totale, et la clé du relais doit correspondre.
var RELAY_REGEX = /\b(\d{1,2})\s*[x×]\s*(\d{2,4})\s*(?:m[eè]tres?\b|m\b)?/i;
function parseRelay(text) {
    var m = RELAY_REGEX.exec(String(text || ''));
    if (!m) return null;
    var legs = parseInt(m[1], 10), leg = parseInt(m[2], 10);
    if (!(legs >= 2) || !leg) return null;
    return { key: legs + 'x' + leg, total: legs * leg, index: m.index, length: m[0].length };
}

// Libellé d'épreuve d'une entrée lue (« 4x400m », « 50m libre »)
function entryEventLabel(e) {
    return (e.relay || e.distance) + 'm' + (e.stroke ? ' ' + e.stroke : '');
}

function parseSwimmingEntry(rawName) {
    // Normaliser les séparateurs (points comme séparateurs de mots)
    var text = rawName
        .replace(/\.\s+/g, ' ')       // "Name. " → "Name "
        .replace(/\s+\.\s+/g, ' ')    // " . " → " "
        .replace(/\.([A-Za-zÀ-ÿ])/g, ' $1')  // ".Nom" → " Nom"
        .replace(/([a-zéèê])(\d)/gi, '$1 $2')  // "Brasse0:01" → "Brasse 0:01"
        .replace(/\s+/g, ' ')
        .trim();

    // Retirer le point final
    text = text.replace(/\.\s*$/, '').trim();

    // Traiter "(bord)" comme nage assistée
    if (/\(bord\)/i.test(text) && !/(brasse|dos|libre|assist)/i.test(text)) {
        text = text.replace(/\(bord\)/i, 'Assisté');
    }

    // Extraire la distance (n'importe quelle distance en mètres : 25, 50, 100, 200...),
    // ou un relais (« 4x400m » : distance totale 1600)
    var relayInfo = parseRelay(text);
    var distance, distSpan;
    if (relayInfo) {
        distance = relayInfo.total;
        distSpan = { start: relayInfo.index, end: relayInfo.index + relayInfo.length };
    } else {
        var distRegex = /\b(\d{2,4})\s*(?:m[eè]tres?|m)\b/i;
        var distMatch = distRegex.exec(text);
        if (!distMatch) return null;
        distance = parseInt(distMatch[1]);
        distSpan = { start: distMatch.index, end: distMatch.index + distMatch[0].length };
    }
    if (!distance || distance <= 0) return null;

    // Nage : la plus proche de la distance, pour qu'un nom comme « Dos Santos »
    // ou « Brassens » ne soit pas pris pour la nage. Facultative : sans nage,
    // l'épreuve est retrouvée par la distance seule (voir matchEntryToEvent).
    var strokeSpans = findSwimmingStrokeSpans(text);
    var chosen = strokeSpans.length === 0 ? null : strokeSpans.reduce(function(best, s) {
        return swimSpanGap(s, distSpan) < swimSpanGap(best, distSpan) ? s : best;
    });
    var stroke = chosen ? normalizeSwimmingStroke(chosen.text) : '';

    // Extraire le temps
    var timeResult = parseSwimmingTime(text);

    // Retirer la zone épreuve (distance + nage + répétitions collées comme
    // « 50m brasse brasse ») sans toucher aux mots du nom
    var removeSpans = chosen ? [distSpan, chosen] : [distSpan];
    var grew = true;
    while (grew) {
        grew = false;
        strokeSpans.forEach(function(s) {
            if (removeSpans.indexOf(s) !== -1) return;
            var touches = removeSpans.some(function(r) {
                var between = s.end <= r.start ? text.slice(s.end, r.start)
                    : (r.end <= s.start ? text.slice(r.end, s.start) : '');
                return /^[\s\-–—,;:|\/()]*$/.test(between);
            });
            if (touches) { removeSpans.push(s); grew = true; }
        });
    }
    var remaining = text;
    removeSpans.slice().sort(function(a, b) { return b.start - a.start; }).forEach(function(s) {
        remaining = remaining.slice(0, s.start) + ' ' + remaining.slice(s.end);
    });
    if (timeResult.timeStr) {
        remaining = remaining.replace(timeResult.timeStr, ' ');
    }
    remaining = remaining.replace(/\(bord\)/gi, ' ');
    remaining = remaining.replace(/\bLent\b/i, ' ');
    // Retirer résidus numériques orphelins (temps partiellement nettoyés)
    remaining = remaining.replace(/\b\d{1,2}:\s*\d{1,2}[,.:]\s*\d{1,3}\b/g, ' ');
    remaining = remaining.replace(/\b\d{1,2}[:.]\d{2}[:.]\d{2}\b/g, ' ');
    remaining = remaining.replace(/\b\d{1,2}:\d{2}\b/g, ' ');
    remaining = remaining.replace(/[.,]+\s*/g, ' ');
    // Séparateurs isolés (« Dupont Jean - 50m Libre - 0:32.50 »), pas les traits d'union
    remaining = remaining.replace(/(^|\s)[-–—|;\/:"'’″]+(?=\s|$)/g, ' ');
    remaining = remaining.replace(/\s+/g, ' ').trim();

    // Extraire le club depuis la liste connue (en tête ou en fin de nom)
    var clubSplit = splitKnownSwimmingClub(remaining);
    var club = clubSplit.club;
    var swimmerName = clubSplit.rest;

    // Nettoyer le nom du nageur
    swimmerName = swimmerName.replace(/^\s*[.,]\s*/, '').replace(/\s*[.,]\s*$/, '').trim();

    // Capitaliser proprement (gère Marie-Claire, D'Alembert)
    if (swimmerName) swimmerName = formatProperName(swimmerName);

    return {
        club: club,
        swimmerName: swimmerName,
        distance: distance,
        stroke: stroke,
        relay: relayInfo ? relayInfo.key : '',
        timeMs: timeResult.timeMs,
        rawName: rawName
    };
}
// Utilisée aussi par « Participants disponibles » (raison d'une ligne non placée)
window.parseSwimmingEntry = parseSwimmingEntry;

// Mots d'une épreuve en plus de sa distance : « 100m haies » → ['haies'],
// « 100m Benjamins » → ['benjamins'], « 100m » → [] (minuscules, sans accents)
var EVENT_NAME_STOPWORDS = ['de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'm', 'metre', 'metres', 'x', '×'];
function normalizeEventWord(w) {
    return String(w || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
function splitEventWords(text) {
    return String(text || '').split(/[\s,;:()\/.\-–—]+/).map(normalizeEventWord).filter(Boolean);
}
function eventQualifierWords(evt) {
    return splitEventWords(evt.name).filter(function(w) {
        return !/^\d/.test(w) && EVENT_NAME_STOPWORDS.indexOf(w) === -1;
    });
}
// Retirer du nom du participant les mots de l'épreuve (« Emma Roux Haies » → « Emma Roux »)
function stripEventWordsFromName(entry, evt) {
    var q = eventQualifierWords(evt);
    if (!entry.swimmerName || q.length === 0) return;
    entry.swimmerName = entry.swimmerName.split(/\s+/).filter(function(w) {
        return q.indexOf(normalizeEventWord(w)) === -1;
    }).join(' ').trim();
}

// Matcher une entrée parsée à une épreuve
function matchEntryToEvent(entry, events) {
    // Épreuve forcée (via "Épreuve par défaut" quand la donnée manque)
    if (entry._eventId != null) {
        for (var f = 0; f < events.length; f++) {
            if (events[f].id === entry._eventId) return events[f];
        }
    }
    // Ligne sans nage : la distance seule suffit si une seule épreuve l'a
    if (!entry.stroke) {
        var sameDistance = events.filter(function(evt) {
            var inf = deriveSwimmingEventInfo(evt);
            return inf && inf.distance === entry.distance && (inf.relay || '') === (entry.relay || '');
        });
        if (sameDistance.length <= 1) return sameDistance[0] || null;
        // Plusieurs épreuves à cette distance (athlétisme : « 100m » et « 100m haies »,
        // « 100m Benjamins » et « 100m Minimes ») : l'épreuve dont tous les mots sont
        // dans la ligne (la plus précise l'emporte), sinon la seule épreuve sans
        // précision. Natation : « 50m » sans nage entre 50m libre et 50m dos reste
        // ambigu (on ne devine pas).
        var words = splitEventWords(entry.rawName);
        var qualified = sameDistance.filter(function(evt) {
            var q = eventQualifierWords(evt);
            return q.length > 0 && q.every(function(w) { return words.indexOf(w) !== -1; });
        }).sort(function(a, b) { return eventQualifierWords(b).length - eventQualifierWords(a).length; });
        if (qualified.length > 0) {
            if (qualified.length > 1 && eventQualifierWords(qualified[0]).length === eventQualifierWords(qualified[1]).length) return null;
            stripEventWordsFromName(entry, qualified[0]);
            return qualified[0];
        }
        var plain = sameDistance.filter(function(evt) { return eventQualifierWords(evt).length === 0; });
        return plain.length === 1 ? plain[0] : null;
    }

    // Distance + nage lues dans le nom de l'épreuve (« 50m Nage Libre »,
    // « 50 NL », « Nage libre 50 »...)
    var legacyOnly = [];
    for (var k = 0; k < events.length; k++) {
        var info = deriveSwimmingEventInfo(events[k]);
        if (info && info.distance && info.stroke) {
            if (info.distance === entry.distance && info.stroke === entry.stroke
                && (info.relay || '') === (entry.relay || '')) return events[k];
        } else {
            legacyOnly.push(events[k]);
        }
    }
    // Repli historique (recherche de sous-chaînes) pour les noms non déchiffrables
    var aliases = SWIMMING_STROKE_ALIASES[entry.stroke] || [entry.stroke];
    events = legacyOnly;
    for (var i = 0; i < events.length; i++) {
        if ((((deriveSwimmingEventInfo(events[i]) || {}).relay) || '') !== (entry.relay || '')) continue;
        var evtName = events[i].name.toLowerCase().replace(/\s+/g, ' ');
        var hasDistance = evtName.indexOf(entry.distance + 'm') !== -1 || evtName.indexOf(entry.distance + ' m') !== -1;
        if (!hasDistance) continue;

        // Vérifier la nage (tolérant : accepte les alias/synonymes)
        var strokeOk = aliases.some(function(a) { return evtName.indexOf(a) !== -1; });
        if (strokeOk) {
            return events[i];
        }
    }
    return null;
}

// Formater ms en texte lisible pour l'aperçu
function formatSwimmingTimePreview(ms) {
    if (!ms || ms <= 0) return 'Pas de temps';
    var totalSec = ms / 1000;
    var min = Math.floor(totalSec / 60);
    var sec = totalSec % 60;
    if (min > 0) {
        return min + ':' + (sec < 10 ? '0' : '') + sec.toFixed(2);
    }
    return sec.toFixed(2) + 's';
}

// Fonction principale : générer les séries natation depuis les joueurs d'une journée source.
// preParsed (optionnel) : tableau d'entrées déjà parsées (mode colonnes via la modale).
window.generateSwimmingSeries = function(dayNumber, sourceDayNumber, lanesPerSerie, preParsed, preErrors) {
    lanesPerSerie = lanesPerSerie || 5;

    var dayData = championship.days[dayNumber];
    if (!dayData || dayData.dayType !== 'chrono' || !dayData.chronoData) {
        showNotification('La journée ' + dayNumber + ' n\'est pas en mode chrono', 'error');
        return null;
    }

    // Récupérer les joueurs source
    var srcDay = championship.days[sourceDayNumber];
    if (!srcDay) {
        showNotification('Journée source ' + sourceDayNumber + ' introuvable', 'error');
        return null;
    }

    // Parser toutes les entrées (ou réutiliser celles déjà parsées par la modale)
    var parsed = [];
    var errors = Array.isArray(preErrors) ? preErrors : [];
    if (Array.isArray(preParsed)) {
        parsed = preParsed;
    } else {
        var sourceLines = getSwimmingSourceLines(sourceDayNumber);
        if (sourceLines.length === 0) {
            showNotification('Aucun nageur dans la journée ' + sourceDayNumber, 'error');
            return null;
        }

        // Club et catégorie saisis à part (tableau « Ajouter des participants ») : repris
        // quand la ligne elle-même n'en donne pas
        var sourceInfo = getSwimmingSourceInfo(sourceDayNumber);
        sourceLines.forEach(function(name) {
            var entry = parseSwimmingEntry(name);
            if (entry) {
                var info = sourceInfo[name];
                if (info) {
                    if (!entry.club && info.club) entry.club = info.club;
                    if (info.category) entry.category = info.category;
                }
                parsed.push(entry);
            } else {
                errors.push(name);
            }
        });
    }

    if (parsed.length === 0) {
        showNotification('Aucune entrée n\'a pu être parsée', 'error');
        return null;
    }

    // Une régénération relit les lignes d'origine : y reporter les corrections faites
    // depuis la génération précédente (✏️, Harmoniser les noms / les clubs)
    applySwimmingCorrections(dayData.chronoData, parsed);

    // Grouper par épreuve
    var events = dayData.chronoData.events;
    var eventGroups = {};
    events.forEach(function(evt) { eventGroups[evt.id] = []; });

    var unmatched = [];
    parsed.forEach(function(entry) {
        var evt = matchEntryToEvent(entry, events);
        if (evt) {
            eventGroups[evt.id].push(entry);
        } else {
            unmatched.push(entry);
        }
    });

    // Rien ne correspond à aucune épreuve : ne rien toucher (les séries et
    // participants existants seraient sinon effacés pour rien)
    if (unmatched.length === parsed.length) {
        showNotification('Aucun nageur ne correspond à une épreuve de la journée ' + dayNumber, 'error');
        return { parsed: parsed, errors: errors, unmatched: unmatched, totalSeries: 0 };
    }

    // Participants à remplacer : ceux d'un import précédent (présents dans les
    // séries d'épreuves qu'on régénère) et les lignes brutes qu'on vient de parser
    // (quand la source est la journée Courses elle-même).
    var replacedIds = {};
    events.forEach(function(evt) {
        (evt.series || []).forEach(function(s) {
            (s.participants || []).forEach(function(p) { replacedIds[p.id] = true; });
        });
    });
    var parsedRaw = {};
    parsed.forEach(function(e) {
        if (e.rawName && unmatched.indexOf(e) === -1) parsedRaw[e.rawName] = true;
    });
    var keptParticipants = (dayData.chronoData.participants || []).filter(function(p) {
        return p && !p.swimImport && !replacedIds[p.id] && !parsedRaw[p.name];
    });

    // Ordres de couloirs (le plus rapide au milieu) — constante partagée
    var laneOrder = getSwimmingLaneOrder(lanesPerSerie);

    // Créer les séries pour chaque épreuve
    var nextSerieId = dayData.chronoData.nextSerieId || 1;
    var nextParticipantId = dayData.chronoData.nextParticipantId || 1;
    var allParticipants = [];
    var totalSeries = 0;

    // UN dossard par nageur dans la journée, quel que soit son nombre de nages : le
    // nageur est reconnu par nom + club (sans casse ni accents). Avant, chaque
    // inscription recevait un dossard (Alice #4 au 50m libre, #17 au 50m brasse).
    // Ordre de priorité : dossard d'un participant conservé (ajouté à la main), puis
    // celui qu'il avait à la génération précédente (une régénération ne renumérote
    // pas), puis un nouveau numéro après le plus grand déjà pris.
    var swimmerKey = function(name, club) {
        var norm = function(v) {
            return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
        };
        var n = norm(name);
        return n ? n + '|' + norm(club) : '';
    };
    var bibOfKey = {};
    var takenBibs = {};
    keptParticipants.forEach(function(p) {
        if (typeof p.bib !== 'number') return;
        takenBibs[p.bib] = true;
        var key = swimmerKey(p.name, p.club);
        if (key && !bibOfKey[key]) bibOfKey[key] = p.bib;
    });
    var previousBibOfKey = {};
    (dayData.chronoData.participants || [])
        .filter(function(p) { return p && p.swimImport && typeof p.bib === 'number'; })
        .sort(function(a, b) { return a.bib - b.bib; })
        .forEach(function(p) {
            var key = swimmerKey(p.name, p.club);
            if (key && !previousBibOfKey[key]) previousBibOfKey[key] = p.bib;
        });
    // 1re passe : nageurs nommés qui retrouvent leur ancien dossard (s'il est libre)
    events.forEach(function(evt) {
        (eventGroups[evt.id] || []).forEach(function(entry) {
            var key = swimmerKey(entry.swimmerName, entry.club);
            var prev = key && !bibOfKey[key] ? previousBibOfKey[key] : null;
            if (prev && !takenBibs[prev]) {
                bibOfKey[key] = prev;
                takenBibs[prev] = true;
            }
        });
    });
    var bibCounter = 1;
    Object.keys(takenBibs).forEach(function(b) { if (Number(b) >= bibCounter) bibCounter = Number(b) + 1; });
    // Dossard d'une inscription ; usedInEvent évite qu'un nageur inscrit deux fois à
    // la même épreuve partage un dossard dans une série (le moteur de course
    // identifie les nageurs par dossard)
    var bibForEntry = function(entry, usedInEvent) {
        var key = swimmerKey(entry.swimmerName, entry.club);
        var bib = key ? bibOfKey[key] : null;
        if (!bib || usedInEvent[bib]) {
            bib = bibCounter++;
            if (key && !bibOfKey[key]) bibOfKey[key] = bib;
        }
        usedInEvent[bib] = true;
        return bib;
    };

    events.forEach(function(evt) {
        var entries = eventGroups[evt.id];
        // Réinitialiser les séries de TOUTES les épreuves ciblées (même vides),
        // pour ne pas laisser d'anciennes séries traîner lors d'une régénération.
        // Les séries ajoutées via ➕ Série (rangées « à plat » avec leur eventId) sont
        // remplacées elles aussi, comme l'annonce la confirmation.
        dayData.chronoData.series = (dayData.chronoData.series || []).filter(function(s) { return s.eventId !== evt.id; });
        if (!entries || entries.length === 0) {
            evt.series = [];
            return;
        }

        // Trier : avec temps d'abord (ASC), puis sans temps
        var withTime = entries.filter(function(e) { return e.timeMs > 0; })
            .sort(function(a, b) { return a.timeMs - b.timeMs; });
        var withoutTime = entries.filter(function(e) { return e.timeMs <= 0; });
        var sorted = withTime.concat(withoutTime);

        // Activer le mode couloir sur l'épreuve et réinitialiser les séries
        evt.laneMode = true;
        evt.series = [];
        // Une épreuve créée via « 🎯 Épreuve » n'a qu'un nom (« 50m brasse ») :
        // en déduire la distance, sinon la série vaut 0 m et la course retombe
        // sur un repli à 1000 m (« 1,00 km » par nageur sur un 50 m).
        var evtInfo = deriveSwimmingEventInfo(evt);
        var serieDistance = evt.distance || (evtInfo && evtInfo.distance) || 0;
        // Natation si l'épreuve ou ses lignes donnent une nage ; sinon course
        // (athlétisme : « 200m », « 100m haies »), toujours en mode couloirs
        var serieSport = evt.sportType || ((evtInfo && evtInfo.stroke) || entries.some(function(e) { return e.stroke; })
            ? 'swimming' : 'running');

        var usedInEvent = {};

        // Créer les séries
        for (var i = 0; i < sorted.length; i += lanesPerSerie) {
            var batch = sorted.slice(i, i + lanesPerSerie);
            var serieNum = Math.floor(i / lanesPerSerie) + 1;

            var participants = batch.map(function(entry, idx) {
                var pid = nextParticipantId++;
                var bib = bibForEntry(entry, usedInEvent);
                var lane = idx < laneOrder.length ? laneOrder[idx] : (idx + 1);
                // Nom de repli si la donnée est absente (listes sans noms)
                var displayName = (entry.swimmerName && entry.swimmerName.trim())
                    ? entry.swimmerName : ('Nageur ' + bib);

                // Ajouter à la liste globale
                allParticipants.push({
                    id: pid,
                    name: displayName,
                    bib: bib,
                    club: entry.club,
                    category: entry.category || '',
                    totalTime: null,
                    laps: 0,
                    swimImport: true,
                    swimRaw: entry.rawName || '',
                    // Pour la ligne d'infos de « Participants disponibles »
                    swimEventId: evt.id,
                    seedTimeMs: entry.timeMs > 0 ? entry.timeMs : 0
                });

                return {
                    id: pid,
                    bib: bib,
                    name: displayName,
                    category: entry.category || '',
                    club: entry.club,
                    laps: [],
                    status: 'ready',
                    totalTime: 0,
                    totalDistance: 0,
                    bestLap: null,
                    finishTime: null,
                    lastLapStartTime: 0,
                    laneNumber: lane
                };
            });

            evt.series.push({
                id: nextSerieId++,
                name: 'Série ' + serieNum,
                eventId: evt.id,
                sportType: serieSport,
                distance: serieDistance,
                raceType: evt.raceType || 'individual',
                relayDuration: null,
                participants: participants,
                status: 'pending',
                startTime: null,
                isRunning: false,
                timerInterval: null,
                currentTime: 0,
                laneMode: true
            });
            totalSeries++;
        }
    });

    dayData.chronoData.participants = keptParticipants.concat(allParticipants);
    dayData.chronoData.nextSerieId = nextSerieId;
    dayData.chronoData.nextParticipantId = nextParticipantId;

    saveToLocalStorage();

    var msg = '🏁 Séries automatiques : ' + (parsed.length - unmatched.length) + ' participants → ' + totalSeries + ' séries';
    if (errors.length > 0) msg += ' (' + errors.length + ' non parsés)';
    if (unmatched.length > 0) msg += ' (' + unmatched.length + ' sans épreuve)';
    showNotification(msg, errors.length || unmatched.length ? 'warning' : 'success');

    console.log('Séries automatiques terminées:', {
        parsed: parsed.length,
        errors: errors,
        unmatched: unmatched,
        totalSeries: totalSeries
    });

    return { parsed: parsed, errors: errors, unmatched: unmatched, totalSeries: totalSeries };
};

// Modale d'import natation avec aperçu
window.showSwimmingImportModal = function(dayNumber) {
    // Sources : lignes brutes (nom + épreuve + temps) d'une journée Matchs
    // (joueurs) ou d'une journée Courses (participants disponibles)
    var sourceDays = [];
    // Destinations : journées chrono avec des épreuves
    var chronoDays = [];
    for (var d in championship.days) {
        if (championship.days.hasOwnProperty(d)) {
            var dd = championship.days[d];
            var srcLines = getSwimmingSourceLines(d);
            if (srcLines.length > 0) {
                sourceDays.push({
                    day: d, count: srcLines.length, chrono: dd.dayType === 'chrono',
                    readable: srcLines.filter(function(l) { return parseSwimmingEntry(l); }).length
                });
            }
            if (dd.dayType === 'chrono' && dd.chronoData && dd.chronoData.events && dd.chronoData.events.length > 0) {
                chronoDays.push({ day: d, events: dd.chronoData.events });
            }
        }
    }

    // Destination : la journée ouverte (bouton d'une journée Courses). Sans épreuve, on le
    // dit plutôt que de générer dans une autre journée, dont les séries seraient
    // remplacées. Depuis une journée Matchs (bouton de sa barre d'outils) : la première
    // journée Courses qui a des épreuves.
    var currentDay = championship.days[dayNumber];
    var currentIsChrono = !!(currentDay && currentDay.dayType === 'chrono');
    var currentHasEvents = chronoDays.some(function(cd) { return String(cd.day) === String(dayNumber); });

    // Ces cas bloquent l'ouverture de la modale : alert() plutôt qu'un
    // toast éphémère, sinon le clic semble ne rien faire
    if (currentIsChrono && !currentHasEvents) {
        alert('🏁 Séries automatiques\n\nCréez d\'abord une épreuve dans la Journée ' + dayNumber
            + ' avec le bouton « 🎯 Épreuve » (ex : « 50m Nage Libre », « 100m Dos », « 200m »).');
        return;
    }
    if (chronoDays.length === 0) {
        alert('🏁 Séries automatiques\n\nCréez d\'abord une épreuve avec le bouton « 🎯 Épreuve » '
            + '(ex : « 50m Nage Libre », « 100m Dos », « 200m »).');
        return;
    }
    if (sourceDays.length === 0) {
        alert('🏁 Séries automatiques\n\nAucune liste de participants trouvée.\n\n'
            + 'Ajoutez les participants dans « Participants disponibles », une ligne par personne '
            + 'avec son épreuve et son temps, par ex :\n'
            + '   Jean Dupont 50m libre 0:32.50\n'
            + '   Marie Leroy 200m 25.40\n\n'
            + '(Une journée « Matchs » contenant la liste fonctionne aussi.)');
        return;
    }

    var targetDay = currentIsChrono ? parseInt(dayNumber) : parseInt(chronoDays[0].day);
    // Source : la liste de la journée ouverte si elle en a une (au moins une ligne
    // comprise) ; sinon la plus lisible des autres journées (ex. une journée Matchs),
    // en le signalant
    function isOpenDayList(sd) { return String(sd.day) === String(dayNumber) && sd.readable > 0; }
    sourceDays.sort(function(a, b) {
        return (isOpenDayList(b) - isOpenDayList(a))
            || (b.readable - a.readable)
            || ((String(b.day) === String(dayNumber)) - (String(a.day) === String(dayNumber)));
    });
    var sourceHintHtml = String(sourceDays[0].day) === String(dayNumber) ? ''
        : '<div id="swimSourceHint" style="margin-top: 5px; font-size: 12px; color: #9a6700;">ℹ️ La Journée ' + dayNumber
            + ' n\'a pas de liste de participants reconnue : liste prise par défaut dans la Journée ' + sourceDays[0].day + '.</div>';

    var events = championship.days[targetDay].chronoData.events;
    // Stocker le targetDay pour l'utiliser dans les callbacks
    dayNumber = targetDay;

    var modal = document.createElement('div');
    modal.id = 'swimmingImportModal';
    modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; justify-content: center; align-items: center; z-index: 10000;';

    var sourceDayOptions = sourceDays.map(function(sd) {
        return '<option value="' + sd.day + '">Journée ' + sd.day + (sd.chrono ? ' – participants' : '') + ' (' + sd.count + ' entrées)</option>';
    }).join('');

    var chronoDayOptions = chronoDays.map(function(cd) {
        return '<option value="' + cd.day + '"' + (parseInt(cd.day) === targetDay ? ' selected' : '') + '>Journée ' + cd.day + ' (' + cd.events.length + ' épreuves)</option>';
    }).join('');

    var eventsListHtml = events.map(function(e) {
        return '<span style="display:inline-block;padding:3px 8px;margin:2px;background:#e8f4f8;border-radius:4px;font-size:11px;">' + e.name + '</span>';
    }).join('');

    var defaultEventOptions = '<option value="">(déduire des données)</option>' + events.map(function(e) {
        return '<option value="' + e.id + '">' + e.name + '</option>';
    }).join('');

    modal.innerHTML = '\
        <div style="background: white; padding: 20px; border-radius: 8px; max-width: 600px; width: 95%; max-height: 85vh; overflow-y: auto;">\
            <h3 style="margin: 0 0 15px 0; color: #057e68; font-size: 16px;">🏁 Séries automatiques → par couloirs, au temps d\'engagement</h3>\
            <div id="swimExistingWarning" style="display: none; margin-bottom: 12px; padding: 10px; background: #fff3cd; border: 1px solid #ffe08a; border-radius: 6px; font-size: 13px; color: #7a5b00;"></div>\
            <div style="margin-bottom: 12px;">\
                <label style="display: block; margin-bottom: 5px; font-size: 13px; color: #555; font-weight: 600;">Journée source (avec noms bruts) :</label>\
                <select id="swimSourceDay" onchange="renderSwimmingColumnMapping()" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; font-size: 13px;">' + sourceDayOptions + '</select>' + sourceHintHtml + '\
            </div>\
            <div style="margin-bottom: 12px;">\
                <label style="display: block; margin-bottom: 5px; font-size: 13px; color: #555; font-weight: 600;">Journée destination (chrono avec épreuves) :</label>\
                <select id="swimTargetDay" onchange="updateSwimmingEventsPreview()" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; font-size: 13px;">' + chronoDayOptions + '</select>\
            </div>\
            <div style="margin-bottom: 12px;">\
                <label style="display: block; margin-bottom: 5px; font-size: 13px; color: #555; font-weight: 600;">Participants par série (couloirs) :</label>\
                <select id="swimLanesPerSerie" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; font-size: 13px;">\
                    <option value="3">3 couloirs</option>\
                    <option value="4">4 couloirs</option>\
                    <option value="5" selected>5 couloirs</option>\
                    <option value="6">6 couloirs</option>\
                    <option value="7">7 couloirs</option>\
                    <option value="8">8 couloirs</option>\
                    <option value="9">9 couloirs</option>\
                    <option value="10">10 couloirs</option>\
                </select>\
            </div>\
            <div style="margin-bottom: 12px;">\
                <label style="display: block; margin-bottom: 5px; font-size: 13px; color: #555; font-weight: 600;">Épreuve par défaut <span style="font-weight:400;color:#626262;">(si distance/nage absentes des données)</span> :</label>\
                <select id="swimDefaultEvent" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; font-size: 13px;">' + defaultEventOptions + '</select>\
            </div>\
            <div style="margin-bottom: 12px; padding: 10px; background: #f0fbf9; border: 1px solid #cdeae4; border-radius: 6px;">\
                <label style="display: block; margin-bottom: 5px; font-size: 13px; color: #057e68; font-weight: 600;">📋 Séparateur de colonnes (façon Excel) :</label>\
                <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">\
                    <select id="swimSeparator" onchange="renderSwimmingColumnMapping()" style="flex:1; min-width:180px; padding: 8px; border: 1px solid #ddd; border-radius: 4px; font-size: 13px;">\
                        <option value="auto" selected>Automatique (ligne entière, détection intelligente)</option>\
                        <option value="tab">Tabulation</option>\
                        <option value=";">Point-virgule ( ; )</option>\
                        <option value=",">Virgule ( , )</option>\
                        <option value="-">Tiret ( - )</option>\
                        <option value="|">Barre verticale ( | )</option>\
                        <option value="space">Espace</option>\
                        <option value="custom">Personnalisé…</option>\
                    </select>\
                    <input type="text" id="swimSeparatorCustom" oninput="renderSwimmingColumnMapping()" placeholder="séparateur" maxlength="3" style="display:none; width:90px; padding: 8px; border: 1px solid #ddd; border-radius: 4px; font-size: 13px;">\
                </div>\
                <div id="swimColumnMapping" style="display:none; margin-top:10px;"></div>\
            </div>\
            <div style="margin-bottom: 12px;">\
                <label style="display: block; margin-bottom: 5px; font-size: 13px; color: #555; font-weight: 600;">Épreuves cibles (<span id="swimEventsDayLabel">J' + dayNumber + '</span>) :</label>\
                <div id="swimEventsPreview">' + eventsListHtml + '</div>\
            </div>\
            <div id="swimPreviewContainer" style="margin-bottom: 12px; display: none;">\
                <label style="display: block; margin-bottom: 5px; font-size: 13px; color: #555; font-weight: 600;">Aperçu :</label>\
                <div id="swimPreviewContent" style="max-height: 300px; overflow-y: auto; border: 1px solid #e0e0e0; border-radius: 4px; padding: 10px; font-size: 12px; background: #fafafa;"></div>\
            </div>\
            <div style="display: flex; gap: 10px; justify-content: flex-end; position: sticky; bottom: 0; background: white; padding-top: 10px;">\
                <button onclick="document.getElementById(\'swimmingImportModal\').remove()" style="padding: 8px 15px; border: 1px solid #ddd; background: #f5f5f5; border-radius: 4px; cursor: pointer; font-size: 13px;">Annuler</button>\
                <button onclick="previewSwimmingImport(' + dayNumber + ')" style="padding: 8px 15px; border: none; background: #09679e; color: white; border-radius: 4px; cursor: pointer; font-size: 13px;">👁️ Aperçu</button>\
                <button onclick="confirmSwimmingImport(' + dayNumber + ')" style="padding: 8px 15px; border: none; background: #057e68; color: white; border-radius: 4px; cursor: pointer; font-size: 13px; font-weight: 600;">🏁 Générer les séries</button>\
            </div>\
        </div>';

    document.body.appendChild(modal);
    renderSwimmingExistingWarning(targetDay);
};

// Régénérer les séries natation REMPLACE toutes les séries des épreuves de la journée,
// y compris celles déjà nagées. Texte d'avertissement ('' si aucune série n'existe).
function existingSwimmingSeriesWarning(dayNumber) {
    var dd = championship.days[dayNumber];
    var cd = dd && dd.chronoData;
    if (!cd) return '';
    var total = 0, swum = 0;
    (cd.events || []).forEach(function(evt) {
        var list = typeof getEventSeries === 'function' ? getEventSeries(cd, evt) : (evt.series || []);
        list.forEach(function(s) {
            total++;
            var started = s.status === 'completed' || (s.results && s.results.length > 0)
                || (s.participants || []).some(function(p) { return p.status === 'finished' || (p.laps && p.laps.length > 0); });
            if (started) swum++;
        });
    });
    if (total === 0) return '';
    return '⚠️ ' + total + (total > 1 ? ' séries existantes seront remplacées' : ' série existante sera remplacée')
        + (swum > 0 ? ', dont ' + swum + ' déjà disputée' + (swum > 1 ? 's' : '') + ' : leurs temps seront perdus' : '') + '.\n'
        + 'Pour ajouter une série sur place, utilisez « ➕ Série » dans l\'épreuve.';
}

function renderSwimmingExistingWarning(dayNumber) {
    var el = document.getElementById('swimExistingWarning');
    if (!el) return;
    var warning = existingSwimmingSeriesWarning(dayNumber);
    el.style.display = warning ? 'block' : 'none';
    el.innerHTML = warning.replace(/\n/g, '<br>');
}

// Rafraîchir la liste des épreuves cibles quand la journée destination change
window.updateSwimmingEventsPreview = function() {
    var sel = document.getElementById('swimTargetDay');
    var previewDiv = document.getElementById('swimEventsPreview');
    var dayLabel = document.getElementById('swimEventsDayLabel');
    if (!sel || !previewDiv) return;

    var targetDay = parseInt(sel.value);
    var dd = championship.days[targetDay];
    var events = (dd && dd.chronoData && dd.chronoData.events) ? dd.chronoData.events : [];

    if (dayLabel) dayLabel.textContent = 'J' + targetDay;
    renderSwimmingExistingWarning(targetDay);
    previewDiv.innerHTML = events.length > 0
        ? events.map(function(e) {
            return '<span style="display:inline-block;padding:3px 8px;margin:2px;background:#e8f4f8;border-radius:4px;font-size:11px;">' + e.name + '</span>';
        }).join('')
        : '<span style="font-size:11px;color:#d03427;">Aucune épreuve configurée sur cette journée</span>';

    // Repeupler le sélecteur d'épreuve par défaut (en conservant le choix si possible)
    var defSel = document.getElementById('swimDefaultEvent');
    if (defSel) {
        var prev = defSel.value;
        defSel.innerHTML = '<option value="">(déduire des données)</option>' + events.map(function(e) {
            return '<option value="' + e.id + '">' + e.name + '</option>';
        }).join('');
        if (events.some(function(e) { return String(e.id) === prev; })) defSel.value = prev;
    }

    // Masquer un ancien aperçu devenu obsolète (il pointait sur l'autre journée)
    var previewContainer = document.getElementById('swimPreviewContainer');
    if (previewContainer) previewContainer.style.display = 'none';
};

// --- Import "façon Excel" : séparateur + mapping de colonnes -----------------

// Caractère séparateur choisi, ou null pour le mode "ligne entière" (parser auto)
function getSwimmingSeparatorChar() {
    var sel = document.getElementById('swimSeparator');
    if (!sel) return null;
    var v = sel.value;
    if (v === 'auto') return null;
    if (v === 'tab') return '\t';
    if (v === 'space') return ' ';
    if (v === 'custom') {
        var c = document.getElementById('swimSeparatorCustom');
        return (c && c.value) ? c.value : null;
    }
    return v; // ';', ',', '-', '|'
}

// Découper une ligne en colonnes selon le séparateur
function splitSwimmingLine(line, sep) {
    if (sep === ' ') {
        return line.trim().split(/\s+/).map(function(s) { return s.trim(); }).filter(Boolean);
    }
    return String(line).split(sep).map(function(s) { return s.trim(); });
}

// Récupérer les lignes brutes de la journée source
// Club / catégorie de chaque ligne source d'une journée Courses (champs de la fiche),
// pour compléter ce que la ligne elle-même ne dit pas
/**
 * Corrections faites sur les fiches générées par « 🏁 Séries automatiques » (nom,
 * club, catégorie modifiés par ✏️, « Harmoniser les noms » ou « Harmoniser les
 * clubs ») : chaque fiche garde sa ligne d'origine (swimRaw), que la régénération
 * relit. Les entrées relues de ces lignes reprennent donc la valeur actuelle de la
 * fiche, sinon la régénération remettait l'ancien nom et effaçait le club.
 * Retourne le nombre d'entrées modifiées.
 */
function applySwimmingCorrections(chronoData, entries) {
    var byRaw = {};
    ((chronoData && chronoData.participants) || []).forEach(function(p) {
        if (p && p.swimImport && p.swimRaw && !byRaw[p.swimRaw]) byRaw[p.swimRaw] = p;
    });
    var changed = 0;
    (entries || []).forEach(function(entry) {
        var p = entry && entry.rawName ? byRaw[entry.rawName] : null;
        if (!p) return;
        var before = [entry.swimmerName, entry.club, entry.category].join('|');
        // « Nageur 12 » : nom de repli d'une ligne sans nom, pas une correction ;
        // « Thierry 1min25 » : temps mal lu par une version précédente, la nouvelle lecture
        // (nom sans temps) l'emporte
        var damaged = swimmingNameTimeResidue(p.name) && !swimmingNameTimeResidue(entry.swimmerName);
        if (p.name && !/^Nageur \d+$/.test(p.name) && !damaged) entry.swimmerName = p.name;
        entry.club = p.club || '';
        entry.category = p.category || '';
        if ([entry.swimmerName, entry.club, entry.category].join('|') !== before) changed++;
    });
    return changed;
}
window.applySwimmingCorrections = applySwimmingCorrections;

function getSwimmingSourceInfo(sourceDayNumber) {
    var info = {};
    var srcDay = championship.days[sourceDayNumber];
    if (!srcDay || srcDay.dayType !== 'chrono') return info;
    ((srcDay.chronoData && srcDay.chronoData.participants) || []).forEach(function(p) {
        if (!p || p.swimImport || !p.name || info[p.name]) return;
        if (p.club || p.category) info[p.name] = { club: p.club || '', category: p.category || '' };
    });
    return info;
}

function getSwimmingSourceLines(sourceDayNumber) {
    var lines = [];
    var srcDay = championship.days[sourceDayNumber];
    if (!srcDay) return lines;
    if (srcDay.dayType === 'chrono') {
        // Journée Courses : les lignes brutes sont les "Participants disponibles" ;
        // un nageur issu d'un import précédent garde sa ligne d'origine (réimport)
        var parts = (srcDay.chronoData && srcDay.chronoData.participants) || [];
        var seen = {};
        parts.forEach(function(p) {
            var line = p && (p.swimImport ? p.swimRaw : p.name);
            if (line && !seen[line]) { seen[line] = true; lines.push(line); }
        });
        return lines;
    }
    var numDiv = championship.config && championship.config.numberOfDivisions ? championship.config.numberOfDivisions : 3;
    for (var div = 1; div <= numDiv; div++) {
        if (srcDay.players && srcDay.players[div]) {
            srcDay.players[div].forEach(function(p) {
                var name = typeof p === 'string' ? p : (p && p.name);
                if (name) lines.push(name);
            });
        }
    }
    return lines;
}

// Vrai si la valeur commence par un club connu
function looksLikeKnownClub(v) {
    if (!v) return false;
    for (var i = 0; i < KNOWN_SWIMMING_CLUBS.length; i++) {
        var escaped = KNOWN_SWIMMING_CLUBS[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp('^' + escaped, 'i').test(v)) return true;
    }
    return false;
}

// Deviner le rôle d'une colonne à partir d'échantillons de valeurs
function guessSwimmingColumnRole(samples, colIndex) {
    var timeHits = 0, eventHits = 0, strokeHits = 0, distHits = 0, clubHits = 0, n = 0;
    var distRe = /\b\d{2,4}\s*(?:m[eè]tres?|m)\b/i;
    var distOnlyRe = /^\d{2,4}\s*(?:m[eè]tres?|m)?$/i; // colonne distance "nue" : 50, 100, 50m...
    samples.forEach(function(v) {
        if (!v) return;
        n++;
        if (parseSwimmingTime(v).timeMs > 0) timeHits++;
        var hasStroke = SWIMMING_STROKE_REGEX.test(v);
        var hasDist = distRe.test(v) || distOnlyRe.test(v);
        if (hasStroke && distRe.test(v)) eventHits++;
        else if (hasStroke) strokeHits++;
        else if (hasDist) distHits++;
        if (looksLikeKnownClub(v)) clubHits++;
    });
    if (n === 0) return 'ignore';
    if (timeHits / n > 0.5) return 'time';
    if (eventHits / n > 0.4) return 'event';
    if (strokeHits / n > 0.5) return 'stroke';
    if (distHits / n > 0.5) return 'distance';
    if (clubHits / n > 0.4) return 'club';
    if (colIndex === 0) return 'club';
    return 'name';
}

var SWIMMING_COLUMN_ROLES = [
    ['ignore', '— (ignorer)'],
    ['club', 'Club'],
    ['name', 'Nom'],
    ['event', 'Épreuve (distance + nage)'],
    ['distance', 'Distance'],
    ['stroke', 'Nage'],
    ['time', 'Temps']
];

function escapeSwimHtml(s) {
    return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Construire/rafraîchir le tableau de mapping des colonnes
window.renderSwimmingColumnMapping = function() {
    var sel = document.getElementById('swimSeparator');
    var customInput = document.getElementById('swimSeparatorCustom');
    var container = document.getElementById('swimColumnMapping');
    if (customInput) customInput.style.display = (sel && sel.value === 'custom') ? 'inline-block' : 'none';
    if (!container) return;

    var sepChar = getSwimmingSeparatorChar();
    if (sepChar === null) {
        container.style.display = 'none';
        container.innerHTML = '';
        return;
    }
    container.style.display = 'block';

    var srcSel = document.getElementById('swimSourceDay');
    var lines = srcSel ? getSwimmingSourceLines(parseInt(srcSel.value)) : [];
    if (lines.length === 0) {
        container.innerHTML = '<span style="font-size:11px;color:#d03427;">Aucune ligne dans la journée source</span>';
        return;
    }

    var rows = lines.map(function(l) { return splitSwimmingLine(l, sepChar); });
    var maxCols = rows.reduce(function(m, r) { return Math.max(m, r.length); }, 0);

    if (maxCols <= 1) {
        container.innerHTML = '<span style="font-size:11px;color:#9c5003;">⚠️ Ce séparateur ne découpe rien (une seule colonne). Vérifie le séparateur ou repasse en « Automatique ».</span>';
        return;
    }

    // Préserver les choix déjà faits par l'utilisateur
    var existing = {};
    for (var c = 0; c < maxCols; c++) {
        var s = document.getElementById('swimColRole' + c);
        if (s) existing[c] = s.value;
    }

    var html = '<div style="font-size:11px;color:#555;margin-bottom:6px;">Associe chaque colonne (« Nom » peut être coché sur plusieurs colonnes) :</div>';
    html += '<div style="overflow-x:auto;"><table style="border-collapse:collapse;font-size:11px;min-width:100%;">';
    // Ligne des sélecteurs de rôle
    html += '<tr>';
    for (var col = 0; col < maxCols; col++) {
        var samples = rows.slice(0, 12).map(function(r) { return r[col] || ''; });
        var role = existing[col] || guessSwimmingColumnRole(samples, col);
        var opts = SWIMMING_COLUMN_ROLES.map(function(o) {
            return '<option value="' + o[0] + '"' + (o[0] === role ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('');
        html += '<th style="border:1px solid #cdeae4;padding:3px;background:#e8f4f8;">' +
            '<select id="swimColRole' + col + '" style="font-size:11px;padding:2px;border:1px solid #ddd;border-radius:3px;">' + opts + '</select></th>';
    }
    html += '</tr>';
    // Aperçu des premières lignes
    rows.slice(0, 5).forEach(function(r) {
        html += '<tr>';
        for (var col2 = 0; col2 < maxCols; col2++) {
            html += '<td style="border:1px solid #e0e0e0;padding:3px 6px;white-space:nowrap;max-width:160px;overflow:hidden;text-overflow:ellipsis;">' +
                escapeSwimHtml(r[col2] || '') + '</td>';
        }
        html += '</tr>';
    });
    html += '</table></div>';
    container.innerHTML = html;
};

// Lire le mapping choisi → { role: colIndex(es) }
function readSwimmingColumnMapping() {
    var map = { name: [] };
    var c = 0;
    while (true) {
        var s = document.getElementById('swimColRole' + c);
        if (!s) break;
        var role = s.value;
        if (role === 'name') map.name.push(c);
        else if (role !== 'ignore' && map[role] == null) map[role] = c;
        c++;
    }
    return map;
}

// Déduire distance + nage depuis une épreuve cible (pour l'épreuve par défaut)
function deriveSwimmingEventInfo(evt) {
    if (!evt) return null;
    var name = evt.name || '';
    var relay = parseRelay(name);
    var dm = relay ? null : (name.match(/\b(\d{2,4})\s*(?:m[eè]tres?|m)\b/i) || name.match(/(\d{2,4})/));
    var sm = name.match(SWIMMING_STROKE_REGEX);
    var stroke = sm ? normalizeSwimmingStroke(sm[1]) : (/\bNL\b/i.test(name) ? 'libre' : '');
    return {
        event: evt,
        distance: relay ? relay.total : (dm ? parseInt(dm[1]) : (evt.distance || 0)),
        stroke: stroke,
        relay: relay ? relay.key : ''
    };
}

// Exposée : la fenêtre « ➕ Série » (multisport.iife.js) pré-remplit une nouvelle série
// natation (distance, couloirs) depuis le nom de l'épreuve.
window.deriveSwimmingEventInfo = deriveSwimmingEventInfo;

// Appliquer une épreuve par défaut quand distance/nage manquent, et forcer l'épreuve.
// Renvoie l'entrée complétée, ou null si toujours inexploitable.
function applySwimmingDefaultEvent(entry, def, raw) {
    var stroke = entry.stroke, distance = entry.distance, forcedEventId = null;
    // Une distance lue qui diffère de l'épreuve par défaut l'emporte : la ligne
    // sera placée par sa distance (matchEntryToEvent)
    var otherDistance = !stroke && distance && def && def.distance && distance !== def.distance;
    if (def && (!stroke || !distance) && !otherDistance) {
        if (!distance) distance = def.distance || 0;
        if (!stroke) stroke = def.stroke || '';
        forcedEventId = def.event.id;
    }
    // Sans épreuve forcée, il faut au moins la distance pour matcher
    if (!forcedEventId && !distance) return null;
    var out = {
        club: entry.club || '',
        swimmerName: entry.swimmerName || '',
        distance: distance,
        stroke: stroke,
        relay: entry.relay || '',
        timeMs: entry.timeMs || 0,
        rawName: raw
    };
    if (forcedEventId != null) out._eventId = forcedEventId;
    return out;
}

// Construire une entrée natation depuis des colonnes déjà découpées
function buildSwimmingEntryFromColumns(cols, map, raw, def) {
    function col(i) { return (i != null && cols[i] != null) ? String(cols[i]).trim() : ''; }

    var club = map.club != null ? col(map.club) : '';
    var name = (map.name || []).map(col).filter(Boolean).join(' ').trim();

    var distance = 0, stroke = '', relay = '';
    if (map.event != null) {
        var ev = col(map.event);
        var rl = parseRelay(ev);
        var dm = rl ? null : (ev.match(/\b(\d{2,4})\s*(?:m[eè]tres?|m)\b/i) || ev.match(/(\d{2,4})/));
        if (rl) { distance = rl.total; relay = rl.key; }
        if (dm) distance = parseInt(dm[1]);
        var sm = ev.match(SWIMMING_STROKE_REGEX);
        if (sm) stroke = normalizeSwimmingStroke(sm[1]);
    }
    if (map.distance != null) {
        var d = col(map.distance).match(/(\d{2,4})/);
        if (d) distance = parseInt(d[1]);
    }
    if (map.stroke != null) {
        var sc = col(map.stroke);
        if (sc) stroke = normalizeSwimmingStroke(sc);
    }
    var timeMs = 0;
    if (map.time != null) timeMs = parseSwimmingTime(col(map.time)).timeMs;

    if (name) name = formatProperName(name);

    return applySwimmingDefaultEvent(
        { club: club, swimmerName: name, distance: distance, stroke: stroke, relay: relay, timeMs: timeMs },
        def, raw
    );
}

// Construire une entrée de repli depuis une ligne libre (mode auto + épreuve par défaut)
function buildSwimmingFallbackEntry(line, def) {
    if (!def) return null;
    var t = parseSwimmingTime(line);
    var remaining = line;
    if (t.timeStr) remaining = remaining.replace(t.timeStr, ' ');

    // Extraire un club connu (en tête ou en fin de ligne, temps déjà retiré)
    var clubSplit = splitKnownSwimmingClub(remaining);
    var club = clubSplit.club, rest = clubSplit.rest;

    // Nettoyer les résidus (séparateurs, chiffres de temps orphelins)
    rest = rest.replace(/\b\d{1,2}[:.,]\d{1,2}([:.,]\d{1,3})?\b/g, ' ')
               .replace(/[.,;|]+/g, ' ')
               .replace(/(^|\s)[-–—\/:"'’″]+(?=\s|$)/g, ' ')
               .replace(/\s+/g, ' ').trim();
    if (rest) rest = formatProperName(rest);

    return applySwimmingDefaultEvent(
        { club: club, swimmerName: rest, distance: 0, stroke: '', timeMs: t.timeMs },
        def, line
    );
}

// Épreuve par défaut choisie dans la modale (ou null)
function getSwimmingDefaultEventInfo(targetDayNumber) {
    var sel = document.getElementById('swimDefaultEvent');
    if (!sel || !sel.value) return null;
    var dd = championship.days[targetDayNumber];
    var events = (dd && dd.chronoData && dd.chronoData.events) ? dd.chronoData.events : [];
    for (var i = 0; i < events.length; i++) {
        if (String(events[i].id) === String(sel.value)) return deriveSwimmingEventInfo(events[i]);
    }
    return null;
}

// Collecteur unifié : renvoie { parsed, errors } selon le mode (auto ou colonnes)
function collectSwimmingEntries(sourceDayNumber, defaultEvent) {
    var lines = getSwimmingSourceLines(sourceDayNumber);
    var sepChar = getSwimmingSeparatorChar();
    var parsed = [], errors = [];

    if (sepChar === null) {
        // Mode "ligne entière" : parser auto historique, avec repli sur l'épreuve par défaut
        lines.forEach(function(l) {
            var e = parseSwimmingEntry(l);
            if (!e && defaultEvent) e = buildSwimmingFallbackEntry(l, defaultEvent);
            else if (e && defaultEvent) e = applySwimmingDefaultEvent(e, defaultEvent, l);
            if (e) parsed.push(e); else errors.push(l);
        });
        return { parsed: parsed, errors: errors };
    }

    // Mode colonnes : utiliser le mapping choisi
    var map = readSwimmingColumnMapping();
    lines.forEach(function(l) {
        var cols = splitSwimmingLine(l, sepChar);
        var e = buildSwimmingEntryFromColumns(cols, map, l, defaultEvent);
        if (e) parsed.push(e); else errors.push(l);
    });
    return { parsed: parsed, errors: errors };
}

// Aperçu de l'import natation
window.previewSwimmingImport = function(dayNumber) {
    var sourceDayNumber = parseInt(document.getElementById('swimSourceDay').value);
    var targetDayNumber = parseInt(document.getElementById('swimTargetDay').value);
    var lanesPerSerie = parseInt(document.getElementById('swimLanesPerSerie').value);

    var srcDay = championship.days[sourceDayNumber];
    if (!srcDay) return;

    var events = championship.days[targetDayNumber].chronoData.events;

    // Parser (mode auto ou colonnes selon le séparateur choisi)
    var defaultEvent = getSwimmingDefaultEventInfo(targetDayNumber);
    var collected = collectSwimmingEntries(sourceDayNumber, defaultEvent);
    var parsed = collected.parsed;
    // Aperçu fidèle : noms et clubs corrigés depuis la génération précédente
    applySwimmingCorrections(championship.days[targetDayNumber].chronoData, parsed);
    var errors = collected.errors;

    // Grouper par épreuve
    var eventGroups = {};
    events.forEach(function(evt) { eventGroups[evt.id] = { event: evt, entries: [] }; });
    var unmatched = [];
    parsed.forEach(function(entry) {
        var evt = matchEntryToEvent(entry, events);
        if (evt) { eventGroups[evt.id].entries.push(entry); } else { unmatched.push(entry); }
    });

    var laneOrder = getSwimmingLaneOrder(lanesPerSerie);

    // Générer l'aperçu HTML
    var html = '<div style="margin-bottom:8px;padding:6px;background:#d4edda;border-radius:4px;"><strong>✅ ' + parsed.length + ' entrées parsées</strong>';
    if (errors.length > 0) html += ' | <span style="color:#d03427;">❌ ' + errors.length + ' non parsées</span>';
    if (unmatched.length > 0) html += ' | <span style="color:#8b5700;">⚠️ ' + unmatched.length + ' sans épreuve</span>';
    html += '</div>';

    events.forEach(function(evt) {
        var group = eventGroups[evt.id];
        if (!group || group.entries.length === 0) {
            html += '<div style="margin:6px 0;padding:6px;background:#fff3cd;border-radius:4px;font-size:11px;">⚠️ <strong>' + evt.name + '</strong> — aucun participant</div>';
            return;
        }

        var withTime = group.entries.filter(function(e) { return e.timeMs > 0; }).sort(function(a,b) { return a.timeMs - b.timeMs; });
        var withoutTime = group.entries.filter(function(e) { return e.timeMs <= 0; });
        var sorted = withTime.concat(withoutTime);
        var nbSeries = Math.ceil(sorted.length / lanesPerSerie);

        html += '<div style="margin:8px 0;padding:8px;background:#e8f4f8;border-radius:4px;border-left:3px solid #057e68;">';
        html += '<strong>🎯 ' + evt.name + '</strong> — ' + sorted.length + ' participants → ' + nbSeries + ' série(s)';

        for (var i = 0; i < sorted.length; i += lanesPerSerie) {
            var batch = sorted.slice(i, i + lanesPerSerie);
            var serieNum = Math.floor(i / lanesPerSerie) + 1;
            html += '<div style="margin:4px 0 0 10px;font-size:11px;"><em>Série ' + serieNum + ':</em> ';
            var parts = batch.map(function(e, idx) {
                var lane = laneOrder[idx] || (idx + 1);
                var timeStr = e.timeMs > 0 ? formatSwimmingTimePreview(e.timeMs) : '?';
                return 'C' + lane + ': ' + e.swimmerName + ' (' + timeStr + ')';
            });
            html += parts.join(' | ');
            html += '</div>';
        }
        html += '</div>';
    });

    if (errors.length > 0) {
        html += '<div style="margin:8px 0;padding:6px;background:#f8d7da;border-radius:4px;font-size:11px;">';
        html += '<strong>❌ Non parsées :</strong><br>';
        html += errors.map(function(e) { return '• ' + e; }).join('<br>');
        html += '</div>';
    }

    if (unmatched.length > 0) {
        html += '<div style="margin:8px 0;padding:6px;background:#fff3cd;border-radius:4px;font-size:11px;">';
        html += '<strong>⚠️ Sans épreuve correspondante :</strong><br>';
        html += unmatched.map(function(e) { return '• ' + e.swimmerName + ' (' + entryEventLabel(e) + ')'; }).join('<br>');
        html += '</div>';
    }

    document.getElementById('swimPreviewContainer').style.display = 'block';
    document.getElementById('swimPreviewContent').innerHTML = html;
};

// Confirmer et générer les séries
window.confirmSwimmingImport = function(dayNumber) {
    var sourceDayNumber = parseInt(document.getElementById('swimSourceDay').value);
    var targetDayNumber = parseInt(document.getElementById('swimTargetDay').value);
    var lanesPerSerie = parseInt(document.getElementById('swimLanesPerSerie').value);

    // Collecter les entrées selon le mode choisi (auto ou colonnes façon Excel)
    var defaultEvent = getSwimmingDefaultEventInfo(targetDayNumber);
    var collected = collectSwimmingEntries(sourceDayNumber, defaultEvent);
    if (collected.parsed.length === 0) {
        showNotification('Aucune entrée n\'a pu être parsée avec ce séparateur/mapping', 'error');
        return;
    }

    var warning = existingSwimmingSeriesWarning(targetDayNumber);
    if (warning && !confirm(warning + '\n\nRégénérer quand même toutes les séries ?')) return;

    var result = window.generateSwimmingSeries(targetDayNumber, sourceDayNumber, lanesPerSerie, collected.parsed, collected.errors);
    if (result && result.totalSeries === 0) {
        var evNames = championship.days[targetDayNumber].chronoData.events.map(function(e) { return '« ' + e.name + ' »'; }).join(', ');
        var sample = result.unmatched.slice(0, 3).map(function(e) {
            return '   ' + entryEventLabel(e) + (e.stroke ? '' : ' (nage non précisée)') + ' – ' + (e.swimmerName || e.rawName);
        }).join('\n');
        alert('🏁 Aucune série créée : aucun participant ne correspond à une épreuve.\n\n'
            + 'Épreuves de la journée : ' + evNames + '\n'
            + 'Épreuves lues dans la liste, par ex :\n' + sample + '\n\n'
            + 'Le nom de l\'épreuve doit contenir la distance, et la nage en natation (ex : « 50m Nage Libre », « 200m »), '
            + 'ou choisissez une « Épreuve par défaut ».\n'
            + 'Une ligne sans nage n\'est placée que si une seule épreuve a cette distance.');
        return;
    }
    if (result) {
        document.getElementById('swimmingImportModal').remove();
        // Rafraîchir l'affichage chrono
        if (typeof refreshChronoDisplay === 'function') {
            refreshChronoDisplay(targetDayNumber);
        }
    }
};

})(window);
