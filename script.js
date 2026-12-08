
const canvas = document.querySelector('#garden');

const ctx = canvas.getContext('2d', {
    alpha: false
});

const PI = Math.PI;
const TAU = PI * 2;

const W = 640;
const H = 880;

const mobile =
    matchMedia('(pointer: coarse)').matches ||
    innerWidth <= 600;

const reduced = matchMedia(
    '(prefers-reduced-motion: reduce)'
);

let width;
let height;
let dpr;
let scale;

let quality = 1;
let targetFPS = 60;

let lastFrame = null;
let frameTime = 0;
let slowFrames = 0;


// Adaptar a cualquier pantalla

function resize() {

    width = canvas.clientWidth;
    height = canvas.clientHeight;

    dpr = Math.min(
        devicePixelRatio || 1,
        mobile ? 1.25 : 1.75
    ) * quality;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    scale = Math.min(
        width / W,
        height / H
    ) * 0.96;

    render(frameTime);
}


// Generador aleatorio

function rng(seed) {

    return () => {

        seed = (
            Math.imul(seed, 1664525) +
            1013904223
        ) >>> 0;

        return seed / 4294967296;
    };
}


// Crear texturas precalculadas

function sprite(size, draw) {

    const image = document.createElement('canvas');

    const resolution = mobile ? 1.15 : 1.5;

    image.width = Math.ceil(size * resolution);
    image.height = Math.ceil(size * resolution);

    const g = image.getContext('2d');

    g.scale(
        image.width / size,
        image.height / size
    );

    g.translate(size / 2, size / 2);

    draw(g);

    return {
        image,
        size
    };
}


function drawSprite(g, texture) {

    g.drawImage(
        texture.image,
        -texture.size / 2,
        -texture.size / 2,
        texture.size,
        texture.size
    );
}


// Forma natural de los pétalos

function petalPoint(t, side, length, w, bend) {

    const envelope = Math.pow(
        Math.max(0, Math.sin(PI * t)),
        0.75
    );

    return {

        x: bend * t * t +

            side * w * envelope +

            Math.sin(t * 25) *
            envelope * 1.3,

        y: -length * t +

            side * side *
            envelope * 5
    };
}


// Dibujar pétalos

