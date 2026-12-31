// Run with: node art/banc.mjs  (Node.js, no dependencies)
import { writeFileSync } from 'node:fs';

const { PI, sin, cos, hypot, atan2 } = Math;
const tau = 2 * PI;
const num = x => +x.toFixed(2);
const period = 36; // Seconds per turn, one tick per second.
const bytes = Array.from(new TextEncoder().encode('banc'));

// The centreline of the trefoil viewed from a tilted camera.
function point(t) {
  const x = sin(t) + 2 * sin(2*t), y = cos(t) - 2 * cos(2*t), z = -1.1 * sin(3*t);
  const tilt = 0.36, twist = -0.75;
  const v = y * cos(tilt) - z * sin(tilt);
  return [x * cos(twist) - v * sin(twist),
          x * sin(twist) + v * cos(twist),
          y * sin(tilt) + z * cos(tilt)];
}

function knot() {
  const radius = 0.72;
  // The four ASCII values of the handle set the sampling rate.
  const count = bytes.reduce((sum, b) => sum + b, 0); // 98 + 97 + 110 + 99 = 404
  const spine = Array.from({ length: count }, (_, i) => point(tau * i / count));
  const box = [0, 1].map(k => {
    const values = spine.map(p => p[k]);
    const lo = Math.min(...values), hi = Math.max(...values);
    return hi - lo + 2 * radius;
  });
  // Keep the projected 3D origin on the spindle. The outermost
  // cross section must always clear the stationary index marks.
  const reach = Math.max(...spine.map(([x, y]) => hypot(x, y))) + radius;
  const scale = Math.min(366 / box[0], 288 / box[1], 153 / reach);
  const paths = [];

  // A tilted circle projects to an ellipse. Only the front half faces
  // the camera. Hide the parts that run behind another strand.
  for (const [i, [x, y, z]] of spine.entries()) {
    const t = tau * i / count;
    const before = point(t - 0.001);
    const d = point(t + 0.001).map((v, k) => v - before[k]);
    const angle = atan2(d[1], d[0]);
    const ratio = d[2] / hypot(...d);
    const rise = Math.sqrt(1 - ratio * ratio);
    const occluders = spine.filter(([a, b, c], j) =>
      Math.min(Math.abs(i - j), count - Math.abs(i - j)) > 4 &&
      c + radius > z && hypot(a - x, b - y) < 2 * radius);

    // Encode each visible interval as a single SVG elliptical arc.
    const rx = num(scale * radius * Math.abs(ratio));
    const ry = num(scale * radius);
    const rotation = num(angle * 180 / PI);
    const sweep = ratio > 0 ? 1 : 0;
    const steps = 128;
    let first, last;
    function flush() {
      if (first && first !== last) {
        paths.push(`M${first}A${rx} ${ry} ${rotation} 0 ${sweep} ${last}`);
      }
      first = last = undefined;
    }
    for (let j = 0; j <= steps; j++) {
      const u = PI * j / steps;
      const across = radius * cos(u), along = -radius * sin(u) * ratio;
      const px = x + cos(angle) * along - sin(angle) * across;
      const py = y + sin(angle) * along + cos(angle) * across;
      const pz = z + radius * rise * sin(u);
      const hidden = occluders.some(([a, b, c]) =>
        (a - px)**2 + (b - py)**2 + Math.max(0, pz - c)**2 < radius**2);
      if (hidden) {
        flush();
      } else {
        last = [num(scale * px), num(scale * py)].join(' ');
        first ??= last;
      }
    }
    flush();
  }
  return '<path d="' + paths.join('\n') + '"/>';
}

