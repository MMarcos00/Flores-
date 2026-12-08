
(() => {
    'use strict';

    const canvas = document.getElementById('lilyGarden');

    if (!canvas) return;

    const ctx = canvas.getContext('2d', {
        alpha: false
    });

    if (!ctx) return;

    canvas.setAttribute(
        'aria-label',
        'Rosas rojas animadas en perspectiva 3D'
    );

    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';

    const PI = Math.PI;
    const TAU = PI * 2;

    const W = 560;
    const H = 820;

    const mobile =
        matchMedia('(pointer: coarse)').matches ||
        innerWidth < 650;

    const reduced = matchMedia(
        '(prefers-reduced-motion: reduce)'
    );

    const clamp = (x, a = 0, b = 1) =>
        Math.max(a, Math.min(b, x));

    const ease = x => {
        x = clamp(x);
        return x * x * (3 - 2 * x);
    };

    const V = (x = 0, y = 0, z = 0) => ({
        x, y, z
    });

    const add = (a, b) =>
        V(a.x + b.x, a.y + b.y, a.z + b.z);

    const mul = (a, k) =>
        V(a.x * k, a.y * k, a.z * k);

    const rng = seed => () => (
        (
            seed = (
                Math.imul(seed, 1664525) +
                1013904223
            ) >>> 0
        ) / 4294967296
    );

    let width, height, dpr, scale;

    let raf = 0;
    let last = null;
    let time = 0;

    let yaw = 0;
    let pitch = 0;

    let targetYaw = 0;
    let targetPitch = 0;

    let drag = null;

    let cy = 1;
    let sy = 0;
    let cx = 1;
    let sx = 0;

    let quality = 1;
    let fps = 60;
    let slow = 0;

    let flowers;
    let leafImage;
    let budImage;
    let links;


    // =====================================
    // TEXTURAS PRECALCULADAS
    // =====================================

    function sprite(w, h, draw) {

        const img = document.createElement('canvas');

        const res = mobile ? 1.25 : 1.6;

        img.width = Math.ceil(w * res);
        img.height = Math.ceil(h * res);

        const g = img.getContext('2d');

        g.scale(
            img.width / w,
            img.height / h
        );

        draw(g);

        return img;
    }


    const PW = 144;
    const PH = 138;
    const PX = 72;
    const PY = 122;


    // Forma redondeada de los pétalos

    function petalPoint(t, s, b) {

        const e = Math.pow(
            Math.max(0, Math.sin(PI * t)),
            .48
        ) * (.62 + .65 * t);

        return [

            b * t * t + s * 55 * e,

            -108 * t +
            9 * s * s * e +
            2 * Math.sin(t * 23 + s) * e
        ];
    }


    function outline(g, point, steps = 60) {

        const path = new Path2D();

        for (let i = 0; i <= steps; i++) {

            const p = point(i / steps, -1);

            if (!i) {

                path.moveTo(...p);

            } else {

                path.lineTo(...p);
            }
        }

        for (let i = steps; i >= 0; i--) {

            path.lineTo(
                ...point(i / steps, 1)
            );
        }

        path.closePath();

        return path;
    }


    function trace(g, point, s) {

        for (let i = 0; i <= 36; i++) {

            const p = point(i / 36, s);

            if (!i) {

                g.moveTo(...p);

            } else {

                g.lineTo(...p);
            }
        }
    }


    // =====================================
    // PÉTALOS REALISTAS DE LAS ROSAS
    // =====================================

    function petalTexture(b, seed, wire) {

        const r = rng(seed);

        const point = (t, s) =>
            petalPoint(t, s, b);

        return sprite(PW, PH, g => {

            g.translate(PX, PY);

            const path = outline(g, point);


            // Malla luminosa inicial

            if (wire) {

                g.strokeStyle =
                    'rgba(255,190,219,.8)';

                g.lineWidth = .7;

                g.stroke(path);

                g.beginPath();

                for (let i = 0; i <= 10; i++) {

                    trace(g, point, i / 5 - 1);
                }

                for (let i = 1; i < 18; i++) {

                    for (let j = 0; j <= 12; j++) {

                        const p = point(
                            i / 18,
                            j / 6 - 1
                        );

                        if (!j) {

                            g.moveTo(...p);

                        } else {

                            g.lineTo(...p);
                        }
                    }
                }

                g.strokeStyle =
                    'rgba(255,175,212,.5)';

                g.lineWidth = .48;

                g.stroke();

                return;
            }


            // Tonalidades rojas y carmesí

            const base = g.createLinearGradient(
                0, 0,
                b, -108
            );

            [

                [0, '#180108'],

                [.24, '#590518'],

                [.52, '#a30a2b'],

                [.78, '#db2348'],

                [.94, '#f05a73'],

                [1, '#a80d32']

            ].forEach(([n, c]) => {

                base.addColorStop(n, c);
            });

            g.fillStyle = base;

            g.fill(path);

            g.save();

            g.clip(path);


            // Sombras y volumen

            const shade = g.createLinearGradient(
                -56, 0,
                56, 0
            );

            [

                [0, 'rgba(40,0,11,.7)'],

                [.23, 'rgba(255,98,117,.36)'],

                [.48, 'rgba(255,160,170,.06)'],

                [.72, 'rgba(43,0,14,.40)'],

                [1, 'rgba(255,126,144,.55)']

            ].forEach(([n, c]) => {

                shade.addColorStop(n, c);
            });

            g.fillStyle = shade;

            g.fillRect(
                -PX,
                -PY,
                PW,
                PH
            );


            // Iluminación natural

            const shine = g.createRadialGradient(
                -12, -82, 4,
                -12, -82, 59
            );

            shine.addColorStop(
                0,
                'rgba(255,132,147,.22)'
            );

            shine.addColorStop(
                1,
                'rgba(255,110,140,0)'
            );

            g.fillStyle = shine;

            g.fillRect(
                -PX,
                -PY,
                PW,
                PH
            );


            // Nervaduras suaves

            for (let i = 0; i < 24; i++) {

                g.beginPath();

                trace(
                    g,
                    point,
                    i / 23 * 2 - 1
                );

                g.strokeStyle = i % 3

                    ? 'rgba(67,0,19,.12)'

                    : 'rgba(255,175,181,.14)';

                g.lineWidth = .4;

                g.stroke();
            }


            // Textura aterciopelada

            for (let i = 0; i < 850; i++) {

                const [x, y] = point(
                    r(),
                    r() * 2 - 1
                );

                g.fillStyle = i % 2

                    ? 'rgba(28,0,10,.12)'

                    : 'rgba(255,178,184,.18)';

                g.fillRect(

                    x,

                    y,

                    .25 + r() * .85,

                    .35 + r()
                );
            }

            g.restore();


            // Bordes luminosos

            g.strokeStyle =
                'rgba(255,145,165,.53)';

            g.lineWidth = .8;

            g.stroke(path);


            // Filamentos de seda

            g.beginPath();

            for (let i = 0; i < 155; i++) {

                const t = .3 + r() * .68;

                const s = r() < .5 ? -1 : 1;

                const [x, y] = point(t, s);

                const l = 1 + r() * 7;

                g.moveTo(x, y);

                g.quadraticCurveTo(

                    x + s * l * .5,

                    y - 1,

                    x + s * l,

                    y - 1 - r() * 4
                );
            }

            g.strokeStyle =
                'rgba(255,225,240,.36)';

            g.lineWidth = .38;

            g.stroke();
        });
    }


    // =====================================
    // HOJAS NATURALES DE ROSAS
    // =====================================

    function leafTexture() {

        return sprite(110, 156, g => {

            g.translate(55, 141);

            const r = rng(541);


            // Bordes dentados

            const point = (t, s) => {

                const e = Math.pow(
                    Math.max(0, Math.sin(PI * t)),
                    .78
                );

                return [

                    7 * t * t +

                    s * (
                        38 +
                        2.8 * Math.sin(t * TAU * 14)
                    ) * e,

                    -130 * t + 5 * s * s * e
                ];
            };


            const p = outline(g, point, 110);


            // Colores naturales

            const base = g.createLinearGradient(
                -40, 0,
                40, -115
            );

            [

                [0, '#10270e'],

                [.35, '#477d2c'],

                [.52, '#244f1d'],

                [.77, '#75994b'],

                [1, '#163a18']

            ].forEach(([n, c]) => {

                base.addColorStop(n, c);
            });

            g.fillStyle = base;

            g.fill(p);

            g.save();

            g.clip(p);


            // Relieve de la hoja

            const fold = g.createLinearGradient(
                -38, 0,
                38, 0
            );

            [

                [0, 'rgba(0,14,3,.55)'],

                [.45, 'rgba(157,207,102,.33)'],

                [.53, 'rgba(215,239,155,.36)'],

                [.65, 'rgba(0,20,5,.42)'],

                [1, 'rgba(164,203,105,.19)']

            ].forEach(([n, c]) => {

                fold.addColorStop(n, c);
            });

            g.fillStyle = fold;

            g.fillRect(
                -55,
                -141,
                110,
                156
            );


            // Nervaduras secundarias

            for (let i = 1; i < 15; i++) {

                for (const s of [-1, 1]) {

                    const a = point(i / 16, 0);

                    const b = point(

                        Math.min(.99, i / 16 + .18),

                        s
                    );

                    g.beginPath();

                    g.moveTo(...a);

                    g.quadraticCurveTo(

                        (a[0] + b[0]) / 2,

                        a[1] - 12,

                        ...b
                    );

                    g.strokeStyle = i % 2

                        ? 'rgba(163,205,99,.37)'

                        : 'rgba(3,35,7,.45)';

                    g.lineWidth = .65;

                    g.stroke();
                }
            }


            // Microtextura de las hojas

            for (let i = 0; i < 550; i++) {

                const [x, y] = point(

                    r(),

                    r() * 2 - 1
                );

                g.fillStyle = i % 2

                    ? 'rgba(0,23,6,.18)'

                    : 'rgba(175,217,116,.15)';

                g.fillRect(x, y, .7, .9);
            }

            g.restore();


            // Contorno

            g.strokeStyle =
                'rgba(156,195,92,.5)';

            g.lineWidth = .65;

            g.stroke(p);


            // Nervadura central

            g.beginPath();

            trace(g, point, 0);

            g.strokeStyle = '#91b55c';

            g.lineWidth = 1.1;

            g.stroke();
        });
    }


    // =====================================
    // CAPULLOS DE ROSAS
    // =====================================

    function budTexture() {

        return sprite(90, 120, g => {

            g.translate(45, 108);

            const p = new Path2D();

            p.moveTo(0, 0);

            p.bezierCurveTo(

                -45, -33,

                -35, -88,

                -7, -101
            );

            p.bezierCurveTo(

                20, -110,

                43, -55,

                0, 0
            );

            p.closePath();


            const c = g.createLinearGradient(
                -35, 0,
                33, -78
            );

            [

                [0, '#29030c'],

                [.35, '#981333'],

                [.65, '#ee4260'],

                [1, '#71091f']

            ].forEach(([n, v]) => {

                c.addColorStop(n, v);
            });

            g.fillStyle = c;

            g.fill(p);

            g.save();

            g.clip(p);


            // Pliegues del capullo

            g.beginPath();

            g.moveTo(-8, -4);

            g.bezierCurveTo(

                19, -32,

                -32, -77,

                5, -99
            );

            g.moveTo(10, -12);

            g.bezierCurveTo(

                43, -50,

                -2, -74,

                18, -88
            );

            g.strokeStyle = '#53091c';

            g.lineWidth = 3;

            g.stroke();

            g.restore();


            // Sépalos verdes

            for (const s of [-1, 1]) {

                g.beginPath();

                g.moveTo(0, 2);

                g.quadraticCurveTo(

                    s * 35, -12,

                    s * 32, -56
                );

                g.quadraticCurveTo(

                    s * 15, -24,

                    0, 2
                );

                g.fillStyle = '#38662a';

                g.fill();

                g.strokeStyle = '#759447';

                g.lineWidth = .65;

                g.stroke();
            }
        });
    }


    // =====================================
    // CAPAS DE PÉTALOS
    // =====================================

    const rings = [

        [9, 26, 1.02, 1.06, .12, -16],

        [8, 18, .84, .91, .36, -5],

        [7, 12, .65, .74, .58, 7],

        [5, 6, .46, .62, .78, 18],

        [3, 2, .27, .48, .93, 27]
    ];


    function init() {

        if (flowers) return;

        const random = rng(7201);


        // Reutilizar las texturas

        const textures = Array.from(

            { length: 8 },

            (_, i) => {

                const b = (i - 3.5) * 4;

                return {

                    b,

                    solid: petalTexture(

                        b,

                        200 + i * 89,

                        false
                    ),

                    wire: petalTexture(

                        b,

                        200 + i * 89,

                        true
                    )
                };
            }
        );


        // Distribución de las tres rosas

        const specs = [

            [175, 224, 18, 1.04, -.24, -.18],

            [375, 360, -22, 1.01, .35, .10],

            [194, 520, 35, .91, -.18, .20]
        ];


        flowers = specs.map(

            ([x, y, z, size, tilt, tip], i) => {

                const phase = i * 1.8;


                const petals = rings.flatMap(

                    ([n, base, len, w, lift, depth], ring) =>

                        Array.from(

                            { length: n },

                            (_, j) => ({

                                ring,

                                j,

                                base,

                                len: len *
                                    (.91 + random() * .17),

                                w: w *
                                    (.91 + random() * .15),

                                lift,

                                depth,

                                a:

                                    j / n * TAU +

                                    ring * .38 +

                                    i * .31 +

                                    (random() - .5) * .13,

                                tex: textures[

                                    Math.floor(

                                        random() *
                                        textures.length
                                    )
                                    ]
                            })
                        )
                );


                return {

                    x, y, z,

                    size,

                    tilt,

                    tip,

                    phase,

                    petals
                };
            }
        );


        leafImage = leafTexture();

        budImage = budTexture();


        // Precalcular conexiones entre pétalos

        links = [];


        const pick = (f, dir) => {

            const target =

                dir + (random() - .5) * 1.65;

            let best = 0;

            let dist = Infinity;


            for (let j = 0; j < rings[0][0]; j++) {

                const d = Math.abs(

                    Math.atan2(

                        Math.sin(
                            f.petals[j].a -
                            PI / 2 -
                            target
                        ),

                        Math.cos(
                            f.petals[j].a -
                            PI / 2 -
                            target
                        )
                    )
                );

                if (d < dist) {

                    dist = d;

                    best = j;
                }
            }

            return best * 6 +

                Math.floor(random() * 6);
        };


        for (const [i, j] of [

            [0, 1],

            [1, 2],

            [0, 2]

        ]) {

            const a = flowers[i];

            const b = flowers[j];

            const dir = Math.atan2(

                b.y - a.y,

                b.x - a.x
            );


            for (let k = 0; k < (mobile ? 48 : 72); k++) {

                links.push({

                    i,

                    j,

                    a: pick(a, dir),

                    b: pick(b, dir + PI),

                    phase: random() * TAU,

                    bend: (random() - .5) * 22
                });
            }
        }
    }


    // =====================================
    // PROYECCIÓN TRIDIMENSIONAL
    // =====================================

    function rotate(p, y, x) {

        const c = Math.cos(y);
        const s = Math.sin(y);

        const a = Math.cos(x);
        const b = Math.sin(x);

        const u = p.x * c + p.z * s;

        const v = -p.x * s + p.z * c;

        return V(

            u,

            p.y * a - v * b,

            p.y * b + v * a
        );
    }


    function project(p) {

        const x = p.x - W / 2;

        const y = p.y - H / 2;

        const u = x * cy + p.z * sy;

        const v = -x * sy + p.z * cy;

        const z = y * sx + v * cx;

        const k = 1100 / (1100 - z);

        return V(

            W / 2 + u * k,

            H / 2 + (y * cx - v * sx) * k,

            z
        );
    }


    function plane(

        img,

        p,

        u,

        v,

        w,

        h,

        ox,

        oy,

        alpha = 1

    ) {

        if (alpha < .002) return;

        const a = project(p);

        const b = project(add(p, u));

        const c = project(add(p, v));

        ctx.save();

        ctx.globalAlpha = alpha;

        ctx.transform(

            b.x - a.x,

            b.y - a.y,

            c.x - a.x,

            c.y - a.y,

            a.x,

            a.y
        );

        ctx.drawImage(

            img,

            -ox,

            -oy,

            w,

            h
        );

        ctx.restore();
    }


    // =====================================
    // TALLOS Y CRECIMIENTO
    // =====================================

    function bez(a, b, c, d, t) {

        const v = 1 - t;

        return add(

            add(

                mul(a, v ** 3),

                mul(b, 3 * v * v * t)
            ),

            add(

                mul(c, 3 * v * t * t),

                mul(d, t ** 3)
            )
        );
    }


    const root = V(280, 777, 0);


    function stemPath(p, t, i) {

        return [

            root,

            V(

                265 + Math.sin(t * .9 + i) * 6,

                615,

                0
            ),

            V(

                p.x + 25,

                p.y + 120,

                p.z * .75
            ),

            p
        ];
    }


    function stem(path, growth) {

        if (growth <= 0) return;

        ctx.beginPath();

        let a = project(path[0]);

        ctx.moveTo(a.x, a.y);


        for (let i = 1; i <= 30; i++) {

            a = project(

                bez(

                    ...path,

                    i / 30 * growth
                )
            );

            ctx.lineTo(a.x, a.y);
        }

        ctx.lineCap = 'round';


        for (const [w, c] of [

            [7, '#122d12'],

            [4, '#3c782c'],

            [1, '#94b963']

        ]) {

            ctx.strokeStyle = c;

            ctx.lineWidth = w;

            ctx.stroke();
        }
    }


    // Distribución de hojas

    const leaves = [

        [0, .16, -.9, .87, -.3],

        [1, .24, .92, .92, .3],

        [0, .43, -1.05, .77, .38],

        [1, .53, .95, .77, -.25],

        [2, .65, -.95, .67, -.35],

        [1, .77, .8, .56, .48],

        [0, .76, -.7, .53, -.38]
    ];


    function leaflet(p, a, size, tilt) {

        plane(

            leafImage,

            p,

            V(

                Math.cos(a) * size,

                Math.sin(a) * size,

                0
            ),

            V(

                -Math.sin(a) * size,

                Math.cos(a) * size,

                tilt * size
            ),

            110,

            156,

            55,

            141
        );
    }


    function leaf(p, a, size, g, t, i, tilt) {

        if (g <= 0) return;

        a += Math.sin(t * 1.15 + i) * .07;

        const s = size * g;


        // Hoja principal

        leaflet(p, a, s, tilt);


        // Hojas secundarias

        const branch = add(

            p,

            V(

                Math.sin(a) * 43 * s,

                -Math.cos(a) * 43 * s,

                tilt * -15 * s
            )
        );

        leaflet(

            branch,

            a - .85,

            s * .65,

            tilt - .12
        );

        leaflet(

            branch,

            a + .85,

            s * .65,

            tilt + .12
        );
    }


    // =====================================
    // FLORECIMIENTO 3D DE LAS ROSAS
    // =====================================

    function roseGeometry(f, p, t, i) {

        const start = 1.95 + i * .3;

        const color = ease(

            (t - start - 1.05) / 1.55
        );


        const orient = v => rotate(

            v,

            f.tilt +

            Math.sin(t * .77 + f.phase) * .13,

            f.tip +

            Math.cos(t * .63 + f.phase) * .08
        );


        const anchors = [];

        const petals = [];


        for (const v of f.petals) {

            const o = ease(

                (
                    t -

                    start -

                    v.ring * .17 -

                    v.j * .035

                ) / 1.45
            );

            if (o <= .001) continue;


            const wave = Math.sin(

                t * 1.6 +

                v.j * .8 +

                v.ring +

                f.phase
            );


            const a =

                v.a +

                Math.sin(t * .9 + f.phase) * .055 +

                wave * .025 +

                (1 - o) * .35;


            const lift =

                v.lift +

                (1 - o) * .6 +

                wave * .035;


            const u = orient(

                V(

                    Math.cos(a) *

                    v.w * f.size * o,

                    Math.sin(a) *

                    v.w * f.size * o,

                    0
                )
            );


            const h =

                v.len *

                f.size *

                (.15 + .85 * o);


            const vv = orient(

                V(

                    -Math.sin(a) *
                    h * Math.cos(lift),

                    Math.cos(a) *
                    h * Math.cos(lift),

                    -Math.sin(lift) * h
                )
            );


            const base = add(

                p,

                orient(

                    V(

                        Math.sin(a) *
                        v.base * o * f.size,

                        -Math.cos(a) *
                        v.base * o * f.size,

                        v.depth * f.size
                    )
                )
            );


            petals.push({

                v,

                u,

                vv,

                base,

                o,

                depth: project(

                    add(

                        base,

                        mul(vv, -55)
                    )
                ).z
            });


            // Anclajes de los filamentos

            if (v.ring === 0) {

                for (let k = 0; k < 6; k++) {

                    const [x, y] = petalPoint(

                        [.58, .76, .91][
                            Math.floor(k / 2)
                            ],

                        k % 2 ? 1 : -1,

                        v.tex.b
                    );


                    anchors[v.j * 6 + k] = project(

                        add(

                            base,

                            add(

                                mul(u, x),

                                mul(vv, y)
                            )
                        )
                    );
                }
            }
        }


        // Ordenar pétalos por capas y profundidad

        petals.sort(

            (a, b) =>

                a.v.ring - b.v.ring ||

                a.depth - b.depth
        );


        return {

            petals,

            anchors,

            color
        };
    }


    function drawRose(rose) {

        for (const k of rose.petals) {

            const alpha = rose.color * k.o;


            // Primera etapa: malla luminosa

            plane(

                k.v.tex.wire,

                k.base,

                k.u,

                k.vv,

                PW,

                PH,

                PX,

                PY,

                k.o * (1 - rose.color)
            );


            // Segunda etapa: pétalos reales

            plane(

                k.v.tex.solid,

                k.base,

                k.u,

                k.vv,

                PW,

                PH,

                PX,

                PY,

                alpha
            );
        }
    }


    // =====================================
    // TELARAÑA LUMINOSA ENTRE ROSAS
    // =====================================

    function web(roses, t) {

        const glow = ease(

            (t - 2.8) / 1.5
        );

        if (!glow) return;


        ctx.save();

        ctx.globalAlpha = glow;

        ctx.beginPath();

        const nodes = [];


        for (const l of links) {

            const a = roses[l.i].anchors[l.a];

            const b = roses[l.j].anchors[l.b];

            if (!a || !b) continue;


            const dx = b.x - a.x;

            const dy = b.y - a.y;

            const d = dx * dx + dy * dy;


            if (

                d < 100 ||

                d > 260 * 260

            ) continue;


            const x =

                (a.x + b.x) / 2 +

                l.bend;


            const y =

                (a.y + b.y) / 2 +

                Math.sin(t * 2 + l.phase) * 5;


            ctx.moveTo(a.x, a.y);

            ctx.quadraticCurveTo(

                x,

                y,

                b.x,

                b.y
            );


            nodes.push({

                x: (a.x + 2 * x + b.x) / 4,

                y: (a.y + 2 * y + b.y) / 4,

                phase: l.phase
            });
        }


        // Resplandor rosado

        ctx.strokeStyle =
            'rgba(255,155,203,.13)';

        ctx.lineWidth = 1.8;

        ctx.stroke();


        // Conexiones principales

        ctx.strokeStyle =
            'rgba(255,226,244,.60)';

        ctx.lineWidth = .77;

        ctx.stroke();


        // Cruces entre filamentos

        ctx.beginPath();

        for (let i = 0; i + 1 < nodes.length; i += 2) {

            const a = nodes[i];

            const b = nodes[i + 1];


            if (

                (a.x - b.x) ** 2 +

                (a.y - b.y) ** 2 >

                42 * 42

            ) continue;


            ctx.moveTo(a.x, a.y);

            ctx.lineTo(b.x, b.y);
        }


        ctx.strokeStyle =
            'rgba(255,235,249,.40)';

        ctx.lineWidth = .5;

        ctx.stroke();


        // Puntos luminosos de unión

        ctx.beginPath();

        for (let i = 0; i < nodes.length; i += 3) {

            const p = nodes[i];

            const r =

                .4 +

                .3 * (
                    1 + Math.sin(t * 2.5 + p.phase)
                );


            ctx.moveTo(p.x + r, p.y);

            ctx.arc(

                p.x,

                p.y,

                r,

                0,

                TAU
            );
        }


        ctx.fillStyle =
            'rgba(255,239,250,.75)';

        ctx.fill();

        ctx.restore();
    }


    // =====================================
    // PARTÍCULAS FLOTANTES
    // =====================================

    const random = rng(74);

    const dust = Array.from(

        { length: mobile ? 35 : 58 },

        () => ({

            p: V(

                90 + random() * 380,

                85 + random() * 630,

                (random() - .5) * 90
            ),

            a: random() * TAU,

            s: .35 + random() * .9
        })
    );


    // =====================================
    // RENDERIZADO PRINCIPAL
    // =====================================

    function render(t) {

        if (!flowers) return;


        // Movimiento del giroscopio

        const sensor =

            window.flowerMotion?.sample() ?? {

                yaw: 0,

                pitch: 0
            };


        const ay = clamp(

            yaw +

            sensor.yaw +

            (

                reduced.matches

                    ? 0

                    : Math.sin(t * .48) * .17
            ),

            -.65,

            .65
        );


        const ax = clamp(

            pitch +

            sensor.pitch +

            (

                reduced.matches

                    ? 0

                    : Math.cos(t * .43) * .035
            ),

            -.25,

            .25
        );


        cy = Math.cos(ay);

        sy = Math.sin(ay);

        cx = Math.cos(ax);

        sx = Math.sin(ax);


        // Fondo completamente negro

        ctx.setTransform(

            dpr, 0,

            0, dpr,

            0, 0
        );

        ctx.fillStyle = '#000';

        ctx.fillRect(

            0,

            0,

            width,

            height
        );


        ctx.save();

        ctx.translate(

            width / 2,

            height / 2
        );

        ctx.scale(scale, scale);

        ctx.translate(

            -W / 2,

            -H / 2
        );


        // Movimiento natural del ramo

        const poses = flowers.map(f =>

            V(

                f.x +

                Math.sin(t * .95 + f.phase) * 7,

                f.y +

                Math.cos(t * .8 + f.phase) * 3,

                f.z +

                Math.sin(t * .65 + f.phase) * 8
            )
        );


        // Crecimiento de tallos

        const paths = poses.map(

            (p, i) => stemPath(p, t, i)
        );


        const growth = paths.map(

            (_, i) => ease(

                (t - i * .16) / 1.9
            )
        );


        paths.forEach(

            (p, i) => stem(p, growth[i])
        );


        // Crecimiento de hojas

        leaves.forEach(

            ([i, at, a, size, tilt], j) => {

                const g =

                    ease(
                        (t - .55 - j * .17) / 1.15
                    ) *

                    ease(
                        (growth[i] - at) * 8
                    );


                leaf(

                    bez(...paths[i], at),

                    a,

                    size,

                    g,

                    t,

                    j,

                    tilt
                );
            }
        );


        // Capullos superiores

        [

            V(292, 157, -19),

            V(391, 230, -45)

        ].forEach((p, i) => {

            const path = stemPath(

                p,

                t,

                i + 3
            );


            const k = ease(

                (t - .4 - i * .22) / 1.65
            );


            stem(path, k);


            const g =

                ease(
                    (t - 1.45 - i * .2) / 1.35
                ) *

                ease(
                    (k - .8) * 5
                );


            const a = .17 + i * .29;


            plane(

                budImage,

                p,

                V(

                    Math.cos(a) * .85 * g,

                    Math.sin(a) * .85 * g,

                    0
                ),

                V(

                    -Math.sin(a) * .85 * g,

                    Math.cos(a) * .85 * g,

                    .1 * g
                ),

                90,

                120,

                45,

                108,

                g
            );
        });


        // Geometría de las rosas

        const roses = flowers.map(

            (f, i) => roseGeometry(

                f,

                poses[i],

                t,

                i
            )
        );


        // Telarañas detrás de los pétalos

        web(roses, t);


        // Dibujar las rosas por profundidad

        roses.map(

            (r, i) => ({

                r,

                z: project(poses[i]).z
            })

        ).sort(

            (a, b) => a.z - b.z

        ).forEach(({ r }) => {

            drawRose(r);
        });


        // Partículas luminosas

        ctx.beginPath();

        for (const d of dust) {

            const p = project(

                add(

                    d.p,

                    V(

                        Math.sin(t + d.a) * 7,

                        Math.cos(t * .8 + d.a) * 9,

                        0
                    )
                )
            );

            ctx.moveTo(

                p.x + d.s,

                p.y
            );

            ctx.arc(

                p.x,

                p.y,

                d.s,

                0,

                TAU
            );
        }

        ctx.fillStyle =
            'rgba(255,219,239,.27)';

        ctx.fill();

        ctx.restore();
    }


    // =====================================
    // OPTIMIZACIÓN PARA CELULARES
    // =====================================

    function resize() {

        width = canvas.clientWidth;

        height = canvas.clientHeight;


        dpr = Math.min(

            devicePixelRatio || 1,

            mobile ? 1.2 : 1.6

        ) * quality;


        canvas.width = Math.max(

            1,

            Math.round(width * dpr)
        );

        canvas.height = Math.max(

            1,

            Math.round(height * dpr)
        );


        scale = Math.min(

            width / W,

            height / H

        ) * .96;


        render(time);
    }


    const active = () =>

        document.body.dataset.view === 'lilies' &&

        !document.hidden;


    const blocked = () =>

        document.body.classList.contains(
            'flower-landscape'
        );


    function stop() {

        cancelAnimationFrame(raf);

        raf = 0;

        last = null;
    }


    function tick(ms) {

        raf = 0;


        if (!active() || reduced.matches) return;


        // Ahorrar recursos en posición horizontal

        if (blocked()) {

            last = null;

            raf = requestAnimationFrame(tick);

            return;
        }


        if (last === null) {

            last = ms - 1000 / fps;
        }


        const dt = ms - last;


        if (dt >= 1000 / fps - 1) {

            last = ms;

            time += Math.min(dt, 100) / 1000;


            // Suavizar movimiento

            const k =

                1 - Math.exp(-dt / 125);


            yaw +=

                (targetYaw - yaw) * k;


            pitch +=

                (targetPitch - pitch) * k;


            const s = performance.now();

            render(time);


            // Control del rendimiento

            slow = (

                performance.now() - s >

                1000 / fps * .7 ||

                dt > 1000 / fps * 1.6

            )

                ? slow + 1

                : Math.max(0, slow - 1);


            if (slow > 14) {

                if (quality === 1) {

                    quality = .85;

                    resize();

                } else {

                    fps = 30;
                }

                slow = 0;
            }
        }


        raf = requestAnimationFrame(tick);
    }


    function start() {

        if (!active()) return;

        init();


        if (reduced.matches) {

            time = 7;
        }


        resize();


        if (!reduced.matches && !raf) {

            raf = requestAnimationFrame(tick);
        }
    }


    // =====================================
    // INTERACCIÓN TÁCTIL Y MOUSE
    // =====================================

    canvas.addEventListener('pointerdown', e => {

        if (

            !active() ||

            blocked() ||

            reduced.matches ||

            drag

        ) return;


        drag = {

            id: e.pointerId,

            x: e.clientX,

            y: e.clientY,

            yaw: targetYaw,

            pitch: targetPitch
        };


        canvas.setPointerCapture(e.pointerId);

        canvas.style.cursor = 'grabbing';
    });


    canvas.addEventListener('pointermove', e => {

        if (

            !active() ||

            blocked() ||

            reduced.matches

        ) return;


        // Movimiento táctil

        if (drag && drag.id === e.pointerId) {

            targetYaw = clamp(

                drag.yaw +

                (e.clientX - drag.x) * .005,

                -.52,

                .52
            );


            targetPitch = clamp(

                drag.pitch -

                (e.clientY - drag.y) * .003,

                -.16,

                .16
            );


            // Movimiento del mouse

        } else if (

            !drag &&

            e.pointerType === 'mouse'

        ) {

            const b = canvas.getBoundingClientRect();


            targetYaw = (

                (e.clientX - b.left) /

                b.width - .5

            ) * .42;


            targetPitch = (

                (e.clientY - b.top) /

                b.height - .5

            ) * .14;
        }
    });


    function release(e) {

        if (drag?.id === e.pointerId) {

            drag = null;

            canvas.style.cursor = 'grab';
        }
    }


    for (const event of [

        'pointerup',

        'pointercancel',

        'lostpointercapture'

    ]) {

        canvas.addEventListener(

            event,

            release
        );
    }


    canvas.addEventListener('pointerleave', () => {

        if (!drag) {

            targetYaw = 0;

            targetPitch = 0;
        }
    });


    // =====================================
    // CAMBIOS DE VISTA
    // =====================================

    document.addEventListener('viewchange', () => {

        stop();

        drag = null;

        canvas.style.cursor = 'grab';


        if (active()) {

            time = 0;

            yaw = 0;

            pitch = 0;

            targetYaw = 0;

            targetPitch = 0;

            start();
        }
    });


    // Ahorrar batería cuando la página está oculta

    document.addEventListener(

        'visibilitychange',

        () => {

            if (active()) {

                start();

            } else {

                stop();
            }
        }
    );


    window.addEventListener('resize', () => {

        if (active()) {

            resize();
        }
    });


    reduced.addEventListener('change', () => {

        stop();

        if (active()) {

            start();
        }
    });


    // Iniciar animación

    if (active()) {

        start();
    }

})();