function drawPetal(g, random, length, w, bend, inner) {

    const path = new Path2D();

    for (let i = 0; i <= 45; i++) {

        const p = petalPoint(
            i / 45,
            -1,
            length,
            w,
            bend
        );

        if (i === 0) {

            path.moveTo(p.x, p.y);

        } else {

            path.lineTo(p.x, p.y);
        }
    }

    for (let i = 45; i >= 0; i--) {

        const p = petalPoint(
            i / 45,
            1,
            length,
            w,
            bend
        );

        path.lineTo(p.x, p.y);
    }

    path.closePath();


    // Resplandor dorado

    g.save();

    g.shadowColor = '#ffc94a';
    g.shadowBlur = 5;

    g.strokeStyle = 'rgba(255,215,100,.35)';
    g.lineWidth = 1;

    g.stroke(path);

    g.restore();


    // Colores naturales

    const gradient = g.createLinearGradient(
        0, 0,
        bend, -length
    );

    gradient.addColorStop(0, '#603003');
    gradient.addColorStop(.18, '#ad6306');
    gradient.addColorStop(.42, '#e69c0b');
    gradient.addColorStop(.68, '#ffd23f');

    gradient.addColorStop(
        .86,
        inner ? '#ffe369' : '#f6bb23'
    );

    gradient.addColorStop(1, '#fff09c');

    g.fillStyle = gradient;

    g.fill(path);

    g.save();

    g.clip(path);


    // Volumen lateral

    const shading = g.createLinearGradient(
        -w, 0,
        w, 0
    );

    shading.addColorStop(
        0, 'rgba(255,244,170,.42)'
    );

    shading.addColorStop(
        .23, 'rgba(115,55,0,.25)'
    );

    shading.addColorStop(
        .50, 'rgba(255,237,120,.15)'
    );

    shading.addColorStop(
        .75, 'rgba(100,42,0,.30)'
    );

    shading.addColorStop(
        1, 'rgba(255,245,175,.45)'
    );

    g.fillStyle = shading;

    g.fillRect(
        -w * 3,
        -length - 5,
        w * 6,
        length + 20
    );


    // Nervaduras y pliegues

    for (let j = 0; j < 18; j++) {

        const side = (j / 17) * 2 - 1;

        g.beginPath();

        for (let i = 0; i <= 25; i++) {

            const p = petalPoint(
                i / 25,
                side,
                length,
                w,
                bend
            );

            if (i === 0) {

                g.moveTo(p.x, p.y);

            } else {

                g.lineTo(p.x, p.y);
            }
        }

        g.strokeStyle = j % 3 === 0

            ? 'rgba(255,249,185,.20)'

            : 'rgba(120,61,0,.19)';

        g.lineWidth = .35 + random() * .4;

        g.stroke();
    }


    // Textura fina

    for (let i = 0; i < 240; i++) {

        const p = petalPoint(
            random(),
            random() * 2 - 1,
            length,
            w,
            bend
        );

        const size = .25 + random() * .8;

        g.fillStyle = i % 2

            ? 'rgba(95,42,0,.15)'

            : 'rgba(255,245,177,.22)';

        g.fillRect(
            p.x,
            p.y,
            size,
            size * 1.5
        );
    }

    g.restore();


    // Bordes luminosos

    g.strokeStyle = 'rgba(255,236,153,.55)';

    g.lineWidth = .75;

    g.stroke(path);


    // Filamentos abundantes en los pétalos

    for (let i = 0; i < 90; i++) {

        const t = .12 + random() * .85;

        const side = random() < .5 ? -1 : 1;

        const p = petalPoint(
            t,
            side,
            length,
            w,
            bend
        );

        const len = 3 + random() * 12;

        g.beginPath();

        g.moveTo(p.x, p.y);

        g.quadraticCurveTo(

            p.x + side * len * .5,

            p.y - len * .3,

            p.x + side * len,

            p.y - len * .6
        );

        g.strokeStyle =
            `rgba(255,233,154,${.12 + random() * .38})`;

        g.lineWidth = .4;

        g.stroke();


        // Conectar pequeños filamentos

        if (i % 2 === 0) {

            const q = petalPoint(
                Math.min(.99, t + .05),
                side,
                length,
                w,
                bend
            );

            g.beginPath();

            g.moveTo(
                p.x + side * len,
                p.y - len * .6
            );

            g.lineTo(
                q.x,
                q.y
            );

            g.strokeStyle =
                'rgba(255,240,185,.18)';

            g.lineWidth = .3;

            g.stroke();
        }
    }
}


// Crear capas de pétalos

function createRing(seed, count, inner) {

    const random = rng(seed);

    return sprite(380, g => {

        for (let i = 0; i < count; i++) {

            const angle =
                i / count * TAU +
                (random() - .5) * .13;

            const length = inner

                ? 88 + random() * 17

                : 98 + random() * 20;

            const w = inner

                ? 12 + random() * 6

                : 14 + random() * 7;

            const bend =
                (random() - .5) * 35;

            g.save();

            g.rotate(angle);

            g.translate(
                0,
                inner ? -35 : -40
            );

            drawPetal(
                g,
                random,
                length,
                w,
                bend,
                inner
            );

            g.restore();
        }
    });
}


// Centro realista de los girasoles

