(function () {
    'use strict';

    function evalJSX(code, callback) {
        if (typeof window === 'undefined') {
            if (typeof callback === 'function') {
                callback('');
            }
            return;
        }

        var cep = window.__adobe_cep__;
        if (!cep || typeof cep.evalScript !== 'function') {
            console.warn('[Gridder Pro] CEP context not available.');
            if (typeof callback === 'function') {
                callback('');
            }
            return;
        }

        try {
            cep.evalScript(code, function (result) {
                if (typeof callback === 'function') {
                    callback(result);
                }
            });
        } catch (err) {
            console.error('[Gridder Pro] evalJSX error', err);
            if (typeof callback === 'function') {
                callback('');
            }
        }
    }

    window.CFBridge = {
        evalJSX: evalJSX
    };
})();
