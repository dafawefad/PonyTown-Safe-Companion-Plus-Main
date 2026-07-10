// ==UserScript==
// @name         Pony Town Safe Companion Plus
// @namespace    ash.pony-town.tools
// @version      3.1.0
// @description  Pony Town companion overlay with explicit opt-in companion room creation, owner controls, clan tags, local minigames, public translation, and persistent map-anchored markers.
// @author       Ash
// @match        https://pony.town/*
// @match        https://*.pony.town/*
// @grant        GM_registerMenuCommand
// @grant        GM_xmlhttpRequest
// @connect      api.mymemory.translated.net
// @run-at       document-idle
// ==/UserScript==

(() => {
    'use strict';

    const STORAGE_KEY = 'ponyTownSafeCompanionPlus.v2';

    const defaults = {
        panelX: 20,
        panelY: 100,
        collapsed: false,
        panelVisible: true,
        panelLocked: false,
        panelOpacity: 96,

        dimLevel: 0,
        crosshairEnabled: false,
        gridEnabled: false,

        markerMode: false,
        markerLabel: '',
        markers: [],
        markerTrackingEnabled: true,
        markerTrackingSpeed: 105,
        markerCameraX: 0,
        markerCameraY: 0,
        markerHideOffscreen: true,

        notes: '',

        reminderMinutes: 30,
        reminderEnabled: false,
        notificationsEnabled: false,

        activeTab: 'general'
    };

    function loadSettings() {
        try {
            const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');

            return {
                ...defaults,
                ...parsed,
                markers: Array.isArray(parsed.markers) ? parsed.markers : []
            };
        } catch (error) {
            console.warn('[PT Companion] Failed to load settings:', error);
            return { ...defaults };
        }
    }

    const settings = loadSettings();

    function saveSettings() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
        } catch (error) {
            console.warn('[PT Companion] Failed to save settings:', error);
        }
    }

    function createElement(tag, options = {}) {
        const element = document.createElement(tag);

        if (options.id) {
            element.id = options.id;
        }

        if (options.className) {
            element.className = options.className;
        }

        if (options.text !== undefined) {
            element.textContent = options.text;
        }

        if (options.html !== undefined) {
            element.innerHTML = options.html;
        }

        return element;
    }

    const style = createElement('style');

    style.textContent = `
        #ptsc-panel,
        #ptsc-panel * {
            box-sizing: border-box;
        }

        #ptsc-panel {
            position: fixed;
            left: 20px;
            top: 100px;
            width: 330px;
            z-index: 2147483646;
            color: #f1f1f1;
            background: rgba(20, 22, 28, 0.96);
            border: 1px solid rgba(255, 255, 255, 0.18);
            border-radius: 11px;
            box-shadow: 0 10px 32px rgba(0, 0, 0, 0.48);
            font-family: Arial, sans-serif;
            font-size: 13px;
            overflow: hidden;
            user-select: none;
        }

        #ptsc-header {
            display: flex;
            align-items: center;
            gap: 7px;
            min-height: 42px;
            padding: 7px 8px 7px 11px;
            background: rgba(255, 255, 255, 0.08);
            cursor: move;
        }

        #ptsc-title {
            flex: 1;
            font-weight: 700;
        }

        .ptsc-header-button {
            width: 29px;
            height: 27px;
            padding: 0;
            color: white;
            background: rgba(255, 255, 255, 0.09);
            border: 1px solid rgba(255, 255, 255, 0.15);
            border-radius: 5px;
            cursor: pointer;
        }

        .ptsc-header-button:hover {
            background: rgba(255, 255, 255, 0.17);
        }

        #ptsc-tabs {
            display: flex;
            padding: 6px;
            gap: 4px;
            background: rgba(0, 0, 0, 0.16);
            border-bottom: 1px solid rgba(255, 255, 255, 0.09);
        }

        .ptsc-tab-button {
            flex: 1;
            min-height: 29px;
            padding: 4px;
            color: #d0d0d0;
            background: transparent;
            border: 1px solid transparent;
            border-radius: 5px;
            cursor: pointer;
            font-size: 11px;
        }

        .ptsc-tab-button:hover {
            background: rgba(255, 255, 255, 0.08);
        }

        .ptsc-tab-button.ptsc-active {
            color: white;
            background: rgba(255, 255, 255, 0.12);
            border-color: rgba(255, 255, 255, 0.14);
        }

        #ptsc-content {
            max-height: 68vh;
            padding: 10px;
            overflow-y: auto;
        }

        .ptsc-tab-panel {
            display: none;
        }

        .ptsc-tab-panel.ptsc-active {
            display: block;
        }

        .ptsc-section {
            margin-bottom: 12px;
            padding-bottom: 11px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }

        .ptsc-section:last-child {
            margin-bottom: 0;
            padding-bottom: 0;
            border-bottom: 0;
        }

        .ptsc-label {
            display: block;
            margin-bottom: 6px;
            color: #d4d4d4;
            font-weight: 700;
        }

        .ptsc-small {
            color: #a9a9a9;
            font-size: 11px;
            line-height: 1.4;
        }

        .ptsc-row {
            display: flex;
            gap: 6px;
            margin-top: 6px;
        }

        .ptsc-button {
            flex: 1;
            min-height: 31px;
            padding: 5px 7px;
            color: #f3f3f3;
            background: rgba(255, 255, 255, 0.09);
            border: 1px solid rgba(255, 255, 255, 0.16);
            border-radius: 6px;
            cursor: pointer;
        }

        .ptsc-button:hover {
            background: rgba(255, 255, 255, 0.16);
        }

        .ptsc-button.ptsc-active {
            background: rgba(65, 145, 95, 0.5);
            border-color: rgba(125, 225, 160, 0.6);
        }

        .ptsc-danger {
            background: rgba(150, 55, 55, 0.32);
        }

        .ptsc-danger:hover {
            background: rgba(175, 65, 65, 0.5);
        }

        .ptsc-input,
        .ptsc-textarea,
        .ptsc-select {
            width: 100%;
            padding: 7px;
            color: #f3f3f3;
            background: rgba(0, 0, 0, 0.25);
            border: 1px solid rgba(255, 255, 255, 0.17);
            border-radius: 6px;
            outline: none;
            user-select: text;
        }

        .ptsc-input:focus,
        .ptsc-textarea:focus,
        .ptsc-select:focus {
            border-color: rgba(255, 255, 255, 0.4);
        }

        .ptsc-textarea {
            min-height: 115px;
            resize: vertical;
            font-family: Arial, sans-serif;
        }

        .ptsc-large-display {
            padding: 7px;
            font-family: Consolas, monospace;
            font-size: 20px;
            text-align: center;
            letter-spacing: 1px;
        }

        .ptsc-stat-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 6px;
        }

        .ptsc-stat {
            padding: 8px;
            text-align: center;
            background: rgba(255, 255, 255, 0.06);
            border-radius: 6px;
        }

        .ptsc-stat-name {
            margin-bottom: 4px;
            color: #aaa;
            font-size: 10px;
            text-transform: uppercase;
        }

        .ptsc-stat-value {
            font-family: Consolas, monospace;
            font-size: 16px;
        }

        #ptsc-status {
            min-height: 27px;
            padding: 7px 10px;
            color: #bbb;
            background: rgba(0, 0, 0, 0.17);
            border-top: 1px solid rgba(255, 255, 255, 0.08);
            font-size: 11px;
        }

        #ptsc-dimmer {
            position: fixed;
            inset: 0;
            z-index: 2147483642;
            pointer-events: none;
            background: black;
            opacity: 0;
        }

        #ptsc-grid-overlay {
            position: fixed;
            inset: 0;
            z-index: 2147483643;
            pointer-events: none;
            display: none;
            background-image:
                linear-gradient(rgba(255, 255, 255, 0.12) 1px, transparent 1px),
                linear-gradient(90deg, rgba(255, 255, 255, 0.12) 1px, transparent 1px);
            background-size: 50px 50px;
        }

        #ptsc-crosshair {
            position: fixed;
            left: 50%;
            top: 50%;
            width: 34px;
            height: 34px;
            z-index: 2147483645;
            display: none;
            pointer-events: none;
            transform: translate(-50%, -50%);
        }

        #ptsc-crosshair::before,
        #ptsc-crosshair::after {
            content: '';
            position: absolute;
            background: white;
            box-shadow: 0 0 2px black, 0 0 4px black;
        }

        #ptsc-crosshair::before {
            left: 50%;
            top: 0;
            width: 2px;
            height: 34px;
            transform: translateX(-50%);
        }

        #ptsc-crosshair::after {
            left: 0;
            top: 50%;
            width: 34px;
            height: 2px;
            transform: translateY(-50%);
        }

        .ptsc-marker {
            position: fixed;
            z-index: 2147483644;
            transform: translate(-50%, -50%);
            pointer-events: auto;
            cursor: pointer;
        }

        .ptsc-marker-dot {
            width: 18px;
            height: 18px;
            border: 2px solid white;
            border-radius: 50%;
            background: rgba(255, 255, 255, 0.15);
            box-shadow:
                0 0 0 2px rgba(0, 0, 0, 0.7),
                0 0 10px rgba(255, 255, 255, 0.75);
        }

        .ptsc-marker-label {
            position: absolute;
            left: 50%;
            top: 24px;
            min-width: 40px;
            max-width: 160px;
            padding: 3px 6px;
            color: white;
            background: rgba(0, 0, 0, 0.82);
            border: 1px solid rgba(255, 255, 255, 0.22);
            border-radius: 4px;
            transform: translateX(-50%);
            text-align: center;
            font-size: 10px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        #ptsc-laps {
            max-height: 120px;
            margin-top: 7px;
            overflow-y: auto;
            font-family: Consolas, monospace;
            font-size: 11px;
        }

        .ptsc-lap {
            display: flex;
            justify-content: space-between;
            padding: 4px 6px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.07);
        }

        .ptsc-checkbox-row {
            display: flex;
            align-items: center;
            gap: 7px;
            margin-top: 7px;
        }

        input[type="range"] {
            width: 100%;
        }
    `;

    document.head.appendChild(style);

    const dimmer = createElement('div', { id: 'ptsc-dimmer' });
    const gridOverlay = createElement('div', { id: 'ptsc-grid-overlay' });
    const crosshair = createElement('div', { id: 'ptsc-crosshair' });
    const markerContainer = createElement('div', { id: 'ptsc-marker-container' });

    document.body.append(
        dimmer,
        gridOverlay,
        crosshair,
        markerContainer
    );

    const panel = createElement('div', { id: 'ptsc-panel' });

    panel.innerHTML = `
        <div id="ptsc-header">
            <span id="ptsc-title">Pony Town Companion+</span>

            <button
                id="ptsc-lock"
                class="ptsc-header-button"
                type="button"
                title="Lock panel"
            >
                🔓
            </button>

            <button
                id="ptsc-collapse"
                class="ptsc-header-button"
                type="button"
                title="Collapse"
            >
                −
            </button>

            <button
                id="ptsc-hide"
                class="ptsc-header-button"
                type="button"
                title="Hide panel"
            >
                ×
            </button>
        </div>

        <div id="ptsc-main">
            <div id="ptsc-tabs">
                <button class="ptsc-tab-button" data-tab="general">General</button>
                <button class="ptsc-tab-button" data-tab="timers">Timers</button>
                <button class="ptsc-tab-button" data-tab="visual">Visual</button>
                <button class="ptsc-tab-button" data-tab="notes">Notes</button>
                <button class="ptsc-tab-button" data-tab="settings">Settings</button>
            </div>

            <div id="ptsc-content">
                <section class="ptsc-tab-panel" data-panel="general">
                    <div class="ptsc-section">
                        <span class="ptsc-label">Live information</span>

                        <div class="ptsc-stat-grid">
                            <div class="ptsc-stat">
                                <div class="ptsc-stat-name">Current time</div>
                                <div id="ptsc-clock" class="ptsc-stat-value">
                                    00:00:00
                                </div>
                            </div>

                            <div class="ptsc-stat">
                                <div class="ptsc-stat-name">Browser FPS</div>
                                <div id="ptsc-fps" class="ptsc-stat-value">
                                    0
                                </div>
                            </div>

                            <div class="ptsc-stat">
                                <div class="ptsc-stat-name">Session</div>
                                <div id="ptsc-session-small" class="ptsc-stat-value">
                                    00:00
                                </div>
                            </div>

                            <div class="ptsc-stat">
                                <div class="ptsc-stat-name">Markers</div>
                                <div id="ptsc-marker-count" class="ptsc-stat-value">
                                    0
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="ptsc-section">
                        <span class="ptsc-label">Page controls</span>

                        <div class="ptsc-row">
                            <button id="ptsc-fullscreen" class="ptsc-button" type="button">
                                Fullscreen
                            </button>

                            <button id="ptsc-copy-url" class="ptsc-button" type="button">
                                Copy URL
                            </button>
                        </div>

                        <div class="ptsc-row">
                            <button id="ptsc-reload" class="ptsc-button" type="button">
                                Reload page
                            </button>

                            <button id="ptsc-scroll-top" class="ptsc-button" type="button">
                                Scroll top
                            </button>
                        </div>
                    </div>

                    <div class="ptsc-section">
                        <span class="ptsc-label">Hotkeys</span>

                        <div class="ptsc-small">
                            F8 — show or hide panel<br>
                            F9 — toggle crosshair<br>
                            F10 — toggle grid<br>
                            Alt + click — place a local marker<br>
                            Escape — turn off marker mode
                        </div>
                    </div>
                </section>

                <section class="ptsc-tab-panel" data-panel="timers">
                    <div class="ptsc-section">
                        <span class="ptsc-label">Session timer</span>

                        <div id="ptsc-session-timer" class="ptsc-large-display">
                            00:00:00
                        </div>

                        <div class="ptsc-row">
                            <button id="ptsc-session-toggle" class="ptsc-button" type="button">
                                Pause
                            </button>

                            <button id="ptsc-session-reset" class="ptsc-button" type="button">
                                Reset
                            </button>
                        </div>
                    </div>

                    <div class="ptsc-section">
                        <span class="ptsc-label">Stopwatch</span>

                        <div id="ptsc-stopwatch" class="ptsc-large-display">
                            00:00:00.0
                        </div>

                        <div class="ptsc-row">
                            <button id="ptsc-stopwatch-toggle" class="ptsc-button" type="button">
                                Start
                            </button>

                            <button id="ptsc-stopwatch-lap" class="ptsc-button" type="button">
                                Lap
                            </button>

                            <button id="ptsc-stopwatch-reset" class="ptsc-button" type="button">
                                Reset
                            </button>
                        </div>

                        <div id="ptsc-laps"></div>
                    </div>

                    <div class="ptsc-section">
                        <span class="ptsc-label">Break reminder</span>

                        <label class="ptsc-small" for="ptsc-reminder-minutes">
                            Remind every number of minutes:
                        </label>

                        <input
                            id="ptsc-reminder-minutes"
                            class="ptsc-input"
                            type="number"
                            min="1"
                            max="240"
                            step="1"
                        >

                        <div class="ptsc-row">
                            <button id="ptsc-reminder-toggle" class="ptsc-button" type="button">
                                Start reminder
                            </button>

                            <button id="ptsc-notification-permission" class="ptsc-button" type="button">
                                Notifications
                            </button>
                        </div>

                        <div id="ptsc-reminder-status" class="ptsc-small" style="margin-top: 7px;">
                            Reminder disabled.
                        </div>
                    </div>
                </section>

                <section class="ptsc-tab-panel" data-panel="visual">
                    <div class="ptsc-section">
                        <span class="ptsc-label">Overlays</span>

                        <div class="ptsc-row">
                            <button id="ptsc-crosshair-toggle" class="ptsc-button" type="button">
                                Crosshair
                            </button>

                            <button id="ptsc-grid-toggle" class="ptsc-button" type="button">
                                Grid
                            </button>
                        </div>
                    </div>

                    <div class="ptsc-section">
                        <label class="ptsc-label" for="ptsc-dim-range">
                            Screen dimmer:
                            <span id="ptsc-dim-value">0%</span>
                        </label>

                        <input
                            id="ptsc-dim-range"
                            type="range"
                            min="0"
                            max="75"
                            step="5"
                        >
                    </div>

                    <div class="ptsc-section">
                        <label class="ptsc-label" for="ptsc-marker-label-input">
                            Local markers
                        </label>

                        <input
                            id="ptsc-marker-label-input"
                            class="ptsc-input"
                            type="text"
                            maxlength="40"
                            placeholder="Optional marker label"
                        >

                        <div class="ptsc-row">
                            <button id="ptsc-marker-toggle" class="ptsc-button" type="button">
                                Marker mode
                            </button>

                            <button id="ptsc-undo-marker" class="ptsc-button" type="button">
                                Undo
                            </button>

                            <button id="ptsc-clear-markers" class="ptsc-button" type="button">
                                Clear
                            </button>
                        </div>

                        <div class="ptsc-row">
                            <button id="ptsc-marker-tracking-toggle" class="ptsc-button" type="button">
                                Map tracking: On
                            </button>

                            <button id="ptsc-marker-reanchor" class="ptsc-button" type="button">
                                Re-anchor view
                            </button>
                        </div>

                        <label class="ptsc-small" for="ptsc-marker-speed" style="display:block; margin-top:8px;">
                            Movement calibration:
                            <span id="ptsc-marker-speed-value">105 px/s</span>
                        </label>

                        <input
                            id="ptsc-marker-speed"
                            type="range"
                            min="30"
                            max="240"
                            step="1"
                            style="width:100%;"
                        >

                        <div class="ptsc-row">
                            <button id="ptsc-marker-nudge-left" class="ptsc-button" type="button" title="Move all pins left">←</button>
                            <button id="ptsc-marker-nudge-up" class="ptsc-button" type="button" title="Move all pins up">↑</button>
                            <button id="ptsc-marker-nudge-down" class="ptsc-button" type="button" title="Move all pins down">↓</button>
                            <button id="ptsc-marker-nudge-right" class="ptsc-button" type="button" title="Move all pins right">→</button>
                        </div>

                        <div class="ptsc-small" style="margin-top: 7px;">
                            Enable marker mode and Alt-click to place a world pin. Pins move with estimated WASD/arrow-key travel, disappear when off-screen, and return when you walk back. Adjust the calibration or nudge buttons if collisions or browser zoom cause drift. Double-click a pin to remove it.
                        </div>
                    </div>
                </section>

                <section class="ptsc-tab-panel" data-panel="notes">
                    <div class="ptsc-section">
                        <label class="ptsc-label" for="ptsc-notes">
                            Private local notes
                        </label>

                        <textarea
                            id="ptsc-notes"
                            class="ptsc-textarea"
                            maxlength="10000"
                            placeholder="Write notes here..."
                        ></textarea>

                        <div class="ptsc-row">
                            <button id="ptsc-copy-notes" class="ptsc-button" type="button">
                                Copy notes
                            </button>

                            <button id="ptsc-clear-notes" class="ptsc-button ptsc-danger" type="button">
                                Clear notes
                            </button>
                        </div>

                        <div id="ptsc-note-count" class="ptsc-small" style="margin-top: 6px;">
                            0 / 10000
                        </div>
                    </div>
                </section>

                <section class="ptsc-tab-panel" data-panel="settings">
                    <div class="ptsc-section">
                        <label class="ptsc-label" for="ptsc-opacity-range">
                            Panel opacity:
                            <span id="ptsc-opacity-value">96%</span>
                        </label>

                        <input
                            id="ptsc-opacity-range"
                            type="range"
                            min="45"
                            max="100"
                            step="1"
                        >
                    </div>

                    <div class="ptsc-section">
                        <span class="ptsc-label">Settings backup</span>

                        <div class="ptsc-row">
                            <button id="ptsc-export-settings" class="ptsc-button" type="button">
                                Export
                            </button>

                            <button id="ptsc-import-settings" class="ptsc-button" type="button">
                                Import
                            </button>
                        </div>
                    </div>

                    <div class="ptsc-section">
                        <button
                            id="ptsc-reset-all"
                            class="ptsc-button ptsc-danger"
                            type="button"
                            style="width: 100%;"
                        >
                            Reset all companion settings
                        </button>
                    </div>
                </section>
            </div>

            <div id="ptsc-status">
                F8 shows or hides this panel.
            </div>
        </div>
    `;

    document.body.appendChild(panel);

    const get = selector => panel.querySelector(selector);
    const getAll = selector => [...panel.querySelectorAll(selector)];

    const header = get('#ptsc-header');
    const main = get('#ptsc-main');

    const collapseButton = get('#ptsc-collapse');
    const hideButton = get('#ptsc-hide');
    const lockButton = get('#ptsc-lock');

    const statusElement = get('#ptsc-status');
    const clockElement = get('#ptsc-clock');
    const fpsElement = get('#ptsc-fps');
    const sessionSmallElement = get('#ptsc-session-small');
    const markerCountElement = get('#ptsc-marker-count');

    const sessionTimerElement = get('#ptsc-session-timer');
    const sessionToggleButton = get('#ptsc-session-toggle');
    const sessionResetButton = get('#ptsc-session-reset');

    const stopwatchElement = get('#ptsc-stopwatch');
    const stopwatchToggleButton = get('#ptsc-stopwatch-toggle');
    const stopwatchLapButton = get('#ptsc-stopwatch-lap');
    const stopwatchResetButton = get('#ptsc-stopwatch-reset');
    const lapsElement = get('#ptsc-laps');

    const reminderMinutesInput = get('#ptsc-reminder-minutes');
    const reminderToggleButton = get('#ptsc-reminder-toggle');
    const reminderStatusElement = get('#ptsc-reminder-status');
    const notificationButton = get('#ptsc-notification-permission');

    const crosshairToggleButton = get('#ptsc-crosshair-toggle');
    const gridToggleButton = get('#ptsc-grid-toggle');
    const dimRange = get('#ptsc-dim-range');
    const dimValue = get('#ptsc-dim-value');

    const markerLabelInput = get('#ptsc-marker-label-input');
    const markerToggleButton = get('#ptsc-marker-toggle');
    const undoMarkerButton = get('#ptsc-undo-marker');
    const clearMarkersButton = get('#ptsc-clear-markers');
    const markerTrackingToggleButton = get('#ptsc-marker-tracking-toggle');
    const markerReanchorButton = get('#ptsc-marker-reanchor');
    const markerSpeedRange = get('#ptsc-marker-speed');
    const markerSpeedValue = get('#ptsc-marker-speed-value');
    const markerNudgeLeftButton = get('#ptsc-marker-nudge-left');
    const markerNudgeUpButton = get('#ptsc-marker-nudge-up');
    const markerNudgeDownButton = get('#ptsc-marker-nudge-down');
    const markerNudgeRightButton = get('#ptsc-marker-nudge-right');

    const notesElement = get('#ptsc-notes');
    const noteCountElement = get('#ptsc-note-count');

    const opacityRange = get('#ptsc-opacity-range');
    const opacityValue = get('#ptsc-opacity-value');

    let statusTimeout = null;

    function showStatus(message) {
        statusElement.textContent = message;

        clearTimeout(statusTimeout);

        statusTimeout = setTimeout(() => {
            statusElement.textContent = 'F8 shows or hides this panel.';
        }, 3000);
    }

    function clamp(value, minimum, maximum) {
        return Math.min(Math.max(value, minimum), maximum);
    }

    function clampPanelPosition(x, y) {
        return {
            x: clamp(x, 0, Math.max(0, window.innerWidth - panel.offsetWidth)),
            y: clamp(y, 0, Math.max(0, window.innerHeight - panel.offsetHeight))
        };
    }

    function applyPanelPosition() {
        const position = clampPanelPosition(
            Number(settings.panelX) || 0,
            Number(settings.panelY) || 0
        );

        settings.panelX = position.x;
        settings.panelY = position.y;

        panel.style.left = `${position.x}px`;
        panel.style.top = `${position.y}px`;
    }

    function applyPanelVisibility() {
        panel.style.display = settings.panelVisible ? '' : 'none';
    }

    function applyCollapsedState() {
        main.hidden = Boolean(settings.collapsed);
        collapseButton.textContent = settings.collapsed ? '+' : '−';
        collapseButton.title = settings.collapsed ? 'Expand' : 'Collapse';
    }

    function applyLockState() {
        lockButton.textContent = settings.panelLocked ? '🔒' : '🔓';
        lockButton.title = settings.panelLocked
            ? 'Unlock panel'
            : 'Lock panel';

        header.style.cursor = settings.panelLocked ? 'default' : 'move';
    }

    function applyPanelOpacity() {
        const opacity = clamp(Number(settings.panelOpacity) || 96, 45, 100);

        settings.panelOpacity = opacity;
        opacityRange.value = String(opacity);
        opacityValue.textContent = `${opacity}%`;
        panel.style.opacity = String(opacity / 100);
    }

    function applyDimmer() {
        const level = clamp(Number(settings.dimLevel) || 0, 0, 75);

        settings.dimLevel = level;
        dimRange.value = String(level);
        dimValue.textContent = `${level}%`;
        dimmer.style.opacity = String(level / 100);
    }

    function applyCrosshair() {
        crosshair.style.display = settings.crosshairEnabled ? 'block' : 'none';

        crosshairToggleButton.classList.toggle(
            'ptsc-active',
            settings.crosshairEnabled
        );

        crosshairToggleButton.textContent = settings.crosshairEnabled
            ? 'Crosshair: On'
            : 'Crosshair: Off';
    }

    function applyGrid() {
        gridOverlay.style.display = settings.gridEnabled ? 'block' : 'none';

        gridToggleButton.classList.toggle(
            'ptsc-active',
            settings.gridEnabled
        );

        gridToggleButton.textContent = settings.gridEnabled
            ? 'Grid: On'
            : 'Grid: Off';
    }

    function applyMarkerMode() {
        markerToggleButton.classList.toggle(
            'ptsc-active',
            settings.markerMode
        );

        markerToggleButton.textContent = settings.markerMode
            ? 'Marker: On'
            : 'Marker: Off';
    }

    function applyActiveTab() {
        getAll('.ptsc-tab-button').forEach(button => {
            button.classList.toggle(
                'ptsc-active',
                button.dataset.tab === settings.activeTab
            );
        });

        getAll('.ptsc-tab-panel').forEach(tabPanel => {
            tabPanel.classList.toggle(
                'ptsc-active',
                tabPanel.dataset.panel === settings.activeTab
            );
        });
    }

    function updateNoteCounter() {
        noteCountElement.textContent =
            `${notesElement.value.length} / 10000`;
    }

    function formatDuration(milliseconds, includeTenths = false) {
        const safeMilliseconds = Math.max(0, milliseconds);
        const totalSeconds = Math.floor(safeMilliseconds / 1000);

        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        const base = [hours, minutes, seconds]
            .map(value => String(value).padStart(2, '0'))
            .join(':');

        if (!includeTenths) {
            return base;
        }

        const tenths = Math.floor((safeMilliseconds % 1000) / 100);
        return `${base}.${tenths}`;
    }

    function formatShortDuration(milliseconds) {
        const totalMinutes = Math.floor(milliseconds / 60000);
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;

        return [hours, minutes]
            .map(value => String(value).padStart(2, '0'))
            .join(':');
    }

    let sessionRunning = true;
    let sessionStartedAt = performance.now();
    let sessionAccumulated = 0;

    function getSessionTime() {
        if (!sessionRunning) {
            return sessionAccumulated;
        }

        return sessionAccumulated + performance.now() - sessionStartedAt;
    }

    function toggleSessionTimer() {
        if (sessionRunning) {
            sessionAccumulated += performance.now() - sessionStartedAt;
            sessionRunning = false;
            sessionToggleButton.textContent = 'Resume';
            showStatus('Session timer paused.');
        } else {
            sessionStartedAt = performance.now();
            sessionRunning = true;
            sessionToggleButton.textContent = 'Pause';
            showStatus('Session timer resumed.');
        }
    }

    function resetSessionTimer() {
        sessionAccumulated = 0;
        sessionStartedAt = performance.now();
        sessionRunning = true;
        sessionToggleButton.textContent = 'Pause';
        showStatus('Session timer reset.');
    }

    let stopwatchRunning = false;
    let stopwatchStartedAt = 0;
    let stopwatchAccumulated = 0;
    let stopwatchLaps = [];

    function getStopwatchTime() {
        if (!stopwatchRunning) {
            return stopwatchAccumulated;
        }

        return stopwatchAccumulated + performance.now() - stopwatchStartedAt;
    }

    function toggleStopwatch() {
        if (stopwatchRunning) {
            stopwatchAccumulated += performance.now() - stopwatchStartedAt;
            stopwatchRunning = false;
            stopwatchToggleButton.textContent = 'Start';
            showStatus('Stopwatch paused.');
        } else {
            stopwatchStartedAt = performance.now();
            stopwatchRunning = true;
            stopwatchToggleButton.textContent = 'Pause';
            showStatus('Stopwatch started.');
        }
    }

    function addStopwatchLap() {
        const time = getStopwatchTime();

        if (time <= 0) {
            showStatus('Start the stopwatch before adding a lap.');
            return;
        }

        stopwatchLaps.unshift(time);
        renderStopwatchLaps();
        showStatus(`Lap ${stopwatchLaps.length} recorded.`);
    }

    function resetStopwatch() {
        stopwatchRunning = false;
        stopwatchStartedAt = 0;
        stopwatchAccumulated = 0;
        stopwatchLaps = [];

        stopwatchToggleButton.textContent = 'Start';
        renderStopwatchLaps();
        showStatus('Stopwatch reset.');
    }

    function renderStopwatchLaps() {
        lapsElement.replaceChildren();

        stopwatchLaps.forEach((time, reverseIndex) => {
            const lapNumber = stopwatchLaps.length - reverseIndex;

            const row = createElement('div', {
                className: 'ptsc-lap'
            });

            row.innerHTML = `
                <span>Lap ${lapNumber}</span>
                <span>${formatDuration(time, true)}</span>
            `;

            lapsElement.appendChild(row);
        });
    }

    let reminderStartedAt = performance.now();

    function updateReminderInterface() {
        reminderMinutesInput.value = String(settings.reminderMinutes);

        reminderToggleButton.classList.toggle(
            'ptsc-active',
            settings.reminderEnabled
        );

        reminderToggleButton.textContent = settings.reminderEnabled
            ? 'Stop reminder'
            : 'Start reminder';

        notificationButton.classList.toggle(
            'ptsc-active',
            settings.notificationsEnabled
        );

        if (!settings.reminderEnabled) {
            reminderStatusElement.textContent = 'Reminder disabled.';
            return;
        }

        reminderStatusElement.textContent =
            `Reminder active every ${settings.reminderMinutes} minute(s).`;
    }

    function toggleReminder() {
        settings.reminderEnabled = !settings.reminderEnabled;
        reminderStartedAt = performance.now();

        saveSettings();
        updateReminderInterface();

        showStatus(
            settings.reminderEnabled
                ? 'Break reminder started.'
                : 'Break reminder stopped.'
        );
    }

    async function requestNotificationPermission() {
        if (!('Notification' in window)) {
            showStatus('Browser notifications are not supported.');
            return;
        }

        try {
            const permission = await Notification.requestPermission();

            settings.notificationsEnabled = permission === 'granted';
            saveSettings();
            updateReminderInterface();

            showStatus(
                permission === 'granted'
                    ? 'Notifications enabled.'
                    : 'Notification permission was not granted.'
            );
        } catch (error) {
            console.error('[PT Companion] Notification error:', error);
            showStatus('Could not request notification permission.');
        }
    }

    function playReminderSound() {
        try {
            const AudioContextClass =
                window.AudioContext || window.webkitAudioContext;

            if (!AudioContextClass) {
                return;
            }

            const audioContext = new AudioContextClass();
            const oscillator = audioContext.createOscillator();
            const gain = audioContext.createGain();

            oscillator.frequency.value = 640;
            gain.gain.value = 0.08;

            oscillator.connect(gain);
            gain.connect(audioContext.destination);

            oscillator.start();

            setTimeout(() => {
                oscillator.stop();
                audioContext.close();
            }, 220);
        } catch (error) {
            console.warn('[PT Companion] Could not play reminder:', error);
        }
    }

    function triggerReminder() {
        playReminderSound();

        if (
            settings.notificationsEnabled &&
            'Notification' in window &&
            Notification.permission === 'granted'
        ) {
            new Notification('Pony Town break reminder', {
                body: 'Consider stretching, drinking water, or resting your eyes.'
            });
        }

        showStatus('Break reminder: consider taking a short break.');
    }

    function checkReminder() {
        if (!settings.reminderEnabled) {
            return;
        }

        const minutes = clamp(
            Number(settings.reminderMinutes) || 30,
            1,
            240
        );

        const interval = minutes * 60 * 1000;

        if (performance.now() - reminderStartedAt >= interval) {
            reminderStartedAt = performance.now();
            triggerReminder();
        }
    }

    function generateMarkerId() {
        return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }

    const markerElements = new Map();
    const markerMovementKeys = new Set();
    let markerTrackingLastFrame = performance.now();
    let markerTrackingLastSavedAt = performance.now();
    let markerViewportWidth = window.innerWidth;
    let markerViewportHeight = window.innerHeight;

    function isTypingTarget(target) {
        return (
            target instanceof HTMLInputElement ||
            target instanceof HTMLTextAreaElement ||
            target instanceof HTMLSelectElement ||
            target?.isContentEditable
        );
    }

    function migrateMarkersToWorldCoordinates() {
        let changed = false;

        settings.markers.forEach(marker => {
            if (
                Number.isFinite(Number(marker.worldX)) &&
                Number.isFinite(Number(marker.worldY))
            ) {
                marker.worldX = Number(marker.worldX);
                marker.worldY = Number(marker.worldY);
                return;
            }

            const oldX = Number(marker.x);
            const oldY = Number(marker.y);

            marker.worldX = Number(settings.markerCameraX || 0) +
                (Number.isFinite(oldX) ? oldX / 100 * window.innerWidth : window.innerWidth / 2);

            marker.worldY = Number(settings.markerCameraY || 0) +
                (Number.isFinite(oldY) ? oldY / 100 * window.innerHeight : window.innerHeight / 2);

            marker.anchor = 'estimated-world';
            changed = true;
        });

        if (changed) {
            saveSettings();
        }
    }

    function markerScreenPosition(marker) {
        return {
            x: Number(marker.worldX) - Number(settings.markerCameraX || 0),
            y: Number(marker.worldY) - Number(settings.markerCameraY || 0)
        };
    }

    function updateMarkerPositions() {
        const margin = 80;

        settings.markers.forEach(marker => {
            const markerElement = markerElements.get(marker.id);

            if (!markerElement) {
                return;
            }

            const position = markerScreenPosition(marker);
            const offscreen = (
                position.x < -margin ||
                position.x > window.innerWidth + margin ||
                position.y < -margin ||
                position.y > window.innerHeight + margin
            );

            markerElement.style.left = `${position.x}px`;
            markerElement.style.top = `${position.y}px`;
            markerElement.style.display = (
                settings.markerHideOffscreen && offscreen
                    ? 'none'
                    : ''
            );
        });
    }

    function renderMarkers() {
        markerContainer.replaceChildren();
        markerElements.clear();
        migrateMarkersToWorldCoordinates();

        settings.markers.forEach(marker => {
            const markerElement = createElement('div', {
                className: 'ptsc-marker'
            });

            markerElement.dataset.markerId = marker.id;

            const dot = createElement('div', {
                className: 'ptsc-marker-dot'
            });

            markerElement.appendChild(dot);

            if (marker.label) {
                const label = createElement('div', {
                    className: 'ptsc-marker-label',
                    text: marker.label
                });

                markerElement.appendChild(label);
            }

            markerElement.title = 'World-anchored local pin. Double-click to remove.';

            markerElement.addEventListener('dblclick', event => {
                event.preventDefault();
                event.stopPropagation();

                settings.markers = settings.markers.filter(
                    savedMarker => savedMarker.id !== marker.id
                );

                saveSettings();
                renderMarkers();
                showStatus('Marker removed.');
            });

            markerElements.set(marker.id, markerElement);
            markerContainer.appendChild(markerElement);
        });

        markerCountElement.textContent = String(settings.markers.length);
        updateMarkerPositions();
    }

    function placeMarker(clientX, clientY) {
        settings.markers.push({
            id: generateMarkerId(),
            worldX: Number(settings.markerCameraX || 0) + clientX,
            worldY: Number(settings.markerCameraY || 0) + clientY,
            anchor: 'estimated-world',
            label: settings.markerLabel.trim()
        });

        saveSettings();
        renderMarkers();
        showStatus('World-anchored marker placed.');
    }

    function undoMarker() {
        if (settings.markers.length === 0) {
            showStatus('There are no markers to undo.');
            return;
        }

        settings.markers.pop();
        saveSettings();
        renderMarkers();
        showStatus('Last marker removed.');
    }

    function clearMarkers() {
        if (settings.markers.length === 0) {
            showStatus('There are no markers to clear.');
            return;
        }

        settings.markers = [];
        saveSettings();
        renderMarkers();
        showStatus('All local markers cleared.');
    }

    function applyMarkerTrackingInterface() {
        settings.markerTrackingSpeed = clamp(
            Number(settings.markerTrackingSpeed) || 105,
            30,
            240
        );

        markerTrackingToggleButton.classList.toggle(
            'ptsc-active',
            settings.markerTrackingEnabled
        );

        markerTrackingToggleButton.textContent = settings.markerTrackingEnabled
            ? 'Map tracking: On'
            : 'Map tracking: Off';

        markerSpeedRange.value = String(settings.markerTrackingSpeed);
        markerSpeedValue.textContent = `${settings.markerTrackingSpeed} px/s`;
    }

    function reanchorMarkerView() {
        const cameraX = Number(settings.markerCameraX || 0);
        const cameraY = Number(settings.markerCameraY || 0);

        settings.markers.forEach(marker => {
            marker.worldX = Number(marker.worldX) - cameraX;
            marker.worldY = Number(marker.worldY) - cameraY;
        });

        settings.markerCameraX = 0;
        settings.markerCameraY = 0;
        markerMovementKeys.clear();

        saveSettings();
        updateMarkerPositions();
        showStatus('Marker tracking re-anchored to the current view.');
    }

    function nudgeMarkerField(deltaX, deltaY) {
        settings.markers.forEach(marker => {
            marker.worldX = Number(marker.worldX) + deltaX;
            marker.worldY = Number(marker.worldY) + deltaY;
        });

        saveSettings();
        updateMarkerPositions();
        showStatus('Marker field nudged.');
    }

    function updateMarkerTracking(now) {
        const elapsedSeconds = Math.min(
            Math.max(0, now - markerTrackingLastFrame) / 1000,
            0.1
        );

        markerTrackingLastFrame = now;

        if (
            !settings.markerTrackingEnabled ||
            document.hidden ||
            markerMovementKeys.size === 0
        ) {
            return;
        }

        let horizontal = 0;
        let vertical = 0;

        if (markerMovementKeys.has('KeyA') || markerMovementKeys.has('ArrowLeft')) {
            horizontal -= 1;
        }

        if (markerMovementKeys.has('KeyD') || markerMovementKeys.has('ArrowRight')) {
            horizontal += 1;
        }

        if (markerMovementKeys.has('KeyW') || markerMovementKeys.has('ArrowUp')) {
            vertical -= 1;
        }

        if (markerMovementKeys.has('KeyS') || markerMovementKeys.has('ArrowDown')) {
            vertical += 1;
        }

        if (horizontal === 0 && vertical === 0) {
            return;
        }

        const length = Math.hypot(horizontal, vertical) || 1;
        const distance = Number(settings.markerTrackingSpeed || 105) * elapsedSeconds;

        settings.markerCameraX = Number(settings.markerCameraX || 0) +
            horizontal / length * distance;

        settings.markerCameraY = Number(settings.markerCameraY || 0) +
            vertical / length * distance;

        updateMarkerPositions();

        if (now - markerTrackingLastSavedAt >= 1000) {
            markerTrackingLastSavedAt = now;
            saveSettings();
        }
    }

    async function copyText(text, successMessage) {
        try {
            await navigator.clipboard.writeText(text);
            showStatus(successMessage);
        } catch (error) {
            console.warn('[PT Companion] Clipboard failed:', error);
            window.prompt('Copy this text:', text);
        }
    }

    async function toggleFullscreen() {
        try {
            if (document.fullscreenElement) {
                await document.exitFullscreen();
                showStatus('Fullscreen disabled.');
            } else {
                await document.documentElement.requestFullscreen();
                showStatus('Fullscreen enabled.');
            }
        } catch (error) {
            console.error('[PT Companion] Fullscreen failed:', error);
            showStatus('Fullscreen request was blocked.');
        }
    }

    function exportSettings() {
        const exported = JSON.stringify(settings, null, 2);
        copyText(exported, 'Companion settings copied.');
    }

    function importSettings() {
        const input = window.prompt(
            'Paste exported companion settings:'
        );

        if (!input) {
            return;
        }

        try {
            const imported = JSON.parse(input);

            Object.assign(settings, defaults, imported);

            if (!Array.isArray(settings.markers)) {
                settings.markers = [];
            }

            saveSettings();
            applyAllSettings();
            showStatus('Settings imported.');
        } catch (error) {
            console.error('[PT Companion] Import failed:', error);
            showStatus('Invalid settings data.');
        }
    }

    function resetAllSettings() {
        const confirmed = window.confirm(
            'Reset all Pony Town Companion settings, notes, and markers?'
        );

        if (!confirmed) {
            return;
        }

        localStorage.removeItem(STORAGE_KEY);
        location.reload();
    }

    function applyAllSettings() {
        applyPanelPosition();
        applyPanelVisibility();
        applyCollapsedState();
        applyLockState();
        applyPanelOpacity();
        applyDimmer();
        applyCrosshair();
        applyGrid();
        applyMarkerMode();
        applyMarkerTrackingInterface();
        applyActiveTab();

        markerLabelInput.value = settings.markerLabel;
        notesElement.value = settings.notes;

        updateNoteCounter();
        updateReminderInterface();
        renderMarkers();
    }

    getAll('.ptsc-tab-button').forEach(button => {
        button.addEventListener('click', () => {
            settings.activeTab = button.dataset.tab;
            applyActiveTab();
            saveSettings();
        });
    });

    collapseButton.addEventListener('click', event => {
        event.stopPropagation();

        settings.collapsed = !settings.collapsed;
        applyCollapsedState();
        saveSettings();
    });

    hideButton.addEventListener('click', event => {
        event.stopPropagation();

        settings.panelVisible = false;
        applyPanelVisibility();
        saveSettings();
    });

    lockButton.addEventListener('click', event => {
        event.stopPropagation();

        settings.panelLocked = !settings.panelLocked;
        applyLockState();
        saveSettings();

        showStatus(
            settings.panelLocked
                ? 'Panel position locked.'
                : 'Panel position unlocked.'
        );
    });

    get('#ptsc-fullscreen').addEventListener('click', toggleFullscreen);

    get('#ptsc-copy-url').addEventListener('click', () => {
        copyText(location.href, 'Current URL copied.');
    });

    get('#ptsc-reload').addEventListener('click', () => {
        location.reload();
    });

    get('#ptsc-scroll-top').addEventListener('click', () => {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });

        showStatus('Scrolled to the top.');
    });

    sessionToggleButton.addEventListener('click', toggleSessionTimer);
    sessionResetButton.addEventListener('click', resetSessionTimer);

    stopwatchToggleButton.addEventListener('click', toggleStopwatch);
    stopwatchLapButton.addEventListener('click', addStopwatchLap);
    stopwatchResetButton.addEventListener('click', resetStopwatch);

    reminderToggleButton.addEventListener('click', toggleReminder);
    notificationButton.addEventListener(
        'click',
        requestNotificationPermission
    );

    reminderMinutesInput.addEventListener('change', () => {
        settings.reminderMinutes = clamp(
            Number(reminderMinutesInput.value) || 30,
            1,
            240
        );

        reminderStartedAt = performance.now();

        saveSettings();
        updateReminderInterface();
    });

    crosshairToggleButton.addEventListener('click', () => {
        settings.crosshairEnabled = !settings.crosshairEnabled;
        applyCrosshair();
        saveSettings();
    });

    gridToggleButton.addEventListener('click', () => {
        settings.gridEnabled = !settings.gridEnabled;
        applyGrid();
        saveSettings();
    });

    dimRange.addEventListener('input', () => {
        settings.dimLevel = Number(dimRange.value);
        applyDimmer();
        saveSettings();
    });

    markerToggleButton.addEventListener('click', () => {
        settings.markerMode = !settings.markerMode;
        applyMarkerMode();
        saveSettings();

        showStatus(
            settings.markerMode
                ? 'Marker mode enabled. Alt-click to place markers.'
                : 'Marker mode disabled.'
        );
    });

    markerLabelInput.addEventListener('input', () => {
        settings.markerLabel = markerLabelInput.value;
        saveSettings();
    });

    undoMarkerButton.addEventListener('click', undoMarker);
    clearMarkersButton.addEventListener('click', clearMarkers);

    markerTrackingToggleButton.addEventListener('click', () => {
        settings.markerTrackingEnabled = !settings.markerTrackingEnabled;
        markerMovementKeys.clear();
        applyMarkerTrackingInterface();
        saveSettings();

        showStatus(
            settings.markerTrackingEnabled
                ? 'Estimated map tracking enabled.'
                : 'Map tracking disabled; pins will remain fixed on the screen.'
        );
    });

    markerReanchorButton.addEventListener('click', reanchorMarkerView);

    markerSpeedRange.addEventListener('input', () => {
        settings.markerTrackingSpeed = clamp(
            Number(markerSpeedRange.value) || 105,
            30,
            240
        );

        applyMarkerTrackingInterface();
        saveSettings();
    });

    markerNudgeLeftButton.addEventListener('click', () => nudgeMarkerField(-20, 0));
    markerNudgeUpButton.addEventListener('click', () => nudgeMarkerField(0, -20));
    markerNudgeDownButton.addEventListener('click', () => nudgeMarkerField(0, 20));
    markerNudgeRightButton.addEventListener('click', () => nudgeMarkerField(20, 0));

    notesElement.addEventListener('input', () => {
        settings.notes = notesElement.value;
        updateNoteCounter();
        saveSettings();
    });

    get('#ptsc-copy-notes').addEventListener('click', () => {
        copyText(notesElement.value, 'Notes copied.');
    });

    get('#ptsc-clear-notes').addEventListener('click', () => {
        if (!notesElement.value) {
            showStatus('Notes are already empty.');
            return;
        }

        const confirmed = window.confirm('Clear all saved notes?');

        if (!confirmed) {
            return;
        }

        notesElement.value = '';
        settings.notes = '';

        updateNoteCounter();
        saveSettings();
        showStatus('Notes cleared.');
    });

    opacityRange.addEventListener('input', () => {
        settings.panelOpacity = Number(opacityRange.value);
        applyPanelOpacity();
        saveSettings();
    });

    get('#ptsc-export-settings').addEventListener(
        'click',
        exportSettings
    );

    get('#ptsc-import-settings').addEventListener(
        'click',
        importSettings
    );

    get('#ptsc-reset-all').addEventListener(
        'click',
        resetAllSettings
    );

    document.addEventListener('click', event => {
        if (!settings.markerMode || !event.altKey) {
            return;
        }

        if (panel.contains(event.target)) {
            return;
        }

        if (event.target.closest?.('.ptsc-marker')) {
            return;
        }

        event.preventDefault();
        placeMarker(event.clientX, event.clientY);
    }, true);

    document.addEventListener('keydown', event => {
        const target = event.target;

        const isTyping =
            target instanceof HTMLInputElement ||
            target instanceof HTMLTextAreaElement ||
            target instanceof HTMLSelectElement ||
            target?.isContentEditable;

        if (event.key === 'F8') {
            event.preventDefault();

            settings.panelVisible = !settings.panelVisible;
            applyPanelVisibility();
            saveSettings();
            return;
        }

        if (isTyping) {
            markerMovementKeys.clear();
            return;
        }

        if (
            settings.markerTrackingEnabled &&
            ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)
        ) {
            markerMovementKeys.add(event.code);
        }

        if (event.key === 'F9') {
            event.preventDefault();

            settings.crosshairEnabled = !settings.crosshairEnabled;
            applyCrosshair();
            saveSettings();
        }

        if (event.key === 'F10') {
            event.preventDefault();

            settings.gridEnabled = !settings.gridEnabled;
            applyGrid();
            saveSettings();
        }

        if (event.key === 'Escape' && settings.markerMode) {
            settings.markerMode = false;
            applyMarkerMode();
            saveSettings();
            showStatus('Marker mode disabled.');
        }
    });

    document.addEventListener('keyup', event => {
        if (
            ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)
        ) {
            markerMovementKeys.delete(event.code);
            saveSettings();
        }
    }, true);

    window.addEventListener('blur', () => {
        markerMovementKeys.clear();
        saveSettings();
    });

    document.addEventListener('focusin', event => {
        if (isTypingTarget(event.target)) {
            markerMovementKeys.clear();
        }
    }, true);

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            markerMovementKeys.clear();
            saveSettings();
        }
    });

    let dragging = false;
    let dragOffsetX = 0;
    let dragOffsetY = 0;

    header.addEventListener('pointerdown', event => {
        if (settings.panelLocked) {
            return;
        }

        if (event.target.closest('button')) {
            return;
        }

        dragging = true;
        dragOffsetX = event.clientX - panel.offsetLeft;
        dragOffsetY = event.clientY - panel.offsetTop;

        header.setPointerCapture(event.pointerId);
    });

    header.addEventListener('pointermove', event => {
        if (!dragging) {
            return;
        }

        const position = clampPanelPosition(
            event.clientX - dragOffsetX,
            event.clientY - dragOffsetY
        );

        panel.style.left = `${position.x}px`;
        panel.style.top = `${position.y}px`;

        settings.panelX = position.x;
        settings.panelY = position.y;
    });

    header.addEventListener('pointerup', event => {
        if (!dragging) {
            return;
        }

        dragging = false;

        try {
            header.releasePointerCapture(event.pointerId);
        } catch {
            // Pointer capture may already have been released.
        }

        saveSettings();
    });

    window.addEventListener('resize', () => {
        const widthDifference = window.innerWidth - markerViewportWidth;
        const heightDifference = window.innerHeight - markerViewportHeight;

        settings.markerCameraX = Number(settings.markerCameraX || 0) - widthDifference / 2;
        settings.markerCameraY = Number(settings.markerCameraY || 0) - heightDifference / 2;

        markerViewportWidth = window.innerWidth;
        markerViewportHeight = window.innerHeight;

        applyPanelPosition();
        updateMarkerPositions();
        saveSettings();
    });

    let fpsFrames = 0;
    let fpsLastUpdate = performance.now();
    let displayedFps = 0;

    function animationLoop(now) {
        fpsFrames++;
        updateMarkerTracking(now);

        if (now - fpsLastUpdate >= 1000) {
            displayedFps = Math.round(
                fpsFrames * 1000 / (now - fpsLastUpdate)
            );

            fpsFrames = 0;
            fpsLastUpdate = now;
            fpsElement.textContent = String(displayedFps);
        }

        const sessionTime = getSessionTime();

        sessionTimerElement.textContent = formatDuration(sessionTime);
        sessionSmallElement.textContent = formatShortDuration(sessionTime);
        stopwatchElement.textContent = formatDuration(
            getStopwatchTime(),
            true
        );

        requestAnimationFrame(animationLoop);
    }

    setInterval(() => {
        clockElement.textContent = new Date().toLocaleTimeString();
        checkReminder();
    }, 1000);

    GM_registerMenuCommand('Show or hide companion panel', () => {
        settings.panelVisible = !settings.panelVisible;
        applyPanelVisibility();
        saveSettings();
    });

    GM_registerMenuCommand('Toggle crosshair', () => {
        settings.crosshairEnabled = !settings.crosshairEnabled;
        applyCrosshair();
        saveSettings();
    });

    GM_registerMenuCommand('Toggle grid overlay', () => {
        settings.gridEnabled = !settings.gridEnabled;
        applyGrid();
        saveSettings();
    });

    GM_registerMenuCommand('Clear local markers', clearMarkers);
    GM_registerMenuCommand('Reset session timer', resetSessionTimer);

    applyAllSettings();
    requestAnimationFrame(animationLoop);