function createCenter(seed) {

    const random = rng(seed);

    return sprite(180, g => {

        const radius = 65;

        const base = g.createRadialGradient(
            -14, -18, 2,
            0, 0, radius
        );

        base.addColorStop(0, '#312018');
        base.addColorStop(.4, '#50321a');
        base.addColorStop(.75, '#80501d');
        base.addColorStop(.92, '#9b681f');
        base.addColorStop(1, '#54300c');

        g.beginPath();

        g.arc(0, 0, radius, 0, TAU);

        g.fillStyle = base;

        g.fill();


        // Semillas en espiral

        const count = 1350;

        const goldenAngle =
            PI * (3 - Math.sqrt(5));

        for (let i = 0; i < count; i++) {

            const r =
                Math.sqrt(i / count) * 61;

            const a = i * goldenAngle;

            const x = Math.cos(a) * r;
            const y = Math.sin(a) * r;

            const size =
                1.1 + random() * .75;

            g.save();

            g.translate(x, y);

            g.rotate(a + .4);


            // Sombra

            g.beginPath();

            g.ellipse(
                0, 0,
                size,
                size * 1.6,
                0, 0, TAU
            );

            g.fillStyle = '#29180e';

            g.fill();


            // Relieve

            g.beginPath();

            g.ellipse(
                -.35, -.4,
                size * .65,
                size * 1.2,
                0, 0, TAU
            );

            const light = Math.floor(
                57 + random() * 55 + r * .8
            );

            g.fillStyle =
                `rgb(${light},${Math.floor(light * .64)},${Math.floor(light * .29)})`;

            g.fill();

            g.restore();
        }


        // Polen dorado

        for (let i = 0; i < 270; i++) {

            const a = random() * TAU;

            const r = 55 + random() * 11;

            g.beginPath();

            g.arc(
                Math.cos(a) * r,
                Math.sin(a) * r,
                .6 + random() * 1.1,
                0,
                TAU
            );

            g.fillStyle = i % 3

                ? '#c49537'

                : '#f1c456';

            g.fill();
        }


        // Profundidad

        const shade = g.createRadialGradient(
            -15, -20, 8,
            0, 0, 68
        );

        shade.addColorStop(
            0, 'rgba(255,210,110,.12)'
        );

        shade.addColorStop(
            .7, 'rgba(0,0,0,0)'
        );

        shade.addColorStop(
            1, 'rgba(0,0,0,.48)'
        );

        g.beginPath();

        g.arc(0, 0, radius, 0, TAU);

        g.fillStyle = shade;

        g.fill();
    });
}


// Hojas ligeras y optimizadas

const leafTexture = sprite(320, g => {

    g.translate(0, 105);

    const gradient = g.createLinearGradient(
        -55, 0,
        55, 0
    );

    gradient.addColorStop(0, '#10250b');
    gradient.addColorStop(.30, '#31531a');
    gradient.addColorStop(.48, '#658b31');
    gradient.addColorStop(.70, '#294e19');
    gradient.addColorStop(1, '#10280d');

    g.beginPath();

    g.moveTo(0, 0);

    g.bezierCurveTo(
        -80, -60,
        -58, -150,
        0, -205
    );

    g.bezierCurveTo(
        70, -145,
        72, -65,
        0, 0
    );

    g.fillStyle = gradient;

    g.fill();


    // Nervadura central

    g.beginPath();

    g.moveTo(0, 0);

    g.quadraticCurveTo(
        -9, -110,
        0, -205
    );

    g.strokeStyle = '#73934b';
    g.lineWidth = 1.5;

    g.stroke();


    // Nervaduras secundarias

    for (let i = 1; i <= 6; i++) {

        const y = -i * 27;

        const w =
            Math.sin(i / 7 * PI) * 43;

        g.beginPath();

        g.moveTo(-3, y);

        g.quadraticCurveTo(
            -w * .5,
            y - 14,
            -w,
            y - 27
        );

        g.moveTo(-3, y);

        g.quadraticCurveTo(
            w * .5,
            y - 14,
            w,
            y - 27
        );

        g.strokeStyle =
            'rgba(154,178,88,.25)';

        g.lineWidth = .8;

        g.stroke();
    }
});


// Distribución de las flores

const flowerSpecs = [

    {
        x: 192,
        y: 207,
        size: 1.07,
        rotation: -.18,
        tilt: .91
    },

    {
        x: 442,
        y: 369,
        size: 1.05,
        rotation: .16,
        tilt: 1
    },

    {
        x: 210,
        y: 570,
        size: .94,
        rotation: -.35,
        tilt: .85
    }
];


