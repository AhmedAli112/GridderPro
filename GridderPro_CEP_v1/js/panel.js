(function () {
    'use strict';

    var STORAGE_KEY = 'CF_GridderPro_state_v1';
    var PREVIEW_DELAY = 100;
    var TOAST_DURATION = 3200;

    var defaultState = {
        system: 'isometric',
        units: 'pt',
        strokeWidthPt: 0.25,
        convertToGuides: false,
        constructionLayer: 'CF Gridder Pro',
        artboards: {
            scope: 'active',
            indices: []
        },
        isometric: {
            spacing: 24,
            include: {
                deg0: true,
                deg30: true,
                deg150: true
            }
        },
        ratio: {
            sequence: 'fibonacci',
            custom: '1,1,2,3,5',
            repeatsX: 3,
            repeatsY: 3
        }
    };

    var state = JSON.parse(JSON.stringify(defaultState));
    var docInfo = {
        artboards: [],
        activeArtboard: 0,
        units: 'pt'
    };

    var previewTimer = null;
    var toastTimer = null;

    var elements = {};

    function queryElements() {
        elements.systemSelect = document.getElementById('system-select');
        elements.isoSpacing = document.getElementById('iso-spacing');
        elements.unitSelect = document.getElementById('unit-select');
        elements.isoDeg0 = document.getElementById('iso-deg0');
        elements.isoDeg30 = document.getElementById('iso-deg30');
        elements.isoDeg150 = document.getElementById('iso-deg150');
        elements.ratioSequence = document.getElementById('ratio-sequence');
        elements.ratioCustomWrapper = document.getElementById('ratio-custom-wrapper');
        elements.ratioCustom = document.getElementById('ratio-custom');
        elements.ratioRepeatsX = document.getElementById('ratio-repeats-x');
        elements.ratioRepeatsY = document.getElementById('ratio-repeats-y');
        elements.scopeRadios = Array.prototype.slice.call(document.querySelectorAll('input[name="scope"]'));
        elements.selectArtboardsBtn = document.getElementById('select-artboards');
        elements.selectedCount = document.getElementById('selected-count');
        elements.convertGuides = document.getElementById('convert-guides');
        elements.strokeWidth = document.getElementById('stroke-width');
        elements.layerName = document.getElementById('layer-name');
        elements.previewBtn = document.getElementById('preview-btn');
        elements.applyBtn = document.getElementById('apply-btn');
        elements.clearPreviewBtn = document.getElementById('clear-preview-btn');
        elements.toast = document.getElementById('toast');
        elements.modal = document.getElementById('artboard-modal');
        elements.modalList = document.getElementById('artboard-list');
        elements.modalCancel = document.getElementById('modal-cancel');
        elements.modalApply = document.getElementById('modal-apply');
    }

    function mergeState(target, source) {
        if (!source) {
            return;
        }
        if (typeof source.system === 'string') {
            target.system = source.system;
        }
        if (typeof source.units === 'string') {
            target.units = source.units;
        }
        if (typeof source.strokeWidthPt === 'number' && !isNaN(source.strokeWidthPt)) {
            target.strokeWidthPt = source.strokeWidthPt;
        }
        if (typeof source.convertToGuides === 'boolean') {
            target.convertToGuides = source.convertToGuides;
        }
        if (typeof source.constructionLayer === 'string' && source.constructionLayer.trim()) {
            target.constructionLayer = source.constructionLayer;
        }
        if (source.artboards) {
            if (typeof source.artboards.scope === 'string') {
                target.artboards.scope = source.artboards.scope;
            }
            if (Array.isArray(source.artboards.indices)) {
                target.artboards.indices = source.artboards.indices.filter(function (n) {
                    return typeof n === 'number' && n >= 0;
                });
            }
        }
        if (source.isometric) {
            if (typeof source.isometric.spacing === 'number' && !isNaN(source.isometric.spacing)) {
                target.isometric.spacing = source.isometric.spacing;
            }
            if (source.isometric.include) {
                ['deg0', 'deg30', 'deg150'].forEach(function (key) {
                    if (typeof source.isometric.include[key] === 'boolean') {
                        target.isometric.include[key] = source.isometric.include[key];
                    }
                });
            }
        }
        if (source.ratio) {
            if (typeof source.ratio.sequence === 'string') {
                target.ratio.sequence = source.ratio.sequence;
            }
            if (typeof source.ratio.custom === 'string') {
                target.ratio.custom = source.ratio.custom;
            }
            if (typeof source.ratio.repeatsX === 'number' && !isNaN(source.ratio.repeatsX)) {
                target.ratio.repeatsX = source.ratio.repeatsX;
            }
            if (typeof source.ratio.repeatsY === 'number' && !isNaN(source.ratio.repeatsY)) {
                target.ratio.repeatsY = source.ratio.repeatsY;
            }
        }
    }

    function loadState() {
        try {
            var saved = window.localStorage.getItem(STORAGE_KEY);
            if (saved) {
                mergeState(state, JSON.parse(saved));
            }
        } catch (err) {
            console.warn('[Gridder Pro] Unable to read stored state', err);
        }
    }

    function persistState() {
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (err) {
            console.warn('[Gridder Pro] Unable to persist state', err);
        }
    }

    function applyStateToUI() {
        elements.systemSelect.value = state.system;
        elements.isoSpacing.value = state.isometric.spacing != null ? state.isometric.spacing : '';
        elements.unitSelect.value = state.units;
        elements.isoDeg0.checked = !!state.isometric.include.deg0;
        elements.isoDeg30.checked = !!state.isometric.include.deg30;
        elements.isoDeg150.checked = !!state.isometric.include.deg150;
        elements.ratioSequence.value = state.ratio.sequence;
        elements.ratioCustom.value = state.ratio.custom || '';
        elements.ratioRepeatsX.value = state.ratio.repeatsX;
        elements.ratioRepeatsY.value = state.ratio.repeatsY;
        elements.convertGuides.checked = !!state.convertToGuides;
        elements.strokeWidth.value = state.strokeWidthPt;
        elements.layerName.value = state.constructionLayer;
        elements.scopeRadios.forEach(function (radio) {
            radio.checked = radio.value === state.artboards.scope;
        });
        updateSystemSections();
        updateRatioCustomVisibility();
        updateScopeUI();
    }

    function updateSystemSections() {
        var sections = document.querySelectorAll('[data-system]');
        sections.forEach(function (section) {
            if (section.getAttribute('data-system') === state.system) {
                section.classList.remove('hidden');
            } else {
                section.classList.add('hidden');
            }
        });
    }

    function updateRatioCustomVisibility() {
        if (state.ratio.sequence === 'custom') {
            elements.ratioCustomWrapper.classList.remove('hidden');
        } else {
            elements.ratioCustomWrapper.classList.add('hidden');
        }
    }

    function updateScopeUI() {
        var isSelected = state.artboards.scope === 'selected';
        elements.selectArtboardsBtn.disabled = !isSelected;
        if (isSelected) {
            var count = state.artboards.indices.length;
            elements.selectedCount.textContent = count ? count + ' selected' : 'None selected';
        } else {
            elements.selectedCount.textContent = '';
        }
    }

    function debouncePreview() {
        clearTimeout(previewTimer);
        updateApplyState(validateState());
        previewTimer = window.setTimeout(function () {
            runPreview();
        }, PREVIEW_DELAY);
    }

    function buildPayload(kind) {
        var spacing = Number(state.isometric.spacing);
        if (!isFinite(spacing)) {
            spacing = 0;
        }

        var stroke = Number(state.strokeWidthPt);
        if (!isFinite(stroke) || stroke < 0) {
            stroke = 0;
        }

        var repeatsX = parseInt(state.ratio.repeatsX, 10);
        var repeatsY = parseInt(state.ratio.repeatsY, 10);
        if (!isFinite(repeatsX)) {
            repeatsX = 1;
        }
        if (!isFinite(repeatsY)) {
            repeatsY = 1;
        }

        return {
            system: state.system,
            units: state.units,
            strokeWidthPt: stroke,
            convertToGuides: !!state.convertToGuides,
            constructionLayer: state.constructionLayer || 'CF Gridder Pro',
            artboards: {
                scope: state.artboards.scope,
                indices: state.artboards.indices.slice()
            },
            isometric: {
                spacing: spacing,
                include: {
                    deg0: !!state.isometric.include.deg0,
                    deg30: !!state.isometric.include.deg30,
                    deg150: !!state.isometric.include.deg150
                }
            },
            ratio: {
                sequence: state.ratio.sequence,
                custom: state.ratio.custom,
                repeatsX: repeatsX,
                repeatsY: repeatsY
            },
            kind: kind
        };
    }

    function parseCustomSequence(str) {
        if (!str || typeof str !== 'string') {
            return [];
        }
        return str.split(',').map(function (token) {
            var value = parseFloat(token.trim());
            return isFinite(value) && value > 0 ? value : null;
        }).filter(function (value) {
            return value !== null;
        });
    }

    function validateState() {
        if (state.system === 'isometric') {
            var spacing = Number(state.isometric.spacing);
            if (!isFinite(spacing) || spacing < 1) {
                return { valid: false, message: 'Spacing must be at least 1 in the chosen units.' };
            }
            var families = state.isometric.include;
            if (!families.deg0 && !families.deg30 && !families.deg150) {
                return { valid: false, message: 'Select at least one line family.' };
            }
        } else if (state.system === 'ratio') {
            var repeatsX = parseInt(state.ratio.repeatsX, 10);
            var repeatsY = parseInt(state.ratio.repeatsY, 10);
            if (!isFinite(repeatsX) || repeatsX < 1 || !isFinite(repeatsY) || repeatsY < 1) {
                return { valid: false, message: 'Repeats must be integers ≥ 1.' };
            }
            if (state.ratio.sequence === 'custom') {
                var numbers = parseCustomSequence(state.ratio.custom);
                if (!numbers.length) {
                    return { valid: false, message: 'Provide at least one positive number for the custom sequence.' };
                }
            }
        }

        var stroke = Number(state.strokeWidthPt);
        if (!isFinite(stroke) || stroke < 0) {
            return { valid: false, message: 'Stroke width must be zero or greater.' };
        }

        var layer = (state.constructionLayer || '').trim();
        if (!layer) {
            return { valid: false, message: 'Construction layer name is required.' };
        }

        if (state.artboards.scope === 'selected' && !state.artboards.indices.length) {
            return { valid: false, message: 'Choose at least one artboard.' };
        }

        return { valid: true };
    }

    function callHost(functionName, payload) {
        return new Promise(function (resolve) {
            if (!window.CFBridge || typeof window.CFBridge.evalJSX !== 'function') {
                resolve('');
                return;
            }
            var expression;
            if (typeof payload === 'undefined') {
                expression = functionName + '()';
            } else {
                var json = typeof payload === 'string' ? payload : JSON.stringify(payload);
                expression = functionName + '(' + JSON.stringify(json) + ')';
            }
            window.CFBridge.evalJSX(expression, function (result) {
                resolve(result || '');
            });
        });
    }

    function interpretHostResult(result, silentSuccess) {
        if (!result) {
            showToast('No response from Illustrator host.', 'error');
            return false;
        }
        if (typeof result === 'string' && result.indexOf('ERROR:') === 0) {
            showToast(result.substring(6), 'error');
            return false;
        }
        if (!silentSuccess) {
            var friendly = result;
            if (result === 'APPLIED') {
                friendly = 'Grid applied';
            } else if (result === 'PREVIEW') {
                friendly = 'Preview ready';
            } else if (result === 'CLEARED') {
                friendly = 'Preview cleared';
            }
            showToast(friendly, 'info');
        }
        return true;
    }

    function runPreview() {
        var validation = validateState();
        updateApplyState(validation);
        if (!validation.valid) {
            return;
        }
        var payload = buildPayload('preview');
        callHost('HOST_Preview', JSON.stringify(payload)).then(function (result) {
            interpretHostResult(result, true);
        });
    }

    function runApply() {
        var validation = validateState();
        updateApplyState(validation);
        if (!validation.valid) {
            showToast(validation.message, 'error');
            return;
        }
        var payload = buildPayload('apply');
        callHost('HOST_Apply', JSON.stringify(payload)).then(function (result) {
            if (interpretHostResult(result, false)) {
                persistState();
            }
        });
    }

    function clearPreview() {
        callHost('HOST_ClearPreview').then(function (result) {
            interpretHostResult(result, true);
        });
    }

    function updateApplyState(validation) {
        elements.applyBtn.disabled = !validation.valid;
        if (!validation.valid && validation.message) {
            elements.applyBtn.title = validation.message;
        } else {
            elements.applyBtn.title = '';
        }
    }

    function showToast(message, tone) {
        if (!elements.toast) {
            return;
        }
        window.clearTimeout(toastTimer);
        elements.toast.textContent = message;
        elements.toast.classList.remove('toast--error', 'toast--info');
        if (tone === 'error') {
            elements.toast.classList.add('toast--error');
        } else {
            elements.toast.classList.add('toast--info');
        }
        elements.toast.classList.add('show');
        toastTimer = window.setTimeout(function () {
            elements.toast.classList.remove('show');
        }, TOAST_DURATION);
    }

    function refreshDocInfo(openModalAfter) {
        callHost('HOST_DocInfo').then(function (result) {
            if (!result) {
                showToast('Unable to communicate with Illustrator.', 'error');
                return;
            }
            if (typeof result === 'string' && result.indexOf('ERROR:') === 0) {
                showToast(result.substring(6), 'error');
                return;
            }
            try {
                var parsed = JSON.parse(result);
                docInfo = parsed || docInfo;
                reconcileArtboardSelection();
                if (openModalAfter) {
                    openArtboardModal();
                }
            } catch (err) {
                console.error('[Gridder Pro] Failed to parse doc info', err);
                showToast('Could not read document info.', 'error');
            }
        });
    }

    function reconcileArtboardSelection() {
        if (!docInfo || !Array.isArray(docInfo.artboards)) {
            docInfo = { artboards: [], activeArtboard: 0, units: 'pt' };
        }
        var validIndices = docInfo.artboards.map(function (entry) { return entry.index; });
        state.artboards.indices = state.artboards.indices.filter(function (idx) {
            return validIndices.indexOf(idx) !== -1;
        });
        updateScopeUI();
        persistState();
    }

    function openArtboardModal() {
        if (!docInfo.artboards.length) {
            showToast('No artboards detected in the document.', 'error');
            return;
        }
        elements.modalList.innerHTML = '';
        docInfo.artboards.forEach(function (entry) {
            var item = document.createElement('li');
            var label = document.createElement('label');
            label.className = 'modal__option';
            var checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.value = String(entry.index);
            checkbox.checked = state.artboards.indices.indexOf(entry.index) !== -1;
            var text = document.createElement('span');
            text.textContent = entry.name;
            label.appendChild(checkbox);
            label.appendChild(text);
            item.appendChild(label);
            elements.modalList.appendChild(item);
        });
        elements.modal.classList.add('show');
        elements.modal.classList.remove('hidden');
        elements.modal.setAttribute('aria-hidden', 'false');
    }

    function closeModal() {
        elements.modal.classList.remove('show');
        elements.modal.classList.add('hidden');
        elements.modal.setAttribute('aria-hidden', 'true');
    }

    function bindEvents() {
        elements.systemSelect.addEventListener('change', function (event) {
            state.system = event.target.value;
            updateSystemSections();
            debouncePreview();
            persistState();
        });

        elements.isoSpacing.addEventListener('input', function (event) {
            var value = parseFloat(event.target.value);
            state.isometric.spacing = isFinite(value) ? value : '';
            debouncePreview();
            persistState();
        });

        elements.unitSelect.addEventListener('change', function (event) {
            state.units = event.target.value;
            debouncePreview();
            persistState();
        });

        [elements.isoDeg0, elements.isoDeg30, elements.isoDeg150].forEach(function (checkbox, index) {
            var key = ['deg0', 'deg30', 'deg150'][index];
            checkbox.addEventListener('change', function (event) {
                state.isometric.include[key] = !!event.target.checked;
                debouncePreview();
                persistState();
            });
        });

        elements.ratioSequence.addEventListener('change', function (event) {
            state.ratio.sequence = event.target.value;
            updateRatioCustomVisibility();
            debouncePreview();
            persistState();
        });

        elements.ratioCustom.addEventListener('input', function (event) {
            state.ratio.custom = event.target.value;
            debouncePreview();
            persistState();
        });

        elements.ratioRepeatsX.addEventListener('input', function (event) {
            var value = parseInt(event.target.value, 10);
            state.ratio.repeatsX = isFinite(value) ? value : '';
            debouncePreview();
            persistState();
        });

        elements.ratioRepeatsY.addEventListener('input', function (event) {
            var value = parseInt(event.target.value, 10);
            state.ratio.repeatsY = isFinite(value) ? value : '';
            debouncePreview();
            persistState();
        });

        elements.convertGuides.addEventListener('change', function (event) {
            state.convertToGuides = !!event.target.checked;
            persistState();
        });

        elements.strokeWidth.addEventListener('input', function (event) {
            var value = parseFloat(event.target.value);
            state.strokeWidthPt = isFinite(value) ? value : '';
            debouncePreview();
            persistState();
        });

        elements.layerName.addEventListener('input', function (event) {
            state.constructionLayer = event.target.value;
            persistState();
        });

        elements.scopeRadios.forEach(function (radio) {
            radio.addEventListener('change', function (event) {
                if (!event.target.checked) {
                    return;
                }
                state.artboards.scope = event.target.value;
                updateScopeUI();
                debouncePreview();
                persistState();
                if (state.artboards.scope === 'selected' && !docInfo.artboards.length) {
                    refreshDocInfo(true);
                }
            });
        });

        elements.selectArtboardsBtn.addEventListener('click', function () {
            if (!docInfo.artboards.length) {
                refreshDocInfo(true);
            } else {
                openArtboardModal();
            }
        });

        elements.modalApply.addEventListener('click', function () {
            var selected = [];
            Array.prototype.slice.call(elements.modalList.querySelectorAll('input[type="checkbox"]')).forEach(function (input) {
                if (input.checked) {
                    selected.push(parseInt(input.value, 10));
                }
            });
            state.artboards.indices = selected;
            updateScopeUI();
            closeModal();
            debouncePreview();
            persistState();
        });

        elements.modalCancel.addEventListener('click', closeModal);
        elements.modal.addEventListener('click', function (event) {
            if (event.target && event.target.dataset && event.target.dataset.close === 'modal') {
                closeModal();
            }
        });

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && elements.modal.classList.contains('show')) {
                closeModal();
            }
        });

        elements.previewBtn.addEventListener('click', function () {
            runPreview();
        });

        elements.applyBtn.addEventListener('click', function () {
            runApply();
        });

        elements.clearPreviewBtn.addEventListener('click', function () {
            clearPreview();
        });
    }

    function init() {
        queryElements();
        loadState();
        applyStateToUI();
        bindEvents();
        updateApplyState(validateState());
        refreshDocInfo(false);
        debouncePreview();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
