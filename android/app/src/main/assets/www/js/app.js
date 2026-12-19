/**
 * Solitary Akari (혼자쟁이 전구 놓기) - Main Application Controller
 */

import {
  TOTAL_STAGES,
  CHAPTERS,
  getChapterForStage,
  generateStagePuzzle,
  generateDailyPuzzle,
  generateFreePuzzle,
  evaluateBoard,
  findSmartHint,
  createEmptyStates,
  getTodayDateKey,
} from './akari-engine.js';
import {
  loadStats,
  saveStats,
  resetStats,
  loadSettings,
  saveSettings,
  loadActiveGame,
  saveActiveGame,
  clearActiveGame,
  loadDailySaves,
  getDailySave,
  saveDailyGame,
  removeDailySave,
} from './storage.js';
import { detectLanguage, t } from './i18n.js';
import { soundFX } from './sound.js';
import { AdManager } from './ad-manager.js';

const SUBPAGE_SIZE = 50;
const INITIAL_HINTS = 3;

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function getPrevDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

class AkariApp {
  constructor() {
    this.settings = loadSettings();
    this.lang = detectLanguage(this.settings.language);
    this.stats = loadStats();
    this.adManager = new AdManager();

    this.puzzle = null;
    this.states = null;
    this.undoStack = [];
    this.inputMode = 'cycle'; // 'cycle' | 'bulb' | 'mark'
    this.hintsRemaining = INITIAL_HINTS;
    this.hintsUsed = 0;
    this.moves = 0;
    this.elapsedSec = 0;
    this.completed = false;
    this.timerHandle = null;

    // UI state
    this.splashVisible = true;
    this.activeChapterIdx = 0;
    this.activeSubPageIdx = 0;
    this.calYear = new Date().getFullYear();
    this.calMonth = new Date().getMonth();
    this.freeSize = 6;
    this.toastTimer = null;

    this._cacheDom();
    this._bindEvents();
    this._applyTheme(this.settings.theme || 'dark');
    this._applySoundSetting();
    this._applyTranslations();
    this.adManager.init();
    this._registerServiceWorker();

    this._initSession();

    window.__akariApp = this;
    window.__sudokuApp = this;
  }

  _cacheDom() {
    this.el = {
      splash: document.getElementById('splash-screen'),
      btnSplashStart: document.getElementById('btn-splash-start'),
      btnSplashStages: document.getElementById('btn-splash-stages'),
      btnSplashDaily: document.getElementById('btn-splash-daily'),

      sessionSubtitle: document.getElementById('session-subtitle'),
      btnHowto: document.getElementById('btn-howto'),
      btnStats: document.getElementById('btn-stats'),
      btnSettings: document.getElementById('btn-settings'),

      modePills: document.querySelectorAll('.mode-pill'),
      btnModeStages: document.getElementById('btn-mode-stages'),
      btnModeDaily: document.getElementById('btn-mode-daily'),
      btnModeFree: document.getElementById('btn-mode-free'),

      statusStageVal: document.getElementById('status-stage-val'),
      statusLitVal: document.getElementById('status-lit-val'),
      statusMovesVal: document.getElementById('status-moves-val'),
      statusTimeVal: document.getElementById('status-time-val'),

      chipLit: document.getElementById('chip-lit'),
      chipConflict: document.getElementById('chip-conflict'),
      chipWalls: document.getElementById('chip-walls'),

      board: document.getElementById('akari-board'),
      toolModeBtns: document.querySelectorAll('.tool-mode-btn'),

      btnUndo: document.getElementById('btn-undo'),
      btnHint: document.getElementById('btn-hint'),
      hintBadge: document.getElementById('hint-badge'),
      btnRestart: document.getElementById('btn-restart'),

      toast: document.getElementById('toast'),

      // Stages modal
      modalStages: document.getElementById('modal-stages'),
      stagesSubText: document.getElementById('stages-sub-text'),
      stageChapterTabs: document.getElementById('stage-chapter-tabs'),
      stageSubpageTabs: document.getElementById('stage-subpage-tabs'),
      stageGrid: document.getElementById('stage-grid'),

      // Daily modal
      modalDaily: document.getElementById('modal-daily'),
      btnPlayToday: document.getElementById('btn-play-today'),
      calPrev: document.getElementById('cal-prev'),
      calNext: document.getElementById('cal-next'),
      calMonthLabel: document.getElementById('cal-month-label'),
      calWeekdays: document.getElementById('cal-weekdays'),
      calGrid: document.getElementById('cal-grid'),
      dailySavesList: document.getElementById('daily-saves-list'),

      // Free modal
      modalFree: document.getElementById('modal-free'),
      freeSizeCards: document.querySelectorAll('#modal-free .free-diff-card'),
      btnFreeStart: document.getElementById('btn-free-start'),

      // Victory modal
      modalVictory: document.getElementById('modal-victory'),
      victoryStars: document.getElementById('victory-stars'),
      victorySub: document.getElementById('victory-sub'),
      victoryTimeVal: document.getElementById('victory-time-val'),
      victoryMovesVal: document.getElementById('victory-moves-val'),
      victoryHintsVal: document.getElementById('victory-hints-val'),
      btnVictoryNext: document.getElementById('btn-victory-next'),

      // Stats modal
      modalStats: document.getElementById('modal-stats'),
      statsGrid: document.getElementById('stats-grid'),
      btnResetStats: document.getElementById('btn-reset-stats'),

      // Settings modal
      modalSettings: document.getElementById('modal-settings'),
      modalHowto: document.getElementById('modal-howto'),
      toggleSound: document.getElementById('toggle-sound'),
      toggleConflicts: document.getElementById('toggle-conflicts'),
      langBtns: document.querySelectorAll('#lang-options .seg-btn'),
      themeBtns: document.querySelectorAll('#theme-options .seg-btn'),
    };
  }