// Four custom glyphs. The two pupils look towards the knot.
function signature(ink, paper, animate) {
  // A separate local origin keeps each lid centred on its own pupil.
  const eye = x => animate
    ? `<g transform="translate(${x} 93)"><circle class="eye" r="7"/></g>`
    : `<circle cx="${x}" cy="93" r="7"/>`;
  return `<g transform="translate(76 92)" fill="${ink}">
  <path d="M0 0H29V143H0Z"/>
  <circle cx="56" cy="93" r="52"/>
  <circle cx="56" cy="93" r="24" fill="${paper}"/>
  <circle cx="165" cy="93" r="52"/>
  <rect x="191" y="43" width="28" height="100"/>
  <circle cx="166" cy="93" r="24" fill="${paper}"/>
  <path d="M229 143V43H257V54Q268 41 288 41C315 41 328 58 328 87V143H299V89Q299 68 280 68Q258 68 258 91V143Z"/>
  <path d="M436 76A52 52 0 1 0 436 110H405A24 24 0 1 1 405 76Z"/>
  ${eye(173)}
  ${eye(286)}
  <path${animate ? ' class="cursor"' : ''} d="M448 128h45v15h-45z"/>
</g>`;
}

function dial() {
  return Array.from({ length: period }, (_, i) => {
    const major = i % 3 === 0;
    return `<path transform="rotate(${num(i * 360 / period)})" opacity="${major ? .5 : .28}" d="M0 -171v${major ? 9 : 4}"/>`;
  }).join('\n');
}

function banner(paper, ink, animate) {
  const motion = animate ? `<style>
  @keyframes turn {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  /* Three unevenly spaced blinks. Close in 80ms, hold 60ms, open in 140ms. */
  @keyframes blink {
    0%, 13%, 14.4%, 42%, 43.4%, 79%, 80.4%, 100% {
      transform: translateY(0) scale(1, 1);
    }
    13.4%, 13.7%, 42.4%, 42.7%, 79.4%, 79.7% {
      transform: translateY(1px) scale(1.45, .26);
    }
  }
  @keyframes caret {
    0%, 100% { opacity: 1; }
    50% { opacity: 0; }
  }
  @media (prefers-reduced-motion: no-preference) {
    .rotor { transform-origin: 0 0; animation: turn ${period}s linear infinite; }
    .eye { transform-origin: 0 0; animation: blink 20s ease-in-out infinite; }
    .cursor { animation: caret 1.1s step-end infinite; }
  }
</style>` : '';
  const hex = bytes.map(b => '0x' + b.toString(16).toUpperCase()).join('  ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="368" viewBox="0 0 1024 368">
<title>banc — four bytes and a trefoil</title>
${motion}
<defs>
  <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse">
    <circle cx="12" cy="12" r="1.1" fill="${ink}" opacity=".21"/>
  </pattern>
</defs>
<rect width="1024" height="368" rx="16" fill="${paper}"/>
<rect x="576" y="24" width="424" height="320" fill="url(#dots)"/>
<path stroke="${ink}" stroke-width="1.5" opacity=".7" d="M581 36h14m-7 -7v14M965 36h14m-7 -7v14M581 324h14m-7 -7v14M965 324h14m-7 -7v14"/>
${signature(ink, paper, animate)}
<text x="78" y="280" font-family="monospace" font-size="19" letter-spacing="1.4" fill="${ink}" opacity=".78" xml:space="preserve">${hex}</text>
<g transform="translate(780 184)" fill="none" stroke="${ink}" stroke-linecap="round" stroke-width="1.35">
<g stroke-width="1.5">
${dial()}
</g>
<g class="rotor">
  <rect x="-3.5" y="-170" width="7" height="7" fill="${ink}" stroke="none"/>
  ${knot()}
</g>
</g>
</svg>\n`;
}

const ivory = '#F9F5EA', black = '#10100F';
for (const [mode, bg, fg] of [['light', ivory, black], ['dark', black, ivory]]) {
  // Keep an explicit still image for hosts that isolate SVG media queries.
  for (const animate of [true, false]) {
    const name = animate ? `${mode}-spin.svg` : `${mode}.svg`;
    writeFileSync(new URL(name, import.meta.url), banner(bg, fg, animate));
  }
}