const flowers = flowerSpecs.map((f, i) => ({

    ...f,

    phase: i * 1.85,

    outer: createRing(
        140 + i * 95,
        21,
        false
    ),

    inner: createRing(
        640 + i * 85,
        25,
        true
    ),

    center: createCenter(
        840 + i * 135
    )
}));


// Movimiento natural

function pose(f, t) {

    return {

        x: f.x +
            Math.sin(t * 1.1 + f.phase) * 9,

        y: f.y +
            Math.cos(t * .8 + f.phase) * 5,

        angle: f.rotation +
            Math.sin(t * .9 + f.phase) * .085,

        size: f.size * (

            1 + Math.sin(
                t * 1.3 + f.phase
            ) * .018
        )
    };
}


// Tallos

function stem(x, y, t, i) {

    const wave =
        Math.sin(t * .9 + i) * 10;

    ctx.beginPath();

    ctx.moveTo(320, 840);

    ctx.bezierCurveTo(
        290 + wave,
        660,
        x + 35,
        y + 130,
        x,
        y
    );

    ctx.lineCap = 'round';

    ctx.strokeStyle = '#112d0e';
    ctx.lineWidth = 11;

    ctx.stroke();

    ctx.strokeStyle = '#3f6725';
    ctx.lineWidth = 7;

    ctx.stroke();

    ctx.strokeStyle = '#789447';
    ctx.lineWidth = 1.5;

    ctx.stroke();
}


// Dibujar hojas

function leaf(x, y, angle, size, t) {

    ctx.save();

    ctx.translate(x, y);

    ctx.rotate(
        angle +
        Math.sin(t * 1.1 + x * .03) * .065
    );

    ctx.scale(size, size);

    ctx.drawImage(
        leafTexture.image,
        -160,
        -265,
        320,
        320
    );

    ctx.restore();
}


// ==========================================
// NUEVAS CONEXIONES DORADAS
// ==========================================

const threadRandom = rng(71285);

const pairs = [

    [0, 1],
    [1, 2],
    [0, 2]
];


// Conexiones principales precalculadas

const threads = Array.from(

    { length: mobile ? 210 : 320 },

    (_, i) => {

        const pair = i % 3;

        const f = flowers[pairs[pair][0]];
        const q = flowers[pairs[pair][1]];

        const direction = Math.atan2(
            q.y - f.y,
            q.x - f.x
        );

        const offset =
            (threadRandom() - .5) * 2.1;

        const radius =
            118 + threadRandom() * 34;

        const angleA = direction + offset;

        const angleB =
            direction + PI - offset;

        return {

            pair,

            ax: Math.cos(angleA) * radius,

            ay: Math.sin(angleA) *
                radius * f.tilt,

            bx: Math.cos(angleB) * radius,

            by: Math.sin(angleB) *
                radius * q.tilt,

            bend: (threadRandom() - .5) * 38,

            phase: threadRandom() * TAU
        };
    }
);


// Hilos largos y colgantes

const veilThreads = Array.from(

    { length: mobile ? 85 : 140 },

    () => {

        const flower =
            Math.floor(threadRandom() * 3);

        const angle =
            .1 + threadRandom() * (PI - .2);

        const radius =
            105 + threadRandom() * 45;

        return {

            flower,

            ax: Math.cos(angle) * radius,

            ay: Math.sin(angle) *
                radius * flowers[flower].tilt,

            length:
                65 + threadRandom() * 140,

            swing:
                6 + threadRandom() * 14,

            drift:
                threadRandom() * TAU
        };
    }
);


// Hilos adicionales cruzados

const crossThreads = Array.from(

    { length: mobile ? 75 : 120 },

    () => ({

        a: Math.floor(threadRandom() * threads.length),

        b: threadRandom(),

        phase: threadRandom() * TAU,

        distance: 8 + threadRandom() * 22
    })
);


// Dibujar hilos largos de fondo

