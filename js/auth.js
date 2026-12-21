/* ==========================================================
   ARVET - Sesion con pase (token)
   Se carga ANTES que el resto de los scripts. Le agrega el pase
   de la sesion a cada pedido al servidor (GET y POST), asi no hay
   que tocar cada llamada suelta del sitio.
   ========================================================== */
(function () {
    'use strict';

    var API_PREFIX = 'https://script.google.com/macros/';
    var PAGINAS_PRIVADAS = ['admin.html', 'panel-jugador.html'];
    var nativeFetch = window.fetch ? window.fetch.bind(window) : null;
    if (!nativeFetch) return;

    function leerUsuario() {
        try { return JSON.parse(localStorage.getItem('arvet_user') || 'null'); } catch (e) { return null; }
    }
    function guardarUsuario(u) {
        try { localStorage.setItem('arvet_user', JSON.stringify(u)); } catch (e) {}
    }

    // Sesion vencida o rechazada por el servidor: se limpia y, en las paginas privadas, va al login
    function sesionVencida() {
        try { localStorage.removeItem('arvet_user'); } catch (e) {}
        var pagina = (location.pathname.split('/').pop() || '').toLowerCase();
        if (PAGINAS_PRIVADAS.indexOf(pagina) >= 0) location.href = 'login.html?vencida=1';
    }

    function revisarRespuesta(res, esCambioPassword) {
        try {
            res.clone().json().then(function (d) {
                if (!d) return;
                if (d.code === 'AUTH') sesionVencida();
                if (esCambioPassword && d.newToken) {
                    var u = leerUsuario();
                    if (u) { u.token = d.newToken; guardarUsuario(u); }
                }
            }).catch(function () {});
        } catch (e) {}
        return res;
    }

    window.fetch = function (input, init) {
        try {
            var url = typeof input === 'string' ? input : (input && input.url) || '';
            if (url.indexOf(API_PREFIX) === 0) {
                var u = leerUsuario();
                var token = u && u.token;
                var metodo = String((init && init.method) || 'GET').toUpperCase();
                var cambioPass = false;

                if (token) {
                    if (metodo === 'GET') {
                        if (!/[?&]token=/.test(url)) {
                            input = url + (url.indexOf('?') > -1 ? '&' : '?') + 'token=' + encodeURIComponent(token);
                        }
                        cambioPass = /[?&]action=updatePassword(&|$)/.test(url);
                    } else if (init && typeof init.body === 'string') {
                        try {
                            var cuerpo = JSON.parse(init.body);
                            if (cuerpo && typeof cuerpo === 'object' && !cuerpo.token) {
                                cuerpo.token = token;
                                init = Object.assign({}, init, { body: JSON.stringify(cuerpo) });
                            }
                            cambioPass = !!(cuerpo && cuerpo.action === 'updatePassword');
                        } catch (e) { /* cuerpo que no es JSON: no se toca */ }
                    }
                }
                return nativeFetch(input, init).then(function (res) { return revisarRespuesta(res, cambioPass); });
            }
        } catch (e) { /* ante cualquier duda, pedido normal */ }
        return nativeFetch(input, init);
    };
})();
