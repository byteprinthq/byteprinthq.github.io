// ../ext/roost/src/world/pen.ts
const H = 360;
function hash(text) {
	let value = 0x811c9dc5;
	for (const letter of text) value = Math.imul(value ^ letter.charCodeAt(0), 16777619);
	return value >>> 0;
}
function random(seed) {
	let state = seed || 1;
	return () => {
		state = state + 0x6d2b79f5 | 0;
		let t = Math.imul(state ^ state >>> 15, 1 | state);
		t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
		return ((t ^ t >>> 14) >>> 0) / 4294967296;
	};
}
const n = (value) => String(Math.round(value * 10) / 10);
const rect = (x, y, w, h) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z`;
const poly = (...points) => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}z`;
/** Every outline runs clockwise, so those in one path add up instead of cutting holes. */
const disc = (x, y, r, ry = r) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(ry)} 0 1 1 ${n(r * 2)} 0a${n(r)} ${n(ry)} 0 1 1 ${n(-r * 2)} 0z`;
const between = (r, low, high) => low + r() * (high - low);
/** The height of a landscape at every place: slow hills with smaller ones on top. */
function land(r, base, high, rough = .5) {
	const waves = Array.from({ length: 5 }, (_, i) => ({
		f: (i + 1) ** 1.7 * between(r, .7, 1.3) / 190,
		p: r() * 7,
		a: rough ** i
	}));
	const sum = waves.reduce((all, wave) => all + wave.a, 0);
	return (x) => base - high * waves.reduce((all, { f, p, a }) => all + Math.sin(x * f + p) * a, 0) / sum;
}
function hill(w, at, step = 8) {
	let d = `M0 360`;
	for (let x = 0; x <= w + step; x += step) d += `L${n(x)} ${n(at(x))}`;
	return `${d}L${n(w + step)} 360z`;
}
function stairs(w, at, size) {
	let d = `M0 360`;
	for (let x = 0; x < w; x += size) d += `V${n(Math.round(at(x) / size) * size)}h${size}`;
	return `${d}V360z`;
}
/** Peaks: up and down between points that are far apart, broken a little on the way. */
function peaks(r, w, base, high, wide) {
	const points = [];
	const caps = [];
	for (let x = -wide * r(); x < w + wide;) {
		const step = between(r, wide * .7, wide * 1.3);
		const top = base - between(r, high * .5, high);
		const [left, tip, right] = [
			x,
			x + step * between(r, .4, .6),
			x + step
		];
		const low = base - between(r, 0, high * .18);
		points.push([left, low], [tip - step * .17, top + (base - top) * .42], [tip, top], [tip + step * .14, top + (base - top) * .3], [tip + step * .24, top + (base - top) * .52]);
		const s = (base - top) * .2;
		caps.push([
			[tip, top],
			[tip + step * .093, top + s],
			[tip + step * .04, top + s * .72],
			[tip - step * .01, top + s * 1.25],
			[tip - step * .05, top + s * .8],
			[tip - step * .095, top + s * 1.15]
		]);
		x = right;
	}
	return {
		rock: poly([0, 360], ...points, [w + wide, 360]),
		snow: caps.map((cap) => poly(...cap)).join("")
	};
}
const pine = (x, y, s) => `${rect(x - s * .05, y - s * .16, s * .1, s * .2)}${poly([x, y - s], [x + s * .17, y - s * .62], [x + s * .1, y - s * .62], [x + s * .25, y - s * .34], [x + s * .15, y - s * .34], [x + s * .32, y - s * .1], [x - s * .32, y - s * .1], [x - s * .15, y - s * .34], [x - s * .25, y - s * .34], [x - s * .1, y - s * .62], [x - s * .17, y - s * .62])}`;
/** A tower of beams that gets narrow at its top. */
function mast(x, y, h, wide) {
	let d = `M${n(x - wide)} ${n(y)}L${n(x)} ${n(y - h)}L${n(x + wide)} ${n(y)}`;
	const parts = 6;
	for (let i = 0; i < parts; i++) {
		const [a, b] = [i / parts, (i + 1) / parts];
		const side = i % 2 ? 1 : -1;
		d += `M${n(x + side * wide * (1 - a))} ${n(y - h * a)}L${n(x - side * wide * (1 - b))} ${n(y - h * b)}`;
	}
	return d;
}
function stars(r, w, count, low) {
	return Array.from({ length: count }, () => {
		const s = between(r, 1, 2.6);
		return rect(r() * w, r() * low, s, s);
	}).join("");
}
function sun(r, w, square = false) {
	const [x, y, s] = [
		between(r, .58, .82) * w,
		between(r, 74, 120) + (w > 1200 ? 48 : 0),
		between(r, 30, 42)
	];
	const at = (grow) => square ? rect(x - s - grow, y - s - grow, (s + grow) * 2, (s + grow) * 2) : disc(x, y, s + grow);
	return [
		{
			d: at(44),
			ink: "sun",
			see: .1
		},
		{
			d: at(20),
			ink: "sun",
			see: .16
		},
		{
			d: at(0),
			ink: "sun"
		}
	];
}
function clouds(r, w, count, size = 0) {
	return Array.from({ length: count }, () => {
		const [x, y, long] = [
			r() * w,
			between(r, 34, 150),
			between(r, 50, 120)
		];
		if (size) return rect(x, y, Math.round(long / size) * size, size) + rect(x + size * 2, y - size, Math.round(long / size / 2) * size, size);
		const pill = (px, py, l, h) => `M${n(px)} ${n(py)}h${n(l)}a${h / 2} ${h / 2} 0 0 1 0 ${h}h${n(-l)}a${h / 2} ${h / 2} 0 0 1 0 ${-h}z`;
		return pill(x, y, long, 9) + pill(x + long * .25, y - 8, long * .45, 9) + pill(x - long * .12, y + 8, long * .6, 7);
	}).join("");
}
/** A closed outline that runs softly through its points. `tight` 0 is all straight. */
function soft(points, tight = 1) {
	const at = (i) => points[(i + points.length) % points.length];
	let d = `M${n(at(0)[0])} ${n(at(0)[1])}`;
	points.forEach((b, i) => {
		const [a, c, e] = [
			at(i - 1),
			at(i + 1),
			at(i + 2)
		];
		const k = tight / 6;
		d += `C${n(b[0] + (c[0] - a[0]) * k)} ${n(b[1] + (c[1] - a[1]) * k)} ${n(c[0] - (e[0] - b[0]) * k)} ${n(c[1] - (e[1] - b[1]) * k)} ${n(c[0])} ${n(c[1])}`;
	});
	return `${d}z`;
}
/** Puts an outline somewhere: its points are written with the ground at 0 and up as plus. A size below 0 turns it round. */
const place = (points, x, y, s, flip = 1) => {
	const out = points.map(([px, py]) => [x + px * s * flip, y - py * s]);
	return flip < 0 ? out.reverse() : out;
};
/** A box with round corners. */
function pad(x, y, w, h, r = 3) {
	const c = Math.min(r, w / 2, h / 2);
	const turn = (dx, dy) => `a${n(c)} ${n(c)} 0 0 1 ${n(dx)} ${n(dy)}`;
	return `M${n(x + c)} ${n(y)}h${n(w - c * 2)}${turn(c, c)}v${n(h - c * 2)}${turn(-c, c)}h${n(c * 2 - w)}${turn(-c, -c)}v${n(c * 2 - h)}${turn(c, -c)}z`;
}
/** A disc with a hole: two outlines in opposite directions. */
const ring = (x, y, r, inner) => `${disc(x, y, r)}M${n(x - inner)} ${n(y)}a${n(inner)} ${n(inner)} 0 1 0 ${n(inner * 2)} 0a${n(inner)} ${n(inner)} 0 1 0 ${n(-inner * 2)} 0z`;
/** A stroke that is thick at its start and thin at its end, bent by `bend`. */
function reed(x, y, ex, ey, wide, bend = 0) {
	const [dx, dy] = [ex - x, ey - y];
	const l = Math.hypot(dx, dy) || 1;
	const [nx, ny] = [dy / l * wide, -dx / l * wide];
	const [mx, my] = [x + dx / 2 - dy / l * bend, y + dy / 2 + dx / l * bend];
	return `M${n(x + nx / 2)} ${n(y + ny / 2)}Q${n(mx + nx / 3)} ${n(my + ny / 3)} ${n(ex)} ${n(ey)}Q${n(mx - nx / 3)} ${n(my - ny / 3)} ${n(x - nx / 2)} ${n(y - ny / 2)}z`;
}
const bird = (x, y, s) => `M${n(x)} ${n(y)}Q${n(x - s * .4)} ${n(y - s * .62)} ${n(x - s)} ${n(y - s * .34)}Q${n(x - s * .45)} ${n(y - s * .38)} ${n(x)} ${n(y + s * .16)}Q${n(x + s * .45)} ${n(y - s * .38)} ${n(x + s)} ${n(y - s * .34)}Q${n(x + s * .4)} ${n(y - s * .62)} ${n(x)} ${n(y)}z`;
const birds = (r, w, count, low, high, size = 9) => {
	const [x, y] = [w * between(r, .3, .6), between(r, low, high)];
	return Array.from({ length: count }, (_, i) => bird(x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * between(r, 16, 26), y + Math.ceil(i / 2) * between(r, 5, 12), size * between(r, .6, 1.1))).join("");
};
/** Heaped clouds with a flat foot. */
function heaps(r, w, count, low, high, size) {
	const all = Math.max(2, Math.round(count));
	return Array.from({ length: all }, (_, i) => {
		const [x, y, s] = [
			(i + between(r, .1, .9)) / all * w,
			between(r, low, high),
			size * between(r, .6, 1.2)
		];
		return `M${n(x - s * 1.5)} ${n(y)}a${n(s * .42)} ${n(s * .42)} 0 0 1 ${n(s * .36)} ${n(-s * .7)}a${n(s * .7)} ${n(s * .7)} 0 0 1 ${n(s * 1.18)} ${n(-s * .42)}a${n(s * .55)} ${n(s * .55)} 0 0 1 ${n(s * .92)} ${n(s * .42)}a${n(s * .38)} ${n(s * .38)} 0 0 1 ${n(s * .34)} ${n(s * .7)}z`;
	}).join("");
}
/** Long flat banks of mist. */
const mist = (r, w, y, high, count) => Array.from({ length: count }, () => {
	const [long, h] = [between(r, 160, 380), between(r, high * .4, high)];
	return pad(r() * (w + 100) - 150, y + between(r, -high, high), long, h, h / 2);
}).join("");
/** Where the large things of a picture stand. One is always near the middle, because narrow places only show that. */
const heroes = (r, w, many = false) => w < 1300 || !many ? [w * between(r, w < 1300 ? .42 : .44, w < 1300 ? .62 : .57)] : [
	.2,
	.5,
	.82
].map((at) => w * (at + between(r, -.05, .05)));
const steps = (r, w, low, high, start = 0) => {
	const out = [];
	for (let x = start; x < w; x += between(r, low, high)) out.push(x);
	return out;
};
// ../ext/roost/src/world/lands.ts
/** Outlines that are used more than once: the ground is 0, up is plus, about one unit large. */
const longneck = [
	[-1.02, .1],
	[-.8, .27],
	[-.5, .45],
	[-.16, .55],
	[.16, .5],
	[.36, .56],
	[.52, .8],
	[.62, 1.02],
	[.74, 1.09],
	[.9, 1.03],
	[.88, .97],
	[.74, .95],
	[.68, .76],
	[.54, .48],
	[.38, .26],
	[.1, .2],
	[-.2, .2],
	[-.46, .27],
	[-.72, .17]
];
const legs = (x, y, s, flip) => [
	-.36,
	-.2,
	.18,
	.34
].map((at) => poly(...place([
	[at - .05, 0],
	[at - .075, .34],
	[at + .075, .34],
	[at + .05, 0]
], x, y, s, flip))).join("");
/** A crown of leaves: discs that grow into each other. */
const crown = (r, x, y, s) => [
	[
		0,
		-.3,
		.56
	],
	[
		-.5,
		0,
		.42
	],
	[
		.5,
		.02,
		.42
	],
	[
		-.24,
		.12,
		.42
	],
	[
		.26,
		.14,
		.4
	]
].map(([dx, dy, size]) => disc(x + dx * s, y + dy * s, size * s * between(r, .92, 1.1))).join("");
const palm = (r, x, y, s) => {
	const lean = between(r, -.3, .3) * s;
	let d = reed(x, y, x + lean, y - s, s * .09, lean * .4);
	for (const [a, b] of [
		[-.6, .05],
		[-.48, -.2],
		[-.14, -.32],
		[.24, -.3],
		[.52, -.16],
		[.6, .1],
		[-.36, .26],
		[.38, .28]
	]) d += reed(x + lean, y - s, x + lean + a * s, y - s + b * s, s * .09, a * s * .32);
	return d;
};
/** A tree without leaves. Every branch splits, each part thinner. */
function bare(r, x, y, size, angle = -Math.PI / 2, wide = size * .2) {
	const [ex, ey] = [x + Math.cos(angle) * size, y + Math.sin(angle) * size];
	const [nx, ny] = [Math.sin(angle) * wide * .5, -Math.cos(angle) * wide * .5];
	const d = poly([x + nx, y + ny], [ex + nx * .6, ey + ny * .6], [ex - nx * .6, ey - ny * .6], [x - nx, y - ny]);
	if (size < 7) return d;
	return d + bare(r, ex, ey, size * between(r, .6, .78), angle - between(r, .25, .65), wide * .6) + bare(r, ex, ey, size * between(r, .58, .74), angle + between(r, .25, .7), wide * .58);
}
/** A wall with teeth. */
const teeth = (x, y, w, h, s) => {
	const count = Math.max(2, Math.round(w / (s * 2)));
	const step = w / (count * 2 - 1);
	return rect(x, y, w, h) + Array.from({ length: count }, (_, i) => rect(x + i * step * 2, y - s, step, s + 1)).join("");
};
const ripples = (r, w, low, high, every = 34) => Array.from({ length: Math.round(w / every) }, () => pad(r() * w, between(r, low, high), between(r, 14, 62), 2, 1)).join("");
const lands = {
	isle(r, w) {
		const out = [...sun(r, w), {
			d: heaps(r, w, w / 260, 128, 176, 26),
			ink: "sun",
			see: .4,
			move: "drift"
		}];
		const v = w * between(r, .16, .3);
		out.push({
			d: disc(v + 4, 92, 12) + disc(v + 20, 80, 17) + disc(v + 42, 70, 14) + disc(v + 60, 62, 9),
			ink: 10,
			move: "drift"
		}, {
			d: `M${n(v - 170)} 212Q${n(v - 60)} 190 ${n(v - 22)} 112L${n(v - 8)} 117L${n(v + 6)} 112L${n(v + 20)} 116Q${n(v + 62)} 192 ${n(v + 190)} 212z`,
			ink: 20
		}, {
			d: poly([v - 22, 112], [v - 8, 117], [v + 6, 112], [v + 20, 116], [v + 27, 134], [v + 14, 128], [v + 9, 152], [v, 130], [v - 9, 142], [v - 16, 126]),
			ink: "lamp",
			see: .85
		});
		let far = "";
		let green = "";
		for (const x of steps(r, w, 110, 230, between(r, 10, 90))) {
			const [b, h] = [between(r, 18, 44), between(r, 26, 74)];
			far += `M${n(x - b)} 214Q${n(x - b * .7)} ${n(214 - h * .5)} ${n(x - b * .82)} ${n(214 - h)}H${n(x + b * .78)}Q${n(x + b * .62)} ${n(214 - h * .4)} ${n(x + b)} 214z`;
			green += disc(x - b * .45, 214 - h, b * .5, b * .3) + disc(x + b * .2, 214 - h - 2, b * .66, b * .38);
		}
		out.push({
			d: far,
			ink: 34
		}, {
			d: green,
			ink: "life",
			see: .62
		});
		out.push({
			d: rect(0, 212, w, 150),
			ink: "life",
			see: .5
		}, {
			d: rect(0, 212, w, 150),
			ink: 46,
			see: .55
		}, {
			d: ripples(r, w, 218, 282),
			ink: "sun",
			see: .45,
			move: "sway"
		});
		const at = land(r, 268, 9);
		const middle = heroes(r, w, true);
		out.push({
			d: birds(r, w, 5, 66, 104, 13),
			ink: 62,
			move: "fly"
		});
		for (const x of middle) {
			const isle = (px) => 292 - Math.max(0, 1 - ((px - x) / 190) ** 2) * (292 - at(px)) * 1.5;
			let trees = "";
			for (const dx of [
				-140,
				-112,
				104,
				128,
				152
			]) trees += palm(r, x + dx, isle(x + dx) + 3, between(r, 46, 74));
			const flip = r() > .5 ? 1 : -1;
			const [big, small] = [x - 14 * flip, x + 66 * flip];
			out.push({
				d: `${Array.from({ length: 49 }, (_, i) => `${i ? "L" : "M"}${n(x - 192 + i * 8)} ${n(isle(x - 192 + i * 8))}`).join("")}Q${n(x + 110)} 304 ${n(x)} 303Q${n(x - 110)} 304 ${n(x - 192)} 292z`,
				ink: 62
			}, {
				d: trees,
				ink: 70
			}, {
				d: soft(place(longneck, big, isle(big) + 1, 92, flip)) + legs(big, isle(big) + 3, 92, flip),
				ink: 78
			}, {
				d: soft(place(longneck, small, isle(small) + 1, 42, flip)) + legs(small, isle(small) + 3, 42, flip),
				ink: 72
			}, {
				d: `M${n(x - 208)} 291Q${n(x)} 308 ${n(x + 208)} 291Q${n(x)} 316 ${n(x - 208)} 291z`,
				ink: "sun",
				see: .55
			});
		}
		const near = land(r, 330, 10);
		let front = hill(w, near);
		for (const x of steps(r, w, 110, 230, between(r, -10, 40))) if (!middle.some((m) => Math.abs(m - x) < 150)) front += palm(r, x, near(x) + 8, between(r, 104, 158));
		let ferns = "";
		for (const x of steps(r, w, 18, 42)) for (const lean of [
			-1,
			-.5,
			0,
			.5,
			1
		]) ferns += reed(x, 362, x + lean * 30, 360 - between(r, 26, 44) + Math.abs(lean) * 14, 7, lean * 9);
		out.push({
			d: front,
			ink: 92
		}, {
			d: ferns,
			ink: "life",
			see: .8
		});
		return out;
	},
	meadow(r, w) {
		const out = [
			...sun(r, w),
			{
				d: heaps(r, w, w / 240, 104, 150, 40),
				ink: "sun",
				see: .55,
				move: "drift"
			},
			{
				d: heaps(r, w, w / 200, 168, 196, 34),
				ink: "sun",
				see: .35
			}
		];
		out.push({
			d: hill(w, land(r, 206, 24)),
			ink: 18
		});
		const wood = land(r, 230, 14);
		let trees = "";
		for (const x of steps(r, w, 20, 74)) trees += crown(r, x, wood(x) - 8, between(r, 13, 24));
		out.push({
			d: trees,
			ink: "life",
			see: .55
		}, {
			d: hill(w, wood),
			ink: "life",
			see: .62
		});
		const mid = land(r, 268, 16);
		out.push({
			d: hill(w, mid),
			ink: 40
		}, {
			d: hill(w, (x) => mid(x) + 7),
			ink: "life",
			see: .72
		});
		for (const x of heroes(r, w, true)) {
			const [tx, y] = [x - 74, mid(x - 74) + 8];
			out.push({
				d: crown(r, tx, y - 112, 62) + crown(r, tx - 34, y - 84, 34) + crown(r, tx + 40, y - 86, 36),
				ink: "life"
			}, {
				d: crown(r, tx + 14, y - 92, 40) + crown(r, tx - 30, y - 74, 24),
				ink: 52,
				see: .4
			}, {
				d: `M${n(tx - 34)} ${n(y + 4)}Q${n(tx - 15)} ${n(y - 10)} ${n(tx - 15)} ${n(y - 44)}Q${n(tx - 16)} ${n(y - 62)} ${n(tx - 32)} ${n(y - 80)}L${n(tx - 22)} ${n(y - 80)}Q${n(tx - 4)} ${n(y - 62)} ${n(tx)} ${n(y - 62)}Q${n(tx + 6)} ${n(y - 64)} ${n(tx + 24)} ${n(y - 82)}L${n(tx + 32)} ${n(y - 80)}Q${n(tx + 16)} ${n(y - 60)} ${n(tx + 16)} ${n(y - 44)}Q${n(tx + 17)} ${n(y - 10)} ${n(tx + 38)} ${n(y + 4)}z`,
				ink: 74
			}, {
				d: `M${n(tx - 8)} ${n(y + 2)}v-17a8.5 8.5 0 0 1 17 0v17z`,
				ink: 94
			}, {
				d: disc(tx + 1, y - 44, 5.5),
				ink: "lamp",
				move: "blink"
			});
		}
		const near = land(r, 314, 11);
		const top = (x) => near(x) + 2;
		const body = {
			sun: "",
			lamp: "",
			ears: ""
		};
		let eyes = "";
		steps(r, w, 74, 150, between(r, 20, 70)).forEach((x, i) => {
			const s = between(r, 17, 26);
			const y = top(x) + 3;
			const coat = i % 2 ? "sun" : "lamp";
			body[coat] += soft(place([
				[-.86, .12],
				[-.8, .72],
				[-.36, 1.18],
				[.36, 1.18],
				[.8, .72],
				[.86, .12],
				[.4, -.04],
				[-.4, -.04]
			], x, y, s));
			if (i % 3 === 0) body.ears += reed(x, y - s * 1.1, x - s * .5, y - s * 1.75, s * .34, 5) + reed(x, y - s * 1.1, x + s * .55, y - s * 1.65, s * .34, -5);
			else if (i % 3 === 1) body[coat] += soft(place([
				[-.62, .9],
				[-.78, 1.7],
				[-.52, 1.95],
				[-.24, 1.1]
			], x, y, s)) + soft(place([
				[.62, .9],
				[.78, 1.7],
				[.52, 1.95],
				[.24, 1.1]
			], x, y, s));
			else body[coat] += soft(place([
				[.6, .3],
				[1.2, .5],
				[1.3, 1.1],
				[1.02, 1.3],
				[1.04, .86],
				[.66, .7]
			], x, y, s));
			eyes += disc(x - s * .32, y - s * .66, s * .085, s * .13) + disc(x + s * .32, y - s * .66, s * .085, s * .13);
		});
		out.push({
			d: hill(w, near),
			ink: 66
		}, {
			d: body.ears,
			ink: "life",
			move: "bob"
		}, {
			d: body.sun,
			ink: "sun",
			move: "bob"
		}, {
			d: body.lamp,
			ink: "lamp",
			move: "bob"
		}, {
			d: eyes,
			ink: 100,
			move: "bob"
		});
		let blades = "";
		for (const x of steps(r, w, 5, 15)) blades += reed(x, near(x) + 12, x + between(r, -7, 7), near(x) - between(r, 0, 9), 5);
		const heads = {
			sun: "",
			lamp: ""
		};
		let stems = "";
		for (const x of steps(r, w, 12, 46)) {
			const [y, h, s] = [
				between(r, 338, 362),
				between(r, 13, 26),
				between(r, 2.4, 4.2)
			];
			stems += reed(x, y, x + 2, y - h, 2.4, 3);
			heads[r() > .5 ? "sun" : "lamp"] += [
				0,
				1,
				2,
				3,
				4
			].map((i) => disc(x + 2 + Math.cos(i * 1.257) * s, y - h + Math.sin(i * 1.257) * s, s * .74)).join("");
		}
		out.push({
			d: blades,
			ink: "life",
			see: .9
		}, {
			d: hill(w, (x) => near(x) + 9),
			ink: 80
		}, {
			d: stems,
			ink: "life"
		}, {
			d: heads.sun,
			ink: "sun",
			see: .9
		}, {
			d: heads.lamp,
			ink: "lamp",
			see: .9
		});
		return out;
	},
	skyland(r, w) {
		const out = [...sun(r, w), {
			d: heaps(r, w, w / 230, 214, 262, 52),
			ink: "sun",
			see: .35,
			move: "drift"
		}];
		const rock = (x, y, b, deep) => {
			const under = [[x - b, y]];
			for (const [at, down] of [
				[-.78, .3],
				[-.56, .34],
				[-.42, .68],
				[-.2, .62],
				[-.02, 1],
				[.16, .66],
				[.4, .72],
				[.56, .36],
				[.8, .28]
			]) under.push([x + at * b, y + deep * down * between(r, .86, 1.12)]);
			return poly(...under, [x + b, y]);
		};
		const lawn = (x, y, b, high) => `M${n(x - b * 1.03)} ${n(y + 2)}Q${n(x - b * .6)} ${n(y - high)} ${n(x)} ${n(y - high * .8)}T${n(x + b * 1.03)} ${n(y + 2)}q${n(-b * .1)} ${n(high * .7)} ${n(-b * .26)} ${n(high * .2)}t${n(-b * .4)} ${n(high * .36)}t${n(-b * .5)} ${n(-high * .1)}t${n(-b * .46)} ${n(high * .2)}T${n(x - b * 1.03)} ${n(y + 2)}z`;
		for (const [ink, low, high, size, gap] of [[
			16,
			92,
			150,
			34,
			150
		], [
			30,
			128,
			190,
			52,
			230
		]]) {
			let rocks = "";
			let lawns = "";
			for (const x of steps(r, w, gap * .7, gap * 1.4, between(r, -10, gap * .6))) {
				const [y, b] = [between(r, low, high), size * between(r, .7, 1.3)];
				rocks += rock(x, y, b, b * 1.05);
				lawns += lawn(x, y, b, b * .22) + crown(r, x + b * .3, y - b * .42, b * .26);
			}
			out.push({
				d: rocks,
				ink,
				move: "bob"
			}, {
				d: lawns,
				ink: "life",
				see: ink / 60 + .12,
				move: "bob"
			});
		}
		out.push({
			d: birds(r, w, 5, 60, 96, 8),
			ink: 60,
			move: "fly"
		});
		for (const x of heroes(r, w)) {
			const [y, b] = [between(r, 196, 212), between(r, 124, 142)];
			const t = x + b * .34;
			out.push({
				d: poly([x - b * .58, y], [x - b * .42, y], [x - b * .44, 360], [x - b * .6, 360]),
				ink: "sun",
				see: .55
			}, {
				d: rock(x, y, b, 124),
				ink: 58
			}, {
				d: poly([x + b * .1, y], [x + b, y], [x + b * .8, y + 36], [x + b * .56, y + 42], [x + b * .4, y + 84], [x + b * .16, y + 78], [x + b * .24, y + 30]),
				ink: 76,
				see: .55
			}, {
				d: poly([t - 17, y + 2], [t - 13, y - 86], [t + 13, y - 86], [t + 17, y + 2]) + rect(t - 19, y - 96, 38, 12) + rect(t + 14, y - 34, 30, 36),
				ink: 82
			}, {
				d: poly([t - 24, y - 95], [t, y - 146], [t + 24, y - 95]) + poly([t + 8, y - 32], [t + 30, y - 54], [t + 52, y - 32]),
				ink: 96
			}, {
				d: pad(t - 4, y - 76, 8, 14, 4) + pad(t - 4, y - 46, 8, 12, 4) + pad(t + 25, y - 22, 9, 10, 2),
				ink: "lamp"
			}, {
				d: reed(x - b * .5, y, x - b * .52, y - 50, 9) + reed(x - b * .18, y, x - b * .16, y - 34, 7),
				ink: 80
			}, {
				d: lawn(x, y, b, 15) + crown(r, x - b * .52, y - 62, 34) + crown(r, x - b * .16, y - 40, 21),
				ink: "life"
			});
		}
		let stones = "";
		let tops = "";
		for (const x of steps(r, w, 84, 130, between(r, 0, 60))) {
			const [y, b] = [between(r, 272, 312), between(r, 16, 30)];
			stones += rock(x, y, b, b);
			tops += lawn(x, y, b, 6);
		}
		out.push({
			d: stones,
			ink: 70,
			move: "bob"
		}, {
			d: tops,
			ink: "life",
			see: .9,
			move: "bob"
		}, {
			d: heaps(r, w, w / 130, 352, 374, 40),
			ink: "sun",
			see: .5,
			move: "drift"
		});
		const near = land(r, 350, 8);
		let grass = hill(w, near);
		for (const x of steps(r, w, 8, 22)) grass += reed(x, near(x) + 6, x + between(r, -9, 9), near(x) - between(r, 6, 22), 5);
		out.push({
			d: grass,
			ink: 92
		});
		return out;
	},
	keep(r, w) {
		const out = [...sun(r, w), {
			d: clouds(r, w, w / 170),
			ink: "sun",
			see: .4,
			move: "drift"
		}];
		const range = peaks(r, w, 226, 92, 200);
		out.push({
			d: range.rock,
			ink: 14
		}, {
			d: range.snow,
			ink: "sun",
			see: .4
		}, {
			d: hill(w, land(r, 232, 16)),
			ink: 26
		});
		const at = land(r, 268, 12);
		for (const x of heroes(r, w)) {
			const g = at(x) + 14;
			const tower = (tx, b, h) => ({
				body: rect(tx - b, g - h, b * 2, h + 20) + teeth(tx - b * 1.22, g - h - 8, b * 2.44, 12, 6),
				roof: poly([tx - b * 1.1, g - h - 13], [tx, g - h - 13 - b * 2.5], [tx + b * 1.1, g - h - 13])
			});
			const back = [tower(x - 34, 17, 134), tower(x + 40, 14, 112)];
			const front = [tower(x - 112, 18, 82), tower(x + 116, 18, 82)];
			const slit = (px, up) => pad(px - 2.5, g - up, 5, 13, 2.5);
			const flag = (px, up, long) => `M${n(px)} ${n(g - up)}q${n(long * .3)} -5 ${n(long * .55)} 0t${n(long * .45)} -1l${n(-long * .22)} 6l${n(long * .2)} 6q${n(-long * .3)} 4 ${n(-long * .5)} 0t${n(-long * .48)} 1z`;
			out.push({
				d: poly([x - 190, 300], [x - 138, g - 4], [x + 144, g - 4], [x + 196, 300]),
				ink: 44
			}, {
				d: back.map((one) => one.body).join("") + teeth(x - 22, g - 92, 62, 100, 7),
				ink: 46
			}, {
				d: back.map((one) => one.roof).join(""),
				ink: 62
			}, {
				d: rect(x - 34.8, g - 214, 1.8, 26) + rect(x + 39.2, g - 180, 1.8, 20),
				ink: 62
			}, {
				d: flag(x - 33, 213, 30) + flag(x + 41, 179, 24),
				ink: "life",
				move: "sway"
			}, {
				d: teeth(x - 112, g - 52, 228, 70, 8) + front.map((one) => one.body).join("") + teeth(x - 32, g - 70, 64, 90, 8),
				ink: 58
			}, {
				d: front.map((one) => one.roof).join(""),
				ink: 76
			}, {
				d: `M${n(x - 14)} ${n(g + 8)}v-28a14 14 0 0 1 28 0v28z`,
				ink: 88
			}, {
				d: `M${n(x - 27)} ${n(g - 56)}h9v32l-4.5 -5l-4.5 5zM${n(x + 18)} ${n(g - 56)}h9v32l-4.5 -5l-4.5 5z`,
				ink: "life"
			}, {
				d: slit(x - 34, 118) + slit(x - 34, 92) + slit(x + 40, 96) + slit(x - 112, 66) + slit(x + 116, 66) + slit(x - 2, 78) + slit(x + 14, 78),
				ink: "lamp"
			});
		}
		let village = "";
		let windows = "";
		for (const x of steps(r, w, 34, 86, between(r, 0, 30))) {
			const [y, b] = [at(x) + between(r, 12, 20), between(r, 9, 14)];
			village += rect(x - b, y - b, b * 2, b + 14) + poly([x - b * 1.3, y - b], [x, y - b * 2.2], [x + b * 1.3, y - b]);
			if (r() > .3) windows += pad(x - 2, y - b * .7, 4, 5, 1);
		}
		out.push({
			d: hill(w, (x) => at(x) + 16),
			ink: 66
		}, {
			d: village,
			ink: 74
		}, {
			d: windows,
			ink: "lamp"
		});
		const near = land(r, 322, 9);
		let tents = "";
		let folds = "";
		let poles = "";
		let pennants = "";
		for (const x of steps(r, w, 96, 170, between(r, 14, 60))) {
			const [y, s] = [near(x) + 8, between(r, 26, 38)];
			tents += `M${n(x - s)} ${n(y)}Q${n(x - s * .25)} ${n(y - s * .5)} ${n(x)} ${n(y - s * 1.35)}Q${n(x + s * .25)} ${n(y - s * .5)} ${n(x + s)} ${n(y)}z`;
			folds += `M${n(x - s * .16)} ${n(y)}Q${n(x - s * .02)} ${n(y - s * .4)} ${n(x)} ${n(y - s * .95)}Q${n(x + s * .1)} ${n(y - s * .4)} ${n(x + s * .24)} ${n(y)}z`;
			poles += rect(x - .9, y - s * 1.35 - 16, 1.8, 18);
			pennants += poly([x + 1, y - s * 1.35 - 16], [x + 17, y - s * 1.35 - 11], [x + 1, y - s * 1.35 - 6]);
		}
		const spears = steps(r, w, 7, 26);
		out.push({
			d: tents,
			ink: "life",
			see: .8
		}, {
			d: folds,
			ink: 96
		}, {
			d: poles,
			ink: 90
		}, {
			d: pennants,
			ink: "lamp",
			see: .9,
			move: "sway"
		}, {
			d: hill(w, near),
			ink: 88
		});
		out.push({
			d: hill(w, (x) => near(x) + 22) + spears.map((x) => reed(x, 360, x + 6, near(x) - between(r, 4, 22), 3.4)).join(""),
			ink: 98
		});
		return out;
	},
	farm(r, w) {
		const out = [
			...sun(r, w),
			{
				d: clouds(r, w, w / 150),
				ink: "sun",
				see: .5,
				move: "drift"
			},
			{
				d: hill(w, land(r, 192, 20)),
				ink: 14
			}
		];
		const wood = land(r, 212, 10);
		let trees = hill(w, wood);
		for (const x of steps(r, w, 11, 34)) trees += disc(x, wood(x) - 2, between(r, 7, 14));
		out.push({
			d: trees,
			ink: 34
		});
		const field = land(r, 236, 7);
		out.push({
			d: hill(w, field),
			ink: "life",
			see: .7
		});
		const far = w * between(r, .4, .6);
		let rows = "";
		for (let i = -14 - Math.round(w / 90); i < 15 + Math.round(w / 90); i++) rows += poly([far + i * 9, 246], [far + i * 9 + 3.4, 246], [far + i * 66 + 26, 360], [far + i * 66, 360]);
		out.push({
			d: rows,
			ink: 62,
			see: .45
		});
		for (const x of heroes(r, w)) {
			const [bx, y] = [x + 34, 262];
			const [wx, wy] = [x - 62, 158];
			const blades = Array.from({ length: 10 }, (_, i) => {
				const [a, b] = [i / 10 * Math.PI * 2, i / 10 * Math.PI * 2 + .34];
				return poly([wx + Math.cos(a) * 5, wy + Math.sin(a) * 5], [wx + Math.cos(a) * 25, wy + Math.sin(a) * 25], [wx + Math.cos(b) * 25, wy + Math.sin(b) * 25]);
			}).join("");
			out.push({
				d: [0, 27].map((dx) => `M${n(bx + 62 + dx)} ${y}v${-72 + dx * .6}a12 12 0 0 1 24 0v${72 - dx * .6}z`).join(""),
				ink: 56
			}, {
				d: [0, 27].map((dx) => [20, 38].map((up) => rect(bx + 62 + dx, y - up, 24, 1.6)).join("")).join(""),
				ink: 78
			}, {
				d: poly([bx - 40, y], [bx - 40, y - 42], [bx - 28, y - 64], [bx + 4, y - 80], [bx + 36, y - 64], [bx + 48, y - 42], [bx + 48, y]),
				ink: "lamp",
				see: .22
			}, {
				d: poly([bx - 40, y], [bx - 40, y - 42], [bx - 28, y - 64], [bx + 4, y - 80], [bx + 36, y - 64], [bx + 48, y - 42], [bx + 48, y]),
				ink: 72
			}, {
				d: poly([bx - 46, y - 40], [bx - 32, y - 67], [bx + 4, y - 86], [bx + 40, y - 67], [bx + 54, y - 40], [bx + 48, y - 40], [bx + 35, y - 62], [bx + 4, y - 78], [bx - 27, y - 62], [bx - 40, y - 40]),
				ink: 92
			}, {
				d: pad(bx - 5, y - 64, 18, 13, 2),
				ink: "lamp"
			}, {
				d: rect(bx - 16, y - 36, 40, 36),
				ink: 90
			}, {
				d: rect(bx - 13, y - 33, 16, 33) + rect(bx + 5, y - 33, 16, 33),
				ink: "sun",
				see: .42
			}, {
				d: `M${n(wx - 13)} ${y}L${wx} ${wy}L${n(wx + 13)} ${y}M${n(wx - 9)} ${y - 32}L${n(wx + 6)} ${y - 58}M${n(wx + 9)} ${y - 32}L${n(wx - 6)} ${y - 58}M${n(wx - 9)} ${y - 32}h18`,
				ink: 78,
				line: 2
			}, {
				d: blades,
				ink: 84,
				move: "turn"
			}, {
				d: poly([wx + 2, wy - 2], [wx + 34, wy - 9], [wx + 40, wy], [wx + 34, wy + 9], [wx + 2, wy + 2]),
				ink: 84
			}, {
				d: hill(w, (px) => Math.abs(px - x) < 190 ? 262 + ((px - x) / 190) ** 2 * 16 : 360, 6),
				ink: 48,
				see: .35
			});
		}
		let bales = "";
		let turns = "";
		for (const x of steps(r, w, 120, 250, between(r, 10, 80))) {
			const [y, s] = [between(r, 284, 298), between(r, 14, 19)];
			bales += pad(x - s * .1, y - s, s * 2, s * 2, s * .9) + disc(x, y, s);
			turns += ring(x, y, s * .72, s * .56) + ring(x, y, s * .36, s * .2);
		}
		out.push({
			d: bales,
			ink: "sun",
			see: .8
		}, {
			d: turns,
			ink: 74,
			see: .7
		});
		let stalks = "";
		let ears = "";
		for (const x of steps(r, w, 6, 13, -4)) {
			const [h, lean] = [between(r, 20, 42), between(r, -7, 9)];
			stalks += reed(x, 362, x + lean, 360 - h, 3.6, 3) + reed(x, 360 - h * .4, x + lean + 12, 360 - h * .62, 3, -4);
			for (const k of [
				0,
				1,
				2
			]) ears += disc(x + lean - 1.6, 360 - h - k * 4.4, 1.7, 2.9) + disc(x + lean + 1.8, 360 - h - 2.2 - k * 4.4, 1.7, 2.9);
		}
		out.push({
			d: rect(0, 346, w, 14) + stalks,
			ink: 86
		}, {
			d: ears,
			ink: "sun",
			see: .9,
			move: "sway"
		});
		return out;
	},
	route(r, w) {
		const out = [...sun(r, w), {
			d: clouds(r, w, w / 140),
			ink: "sun",
			see: .35,
			move: "drift"
		}];
		out.push({
			d: peaks(r, w, 224, 104, 220).rock,
			ink: 16
		}, {
			d: peaks(r, w, 236, 66, 160).rock,
			ink: 28
		});
		let arches = rect(0, 190, w, 9);
		for (let x = between(r, -70, 0); x < w; x += 74) arches += `M${n(x)} 199h74v3a31 34 0 0 0 -31 34v124h-12v-124a31 34 0 0 0 -31 -34z`;
		out.push({
			d: arches,
			ink: 42
		}, {
			d: Array.from({ length: Math.ceil(w / 24) }, (_, i) => rect(i * 24, 183, 1.6, 8)).join("") + rect(0, 183, w, 1.6),
			ink: 42
		});
		const wood = land(r, 262, 16);
		let trees = hill(w, wood);
		for (const x of steps(r, w, 9, 24)) trees += pine(x, wood(x) + 5, between(r, 26, 50));
		out.push({
			d: trees,
			ink: 62
		});
		out.push({
			d: rect(0, 290, w, 70),
			ink: 84
		}, {
			d: rect(0, 284, w, 3) + steps(r, w, 30, 30, 8).map((x) => rect(x, 284, 3, 10)).join(""),
			ink: "sun",
			see: .5
		}, {
			d: rect(0, 294, w, 1.8),
			ink: "sun",
			see: .55
		});
		out.push({
			d: Array.from({ length: Math.ceil(w / 62) }, (_, i) => rect(i * 62 + 12, 330, 34, 3.4)).join(""),
			ink: "sun",
			see: .7
		});
		const posts = steps(r, w, 168, 168, between(r, 20, 120));
		out.push({
			d: posts.map((x) => `M${n(x)} 290V206q0 -12 14 -12h16`).join(""),
			ink: 78,
			line: 2.6
		}, {
			d: posts.map((x) => pad(x + 24, 191, 20, 6, 3)).join(""),
			ink: "lamp"
		});
		const truck = (x, y, s, flip) => {
			const box = (a, b, wide, high, round = 2) => pad(flip > 0 ? x + a * s : x - (a + wide) * s, y - (b + high) * s, wide * s, high * s, round);
			const dots = (list, size) => list.map((a) => disc(x + a * s * flip, y - 6 * s, size * s)).join("");
			const cab = poly(...place([
				[106, 9],
				[106, 55],
				[112, 60],
				[126, 60],
				[133, 36],
				[142, 32],
				[143, 9]
			], x, y, s, flip));
			return [
				{
					d: box(0, 13, 101, 50, 3),
					ink: "sun",
					move: "ride"
				},
				{
					d: box(0, 26, 101, 9, 0),
					ink: "life",
					move: "ride"
				},
				{
					d: cab,
					ink: "life",
					move: "ride"
				},
				{
					d: poly(...place([
						[116, 38],
						[116, 54],
						[124, 54],
						[129, 38]
					], x, y, s, flip)) + box(0, 8, 140, 6, 1) + dots([
						14,
						28,
						88,
						112,
						132
					], 7),
					ink: 100,
					move: "ride"
				},
				{
					d: dots([
						14,
						28,
						88,
						112,
						132
					], 3),
					ink: 40,
					move: "ride"
				},
				{
					d: box(140, 13, 5, 6, 2) + box(102, 58, 3, 3, 1),
					ink: "lamp",
					move: "ride"
				}
			];
		};
		for (const x of heroes(r, w)) out.push(...truck(x - 74, 324, 1.05, 1));
		const near = land(r, 352, 5);
		let edge = hill(w, near);
		for (const x of steps(r, w, 9, 26)) edge += reed(x, near(x) + 6, x + between(r, -10, 10), near(x) - between(r, 4, 15), 4.4);
		out.push({
			d: edge,
			ink: 97
		});
		return out;
	},
	outpost(r, w) {
		const out = [...sun(r, w), {
			d: mist(r, w, 128, 12, Math.round(w / 180)),
			ink: "sun",
			see: .22,
			move: "drift"
		}];
		out.push({
			d: peaks(r, w, 224, 74, 250).rock,
			ink: 16
		}, {
			d: hill(w, land(r, 222, 14, .4)),
			ink: 26
		});
		let town = "";
		let holes = "";
		for (let x = between(r, -20, 0); x < w;) {
			const [b, h] = [between(r, 34, 78), between(r, 28, 74)];
			const y = 250 - h;
			town += rect(x, y, b, h + 20) + rect(x - 2, y - 3, b + 4, 5);
			const kind = r();
			if (kind > .66) town += pad(x + b * .2, y - 15, 17, 13, 3) + rect(x + b * .2 + 2, y - 4, 2, 4) + rect(x + b * .2 + 13, y - 4, 2, 4);
			else if (kind > .36) town += rect(x + b * .6, y - 26, 1.8, 26) + `M${n(x + b * .6 - 8)} ${n(y - 33)}a10 10 0 0 0 15 11z`;
			for (let wx = x + 8; wx < x + b - 10; wx += 15) if (r() > .4) holes += pad(wx, y + 10, 6, 10, 1);
			x += b + (r() > .6 ? between(r, 6, 26) : 0);
		}
		out.push({
			d: town,
			ink: 40
		}, {
			d: holes,
			ink: 74,
			see: .7
		});
		for (const [i, x] of heroes(r, w).entries()) {
			const [hx, hy, s] = [
				x - 118,
				92 + i % 2 * 26,
				1
			];
			out.push({
				d: soft(place([
					[34, 0],
					[30, 11],
					[12, 17],
					[-10, 15],
					[-22, 8],
					[-70, 10],
					[-78, 20],
					[-83, 20],
					[-80, 3],
					[-24, -3],
					[-8, -11],
					[20, -11]
				], hx, hy, s), .7) + rect(hx + 1, hy - 23, 3, 8) + pad(hx - 58, hy - 25, 122, 2.6, 1.3) + `M${n(hx - 12)} ${n(hy + 19)}h40v2.4h-40z` + rect(hx - 4, hy + 9, 2, 11) + rect(hx + 17, hy + 9, 2, 11),
				ink: 66,
				move: "fly"
			}, {
				d: poly(...place([
					[31, 1],
					[27, 9],
					[15, 13],
					[15, 1]
				], hx, hy, s)),
				ink: "lamp",
				see: .8,
				move: "fly"
			}, {
				d: poly([x + 56, 156], [x - 40, 268], [x + 28, 268]),
				ink: "lamp",
				see: .12,
				move: "sway"
			});
			const t = x + 74;
			out.push({
				d: `M${n(t - 25)} 280L${n(t - 17)} 172M${n(t + 25)} 280L${n(t + 17)} 172M${n(t - 23)} 252L${n(t + 20)} 214M${n(t + 23)} 252L${n(t - 20)} 214M${n(t - 20)} 214h40M${n(t - 23)} 252h46`,
				ink: 72,
				line: 3
			}, {
				d: rect(t - 27, 160, 54, 14) + rect(t - 22, 138, 4, 24) + rect(t + 18, 138, 4, 24) + poly([t - 32, 140], [t - 22, 126], [t + 22, 126], [t + 32, 140]) + rect(t + 6, 108, 1.8, 20),
				ink: 80
			}, {
				d: disc(t - 20, 154, 5) + disc(t + 7, 107, 2.4),
				ink: "lamp",
				move: "blink"
			});
		}
		const base = 300;
		let wall = "";
		let marks = "";
		for (let x = -10; x < w; x += 44) {
			const h = r() > .86 ? 16 : 46;
			wall += poly([x, 308], [x + 1, base - h], [x + 42, base - h], [x + 43, 308]);
			if (h > 20 && r() > .76) marks += [
				0,
				11,
				22
			].map((dx) => poly([x + 6 + dx, 288], [x + 12 + dx, 276], [x + 17 + dx, 276], [x + 11 + dx, 288])).join("");
		}
		out.push({
			d: wall,
			ink: 62
		}, {
			d: marks,
			ink: "life",
			see: .9
		});
		let crates = "";
		let slats = "";
		let cloth = "";
		for (const x of steps(r, w, 130, 250, between(r, 0, 70))) {
			const s = between(r, 22, 28);
			for (const [dx, dy] of [
				[0, 0],
				[1.08, 0],
				[.5, 1.04]
			]) {
				crates += pad(x + dx * s, 326 - (dy + 1) * s, s, s, 2);
				slats += rect(x + dx * s + 3, 326 - (dy + 1) * s + s * .3, s - 6, 1.8) + rect(x + dx * s + 3, 326 - (dy + 1) * s + s * .62, s - 6, 1.8);
			}
			if (r() > .45) cloth += `M${n(x + s * 2.6)} 326L${n(x + s * 2.9)} 288Q${n(x + s * 3.9)} 276 ${n(x + s * 4.8)} 290L${n(x + s * 5.1)} 326z`;
		}
		out.push({
			d: crates,
			ink: 82
		}, {
			d: slats,
			ink: 56
		}, {
			d: cloth,
			ink: "life",
			see: .75
		});
		const near = land(r, 326, 5, .3);
		let bags = "";
		let seams = "";
		for (let row = 0; row < 3; row++) for (let x = -20 + row % 2 * 13; x < w; x += 26) {
			const y = near(x) + row * 12;
			bags += pad(x, y, 25, 11.4, 5.4);
			seams += rect(x + 5, y + 5.2, 14, 1.2);
		}
		out.push({
			d: hill(w, (x) => near(x) + 6),
			ink: 98
		}, {
			d: bags,
			ink: 88
		}, {
			d: seams,
			ink: 72,
			see: .7
		});
		return out;
	},
	deadtown(r, w) {
		const out = [...sun(r, w), {
			d: mist(r, w, 110, 16, Math.round(w / 150)),
			ink: 14,
			see: .7,
			move: "drift"
		}];
		let far = rect(0, 226, w, 360);
		for (let x = -10; x < w;) {
			const [b, h] = [between(r, 26, 54), between(r, 26, 92)];
			const cut = between(r, 4, 16);
			far += poly([x, 230], [x, 226 - h], [x + b * .3, 226 - h + (r() > .5 ? cut : 0)], [x + b * .46, 226 - h + cut * .4], [x + b * .7, 226 - h + (r() > .6 ? cut * 1.5 : 0)], [x + b, 226 - h + cut * .6], [x + b, 230]);
			x += b + between(r, 0, 16);
		}
		out.push({
			d: far,
			ink: 22
		}, {
			d: mist(r, w, 206, 18, Math.round(w / 110)),
			ink: 8,
			see: .55,
			move: "drift"
		});
		for (const x of heroes(r, w)) {
			const t = x + 96;
			out.push({
				d: `M${n(t - 21)} 262L${n(t - 13)} 146M${n(t + 21)} 262L${n(t + 13)} 146M${n(t)} 262V146M${n(t - 18)} 222L${n(t + 15)} 184M${n(t + 18)} 222L${n(t - 15)} 184`,
				ink: 46,
				line: 2.6
			}, {
				d: pad(t - 27, 98, 54, 46, 5) + poly([t - 30, 100], [t, 78], [t + 30, 100]) + rect(t - 30, 142, 60, 4),
				ink: 46
			}, {
				d: `M${n(t - 27)} 116h54v9h-54z`,
				ink: "life",
				see: .55
			});
		}
		let walls = "";
		let roofs = "";
		let dark = "";
		let boards = "";
		let lit = "";
		for (let x = between(r, -50, 0), i = 0; x < w; i++) {
			const [b, h] = [between(r, 76, 104), between(r, 44, 66)];
			const y = 284 - h;
			const lean = between(r, -4, 4);
			walls += poly([x, 300], [x + lean, y], [x + b + lean, y], [x + b, 300]) + rect(x + b * .72, y - 44, 11, 40);
			roofs += r() > .35 ? poly([x - 9 + lean, y + 3], [x + b * .5 + lean, y - 38], [x + b + 9 + lean, y + 3]) : poly([x - 9 + lean, y + 3], [x + b * .36 + lean, y - 28], [x + b * .44 + lean, y - 14], [x + b * .54 + lean, y - 21], [x + b * .6 + lean, y - 6], [x + b * .7 + lean, y - 23], [x + b + 9 + lean, y + 3]);
			for (const at of [.16, .66]) {
				const wx = x + b * at + lean;
				if (i % 3 === 1 && at === .66) lit += rect(wx, y + 14, 15, 17);
				else dark += rect(wx, y + 14, 15, 17);
				if (r() > .4) boards += poly([wx - 4, y + 17], [wx + 18, y + 22], [wx + 18, y + 26], [wx - 4, y + 21]) + poly([wx - 3, y + 29], [wx + 19, y + 24], [wx + 19, y + 28], [wx - 3, y + 33]);
			}
			dark += poly([x + b * .42, 300], [x + b * .42, y + 20], [x + b * .57, y + 20], [x + b * .57, 300]);
			x += b + between(r, 14, 46);
		}
		out.push({
			d: walls,
			ink: 56
		}, {
			d: roofs,
			ink: 70
		}, {
			d: dark,
			ink: 88
		}, {
			d: lit,
			ink: "lamp",
			move: "blink"
		}, {
			d: boards,
			ink: 68
		});
		const poles = steps(r, w, 128, 190, between(r, 10, 70)).map((x) => ({
			x,
			top: between(r, 158, 176),
			lean: between(r, -9, 9)
		}));
		out.push({
			d: poles.map(({ x, top, lean }) => poly([x - 3, 312], [x + lean - 2, top], [x + lean + 2, top], [x + 3, 312]) + poly([x + lean - 18, top + 1], [x + lean + 18, top - 1 + lean * .4], [x + lean + 18, top + 3 + lean * .4], [x + lean - 18, top + 5])).join(""),
			ink: 78
		}, {
			d: poles.slice(1).map(({ x, top, lean }, i) => [-16, 16].map((dx) => `M${n(poles[i].x + poles[i].lean + dx)} ${n(poles[i].top + 1)}Q${n((x + poles[i].x) / 2)} ${n(Math.max(top, poles[i].top) + between(r, 26, 54))} ${n(x + lean + dx)} ${n(top + 1)}`).join("")).join(""),
			ink: 78,
			line: 1.3
		});
		out.push({
			d: rect(0, 298, w, 64),
			ink: 76
		}, {
			d: mist(r, w, 290, 13, Math.round(w / 90)),
			ink: 20,
			see: .4,
			move: "drift"
		});
		const walker = (x, y, s, f) => soft(place([
			[-.1, .96],
			[.04, 1.04],
			[.14, .96],
			[.1, .84],
			[.15, .78],
			[.44, .7],
			[.45, .65],
			[.15, .68],
			[.13, .44],
			[.24, .2],
			[.24, 0],
			[.13, 0],
			[.12, .18],
			[0, .38],
			[-.12, .18],
			[-.26, .02],
			[-.33, .07],
			[-.2, .24],
			[-.13, .46],
			[-.2, .7],
			[-.09, .82]
		], x, y, s, f), .7);
		let crowd = "";
		for (const x of steps(r, w, 46, 130, between(r, 10, 50))) crowd += walker(x, between(r, 316, 328), between(r, 44, 58), r() > .3 ? 1 : -1);
		out.push({
			d: crowd,
			ink: 94,
			move: "sway"
		});
		let fence = "";
		for (let x = -4; x < w; x += 17) if (r() > .16) {
			const [h, lean] = [between(r, 20, 34), between(r, -3, 3)];
			fence += poly([x, 360], [x + lean, 360 - h], [x + 6 + lean, 360 - h - 6], [x + 12 + lean, 360 - h], [x + 12, 360]);
		}
		out.push({
			d: rect(0, 346, w, 4) + fence,
			ink: 100
		});
		return out;
	},
	haunt(r, w) {
		const out = [{
			d: stars(r, w, w / 16, 150),
			ink: "sun",
			see: .5
		}];
		const spots = heroes(r, w);
		const m = spots[Math.floor(spots.length / 2)];
		out.push({
			d: disc(m + 26, 142, 150),
			ink: "sun",
			see: .07
		}, {
			d: disc(m + 26, 142, 112),
			ink: "sun",
			see: .1
		}, {
			d: disc(m + 26, 142, 82),
			ink: "sun",
			see: .9
		}, {
			d: disc(m + 2, 118, 13, 11) + disc(m + 58, 158, 17, 14) + disc(m + 44, 104, 7, 6) + disc(m + 8, 176, 9, 7),
			ink: 26,
			see: .22
		});
		out.push({
			d: mist(r, w, 120, 11, Math.round(w / 170)),
			ink: 24,
			see: .7,
			move: "drift"
		}, {
			d: hill(w, land(r, 236, 26)),
			ink: 26
		});
		const wood = land(r, 262, 12);
		let far = hill(w, wood);
		for (const x of steps(r, w, 12, 34)) far += bare(r, x, wood(x) + 4, between(r, 13, 22));
		out.push({
			d: far,
			ink: 44
		}, {
			d: mist(r, w, 258, 16, Math.round(w / 90)),
			ink: "life",
			see: .28,
			move: "drift"
		});
		for (const x of spots) {
			const g = 214;
			const slope = (dx) => Math.abs(dx) < 74 ? g : g + (Math.abs(dx) - 74) ** 1.35 * .42;
			out.push({
				d: Array.from({ length: 53 }, (_, i) => `${i ? "L" : "M"}${n(x - 208 + i * 8)} ${n(slope(i * 8 - 208) + i % 3)}`).join("") + `V360H${n(x - 208)}z`,
				ink: 74
			}, {
				d: poly([x - 58, 218], [x - 54, 168], [x + 26, 166], [x + 30, 218]) + poly([x + 22, 218], [x + 26, 122], [x + 54, 124], [x + 54, 218]) + poly([x - 24, 170], [x - 22, 140], [x + 8, 139], [x + 8, 170]) + poly([x - 46, 154], [x - 45, 122], [x - 36, 122], [x - 35, 154]),
				ink: 86
			}, {
				d: `M${n(x - 66)} 172Q${n(x - 44)} 162 ${n(x - 38)} 136Q${n(x - 30)} 160 ${n(x + 30)} 168zM${n(x - 30)} 144Q${n(x - 12)} 132 ${n(x - 7)} 102Q${n(x)} 132 ${n(x + 16)} 143zM${n(x + 18)} 127Q${n(x + 35)} 110 ${n(x + 42)} 62Q${n(x + 46)} 110 ${n(x + 62)} 129z`,
				ink: 98
			}, {
				d: pad(x + 34, 140, 11, 18, 5.5) + pad(x - 12, 150, 9, 13, 4.5),
				ink: "lamp",
				move: "blink"
			}, {
				d: pad(x - 46, 182, 9, 16, 4.5) + pad(x - 28, 182, 9, 16, 4.5) + pad(x + 35, 174, 9, 15, 4.5) + `M${n(x - 4)} 217v-24a8 8 0 0 1 16 0v24z`,
				ink: "lamp",
				see: .75
			});
			out.push({
				d: [
					[-86, 78],
					[-60, 62],
					[-104, 98],
					[92, 70],
					[116, 92]
				].map(([dx, y]) => bird(x + dx, y, between(r, 7, 12))).join(""),
				ink: 92,
				move: "fly"
			});
		}
		const near = land(r, 320, 12);
		let slabs = "";
		for (const x of steps(r, w, 48, 120, between(r, 0, 50))) {
			const [b, h, lean, y] = [
				between(r, 8, 12),
				between(r, 20, 32),
				between(r, -5, 5),
				near(x) + 8
			];
			slabs += `M${n(x - b)} ${n(y)}L${n(x - b + lean)} ${n(y - h)}a${n(b)} ${n(b)} 0 0 1 ${n(b * 2)} 0L${n(x + b)} ${n(y)}z`;
		}
		out.push({
			d: slabs,
			ink: 66
		}, {
			d: hill(w, near),
			ink: 88
		}, {
			d: mist(r, w, 316, 12, Math.round(w / 100)),
			ink: "life",
			see: .22,
			move: "drift"
		});
		let front = rect(0, 334, w, 3) + rect(0, 351, w, 3);
		for (let x = 4; x < w; x += 13) front += rect(x, 326, 2.6, 40) + poly([x - 1.6, 327], [x + 1.3, 317], [x + 4.2, 327]);
		for (const x of steps(r, w, 210, 380, between(r, -10, 50))) front += bare(r, x, 360, between(r, 46, 60));
		out.push({
			d: front,
			ink: 100
		});
		return out;
	},
	avenue(r, w) {
		const spots = heroes(r, w);
		const m = spots[Math.floor(spots.length / 2)] + between(r, -50, 50);
		const out = [
			{
				d: stars(r, w, w / 18, 130),
				ink: "sun",
				see: .55
			},
			{
				d: disc(m, 118, 78),
				ink: "sun",
				see: .12
			},
			{
				d: disc(m, 118, 58),
				ink: "sun",
				see: .92
			},
			{
				d: mist(r, w, 124, 9, Math.round(w / 140)),
				ink: 12,
				see: .85,
				move: "drift"
			}
		];
		for (const [low, high, wide, ink, lit] of [[
			118,
			216,
			30,
			20,
			0
		], [
			158,
			238,
			46,
			40,
			.34
		]]) {
			let walls = rect(0, high, w, 360);
			let lamps = "";
			for (let x = -10; x < w;) {
				const [b, y] = [between(r, wide * .7, wide * 1.3), between(r, low, high)];
				walls += pad(x, y, b, 360 - y, 2);
				if (r() > .5) walls += rect(x + b * .3, y - 15, 1.8, 16) + rect(x + b * .3 + 5, y - 9, 1.8, 10);
				else if (r() > .5) walls += pad(x + b * .2, y - 11, b * .42, 14, 3);
				if (lit) {
					for (let wy = y + 8; wy < 270; wy += 9) for (let wx = x + 6; wx < x + b - 8; wx += 9) if (r() < lit) lamps += rect(wx, wy, 5, 4);
				}
				x += b + between(r, 0, 5);
			}
			out.push({
				d: walls,
				ink
			}, {
				d: lamps,
				ink: "lamp",
				see: .5
			});
		}
		out.push({
			d: rect(0, 236, w, 9) + steps(r, w, 104, 104, between(r, 0, 70)).map((x) => poly([x - 4, 245], [x + 28, 245], [x + 18, 260], [x + 17, 360], [x + 7, 360], [x + 6, 260])).join(""),
			ink: 62
		});
		for (const x of spots) {
			const cars = [
				-142,
				-44,
				54
			].map((dx) => x + dx);
			out.push({
				d: cars.map((cx) => pad(cx, 210, 95, 25, 6)).join(""),
				ink: "sun",
				move: "ride"
			}, {
				d: cars.map((cx) => rect(cx, 227, 95, 3)).join(""),
				ink: "life",
				move: "ride"
			}, {
				d: cars.map((cx) => [
					8,
					27,
					56,
					75
				].map((dx) => pad(cx + dx, 215, 13, 9, 2)).join("")).join(""),
				ink: "lamp",
				move: "ride"
			}, {
				d: cars.map((cx) => pad(cx + 43, 215, 10, 19, 1.5)).join(""),
				ink: 50,
				move: "ride"
			});
		}
		let walls = "";
		let edges = "";
		let boards = "";
		const roofs = [];
		const glow = {
			life: "",
			lamp: "",
			sun: ""
		};
		for (let x = between(r, -40, 0), i = 0; x < w; i++) {
			const [b, top] = [between(r, 62, 92), between(r, 264, 292)];
			walls += pad(x, top, b, 360, 2);
			roofs.push([x + b * .45, top - 3]);
			edges += rect(x - 3, top - 3, b + 6, 5) + pad(x + b * .62, top - 17, 17, 14, 2);
			for (let wx = x + 28; wx < x + b - 12; wx += 17) if (r() > .35) glow.lamp += pad(wx, top + 16, 11, 14, 1.5);
			const [sx, sy, sh] = [
				x + 6,
				top - between(r, 24, 44),
				between(r, 68, 84)
			];
			boards += pad(sx, sy, 17, sh, 4);
			const tone = [
				"life",
				"lamp",
				"sun"
			][i % 3];
			glow[tone] += ring(sx + 8.5, sy + 12, 5.4, 3) + pad(sx + 4.5, sy + 23, 8, 3, 1.5) + pad(sx + 4.5, sy + 30, 8, 3, 1.5) + poly([sx + 4, sy + 47], [sx + 8.5, sy + 38], [sx + 13, sy + 47]) + pad(sx + 4.5, sy + 52, 3, 10, 1.5) + pad(sx + 9.5, sy + 52, 3, 10, 1.5);
			for (let s = 0; s < 4; s++) glow[s % 2 ? "sun" : "life"] += `M${n(x + 26 + s * 9)} ${n(top + 40)}h9v9a4.5 4.5 0 0 1 -9 0z`;
			x += b + between(r, 0, 9);
		}
		out.push({
			d: walls,
			ink: 82
		}, {
			d: edges,
			ink: 92
		}, {
			d: boards,
			ink: 98
		}, {
			d: glow.lamp,
			ink: "lamp"
		}, {
			d: glow.sun,
			ink: "sun",
			see: .92
		}, {
			d: glow.life,
			ink: "life",
			move: "blink"
		});
		const wires = [
			0,
			9,
			21
		].map((dy) => `M0 ${n(210 + dy)}Q${n(w * .25)} ${n(236 + dy)} ${n(w * .5)} ${n(214 + dy)}T${n(w)} ${n(206 + dy)}`).join("");
		out.push({
			d: wires,
			ink: 90,
			line: 1.4
		});
		const cat = [
			[-9, 0],
			[-10, 9],
			[-6, 18],
			[-6, 24],
			[-8, 32],
			[-4, 28.6],
			[1, 28.6],
			[5, 32],
			[5, 23],
			[4, 17],
			[9, 8],
			[9, 0]
		];
		out.push({
			d: spots.map((x) => roofs.reduce((a, b) => Math.abs(b[0] - x + 40) < Math.abs(a[0] - x + 40) ? b : a)).map(([x, y]) => soft(place(cat, x, y, .95), .75) + reed(x + 7, y - 1, x + 21, y - 12, 4, 7)).join(""),
			ink: 100
		});
		return out;
	},
	reef(r, w) {
		const out = [];
		const l = w * between(r, .4, .6);
		out.push({
			d: rect(0, 0, w, 58),
			ink: "sun",
			see: .14
		}, {
			d: `M0 0H${w}V26${Array.from({ length: Math.ceil(w / 60) }, (_, i) => `q-15 ${i % 2 ? 9 : -9} -30 0t-30 0`).join("")}z`,
			ink: "sun",
			see: .22
		});
		out.push({
			d: [
				-190,
				-96,
				-10,
				74,
				170
			].map((dx, i) => poly([l + dx * .4, 0], [l + dx * .4 + 26 + i * 4, 0], [l + dx * 1.5 + 74 + i * 9, 330], [l + dx * 1.5, 330])).join(""),
			ink: "sun",
			see: .1,
			move: "sway"
		});
		const wall = (base, high) => {
			const at = land(r, base, high, .7);
			let d = hill(w, at);
			for (const x of steps(r, w, 24, 64)) d += disc(x, at(x), between(r, 9, 24), between(r, 12, 34));
			return d;
		};
		out.push({
			d: wall(232, 44),
			ink: 22
		}, {
			d: wall(268, 30),
			ink: 38
		});
		const fish = (x, y, s, f) => `M${n(x + s * f)} ${n(y)}Q${n(x + s * .3 * f)} ${n(y - s * .62)} ${n(x - s * .6 * f)} ${n(y - s * .06)}L${n(x - s * 1.08 * f)} ${n(y - s * .4)}Q${n(x - s * .9 * f)} ${n(y)} ${n(x - s * 1.08 * f)} ${n(y + s * .4)}L${n(x - s * .6 * f)} ${n(y + s * .06)}Q${n(x + s * .3 * f)} ${n(y + s * .62)} ${n(x + s * f)} ${n(y)}z`;
		const school = (x, y, count, s, f) => Array.from({ length: count }, (_, i) => fish(x - Math.floor(i / 2) * s * 2.4 * f + between(r, -s, s), y + i % 3 * s * 1.7 - s + between(r, -s * .5, s * .5), s * between(r, .8, 1.15), f)).join("");
		for (const [i, x] of heroes(r, w).entries()) {
			const [sx, y] = [x + 34, 292];
			if (i % 2 === 0) out.push({
				d: `M${n(sx - 118)} ${y - 74}Q${n(sx - 74)} ${y - 44} ${n(sx + 20)} ${y - 50}L${n(sx + 92)} ${y - 86}L${n(sx + 104)} ${y - 62}Q${n(sx + 100)} ${y + 8} ${n(sx + 40)} ${y + 20}H${n(sx - 62)}Q${n(sx - 100)} ${y - 14} ${n(sx - 118)} ${y - 74}z` + poly([sx - 34, y - 46], [sx - 14, y - 150], [sx - 9, y - 149], [sx - 22, y - 46]) + poly([sx + 40, y - 50], [sx + 54, y - 104], [sx + 58, y - 98], [sx + 62, y - 106], [sx + 52, y - 50]),
				ink: 58
			}, {
				d: `M${n(sx - 10)} ${y - 144}Q${n(sx + 18)} ${y - 112} ${n(sx + 34)} ${y - 70}L${n(sx + 18)} ${y - 80}L${n(sx + 10)} ${y - 64}L${n(sx - 4)} ${y - 78}L${n(sx - 19)} ${y - 66}z`,
				ink: 48
			}, {
				d: [
					-68,
					-36,
					-4,
					28
				].map((dx) => `M${n(sx + dx)} ${y - 32}q10 -6 20 -1q2 18 -3 34h-11q-7 -16 -6 -33z`).join(""),
				ink: 84
			}, {
				d: disc(sx + 74, y - 44, 8),
				ink: "lamp",
				see: .9,
				move: "blink"
			});
			out.push({
				d: school(x - 56, between(r, 96, 116), 8, 8, 1),
				ink: "lamp",
				see: .92,
				move: "fly"
			}, {
				d: school(x + 130, between(r, 138, 156), 6, 6, -1),
				ink: 70,
				move: "fly"
			});
			if (i % 2 === 0) out.push({
				d: soft(place([
					[-62, 1],
					[-78, 12],
					[-74, -2],
					[-80, -14],
					[-60, -5],
					[-24, -11],
					[16, -12],
					[44, -5],
					[50, 2],
					[38, 10],
					[12, 14],
					[2, 27],
					[-8, 13],
					[-34, 8]
				], x - 128, 176, .92), .8),
				ink: 44,
				move: "fly"
			});
		}
		const bed = land(r, 318, 9);
		out.push({
			d: hill(w, bed),
			ink: 74
		});
		const fan = (x, y, s, a = -Math.PI / 2, wide = s * .36) => {
			const [ex, ey] = [x + Math.cos(a) * s, y + Math.sin(a) * s];
			const [nx, ny] = [Math.sin(a) * wide * .5, -Math.cos(a) * wide * .5];
			const d = poly([x + nx, y + ny], [ex + nx * .8, ey + ny * .8], [ex - nx * .8, ey - ny * .8], [x - nx, y - ny]) + disc(ex, ey, wide * .42);
			return s < 9 ? d : d + fan(ex, ey, s * .74, a - between(r, .3, .6), wide * .74) + fan(ex, ey, s * .74, a + between(r, .3, .6), wide * .74);
		};
		const kinds = {
			life: "",
			lamp: "",
			dark: ""
		};
		let kelp = "";
		let groove = "";
		steps(r, w, 40, 84, between(r, 0, 30)).forEach((x, i) => {
			const y = bed(x) + 10;
			if (i % 4 === 0) kinds.life += fan(x, y, between(r, 17, 24));
			else if (i % 4 === 1) for (const dx of [
				-15,
				0,
				13
			]) kinds.lamp += pad(x + dx, y - between(r, 24, 46), 10, 56, 5);
			else if (i % 4 === 2) {
				const s = between(r, 19, 27);
				kinds.life += `M${n(x - s)} ${n(y)}a${n(s)} ${n(s * .86)} 0 0 1 ${n(s * 2)} 0z`;
				for (const k of [.36, .64]) groove += `M${n(x - s * k)} ${n(y)}a${n(s * k)} ${n(s * .86 * k)} 0 0 1 ${n(s * k * 2)} 0`;
			} else for (const dx of [
				-10,
				0,
				11
			]) kelp += reed(x + dx, y + 4, x + dx + between(r, -16, 16), y - between(r, 70, 136), 9, between(r, -18, 18));
		});
		out.push({
			d: kelp,
			ink: 82,
			move: "sway"
		}, {
			d: kinds.life,
			ink: "life"
		}, {
			d: groove,
			ink: 74,
			line: 2.4
		}, {
			d: kinds.lamp,
			ink: "lamp",
			see: .85
		});
		out.push({
			d: Array.from({ length: Math.round(w / 34) }, () => ring(r() * w, between(r, 60, 300), between(r, 2, 5.5), 1.2)).join(""),
			ink: "sun",
			see: .55,
			move: "rise"
		});
		const near = land(r, 344, 8);
		let front = hill(w, near);
		for (const x of steps(r, w, 70, 170, between(r, 0, 40))) for (const dx of [
			-14,
			-5,
			5,
			15
		]) front += reed(x + dx, 360, x + dx * 2.1, near(x) - between(r, 20, 62), 8, dx * .8);
		out.push({
			d: front,
			ink: 94
		});
		return out;
	},
	tinker(r, w) {
		const out = [{
			d: heaps(r, w, w / 230, 84, 150, 34),
			ink: "sun",
			see: .6,
			move: "drift"
		}];
		let lines = "";
		for (let x = 20; x < w; x += 40) lines += rect(x, 0, 1, 296);
		for (let y = 16; y < 296; y += 40) lines += rect(0, y, w, 1);
		out.push({
			d: lines,
			ink: 30,
			see: .35
		});
		const gear = (x, y, s, count) => Array.from({ length: count }, (_, i) => {
			const a = i / count * Math.PI * 2;
			const on = (at, far) => [x + Math.cos(at) * far, y + Math.sin(at) * far];
			return poly(on(a - .16, s * .9), on(a - .1, s * 1.18), on(a + .1, s * 1.18), on(a + .16, s * .9));
		}).join("") + ring(x, y, s, s * .42);
		let wood = "";
		for (const x of steps(r, w, 120, 230, between(r, -20, 40))) {
			const [b, h] = [between(r, 34, 60), between(r, 60, 120)];
			wood += `M${n(x)} 296V${n(296 - h)}H${n(x + b)}V296M${n(x)} 296L${n(x + b)} ${n(296 - h)}M${n(x)} ${n(296 - h / 2)}H${n(x + b)}`;
		}
		out.push({
			d: wood,
			ink: 34,
			line: 4
		});
		for (const [i, x] of heroes(r, w).entries()) {
			const f = i % 2 ? -1 : 1;
			const at = (dx) => x + dx * f;
			const [bx, by] = [at(-142), 132];
			out.push({
				d: gear(at(20), 214, 38, 12),
				ink: 54,
				move: "turn"
			}, {
				d: gear(at(78), 178, 21, 8),
				ink: "life",
				move: "turn"
			}, {
				d: rect(at(20) - 3, 214, 6, 84) + rect(at(78) - 2.5, 178, 5, 120),
				ink: 66
			}, {
				d: `M${n(bx)} ${by - 34}V${by + 20}M${n(bx - 20)} ${by - 30}L${n(bx)} ${by + 20}M${n(bx + 20)} ${by - 30}L${n(bx)} ${by + 20}`,
				ink: 74,
				line: 1.4,
				move: "bob"
			}, {
				d: disc(bx - 20, by - 50, 15, 18),
				ink: "lamp",
				move: "bob"
			}, {
				d: disc(bx + 20, by - 50, 15, 18),
				ink: "sun",
				move: "bob"
			}, {
				d: disc(bx, by - 62, 17, 21),
				ink: "life",
				move: "bob"
			}, {
				d: pad(bx - 15, by + 20, 30, 28, 3),
				ink: 68,
				move: "bob"
			}, {
				d: rect(bx - 10, by + 29, 20, 2.4) + rect(bx - 10, by + 37, 20, 2.4),
				ink: 44,
				move: "bob"
			}, {
				d: poly([at(-108), 214], [at(-108), 206], [at(-16), 276], [at(20), 286], [at(20), 296], [at(-20), 296]) + rect(at(-106) - 3, 206, 6, 92) + rect(at(-60) - 3, 246, 6, 52),
				ink: 82
			}, {
				d: disc(at(-78), 215, 13),
				ink: "lamp"
			}, {
				d: ring(at(-78), 215, 8.5, 5.6),
				ink: 82,
				see: .75
			});
			const crates = [
				[
					0,
					0,
					0
				],
				[
					34,
					0,
					0
				],
				[
					15,
					31,
					.05
				],
				[
					19,
					62,
					-.09
				],
				[
					12,
					93,
					.13
				]
			];
			const box = (dx, up, turn, s) => {
				const [cx, cy] = [at(118 + dx), 281 - up];
				const spin = (px, py) => [cx + px * Math.cos(turn) - py * Math.sin(turn), cy + px * Math.sin(turn) + py * Math.cos(turn)];
				return {
					body: poly(spin(-s, -s), spin(s, -s), spin(s, s), spin(-s, s)),
					mark: poly(spin(-s * .68, -s * .68), spin(s * .68, -s * .68), spin(s * .68, -s * .44), spin(-s * .68, -s * .44)) + poly(spin(-s * .68, s * .44), spin(s * .68, s * .44), spin(s * .68, s * .68), spin(-s * .68, s * .68))
				};
			};
			const all = crates.map(([dx, up, turn]) => box(dx, up, turn, 15));
			out.push({
				d: all.filter((_, k) => k % 2 === 0).map((one) => one.body).join(""),
				ink: "life"
			}, {
				d: all.filter((_, k) => k % 2).map((one) => one.body).join(""),
				ink: "sun"
			}, {
				d: all.map((one) => one.mark).join(""),
				ink: 78,
				see: .7
			});
		}
		out.push({
			d: rect(0, 296, w, 64),
			ink: 84
		}, {
			d: Array.from({ length: Math.ceil(w / 40) }, (_, i) => poly([i * 40, 296], [i * 40 + 20, 296], [i * 40 + 8, 305], [i * 40 - 12, 305])).join(""),
			ink: "lamp",
			see: .85
		});
		let stones = "";
		let dots = "";
		steps(r, w, 17, 17, 6).forEach((x, i) => {
			const lean = Math.max(0, 9 - i % 24) * 1.5;
			stones += poly([x, 350], [x + lean, 322 + lean * .4], [x + lean + 7, 322 + lean * .4 + lean * .24], [x + 7, 350]);
			if (i % 2) dots += disc(x + lean * .62 + 3.4, 331 + lean * .4, 1.5) + disc(x + lean * .3 + 3.5, 341 + lean * .12, 1.5);
		});
		out.push({
			d: stones,
			ink: "sun",
			see: .92
		}, {
			d: dots,
			ink: 100
		}, {
			d: rect(0, 349, w, 12),
			ink: 98
		});
		return out;
	},
	harbour(r, w) {
		const out = [
			...sun(r, w),
			{
				d: heaps(r, w, w / 280, 118, 170, 30),
				ink: "sun",
				see: .35,
				move: "drift"
			},
			{
				d: hill(w, land(r, 204, 13)),
				ink: 16
			},
			{
				d: birds(r, w, 4, 70, 110, 8),
				ink: 54,
				move: "fly"
			}
		];
		out.push({
			d: rect(0, 214, w, 146),
			ink: 32
		}, {
			d: rect(0, 252, w, 108),
			ink: 42,
			see: .6
		}, {
			d: ripples(r, w, 220, 316, 26),
			ink: "sun",
			see: .4,
			move: "sway"
		});
		for (const [i, x] of heroes(r, w).entries()) {
			const f = i % 2 ? -1 : 1;
			const [t, y] = [x - 96 * f, 236];
			out.push({
				d: poly([t, 118], [t + 230 * f, 78], [t + 230 * f, 142]),
				ink: "lamp",
				see: .16,
				move: "blink"
			}, {
				d: soft([
					[t - 52, y + 12],
					[t - 36, y - 6],
					[t - 14, y - 12],
					[t + 18, y - 12],
					[t + 40, y - 3],
					[t + 56, y + 12],
					[t, y + 16]
				], .8),
				ink: 66
			}, {
				d: poly([t - 14, y - 8], [t - 9, 130], [t + 9, 130], [t + 14, y - 8]),
				ink: "sun",
				see: .95
			}, {
				d: [
					.16,
					.5,
					.84
				].map((k) => {
					const [a, b] = [y - 8 - (y - 138) * k, y - 8 - (y - 138) * (k + .17)];
					const wide = (h) => 9 + 5 * (h - 130) / (y - 138);
					return poly([t - wide(a), a], [t - wide(b), b], [t + wide(b), b], [t + wide(a), a]);
				}).join(""),
				ink: "life"
			}, {
				d: rect(t - 14, 126, 28, 4) + rect(t - 7, 108, 2, 18) + rect(t + 5, 108, 2, 18) + `M${n(t - 11)} 109a11 11 0 0 1 22 0z` + rect(t - .9, 89, 1.8, 10),
				ink: 84
			}, {
				d: pad(t - 5, 111, 10, 14, 3),
				ink: "lamp",
				move: "blink"
			});
			const [s, sy] = [x + 20 * f, 262];
			const load = {
				life: "",
				lamp: "",
				dark: "",
				pale: ""
			};
			for (let c = 0; c < 7; c++) for (let row = 0; row < 1 + Math.floor(between(r, 1, 3.6)); row++) load[[
				"life",
				"dark",
				"lamp",
				"pale"
			][Math.floor(r() * 4)]] += rect(f > 0 ? s - 6 + c * 17.5 : s + 6 - 17 - c * 17.5, sy - 34 - row * 10.6, 16.6, 9.8);
			out.push({
				d: load.dark,
				ink: 58,
				move: "bob"
			}, {
				d: load.pale,
				ink: "sun",
				see: .8,
				move: "bob"
			}, {
				d: load.life,
				ink: "life",
				move: "bob"
			}, {
				d: load.lamp,
				ink: "lamp",
				see: .85,
				move: "bob"
			}, {
				d: poly(...place([
					[-46, 24],
					[-46, 62],
					[-40, 62],
					[-40, 70],
					[-20, 70],
					[-20, 62],
					[-13, 62],
					[-13, 24]
				], s, sy, 1, f)) + poly(...place([
					[-54, 24],
					[122, 24],
					[142, 33],
					[130, 0],
					[-46, 0]
				], s, sy, 1, f)),
				ink: 78,
				move: "bob"
			}, {
				d: [
					-41,
					-33,
					-25
				].map((dx) => rect(s + dx * f - 2.5, sy - 57, 5, 4.6)).join(""),
				ink: "lamp",
				move: "bob"
			}, {
				d: poly(...place([
					[-46, 6],
					[132, 6],
					[130, 0],
					[-46, 0]
				], s, sy, 1, f)),
				ink: "life",
				move: "bob"
			}, {
				d: pad(Math.min(s - 62 * f, s + 142 * f), sy - 1, 204, 3, 1.5),
				ink: "sun",
				see: .6
			});
		}
		let quay = rect(0, 332, w, 28);
		const rows = {
			life: "",
			dark: "",
			pale: ""
		};
		let ribs = "";
		for (const x of steps(r, w, 96, 220, between(r, -20, 40))) {
			const count = 1 + Math.floor(r() * 3);
			for (let row = 0; row < count; row++) {
				const [a, y] = [x + row % 2 * 6, 332 - (row + 1) * 18];
				rows[[
					"life",
					"dark",
					"pale"
				][Math.floor(r() * 3)]] += rect(a, y, 62, 17);
				ribs += [
					8,
					17,
					26,
					35,
					44,
					53
				].map((dx) => rect(a + dx, y + 3, 1.6, 11)).join("");
			}
		}
		for (const x of steps(r, w, 44, 44, 14)) quay += pad(x, 325, 7, 10, 2);
		out.push({
			d: rows.dark,
			ink: 72
		}, {
			d: rows.pale,
			ink: "lamp",
			see: .72
		}, {
			d: rows.life,
			ink: "life",
			see: .92
		}, {
			d: ribs,
			ink: 92,
			see: .55
		}, {
			d: quay,
			ink: 92
		}, {
			d: rect(0, 338, w, 2.4),
			ink: "lamp",
			see: .55
		});
		return out;
	}
};
// ../ext/roost/src/key.ts
/** Marks a text that stands outside of a page and is translated where it is shown. */
const w = (text) => text;
// ../ext/roost/src/world/draw.ts
/**
* Draws a world from a number: the same number always gives the same world. Flat shapes only; depth comes from
* layers that move from the colour of the sky to the colour of the ground.
*/
const scenes = {
	blocks: w("Blocks"),
	fjord: w("Fjord"),
	wastes: w("Wastes"),
	city: w("City"),
	jungle: w("Jungle"),
	orbit: w("Orbit"),
	cavern: w("Cavern"),
	works: w("Works"),
	signal: w("Signal"),
	circuit: w("Race track"),
	isle: w("Islands"),
	meadow: w("Meadow"),
	skyland: w("Sky islands"),
	keep: w("Castle"),
	farm: w("Farm"),
	route: w("Long road"),
	outpost: w("Outpost"),
	deadtown: w("Dead town"),
	haunt: w("Haunted hill"),
	avenue: w("Night avenue"),
	reef: w("Reef"),
	tinker: w("Test field"),
	harbour: w("Harbour")
};
const draw = {
	blocks(r, w) {
		const out = [...sun(r, w, true), {
			d: clouds(r, w, w / 130, 10),
			ink: 14,
			move: "drift"
		}];
		const tree = (x, y, s, big) => ({
			trunk: rect(x + s, y - s * 3, s, s * 3),
			leaf: rect(x - s, y - s * 5, s * 5, s * 2) + rect(x, y - s * 6, s * 3, s) + (big ? rect(x - s, y - s * 7, s * 4, s) + rect(x, y - s * 8, s * 2, s) : "")
		});
		const home = w * between(r, .2, .42);
		out.push({
			d: stairs(w, land(r, 196, 62), 10),
			ink: 24
		}, {
			d: stairs(w, land(r, 232, 52), 12),
			ink: 42
		});
		for (const [base, high, size, ink] of [[
			262,
			34,
			14,
			62
		], [
			304,
			30,
			18,
			84
		]]) {
			const at = land(r, base, high);
			const top = (x) => Math.round(at(x) / size) * size;
			let leaves = "";
			let trunks = "";
			for (let x = Math.floor(between(r, 1, 5)) * size; x < w; x += Math.floor(between(r, 6, 13)) * size) {
				if (x > home - 60 && x < home + 90) continue;
				const one = tree(x, top(x + size), size / 2, r() > .5);
				leaves += one.leaf;
				trunks += one.trunk;
			}
			let grass = "";
			for (let x = 0; x < w; x += size) grass += rect(x, top(x), size, size / 2) + (r() > .6 ? rect(x, top(x) + size / 2, size / 2, size / 4) : "");
			out.push({
				d: trunks,
				ink: ink + 8
			}, {
				d: leaves,
				ink: "life",
				see: ink / 100
			}, {
				d: stairs(w, at, size),
				ink
			}, {
				d: grass,
				ink: "life",
				see: ink / 130
			});
			if (ink === 62) {
				const x = Math.round(home / size) * size;
				const y = Math.min(top(x), top(x + size), top(x + size * 2), top(x + size * 3), top(x + size * 4));
				out.push({
					d: rect(x, y - size * 3, size * 5, size * 6),
					ink: 80
				}, {
					d: rect(x - size, y - size * 4, size * 7, size) + rect(x, y - size * 5, size * 5, size) + rect(x + size, y - size * 6, size * 3, size),
					ink: 96
				}, {
					d: rect(x + size, y - size * 2.2, size, size) + rect(x + size * 3, y - size * 2.2, size, size),
					ink: "lamp"
				});
			}
		}
		return out;
	},
	fjord(r, w) {
		const out = [{
			d: stars(r, w, w / 14, 120),
			ink: "sun",
			see: .5
		}, ...sun(r, w)];
		for (const [base, high, wide, ink] of [[
			250,
			170,
			190,
			20
		], [
			262,
			130,
			150,
			36
		]]) {
			const { rock, snow } = peaks(r, w, base, high, wide);
			out.push({
				d: rock,
				ink
			}, {
				d: snow,
				ink: "sun",
				see: ink === 20 ? .5 : .72
			});
		}
		const forest = (at, low, high, clear = [0, 0]) => {
			let d = hill(w, at);
			for (let x = 0; x < w; x += between(r, low * .25, low * .7)) if (x <= clear[0] || x >= clear[1]) d += pine(x, at(x) + 4, between(r, low, high));
			return d;
		};
		out.push({
			d: forest(land(r, 246, 12), 22, 40),
			ink: 52
		}, {
			d: rect(0, 262, w, 100),
			ink: 30
		});
		out.push({
			d: Array.from({ length: Math.round(w / 34) }, () => rect(r() * w, between(r, 268, 312), between(r, 18, 70), 2)).join(""),
			ink: "sun",
			see: .35
		});
		const shore = land(r, 312, 16);
		const x = w * between(r, .24, .44);
		const y = shore(x + 40) + 4;
		out.push({
			d: poly([x - 8, y - 20], [x + 14, y - 52], [x + 76, y - 52], [x + 98, y - 20]),
			ink: 88
		}, {
			d: rect(x, y - 21, 90, 30),
			ink: 74
		}, {
			d: [
				12,
				34,
				66
			].map((at) => rect(x + at, y - 14, 9, 9)).join(""),
			ink: "lamp"
		}, {
			d: forest((at) => shore(at) + (at > x - 30 && at < x + 124 ? 26 : 0), 40, 86, [x - 20, x + 116]),
			ink: 92
		});
		return out;
	},
	wastes(r, w) {
		const out = [...sun(r, w), {
			d: clouds(r, w, w / 170),
			ink: 12,
			move: "drift"
		}];
		let mesas = "";
		for (let x = between(r, -40, 60); x < w; x += between(r, 150, 260)) {
			const [wide, y] = [between(r, 70, 150), between(r, 128, 176)];
			mesas += poly([x - 26, 260], [x - 8, y + 34], [x, y + 8], [x + 6, y], [x + wide * .6, y], [x + wide * .64, y + 12], [x + wide, y + 14], [x + wide + 9, y + 44], [x + wide + 34, 260]);
		}
		out.push({
			d: mesas,
			ink: 22
		}, {
			d: hill(w, land(r, 236, 22, .35)),
			ink: 36
		});
		const far = land(r, 258, 20, .35);
		const places = Array.from({ length: Math.ceil(w / 170) + 1 }, (_, i) => i * 170 + between(r, 10, 60));
		let wires = "";
		places.forEach((x, i) => {
			const next = places[i + 1];
			if (next) wires += `M${n(x)} ${n(far(x) - 92)}Q${n((x + next) / 2)} ${n(Math.max(far(x), far(next)) - 58)} ${n(next)} ${n(far(next) - 92)}`;
		});
		out.push({
			d: places.map((x) => mast(x, far(x) + 4, 98, 13)).join(""),
			ink: 64,
			line: 2
		}, {
			d: wires,
			ink: 64,
			line: 1.2
		}, {
			d: hill(w, far),
			ink: 52
		});
		const near = land(r, 304, 22, .35);
		const x = w * between(r, .2, .42);
		const y = near(x + 45) + 8;
		out.push({
			d: poly([x, y], [x, y - 40], [x + 60, y - 52], [x + 60, y]) + rect(x + 66, y - 26, 30, 26),
			ink: 76
		}, {
			d: poly([x - 8, y - 38], [x - 6, y - 45], [x + 68, y - 60], [x + 68, y - 52]) + `M${n(x + 70)} ${n(y - 26)}l5 -32h12l5 32z` + rect(x + 68, y - 82, 26, 28),
			ink: 90
		}, {
			d: rect(x + 12, y - 28, 12, 10) + rect(x + 34, y - 32, 12, 10),
			ink: "lamp"
		}, {
			d: hill(w, near),
			ink: 86
		});
		let plants = "";
		for (let px = 10; px < w; px += between(r, 30, 90)) {
			const s = between(r, 6, 16);
			const py = near(px) + 3;
			for (const lean of [
				-.7,
				-.35,
				0,
				.35,
				.7
			]) plants += poly([px - 1.5, py], [px + lean * s * 1.4, py - s * (1.2 - Math.abs(lean) * .6)], [px + 1.5, py]);
		}
		out.push({
			d: plants,
			ink: "life",
			see: .8
		});
		return out;
	},
	city(r, w) {
		const out = [{
			d: stars(r, w, w / 18, 110),
			ink: "sun",
			see: .45
		}, ...sun(r, w)];
		for (const [low, high, wide, ink, lit] of [
			[
				150,
				240,
				34,
				20,
				.1
			],
			[
				178,
				262,
				44,
				42,
				.26
			],
			[
				226,
				304,
				62,
				72,
				.4
			]
		]) {
			let walls = rect(0, high, w, 360);
			let lamps = "";
			for (let x = -10; x < w;) {
				const [b, y] = [between(r, wide * .7, wide * 1.4), between(r, low, high - 14)];
				walls += rect(x, y, b, 360 - y);
				const kind = r();
				if (kind > .72) walls += rect(x + b * .2, y - 9, b * .6, 10) + rect(x + b * .46, y - 34, 2.4, 26);
				else if (kind > .5) walls += poly([x, y], [x + b, y], [x + b, y - b * .42]);
				else if (kind > .3) walls += rect(x + b * .12, y - 7, b * .3, 8);
				const s = ink / 13;
				if (ink > 20) {
					for (let wy = y + s * 2; wy < 360; wy += s * 2.6) for (let wx = x + s * 1.4; wx < x + b - s * 1.6; wx += s * 2.2) if (r() < lit) lamps += rect(wx, wy, s, s * 1.2);
				}
				x += b + (r() > .7 ? between(r, 3, 12) : 0);
			}
			out.push({
				d: walls,
				ink
			}, {
				d: lamps,
				ink: "lamp",
				see: ink > 60 ? .95 : .55
			});
		}
		let legs = "";
		for (let x = between(r, 10, 60); x < w; x += 118) legs += poly([x, 326], [x + 20, 326], [x + 15, 360], [x + 5, 360]);
		out.push({
			d: rect(0, 312, w, 14) + legs,
			ink: 96
		}, {
			d: Array.from({ length: Math.ceil(w / 40) }, (_, i) => rect(i * 40 + 10, 316, 14, 3)).join(""),
			ink: "life",
			see: .9
		});
		return out;
	},
	jungle(r, w) {
		const out = [...sun(r, w)];
		const v = w * between(r, .3, .46);
		out.push({
			d: disc(v + 6, 74, 17) + disc(v + 26, 58, 22) + disc(v + 54, 48, 18) + disc(v + 78, 38, 12),
			ink: 18,
			move: "drift"
		}, {
			d: poly([v - 190, 280], [v - 96, 196], [v - 44, 122], [v - 20, 96], [v - 6, 102], [v + 10, 97], [v + 24, 100], [v + 56, 138], [v + 110, 204], [v + 210, 280]),
			ink: 28
		}, {
			d: poly([v - 20, 96], [v - 6, 102], [v + 10, 97], [v + 24, 100], [v + 16, 118], [v + 11, 146], [v + 4, 122], [v - 2, 170], [v - 8, 120], [v - 15, 132]),
			ink: "lamp",
			see: .9
		});
		const canopy = (base, high, s) => {
			const at = land(r, base, high);
			let d = hill(w, at);
			for (let x = -10; x < w + 20; x += between(r, s * .5, s)) d += disc(x, at(x), between(r, s * .4, s * .8), between(r, s * .3, s * .55));
			return {
				d,
				at
			};
		};
		out.push({
			d: canopy(226, 18, 34).d,
			ink: 42
		});
		const mid = canopy(262, 14, 42);
		const t = w * between(r, .62, .74);
		out.push({
			d: [
				0,
				1,
				2,
				3,
				4
			].map((i) => rect(t - 66 + i * 12, 246 - i * 16, 132 - i * 24, 60)).join("") + rect(t - 14, 164, 28, 20),
			ink: 58
		}, {
			d: rect(t - 5, 170, 10, 13),
			ink: "lamp"
		}, {
			d: mid.d,
			ink: 64
		});
		const palm = (x, y, s) => {
			const lean = between(r, -.25, .25) * s;
			let d = `M${n(x - s * .04)} ${n(y)}Q${n(x)} ${n(y - s * .5)} ${n(x + lean)} ${n(y - s)}h${n(s * .05)}Q${n(x + s * .09)} ${n(y - s * .5)} ${n(x + s * .07)} ${n(y)}z`;
			for (const [a, b] of [
				[-.62, .02],
				[-.5, -.24],
				[-.16, -.36],
				[.22, -.34],
				[.54, -.2],
				[.62, .06],
				[-.4, .26],
				[.42, .28]
			]) {
				const [ex, ey] = [x + lean + a * s, y - s + b * s * .9];
				d += `M${n(x + lean)} ${n(y - s)}Q${n(x + lean + a * s * .5)} ${n(y - s + b * s * .5 - s * .24)} ${n(ex)} ${n(ey)}Q${n(x + lean + a * s * .5)} ${n(y - s + b * s * .5 - s * .08)} ${n(x + lean)} ${n(y - s)}z`;
			}
			return d;
		};
		const near = land(r, 318, 12);
		let palms = hill(w, near);
		for (let x = between(r, 0, 50); x < w; x += between(r, 90, 190)) palms += palm(x, near(x) + 6, between(r, 96, 160));
		let ferns = "";
		for (let x = 0; x < w; x += between(r, 16, 40)) {
			const s = between(r, 16, 34);
			for (const lean of [
				-1,
				-.55,
				-.15,
				.3,
				.7,
				1.1
			]) ferns += `M${n(x)} 360Q${n(x + lean * s * .4)} ${n(360 - s * 1.5)} ${n(x + lean * s)} ${n(360 - s * (1.4 - Math.abs(lean) * .6))}Q${n(x + lean * s * .6)} ${n(360 - s * .7)} ${n(x + 3)} 360z`;
		}
		out.push({
			d: palms,
			ink: 88
		}, {
			d: ferns,
			ink: "life",
			see: .75
		});
		return out;
	},
	orbit(r, w) {
		const [x, y, s] = [
			w * between(r, .6, .76),
			between(r, 118, 146),
			between(r, 74, 96)
		];
		const out = [{
			d: stars(r, w, w / 5, 300),
			ink: "sun",
			see: .7
		}];
		const slice = (a, b) => {
			const [xa, xb] = [Math.sqrt(1 - a * a) * s, Math.sqrt(1 - b * b) * s];
			return `M${n(x - xa)} ${n(y + a * s)}L${n(x + xa)} ${n(y + a * s)}A${n(s)} ${n(s)} 0 0 1 ${n(x + xb)} ${n(y + b * s)}L${n(x - xb)} ${n(y + b * s)}A${n(s)} ${n(s)} 0 0 1 ${n(x - xa)} ${n(y + a * s)}z`;
		};
		out.push({
			d: disc(x, y, s + 26),
			ink: "life",
			see: .08
		}, {
			d: disc(x, y, s),
			ink: "life",
			see: .85
		});
		out.push({
			d: slice(-.72, -.5) + slice(-.2, .02) + slice(.12, .2) + slice(.5, .74),
			ink: "sun",
			see: .3
		});
		out.push({
			d: `M${n(x + s * .18)} ${n(y - s * .984)}A${n(s)} ${n(s)} 0 1 1 ${n(x - s * .7)} ${n(y + s * .714)}A${n(s * 1.15)} ${n(s * 1.15)} 0 0 0 ${n(x + s * .18)} ${n(y - s * .984)}z`,
			ink: 0,
			see: .45
		});
		const ring = (a, b) => `M${n(x - s * a)} ${n(y + 12)}C${n(x - s * a)} ${n(y + s * .42)} ${n(x + s * a)} ${n(y + s * .2)} ${n(x + s * a)} ${n(y - 20)}C${n(x + s * b)} ${n(y + s * .1)} ${n(x - s * b)} ${n(y + s * .3)} ${n(x - s * a)} ${n(y + 12)}z`;
		out.push({
			d: ring(1.75, 1.45),
			ink: "sun",
			see: .85
		});
		const [mx, my] = [w * between(r, .12, .3), between(r, 60, 100)];
		out.push({
			d: disc(mx, my, 17),
			ink: 46
		}, {
			d: disc(mx - 5, my - 4, 4) + disc(mx + 6, my + 5, 3),
			ink: 30
		});
		out.push({
			d: hill(w, land(r, 272, 22)),
			ink: 52
		});
		const near = land(r, 306, 12, .4);
		const b = w * between(r, .18, .36);
		const g = near(b + 40) + 10;
		const dome = (dx, size) => `M${n(b + dx - size)} ${n(g)}a${size} ${size} 0 0 1 ${size * 2} 0z`;
		out.push({
			d: dome(0, 34) + dome(62, 24) + rect(b + 20, g - 11, 32, 12),
			ink: 74
		}, {
			d: rect(b - 16, g - 15, 7, 7) + rect(b - 3, g - 15, 7, 7) + rect(b + 10, g - 15, 7, 7) + rect(b + 58, g - 12, 7, 6),
			ink: "lamp"
		});
		const k = b + 122;
		const kg = near(k) + 6;
		out.push({
			d: `M${n(k - 11)} ${n(kg - 12)}v-46q0 -24 11 -36q11 12 11 36v46z`,
			ink: 80
		}, {
			d: poly([k - 11, kg - 34], [k - 22, kg - 4], [k - 11, kg - 12]) + poly([k + 11, kg - 34], [k + 22, kg - 4], [k + 11, kg - 12]) + rect(k - 11, kg - 62, 22, 4),
			ink: "life"
		}, {
			d: disc(k, kg - 50, 5),
			ink: "lamp",
			move: "blink"
		});
		out.push({
			d: hill(w, near),
			ink: 88
		}, {
			d: Array.from({ length: Math.ceil(w / 90) }, () => disc(r() * w, between(r, 322, 350), between(r, 8, 24), between(r, 2.5, 5))).join(""),
			ink: 72
		});
		return out;
	},
	cavern(r, w) {
		const out = [];
		const teeth = (y, high, wide, up) => {
			let d = up ? `M0 360L0 ${y}` : `M0 0L0 ${y}`;
			for (let x = 0; x < w + wide;) {
				const b = between(r, wide * .6, wide * 1.4);
				const tip = y + (up ? -1 : 1) * between(r, high * .25, high);
				d += `L${n(x + b * .3)} ${n(y + (up ? -1 : 1) * high * .1)}L${n(x + b * .5)} ${n(tip)}L${n(x + b * .66)} ${n(y + (up ? -1 : 1) * high * .12)}L${n(x + b)} ${n(y)}`;
				x += b;
			}
			return `${d}V${up ? 360 : 0}z`;
		};
		const c = w * between(r, .55, .72);
		out.push({
			d: disc(c, 170, 150, 104),
			ink: "life",
			see: .09
		}, {
			d: disc(c, 176, 92, 66),
			ink: "life",
			see: .13
		});
		out.push({
			d: teeth(62, 100, 70, false),
			ink: 24
		}, {
			d: teeth(272, 90, 80, true),
			ink: 30
		});
		out.push({
			d: rect(0, 286, w, 80),
			ink: "life",
			see: .3
		}, {
			d: Array.from({ length: Math.round(w / 40) }, () => rect(r() * w, between(r, 292, 330), between(r, 16, 60), 2)).join(""),
			ink: "sun",
			see: .35
		});
		const crystal = (x, y, s, lean) => {
			const tip = [x + lean * s, y - s];
			const [a, b, m] = [
				[x - s * .17 + lean * s * .75, y - s * .76],
				[x + s * .17 + lean * s * .75, y - s * .72],
				[x + s * .03 + lean * s * .75, y - s * .66]
			];
			return {
				body: poly([x - s * .15, y], a, tip, b, [x + s * .15, y]),
				face: poly([x + s * .03, y], m, tip, b, [x + s * .15, y])
			};
		};
		for (const [x0, y0, size] of [
			[
				c - 20,
				290,
				116
			],
			[
				w * between(r, .12, .3),
				306,
				78
			],
			[
				w * between(r, .84, .95),
				316,
				66
			]
		]) {
			const group = [
				[
					-.42,
					.55,
					-.34
				],
				[
					.4,
					.62,
					.3
				],
				[
					-.16,
					.84,
					-.12
				],
				[
					.14,
					1,
					.08
				]
			].map(([dx, s, lean]) => crystal(x0 + dx * size, y0, size * s, lean));
			for (const { body, face } of group) out.push({
				d: body,
				ink: "life"
			}, {
				d: face,
				ink: 0,
				see: .32
			});
		}
		out.push({
			d: teeth(26, 74, 96, false),
			ink: 62
		});
		const near = teeth(330, 66, 110, true);
		out.push({
			d: near,
			ink: 88
		});
		let stems = "";
		let caps = "";
		for (let x = between(r, 10, 60); x < w; x += between(r, 60, 150)) {
			const s = between(r, 12, 24);
			stems += rect(x - s * .12, 340 - s * 1.2, s * .24, s * 1.6);
			caps += `M${n(x - s * .8)} ${n(340 - s)}a${n(s * .8)} ${n(s * .72)} 0 0 1 ${n(s * 1.6)} 0z`;
		}
		out.push({
			d: stems,
			ink: 70
		}, {
			d: caps,
			ink: "lamp",
			move: "blink"
		});
		return out;
	},
	works(r, w) {
		const out = [...sun(r, w), {
			d: hill(w, land(r, 226, 26)),
			ink: 18
		}];
		const puffs = (x, y) => Array.from({ length: 5 }, (_, i) => disc(x + 6 + i * 17 + between(r, -3, 3), y - 8 - i * 9, 8 + i * 3.4)).join("");
		for (const [ground, ink, s] of [[
			256,
			40,
			.8
		], [
			306,
			74,
			1.15
		]]) {
			let walls = rect(0, ground, w, 360);
			let smoke = "";
			let lamps = "";
			let marks = "";
			for (let x = between(r, -30, 10); x < w;) {
				const kind = Math.floor(r() * 4);
				const b = [
					96,
					76,
					70,
					88
				][kind] * s;
				if (kind === 0) {
					const h = 44 * s;
					walls += rect(x, ground - h, b, h);
					for (let i = 0; i < 3; i++) walls += poly([x + i * b / 3, ground - h], [x + i * b / 3, ground - h - 18 * s], [x + (i + 1) * b / 3, ground - h]);
					for (let i = 0; i < 6; i++) if (r() > .25) lamps += rect(x + b * (.08 + i * .15), ground - h * .62, b * .08, h * .22);
				} else if (kind === 1) {
					for (const [at, high] of [[.18, 116], [.58, 96]]) {
						walls += poly([x + b * at, ground], [x + b * at + 4 * s, ground - high * s], [x + b * at + 16 * s, ground - high * s], [x + b * at + 20 * s, ground]);
						marks += rect(x + b * at + 3 * s, ground - (high - 10) * s, 14 * s, 6 * s);
						smoke += puffs(x + b * at + 8 * s, ground - high * s);
					}
					walls += rect(x, ground - 24 * s, b, 24 * s);
				} else if (kind === 2) {
					for (const at of [0, .52]) walls += `M${n(x + b * at)} ${n(ground)}v${n(-54 * s)}a${n(b * .22)} ${n(12 * s)} 0 0 1 ${n(b * .44)} 0v${n(54 * s)}z`;
					marks += rect(x, ground - 42 * s, b * .44, 5 * s) + rect(x + b * .52, ground - 42 * s, b * .44, 5 * s);
				} else walls += rect(x + b * .28, ground - 104 * s, 6 * s, 104 * s) + poly([x, ground - 100 * s], [x, ground - 106 * s], [x + b * .3, ground - 118 * s], [x + b, ground - 105 * s], [x + b, ground - 100 * s]) + rect(x + b * .82, ground - 100 * s, 1.6, 34 * s) + rect(x + b * .74, ground - 68 * s, 14 * s, 11 * s);
				x += b + between(r, 6, 22);
			}
			out.push({
				d: smoke,
				ink: ink === 40 ? 14 : 30,
				see: .9,
				move: "drift"
			}, {
				d: walls,
				ink
			}, {
				d: marks,
				ink: "life",
				see: .85
			}, {
				d: lamps,
				ink: "lamp"
			});
		}
		out.push({
			d: rect(0, 332, w, 8) + Array.from({ length: Math.ceil(w / 70) }, (_, i) => rect(i * 70 + 20, 340, 7, 20)).join(""),
			ink: 98
		});
		out.push({
			d: Array.from({ length: Math.ceil(w / 80) }, (_, i) => rect(i * 80 + between(r, 0, 40), 314, 18, 18)).join(""),
			ink: "life"
		});
		return out;
	},
	signal(r, w) {
		const out = [{
			d: stars(r, w, w / 10, 180),
			ink: "sun",
			see: .6
		}];
		const x = w * between(r, .6, .74);
		for (const [size, see] of [
			[190, .07],
			[142, .1],
			[96, .15],
			[54, .24]
		]) out.push({
			d: disc(x, 96, size),
			ink: "life",
			see
		});
		out.push({
			d: disc(x, 96, 9),
			ink: "sun",
			move: "blink"
		}, {
			d: hill(w, land(r, 250, 34)),
			ink: 26
		});
		const hills = land(r, 276, 24);
		out.push({
			d: mast(x, hills(x) + 6, hills(x) - 98, 24),
			ink: 78,
			line: 2.6
		});
		let dishes = "";
		for (let at = between(r, 20, 60); at < w; at += between(r, 90, 150)) {
			if (Math.abs(at - x) < 60) continue;
			const s = between(r, 18, 30);
			const y = hills(at);
			dishes += poly([at - s * .35, y + 6], [at, y - s], [at + s * .35, y + 6]) + `M${n(at - s * .7)} ${n(y - s * 1.75)}A${n(s)} ${n(s)} 0 0 0 ${n(at + s * .8)} ${n(y - s * .75)}z` + poly([at + s * .02, y - s * 1.2], [at + s * .5, y - s * 1.85], [at + s * .12, y - s * 1.1]);
		}
		out.push({
			d: dishes,
			ink: 64
		}, {
			d: hill(w, hills),
			ink: 52
		});
		let racks = "";
		let lamps = "";
		let more = "";
		for (let at = -6; at < w; at += between(r, 44, 62)) {
			const [b, y] = [between(r, 34, 44), between(r, 268, 306)];
			racks += rect(at, y, b, 360 - y);
			for (let ly = y + 8; ly < 360; ly += 11) for (let lx = at + 6; lx < at + b - 7; lx += 8) if (r() > .45) r() > .6 ? more += rect(lx, ly, 4, 4) : lamps += rect(lx, ly, 4, 4);
		}
		out.push({
			d: racks,
			ink: 88
		}, {
			d: lamps,
			ink: "lamp"
		}, {
			d: more,
			ink: "life",
			move: "blink"
		});
		return out;
	},
	circuit(r, w) {
		const out = [
			...sun(r, w),
			{
				d: clouds(r, w, w / 160),
				ink: 12,
				move: "drift"
			},
			{
				d: hill(w, land(r, 176, 36)),
				ink: 22
			},
			{
				d: hill(w, land(r, 206, 20)),
				ink: 36
			}
		];
		const s = w * between(r, .08, .2);
		out.push({
			d: poly([s, 226], [s, 176], [s + 190, 196], [s + 190, 226]),
			ink: 56
		}, {
			d: poly([s - 10, 168], [s - 10, 160], [s + 200, 184], [s + 200, 190]),
			ink: 74
		});
		let crowd = "";
		for (let i = 0; i < 70; i++) {
			const px = between(r, 6, 182);
			crowd += rect(s + px, between(r, 182 + px * .1, 216), 3.4, 3.4);
		}
		out.push({
			d: crowd,
			ink: "lamp",
			see: .85
		}, {
			d: rect(0, 222, w, 140),
			ink: "life",
			see: .55
		});
		const m = w * between(r, .6, .74);
		const road = (grow) => `M${n(m - 9 - grow * .1)} 222C${n(m - 80 - grow)} 250 ${n(m + 110 - grow)} 262 ${n(m - 60 - grow)} 300C${n(m - 130 - grow)} 318 ${n(m - 210 - grow * 1.6)} 336 ${n(m - 270 - grow * 2)} 360H${n(m + 150 + grow * 2)}C${n(m + 150 + grow)} 330 ${n(m + 190 + grow)} 300 ${n(m + 150 + grow)} 272C${n(m + 110 + grow)} 246 ${n(m - 20 + grow * .5)} 246 ${n(m + 9 + grow * .1)} 222z`;
		out.push({
			d: road(13),
			ink: "sun"
		}, {
			d: road(0),
			ink: 82
		});
		let dash = "";
		for (const [a, b, c, d2, e] of [
			[
				m - 3,
				232,
				m + 6,
				238,
				3
			],
			[
				m + 22,
				250,
				m + 38,
				258,
				5
			],
			[
				m + 40,
				274,
				m + 34,
				288,
				8
			],
			[
				m + 10,
				306,
				m - 12,
				324,
				12
			],
			[
				m - 34,
				338,
				m - 58,
				360,
				17
			]
		]) dash += poly([a, b], [a + e, b], [c + e * 1.3, d2], [c, d2]);
		out.push({
			d: dash,
			ink: "sun",
			see: .7
		});
		const flags = Array.from({ length: Math.ceil(w / 110) }, (_, i) => i * 110 + between(r, 0, 50)).filter((x) => x < m - 60 || x > m + 80);
		out.push({
			d: flags.map((x) => rect(x, 190, 2, 44)).join(""),
			ink: 80
		}, {
			d: flags.map((x) => poly([x + 2, 190], [x + 26, 196], [x + 2, 204])).join(""),
			ink: "lamp"
		});
		return out;
	},
	...lands
};
function world(scene, seed, width) {
	return draw[scene](random(hash(`${scene}:${seed}`)), width).filter((shape) => shape.d);
}
export { H, hash, scenes, world };