function backgroundSilk(poses, t) {

    ctx.beginPath();

    for (const line of veilThreads) {

        const p = poses[line.flower];

        const sway =
            Math.sin(
                t * 1.4 + line.drift
            ) * line.swing;

        const x1 =
            p.x + line.ax * p.size;

        const y1 =
            p.y + line.ay * p.size;

        const x2 = x1 + sway;

        const y2 = y1 + line.length;

        ctx.moveTo(x1, y1);

        ctx.quadraticCurveTo(

            x1 + sway * .45,

            y1 + line.length * .45,

            x2,

            y2
        );
    }

    ctx.strokeStyle =
        'rgba(255,214,125,.24)';

    ctx.lineWidth = .85;

    ctx.stroke();


    // Segunda capa fina y luminosa

    ctx.beginPath();

    for (let i = 0; i < veilThreads.length; i += 2) {

        const line = veilThreads[i];

        const p = poses[line.flower];

        const sway = Math.sin(
            t * 1.7 + line.drift
        ) * line.swing;

        const x1 =
            p.x + line.ax * p.size + 5;

        const y1 =
            p.y + line.ay * p.size - 3;

        ctx.moveTo(x1, y1);

        ctx.quadraticCurveTo(

            x1 + sway * .4,

            y1 + line.length * .5,

            x1 + sway - 4,

            y1 + line.length * .92
        );
    }

    ctx.strokeStyle =
        'rgba(255,235,175,.20)';

    ctx.lineWidth = .55;

    ctx.stroke();
}


// Guardar posiciones de las conexiones

const threadPositions = threads.map(() => ({

    x1: 0,
    y1: 0,

    x2: 0,
    y2: 0,

    cx: 0,
    cy: 0,

    visible: false
}));


// Telaraña principal

function silk(poses, t) {

    ctx.beginPath();

    for (let i = 0; i < threads.length; i++) {

        const thread = threads[i];

        const pair = pairs[thread.pair];

        const f = poses[pair[0]];
        const q = poses[pair[1]];

        const pos = threadPositions[i];

        const x1 =
            f.x + thread.ax * f.size;

        const y1 =
            f.y + thread.ay * f.size;

        const x2 =
            q.x + thread.bx * q.size;

        const y2 =
            q.y + thread.by * q.size;

        const dx = x2 - x1;
        const dy = y2 - y1;


        // Evitar conexiones demasiado largas

        if (
            dx * dx + dy * dy >
            205 * 205
        ) {

            pos.visible = false;

            continue;
        }

        const wave =
            Math.sin(
                t * 2.2 + thread.phase
            ) * 6;

        const cx =
            (x1 + x2) / 2 + thread.bend;

        const cy =
            (y1 + y2) / 2 + wave;

        pos.x1 = x1;
        pos.y1 = y1;

        pos.x2 = x2;
        pos.y2 = y2;

        pos.cx = cx;
        pos.cy = cy;

        pos.visible = true;

        ctx.moveTo(x1, y1);

        ctx.quadraticCurveTo(
            cx,
            cy,
            x2,
            y2
        );
    }


    // Resplandor suave de las conexiones

    ctx.strokeStyle =
        'rgba(255,185,55,.10)';

    ctx.lineWidth = 2.1;

    ctx.stroke();


    // Línea principal más visible

    ctx.strokeStyle =
        'rgba(255,226,145,.38)';

    ctx.lineWidth = .95;

    ctx.stroke();


    // Segunda capa de conexiones

    ctx.beginPath();

    for (let i = 0; i < threads.length; i += 2) {

        const pos = threadPositions[i];

        if (!pos.visible) continue;

        const wave = Math.sin(
            t * 2.6 + threads[i].phase
        ) * 5;

        ctx.moveTo(
            pos.x1 + 2,
            pos.y1 - 2
        );

        ctx.quadraticCurveTo(

            pos.cx + wave,

            pos.cy - 5,

            pos.x2 - 2,

            pos.y2 + 2
        );
    }

    ctx.strokeStyle =
        'rgba(255,242,190,.27)';

    ctx.lineWidth = .55;

    ctx.stroke();


    // Pequeñas conexiones entre los hilos

    ctx.beginPath();

    for (const cross of crossThreads) {

        const p = threadPositions[cross.a];

        if (!p.visible) continue;

        const u = cross.b;

        const v = 1 - u;

        // Punto sobre la curva

        const x =
            v * v * p.x1 +
            2 * v * u * p.cx +
            u * u * p.x2;

        const y =
            v * v * p.y1 +
            2 * v * u * p.cy +
            u * u * p.y2;

        const nextIndex =
            (cross.a + 3) % threads.length;

        const q = threadPositions[nextIndex];

        if (!q.visible) continue;

        const qx =
            v * v * q.x1 +
            2 * v * u * q.cx +
            u * u * q.x2;

        const qy =
            v * v * q.y1 +
            2 * v * u * q.cy +
            u * u * q.y2;

        const dx = qx - x;
        const dy = qy - y;

        if (
            dx * dx + dy * dy >
            55 * 55
        ) continue;

        ctx.moveTo(x, y);

        ctx.quadraticCurveTo(

            (x + qx) / 2,

            (y + qy) / 2 +
            Math.sin(t + cross.phase) * 3,

            qx,

            qy
        );
    }

    ctx.strokeStyle =
        'rgba(255,235,175,.29)';

    ctx.lineWidth = .65;

    ctx.stroke();


    // Puntos luminosos de unión

    ctx.beginPath();

    for (let i = 0; i < threadPositions.length; i += 4) {

        const p = threadPositions[i];

        if (!p.visible) continue;

        const x =
            p.x1 * .25 +
            p.cx * .5 +
            p.x2 * .25;

        const y =
            p.y1 * .25 +
            p.cy * .5 +
            p.y2 * .25;

        const radius =
            .45 +
            (Math.sin(t * 2.5 + i) + 1) * .3;

        ctx.moveTo(x + radius, y);

        ctx.arc(
            x,
            y,
            radius,
            0,
            TAU
        );
    }

    ctx.fillStyle =
        'rgba(255,237,174,.42)';

    ctx.fill();
}