/*
 * Companion Network tab
 *
 * Mutual, opt-in presence for users running the same userscript.
 * This feature does not inspect Pony Town entities, coordinates, chat,
 * account data, sockets, or internal game services.
 *
 * Internet presence requires the separate WebSocket relay server.
 * Local test mode works only between tabs/windows in the same browser profile.
 */

(() => {
    'use strict';

    const NETWORK_VERSION = '3.1.0';
    const HEARTBEAT_INTERVAL_MS = 15000;
    const LOCAL_HEARTBEAT_INTERVAL_MS = 5000;
    const MEMBER_TIMEOUT_MS = 22000;
    const MAX_MEMBERS_RENDERED = 100;

    const createNetworkId = () => {
        if (globalThis.crypto?.randomUUID) {
            return globalThis.crypto.randomUUID();
        }

        return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    };

    if (!settings.network || typeof settings.network !== 'object') {
        settings.network = {};
    }

    Object.assign(settings.network, {
        clientId:
            typeof settings.network.clientId === 'string' &&
            settings.network.clientId.length >= 8
                ? settings.network.clientId
                : createNetworkId(),

        relayUrl:
            typeof settings.network.relayUrl === 'string'
                ? settings.network.relayUrl
                : '',

        roomCode:
            typeof settings.network.roomCode === 'string'
                ? settings.network.roomCode
                : '',

        displayName:
            typeof settings.network.displayName === 'string'
                ? settings.network.displayName
                : '',

        clanTag:
            typeof settings.network.clanTag === 'string'
                ? settings.network.clanTag
                : '',

        status:
            typeof settings.network.status === 'string'
                ? settings.network.status
                : '',

        profileUrl:
            typeof settings.network.profileUrl === 'string'
                ? settings.network.profileUrl
                : '',

        autoReconnect:
            settings.network.autoReconnect !== false,

        showRosterOverlay:
            settings.network.showRosterOverlay !== false,

        shareClanTag:
            settings.network.shareClanTag !== false,

        localTestMode:
            Boolean(settings.network.localTestMode)
    });

    const sessionId = createNetworkId();
    const memberId = `${settings.network.clientId}:${sessionId}`;

    const networkStyle = createElement('style');
    networkStyle.textContent = `
        #ptsc-tabs {
            flex-wrap: wrap;
        }

        #ptsc-tabs .ptsc-tab-button {
            min-width: 72px;
        }

        #ptsc-network-roster-overlay {
            position: fixed;
            right: 14px;
            top: 14px;
            z-index: 2147483641;
            display: none;
            width: min(290px, calc(100vw - 28px));
            max-height: 38vh;
            overflow: auto;
            padding: 8px;
            color: #f4f4f4;
            background: rgba(17, 19, 24, 0.86);
            border: 1px solid rgba(255, 255, 255, 0.18);
            border-radius: 9px;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.38);
            backdrop-filter: blur(5px);
            pointer-events: none;
            font-family: Arial, sans-serif;
            font-size: 12px;
        }

        #ptsc-network-roster-title {
            margin-bottom: 6px;
            color: #cfcfcf;
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 0.08em;
            text-transform: uppercase;
        }

        .ptsc-network-overlay-member,
        .ptsc-network-member {
            display: flex;
            align-items: center;
            gap: 7px;
            min-width: 0;
        }

        .ptsc-network-overlay-member + .ptsc-network-overlay-member {
            margin-top: 4px;
        }

        .ptsc-network-dot {
            flex: 0 0 auto;
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: #63d88f;
            box-shadow: 0 0 7px rgba(99, 216, 143, 0.7);
        }

        .ptsc-network-tag {
            flex: 0 0 auto;
            max-width: 84px;
            padding: 2px 5px;
            overflow: hidden;
            color: #f7f7f7;
            background: rgba(90, 135, 225, 0.38);
            border: 1px solid rgba(135, 170, 240, 0.52);
            border-radius: 4px;
            font-size: 10px;
            font-weight: 700;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .ptsc-network-name {
            min-width: 0;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .ptsc-network-self-label {
            color: #9d9d9d;
            font-size: 10px;
        }

        #ptsc-network-members {
            max-height: 260px;
            overflow-y: auto;
        }

        .ptsc-network-member-card {
            padding: 8px;
            margin-top: 6px;
            background: rgba(255, 255, 255, 0.055);
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: 7px;
            cursor: pointer;
            transition: background 120ms ease, border-color 120ms ease;
        }

        .ptsc-network-member-card:hover,
        .ptsc-network-member-card:focus-visible {
            background: rgba(255, 255, 255, 0.11);
            border-color: rgba(145, 185, 255, 0.42);
            outline: none;
        }

        .ptsc-network-member-actions {
            display: flex;
            gap: 6px;
            margin-top: 7px;
        }

        .ptsc-network-member-action {
            flex: 1;
            min-height: 27px;
            padding: 4px 6px;
            color: #ededed;
            background: rgba(255, 255, 255, 0.07);
            border: 1px solid rgba(255, 255, 255, 0.12);
            border-radius: 5px;
            cursor: pointer;
            font-size: 11px;
        }

        .ptsc-network-member-action:hover {
            background: rgba(255, 255, 255, 0.15);
        }

        .ptsc-network-member-status {
            margin-top: 4px;
            color: #a9a9a9;
            font-size: 11px;
            overflow-wrap: anywhere;
        }

        .ptsc-network-state {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 4px 7px;
            border-radius: 999px;
            background: rgba(255, 255, 255, 0.07);
            font-size: 11px;
        }

        .ptsc-network-state[data-state="connected"] {
            background: rgba(55, 150, 90, 0.23);
        }

        .ptsc-network-state[data-state="connecting"] {
            background: rgba(190, 145, 45, 0.22);
        }

        .ptsc-network-state[data-state="error"] {
            background: rgba(175, 55, 55, 0.25);
        }

        .ptsc-network-code {
            font-family: Consolas, monospace;
        }

        #ptsc-network-profile-modal {
            position: fixed;
            inset: 0;
            z-index: 2147483647;
            display: none;
            align-items: center;
            justify-content: center;
            padding: 18px;
            background: rgba(0, 0, 0, 0.58);
            font-family: Arial, sans-serif;
        }

        #ptsc-network-profile-dialog {
            width: min(390px, 100%);
            max-height: 80vh;
            overflow: auto;
            padding: 14px;
            color: #f4f4f4;
            background: rgba(20, 22, 28, 0.98);
            border: 1px solid rgba(255, 255, 255, 0.2);
            border-radius: 11px;
            box-shadow: 0 16px 50px rgba(0, 0, 0, 0.55);
        }

        #ptsc-network-profile-heading {
            margin: 0 0 10px;
            font-size: 18px;
        }

        .ptsc-network-profile-field {
            margin-top: 8px;
            padding: 7px;
            background: rgba(255, 255, 255, 0.055);
            border-radius: 6px;
            overflow-wrap: anywhere;
        }

        .ptsc-network-profile-key {
            display: block;
            margin-bottom: 3px;
            color: #999;
            font-size: 10px;
            font-weight: 700;
            letter-spacing: .06em;
            text-transform: uppercase;
        }
    `;
    document.head.appendChild(networkStyle);

    const rosterOverlay = createElement('div', {
        id: 'ptsc-network-roster-overlay'
    });
    rosterOverlay.innerHTML = `
        <div id="ptsc-network-roster-title">Companion users</div>
        <div id="ptsc-network-roster-list"></div>
    `;
    document.body.appendChild(rosterOverlay);

    const profileModal = createElement('div', {
        id: 'ptsc-network-profile-modal'
    });
    profileModal.innerHTML = `
        <div id="ptsc-network-profile-dialog" role="dialog" aria-modal="true" aria-labelledby="ptsc-network-profile-heading">
            <h2 id="ptsc-network-profile-heading">Companion profile</h2>
            <div id="ptsc-network-profile-content"></div>
            <div class="ptsc-row" style="margin-top: 12px;">
                <button id="ptsc-network-profile-open" class="ptsc-button" type="button">Open profile link</button>
                <button id="ptsc-network-profile-copy" class="ptsc-button" type="button">Copy identity</button>
                <button id="ptsc-network-profile-close" class="ptsc-button" type="button">Close</button>
            </div>
        </div>
    `;
    document.body.appendChild(profileModal);

    const tabs = panel.querySelector('#ptsc-tabs');
    const content = panel.querySelector('#ptsc-content');

    if (!tabs || !content || panel.querySelector('[data-tab="network"]')) {
        return;
    }

    const networkTabButton = createElement('button', {
        className: 'ptsc-tab-button',
        text: 'Network'
    });
    networkTabButton.type = 'button';
    networkTabButton.dataset.tab = 'network';
    tabs.appendChild(networkTabButton);

    const networkPanel = createElement('section', {
        className: 'ptsc-tab-panel'
    });
    networkPanel.dataset.panel = 'network';
    networkPanel.innerHTML = `
        <div class="ptsc-section">
            <span class="ptsc-label">Companion Network</span>

            <div id="ptsc-network-connection-state" class="ptsc-network-state" data-state="disconnected">
                Disconnected
            </div>

            <div class="ptsc-small" style="margin-top: 7px;">
                Create a private room first, then share the relay URL, room name, and password with trusted Companion users. The roster and clan tags are drawn only by this userscript; normal Pony Town players cannot see them.
            </div>
        </div>

        <div class="ptsc-section">
            <label class="ptsc-label" for="ptsc-network-relay-url">Relay WebSocket URL</label>
            <input
                id="ptsc-network-relay-url"
                class="ptsc-input ptsc-network-code"
                type="url"
                maxlength="300"
                placeholder="wss://your-relay.example.com"
                autocomplete="off"
                spellcheck="false"
            >

            <label class="ptsc-label" for="ptsc-network-room-code" style="margin-top: 9px;">Room name</label>
            <input
                id="ptsc-network-room-code"
                class="ptsc-input ptsc-network-code"
                type="text"
                maxlength="64"
                placeholder="Example: Friends"
                autocomplete="off"
                spellcheck="false"
            >

            <label class="ptsc-label" for="ptsc-network-room-password" style="margin-top: 9px;">Password</label>
            <input
                id="ptsc-network-room-password"
                class="ptsc-input ptsc-network-code"
                type="password"
                maxlength="256"
                placeholder="Required room password"
                autocomplete="off"
                spellcheck="false"
            >

            <div class="ptsc-row">
                <button id="ptsc-network-create" class="ptsc-button" type="button">Create Room</button>
                <button id="ptsc-network-join" class="ptsc-button" type="button">Join Room</button>
                <button id="ptsc-network-disconnect" class="ptsc-button" type="button" disabled>Leave Room</button>
            </div>

            <label class="ptsc-checkbox-row">
                <input id="ptsc-network-local-test" type="checkbox">
                <span>Local test mode—same browser tabs only</span>
            </label>

            <label class="ptsc-checkbox-row">
                <input id="ptsc-network-auto-reconnect" type="checkbox">
                <span>Reconnect automatically</span>
            </label>
        </div>

        <div class="ptsc-section">
            <span class="ptsc-label">Identity shown to companion users</span>

            <label class="ptsc-small" for="ptsc-network-display-name">Display name</label>
            <input
                id="ptsc-network-display-name"
                class="ptsc-input"
                type="text"
                maxlength="24"
                placeholder="Companion User"
                autocomplete="off"
            >

            <div class="ptsc-row">
                <label style="flex: 0 0 105px;">
                    <span class="ptsc-small">Clan tag</span>
                    <input
                        id="ptsc-network-clan-tag"
                        class="ptsc-input"
                        type="text"
                        maxlength="8"
                        placeholder="ASH"
                        autocomplete="off"
                    >
                </label>

                <label style="flex: 1;">
                    <span class="ptsc-small">Status</span>
                    <input
                        id="ptsc-network-status"
                        class="ptsc-input"
                        type="text"
                        maxlength="48"
                        placeholder="Looking for RP"
                        autocomplete="off"
                    >
                </label>
            </div>

            <label class="ptsc-small" for="ptsc-network-profile-url" style="display:block; margin-top:9px;">Optional public profile link</label>
            <input
                id="ptsc-network-profile-url"
                class="ptsc-input ptsc-network-code"
                type="url"
                maxlength="300"
                placeholder="https://example.com/your-profile"
                autocomplete="off"
                spellcheck="false"
            >

            <div class="ptsc-row">
                <button id="ptsc-network-update-profile" class="ptsc-button" type="button">Update profile</button>
                <button id="ptsc-network-copy-invite" class="ptsc-button" type="button">Copy invite</button>
                <button id="ptsc-network-paste-invite" class="ptsc-button" type="button">Paste invite</button>
            </div>

            <label class="ptsc-checkbox-row">
                <input id="ptsc-network-share-tag" type="checkbox">
                <span>Show my clan tag</span>
            </label>

            <label class="ptsc-checkbox-row">
                <input id="ptsc-network-show-overlay" type="checkbox">
                <span>Show in-game companion roster overlay</span>
            </label>
        </div>

        <div class="ptsc-section">
            <span class="ptsc-label">Member roster</span>
            <div id="ptsc-network-member-count" class="ptsc-small">0 online</div>
            <div class="ptsc-small" style="margin-top:4px;">Click a user card to view the profile they chose to share. This is a room roster, not a Pony Town server-wide player list or position ESP.</div>
            <div id="ptsc-network-members"></div>
        </div>

        <div class="ptsc-section">
            <span class="ptsc-label">Privacy</span>
            <div class="ptsc-small">
                Shared: random session identifier, selected display name, optional clan tag, optional status, optional public profile link, room name, and userscript version. Not shared: Pony Town account identifiers, character coordinates, chat, cookies, tokens, room passwords, or owner tokens.
            </div>
        </div>
    `;
    content.appendChild(networkPanel);

    const networkGet = selector => networkPanel.querySelector(selector);

    const relayUrlInput = networkGet('#ptsc-network-relay-url');
    const roomCodeInput = networkGet('#ptsc-network-room-code');
    const roomPasswordInput = networkGet('#ptsc-network-room-password');
    const displayNameInput = networkGet('#ptsc-network-display-name');
    const clanTagInput = networkGet('#ptsc-network-clan-tag');
    const statusInput = networkGet('#ptsc-network-status');
    const profileUrlInput = networkGet('#ptsc-network-profile-url');
    const createRoomButton = networkGet('#ptsc-network-create');
    const joinRoomButton = networkGet('#ptsc-network-join');
    const disconnectButton = networkGet('#ptsc-network-disconnect');
    const updateProfileButton = networkGet('#ptsc-network-update-profile');
    const autoReconnectInput = networkGet('#ptsc-network-auto-reconnect');
    const showOverlayInput = networkGet('#ptsc-network-show-overlay');
    const shareTagInput = networkGet('#ptsc-network-share-tag');
    const localTestInput = networkGet('#ptsc-network-local-test');
    const stateElement = networkGet('#ptsc-network-connection-state');
    const membersElement = networkGet('#ptsc-network-members');
    const memberCountElement = networkGet('#ptsc-network-member-count');
    const rosterListElement = rosterOverlay.querySelector('#ptsc-network-roster-list');
    const profileContentElement = profileModal.querySelector('#ptsc-network-profile-content');
    const profileOpenButton = profileModal.querySelector('#ptsc-network-profile-open');
    const profileCopyButton = profileModal.querySelector('#ptsc-network-profile-copy');
    const profileCloseButton = profileModal.querySelector('#ptsc-network-profile-close');

    let selectedProfileMember = null;
    let websocket = null;
    let localChannel = null;
    let heartbeatTimer = null;
    let staleMemberTimer = null;
    let reconnectTimer = null;
    let reconnectAttempt = 0;
    let desiredConnection = false;
    let connectionMode = null;
    let pendingRelayAction = 'join-room';
    let currentOwnerId = '';
    let currentRoomName = '';
    let ownerToken = '';
    let roomPassword = '';
    let kickedReconnectDisabled = false;
    const members = new Map();

    function cleanSingleLine(value, maximumLength) {
        return String(value ?? '')
            .replace(/[\u0000-\u001F\u007F]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, maximumLength);
    }

    function cleanRoomCode(value) {
        return cleanSingleLine(value, 64);
    }

    function ownerTokenStorageKey(roomName = settings.network.roomCode, relayUrl = settings.network.relayUrl) {
        return `ponyTownSafeCompanionPlus.ownerToken.${relayUrl.trim()}|${roomName.trim().toLocaleLowerCase()}`;
    }

    function kickedStorageKey(roomName = settings.network.roomCode, relayUrl = settings.network.relayUrl) {
        return `ponyTownSafeCompanionPlus.kicked.${relayUrl.trim()}|${roomName.trim().toLocaleLowerCase()}|${settings.network.clientId}`;
    }

    function loadOwnerToken() {
        try {
            ownerToken = sessionStorage.getItem(ownerTokenStorageKey()) || '';
        } catch {
            ownerToken = '';
        }
    }

    function storeOwnerToken(token) {
        ownerToken = typeof token === 'string' ? token : '';
        try {
            if (ownerToken) {
                sessionStorage.setItem(ownerTokenStorageKey(), ownerToken);
            } else {
                sessionStorage.removeItem(ownerTokenStorageKey());
            }
        } catch {
            // Session storage may be blocked.
        }
    }

    function markKickedFromRoom() {
        kickedReconnectDisabled = true;
        try {
            sessionStorage.setItem(kickedStorageKey(), '1');
        } catch {
            // Session storage may be blocked.
        }
    }

    function clearKickedFromRoom() {
        kickedReconnectDisabled = false;
        try {
            sessionStorage.removeItem(kickedStorageKey());
        } catch {
            // Session storage may be blocked.
        }
    }

    function wasKickedFromRoom() {
        if (kickedReconnectDisabled) {
            return true;
        }

        try {
            return sessionStorage.getItem(kickedStorageKey()) === '1';
        } catch {
            return false;
        }
    }

    function normalizeRelayUrl(value) {
        const trimmed = String(value ?? '').trim();

        if (!trimmed) {
            return '';
        }

        let parsed;
        try {
            parsed = new URL(trimmed);
        } catch {
            throw new Error('Relay URL is invalid.');
        }

        const localhost = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
        if (parsed.protocol !== 'wss:' && !(localhost && parsed.protocol === 'ws:')) {
            throw new Error('Use wss://, or ws:// only for localhost testing.');
        }

        parsed.hash = '';
        return parsed.toString();
    }

    function normalizeProfileUrl(value) {
        const trimmed = String(value ?? '').trim();
        if (!trimmed) {
            return '';
        }

        let parsed;
        try {
            parsed = new URL(trimmed);
        } catch {
            throw new Error('Profile link is invalid.');
        }

        const localhost = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
        if (parsed.protocol !== 'https:' && !(localhost && parsed.protocol === 'http:')) {
            throw new Error('Profile links must use https://.');
        }

        parsed.username = '';
        parsed.password = '';
        return parsed.toString().slice(0, 300);
    }

    function readAndSaveNetworkInputs() {
        settings.network.relayUrl = relayUrlInput.value.trim();
        settings.network.roomCode = cleanRoomCode(roomCodeInput.value);
        roomPassword = String(roomPasswordInput.value ?? '').slice(0, 256);
        delete settings.network.roomPassword;
        settings.network.displayName = cleanSingleLine(displayNameInput.value, 24);
        settings.network.clanTag = cleanSingleLine(clanTagInput.value, 8).replace(/[\[\]<>]/g, '');
        settings.network.status = cleanSingleLine(statusInput.value, 48);
        try {
            settings.network.profileUrl = normalizeProfileUrl(profileUrlInput.value);
        } catch (error) {
            settings.network.profileUrl = '';
            if (profileUrlInput.value.trim()) {
                showStatus(error.message);
            }
        }
        settings.network.autoReconnect = autoReconnectInput.checked;
        settings.network.showRosterOverlay = showOverlayInput.checked;
        settings.network.shareClanTag = shareTagInput.checked;
        settings.network.localTestMode = localTestInput.checked;

        roomCodeInput.value = settings.network.roomCode;
        roomPasswordInput.value = roomPassword;
        displayNameInput.value = settings.network.displayName;
        clanTagInput.value = settings.network.clanTag;
        statusInput.value = settings.network.status;
        profileUrlInput.value = settings.network.profileUrl;

        saveSettings();
        renderMembers();
    }

    function currentProfile() {
        return {
            memberId,
            clientId: settings.network.clientId,
            name: settings.network.displayName || 'Companion User',
            tag: settings.network.shareClanTag ? settings.network.clanTag : '',
            clanTag: settings.network.shareClanTag ? settings.network.clanTag : '',
            color: '#63d88f',
            status: settings.network.status,
            profileUrl: settings.network.profileUrl,
            version: NETWORK_VERSION,
            lastSeen: Date.now()
        };
    }

    function activeMemberId() {
        return connectionMode === 'relay' ? settings.network.clientId : memberId;
    }

    function setConnectionState(state, text) {
        stateElement.dataset.state = state;
        stateElement.textContent = text;

        const connected = state === 'connected';
        const connecting = state === 'connecting';
        createRoomButton.disabled = connected || connecting;
        joinRoomButton.disabled = connected || connecting;
        disconnectButton.disabled = !connected && !connecting;
    }

    function renderMemberIdentity(container, member, overlay = false) {
        const row = createElement('div', {
            className: overlay
                ? 'ptsc-network-overlay-member'
                : 'ptsc-network-member'
        });

        row.appendChild(createElement('span', { className: 'ptsc-network-dot' }));

        if (member.clanTag) {
            row.appendChild(createElement('span', {
                className: 'ptsc-network-tag',
                text: `[${member.clanTag}]`
            }));
        }

        row.appendChild(createElement('span', {
            className: 'ptsc-network-name',
            text: member.name || 'Companion User'
        }));

        if (member.memberId === activeMemberId()) {
            row.appendChild(createElement('span', {
                className: 'ptsc-network-self-label',
                text: 'you'
            }));
        }

        if (member.memberId === currentOwnerId || member.owner) {
            row.appendChild(createElement('span', {
                className: 'ptsc-network-self-label',
                text: 'owner'
            }));
        }

        container.appendChild(row);
    }

    function sortedMembers() {
        return [...members.values()]
            .filter(member => member && typeof member.memberId === 'string')
            .sort((first, second) => {
            const selfId = activeMemberId();
            if (first.memberId === selfId) return -1;
            if (second.memberId === selfId) return 1;
                return String(first.name).localeCompare(String(second.name));
            })
            .slice(0, MAX_MEMBERS_RENDERED);
    }

    function profileIdentity(member) {
        const tag = member.clanTag ? `[${member.clanTag}] ` : '';
        return `${tag}${member.name || 'Companion User'}`;
    }

    function closeMemberProfile() {
        selectedProfileMember = null;
        profileModal.style.display = 'none';
    }

    function openMemberProfile(member) {
        selectedProfileMember = member;
        profileContentElement.replaceChildren();

        const heading = profileModal.querySelector('#ptsc-network-profile-heading');
        heading.textContent = profileIdentity(member);

        const fields = [
            ['Status', member.status || 'No status shared'],
            ['Companion version', member.version || 'Unknown'],
            ['Last presence update', new Date(member.lastSeen || Date.now()).toLocaleTimeString()],
            ['Profile link', member.profileUrl || 'No public profile link shared']
        ];

        fields.forEach(([key, value]) => {
            const field = createElement('div', { className: 'ptsc-network-profile-field' });
            field.appendChild(createElement('span', {
                className: 'ptsc-network-profile-key',
                text: key
            }));
            field.appendChild(createElement('span', { text: value }));
            profileContentElement.appendChild(field);
        });

        profileOpenButton.disabled = !member.profileUrl;
        profileModal.style.display = 'flex';
        profileCloseButton.focus();
    }

    function renderMembers() {
        const list = sortedMembers();
        membersElement.replaceChildren();
        rosterListElement.replaceChildren();
        memberCountElement.textContent = `${list.length} online`;

        if (list.length === 0) {
            membersElement.appendChild(createElement('div', {
                className: 'ptsc-small',
                    text: 'No companion users are currently visible in this room.'
            }));
        }

        list.forEach(member => {
            const card = createElement('div', {
                className: 'ptsc-network-member-card'
            });
            card.tabIndex = 0;
            card.setAttribute('role', 'button');
            card.setAttribute('aria-label', `Open profile for ${profileIdentity(member)}`);
            renderMemberIdentity(card, member, false);

            if (member.status) {
                card.appendChild(createElement('div', {
                    className: 'ptsc-network-member-status',
                    text: member.status
                }));
            }

            const actions = createElement('div', {
                className: 'ptsc-network-member-actions'
            });
            const viewButton = createElement('button', {
                className: 'ptsc-network-member-action',
                text: 'View profile'
            });
            viewButton.type = 'button';
            viewButton.addEventListener('click', event => {
                event.stopPropagation();
                openMemberProfile(member);
            });
            actions.appendChild(viewButton);

            if (member.profileUrl) {
                const openButton = createElement('button', {
                    className: 'ptsc-network-member-action',
                    text: 'Open link'
                });
                openButton.type = 'button';
                openButton.addEventListener('click', event => {
                    event.stopPropagation();
                    window.open(member.profileUrl, '_blank', 'noopener,noreferrer');
                });
                actions.appendChild(openButton);
            }

            if (ownerToken && currentOwnerId === activeMemberId() && member.memberId !== activeMemberId()) {
                const kickButton = createElement('button', {
                    className: 'ptsc-network-member-action',
                    text: 'Kick'
                });
                kickButton.type = 'button';
                kickButton.addEventListener('click', event => {
                    event.stopPropagation();
                    kickMember(member.memberId);
                });
                actions.appendChild(kickButton);
            }

            card.appendChild(actions);
            card.addEventListener('click', () => openMemberProfile(member));
            card.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    openMemberProfile(member);
                }
            });

            membersElement.appendChild(card);
            renderMemberIdentity(rosterListElement, member, true);
        });

        rosterOverlay.style.display =
            settings.network.showRosterOverlay && list.length > 0
                ? 'block'
                : 'none';
    }

    function acceptSnapshot(snapshotMembers, ownerId = currentOwnerId, roomName = currentRoomName) {
        currentOwnerId = typeof ownerId === 'string' ? ownerId : '';
        currentRoomName = typeof roomName === 'string' ? roomName : settings.network.roomCode;
        members.clear();

        if (Array.isArray(snapshotMembers)) {
            snapshotMembers.forEach(member => {
                const normalized = normalizeIncomingMember(member);
                if (normalized) {
                    members.set(normalized.memberId, normalized);
                }
            });
        }

        renderMembers();
    }

    function normalizeIncomingMember(member) {
        if (!member || typeof member.memberId !== 'string') {
            return null;
        }

        return {
            memberId: member.memberId.slice(0, 160),
            clientId: typeof member.clientId === 'string' ? member.clientId.slice(0, 120) : '',
            name: cleanSingleLine(member.name || 'Companion User', 24),
            clanTag: cleanSingleLine(member.clanTag || member.tag, 8).replace(/[\[\]<>]/g, ''),
            status: cleanSingleLine(member.status, 48),
            profileUrl: (() => {
                try {
                    return normalizeProfileUrl(member.profileUrl);
                } catch {
                    return '';
                }
            })(),
            version: cleanSingleLine(member.version, 16),
            owner: Boolean(member.owner) || member.memberId === currentOwnerId,
            lastSeen: Number(member.lastSeen) || Date.now()
        };
    }

    function sendWebSocketMessage(message) {
        if (!websocket || websocket.readyState !== WebSocket.OPEN) {
            return false;
        }

        websocket.send(JSON.stringify(message));
        return true;
    }

    function relayRoomPayload(type) {
        readAndSaveNetworkInputs();
        return {
            type,
            roomName: settings.network.roomCode,
            password: roomPassword,
            clientId: settings.network.clientId,
            profile: currentProfile()
        };
    }

    function kickMember(targetId) {
        if (!ownerToken || currentOwnerId !== activeMemberId()) {
            showStatus('Only the room owner can kick members.');
            return;
        }

        if (targetId === activeMemberId()) {
            showStatus('The owner cannot kick themselves.');
            return;
        }

        sendWebSocketMessage({
            type: 'kick-member',
            roomName: settings.network.roomCode,
            targetId,
            ownerToken
        });
    }

    function sendJoinOrUpdate(type = 'update') {
        readAndSaveNetworkInputs();
        const profile = currentProfile();

        if (connectionMode === 'relay') {
            sendWebSocketMessage(relayRoomPayload('join-room'));
        } else if (connectionMode === 'local' && localChannel) {
            members.set(memberId, profile);
            localChannel.postMessage({
                type: 'presence',
                room: settings.network.roomCode,
                member: profile
            });
            renderMembers();
        }
    }

    function clearConnectionTimers() {
        clearInterval(heartbeatTimer);
        clearInterval(staleMemberTimer);
        clearTimeout(reconnectTimer);
        heartbeatTimer = null;
        staleMemberTimer = null;
        reconnectTimer = null;
    }

    function scheduleReconnect(reason) {
        if (wasKickedFromRoom()) {
            desiredConnection = false;
            setConnectionState('disconnected', 'Reconnect disabled because you were kicked');
            showStatus('Reconnect disabled because you were kicked');
            return;
        }

        if (!desiredConnection || !settings.network.autoReconnect) {
            setConnectionState('disconnected', reason || 'Disconnected');
            return;
        }

        reconnectAttempt += 1;
        const delay = Math.min(30000, 1500 * 2 ** Math.min(reconnectAttempt - 1, 5));
        setConnectionState('connecting', `Reconnecting in ${Math.ceil(delay / 1000)}s`);

        clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(() => {
            connectNetwork(true);
        }, delay);
    }

    function closeTransports(sendLeave = true) {
        clearConnectionTimers();

        if (connectionMode === 'relay' && websocket) {
            if (sendLeave && websocket.readyState === WebSocket.OPEN) {
                try {
                    websocket.send(JSON.stringify({
                        type: 'leave-room'
                    }));
                } catch {
                    // Connection may already be closing.
                }
            }

            try {
                websocket.onopen = null;
                websocket.onmessage = null;
                websocket.onerror = null;
                websocket.onclose = null;
                websocket.close(1000, 'Client disconnect');
            } catch {
                // Ignore already-closed sockets.
            }
        }

        if (connectionMode === 'local' && localChannel) {
            if (sendLeave) {
                try {
                    localChannel.postMessage({
                        type: 'leave',
                        room: settings.network.roomCode,
                        memberId
                    });
                } catch {
                    // Channel may already be closed.
                }
            }

            localChannel.close();
        }

        websocket = null;
        localChannel = null;
        connectionMode = null;
        currentOwnerId = '';
        currentRoomName = '';
        members.clear();
        renderMembers();
    }

    function connectLocalMode() {
        if (!('BroadcastChannel' in globalThis)) {
            throw new Error('BroadcastChannel is unsupported in this browser.');
        }

        connectionMode = 'local';
        const channelName = `ptsc-network-${settings.network.roomCode}`;
        localChannel = new BroadcastChannel(channelName);

        localChannel.addEventListener('message', event => {
            const message = event.data;
            if (!message || message.room !== settings.network.roomCode) {
                return;
            }

            if (message.type === 'presence') {
                const member = normalizeIncomingMember(message.member);
                if (member) {
                    member.lastSeen = Date.now();
                    members.set(member.memberId, member);
                    renderMembers();
                }
            } else if (message.type === 'leave' && typeof message.memberId === 'string') {
                members.delete(message.memberId);
                renderMembers();
            }
        });

        const self = currentProfile();
        members.set(memberId, self);
        localChannel.postMessage({
            type: 'presence',
            room: settings.network.roomCode,
            member: self
        });

        heartbeatTimer = setInterval(() => {
            sendJoinOrUpdate('update');
        }, LOCAL_HEARTBEAT_INTERVAL_MS);

        staleMemberTimer = setInterval(() => {
            const cutoff = Date.now() - MEMBER_TIMEOUT_MS;
            let changed = false;

            for (const [id, member] of members) {
                if (id !== memberId && member.lastSeen < cutoff) {
                    members.delete(id);
                    changed = true;
                }
            }

            if (changed) {
                renderMembers();
            }
        }, LOCAL_HEARTBEAT_INTERVAL_MS);

        reconnectAttempt = 0;
        setConnectionState('connected', 'Connected · local test mode');
        renderMembers();
        showStatus('Companion Network connected in local test mode.');
    }

    function connectRelayMode(relayUrl) {
        connectionMode = 'relay';
        websocket = new WebSocket(relayUrl);

        websocket.addEventListener('open', () => {
            reconnectAttempt = 0;
            setConnectionState('connected', 'Connected · relay');
            sendWebSocketMessage(relayRoomPayload(pendingRelayAction));

            heartbeatTimer = setInterval(() => {
                sendWebSocketMessage({
                    type: 'heartbeat'
                });
            }, HEARTBEAT_INTERVAL_MS);

            showStatus(pendingRelayAction === 'create-room' ? 'Creating room...' : 'Joining room...');
        });

        websocket.addEventListener('message', event => {
            if (typeof event.data !== 'string' || event.data.length > 100000) {
                return;
            }

            let message;
            try {
                message = JSON.parse(event.data);
            } catch {
                return;
            }

            if (message.type === 'room-created') {
                currentOwnerId = cleanSingleLine(message.ownerId, 160);
                currentRoomName = cleanSingleLine(message.roomName, 64);
                storeOwnerToken(message.ownerToken);
                clearKickedFromRoom();
                acceptSnapshot(message.members, message.ownerId, message.roomName);
                setConnectionState('connected', 'Connected · relay');
                showStatus('Room created successfully. You are the room owner.');
            } else if (message.type === 'room-joined') {
                currentOwnerId = cleanSingleLine(message.ownerId, 160);
                currentRoomName = cleanSingleLine(message.roomName, 64);
                loadOwnerToken();
                clearKickedFromRoom();
                acceptSnapshot(message.members, message.ownerId, message.roomName);
                setConnectionState('connected', currentOwnerId === activeMemberId() ? 'Connected · owner' : 'Connected · relay');
                showStatus(currentOwnerId === activeMemberId() ? 'Joined room successfully. You are the room owner.' : 'Joined room successfully.');
            } else if (message.type === 'snapshot') {
                acceptSnapshot(message.members, message.ownerId, message.roomName);
            } else if (message.type === 'member-kicked') {
                showStatus('Member removed from the room.');
            } else if (message.type === 'kicked') {
                markKickedFromRoom();
                desiredConnection = false;
                setConnectionState('disconnected', 'Kicked');
                showStatus('You were kicked from the room. Reconnect disabled because you were kicked.');
                closeTransports(false);
            } else if (message.type === 'error') {
                const code = cleanSingleLine(message.code, 40);
                const statusByCode = {
                    ROOM_ALREADY_EXISTS: 'Room already exists',
                    ROOM_NOT_FOUND: 'Room does not exist',
                    WRONG_PASSWORD: 'Incorrect password',
                    NOT_OWNER: 'Only the room owner can kick members',
                    INVALID_OWNER_TOKEN: 'Owner token is invalid',
                    MEMBER_NOT_FOUND: 'Member was not found',
                    CANNOT_KICK_SELF: 'The owner cannot kick themselves',
                    INVALID_REQUEST: cleanSingleLine(message.message, 120) || 'Relay rejected the request'
                };
                const errorMessage = statusByCode[code] || cleanSingleLine(message.message, 120) || 'Relay error';
                setConnectionState('error', errorMessage);
                showStatus(errorMessage);
                if (['ROOM_ALREADY_EXISTS', 'ROOM_NOT_FOUND', 'WRONG_PASSWORD'].includes(code)) {
                    desiredConnection = false;
                    closeTransports(false);
                }
            } else if (message.type === 'pong') {
                // Application-level heartbeat acknowledgement.
            }
        });

        websocket.addEventListener('error', () => {
            setConnectionState('error', 'Relay connection error');
        });

        websocket.addEventListener('close', event => {
            clearInterval(heartbeatTimer);
            heartbeatTimer = null;
            websocket = null;
            members.clear();
            renderMembers();

            if (desiredConnection) {
                scheduleReconnect(
                    event.code === 1000
                        ? 'Disconnected'
                        : 'Connection lost; reconnecting'
                );
            } else {
                setConnectionState('disconnected', 'Disconnected');
            }
        });
    }

    function connectNetwork(isReconnect = false, action = pendingRelayAction) {
        readAndSaveNetworkInputs();
        pendingRelayAction = action;

        if (!settings.network.roomCode) {
            showStatus('Enter a room name first.');
            roomCodeInput.focus();
            return;
        }

        if (!settings.network.localTestMode && !roomPassword) {
            showStatus('Enter a room password first.');
            roomPasswordInput.focus();
            return;
        }

        let relayUrl = '';
        if (!settings.network.localTestMode) {
            try {
                relayUrl = normalizeRelayUrl(settings.network.relayUrl);
            } catch (error) {
                showStatus(error.message);
                relayUrlInput.focus();
                return;
            }

            if (!relayUrl) {
                showStatus('Enter a relay URL or enable local test mode.');
                relayUrlInput.focus();
                return;
            }

            settings.network.relayUrl = relayUrl;
            relayUrlInput.value = relayUrl;
            saveSettings();
        }

        if (!isReconnect) {
            if (action === 'create-room') {
                clearKickedFromRoom();
                storeOwnerToken('');
            } else {
                loadOwnerToken();
                if (wasKickedFromRoom()) {
                    showStatus('Reconnect disabled because you were kicked');
                    return;
                }
            }
        }

        closeTransports(false);
        desiredConnection = true;
        setConnectionState('connecting', isReconnect ? 'Reconnecting…' : 'Connecting…');

        try {
            if (settings.network.localTestMode) {
                connectLocalMode();
            } else {
                connectRelayMode(relayUrl);
            }
        } catch (error) {
            console.error('[PT Companion Network] Connection failed:', error);
            setConnectionState('error', cleanSingleLine(error.message, 100) || 'Connection failed');
            scheduleReconnect('Connection failed');
        }
    }

    function disconnectNetwork() {
        desiredConnection = false;
        reconnectAttempt = 0;
        closeTransports(true);
        setConnectionState('disconnected', 'Disconnected');
        showStatus('Left room.');
    }

    function updateProfile() {
        readAndSaveNetworkInputs();
        sendJoinOrUpdate('update');
        showStatus('Companion profile updated.');
    }

    function encodeInvite() {
        const payload = {
            type: 'ptsc-network-invite',
            version: 1,
            relayUrl: settings.network.localTestMode ? '' : settings.network.relayUrl,
            roomCode: settings.network.roomCode,
            localTestMode: settings.network.localTestMode
        };

        const json = JSON.stringify(payload);
        const bytes = new TextEncoder().encode(json);
        let binary = '';
        bytes.forEach(byte => {
            binary += String.fromCharCode(byte);
        });

        return `PTSC1:${btoa(binary)}`;
    }

    function decodeInvite(value) {
        const trimmed = String(value ?? '').trim();
        if (!trimmed.startsWith('PTSC1:')) {
            throw new Error('This is not a Companion Network invite.');
        }

        const binary = atob(trimmed.slice(6));
        const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
        const parsed = JSON.parse(new TextDecoder().decode(bytes));

        if (parsed.type !== 'ptsc-network-invite') {
            throw new Error('Invite data is invalid.');
        }

        return parsed;
    }

    profileCloseButton.addEventListener('click', closeMemberProfile);
    profileModal.addEventListener('click', event => {
        if (event.target === profileModal) {
            closeMemberProfile();
        }
    });
    profileOpenButton.addEventListener('click', () => {
        if (selectedProfileMember?.profileUrl) {
            window.open(selectedProfileMember.profileUrl, '_blank', 'noopener,noreferrer');
        }
    });
    profileCopyButton.addEventListener('click', () => {
        if (!selectedProfileMember) {
            return;
        }
        const lines = [
            profileIdentity(selectedProfileMember),
            selectedProfileMember.status || '',
            selectedProfileMember.profileUrl || ''
        ].filter(Boolean);
        copyText(lines.join('\n'), 'Companion identity copied.');
    });

    networkTabButton.addEventListener('click', () => {
        settings.activeTab = 'network';
        applyActiveTab();
        saveSettings();
    });

    createRoomButton.addEventListener('click', () => connectNetwork(false, 'create-room'));
    joinRoomButton.addEventListener('click', () => connectNetwork(false, 'join-room'));
    disconnectButton.addEventListener('click', disconnectNetwork);
    updateProfileButton.addEventListener('click', updateProfile);

    networkGet('#ptsc-network-copy-invite').addEventListener('click', () => {
        readAndSaveNetworkInputs();

        if (!settings.network.roomCode) {
            showStatus('Enter a room name before copying an invite.');
            return;
        }

        copyText(encodeInvite(), 'Companion Network invite copied.');
    });

    networkGet('#ptsc-network-paste-invite').addEventListener('click', () => {
        const input = window.prompt('Paste a Companion Network invite:');
        if (!input) {
            return;
        }

        try {
            const invite = decodeInvite(input);
            settings.network.relayUrl = typeof invite.relayUrl === 'string' ? invite.relayUrl : '';
            settings.network.roomCode = cleanRoomCode(invite.roomCode);
            settings.network.localTestMode = Boolean(invite.localTestMode);

            relayUrlInput.value = settings.network.relayUrl;
            roomCodeInput.value = settings.network.roomCode;
            localTestInput.checked = settings.network.localTestMode;
            saveSettings();
            showStatus('Companion Network invite loaded.');
        } catch (error) {
            showStatus(cleanSingleLine(error.message, 100) || 'Invalid invite.');
        }
    });

    [relayUrlInput, roomCodeInput, roomPasswordInput, displayNameInput, clanTagInput, statusInput, profileUrlInput].forEach(input => {
        input.addEventListener('change', readAndSaveNetworkInputs);
    });

    autoReconnectInput.addEventListener('change', readAndSaveNetworkInputs);
    showOverlayInput.addEventListener('change', readAndSaveNetworkInputs);
    shareTagInput.addEventListener('change', () => {
        readAndSaveNetworkInputs();
        sendJoinOrUpdate('update');
    });
    localTestInput.addEventListener('change', readAndSaveNetworkInputs);

    window.addEventListener('beforeunload', () => {
        desiredConnection = false;
        closeTransports(true);
    });

    GM_registerMenuCommand('Create Companion Room', () => connectNetwork(false, 'create-room'));
    GM_registerMenuCommand('Join Companion Room', () => connectNetwork(false, 'join-room'));
    GM_registerMenuCommand('Leave Companion Room', disconnectNetwork);
    GM_registerMenuCommand('Toggle companion roster overlay', () => {
        settings.network.showRosterOverlay = !settings.network.showRosterOverlay;
        showOverlayInput.checked = settings.network.showRosterOverlay;
        saveSettings();
        renderMembers();
    });

    relayUrlInput.value = settings.network.relayUrl;
    roomCodeInput.value = settings.network.roomCode;
    roomPasswordInput.value = '';
    displayNameInput.value = settings.network.displayName;
    clanTagInput.value = settings.network.clanTag;
    statusInput.value = settings.network.status;
    profileUrlInput.value = settings.network.profileUrl;
    autoReconnectInput.checked = settings.network.autoReconnect;
    showOverlayInput.checked = settings.network.showRosterOverlay;
    shareTagInput.checked = settings.network.shareClanTag;
    localTestInput.checked = settings.network.localTestMode;

    setConnectionState('disconnected', 'Disconnected');
    renderMembers();
    applyActiveTab();
    saveSettings();
})();

