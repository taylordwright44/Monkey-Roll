// Sounds, all made here (Web Audio): the ball's rumble, knocks, bananas, the countdown, the goal.
let ctx = null, out = null, roll = null, gale = null, noise = null, volume = 0.6;
export function unlock() {

	if ( ctx ) { if ( ctx.state !== 'running' ) ctx.resume(); return ctx; }
	try { ctx = new AudioContext(); } catch { return null; }
	out = ctx.createGain(); out.gain.value = volume; out.connect( ctx.destination );
	const n = ctx.sampleRate * 2, b = ctx.createBuffer( 1, n, ctx.sampleRate ), d = b.getChannelData( 0 );
	let last = 0;
	for ( let i = 0; i < n; i ++ ) { last = ( last + 0.03 * ( Math.random() * 2 - 1 ) ) / 1.03; d[ i ] = last * 3.2; }
	const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
	noise = b; src.buffer = b; src.loop = true; f.type = 'lowpass'; f.frequency.value = 200; g.gain.value = 0;
	src.connect( f ).connect( g ).connect( out ); src.start();
	roll = { f, g };
	{ const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.7; g.gain.value = 0; s.connect( f ).connect( g ).connect( out ); s.start( 0, 0.7 ); gale = { f, g }; }
	return ctx;

}
export function setVolume( v ) { volume = v; if ( out ) out.gain.value = v; }
function tone( f0, f1, t, { type = 'triangle', gain = 0.25, at = 0 } = {} ) {

	if ( ! ctx || ctx.state !== 'running' ) return;
	const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + at;
	o.type = type; o.frequency.setValueAtTime( f0, s ); o.frequency.exponentialRampToValueAtTime( f1, s + t );
	g.gain.setValueAtTime( 0, s ); g.gain.linearRampToValueAtTime( gain, s + 0.008 ); g.gain.exponentialRampToValueAtTime( 0.001, s + t );
	o.connect( g ).connect( out ); o.start( s ); o.stop( s + t + 0.02 );

}
export const sound = {
	rolling( speed, on ) { if ( ! roll ) return; const t = ctx.currentTime; roll.g.gain.setTargetAtTime( on ? Math.min( 0.5, speed * 0.035 ) : 0, t, 0.05 ); roll.f.frequency.setTargetAtTime( 120 + speed * 55, t, 0.08 ); },
	/** in a fan's stream, 0 … 1 */
	wind( k ) { if ( ! gale ) return; const t = ctx.currentTime; gale.g.gain.setTargetAtTime( k * 0.55, t, 0.09 ); gale.f.frequency.setTargetAtTime( 350 + 500 * k, t, 0.15 ); },
	knock( h ) { tone( 190, 70, 0.14, { gain: Math.min( 0.5, 0.06 * h ), type: 'sine' } ); tone( 900, 300, 0.05, { gain: Math.min( 0.15, 0.02 * h ) } ); },
	bumper() { tone( 320, 760, 0.16, { type: 'square', gain: 0.12 } ); },
	spring( v ) { tone( 150, 150 + v * 38, 0.24, { type: 'sine', gain: 0.34 } ); tone( 300, 300 + v * 60, 0.18, { gain: 0.1, at: 0.02 } ); },
	jump( big ) { tone( big ? 200 : 260, big ? 820 : 560, big ? 0.26 : 0.15, { type: 'sine', gain: 0.26 } ); },
	boost() { tone( 140, 620, 0.42, { type: 'sawtooth', gain: 0.1 } ); tone( 420, 1240, 0.3, { gain: 0.1, at: 0.03 } ); },
	/** a boost pad: a rush of air and a bright climb, over the ball's rumble (and heard from a phone) */
	pad() {

		if ( ! ctx || ctx.state !== 'running' ) return;
		const s = ctx.currentTime, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
		src.buffer = noise; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime( 500, s ); f.frequency.exponentialRampToValueAtTime( 4200, s + 0.22 ); f.frequency.exponentialRampToValueAtTime( 900, s + 0.6 );
		g.gain.setValueAtTime( 0, s ); g.gain.linearRampToValueAtTime( 1.6, s + 0.05 ); g.gain.exponentialRampToValueAtTime( 0.001, s + 0.6 );
		src.connect( f ).connect( g ).connect( out ); src.start( s, Math.random() ); src.stop( s + 0.62 );
		tone( 330, 990, 0.26, { type: 'sawtooth', gain: 0.16 } ); [ 660, 880, 1320 ].forEach( ( h, i ) => tone( h, h * 1.12, 0.16, { type: 'square', gain: 0.09, at: i * 0.055 } ) );

	},
	/** a crossing's bell, and a train's whistle; near: 0 … 1 */
	bell( near ) { tone( 1480, 1440, 0.3, { gain: 0.2 * near } ); tone( 2210, 2180, 0.18, { type: 'sine', gain: 0.1 * near } ); },
	whistle( near ) { for ( const [ at, t ] of [ [ 0, 0.35 ], [ 0.45, 0.8 ] ] ) for ( const f of [ 466, 587, 698 ] ) tone( f * 0.97, f, t, { type: 'sawtooth', gain: 0.05 * near, at } ); },
	/** a puffball bursting near by; a lamp touched */
	puff( near ) { tone( 260, 60, 0.28, { type: 'sine', gain: 0.4 * near } ); tone( 1400, 300, 0.12, { gain: 0.08 * near } ); },
	lamp() { [ 988, 1319, 1760 ].forEach( ( f, i ) => tone( f, f, 0.3, { type: 'sine', gain: 0.1, at: i * 0.05 } ) ); },
	charged() { tone( 1175, 1175, 0.08, { type: 'sine', gain: 0.07 } ); },
	warp() { tone( 240, 1500, 0.4, { type: 'sine', gain: 0.22 } ); tone( 1500, 500, 0.35, { gain: 0.1, at: 0.12 } ); },
	banana( big ) { tone( 880, 1320, 0.09, { gain: 0.18 } ); tone( 1320, 1760, 0.14, { gain: 0.16, at: 0.07 } ); if ( big ) { tone( 1760, 2217, 0.14, { gain: 0.16, at: 0.15 } ); tone( 2217, 2637, 0.22, { gain: 0.14, at: 0.23 } ); } },
	haunt() { tone( 180, 420, 0.5, { type: 'sine', gain: 0.1 } ); tone( 186, 440, 0.55, { type: 'sine', gain: 0.1, at: 0.03 } ); },
	unlock() { [ 392, 523, 784 ].forEach( ( f, i ) => tone( f, f, 0.22, { gain: 0.18, at: i * 0.07 } ) ); },
	boo() { tone( 520, 260, 0.7, { type: 'sine', gain: 0.16 } ); tone( 545, 250, 0.75, { type: 'sine', gain: 0.12, at: 0.04 } ); },
	tick() { tone( 520, 520, 0.12, { type: 'square', gain: 0.1 } ); },
	go() { tone( 1040, 1040, 0.4, { type: 'square', gain: 0.12 } ); },
	goal() { [ 523, 659, 784, 1047, 1319 ].forEach( ( f, i ) => tone( f, f, 0.32, { gain: 0.2, at: i * 0.085 } ) ); },
	/** a mine; near: 0 … 1 */
	boom( near ) {

		if ( ! ctx || ctx.state !== 'running' ) return;
		const s = ctx.currentTime, k = 0.15 + 0.85 * near, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
		src.buffer = noise; f.type = 'lowpass'; f.frequency.setValueAtTime( 500 + 3500 * near, s ); f.frequency.exponentialRampToValueAtTime( 90, s + 0.7 );
		g.gain.setValueAtTime( 0.9 * k, s ); g.gain.exponentialRampToValueAtTime( 0.001, s + 0.8 );
		src.connect( f ).connect( g ).connect( out ); src.start( s, Math.random() ); src.stop( s + 0.85 );
		tone( 130, 32, 0.5, { type: 'sine', gain: 0.55 * k } );

	},
	fall() { tone( 700, 90, 0.8, { gain: 0.2 } ); },
	over() { [ 440, 370, 311 ].forEach( ( f, i ) => tone( f, f * 0.97, 0.3, { gain: 0.18, at: i * 0.2 } ) ); }
};