// Dibujar cada girasol

function drawFlower(f, p, t) {

    ctx.save();

    ctx.translate(p.x, p.y);

    ctx.rotate(p.angle);

    ctx.scale(
        p.size,
        p.size * f.tilt
    );


    // Capa exterior de pétalos

    ctx.save();

    ctx.rotate(
        Math.sin(t * 1.2 + f.phase) * .028
    );

    ctx.scale(
        1 + Math.sin(t + f.phase) * .018,
        1
    );

    drawSprite(ctx, f.outer);

    ctx.restore();


    // Capa interior

    ctx.save();

    ctx.rotate(
        .12 + Math.sin(
            t * 1.5 + f.phase
        ) * .025
    );

    drawSprite(ctx, f.inner);

    ctx.restore();


    // Centro con semillas

    drawSprite(ctx, f.center);


    // Filamentos animados exteriores

    ctx.beginPath();

    const count = mobile ? 75 : 110;

    for (let i = 0; i < count; i++) {

        const a = i / count * TAU;

        const wave = Math.sin(
            t * 2.1 + i * 1.7
        );

        const r = 139 +
            Math.sin(i * 8.7) * 12;

        const cos = Math.cos(a);
        const sin = Math.sin(a);

        const x = cos * r;
        const y = sin * r;

        const length =
            4 + (wave + 1) * 4;

        ctx.moveTo(x, y);

        ctx.quadraticCurveTo(

            x + cos * length * .5,

            y + sin * length * .5 + wave,

            x + cos * length,

            y + sin * length
        );
    }

    ctx.strokeStyle =
        'rgba(255,235,174,.48)';

    ctx.lineWidth = .55;

    ctx.stroke();

    ctx.restore();
}


// Partículas doradas

const dustRandom = rng(91825);

const dust = Array.from(

    { length: mobile ? 35 : 60 },

    () => ({

        flower: Math.floor(dustRandom() * 3),

        angle: dustRandom() * TAU,

        radius: 90 + dustRandom() * 85,

        phase: dustRandom() * TAU,

        size: .3 + dustRandom() * .9
    })
);


