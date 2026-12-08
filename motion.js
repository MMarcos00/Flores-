
(() => {

    'use strict';

    const mobile =
        matchMedia('(pointer: coarse)').matches ||
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
        (
            navigator.platform === 'MacIntel' &&
            navigator.maxTouchPoints > 1
        );

    const reduced = matchMedia(
        '(prefers-reduced-motion: reduce)'
    );

    const landscape = matchMedia(
        '(orientation: landscape)'
    );

    const sun = document.getElementById('garden');

    const clamp = (n, min, max) =>
        Math.max(min, Math.min(max, n));

    const Orientation = window.DeviceOrientationEvent;

    let permission =
        mobile && Orientation && window.isSecureContext

            ? (
                typeof Orientation.requestPermission === 'function'
                    ? 'ask'
                    : 'granted'
            )

            : 'unavailable';

    let origin = null;

    let rawYaw = 0;
    let rawPitch = 0;

    let yaw = 0;
    let pitch = 0;

    let sampledAt = performance.now();

    let drag = null;

    let manualYaw = 0;
    let manualPitch = 0;

    let sunYaw = 0;
    let sunPitch = 0;

    let raf = 0;
    let previousFrame = null;

    let orientationLocked = false;
    let locking = false;


    // =====================================
    // ESTILOS ADICIONALES
    // =====================================

    const style = document.createElement('style');

    style.textContent = `

        #garden {
            touch-action: none;
            cursor: grab;
            transform-origin: 50% 50%;
        }

        #motionPermission {
            position: fixed;

            top: calc(
                12px + env(safe-area-inset-top, 0px)
            );

            right: 12px;

            z-index: 30;

            min-height: 44px;

            padding: 8px 13px;

            border: 1px solid rgba(255,255,255,.16);

            border-radius: 28px;

            background: #111;

            color: #ddd;

            font: 11px Arial, sans-serif;

            cursor: pointer;
        }

        #portraitNotice {
            position: fixed;

            inset: 0;

            z-index: 10000;

            background: #000;

            color: #e9cf8b;

            display: grid;

            place-content: center;

            text-align: center;

            padding: 24px;

            font: 14px/1.6 Arial, sans-serif;
        }

        #portraitNotice strong {
            font-size: 18px;
            font-weight: 500;
        }

        #portraitNotice svg {
            margin: 0 auto 16px;
        }

        #portraitNotice p {
            color: #aaa;
            margin-top: 7px;
        }

        #portraitNotice[hidden],
        #motionPermission[hidden] {
            display: none;
        }

        body.flower-landscape #garden,
        body.flower-landscape #lilyGarden,
        body.flower-landscape .view-navigation,
        body.flower-landscape .music-overlay {
            visibility: hidden !important;
        }

    `;

    document.head.appendChild(style);


    // =====================================
    // AVISO DE ORIENTACIÓN VERTICAL
    // =====================================

    const notice = document.createElement('div');

    notice.id = 'portraitNotice';

    notice.hidden = true;

    notice.setAttribute('role', 'status');

    notice.innerHTML = `

        <svg width="42"
             height="52"
             viewBox="0 0 42 52"
             fill="none"
             stroke="currentColor"
             stroke-width="1.5"
             aria-hidden="true">

            <rect x="11"
                  y="3"
                  width="20"
                  height="44"
                  rx="5"/>

            <path d="M17 8h8M19 42h4
                     M4 30Q0 19 6 13
                     M3 13h4v5
                     M38 20q4 11-2 18
                     m3 0h-4v-5"/>

        </svg>

        <strong>Gira tu teléfono</strong>

        <p>
            Disfruta las flores en posición vertical.
        </p>

    `;

    document.body.appendChild(notice);


    // Botón de autorización del giroscopio

    const button = document.createElement('button');

    button.id = 'motionPermission';

    button.type = 'button';

    button.textContent = 'Activar movimiento';

    button.hidden = permission !== 'ask';

    document.body.appendChild(button);


    // =====================================
    // CALIBRACIÓN DEL SENSOR
    // =====================================

    function resetSensor() {

        origin = null;

        rawYaw = 0;
        rawPitch = 0;

        yaw = 0;
        pitch = 0;

        sampledAt = performance.now();
    }


    // Detectar orientación horizontal

    function updateOrientation() {

        const blocked =
            mobile && landscape.matches;

        notice.hidden = !blocked;

        document.body.classList.toggle(
            'flower-landscape',
            blocked
        );

        button.hidden =
            blocked || permission !== 'ask';

        resetSensor();

        syncSun();
    }


    // Intentar bloqueo vertical

    async function lockPortrait() {

        if (
            !mobile ||
            orientationLocked ||
            locking ||
            !screen.orientation?.lock
        ) return;

        locking = true;

        try {

            await screen.orientation.lock(
                'portrait-primary'
            );

            orientationLocked = true;

        } catch (_) {

            // Si el navegador no permite bloquear
            // se utilizará el aviso vertical.

        } finally {

            locking = false;
        }
    }


    // =====================================
    // PERMISOS DEL GIROSCOPIO
    // =====================================

    async function enableMotion() {

        if (permission !== 'ask') return;

        permission = 'pending';

        button.hidden = true;

        try {

            const result =
                await Orientation.requestPermission();

            permission = result === 'granted'

                ? 'granted'

                : 'denied';

            resetSensor();

        } catch (_) {

            permission = 'denied';
        }

        button.hidden = true;
    }


    // Aprovechar los botones existentes
    // para solicitar autorización

    document.addEventListener('click', e => {

        if (
            !mobile ||
            !e.target.closest?.(
                '#enableMusic, #skipMusic, #changeView, #motionPermission'
            )
        ) return;

        if (permission === 'ask') {

            enableMotion();
        }

        lockPortrait();
    });


    // Calcular diferencias entre ángulos

    function angleDifference(a, b) {

        return ((a - b + 540) % 360) - 180;
    }


    // =====================================
    // MOVIMIENTO DEL DISPOSITIVO
    // =====================================

    window.addEventListener(
        'deviceorientation',

        e => {

            if (
                permission !== 'granted' ||
                reduced.matches ||
                document.hidden ||
                landscape.matches
            ) return;

            if (
                !Number.isFinite(e.beta) ||
                !Number.isFinite(e.gamma)
            ) return;


            // Posición inicial del teléfono

            if (!origin) {

                origin = {

                    beta: e.beta,

                    gamma: e.gamma
                };
            }


            // Movimiento lateral

            const side = angleDifference(
                e.gamma,
                origin.gamma
            );


            // Movimiento hacia adelante y atrás

            const forward = angleDifference(
                e.beta,
                origin.beta
            );


            // Evitar movimientos bruscos

            const deadZone = n =>
                Math.sign(n) *
                Math.max(0, Math.abs(n) - 1);


            rawYaw = clamp(

                deadZone(side) * .018,

                -.42,

                .42
            );

            rawPitch = clamp(

                deadZone(forward) * .009,

                -.16,

                .16
            );
        },

        { passive: true }
    );


    // Suavizar los movimientos del teléfono

    function sample() {

        if (
            reduced.matches ||
            document.hidden ||
            (mobile && landscape.matches)
        ) {

            return {

                yaw: 0,

                pitch: 0
            };
        }


        const now = performance.now();

        const dt = clamp(
            now - sampledAt,
            0,
            100
        );

        sampledAt = now;

        const smoothing =
            1 - Math.exp(-dt / 140);


        yaw +=
            (rawYaw - yaw) * smoothing;

        pitch +=
            (rawPitch - pitch) * smoothing;


        return {

            yaw,

            pitch
        };
    }


    // Compartir los sensores con los lirios

    window.flowerMotion = {

        sample
    };


    // =====================================
    // MOVIMIENTO DE LOS GIRASOLES
    // =====================================

    const sunActive = () =>

        sun &&

        document.body.dataset.view === 'sunflowers' &&

        !document.hidden &&

        !reduced.matches &&

        !(mobile && landscape.matches);


    function animateSun(ms) {

        raf = 0;

        if (!sunActive()) return;


        const dt = previousFrame === null

            ? 16

            : Math.min(
                ms - previousFrame,
                100
            );

        previousFrame = ms;

        const sensor = sample();

        const k =
            1 - Math.exp(-dt / 140);


        // Combinar giroscopio y movimiento manual

        sunYaw += (

            clamp(
                manualYaw + sensor.yaw,
                -.5,
                .5
            ) - sunYaw

        ) * k;


        sunPitch += (

            clamp(
                manualPitch + sensor.pitch,
                -.24,
                .24
            ) - sunPitch

        ) * k;


        // Perspectiva ligera para no perder rendimiento

        sun.style.transform = `

            perspective(1100px)

            rotateY(${sunYaw * .7}rad)

            rotateX(${sunPitch * .7}rad)

        `;

        raf = requestAnimationFrame(animateSun);
    }


    function syncSun() {

        if (sunActive()) {

            if (!raf) {

                raf = requestAnimationFrame(
                    animateSun
                );
            }

        } else {

            cancelAnimationFrame(raf);

            raf = 0;

            previousFrame = null;

            if (sun) {

                sun.style.transform = '';
            }
        }
    }


    // =====================================
    // INTERACCIÓN TÁCTIL Y MOUSE
    // =====================================

    if (sun) {

        sun.addEventListener('pointerdown', e => {

            if (!sunActive() || drag) return;

            drag = {

                id: e.pointerId,

                x: e.clientX,

                y: e.clientY,

                yaw: manualYaw,

                pitch: manualPitch
            };

            sun.setPointerCapture(e.pointerId);

            sun.style.cursor = 'grabbing';
        });


        sun.addEventListener('pointermove', e => {

            if (!sunActive()) return;


            // Pantallas táctiles y arrastre

            if (drag && drag.id === e.pointerId) {

                manualYaw = clamp(

                    drag.yaw +

                    (e.clientX - drag.x) * .004,

                    -.45,

                    .45
                );

                manualPitch = clamp(

                    drag.pitch -

                    (e.clientY - drag.y) * .003,

                    -.2,

                    .2
                );


                // Movimiento del mouse en PC

            } else if (
                !drag &&
                e.pointerType === 'mouse'
            ) {

                const b =
                    sun.getBoundingClientRect();

                manualYaw = (

                    (e.clientX - b.left) /
                    b.width - .5

                ) * .35;

                manualPitch = (

                    (e.clientY - b.top) /
                    b.height - .5

                ) * .16;
            }
        });


        const release = e => {

            if (drag?.id !== e.pointerId) return;

            drag = null;

            sun.style.cursor = 'grab';
        };


        [
            'pointerup',

            'pointercancel',

            'lostpointercapture'

        ].forEach(type => {

            sun.addEventListener(
                type,
                release
            );
        });


        sun.addEventListener('pointerleave', () => {

            if (!drag) {

                manualYaw = 0;

                manualPitch = 0;
            }
        });
    }


    // =====================================
    // CAMBIOS DE VISTA
    // =====================================

    document.addEventListener('viewchange', () => {

        drag = null;

        manualYaw = 0;
        manualPitch = 0;

        sunYaw = 0;
        sunPitch = 0;

        if (sun) {

            sun.style.cursor = 'grab';
        }

        syncSun();
    });


    // Ahorrar recursos fuera de la página

    document.addEventListener(
        'visibilitychange',

        () => {

            resetSensor();

            syncSun();
        }
    );


    // Detectar rotación de pantalla

    landscape.addEventListener(
        'change',
        updateOrientation
    );

    screen.orientation?.addEventListener(
        'change',
        updateOrientation
    );


    // Accesibilidad

    reduced.addEventListener('change', () => {

        resetSensor();

        syncSun();
    });


    // Iniciar

    updateOrientation();

})();