  _bindEvents() {
    // Splash actions
    this.el.btnSplashStart?.addEventListener('click', () => {
      soundFX.tap();
      this._hideSplash();
    });
    this.el.btnSplashStages?.addEventListener('click', () => {
      window.__solitarySplashModalActive = true;
      soundFX.tap();
      this.openStagesModal();
    });
    this.el.btnSplashDaily?.addEventListener('click', () => {
      window.__solitarySplashModalActive = true;
      soundFX.tap();
      this.openDailyModal();
    });

    // Header actions
    this.el.btnHowto?.addEventListener('click', () => {
      soundFX.tap();
      this.el.modalHowto?.classList.remove('hidden');
    });
    this.el.btnStats?.addEventListener('click', () => {
      soundFX.tap();
      this.openStatsModal();
    });
    this.el.btnSettings?.addEventListener('click', () => {
      soundFX.tap();
      this.openSettingsModal();
    });

    // Mode tabs
    this.el.btnModeStages?.addEventListener('click', () => {
      soundFX.tap();
      this.openStagesModal();
    });
    this.el.btnModeDaily?.addEventListener('click', () => {
      soundFX.tap();
      this.openDailyModal();
    });
    this.el.btnModeFree?.addEventListener('click', () => {
      soundFX.tap();
      this.openFreeModal();
    });

    // Input mode selector
    this.el.toolModeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        soundFX.tap();
        this.inputMode = btn.dataset.inputMode || 'cycle';
        this.el.toolModeBtns.forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
      });
    });

    // Controls
    this.el.btnUndo?.addEventListener('click', () => this.undo());
    this.el.btnHint?.addEventListener('click', () => this.useHint());
    this.el.btnRestart?.addEventListener('click', () => this.restartBoard());

    // Modal close buttons & backdrop clicks
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundFX.tap();
        const id = btn.getAttribute('data-close-modal');
        document.getElementById(id)?.classList.add('hidden');
      });
    });
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          backdrop.classList.add('hidden');
        }
      });
    });

    // Daily calendar navigation
    this.el.calPrev?.addEventListener('click', () => {
      soundFX.tap();
      this.calMonth--;
      if (this.calMonth < 0) {
        this.calMonth = 11;
        this.calYear--;
      }
      this._renderDailyCalendar();
    });
    this.el.calNext?.addEventListener('click', () => {
      soundFX.tap();
      this.calMonth++;
      if (this.calMonth > 11) {
        this.calMonth = 0;
        this.calYear++;
      }
      this._renderDailyCalendar();
    });
    this.el.btnPlayToday?.addEventListener('click', () => {
      soundFX.tap();
      this.startDaily(getTodayDateKey());
      this.el.modalDaily.classList.add('hidden');
      this._hideSplash();
    });

    // Free play modal
    this.el.freeSizeCards.forEach((card) => {
      card.addEventListener('click', () => {
        soundFX.tap();
        this.freeSize = Number(card.dataset.size) || 6;
        this.el.freeSizeCards.forEach((c) =>
          c.classList.toggle('active', c === card)
        );
      });
    });
    this.el.btnFreeStart?.addEventListener('click', () => {
      soundFX.tap();
      this.startFree(this.freeSize);
      this.el.modalFree.classList.add('hidden');
      this._hideSplash();
    });

    // Victory Next button
    this.el.btnVictoryNext?.addEventListener('click', async () => {
      soundFX.tap();
      this.el.modalVictory.classList.add('hidden');
      await this.adManager.showInterstitial('post_victory');

      if (this.puzzle?.mode === 'stage') {
        const nextStage = Math.min(TOTAL_STAGES, (this.puzzle.stageNum || 1) + 1);
        this.startStage(nextStage);
      } else if (this.puzzle?.mode === 'daily') {
        this.openDailyModal();
      } else {
        this.startFree(this.puzzle?.freeSize || this.freeSize);
      }
    });

    // Stats reset
    this.el.btnResetStats?.addEventListener('click', () => {
      if (!window.confirm(t(this.lang, 'confirm_reset_stats'))) return;
      this.stats = resetStats();
      this._renderStatsModal();
      this.showToast(t(this.lang, 'toast_stats_reset'));
    });

    // Settings
    this.el.toggleSound?.addEventListener('change', () => {
      this.settings.soundEnabled = this.el.toggleSound.checked;
      saveSettings(this.settings);
      this._applySoundSetting();
      if (this.settings.soundEnabled) soundFX.tap();
    });
    this.el.toggleConflicts?.addEventListener('change', () => {
      this.settings.highlightConflicts = this.el.toggleConflicts.checked;
      saveSettings(this.settings);
      this._renderBoard();
    });
    this.el.langBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        soundFX.tap();
        this.lang = btn.dataset.lang;
        this.settings.language = this.lang;
        saveSettings(this.settings);
        this._applyTranslations();
        this._updateHeaderAndStatus();
        this._syncSettingsUI();
      });
    });
    this.el.themeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        soundFX.tap();
        const theme = btn.dataset.themeVal;
        this.settings.theme = theme;
        saveSettings(this.settings);
        this._applyTheme(theme);
        this._syncSettingsUI();
      });
    });

    // Pause timer & save on background
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.saveState();
      }
    });
  }

  _registerServiceWorker() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  _applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
  }

  _applySoundSetting() {
    soundFX.setEnabled(this.settings.soundEnabled !== false);
  }

  _applyTranslations() {
    document.documentElement.lang = this.lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) {
        el.textContent = t(this.lang, key);
      }
    });
  }

  _hideSplash() {
    this.splashVisible = false;
    this.el.splash?.classList.add('fade-out');
    setTimeout(() => {
      if (this.el.splash?.classList.contains('fade-out')) {
        this.el.splash.classList.add('hidden');
      }
    }, 360);
    this._startTimer();
  }

  _initSession() {
    const saved = loadActiveGame();
    if (saved && saved.puzzle && Array.isArray(saved.states) && !saved.completed) {
      this.puzzle = saved.puzzle;
      this.states = saved.states;
      this.hintsRemaining = saved.hintsRemaining ?? INITIAL_HINTS;
      this.hintsUsed = saved.hintsUsed ?? 0;
      this.moves = saved.moves ?? 0;
      this.elapsedSec = saved.elapsedSec ?? 0;
      this.completed = false;
      this.undoStack = [];
      this._renderAll();
      return;
    }

    const startStageNum = Math.min(TOTAL_STAGES, this.stats.highestUnlockedStage || 1);
    this.startStage(startStageNum, { silentSave: true });
  }

  startStage(stageNum, opts = {}) {
    this.puzzle = generateStagePuzzle(stageNum);
    this.states = createEmptyStates(this.puzzle.size);
    this.undoStack = [];
    this.hintsRemaining = INITIAL_HINTS;
    this.hintsUsed = 0;
    this.moves = 0;
    this.elapsedSec = 0;
    this.completed = false;

    const ch = getChapterForStage(this.puzzle.stageNum);
    this.activeChapterIdx = ch.id - 1;
    this.activeSubPageIdx = Math.floor((this.puzzle.stageNum - ch.start) / SUBPAGE_SIZE);

    if (!opts.silentSave) {
      this.stats.gamesPlayed++;
      saveStats(this.stats);
    }
    this._renderAll();
    this.saveState();
    if (!this.splashVisible) this._startTimer();
  }

  startDaily(dateKey) {
    const existing = getDailySave(dateKey);
    if (existing && existing.puzzle && Array.isArray(existing.states) && !existing.completed) {
      this.puzzle = existing.puzzle;
      this.states = existing.states;
      this.hintsRemaining = existing.hintsRemaining ?? INITIAL_HINTS;
      this.hintsUsed = existing.hintsUsed ?? 0;
      this.moves = existing.moves ?? 0;
      this.elapsedSec = existing.elapsedSec ?? 0;
      this.completed = false;
      this.undoStack = [];
    } else {
      this.puzzle = generateDailyPuzzle(dateKey);
      this.states = createEmptyStates(this.puzzle.size);
      this.undoStack = [];
      this.hintsRemaining = INITIAL_HINTS;
      this.hintsUsed = 0;
      this.moves = 0;
      this.elapsedSec = 0;
      this.completed = false;
      this.stats.gamesPlayed++;
      saveStats(this.stats);
    }

    this._renderAll();
    this.saveState();
    if (!this.splashVisible) this._startTimer();
  }

  startFree(size = 6) {
    this.puzzle = generateFreePuzzle(size);
    this.states = createEmptyStates(this.puzzle.size);
    this.undoStack = [];
    this.hintsRemaining = INITIAL_HINTS;
    this.hintsUsed = 0;
    this.moves = 0;
    this.elapsedSec = 0;
    this.completed = false;

    this.stats.gamesPlayed++;
    saveStats(this.stats);
    this._renderAll();
    this.saveState();
    if (!this.splashVisible) this._startTimer();
  }

  _startTimer() {
    if (this.timerHandle) clearInterval(this.timerHandle);
    this.timerHandle = setInterval(() => {
      if (this.completed || this.splashVisible || document.hidden) return;
      this.elapsedSec++;
      if (this.el.statusTimeVal) {
        this.el.statusTimeVal.textContent = formatTime(this.elapsedSec);
      }
    }, 1000);
  }

  _stopTimer() {
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }

  saveState() {
    if (!this.puzzle || !this.states) return;
    const evalRes = evaluateBoard(this.puzzle.walls, this.states);
    const snapshot = {
      puzzle: this.puzzle,
      states: this.states,
      hintsRemaining: this.hintsRemaining,
      hintsUsed: this.hintsUsed,
      moves: this.moves,
      elapsedSec: this.elapsedSec,
      completed: this.completed,
      markedCount: evalRes.markedCount,
      bulbCount: evalRes.bulbCount,
    };

    if (this.completed) {
      clearActiveGame();
    } else {
      saveActiveGame(snapshot);
    }

    if (this.puzzle.mode === 'daily' && this.puzzle.dateKey) {
      if (this.completed) {
        removeDailySave(this.puzzle.dateKey);
      } else if (evalRes.markedCount > 0) {
        saveDailyGame(this.puzzle.dateKey, snapshot);
      }
    }
  }

  // ---------- Gameplay Interaction ----------
  onCellTap(r, c) {
    if (this.completed || !this.puzzle) return;
    if (this.puzzle.walls[r][c] !== -2) return;

    const prev = this.states[r][c];
    let next = prev;

    if (this.inputMode === 'cycle') {
      next = (prev + 1) % 3; // 0 (empty) -> 1 (bulb) -> 2 (X mark) -> 0
    } else if (this.inputMode === 'bulb') {
      next = prev === 1 ? 0 : 1;
    } else if (this.inputMode === 'mark') {
      next = prev === 2 ? 0 : 2;
    }

    if (next === prev) return;
    this.undoStack.push({ r, c, prev });
    this.states[r][c] = next;
    this.moves++;

    const evalRes = evaluateBoard(this.puzzle.walls, this.states);
    if (next === 1) {
      if (evalRes.bulbConflicts.has(`${r},${c}`) || evalRes.wallErrors > 0) {
        soundFX.error();
      } else {
        soundFX.bulbOn();
      }
    } else if (next === 2) {
      soundFX.markX();
    } else {
      soundFX.clear();
    }

    this._renderBoard(evalRes);
    this._updateStatusValues(evalRes);

    if (evalRes.isSolved) {
      this._handleVictory();
    } else {
      this.saveState();
    }
  }

  undo() {
    if (this.completed || this.undoStack.length === 0) return;
    const last = this.undoStack.pop();
    this.states[last.r][last.c] = last.prev;
    soundFX.clear();
    const evalRes = evaluateBoard(this.puzzle.walls, this.states);
    this._renderBoard(evalRes);
    this._updateStatusValues(evalRes);
    this.saveState();
  }

  restartBoard() {
    if (!this.puzzle) return;
    this.states = createEmptyStates(this.puzzle.size);
    this.undoStack = [];
    this.moves = 0;
    this.completed = false;
    soundFX.clear();
    this._renderAll();
    this.saveState();
    this.showToast(t(this.lang, 'toast_restarted'));
  }

  async useHint() {
    if (this.completed || !this.puzzle) return;

    if (this.hintsRemaining <= 0) {
      const res = await this.adManager.showRewarded('hint');
      if (res.rewarded) {
        this.hintsRemaining += 2;
        this._updateStatusValues();
        this.saveState();
        this.showToast(t(this.lang, 'toast_hint_recharged'));
      }
      return;
    }

    const hint = findSmartHint(this.puzzle.walls, this.states, this.puzzle.solution);
    if (!hint) {
      this.showToast(t(this.lang, 'toast_hint_none'));
      return;
    }

    this.undoStack.push({ r: hint.r, c: hint.c, prev: this.states[hint.r][hint.c] });
    this.states[hint.r][hint.c] = hint.targetState;
    this.moves++;
    this.hintsRemaining--;
    this.hintsUsed++;
    soundFX.hint();

    const evalRes = evaluateBoard(this.puzzle.walls, this.states);
    this._renderBoard(evalRes, `${hint.r},${hint.c}`);
    this._updateStatusValues(evalRes);
    this.showToast(t(this.lang, 'toast_hint_used'));

    if (evalRes.isSolved) {
      this._handleVictory();
    } else {
      this.saveState();
    }
  }

  _handleVictory() {
    this.completed = true;
    this._stopTimer();
    soundFX.victory();
    this.adManager.notifyGameCompleted();

    const stars = this.hintsUsed === 0 ? 3 : this.hintsUsed <= 2 ? 2 : 1;

    this.stats.gamesWon++;
    this.stats.totalSolvedTimeSec += this.elapsedSec;
    if (this.stats.bestTimeSec === null || this.elapsedSec < this.stats.bestTimeSec) {
      this.stats.bestTimeSec = this.elapsedSec;
    }

    if (this.puzzle.mode === 'stage') {
      const sNum = this.puzzle.stageNum;
      const prev = this.stats.clearedStages[sNum];
      this.stats.clearedStages[sNum] = {
        stars: Math.max(prev?.stars || 0, stars),
        bestSec: prev?.bestSec != null ? Math.min(prev.bestSec, this.elapsedSec) : this.elapsedSec,
      };
      if (sNum >= (this.stats.highestUnlockedStage || 1) && sNum < TOTAL_STAGES) {
        this.stats.highestUnlockedStage = sNum + 1;
      }
    } else if (this.puzzle.mode === 'daily') {
      const dk = this.puzzle.dateKey;
      if (!this.stats.completedDailyDates.includes(dk)) {
        this.stats.completedDailyDates.push(dk);
      }
      const prevRec = this.stats.dailyRecords[dk];
      this.stats.dailyRecords[dk] = {
        bestSec: prevRec?.bestSec != null ? Math.min(prevRec.bestSec, this.elapsedSec) : this.elapsedSec,
        stars: Math.max(prevRec?.stars || 0, stars),
      };
      if (dk === getTodayDateKey()) {
        if (this.stats.lastDailyDate === getPrevDateKey(dk)) {
          this.stats.currentStreak = (this.stats.currentStreak || 0) + 1;
        } else if (this.stats.lastDailyDate !== dk) {
          this.stats.currentStreak = 1;
        }
        this.stats.lastDailyDate = dk;
        this.stats.bestStreak = Math.max(this.stats.bestStreak || 0, this.stats.currentStreak);
      }
    }

    saveStats(this.stats);
    this.saveState();

    // Populate Victory Modal
    this.el.victoryStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    this.el.victoryTimeVal.textContent = formatTime(this.elapsedSec);
    this.el.victoryMovesVal.textContent = String(this.moves);
    this.el.victoryHintsVal.textContent = String(this.hintsUsed);

    if (this.puzzle.mode === 'stage') {
      this.el.victorySub.textContent = t(this.lang, 'victory_stage_sub', {
        stage: this.puzzle.stageNum,
        size: this.puzzle.size,
      });
      this.el.btnVictoryNext.textContent = t(this.lang, 'btn_next_stage');
    } else if (this.puzzle.mode === 'daily') {
      this.el.victorySub.textContent = t(this.lang, 'victory_daily_sub', {
        date: this.puzzle.dateKey,
      });
      this.el.btnVictoryNext.textContent = t(this.lang, 'btn_back_daily');
    } else {
      this.el.victorySub.textContent = t(this.lang, 'victory_free_sub', {
        size: this.puzzle.size,
      });
      this.el.btnVictoryNext.textContent = t(this.lang, 'btn_next_free');
    }

    setTimeout(() => {
      this.el.modalVictory.classList.remove('hidden');
    }, 260);
  }

  // ---------- Rendering ----------
  _renderAll() {
    const evalRes = evaluateBoard(this.puzzle.walls, this.states);
    this._updateHeaderAndStatus(evalRes);
    this._renderBoard(evalRes);
  }

  _updateHeaderAndStatus(evalRes = null) {
    if (!this.puzzle) return;
    const mode = this.puzzle.mode;

    this.el.modePills.forEach((pill) => {
      pill.classList.toggle('active', pill.dataset.modeTab === mode);
    });

    if (mode === 'stage') {
      this.el.sessionSubtitle.textContent = t(this.lang, 'stage_label', { stage: this.puzzle.stageNum });
      this.el.statusStageVal.textContent = `#${this.puzzle.stageNum}`;
    } else if (mode === 'daily') {
      this.el.sessionSubtitle.textContent = t(this.lang, 'daily_label', { date: this.puzzle.dateKey });
      this.el.statusStageVal.textContent = this.puzzle.dateKey.slice(5);
    } else {
      this.el.sessionSubtitle.textContent = t(this.lang, 'free_label', { size: this.puzzle.size });
      this.el.statusStageVal.textContent = `${this.puzzle.size}×${this.puzzle.size}`;
    }

    this._updateStatusValues(evalRes);
  }

  _updateStatusValues(evalRes = null) {
    if (!this.puzzle) return;
    const ev = evalRes || evaluateBoard(this.puzzle.walls, this.states);
    this.el.statusLitVal.textContent = `${ev.litCount}/${ev.totalWhite}`;
    this.el.statusMovesVal.textContent = String(this.moves);
    this.el.hintBadge.textContent = this.hintsRemaining > 0 ? String(this.hintsRemaining) : 'AD';
    this.el.statusTimeVal.textContent = formatTime(this.elapsedSec);

    // Live 3-rule chips
    this._setChipState(this.el.chipLit, ev.allLit ? 'ok' : 'warn');
    this._setChipState(this.el.chipConflict, ev.noBulbConflict ? 'ok' : 'err');
    this._setChipState(
      this.el.chipWalls,
      ev.allWallsSatisfied ? 'ok' : ev.wallErrors > 0 ? 'err' : 'warn'
    );
  }

  _setChipState(el, state) {
    if (!el) return;
    el.classList.remove('ok', 'warn', 'err');
    el.classList.add(state);
  }

  _renderBoard(evalRes = null, hintFlashKey = null) {
    if (!this.puzzle) return;
    const size = this.puzzle.size;
    const ev = evalRes || evaluateBoard(this.puzzle.walls, this.states);
    const showConflicts = this.settings.highlightConflicts !== false;

    const board = this.el.board;
    board.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    board.style.gridTemplateRows = `repeat(${size}, 1fr)`;

    const fontMap = { 5: '1.5rem', 6: '1.34rem', 7: '1.16rem', 8: '1.02rem' };
    const fontSize = fontMap[size] || '1.1rem';

    const frag = document.createDocumentFragment();
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const key = `${r},${c}`;
        const wallVal = this.puzzle.walls[r][c];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.style.fontSize = fontSize;
        btn.setAttribute('role', 'gridcell');

        if (wallVal !== -2) {
          btn.className = 'akari-cell cell-wall';
          btn.disabled = true;
          if (wallVal >= 0) {
            btn.textContent = String(wallVal);
            const st = ev.wallStatus.get(key);
            if (st === 'ok') {
              btn.classList.add('wall-ok');
            } else if (st === 'over' && showConflicts) {
              btn.classList.add('wall-over');
            }
          }
        } else {
          const st = this.states[r][c];
          btn.className = 'akari-cell cell-white';
          if (ev.lit[r][c]) {
            btn.classList.add('cell-lit');
          }
          if (st === 1) {
            btn.classList.add('state-bulb');
            btn.innerHTML = '<span class="bulb-glyph" aria-hidden="true">💡</span>';
            if (showConflicts && ev.bulbConflicts.has(key)) {
              btn.classList.add('bulb-conflict');
            }
          } else if (st === 2) {
            btn.classList.add('state-mark');
            btn.innerHTML = '<span class="mark-glyph" aria-hidden="true">✕</span>';
          }
          if (hintFlashKey === key) {
            btn.classList.add('hint-flash');
          }
          btn.addEventListener('click', () => this.onCellTap(r, c));
        }

        frag.appendChild(btn);
      }
    }

    board.innerHTML = '';
    board.appendChild(frag);
  }

  // ---------- Modals ----------
  openStagesModal() {
    const clearedCount = Object.keys(this.stats.clearedStages || {}).length;
    this.el.stagesSubText.textContent = t(this.lang, 'stages_progress', {
      cleared: clearedCount,
      total: TOTAL_STAGES,
    });
    this._renderStagesModal();
    this.el.modalStages.classList.remove('hidden');
  }

  _renderStagesModal() {
    // Chapter tabs
    this.el.stageChapterTabs.innerHTML = '';
    CHAPTERS.forEach((ch, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chapter-tab${idx === this.activeChapterIdx ? ' active' : ''}`;
      btn.textContent = `Ch.${ch.id} ${t(this.lang, ch.nameKey)} (${ch.size}×${ch.size})`;
      btn.addEventListener('click', () => {
        soundFX.tap();
        this.activeChapterIdx = idx;
        this.activeSubPageIdx = 0;
        this._renderStagesModal();
      });
      this.el.stageChapterTabs.appendChild(btn);
    });

    const ch = CHAPTERS[this.activeChapterIdx];
    const chCount = ch.end - ch.start + 1;
    const subpageCount = Math.ceil(chCount / SUBPAGE_SIZE);
    if (this.activeSubPageIdx >= subpageCount) {
      this.activeSubPageIdx = 0;
    }

    // Subpage tabs (50 stages each)
    this.el.stageSubpageTabs.innerHTML = '';
    for (let p = 0; p < subpageCount; p++) {
      const sStart = ch.start + p * SUBPAGE_SIZE;
      const sEnd = Math.min(ch.end, sStart + SUBPAGE_SIZE - 1);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `subpage-tab${p === this.activeSubPageIdx ? ' active' : ''}`;
      btn.textContent = `${sStart}-${sEnd}`;
      btn.addEventListener('click', () => {
        soundFX.tap();
        this.activeSubPageIdx = p;
        this._renderStagesModal();
      });
      this.el.stageSubpageTabs.appendChild(btn);
    }

    // Stage cells
    const startNum = ch.start + this.activeSubPageIdx * SUBPAGE_SIZE;
    const endNum = Math.min(ch.end, startNum + SUBPAGE_SIZE - 1);
    const highest = this.stats.highestUnlockedStage || 1;
    const frag = document.createDocumentFragment();

    for (let s = startNum; s <= endNum; s++) {
      const cleared = this.stats.clearedStages[s];
      const unlocked = s <= highest || Boolean(cleared);
      const isCurrent = this.puzzle?.mode === 'stage' && this.puzzle.stageNum === s;

      const cell = document.createElement('button');
      cell.type = 'button';
      cell.dataset.stage = String(s);
      cell.className = 'stage-cell';
      if (isCurrent) cell.classList.add('current');
      else if (cleared) cell.classList.add('cleared');
      else if (!unlocked) cell.classList.add('locked');

      const numSpan = document.createElement('span');
      numSpan.textContent = unlocked ? String(s) : '🔒';
      cell.appendChild(numSpan);

      if (cleared?.stars) {
        const starSpan = document.createElement('span');
        starSpan.className = 'stage-stars';
        starSpan.textContent = '★'.repeat(cleared.stars);
        cell.appendChild(starSpan);
      }

      cell.addEventListener('click', () => {
        if (!unlocked) {
          soundFX.error();
          this.showToast(t(this.lang, 'toast_locked'));
          return;
        }
        soundFX.tap();
        this.startStage(s);
        this.el.modalStages.classList.add('hidden');
        this._hideSplash();
      });

      frag.appendChild(cell);
    }

    this.el.stageGrid.innerHTML = '';
    this.el.stageGrid.appendChild(frag);
  }

  openDailyModal() {
    const now = new Date();
    this.calYear = now.getFullYear();
    this.calMonth = now.getMonth();
    this._renderDailyCalendar();
    this.el.modalDaily.classList.remove('hidden');
  }

  _renderDailyCalendar() {
    const todayKey = getTodayDateKey();
    const saves = loadDailySaves();
    const doneSet = new Set(this.stats.completedDailyDates || []);

    if (doneSet.has(todayKey)) {
      this.el.btnPlayToday.textContent = t(this.lang, 'daily_replay_today', { date: todayKey });
    } else if (saves[todayKey]) {
      this.el.btnPlayToday.textContent = t(this.lang, 'daily_resume_today', { date: todayKey });
    } else {
      this.el.btnPlayToday.textContent = t(this.lang, 'daily_play_today', { date: todayKey });
    }

    this.el.calMonthLabel.textContent = t(this.lang, 'month_fmt', {
      year: this.calYear,
      month: String(this.calMonth + 1).padStart(2, '0'),
    });

    const weekdays = t(this.lang, 'weekdays');
    this.el.calWeekdays.innerHTML = '';
    if (Array.isArray(weekdays)) {
      weekdays.forEach((w) => {
        const sp = document.createElement('span');
        sp.textContent = w;
        this.el.calWeekdays.appendChild(sp);
      });
    }

    const firstDay = new Date(this.calYear, this.calMonth, 1).getDay();
    const daysInMonth = new Date(this.calYear, this.calMonth + 1, 0).getDate();
    const frag = document.createDocumentFragment();

    for (let i = 0; i < firstDay; i++) {
      const empty = document.createElement('span');
      empty.className = 'cal-day empty';
      frag.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dk = `${this.calYear}-${String(this.calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.date = dk;
      btn.className = 'cal-day';
      btn.textContent = String(day);

      if (dk > todayKey) btn.classList.add('future');
      if (dk === todayKey) btn.classList.add('today');
      if (doneSet.has(dk)) btn.classList.add('done');
      else if (saves[dk]) btn.classList.add('in-progress');

      btn.addEventListener('click', () => {
        if (dk > todayKey) return;
        soundFX.tap();
        this.startDaily(dk);
        this.el.modalDaily.classList.add('hidden');
        this._hideSplash();
      });
      frag.appendChild(btn);
    }

    this.el.calGrid.innerHTML = '';
    this.el.calGrid.appendChild(frag);

    // Recent saved daily games
    const saveEntries = Object.entries(saves).sort((a, b) => (b[1]?.savedAt || 0) - (a[1]?.savedAt || 0)).slice(0, 6);
    this.el.dailySavesList.innerHTML = '';
    if (saveEntries.length === 0) {
      const p = document.createElement('p');
      p.className = 'modal-sub';
      p.textContent = t(this.lang, 'daily_no_saves');
      this.el.dailySavesList.appendChild(p);
    } else {
      saveEntries.forEach(([dk, rec]) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.dataset.date = dk;
        item.className = 'daily-save-item';
        const left = document.createElement('span');
        left.textContent = `📅 ${dk} (${rec.puzzle?.size || 6}×${rec.puzzle?.size || 6})`;
        const right = document.createElement('span');
        right.className = 'daily-save-meta';
        right.textContent = `${t(this.lang, 'daily_status_progress')} · ${formatTime(rec.elapsedSec || 0)}`;
        item.appendChild(left);
        item.appendChild(right);
        item.addEventListener('click', () => {
          soundFX.tap();
          this.startDaily(dk);
          this.el.modalDaily.classList.add('hidden');
          this._hideSplash();
        });
        this.el.dailySavesList.appendChild(item);
      });
    }
  }

  openFreeModal() {
    this.el.freeSizeCards.forEach((c) =>
      c.classList.toggle('active', Number(c.dataset.size) === this.freeSize)
    );
    this.el.modalFree.classList.remove('hidden');
  }

  openStatsModal() {
    this._renderStatsModal();
    this.el.modalStats.classList.remove('hidden');
  }

  _renderStatsModal() {
    const items = [
      { label: t(this.lang, 'stat_played'), val: String(this.stats.gamesPlayed || 0) },
      { label: t(this.lang, 'stat_won'), val: String(this.stats.gamesWon || 0) },
      { label: t(this.lang, 'stat_best_time'), val: this.stats.bestTimeSec != null ? formatTime(this.stats.bestTimeSec) : '--:--' },
      { label: t(this.lang, 'stat_stages_cleared'), val: `${Object.keys(this.stats.clearedStages || {}).length} / ${TOTAL_STAGES}` },
      { label: t(this.lang, 'stat_streak'), val: String(this.stats.currentStreak || 0) },
      { label: t(this.lang, 'stat_best_streak'), val: String(this.stats.bestStreak || 0) },
    ];
    this.el.statsGrid.innerHTML = '';
    items.forEach((it) => {
      const card = document.createElement('div');
      card.className = 'stats-card';
      card.innerHTML = `<strong>${it.val}</strong><span>${it.label}</span>`;
      this.el.statsGrid.appendChild(card);
    });
  }

  openSettingsModal() {
    this._syncSettingsUI();
    this.el.modalSettings.classList.remove('hidden');
  }

  _syncSettingsUI() {
    if (this.el.toggleSound) this.el.toggleSound.checked = this.settings.soundEnabled !== false;
    if (this.el.toggleConflicts) this.el.toggleConflicts.checked = this.settings.highlightConflicts !== false;
    this.el.langBtns.forEach((b) => b.classList.toggle('active', b.dataset.lang === this.lang));
    this.el.themeBtns.forEach((b) => b.classList.toggle('active', b.dataset.themeVal === (this.settings.theme || 'dark')));
  }

  showToast(msg) {
    if (!this.el.toast) return;
    this.el.toast.textContent = msg;
    this.el.toast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.el.toast.classList.add('hidden');
    }, 2200);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new AkariApp();
});