function drawDust(poses, t) {

    ctx.beginPath();

    for (const d of dust) {

        const p = poses[d.flower];

        const a =
            d.angle + Math.sin(
                t * .45 + d.phase
            ) * .1;

        const r = d.radius +
            Math.sin(t + d.phase) * 7;

        const x = p.x + Math.cos(a) * r;

        const y = p.y + Math.sin(a) * r;

        const size = d.size * (

            .7 +
            (Math.sin(t * 1.6 + d.phase) + 1) * .2
        );

        ctx.moveTo(x + size, y);

        ctx.arc(
            x,
            y,
            size,
            0,
            TAU
        );
    }

    ctx.fillStyle =
        'rgba(255,220,120,.25)';

    ctx.fill();
}


// ==========================================
// RENDERIZADO PRINCIPAL
// ==========================================

function render(t) {

    ctx.setTransform(
        dpr, 0, 0, dpr, 0, 0
    );


    // Fondo completamente negro

    ctx.fillStyle = '#000000';

    ctx.fillRect(
        0, 0,
        width, height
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


    // Balanceo natural de todo el ramo

    ctx.translate(320, 840);

    ctx.rotate(
        Math.sin(t * .55) * .018
    );

    ctx.translate(-320, -840);


    const poses = flowers.map(
        f => pose(f, t)
    );


    // Hilos dorados de fondo

    backgroundSilk(poses, t);


    // Tallos verdes

    poses.forEach((p, i) => {

        stem(
            p.x,
            p.y,
            t,
            i
        );
    });


    // Hojas

    leaf(310, 805, -.8, .85, t);

    leaf(325, 775, .9, .92, t);

    leaf(320, 665, .95, .72, t);

    leaf(255, 620, -1.05, .7, t);

    leaf(355, 485, .65, .65, t);

    leaf(235, 400, -.75, .6, t);


    // Telaraña luminosa entre las flores

    silk(poses, t);


    // Dibujar los girasoles

    flowers.forEach((f, i) => {

        drawFlower(
            f,
            poses[i],
            t
        );
    });


    // Partículas doradas

    drawDust(poses, t);

    ctx.restore();
}


// ==========================================
// RENDIMIENTO ADAPTATIVO
// ==========================================

let previousRAF = null;

function animate(ms) {

    requestAnimationFrame(animate);


    // Ahorrar recursos cuando la página
    // no está visible

    if (
        document.hidden ||
        reduced.matches ||
        document.body.dataset.view !== 'sunflowers'
    ) {

        lastFrame = null;
        previousRAF = null;

        return;
    }


    const gap = previousRAF === null

        ? 0

        : ms - previousRAF;

    previousRAF = ms;

    const interval = 1000 / targetFPS;


    if (lastFrame === null) {

        lastFrame = ms - interval;
    }


    const elapsed = ms - lastFrame;

    if (elapsed < interval - 1) return;


    lastFrame = ms -
        (Math.max(0, elapsed - interval) % interval);


    frameTime = ms / 1000;


    const start = performance.now();

    render(frameTime);

    const cost =
        performance.now() - start;


    // Detectar problemas de rendimiento

    if (
        cost > interval * .75 ||
        gap > interval * 1.4
    ) {

        slowFrames++;

    } else {

        slowFrames = Math.max(
            0,
            slowFrames - 1
        );
    }


    // Reducir ligeramente la resolución
    // si el dispositivo tiene dificultades

    if (slowFrames > 15) {

        if (quality > .85) {

            quality = .85;

            resize();

        } else if (targetFPS > 30) {

            targetFPS = 30;
        }

        slowFrames = 0;
    }
}


// Eventos

window.addEventListener(
    'resize',
    resize
);


reduced.addEventListener('change', () => {

    if (reduced.matches) {

        render(frameTime);
    }
});


// Iniciar animación

resize();

requestAnimationFrame(animate);