/*
 * Pony Town Safe Companion Plus — Legacy Tools tab patch
 *
 * Paste this entire block INSIDE the existing Safe Companion Plus IIFE,
 * immediately before its final line:
 *
 * })();
 *
 * Integrated for Safe Companion Plus using its existing panel, settings,
 * status, tab, clipboard, element, and persistence helpers.
 *
 * This patch intentionally does NOT execute or expose teleportation,
 * game-service access, tile changes, socket packet injection, entity access,
 * chat-socket hooks, or automated gameplay.
 */

(() => {
    'use strict';

    const LEGACY_MAX_DIMENSION = 256;
    const LEGACY_MAX_CODE_LENGTH = 250000;


    function legacyTimestampForFilename() {
        return new Date()
            .toISOString()
            .replace(/[:.]/g, '-');
    }

    function legacyDownloadText(
        text,
        filename,
        type = 'text/plain;charset=utf-8'
    ) {
        const blob = new Blob([text], { type });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');

        anchor.href = url;
        anchor.download = filename;
        anchor.style.display = 'none';

        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1500);
    }

    if (!settings.legacyTools || typeof settings.legacyTools !== 'object') {
        settings.legacyTools = {};
    }

    Object.assign(settings.legacyTools, {
        randomMinimum: Number.isFinite(Number(settings.legacyTools.randomMinimum))
            ? Number(settings.legacyTools.randomMinimum)
            : 1,
        randomMaximum: Number.isFinite(Number(settings.legacyTools.randomMaximum))
            ? Number(settings.legacyTools.randomMaximum)
            : 100,
        imageThreshold: Number.isFinite(Number(settings.legacyTools.imageThreshold))
            ? Number(settings.legacyTools.imageThreshold)
            : 245,
        invertPattern: Boolean(settings.legacyTools.invertPattern),
        lastPattern: typeof settings.legacyTools.lastPattern === 'string'
            ? settings.legacyTools.lastPattern
            : '',
        lastScanText: typeof settings.legacyTools.lastScanText === 'string'
            ? settings.legacyTools.lastScanText
            : ''
    });

    const legacyStyle = createElement('style');
    legacyStyle.textContent = `
        #ptsc-tabs {
            flex-wrap: wrap;
        }

        #ptsc-tabs .ptsc-tab-button {
            min-width: 92px;
        }

        #ptsc-legacy-panel .ptsc-display {
            padding: 9px;
            color: #f3f3f3;
            background: rgba(255, 255, 255, 0.055);
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: 6px;
            line-height: 1.45;
            user-select: text;
        }

        #ptsc-legacy-preview {
            display: block;
            width: 100%;
            max-height: 240px;
            margin-top: 8px;
            background:
                linear-gradient(45deg, #252525 25%, transparent 25%) 0 0 / 16px 16px,
                linear-gradient(45deg, transparent 75%, #252525 75%) 0 0 / 16px 16px,
                linear-gradient(45deg, transparent 75%, #252525 75%) 8px -8px / 16px 16px,
                linear-gradient(45deg, #252525 25%, #171717 25%) 8px 8px / 16px 16px;
            border: 1px solid rgba(255, 255, 255, 0.18);
            border-radius: 6px;
            image-rendering: pixelated;
            object-fit: contain;
        }

        #ptsc-legacy-pattern-output,
        #ptsc-legacy-scan-output {
            max-height: 210px;
            overflow: auto;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
            font-family: Consolas, monospace;
            font-size: 11px;
        }

        .ptsc-legacy-risk {
            margin-top: 6px;
            padding: 7px;
            border-radius: 6px;
            background: rgba(255, 255, 255, 0.055);
            border-left: 4px solid rgba(255, 255, 255, 0.22);
        }

        .ptsc-legacy-risk[data-level="critical"] {
            border-left-color: #ff5c5c;
            background: rgba(190, 45, 45, 0.14);
        }

        .ptsc-legacy-risk[data-level="high"] {
            border-left-color: #ff9d4d;
            background: rgba(190, 105, 35, 0.13);
        }

        .ptsc-legacy-risk[data-level="medium"] {
            border-left-color: #ffd05c;
            background: rgba(180, 145, 30, 0.12);
        }

        .ptsc-legacy-risk[data-level="safe"] {
            border-left-color: #62d98b;
            background: rgba(45, 155, 85, 0.12);
        }

        .ptsc-legacy-risk-title {
            margin-bottom: 3px;
            font-weight: 700;
        }

        .ptsc-legacy-two-column {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 6px;
        }

        .ptsc-legacy-code {
            min-height: 150px;
            font-family: Consolas, monospace;
            font-size: 11px;
        }
    `;
    document.head.appendChild(legacyStyle);

    const tabs = panel.querySelector('#ptsc-tabs');
    const content = panel.querySelector('#ptsc-content');

    if (!tabs || !content || panel.querySelector('[data-tab="legacy"]')) {
        return;
    }

    const legacyTabButton = createElement('button', {
        className: 'ptsc-tab-button',
        text: 'Legacy'
    });
    legacyTabButton.type = 'button';
    legacyTabButton.dataset.tab = 'legacy';
    tabs.appendChild(legacyTabButton);

    const legacyPanel = createElement('section', {
        className: 'ptsc-tab-panel'
    });
    legacyPanel.id = 'ptsc-legacy-panel';
    legacyPanel.dataset.panel = 'legacy';
    legacyPanel.innerHTML = `
        <div class="ptsc-section">
            <span class="ptsc-label">Safe legacy migration</span>

            <div class="ptsc-display">
                Included: timestamp creation, random integers, local image-to-pattern
                conversion, canvas preview, and static code-risk scanning.
            </div>

            <div class="ptsc-small" style="margin-top: 7px;">
                Excluded: teleportation, direct player-coordinate writes, game-service
                injection, map/tile mutation, socket packet sending, and socket chat hooks.
            </div>
        </div>

        <div class="ptsc-section">
            <span class="ptsc-label">Timestamp and random utilities</span>

            <div class="ptsc-row">
                <button id="ptsc-legacy-timestamp" class="ptsc-button" type="button">
                    Generate timestamp
                </button>

                <button id="ptsc-legacy-copy-timestamp" class="ptsc-button" type="button">
                    Copy timestamp
                </button>
            </div>

            <div id="ptsc-legacy-timestamp-output" class="ptsc-display" style="margin-top: 7px;">
                —
            </div>

            <div class="ptsc-legacy-two-column" style="margin-top: 9px;">
                <label>
                    <span class="ptsc-small">Minimum</span>
                    <input id="ptsc-legacy-random-min" class="ptsc-input" type="number">
                </label>

                <label>
                    <span class="ptsc-small">Maximum</span>
                    <input id="ptsc-legacy-random-max" class="ptsc-input" type="number">
                </label>
            </div>

            <div class="ptsc-row">
                <button id="ptsc-legacy-random" class="ptsc-button" type="button">
                    Generate integer
                </button>

                <button id="ptsc-legacy-copy-random" class="ptsc-button" type="button">
                    Copy integer
                </button>
            </div>

            <div id="ptsc-legacy-random-output" class="ptsc-large-display">
                —
            </div>
        </div>

        <div class="ptsc-section">
            <span class="ptsc-label">Local image-to-pattern converter</span>

            <input
                id="ptsc-legacy-image-input"
                class="ptsc-input"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
            >

            <canvas id="ptsc-legacy-preview" width="1" height="1"></canvas>

            <label class="ptsc-small" style="display: block; margin-top: 8px;">
                White threshold: <span id="ptsc-legacy-threshold-value">245</span>
            </label>

            <input
                id="ptsc-legacy-threshold"
                type="range"
                min="0"
                max="255"
                step="1"
                style="width: 100%;"
            >

            <label class="ptsc-small" style="display: flex; gap: 7px; align-items: center; margin-top: 7px;">
                <input id="ptsc-legacy-invert" type="checkbox">
                Invert values (white becomes 2 instead of 1)
            </label>

            <div class="ptsc-row">
                <button id="ptsc-legacy-convert" class="ptsc-button" type="button">
                    Convert to 1/2 array
                </button>

                <button id="ptsc-legacy-copy-pattern" class="ptsc-button" type="button">
                    Copy JSON
                </button>

                <button id="ptsc-legacy-download-pattern" class="ptsc-button" type="button">
                    Save JSON
                </button>
            </div>

            <div id="ptsc-legacy-pattern-meta" class="ptsc-small" style="margin-top: 7px;">
                Load a local image first. Large images are resized to a maximum of
                ${LEGACY_MAX_DIMENSION}×${LEGACY_MAX_DIMENSION}.
            </div>

            <div id="ptsc-legacy-pattern-output" class="ptsc-display" style="margin-top: 7px;">
                No pattern generated.
            </div>
        </div>

        <div class="ptsc-section">
            <span class="ptsc-label">Legacy code safety scanner</span>

            <textarea
                id="ptsc-legacy-code-input"
                class="ptsc-textarea ptsc-legacy-code"
                maxlength="${LEGACY_MAX_CODE_LENGTH}"
                placeholder="Paste JavaScript here to scan it without executing it..."
            ></textarea>

            <div class="ptsc-row">
                <button id="ptsc-legacy-scan" class="ptsc-button" type="button">
                    Scan code
                </button>

                <button id="ptsc-legacy-load-uploaded-signatures" class="ptsc-button" type="button">
                    Show blocked signatures
                </button>

                <button id="ptsc-legacy-clear-scan" class="ptsc-button" type="button">
                    Clear
                </button>
            </div>

            <div id="ptsc-legacy-scan-summary" class="ptsc-small" style="margin-top: 7px;">
                The scanner performs static text checks only. It never executes pasted code.
            </div>

            <div id="ptsc-legacy-scan-output" style="margin-top: 7px;"></div>
        </div>
    `;
    content.appendChild(legacyPanel);

    const legacyGet = selector => legacyPanel.querySelector(selector);

    let lastTimestamp = '';
    let lastRandom = '';
    let loadedImage = null;
    let loadedImageName = '';

    const timestampOutput = legacyGet('#ptsc-legacy-timestamp-output');
    const randomOutput = legacyGet('#ptsc-legacy-random-output');
    const randomMinInput = legacyGet('#ptsc-legacy-random-min');
    const randomMaxInput = legacyGet('#ptsc-legacy-random-max');
    const imageInput = legacyGet('#ptsc-legacy-image-input');
    const previewCanvas = legacyGet('#ptsc-legacy-preview');
    const previewContext = previewCanvas.getContext('2d', { willReadFrequently: true });
    const thresholdInput = legacyGet('#ptsc-legacy-threshold');
    const thresholdValue = legacyGet('#ptsc-legacy-threshold-value');
    const invertInput = legacyGet('#ptsc-legacy-invert');
    const patternOutput = legacyGet('#ptsc-legacy-pattern-output');
    const patternMeta = legacyGet('#ptsc-legacy-pattern-meta');
    const codeInput = legacyGet('#ptsc-legacy-code-input');
    const scanSummary = legacyGet('#ptsc-legacy-scan-summary');
    const scanOutput = legacyGet('#ptsc-legacy-scan-output');

    function createSafeTimestamp() {
        const date = new Date();
        const pad = value => String(value).padStart(2, '0');

        return (
            `${date.getFullYear()}-` +
            `${pad(date.getMonth() + 1)}-` +
            `${pad(date.getDate())}_` +
            `${pad(date.getHours())}-` +
            `${pad(date.getMinutes())}-` +
            `${pad(date.getSeconds())}`
        );
    }

    function generateRandomInteger() {
        let minimum = Number(randomMinInput.value);
        let maximum = Number(randomMaxInput.value);

        if (!Number.isFinite(minimum)) {
            minimum = 1;
        }

        if (!Number.isFinite(maximum)) {
            maximum = 100;
        }

        minimum = Math.ceil(minimum);
        maximum = Math.floor(maximum);

        if (minimum > maximum) {
            [minimum, maximum] = [maximum, minimum];
        }

        settings.legacyTools.randomMinimum = minimum;
        settings.legacyTools.randomMaximum = maximum;
        randomMinInput.value = String(minimum);
        randomMaxInput.value = String(maximum);

        lastRandom = String(
            Math.floor(Math.random() * (maximum - minimum + 1)) + minimum
        );

        randomOutput.textContent = lastRandom;
        saveSettings();
    }

    function fitImageDimensions(width, height) {
        const scale = Math.min(
            1,
            LEGACY_MAX_DIMENSION / width,
            LEGACY_MAX_DIMENSION / height
        );

        return {
            width: Math.max(1, Math.round(width * scale)),
            height: Math.max(1, Math.round(height * scale))
        };
    }

    function drawLoadedImage() {
        if (!loadedImage) {
            return;
        }

        const dimensions = fitImageDimensions(
            loadedImage.naturalWidth,
            loadedImage.naturalHeight
        );

        previewCanvas.width = dimensions.width;
        previewCanvas.height = dimensions.height;
        previewContext.imageSmoothingEnabled = false;
        previewContext.clearRect(0, 0, dimensions.width, dimensions.height);
        previewContext.drawImage(
            loadedImage,
            0,
            0,
            dimensions.width,
            dimensions.height
        );

        patternMeta.textContent =
            `${loadedImageName || 'Image'} · original ` +
            `${loadedImage.naturalWidth}×${loadedImage.naturalHeight} · ` +
            `working size ${dimensions.width}×${dimensions.height}`;
    }

    function convertImageToPattern() {
        if (!loadedImage || previewCanvas.width < 1 || previewCanvas.height < 1) {
            showStatus('Load a local image before converting it.');
            return;
        }

        const threshold = clamp(Number(thresholdInput.value) || 0, 0, 255);
        const invert = invertInput.checked;
        const imageData = previewContext.getImageData(
            0,
            0,
            previewCanvas.width,
            previewCanvas.height
        );

        const values = new Array(previewCanvas.width * previewCanvas.height);
        const data = imageData.data;

        for (let pixelIndex = 0, valueIndex = 0;
            pixelIndex < data.length;
            pixelIndex += 4, valueIndex++
        ) {
            const red = data[pixelIndex];
            const green = data[pixelIndex + 1];
            const blue = data[pixelIndex + 2];
            const alpha = data[pixelIndex + 3];

            const isWhite =
                alpha > 0 &&
                red >= threshold &&
                green >= threshold &&
                blue >= threshold;

            values[valueIndex] = invert
                ? (isWhite ? 2 : 1)
                : (isWhite ? 1 : 2);
        }

        const payload = {
            version: 1,
            sourceName: loadedImageName || null,
            generatedAt: new Date().toISOString(),
            width: previewCanvas.width,
            height: previewCanvas.height,
            threshold,
            invert,
            values
        };

        settings.legacyTools.imageThreshold = threshold;
        settings.legacyTools.invertPattern = invert;
        settings.legacyTools.lastPattern = JSON.stringify(payload);

        patternOutput.textContent =
            `Generated ${values.length.toLocaleString()} values.\n` +
            `Dimensions: ${payload.width}×${payload.height}\n` +
            `Preview: ${JSON.stringify(values.slice(0, 160))}` +
            (values.length > 160 ? '…' : '');

        saveSettings();
        showStatus('Local image pattern generated.');
    }

    const riskRules = [
        {
            level: 'critical',
            name: 'Direct socket packet transmission',
            description: 'Sends custom packets or bypasses normal client actions.',
            patterns: [
                /\.socket\.send\s*\(/i,
                /WebSocket\s*\(/i,
                /send\s*\(\s*JSON\.stringify/i
            ]
        },
        {
            level: 'critical',
            name: 'Teleportation or coordinate rewriting',
            description: 'Writes directly to player or entity coordinates.',
            patterns: [
                /TeleportToEntity/i,
                /game\.player\s*\.[xy]\s*=/i,
                /\bplayer\s*\.[xy]\s*=/i,
                /\bp\s*\.[xy]\s*=/i
            ]
        },
        {
            level: 'critical',
            name: 'Map or tile mutation',
            description: 'Changes server/game map tiles instead of rendering a local overlay.',
            patterns: [
                /changeTile\s*\(/i,
                /game\.map\.regions/i,
                /getTile\s*\(/i
            ]
        },
        {
            level: 'high',
            name: 'Private game-service access',
            description: 'Reaches internal Angular/game objects that are not a public userscript API.',
            patterns: [
                /angular\.element\s*\(document\)\.injector/i,
                /gameService/i,
                /\$rootScope/i,
                /\.game\.map\.entities/i
            ]
        },
        {
            level: 'high',
            name: 'Socket handler replacement or chat interception',
            description: 'Replaces game socket functions or intercepts messages.',
            patterns: [
                /socket\.client\.[A-Za-z_$][\w$]*\s*=/i,
                /\.says2\s*=/i,
                /this\.says2\s*\(/i,
                /findEntity\s*\(/i
            ]
        },
        {
            level: 'high',
            name: 'Dynamic code execution',
            description: 'Can execute text as JavaScript and should be reviewed manually.',
            patterns: [
                /\beval\s*\(/i,
                /new\s+Function\s*\(/i,
                /setTimeout\s*\(\s*["']/i,
                /setInterval\s*\(\s*["']/i
            ]
        },
        {
            level: 'medium',
            name: 'High-frequency repeating action',
            description: 'A short interval may spam actions or consume excessive CPU.',
            patterns: [
                /setInterval\s*\([^,]+,\s*(?:[0-9]|[1-9][0-9]|1[0-9]{2}|200)\s*\)/is,
                /setTimeout\s*\([^,]+,\s*(?:[0-9]|[1-9][0-9]|1[0-9]{2}|300)\s*\)/is
            ]
        },
        {
            level: 'medium',
            name: 'Remote image or resource loading',
            description: 'Loads data from another domain; check privacy and CORS behavior.',
            patterns: [
                /https?:\/\//i,
                /new\s+Image\s*\(/i,
                /\.src\s*=\s*["']https?:\/\//i
            ]
        },
        {
            level: 'safe',
            name: 'Local utility patterns detected',
            description: 'Date formatting, random integers, canvas drawing, or local image processing.',
            patterns: [
                /new\s+Date\s*\(/i,
                /Math\.random\s*\(/i,
                /createElement\s*\(\s*["']canvas["']/i,
                /getImageData\s*\(/i,
                /putImageData\s*\(/i
            ]
        }
    ];

    function renderScanFindings(findings, codeLength) {
        scanOutput.replaceChildren();

        const severityOrder = {
            critical: 0,
            high: 1,
            medium: 2,
            safe: 3
        };

        findings.sort((first, second) => {
            return severityOrder[first.level] - severityOrder[second.level];
        });

        if (findings.length === 0) {
            const result = createElement('div', {
                className: 'ptsc-legacy-risk'
            });
            result.dataset.level = 'safe';
            result.innerHTML = `
                <div class="ptsc-legacy-risk-title">No listed signatures detected</div>
                <div class="ptsc-small">
                    This is not proof that the code is safe; it only means none of this
                    scanner's current text signatures matched.
                </div>
            `;
            scanOutput.appendChild(result);
        } else {
            findings.forEach(finding => {
                const result = createElement('div', {
                    className: 'ptsc-legacy-risk'
                });
                result.dataset.level = finding.level;

                const title = createElement('div', {
                    className: 'ptsc-legacy-risk-title',
                    text: `${finding.level.toUpperCase()}: ${finding.name}`
                });

                const description = createElement('div', {
                    className: 'ptsc-small',
                    text: finding.description
                });

                result.append(title, description);
                scanOutput.appendChild(result);
            });
        }

        const blockedCount = findings.filter(finding => {
            return finding.level === 'critical' || finding.level === 'high';
        }).length;

        scanSummary.textContent =
            `Scanned ${codeLength.toLocaleString()} characters · ` +
            `${findings.length} signature group(s) matched · ` +
            `${blockedCount} high-risk group(s). Code was not executed.`;
    }

    function scanLegacyCode(code) {
        const findings = [];

        riskRules.forEach(rule => {
            if (rule.patterns.some(pattern => pattern.test(code))) {
                findings.push({
                    level: rule.level,
                    name: rule.name,
                    description: rule.description
                });
            }
        });

        renderScanFindings(findings, code.length);
    }

    function showBlockedSignatures() {
        const blocked = [
            'TeleportToEntity(...)',
            'game.player.x / game.player.y assignment',
            'angular.element(document).injector()',
            'gameService and $rootScope access',
            'game.map.regions / getTile(...)',
            'game.socket.server.changeTile(...)',
            'game.socket.socket.send(...)',
            'game.socket.client handler replacement',
            'high-frequency socket or map loops'
        ].join('\n');

        codeInput.value = blocked;
        settings.legacyTools.lastScanText = blocked;
        saveSettings();
        scanLegacyCode(blocked);
    }

    legacyTabButton.addEventListener('click', () => {
        settings.activeTab = 'legacy';
        applyActiveTab();
        saveSettings();
    });

    legacyGet('#ptsc-legacy-timestamp').addEventListener('click', () => {
        lastTimestamp = createSafeTimestamp();
        timestampOutput.textContent = lastTimestamp;
        showStatus('Timestamp generated.');
    });

    legacyGet('#ptsc-legacy-copy-timestamp').addEventListener('click', () => {
        if (!lastTimestamp) {
            lastTimestamp = createSafeTimestamp();
            timestampOutput.textContent = lastTimestamp;
        }

        copyText(lastTimestamp, 'Timestamp copied.');
    });

    legacyGet('#ptsc-legacy-random').addEventListener(
        'click',
        generateRandomInteger
    );

    legacyGet('#ptsc-legacy-copy-random').addEventListener('click', () => {
        if (!lastRandom) {
            generateRandomInteger();
        }

        copyText(lastRandom, 'Random integer copied.');
    });

    [randomMinInput, randomMaxInput].forEach(input => {
        input.addEventListener('change', () => {
            settings.legacyTools.randomMinimum = Number(randomMinInput.value);
            settings.legacyTools.randomMaximum = Number(randomMaxInput.value);
            saveSettings();
        });
    });

    imageInput.addEventListener('change', () => {
        const file = imageInput.files?.[0];

        if (!file) {
            return;
        }

        if (!file.type.startsWith('image/')) {
            showStatus('Select a supported local image file.');
            return;
        }

        const imageUrl = URL.createObjectURL(file);
        const image = new Image();

        image.addEventListener('load', () => {
            if (loadedImage?.__objectUrl) {
                URL.revokeObjectURL(loadedImage.__objectUrl);
            }

            image.__objectUrl = imageUrl;
            loadedImage = image;
            loadedImageName = file.name;
            drawLoadedImage();
            showStatus('Local image loaded.');
        }, { once: true });

        image.addEventListener('error', () => {
            URL.revokeObjectURL(imageUrl);
            showStatus('The selected image could not be decoded.');
        }, { once: true });

        image.src = imageUrl;
    });

    thresholdInput.addEventListener('input', () => {
        const value = clamp(Number(thresholdInput.value) || 0, 0, 255);
        thresholdValue.textContent = String(value);
        settings.legacyTools.imageThreshold = value;
        saveSettings();
    });

    invertInput.addEventListener('change', () => {
        settings.legacyTools.invertPattern = invertInput.checked;
        saveSettings();
    });

    legacyGet('#ptsc-legacy-convert').addEventListener(
        'click',
        convertImageToPattern
    );

    legacyGet('#ptsc-legacy-copy-pattern').addEventListener('click', () => {
        if (!settings.legacyTools.lastPattern) {
            convertImageToPattern();
        }

        if (settings.legacyTools.lastPattern) {
            copyText(
                settings.legacyTools.lastPattern,
                'Pattern JSON copied.'
            );
        }
    });

    legacyGet('#ptsc-legacy-download-pattern').addEventListener('click', () => {
        if (!settings.legacyTools.lastPattern) {
            convertImageToPattern();
        }

        if (!settings.legacyTools.lastPattern) {
            return;
        }

        legacyDownloadText(
            settings.legacyTools.lastPattern,
            `pony-town-pattern-${legacyTimestampForFilename()}.json`,
            'application/json'
        );

        showStatus('Pattern JSON saved.');
    });

    codeInput.addEventListener('input', () => {
        settings.legacyTools.lastScanText = codeInput.value;
        saveSettings();
    });

    legacyGet('#ptsc-legacy-scan').addEventListener('click', () => {
        const code = codeInput.value.slice(0, LEGACY_MAX_CODE_LENGTH);

        if (!code.trim()) {
            showStatus('Paste code before scanning it.');
            return;
        }

        scanLegacyCode(code);
        showStatus('Static code scan completed.');
    });

    legacyGet('#ptsc-legacy-load-uploaded-signatures').addEventListener(
        'click',
        showBlockedSignatures
    );

    legacyGet('#ptsc-legacy-clear-scan').addEventListener('click', () => {
        codeInput.value = '';
        scanOutput.replaceChildren();
        scanSummary.textContent =
            'The scanner performs static text checks only. It never executes pasted code.';
        settings.legacyTools.lastScanText = '';
        saveSettings();
    });

    randomMinInput.value = String(settings.legacyTools.randomMinimum);
    randomMaxInput.value = String(settings.legacyTools.randomMaximum);
    thresholdInput.value = String(settings.legacyTools.imageThreshold);
    thresholdValue.textContent = String(settings.legacyTools.imageThreshold);
    invertInput.checked = settings.legacyTools.invertPattern;
    codeInput.value = settings.legacyTools.lastScanText;

    if (settings.legacyTools.lastPattern) {
        try {
            const parsed = JSON.parse(settings.legacyTools.lastPattern);
            patternOutput.textContent =
                `Saved pattern: ${parsed.width}×${parsed.height} · ` +
                `${Array.isArray(parsed.values) ? parsed.values.length.toLocaleString() : 0} values.`;
        } catch {
            settings.legacyTools.lastPattern = '';
        }
    }

    applyActiveTab();
    saveSettings();
})();


/*
 * PTSC Automatic Chat Translation tab
 *
 * Local behavior:
 * - Observes visible DOM chat lines only after the user enables auto-translation.
 * - Uses an on-device browser translator when available, otherwise an
 *   optional public no-account translation service or a configured endpoint.
 * - Does not access Pony Town sockets, account data, cookies, tokens,
 *   coordinates, character data, or hidden messages.
 * - Never sends chat messages automatically. Outgoing translations are placed
 *   into the chat input only when the user presses the replace button.
 */
(() => {
    'use strict';

    const TRANSLATION_PROTOCOL_VERSION = '1.0';
    const DEFAULT_TRANSLATION_ENDPOINT =
        'https://ptsc-translate.therealredthunder.workers.dev/translate';
    const PUBLIC_TRANSLATION_ENDPOINT =
        'https://api.mymemory.translated.net/get';
    const TRANSLATION_PROVIDERS = new Set([
        'automatic',
        'browser',
        'public',
        'custom'
    ]);
    const MAX_TRANSLATION_TEXT = 500;
    const MAX_RECENT_TRANSLATIONS = 60;
    const MAX_REQUESTS_PER_MINUTE = 24;

    const TRANSLATION_LANGUAGES = [
        { id: 'ar', model: 'ar', label: 'العربية — Arabic' },
        { id: 'be', model: 'be', label: 'Беларуская — Belarusian' },
        { id: 'bg', model: 'bg', label: 'Български — Bulgarian' },
        { id: 'bs', model: 'bs', label: 'Bosanski — Bosnian' },
        { id: 'hr', model: 'hr', label: 'Hrvatski — Croatian' },
        { id: 'zh-Hans', model: 'zh', label: '简体中文 — Chinese (Simplified)' },
        { id: 'zh-Hant', model: 'zh', label: '繁體中文 — Chinese (Traditional)' },
        { id: 'cs', model: 'cs', label: 'Čeština — Czech' },
        { id: 'da', model: 'da', label: 'Dansk — Danish' },
        { id: 'nl', model: 'nl', label: 'Nederlands — Dutch' },
        { id: 'en', model: 'en', label: 'English' },
        { id: 'fi', model: 'fi', label: 'Suomi — Finnish' },
        { id: 'tl', model: 'tl', label: 'Filipino / Tagalog' },
        { id: 'fr', model: 'fr', label: 'Français — French' },
        { id: 'de', model: 'de', label: 'Deutsch — German' },
        { id: 'el', model: 'el', label: 'Ελληνικά — Greek' },
        { id: 'he', model: 'he', label: 'עברית — Hebrew' },
        { id: 'hi', model: 'hi', label: 'हिन्दी — Hindi' },
        { id: 'hu', model: 'hu', label: 'Magyar — Hungarian' },
        { id: 'id', model: 'id', label: 'Bahasa Indonesia — Indonesian' },
        { id: 'it', model: 'it', label: 'Italiano — Italian' },
        { id: 'ja', model: 'ja', label: '日本語 — Japanese' },
        { id: 'ko', model: 'ko', label: '한국어 — Korean' },
        { id: 'ms', model: 'ms', label: 'Bahasa Melayu — Malay' },
        { id: 'mk', model: 'mk', label: 'Македонски — Macedonian' },
        { id: 'no', model: 'no', label: 'Norsk — Norwegian' },
        { id: 'pl', model: 'pl', label: 'Polski — Polish' },
        { id: 'pt-BR', model: 'pt', label: 'Português (Brasil)' },
        { id: 'pt-PT', model: 'pt', label: 'Português (Portugal)' },
        { id: 'ro', model: 'ro', label: 'Română — Romanian' },
        { id: 'ru', model: 'ru', label: 'Русский — Russian' },
        { id: 'sr', model: 'sr', label: 'Српски / Srpski — Serbian' },
        { id: 'sk', model: 'sk', label: 'Slovenčina — Slovak' },
        { id: 'sl', model: 'sl', label: 'Slovenščina — Slovenian' },
        { id: 'es-ES', model: 'es', label: 'Español (España)' },
        { id: 'es-419', model: 'es', label: 'Español (Latinoamérica)' },
        { id: 'sv', model: 'sv', label: 'Svenska — Swedish' },
        { id: 'th', model: 'th', label: 'ภาษาไทย — Thai' },
        { id: 'tr', model: 'tr', label: 'Türkçe — Turkish' },
        { id: 'uk', model: 'uk', label: 'Українська — Ukrainian' },
        { id: 'vi', model: 'vi', label: 'Tiếng Việt — Vietnamese' }
    ];

    const languageById = new Map(
        TRANSLATION_LANGUAGES.map(language => [language.id, language])
    );

    if (!settings.translation || typeof settings.translation !== 'object') {
        settings.translation = {};
    }

    Object.assign(settings.translation, {
        provider:
            TRANSLATION_PROVIDERS.has(settings.translation.provider)
                ? settings.translation.provider
                : 'automatic',
        endpoint:
            typeof settings.translation.endpoint === 'string'
                ? settings.translation.endpoint
                : DEFAULT_TRANSLATION_ENDPOINT,
        apiToken:
            typeof settings.translation.apiToken === 'string'
                ? settings.translation.apiToken
                : '',
        sourceLanguage:
            typeof settings.translation.sourceLanguage === 'string'
                ? settings.translation.sourceLanguage
                : 'auto',
        targetLanguage:
            typeof settings.translation.targetLanguage === 'string'
                ? settings.translation.targetLanguage
                : 'en',
        autoIncoming: Boolean(settings.translation.autoIncoming),
        injectIntoChat:
            settings.translation.injectIntoChat === undefined
                ? true
                : Boolean(settings.translation.injectIntoChat),
        showFeed:
            settings.translation.showFeed === undefined
                ? true
                : Boolean(settings.translation.showFeed),
        preserveOriginal:
            settings.translation.preserveOriginal === undefined
                ? true
                : Boolean(settings.translation.preserveOriginal),
        pauseWhenHidden:
            settings.translation.pauseWhenHidden === undefined
                ? true
                : Boolean(settings.translation.pauseWhenHidden),
        feedX: Number.isFinite(Number(settings.translation.feedX))
            ? Number(settings.translation.feedX)
            : null,
        feedY: Number.isFinite(Number(settings.translation.feedY))
            ? Number(settings.translation.feedY)
            : null,
        recent: Array.isArray(settings.translation.recent)
            ? settings.translation.recent.slice(0, MAX_RECENT_TRANSLATIONS)
            : []
    });

    if (
        settings.translation.sourceLanguage !== 'auto' &&
        !languageById.has(settings.translation.sourceLanguage)
    ) {
        settings.translation.sourceLanguage = 'auto';
    }

    if (!languageById.has(settings.translation.targetLanguage)) {
        settings.translation.targetLanguage = 'en';
    }

    const translationStyle = createElement('style');
    translationStyle.textContent = `
        #ptsc-tabs {
            flex-wrap: wrap;
        }

        .ptsc-tab-button {
            min-width: 68px;
        }

        #ptsc-translation-feed {
            position: fixed;
            right: 18px;
            bottom: 18px;
            width: min(390px, calc(100vw - 36px));
            max-height: 42vh;
            z-index: 2147483639;
            display: none;
            color: #f3f3f3;
            background: rgba(17, 19, 25, 0.95);
            border: 1px solid rgba(255, 255, 255, 0.18);
            border-radius: 10px;
            box-shadow: 0 9px 30px rgba(0, 0, 0, 0.46);
            font-family: Arial, sans-serif;
            font-size: 12px;
            overflow: hidden;
        }

        #ptsc-translation-feed-header {
            display: flex;
            align-items: center;
            gap: 7px;
            min-height: 36px;
            padding: 6px 8px 6px 10px;
            background: rgba(255, 255, 255, 0.08);
            cursor: move;
            user-select: none;
        }

        #ptsc-translation-feed-title {
            flex: 1;
            font-weight: 700;
        }

        #ptsc-translation-feed-list {
            max-height: calc(42vh - 36px);
            padding: 7px;
            overflow-y: auto;
        }

        .ptsc-translation-feed-entry {
            margin-bottom: 6px;
            padding: 7px;
            background: rgba(255, 255, 255, 0.06);
            border-radius: 6px;
            overflow-wrap: anywhere;
            user-select: text;
        }

        .ptsc-translation-feed-entry:last-child {
            margin-bottom: 0;
        }

        .ptsc-translation-original {
            color: #aeb4bd;
            font-size: 10px;
            margin-bottom: 3px;
        }

        .ptsc-translation-result {
            color: #f5f7fa;
            line-height: 1.4;
        }

        .ptsc-translation-meta {
            margin-top: 4px;
            color: #7f8792;
            font-size: 9px;
        }

        .ptsc-chat-translation {
            display: block !important;
            margin-top: 2px !important;
            padding-left: 8px !important;
            color: #c7f4d7 !important;
            font-size: 0.9em !important;
            font-style: italic !important;
            line-height: 1.3 !important;
            white-space: normal !important;
            pointer-events: auto !important;
            user-select: text !important;
        }

        .ptsc-translation-status-card {
            padding: 7px;
            border-radius: 6px;
            background: rgba(255, 255, 255, 0.055);
            border-left: 4px solid rgba(255, 255, 255, 0.22);
            line-height: 1.4;
        }

        .ptsc-translation-status-card[data-state="ready"] {
            border-left-color: #63d98c;
        }

        .ptsc-translation-status-card[data-state="busy"] {
            border-left-color: #ffd05c;
        }

        .ptsc-translation-status-card[data-state="error"] {
            border-left-color: #ff6969;
        }

        #ptsc-translation-recent {
            max-height: 230px;
            overflow-y: auto;
        }

        .ptsc-translation-recent-item {
            margin-top: 6px;
            padding: 7px;
            background: rgba(255, 255, 255, 0.055);
            border-radius: 6px;
            user-select: text;
        }

        .ptsc-translation-code {
            font-family: Consolas, monospace;
            font-size: 11px;
        }
    `;
    document.head.appendChild(translationStyle);

    const tabs = panel.querySelector('#ptsc-tabs');
    const content = panel.querySelector('#ptsc-content');

    if (
        !tabs ||
        !content ||
        panel.querySelector('[data-tab="translate"]')
    ) {
        return;
    }

    const translationTabButton = createElement('button', {
        className: 'ptsc-tab-button',
        text: 'Translate'
    });
    translationTabButton.type = 'button';
    translationTabButton.dataset.tab = 'translate';
    tabs.appendChild(translationTabButton);

    const translationPanel = createElement('section', {
        className: 'ptsc-tab-panel'
    });
    translationPanel.dataset.panel = 'translate';
    translationPanel.innerHTML = `
        <div class="ptsc-section">
            <span class="ptsc-label">Automatic chat translation</span>

            <div
                id="ptsc-translation-state"
                class="ptsc-translation-status-card"
                data-state="idle"
            >
                Translation is disabled.
            </div>

            <label class="ptsc-label" for="ptsc-translation-provider" style="margin-top: 9px;">
                Translation method
            </label>

            <select id="ptsc-translation-provider" class="ptsc-select">
                <option value="automatic">Automatic — on-device first, public fallback</option>
                <option value="browser">Browser on-device only</option>
                <option value="public">Public MyMemory API — no account</option>
                <option value="custom">Custom endpoint</option>
            </select>

            <div
                id="ptsc-translation-provider-note"
                class="ptsc-small"
                style="margin-top: 7px;"
            ></div>

            <div id="ptsc-translation-custom-settings" style="margin-top: 9px;">
                <label class="ptsc-label" for="ptsc-translation-endpoint">
                    Custom translation endpoint
                </label>

                <input
                    id="ptsc-translation-endpoint"
                    class="ptsc-input ptsc-translation-code"
                    type="url"
                    maxlength="300"
                    placeholder="https://example.workers.dev/translate"
                >

                <label class="ptsc-small" for="ptsc-translation-token" style="display: block; margin-top: 7px;">
                    Optional API token
                </label>

                <input
                    id="ptsc-translation-token"
                    class="ptsc-input ptsc-translation-code"
                    type="password"
                    maxlength="200"
                    autocomplete="off"
                    placeholder="Leave empty unless the endpoint requires one"
                >
            </div>

            <div class="ptsc-row">
                <button id="ptsc-translation-test" class="ptsc-button" type="button">
                    Test selected method
                </button>

                <button id="ptsc-translation-use-default" class="ptsc-button" type="button">
                    Use no-account mode
                </button>
            </div>
        </div>

        <div class="ptsc-section">
            <span class="ptsc-label">Languages</span>

            <label class="ptsc-small" for="ptsc-translation-source">
                Source language
            </label>

            <select id="ptsc-translation-source" class="ptsc-select"></select>

            <label class="ptsc-small" for="ptsc-translation-target" style="display: block; margin-top: 8px;">
                Translate messages into
            </label>

            <select id="ptsc-translation-target" class="ptsc-select"></select>

            <div class="ptsc-small" style="margin-top: 7px;">
                Regional Spanish and Portuguese options use the same underlying
                translation model language. Traditional Chinese is requested as
                a variant and may occasionally return mixed character forms.
            </div>
        </div>

        <div class="ptsc-section">
            <span class="ptsc-label">Incoming chat</span>

            <label class="ptsc-checkbox-row">
                <input id="ptsc-translation-auto" type="checkbox">
                Automatically translate new visible chat messages
            </label>

            <label class="ptsc-checkbox-row">
                <input id="ptsc-translation-inject" type="checkbox">
                Display translations below detected chat lines
            </label>

            <label class="ptsc-checkbox-row">
                <input id="ptsc-translation-feed-toggle" type="checkbox">
                Show the floating translation feed
            </label>

            <label class="ptsc-checkbox-row">
                <input id="ptsc-translation-preserve" type="checkbox">
                Keep the original text in the translation feed
            </label>

            <label class="ptsc-checkbox-row">
                <input id="ptsc-translation-pause-hidden" type="checkbox">
                Pause requests while the browser tab is hidden
            </label>

            <div class="ptsc-row">
                <button id="ptsc-translation-scan-chat" class="ptsc-button" type="button">
                    Scan visible chat
                </button>

                <button id="ptsc-translation-selected" class="ptsc-button" type="button">
                    Translate selection
                </button>
            </div>
        </div>

        <div class="ptsc-section">
            <span class="ptsc-label">Manual and outgoing translation</span>

            <textarea
                id="ptsc-translation-manual-input"
                class="ptsc-textarea"
                maxlength="${MAX_TRANSLATION_TEXT}"
                placeholder="Enter text, or load the current Pony Town chat input..."
            ></textarea>

            <div class="ptsc-row">
                <button id="ptsc-translation-load-chat-input" class="ptsc-button" type="button">
                    Load chat input
                </button>

                <button id="ptsc-translation-manual" class="ptsc-button" type="button">
                    Translate
                </button>
            </div>

            <div
                id="ptsc-translation-manual-output"
                class="ptsc-display"
                style="margin-top: 7px; min-height: 42px; user-select: text;"
            >
                No manual translation yet.
            </div>

            <div class="ptsc-row">
                <button id="ptsc-translation-copy-output" class="ptsc-button" type="button">
                    Copy result
                </button>

                <button id="ptsc-translation-replace-chat-input" class="ptsc-button" type="button">
                    Replace chat input
                </button>
            </div>

            <div class="ptsc-small" style="margin-top: 7px;">
                Replacing the chat input does not send it. You still review and
                send the message yourself.
            </div>
        </div>

        <div class="ptsc-section">
            <div style="display: flex; align-items: center; gap: 7px;">
                <span class="ptsc-label" style="flex: 1; margin: 0;">Recent translations</span>
                <button id="ptsc-translation-clear" class="ptsc-button" type="button" style="flex: 0 0 auto; min-height: 27px;">
                    Clear
                </button>
            </div>

            <div id="ptsc-translation-recent"></div>
        </div>

        <div class="ptsc-section">
            <span class="ptsc-label">Privacy and limits</span>

            <div class="ptsc-small">
                Browser mode translates locally on supported Edge or Chrome
                versions after the browser downloads the required language model.
                Public mode sends only the visible message text and selected
                language pair to MyMemory/Translated. Custom mode sends it to the
                endpoint you configure. No Pony Town cookies, account tokens,
                coordinates, character data, or hidden chat history are included.
                Public services can impose quotas, change behavior, or become
                unavailable, so the script caches results and limits request rate.
            </div>
        </div>
    `;
    content.appendChild(translationPanel);

    const feedOverlay = createElement('div', {
        id: 'ptsc-translation-feed'
    });
    feedOverlay.innerHTML = `
        <div id="ptsc-translation-feed-header">
            <span id="ptsc-translation-feed-title">Chat translations</span>
            <button id="ptsc-translation-feed-clear" class="ptsc-header-button" type="button" title="Clear translations">⌫</button>
            <button id="ptsc-translation-feed-close" class="ptsc-header-button" type="button" title="Hide translation feed">×</button>
        </div>
        <div id="ptsc-translation-feed-list"></div>
    `;
    document.body.appendChild(feedOverlay);

    const translationGet = selector => translationPanel.querySelector(selector);
    const providerSelect = translationGet('#ptsc-translation-provider');
    const providerNote = translationGet('#ptsc-translation-provider-note');
    const customSettings = translationGet('#ptsc-translation-custom-settings');
    const endpointInput = translationGet('#ptsc-translation-endpoint');
    const tokenInput = translationGet('#ptsc-translation-token');
    const sourceSelect = translationGet('#ptsc-translation-source');
    const targetSelect = translationGet('#ptsc-translation-target');
    const autoInput = translationGet('#ptsc-translation-auto');
    const injectInput = translationGet('#ptsc-translation-inject');
    const feedToggleInput = translationGet('#ptsc-translation-feed-toggle');
    const preserveInput = translationGet('#ptsc-translation-preserve');
    const pauseHiddenInput = translationGet('#ptsc-translation-pause-hidden');
    const stateElement = translationGet('#ptsc-translation-state');
    const recentElement = translationGet('#ptsc-translation-recent');
    const manualInput = translationGet('#ptsc-translation-manual-input');
    const manualOutput = translationGet('#ptsc-translation-manual-output');
    const feedList = feedOverlay.querySelector('#ptsc-translation-feed-list');
    const feedHeader = feedOverlay.querySelector('#ptsc-translation-feed-header');

    let manualTranslatedText = '';
    let chatObserver = null;
    let currentChatContainer = null;
    let reconnectChatObserverTimer = null;
    let translationQueue = Promise.resolve();
    let requestTimestamps = [];
    let processedMessageNodes = new WeakSet();
    const processedFingerprints = new Map();
    const translationCache = new Map();
    const browserTranslatorSessions = new Map();
    let browserLanguageDetectorPromise = null;

    function createLanguageOption(language) {
        const option = document.createElement('option');
        option.value = language.id;
        option.textContent = language.label;
        return option;
    }

    const autoOption = document.createElement('option');
    autoOption.value = 'auto';
    autoOption.textContent = 'Auto-detect';
    sourceSelect.appendChild(autoOption);

    TRANSLATION_LANGUAGES.forEach(language => {
        sourceSelect.appendChild(createLanguageOption(language));
        targetSelect.appendChild(createLanguageOption(language));
    });

    function cleanEndpoint(value) {
        const input = String(value || '').trim();
        if (!input) {
            return '';
        }

        try {
            const parsed = new URL(input);
            if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
                return '';
            }
            return parsed.toString();
        } catch {
            return '';
        }
    }

    function translationProviderLabel(provider) {
        const labels = {
            automatic: 'Automatic',
            browser: 'Browser on-device',
            public: 'MyMemory public API',
            custom: 'Custom endpoint'
        };

        return labels[provider] || provider || 'Unknown';
    }

    function applyProviderInterface() {
        const provider = TRANSLATION_PROVIDERS.has(settings.translation.provider)
            ? settings.translation.provider
            : 'automatic';

        providerSelect.value = provider;
        customSettings.hidden = provider !== 'custom';

        const browserSupported = typeof globalThis.Translator !== 'undefined';
        const detectorSupported = typeof globalThis.LanguageDetector !== 'undefined';

        const notes = {
            automatic:
                `Uses the browser's private on-device Translator API first${
                    browserSupported ? '' : ' when available'
                }, then falls back to the public MyMemory service. No personal API or Worker is required.`,
            browser:
                browserSupported
                    ? `Translations run locally in this browser. Language detection is ${
                        detectorSupported ? 'available' : 'not currently available'
                    }. The first use of a language pair may download a model.`
                    : 'The on-device Translator API is unavailable in this browser version. Use Automatic or Public mode instead.',
            public:
                'Uses MyMemory without an account. Message text is sent to MyMemory/Translated and the service may enforce public quotas or temporary limits.',
            custom:
                'Uses only the endpoint and optional token below. This mode is retained for private or self-hosted translation services.'
        };

        providerNote.textContent = notes[provider];
    }

    function browserLanguageCode(id) {
        if (id === 'auto') {
            return 'auto';
        }

        const aliases = {
            tl: 'fil'
        };

        return aliases[id] || id;
    }

    function publicLanguageCode(id) {
        if (id === 'auto') {
            return 'autodetect';
        }

        const aliases = {
            'zh-Hans': 'zh-CN',
            'zh-Hant': 'zh-TW',
            'es-419': 'es',
            tl: 'tl'
        };

        return aliases[id] || id;
    }

    function trimToUtf8Bytes(value, maximumBytes) {
        const encoder = new TextEncoder();
        const characters = [...String(value || '')];
        let output = '';

        for (const character of characters) {
            const candidate = output + character;
            if (encoder.encode(candidate).length > maximumBytes) {
                break;
            }
            output = candidate;
        }

        return output;
    }

    function decodeHtmlEntities(value) {
        const textarea = document.createElement('textarea');
        textarea.innerHTML = String(value || '');
        return textarea.value;
    }

    function gmRequestJson(url) {
        return new Promise((resolve, reject) => {
            if (typeof GM_xmlhttpRequest !== 'function') {
                fetch(url, {
                    method: 'GET',
                    mode: 'cors',
                    cache: 'no-store',
                    credentials: 'omit',
                    headers: {
                        accept: 'application/json'
                    }
                })
                    .then(async response => {
                        const payload = await response.json().catch(() => null);
                        if (!response.ok) {
                            throw new Error(
                                payload?.responseDetails ||
                                payload?.message ||
                                `Public translation returned HTTP ${response.status}.`
                            );
                        }
                        resolve(payload);
                    })
                    .catch(reject);
                return;
            }

            GM_xmlhttpRequest({
                method: 'GET',
                url,
                timeout: 20000,
                anonymous: true,
                headers: {
                    accept: 'application/json'
                },
                onload(response) {
                    let payload = null;
                    try {
                        payload = JSON.parse(response.responseText);
                    } catch {
                        payload = null;
                    }

                    if (response.status < 200 || response.status >= 300) {
                        reject(
                            new Error(
                                payload?.responseDetails ||
                                payload?.message ||
                                `Public translation returned HTTP ${response.status}.`
                            )
                        );
                        return;
                    }

                    resolve(payload);
                },
                ontimeout() {
                    reject(new Error('The public translation request timed out.'));
                },
                onerror() {
                    reject(new Error('The public translation service could not be reached.'));
                }
            });
        });
    }

    function translationLanguageLabel(id) {
        if (id === 'auto') {
            return 'Auto';
        }

        const exact = languageById.get(id);
        if (exact) {
            return exact.label;
        }

        const modelMatch = TRANSLATION_LANGUAGES.find(language => {
            return language.model === id;
        });

        return modelMatch?.label || id || 'Unknown';
    }

    function setTranslationState(message, state = 'idle') {
        stateElement.textContent = message;
        stateElement.dataset.state = state;
    }

    function normalizeMessageText(value) {
        return String(value || '')
            .replace(/[\u0000-\u001F\u007F]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, MAX_TRANSLATION_TEXT);
    }

    function shouldTranslateText(text) {
        if (text.length < 2 || text.length > MAX_TRANSLATION_TEXT) {
            return false;
        }

        if (/^\s*\/(?:help|clear|leave|roll|turn|sit|stand|sleep|wake)\b/i.test(text)) {
            return false;
        }

        if (/^(?:https?:\/\/|www\.)\S+$/i.test(text)) {
            return false;
        }

        if (!/[\p{L}\p{N}]/u.test(text)) {
            return false;
        }

        return true;
    }

    function cacheKey(text, sourceLanguage, targetLanguage) {
        return `${sourceLanguage}\u0000${targetLanguage}\u0000${text}`;
    }

    function pruneRequestTimestamps() {
        const cutoff = Date.now() - 60_000;
        requestTimestamps = requestTimestamps.filter(value => value >= cutoff);
    }

    function enforceLocalRateLimit() {
        pruneRequestTimestamps();
        if (requestTimestamps.length >= MAX_REQUESTS_PER_MINUTE) {
            throw new Error(
                `Local translation limit reached (${MAX_REQUESTS_PER_MINUTE} requests per minute).`
            );
        }
        requestTimestamps.push(Date.now());
    }

    function extractTranslatedText(payload) {
        const candidates = [
            payload?.translated_text,
            payload?.translation,
            payload?.translatedText,
            payload?.result?.translated_text,
            payload?.result?.translation,
            payload?.result?.translatedText,
            payload?.result?.response,
            payload?.response,
            typeof payload?.result === 'string' ? payload.result : '',
            typeof payload === 'string' ? payload : ''
        ];

        const result = candidates.find(value => {
            return typeof value === 'string' && value.trim();
        });

        return result ? normalizeMessageText(result) : '';
    }

    async function detectLanguageOnDevice(text) {
        const LanguageDetectorApi = globalThis.LanguageDetector;
        if (!LanguageDetectorApi) {
            throw new Error('On-device language detection is unavailable.');
        }

        if (!browserLanguageDetectorPromise) {
            browserLanguageDetectorPromise = (async () => {
                const availability = await LanguageDetectorApi.availability();
                if (availability === 'unavailable') {
                    throw new Error('The browser language detector is unavailable.');
                }

                return LanguageDetectorApi.create({
                    monitor(monitor) {
                        monitor.addEventListener('downloadprogress', event => {
                            const progress = Math.round((event.loaded || 0) * 100);
                            setTranslationState(
                                `Downloading language detector… ${progress}%`,
                                'busy'
                            );
                        });
                    }
                });
            })().catch(error => {
                browserLanguageDetectorPromise = null;
                throw error;
            });
        }

        const detector = await browserLanguageDetectorPromise;
        const results = await detector.detect(text);
        const best = Array.isArray(results) ? results[0] : null;
        const detected = best?.detectedLanguage || best?.language;

        if (!detected) {
            throw new Error('The browser could not detect the source language.');
        }

        return detected;
    }

    async function getBrowserTranslator(sourceLanguage, targetLanguage) {
        const TranslatorApi = globalThis.Translator;
        if (!TranslatorApi) {
            throw new Error('The browser on-device Translator API is unavailable.');
        }

        const sessionKey = `${sourceLanguage}\u0000${targetLanguage}`;
        if (!browserTranslatorSessions.has(sessionKey)) {
            const sessionPromise = (async () => {
                const availability = await TranslatorApi.availability({
                    sourceLanguage,
                    targetLanguage
                });

                if (availability === 'unavailable') {
                    throw new Error(
                        `The browser does not support ${sourceLanguage} → ${targetLanguage} on this device.`
                    );
                }

                return TranslatorApi.create({
                    sourceLanguage,
                    targetLanguage,
                    monitor(monitor) {
                        monitor.addEventListener('downloadprogress', event => {
                            const progress = Math.round((event.loaded || 0) * 100);
                            setTranslationState(
                                `Downloading ${sourceLanguage} → ${targetLanguage} model… ${progress}%`,
                                'busy'
                            );
                        });
                    }
                });
            })().catch(error => {
                browserTranslatorSessions.delete(sessionKey);
                throw error;
            });

            browserTranslatorSessions.set(sessionKey, sessionPromise);
        }

        return browserTranslatorSessions.get(sessionKey);
    }

    async function requestBrowserTranslation(text, sourceLanguage, targetLanguage) {
        let resolvedSource = sourceLanguage;
        if (resolvedSource === 'auto') {
            resolvedSource = await detectLanguageOnDevice(text);
        }

        resolvedSource = browserLanguageCode(resolvedSource);
        const resolvedTarget = browserLanguageCode(targetLanguage);

        if (resolvedSource.toLowerCase() === resolvedTarget.toLowerCase()) {
            return {
                original: text,
                translated: text,
                sourceLanguage: resolvedSource,
                targetLanguage: resolvedTarget,
                provider: 'browser',
                timestamp: Date.now()
            };
        }

        const translator = await getBrowserTranslator(
            resolvedSource,
            resolvedTarget
        );
        const translated = normalizeMessageText(await translator.translate(text));

        if (!translated) {
            throw new Error('The browser returned no translated text.');
        }

        return {
            original: text,
            translated,
            sourceLanguage: resolvedSource,
            targetLanguage: resolvedTarget,
            provider: 'browser',
            timestamp: Date.now()
        };
    }

    async function requestPublicTranslation(text, sourceLanguage, targetLanguage) {
        const publicText = trimToUtf8Bytes(text, 480);
        if (!publicText) {
            throw new Error('The text is too long for the public translation service.');
        }

        const source = publicLanguageCode(sourceLanguage);
        const target = publicLanguageCode(targetLanguage);
        const url = new URL(PUBLIC_TRANSLATION_ENDPOINT);
        url.searchParams.set('q', publicText);
        url.searchParams.set('langpair', `${source}|${target}`);
        url.searchParams.set('mt', '1');

        const payload = await gmRequestJson(url.toString());
        const status = Number(payload?.responseStatus ?? 200);
        if (status !== 200) {
            throw new Error(
                payload?.responseDetails ||
                `MyMemory returned status ${status}.`
            );
        }

        const translated = normalizeMessageText(
            decodeHtmlEntities(payload?.responseData?.translatedText)
        );

        if (!translated) {
            throw new Error('The public service returned no translated text.');
        }

        const detected =
            payload?.responseData?.detectedLanguage ||
            payload?.detectedLanguage ||
            (sourceLanguage === 'auto' ? 'auto' : sourceLanguage);

        return {
            original: text,
            translated,
            sourceLanguage: detected,
            targetLanguage,
            provider: 'public',
            timestamp: Date.now()
        };
    }

    async function requestCustomTranslation(text, sourceLanguage, targetLanguage) {
        const endpoint = cleanEndpoint(settings.translation.endpoint);
        if (!endpoint) {
            throw new Error('Set a valid custom translation endpoint first.');
        }

        const headers = {
            'content-type': 'application/json',
            accept: 'application/json'
        };

        const token = String(settings.translation.apiToken || '').trim();
        if (token) {
            headers['x-ptsc-token'] = token;
        }

        const response = await fetch(endpoint, {
            method: 'POST',
            mode: 'cors',
            cache: 'no-store',
            credentials: 'omit',
            headers,
            body: JSON.stringify({
                protocol: TRANSLATION_PROTOCOL_VERSION,
                text,
                source_lang: sourceLanguage,
                target_lang: targetLanguage
            })
        });

        let payload = null;
        try {
            payload = await response.json();
        } catch {
            payload = null;
        }

        if (!response.ok) {
            throw new Error(
                payload?.error ||
                payload?.message ||
                `Custom translation endpoint returned HTTP ${response.status}.`
            );
        }

        const translated = extractTranslatedText(payload);
        if (!translated) {
            throw new Error('The custom endpoint returned no translated text.');
        }

        return {
            original: text,
            translated,
            sourceLanguage:
                payload?.source_lang ||
                payload?.detected_source ||
                sourceLanguage,
            targetLanguage: payload?.target_lang || targetLanguage,
            provider: 'custom',
            timestamp: Date.now(),
            cached: Boolean(payload?.cached)
        };
    }

    async function requestTranslation(text, options = {}) {
        const normalizedText = normalizeMessageText(text);
        if (!shouldTranslateText(normalizedText)) {
            throw new Error('The text is empty or not suitable for translation.');
        }

        if (
            settings.translation.pauseWhenHidden &&
            document.hidden &&
            !options.force
        ) {
            throw new Error('Translation paused while this browser tab is hidden.');
        }

        const provider = TRANSLATION_PROVIDERS.has(options.provider)
            ? options.provider
            : settings.translation.provider;
        const sourceLanguage =
            options.sourceLanguage || settings.translation.sourceLanguage;
        const targetLanguage =
            options.targetLanguage || settings.translation.targetLanguage;
        const key = cacheKey(
            normalizedText,
            sourceLanguage,
            targetLanguage,
            provider
        );

        if (translationCache.has(key)) {
            return {
                ...translationCache.get(key),
                cached: true
            };
        }

        enforceLocalRateLimit();

        let result;
        if (provider === 'browser') {
            result = await requestBrowserTranslation(
                normalizedText,
                sourceLanguage,
                targetLanguage
            );
        } else if (provider === 'public') {
            result = await requestPublicTranslation(
                normalizedText,
                sourceLanguage,
                targetLanguage
            );
        } else if (provider === 'custom') {
            result = await requestCustomTranslation(
                normalizedText,
                sourceLanguage,
                targetLanguage
            );
        } else {
            const errors = [];

            try {
                result = await requestBrowserTranslation(
                    normalizedText,
                    sourceLanguage,
                    targetLanguage
                );
            } catch (error) {
                errors.push(`Browser: ${error.message}`);
            }

            if (!result) {
                try {
                    result = await requestPublicTranslation(
                        normalizedText,
                        sourceLanguage,
                        targetLanguage
                    );
                } catch (error) {
                    errors.push(`Public: ${error.message}`);
                }
            }

            if (!result) {
                throw new Error(
                    `No no-account translation method succeeded. ${errors.join(' | ')}`
                );
            }
        }

        translationCache.set(key, result);
        if (translationCache.size > 300) {
            const oldestKey = translationCache.keys().next().value;
            translationCache.delete(oldestKey);
        }

        return result;
    }

    function enqueueTranslation(text, options = {}) {
        const task = translationQueue.then(() => requestTranslation(text, options));
        translationQueue = task.catch(() => undefined);
        return task;
    }

    function saveRecentTranslation(result) {
        const entry = {
            id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
            original: result.original,
            translated: result.translated,
            sourceLanguage: result.sourceLanguage,
            targetLanguage: result.targetLanguage,
            provider: result.provider || settings.translation.provider,
            timestamp: result.timestamp || Date.now()
        };

        settings.translation.recent.unshift(entry);
        settings.translation.recent = settings.translation.recent.slice(
            0,
            MAX_RECENT_TRANSLATIONS
        );
        saveSettings();
        renderRecentTranslations();
        renderFeed();
    }

    function formatTranslationMeta(entry) {
        const source = translationLanguageLabel(entry.sourceLanguage);
        const target = translationLanguageLabel(entry.targetLanguage);
        const time = new Date(entry.timestamp).toLocaleTimeString();
        const provider = translationProviderLabel(entry.provider);
        return `${source} → ${target} · ${provider} · ${time}`;
    }

    function createTranslationEntry(entry, feed = false) {
        const wrapper = createElement('div', {
            className: feed
                ? 'ptsc-translation-feed-entry'
                : 'ptsc-translation-recent-item'
        });

        if (settings.translation.preserveOriginal && entry.original) {
            wrapper.appendChild(
                createElement('div', {
                    className: 'ptsc-translation-original',
                    text: entry.original
                })
            );
        }

        wrapper.appendChild(
            createElement('div', {
                className: 'ptsc-translation-result',
                text: entry.translated
            })
        );

        wrapper.appendChild(
            createElement('div', {
                className: 'ptsc-translation-meta',
                text: formatTranslationMeta(entry)
            })
        );

        wrapper.addEventListener('dblclick', () => {
            copyText(entry.translated, 'Translation copied.');
        });

        return wrapper;
    }

    function renderRecentTranslations() {
        recentElement.replaceChildren();

        if (settings.translation.recent.length === 0) {
            recentElement.appendChild(
                createElement('div', {
                    className: 'ptsc-small',
                    text: 'No translations yet.'
                })
            );
            return;
        }

        settings.translation.recent.slice(0, 20).forEach(entry => {
            recentElement.appendChild(createTranslationEntry(entry, false));
        });
    }

    function renderFeed() {
        feedList.replaceChildren();

        settings.translation.recent.slice(0, 12).forEach(entry => {
            feedList.appendChild(createTranslationEntry(entry, true));
        });

        feedOverlay.style.display =
            settings.translation.showFeed && settings.translation.recent.length > 0
                ? 'block'
                : 'none';
    }

    function applyFeedPosition() {
        if (
            Number.isFinite(settings.translation.feedX) &&
            Number.isFinite(settings.translation.feedY)
        ) {
            const maximumX = Math.max(0, innerWidth - feedOverlay.offsetWidth);
            const maximumY = Math.max(0, innerHeight - feedOverlay.offsetHeight);
            settings.translation.feedX = clamp(settings.translation.feedX, 0, maximumX);
            settings.translation.feedY = clamp(settings.translation.feedY, 0, maximumY);
            feedOverlay.style.right = 'auto';
            feedOverlay.style.bottom = 'auto';
            feedOverlay.style.left = `${settings.translation.feedX}px`;
            feedOverlay.style.top = `${settings.translation.feedY}px`;
        }
    }

    function findChatContainer() {
        const selectors = [
            '#chat',
            '[data-chat]',
            '[role="log"]',
            '[class*="chat-log" i]',
            '[class*="chat-messages" i]',
            '[class*="chat-history" i]',
            '[id*="chat-log" i]',
            '[id*="chat-messages" i]'
        ];

        const candidates = [];
        const proximityScores = new WeakMap();

        function addCandidate(element, proximity = 0) {
            if (!(element instanceof HTMLElement)) {
                return;
            }

            if (!candidates.includes(element)) {
                candidates.push(element);
            }

            proximityScores.set(
                element,
                Math.max(proximityScores.get(element) || 0, proximity)
            );
        }

        selectors.forEach(selector => {
            try {
                document.querySelectorAll(selector).forEach(element => {
                    addCandidate(element, element.id === 'chat' ? 12 : 4);
                });
            } catch {
                // Ignore unsupported selectors in older browsers.
            }
        });

        const chatAnchor = document.getElementById('chat');
        if (chatAnchor instanceof HTMLElement) {
            addCandidate(chatAnchor, 14);

            let ancestor = chatAnchor.parentElement;
            for (let depth = 1; ancestor && depth <= 4; depth++) {
                addCandidate(ancestor, 12 - depth * 2);

                if (ancestor.previousElementSibling instanceof HTMLElement) {
                    addCandidate(ancestor.previousElementSibling, 10 - depth);
                }

                if (ancestor.nextElementSibling instanceof HTMLElement) {
                    addCandidate(ancestor.nextElementSibling, 8 - depth);
                }

                ancestor = ancestor.parentElement;
            }

            if (chatAnchor.previousElementSibling instanceof HTMLElement) {
                addCandidate(chatAnchor.previousElementSibling, 12);
            }

            if (chatAnchor.nextElementSibling instanceof HTMLElement) {
                addCandidate(chatAnchor.nextElementSibling, 10);
            }
        }

        let best = null;
        let bestScore = -Infinity;

        candidates.forEach(element => {
            if (
                panel.contains(element) ||
                feedOverlay.contains(element) ||
                element instanceof HTMLInputElement ||
                element instanceof HTMLTextAreaElement ||
                element === document.body ||
                element === document.documentElement
            ) {
                return;
            }

            const rect = element.getBoundingClientRect();
            const style = getComputedStyle(element);
            if (
                rect.width < 80 ||
                rect.height < 30 ||
                rect.width * rect.height > innerWidth * innerHeight * 0.88 ||
                style.display === 'none' ||
                style.visibility === 'hidden'
            ) {
                return;
            }

            const identity = `${element.id} ${element.className}`.toLowerCase();
            let score = proximityScores.get(element) || 0;
            if (element.id === 'chat') score += 12;
            if (identity.includes('messages')) score += 8;
            if (identity.includes('history') || identity.includes('log')) score += 6;
            if (element.getAttribute('role') === 'log') score += 8;
            if (element.querySelector('input, textarea, [contenteditable="true"]')) score += 2;
            score += Math.min(10, element.childElementCount / 3);
            score += Math.min(8, rect.height / 100);

            if (score > bestScore) {
                best = element;
                bestScore = score;
            }
        });

        return best;
    }

    function findChatInput() {
        const direct = document.querySelector(
            '#chat textarea, #chat input[type="text"], textarea[id*="chat" i], input[id*="chat" i][type="text"], textarea[class*="chat" i], input[class*="chat" i][type="text"]'
        );
        if (direct instanceof HTMLInputElement || direct instanceof HTMLTextAreaElement) {
            return direct;
        }

        const inputs = [...document.querySelectorAll('textarea, input[type="text"]')]
            .filter(input => {
                if (panel.contains(input) || feedOverlay.contains(input)) {
                    return false;
                }
                const rect = input.getBoundingClientRect();
                return rect.width > 100 && rect.height > 15;
            });

        return inputs.find(input => {
            const identity = `${input.id} ${input.className} ${input.placeholder}`.toLowerCase();
            return identity.includes('chat') || identity.includes('message');
        }) || null;
    }

    function extractMessageText(messageElement) {
        const clone = messageElement.cloneNode(true);
        clone.querySelectorAll?.(
            '.ptsc-chat-translation, button, input, textarea, select, script, style'
        ).forEach(element => element.remove());
        return normalizeMessageText(clone.textContent || '');
    }

    function immediateChatMessageElement(node, container) {
        let element = node instanceof Element ? node : node.parentElement;
        if (!element || !container.contains(element)) {
            return null;
        }

        while (
            element.parentElement &&
            element.parentElement !== container &&
            container.contains(element.parentElement)
        ) {
            element = element.parentElement;
        }

        return element;
    }

    function fingerprintMessage(text) {
        return text.toLowerCase().replace(/\s+/g, ' ').slice(0, 300);
    }

    function pruneFingerprints() {
        const cutoff = Date.now() - 90_000;
        for (const [fingerprint, timestamp] of processedFingerprints.entries()) {
            if (timestamp < cutoff) {
                processedFingerprints.delete(fingerprint);
            }
        }
    }

    function injectTranslationIntoMessage(messageElement, result) {
        if (!settings.translation.injectIntoChat || !messageElement?.isConnected) {
            return;
        }

        if (messageElement.querySelector?.('.ptsc-chat-translation')) {
            return;
        }

        const translatedLine = createElement('span', {
            className: 'ptsc-chat-translation',
            text: `↳ ${result.translated}`
        });
        translatedLine.title = formatTranslationMeta(result);
        translatedLine.addEventListener('dblclick', event => {
            event.stopPropagation();
            copyText(result.translated, 'Translation copied.');
        });

        try {
            messageElement.appendChild(translatedLine);
        } catch {
            // Some framework-managed nodes reject children; the floating feed remains available.
        }
    }

    async function translateMessageElement(messageElement, force = false) {
        if (!(messageElement instanceof Element)) {
            return;
        }

        if (
            processedMessageNodes.has(messageElement) ||
            messageElement.closest('#ptsc-panel, #ptsc-translation-feed')
        ) {
            return;
        }

        const text = extractMessageText(messageElement);
        if (!shouldTranslateText(text)) {
            processedMessageNodes.add(messageElement);
            return;
        }

        pruneFingerprints();
        const fingerprint = fingerprintMessage(text);
        if (!force && processedFingerprints.has(fingerprint)) {
            processedMessageNodes.add(messageElement);
            return;
        }

        processedMessageNodes.add(messageElement);
        processedFingerprints.set(fingerprint, Date.now());

        try {
            setTranslationState('Translating a chat message…', 'busy');
            const result = await enqueueTranslation(text, { force });
            injectTranslationIntoMessage(messageElement, result);
            saveRecentTranslation(result);
            setTranslationState(
                `Automatic translation active · ${translationProviderLabel(settings.translation.provider)} · target: ${translationLanguageLabel(settings.translation.targetLanguage)}`,
                'ready'
            );
        } catch (error) {
            console.warn('[PTSC Translation] Message translation failed:', error);
            setTranslationState(error.message || 'Translation failed.', 'error');
        }
    }

    function scanChatContainer(container, force = false) {
        if (!container) {
            setTranslationState('Pony Town chat container was not detected yet.', 'error');
            return 0;
        }

        const candidates = [...container.children]
            .filter(element => element instanceof Element)
            .slice(-30);

        candidates.forEach(element => {
            translateMessageElement(element, force);
        });

        return candidates.length;
    }

    function stopChatObserver() {
        chatObserver?.disconnect();
        chatObserver = null;
        currentChatContainer = null;
        clearTimeout(reconnectChatObserverTimer);
        reconnectChatObserverTimer = null;
    }

    function scheduleChatObserverReconnect() {
        clearTimeout(reconnectChatObserverTimer);
        reconnectChatObserverTimer = setTimeout(() => {
            if (settings.translation.autoIncoming) {
                startChatObserver();
            }
        }, 2500);
    }

    function startChatObserver() {
        stopChatObserver();

        if (!settings.translation.autoIncoming) {
            setTranslationState('Translation is disabled.', 'idle');
            return;
        }

        currentChatContainer = findChatContainer();
        if (!currentChatContainer) {
            setTranslationState(
                'Waiting for the Pony Town chat interface to appear…',
                'busy'
            );
            scheduleChatObserverReconnect();
            return;
        }

        chatObserver = new MutationObserver(mutations => {
            if (!settings.translation.autoIncoming) {
                return;
            }

            for (const mutation of mutations) {
                mutation.addedNodes.forEach(node => {
                    const messageElement = immediateChatMessageElement(
                        node,
                        currentChatContainer
                    );
                    if (messageElement) {
                        translateMessageElement(messageElement, false);
                    }
                });
            }

            if (!currentChatContainer?.isConnected) {
                scheduleChatObserverReconnect();
            }
        });

        chatObserver.observe(currentChatContainer, {
            childList: true,
            subtree: true,
            characterData: false
        });

        setTranslationState(
            `Automatic translation active · ${translationProviderLabel(settings.translation.provider)} · target: ${translationLanguageLabel(settings.translation.targetLanguage)}`,
            'ready'
        );
    }

    async function performManualTranslation() {
        const text = normalizeMessageText(manualInput.value);
        if (!shouldTranslateText(text)) {
            showStatus('Enter text before translating it.');
            return;
        }

        try {
            manualOutput.textContent = 'Translating…';
            setTranslationState('Translating manual text…', 'busy');
            const result = await enqueueTranslation(text, { force: true });
            manualTranslatedText = result.translated;
            manualOutput.textContent = result.translated;
            saveRecentTranslation(result);
            setTranslationState(
                `${translationProviderLabel(result.provider)} is working.`,
                'ready'
            );
        } catch (error) {
            manualTranslatedText = '';
            manualOutput.textContent = error.message || 'Translation failed.';
            setTranslationState(error.message || 'Translation failed.', 'error');
        }
    }

    async function testTranslationEndpoint() {
        const previousInput = manualInput.value;
        manualInput.value = 'Hello, this is a translation test.';
        try {
            setTranslationState('Testing the selected translation method…', 'busy');
            const result = await enqueueTranslation(manualInput.value, {
                sourceLanguage: 'en',
                targetLanguage:
                    settings.translation.targetLanguage === 'en'
                        ? 'es-ES'
                        : settings.translation.targetLanguage,
                force: true
            });
            setTranslationState(
                `${translationProviderLabel(result.provider)} test passed: ${result.translated}`,
                'ready'
            );
            showStatus('Translation method test passed.');
        } catch (error) {
            setTranslationState(error.message || 'Translation test failed.', 'error');
            showStatus('Translation method test failed.');
        } finally {
            manualInput.value = previousInput;
        }
    }

    function applyTranslationSettings() {
        providerSelect.value = settings.translation.provider;
        endpointInput.value = settings.translation.endpoint;
        tokenInput.value = settings.translation.apiToken;
        sourceSelect.value = settings.translation.sourceLanguage;
        targetSelect.value = settings.translation.targetLanguage;
        autoInput.checked = settings.translation.autoIncoming;
        injectInput.checked = settings.translation.injectIntoChat;
        feedToggleInput.checked = settings.translation.showFeed;
        preserveInput.checked = settings.translation.preserveOriginal;
        pauseHiddenInput.checked = settings.translation.pauseWhenHidden;
        applyProviderInterface();

        renderRecentTranslations();
        renderFeed();
        applyFeedPosition();

        if (settings.translation.autoIncoming) {
            startChatObserver();
        } else {
            stopChatObserver();
            setTranslationState('Translation is disabled.', 'idle');
        }
    }

    translationTabButton.addEventListener('click', () => {
        settings.activeTab = 'translate';
        applyActiveTab();
        saveSettings();
    });

    providerSelect.addEventListener('change', () => {
        settings.translation.provider = TRANSLATION_PROVIDERS.has(providerSelect.value)
            ? providerSelect.value
            : 'automatic';
        translationCache.clear();
        processedMessageNodes = new WeakSet();
        processedFingerprints.clear();
        applyProviderInterface();
        saveSettings();

        if (settings.translation.autoIncoming) {
            startChatObserver();
        }
    });

    endpointInput.addEventListener('change', () => {
        const endpoint = cleanEndpoint(endpointInput.value);
        if (!endpoint) {
            if (settings.translation.provider === 'custom') {
                setTranslationState('The custom endpoint URL is invalid.', 'error');
            }
            return;
        }
        settings.translation.endpoint = endpoint;
        endpointInput.value = endpoint;
        saveSettings();
    });

    tokenInput.addEventListener('change', () => {
        settings.translation.apiToken = tokenInput.value.trim();
        saveSettings();
    });

    sourceSelect.addEventListener('change', () => {
        settings.translation.sourceLanguage = sourceSelect.value;
        translationCache.clear();
        browserTranslatorSessions.clear();
        processedMessageNodes = new WeakSet();
        processedFingerprints.clear();
        saveSettings();
    });

    targetSelect.addEventListener('change', () => {
        settings.translation.targetLanguage = targetSelect.value;
        translationCache.clear();
        browserTranslatorSessions.clear();
        processedMessageNodes = new WeakSet();
        processedFingerprints.clear();
        saveSettings();

        if (settings.translation.autoIncoming) {
            startChatObserver();
        }
    });

    autoInput.addEventListener('change', () => {
        settings.translation.autoIncoming = autoInput.checked;
        saveSettings();
        if (settings.translation.autoIncoming) {
            startChatObserver();
        } else {
            stopChatObserver();
            setTranslationState('Translation is disabled.', 'idle');
        }
    });

    injectInput.addEventListener('change', () => {
        settings.translation.injectIntoChat = injectInput.checked;
        saveSettings();
    });

    feedToggleInput.addEventListener('change', () => {
        settings.translation.showFeed = feedToggleInput.checked;
        saveSettings();
        renderFeed();
        applyFeedPosition();
    });

    preserveInput.addEventListener('change', () => {
        settings.translation.preserveOriginal = preserveInput.checked;
        saveSettings();
        renderRecentTranslations();
        renderFeed();
    });

    pauseHiddenInput.addEventListener('change', () => {
        settings.translation.pauseWhenHidden = pauseHiddenInput.checked;
        saveSettings();
    });

    translationGet('#ptsc-translation-test').addEventListener(
        'click',
        testTranslationEndpoint
    );

    translationGet('#ptsc-translation-use-default').addEventListener('click', () => {
        settings.translation.provider = 'automatic';
        providerSelect.value = 'automatic';
        translationCache.clear();
        applyProviderInterface();
        saveSettings();
        showStatus('No-account translation mode selected.');
    });

    translationGet('#ptsc-translation-scan-chat').addEventListener('click', () => {
        currentChatContainer = findChatContainer();
        const count = scanChatContainer(currentChatContainer, true);
        showStatus(
            count > 0
                ? `Queued up to ${count} visible chat lines.`
                : 'No visible chat lines were detected.'
        );
    });

    translationGet('#ptsc-translation-selected').addEventListener('click', () => {
        const selected = normalizeMessageText(window.getSelection()?.toString());
        if (!selected) {
            showStatus('Select visible text before using this button.');
            return;
        }
        manualInput.value = selected;
        performManualTranslation();
    });

    translationGet('#ptsc-translation-load-chat-input').addEventListener('click', () => {
        const chatInput = findChatInput();
        if (!chatInput) {
            showStatus('Pony Town chat input was not detected.');
            return;
        }
        manualInput.value = chatInput.value;
        showStatus('Current chat input loaded.');
    });

    translationGet('#ptsc-translation-manual').addEventListener(
        'click',
        performManualTranslation
    );

    translationGet('#ptsc-translation-copy-output').addEventListener('click', () => {
        if (!manualTranslatedText) {
            showStatus('Translate text before copying the result.');
            return;
        }
        copyText(manualTranslatedText, 'Translated text copied.');
    });

    translationGet('#ptsc-translation-replace-chat-input').addEventListener('click', () => {
        if (!manualTranslatedText) {
            showStatus('Translate text before replacing the chat input.');
            return;
        }

        const chatInput = findChatInput();
        if (!chatInput) {
            showStatus('Pony Town chat input was not detected.');
            return;
        }

        chatInput.value = manualTranslatedText;
        chatInput.dispatchEvent(new Event('input', { bubbles: true }));
        chatInput.dispatchEvent(new Event('change', { bubbles: true }));
        chatInput.focus();
        showStatus('Chat input replaced. Review it before sending.');
    });

    function clearTranslations() {
        settings.translation.recent = [];
        translationCache.clear();
        saveSettings();
        renderRecentTranslations();
        renderFeed();
        document.querySelectorAll('.ptsc-chat-translation').forEach(element => {
            element.remove();
        });
        showStatus('Saved translations cleared.');
    }

    translationGet('#ptsc-translation-clear').addEventListener(
        'click',
        clearTranslations
    );
    feedOverlay.querySelector('#ptsc-translation-feed-clear').addEventListener(
        'click',
        clearTranslations
    );
    feedOverlay.querySelector('#ptsc-translation-feed-close').addEventListener(
        'click',
        () => {
            settings.translation.showFeed = false;
            feedToggleInput.checked = false;
            saveSettings();
            renderFeed();
        }
    );

    let draggingFeed = false;
    let feedDragOffsetX = 0;
    let feedDragOffsetY = 0;

    feedHeader.addEventListener('pointerdown', event => {
        if (event.target.closest('button')) {
            return;
        }

        draggingFeed = true;
        const rect = feedOverlay.getBoundingClientRect();
        feedDragOffsetX = event.clientX - rect.left;
        feedDragOffsetY = event.clientY - rect.top;
        feedOverlay.style.right = 'auto';
        feedOverlay.style.bottom = 'auto';
        feedHeader.setPointerCapture(event.pointerId);
    });

    feedHeader.addEventListener('pointermove', event => {
        if (!draggingFeed) {
            return;
        }

        const x = clamp(
            event.clientX - feedDragOffsetX,
            0,
            Math.max(0, innerWidth - feedOverlay.offsetWidth)
        );
        const y = clamp(
            event.clientY - feedDragOffsetY,
            0,
            Math.max(0, innerHeight - feedOverlay.offsetHeight)
        );

        feedOverlay.style.left = `${x}px`;
        feedOverlay.style.top = `${y}px`;
        settings.translation.feedX = x;
        settings.translation.feedY = y;
    });

    feedHeader.addEventListener('pointerup', event => {
        if (!draggingFeed) {
            return;
        }
        draggingFeed = false;
        try {
            feedHeader.releasePointerCapture(event.pointerId);
        } catch {
            // Pointer capture may already be released.
        }
        saveSettings();
    });

    document.addEventListener('visibilitychange', () => {
        if (
            !document.hidden &&
            settings.translation.autoIncoming &&
            (!currentChatContainer || !currentChatContainer.isConnected)
        ) {
            startChatObserver();
        }
    });

    window.addEventListener('resize', () => {
        applyFeedPosition();
        saveSettings();
    });

    GM_registerMenuCommand('Toggle automatic chat translation', () => {
        settings.translation.autoIncoming = !settings.translation.autoIncoming;
        autoInput.checked = settings.translation.autoIncoming;
        saveSettings();
        if (settings.translation.autoIncoming) {
            startChatObserver();
        } else {
            stopChatObserver();
            setTranslationState('Translation is disabled.', 'idle');
        }
    });

    GM_registerMenuCommand('Translate selected text', () => {
        const selected = normalizeMessageText(window.getSelection()?.toString());
        if (!selected) {
            showStatus('Select visible text before translating it.');
            return;
        }
        manualInput.value = selected;
        settings.activeTab = 'translate';
        applyActiveTab();
        performManualTranslation();
    });

    applyTranslationSettings();
    applyActiveTab();
    saveSettings();
})();

/*
 * Local Minigames tab
 *
 * These games are fully local. They do not send inputs to Pony Town,
 * inspect game entities, or affect other players.
 */
(() => {
    'use strict';

    if (!settings.games || typeof settings.games !== 'object') {
        settings.games = {};
    }

    Object.assign(settings.games, {
        reactionBest:
            Number.isFinite(Number(settings.games.reactionBest))
                ? Number(settings.games.reactionBest)
                : null,
        reactionAttempts:
            Number.isFinite(Number(settings.games.reactionAttempts))
                ? Number(settings.games.reactionAttempts)
                : 0,
        tttWins: Number(settings.games.tttWins) || 0,
        tttLosses: Number(settings.games.tttLosses) || 0,
        tttDraws: Number(settings.games.tttDraws) || 0,
        clickSprintBest: Number(settings.games.clickSprintBest) || 0,
        sequenceBest: Number(settings.games.sequenceBest) || 0
    });

    const tabs = panel.querySelector('#ptsc-tabs');
    const content = panel.querySelector('#ptsc-content');
    if (!tabs || !content || panel.querySelector('[data-tab="games"]')) {
        return;
    }

    const gamesStyle = createElement('style');
    gamesStyle.textContent = `
        .ptsc-game-card {
            padding: 9px;
            margin-top: 8px;
            background: rgba(255,255,255,.05);
            border: 1px solid rgba(255,255,255,.09);
            border-radius: 8px;
        }

        .ptsc-game-title {
            margin-bottom: 6px;
            font-weight: 700;
        }

        #ptsc-reaction-pad {
            width: 100%;
            min-height: 115px;
            margin-top: 7px;
            color: white;
            background: rgba(120, 120, 120, .25);
            border: 1px solid rgba(255,255,255,.16);
            border-radius: 8px;
            cursor: pointer;
            font-size: 16px;
            font-weight: 700;
        }

        #ptsc-reaction-pad[data-state="waiting"] {
            background: rgba(170, 75, 45, .36);
        }

        #ptsc-reaction-pad[data-state="ready"] {
            background: rgba(45, 160, 85, .48);
        }

        #ptsc-ttt-board {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 6px;
            margin-top: 8px;
        }

        .ptsc-ttt-cell {
            aspect-ratio: 1;
            min-height: 58px;
            color: white;
            background: rgba(255,255,255,.07);
            border: 1px solid rgba(255,255,255,.15);
            border-radius: 7px;
            cursor: pointer;
            font-size: 25px;
            font-weight: 700;
        }

        .ptsc-sequence-pads {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 7px;
            margin-top: 8px;
        }

        .ptsc-sequence-pad {
            min-height: 72px;
            opacity: .72;
            border: 1px solid rgba(255,255,255,.22);
            border-radius: 8px;
            cursor: pointer;
            transition: opacity 100ms ease, transform 100ms ease;
        }

        .ptsc-sequence-pad[data-pad="0"] { background: #b84c4c; }
        .ptsc-sequence-pad[data-pad="1"] { background: #4777bd; }
        .ptsc-sequence-pad[data-pad="2"] { background: #4c9a62; }
        .ptsc-sequence-pad[data-pad="3"] { background: #b0903e; }

        .ptsc-sequence-pad.ptsc-lit {
            opacity: 1;
            transform: scale(.96);
            box-shadow: 0 0 18px rgba(255,255,255,.42);
        }

        #ptsc-click-sprint-pad {
            width: 100%;
            min-height: 100px;
            margin-top: 7px;
            color: white;
            background: rgba(90, 125, 190, .28);
            border: 1px solid rgba(150, 185, 245, .35);
            border-radius: 8px;
            cursor: pointer;
            font-size: 18px;
            font-weight: 700;
        }
    `;
    document.head.appendChild(gamesStyle);

    const gamesTabButton = createElement('button', {
        className: 'ptsc-tab-button',
        text: 'Games'
    });
    gamesTabButton.type = 'button';
    gamesTabButton.dataset.tab = 'games';
    tabs.appendChild(gamesTabButton);

    const gamesPanel = createElement('section', {
        className: 'ptsc-tab-panel'
    });
    gamesPanel.dataset.panel = 'games';
    gamesPanel.innerHTML = `
        <div class="ptsc-section">
            <span class="ptsc-label">Local minigames</span>
            <div class="ptsc-small">
                These run entirely inside the Companion panel. They do not automate or interact with Pony Town gameplay.
            </div>
        </div>

        <div class="ptsc-game-card">
            <div class="ptsc-game-title">Reaction test</div>
            <div id="ptsc-reaction-stats" class="ptsc-small"></div>
            <button id="ptsc-reaction-pad" type="button" data-state="idle">Start reaction test</button>
        </div>

        <div class="ptsc-game-card">
            <div class="ptsc-game-title">Tic-tac-toe vs Companion AI</div>
            <div id="ptsc-ttt-status" class="ptsc-small">You are X.</div>
            <div id="ptsc-ttt-board"></div>
            <div class="ptsc-row">
                <button id="ptsc-ttt-reset" class="ptsc-button" type="button">New game</button>
                <div id="ptsc-ttt-score" class="ptsc-small" style="flex:2;align-self:center;"></div>
            </div>
        </div>

        <div class="ptsc-game-card">
            <div class="ptsc-game-title">Sequence memory</div>
            <div id="ptsc-sequence-status" class="ptsc-small">Repeat the flashing pattern.</div>
            <div class="ptsc-sequence-pads">
                <button class="ptsc-sequence-pad" data-pad="0" type="button" aria-label="Red pad"></button>
                <button class="ptsc-sequence-pad" data-pad="1" type="button" aria-label="Blue pad"></button>
                <button class="ptsc-sequence-pad" data-pad="2" type="button" aria-label="Green pad"></button>
                <button class="ptsc-sequence-pad" data-pad="3" type="button" aria-label="Yellow pad"></button>
            </div>
            <button id="ptsc-sequence-start" class="ptsc-button" type="button" style="width:100%;margin-top:7px;">Start sequence</button>
        </div>

        <div class="ptsc-game-card">
            <div class="ptsc-game-title">10-second click sprint</div>
            <div id="ptsc-click-sprint-status" class="ptsc-small">Best: ${settings.games.clickSprintBest} clicks</div>
            <button id="ptsc-click-sprint-pad" type="button">Start sprint</button>
        </div>
    `;
    content.appendChild(gamesPanel);

    const gameGet = selector => gamesPanel.querySelector(selector);

    gamesTabButton.addEventListener('click', () => {
        settings.activeTab = 'games';
        applyActiveTab();
        saveSettings();
    });

    // Reaction test.
    const reactionPad = gameGet('#ptsc-reaction-pad');
    const reactionStats = gameGet('#ptsc-reaction-stats');
    let reactionState = 'idle';
    let reactionTimer = null;
    let reactionReadyAt = 0;

    function updateReactionStats() {
        reactionStats.textContent = `Best: ${settings.games.reactionBest == null ? '—' : `${Math.round(settings.games.reactionBest)} ms`} · Attempts: ${settings.games.reactionAttempts}`;
    }

    function resetReaction(text = 'Start reaction test') {
        clearTimeout(reactionTimer);
        reactionTimer = null;
        reactionState = 'idle';
        reactionPad.dataset.state = 'idle';
        reactionPad.textContent = text;
    }

    reactionPad.addEventListener('click', () => {
        if (reactionState === 'idle') {
            reactionState = 'waiting';
            reactionPad.dataset.state = 'waiting';
            reactionPad.textContent = 'Wait for green…';
            reactionTimer = setTimeout(() => {
                reactionState = 'ready';
                reactionReadyAt = performance.now();
                reactionPad.dataset.state = 'ready';
                reactionPad.textContent = 'CLICK!';
            }, 1400 + Math.random() * 3200);
            return;
        }

        if (reactionState === 'waiting') {
            resetReaction('Too early — click to retry');
            return;
        }

        if (reactionState === 'ready') {
            const elapsed = performance.now() - reactionReadyAt;
            settings.games.reactionAttempts += 1;
            if (settings.games.reactionBest == null || elapsed < settings.games.reactionBest) {
                settings.games.reactionBest = elapsed;
            }
            saveSettings();
            updateReactionStats();
            resetReaction(`${Math.round(elapsed)} ms — click to retry`);
        }
    });

    updateReactionStats();

    // Tic-tac-toe.
    const tttBoardElement = gameGet('#ptsc-ttt-board');
    const tttStatus = gameGet('#ptsc-ttt-status');
    const tttScore = gameGet('#ptsc-ttt-score');
    let tttBoard = Array(9).fill('');
    let tttFinished = false;
    const winningLines = [
        [0,1,2],[3,4,5],[6,7,8],
        [0,3,6],[1,4,7],[2,5,8],
        [0,4,8],[2,4,6]
    ];

    function tttWinner(board) {
        for (const [a,b,c] of winningLines) {
            if (board[a] && board[a] === board[b] && board[a] === board[c]) {
                return board[a];
            }
        }
        return board.every(Boolean) ? 'draw' : null;
    }

    function updateTttScore() {
        tttScore.textContent = `W ${settings.games.tttWins} · L ${settings.games.tttLosses} · D ${settings.games.tttDraws}`;
    }

    function findTttMove(mark) {
        for (let index = 0; index < 9; index++) {
            if (tttBoard[index]) continue;
            const test = [...tttBoard];
            test[index] = mark;
            if (tttWinner(test) === mark) return index;
        }
        return -1;
    }

    function chooseAiMove() {
        let move = findTttMove('O');
        if (move >= 0) return move;
        move = findTttMove('X');
        if (move >= 0) return move;
        if (!tttBoard[4]) return 4;
        const corners = [0,2,6,8].filter(index => !tttBoard[index]);
        if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
        const open = tttBoard.map((value,index) => value ? -1 : index).filter(index => index >= 0);
        return open[Math.floor(Math.random() * open.length)];
    }

    function finishTtt(result) {
        tttFinished = true;
        if (result === 'X') {
            settings.games.tttWins += 1;
            tttStatus.textContent = 'You won.';
        } else if (result === 'O') {
            settings.games.tttLosses += 1;
            tttStatus.textContent = 'Companion AI won.';
        } else {
            settings.games.tttDraws += 1;
            tttStatus.textContent = 'Draw.';
        }
        saveSettings();
        updateTttScore();
    }

    function renderTtt() {
        tttBoardElement.replaceChildren();
        tttBoard.forEach((value, index) => {
            const cell = createElement('button', {
                className: 'ptsc-ttt-cell',
                text: value
            });
            cell.type = 'button';
            cell.disabled = Boolean(value) || tttFinished;
            cell.addEventListener('click', () => {
                if (tttBoard[index] || tttFinished) return;
                tttBoard[index] = 'X';
                let result = tttWinner(tttBoard);
                renderTtt();
                if (result) {
                    finishTtt(result);
                    renderTtt();
                    return;
                }
                tttStatus.textContent = 'Companion AI is choosing…';
                setTimeout(() => {
                    if (tttFinished) return;
                    const move = chooseAiMove();
                    if (Number.isInteger(move)) tttBoard[move] = 'O';
                    result = tttWinner(tttBoard);
                    if (result) finishTtt(result);
                    else tttStatus.textContent = 'Your turn.';
                    renderTtt();
                }, 260);
            });
            tttBoardElement.appendChild(cell);
        });
    }

    function resetTtt() {
        tttBoard = Array(9).fill('');
        tttFinished = false;
        tttStatus.textContent = 'You are X. Your turn.';
        renderTtt();
        updateTttScore();
    }

    gameGet('#ptsc-ttt-reset').addEventListener('click', resetTtt);
    resetTtt();

    // Sequence memory.
    const sequencePads = [...gamesPanel.querySelectorAll('.ptsc-sequence-pad')];
    const sequenceStatus = gameGet('#ptsc-sequence-status');
    const sequenceStart = gameGet('#ptsc-sequence-start');
    let sequence = [];
    let sequenceInput = [];
    let sequenceAccepting = false;
    let sequenceShowing = false;

    function lightSequencePad(index, duration = 330) {
        const pad = sequencePads[index];
        pad.classList.add('ptsc-lit');
        setTimeout(() => pad.classList.remove('ptsc-lit'), duration);
    }

    async function showSequence() {
        sequenceShowing = true;
        sequenceAccepting = false;
        sequenceStatus.textContent = `Watch: level ${sequence.length}`;
        await new Promise(resolve => setTimeout(resolve, 450));
        for (const index of sequence) {
            lightSequencePad(index);
            await new Promise(resolve => setTimeout(resolve, 560));
        }
        sequenceInput = [];
        sequenceShowing = false;
        sequenceAccepting = true;
        sequenceStatus.textContent = 'Your turn.';
    }

    function startNextSequenceLevel() {
        sequence.push(Math.floor(Math.random() * 4));
        showSequence();
    }

    sequenceStart.addEventListener('click', () => {
        if (sequenceShowing) return;
        sequence = [];
        sequenceInput = [];
        sequenceStart.textContent = 'Restart sequence';
        startNextSequenceLevel();
    });

    sequencePads.forEach((pad, index) => {
        pad.addEventListener('click', () => {
            if (!sequenceAccepting || sequenceShowing) return;
            lightSequencePad(index, 180);
            sequenceInput.push(index);
            const currentIndex = sequenceInput.length - 1;
            if (sequenceInput[currentIndex] !== sequence[currentIndex]) {
                sequenceAccepting = false;
                const score = Math.max(0, sequence.length - 1);
                settings.games.sequenceBest = Math.max(settings.games.sequenceBest, score);
                saveSettings();
                sequenceStatus.textContent = `Wrong pad. Score ${score}; best ${settings.games.sequenceBest}.`;
                return;
            }
            if (sequenceInput.length === sequence.length) {
                sequenceAccepting = false;
                const score = sequence.length;
                settings.games.sequenceBest = Math.max(settings.games.sequenceBest, score);
                saveSettings();
                sequenceStatus.textContent = `Correct. Level ${score + 1}…`;
                setTimeout(startNextSequenceLevel, 650);
            }
        });
    });

    // Click sprint.
    const sprintPad = gameGet('#ptsc-click-sprint-pad');
    const sprintStatus = gameGet('#ptsc-click-sprint-status');
    let sprintRunning = false;
    let sprintClicks = 0;
    let sprintEndsAt = 0;
    let sprintTicker = null;

    function finishSprint() {
        sprintRunning = false;
        clearInterval(sprintTicker);
        settings.games.clickSprintBest = Math.max(settings.games.clickSprintBest, sprintClicks);
        saveSettings();
        sprintPad.textContent = 'Start another sprint';
        sprintStatus.textContent = `Score: ${sprintClicks} · Best: ${settings.games.clickSprintBest}`;
    }

    sprintPad.addEventListener('click', () => {
        if (!sprintRunning) {
            sprintRunning = true;
            sprintClicks = 0;
            sprintEndsAt = performance.now() + 10000;
            sprintPad.textContent = 'CLICK!';
            sprintTicker = setInterval(() => {
                const remaining = Math.max(0, sprintEndsAt - performance.now());
                sprintStatus.textContent = `${(remaining / 1000).toFixed(1)}s · ${sprintClicks} clicks`;
                if (remaining <= 0) finishSprint();
            }, 80);
            return;
        }
        if (performance.now() < sprintEndsAt) {
            sprintClicks += 1;
            sprintPad.textContent = String(sprintClicks);
        }
    });

    GM_registerMenuCommand('Open Companion minigames', () => {
        settings.activeTab = 'games';
        settings.panelVisible = true;
        applyPanelVisibility();
        applyActiveTab();
        saveSettings();
    });

    applyActiveTab();
    saveSettings();
})();

})();
