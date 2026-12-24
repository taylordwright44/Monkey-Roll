// Voice chat, over the players' own WebRTC connections (from cel-coop's voice.js, without its proximity mode: everyone's
// heard at full volume). The microphone's track is added to each player's RTCPeerConnection, and theirs arrive on it.
//
// Netlib has no voice API: this uses its Peer's `conn` (the RTCPeerConnection; public in its index.d.ts) and relies on it
// renegotiating when a track is added (netlib.js 0.0.21). A Netlib update may change that: look here first.
//
//   const voice = createVoice( { transport, session } )      session.config.voice: the host's switch
//   voice.update()   each frame: who's talking          voice.talk( on )   push-to-talk
//   voice.input = 'ptt' | 'open' | 'off'                 voice.volume = 0 … 2     voice.mute( id, on ), voice.muted( id )
//   voice.state: 'none' (switched off) | 'unavailable' (no WebRTC here: tests) | 'idle' | 'asking' | 'denied' | 'ready'

const SPEAK_LEVEL = 0.012; // RMS: someone's talking above it

export function createVoice( { transport, session } ) {

	const peers = new Map(); // id → { conn, sender }
	const remotes = new Map(); // id → { stream, el, source, gain, analyser, buf, heard }
	const mutedIds = new Set();
	let ctx = null, master = null, mic = null, micTrack = null, micAnalyser = null, micBuf = null, mySpoke = 0, closed = false;
	let state = transport.peerConnection ? 'idle' : 'unavailable', input = 'ptt', holding = false, volume = 1, asking = null;
	const on = () => session.config.voice !== false;

	// the audio graph: made on the first gesture (a browser starts audio only after one)
	const audio = () => {

		if ( ! ctx ) { ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = volume; master.connect( ctx.destination ); }
		if ( ctx.state === 'suspended' ) ctx.resume().catch( () => {} );
		return ctx;

	};
	const gesture = () => { if ( on() && state !== 'unavailable' ) audio(); };
	for ( const t of [ 'pointerdown', 'keydown', 'touchstart' ] ) addEventListener( t, gesture, { capture: true } );

	const askMic = () => {

		if ( mic || asking || state === 'unavailable' ) return asking;
		if ( ! navigator.mediaDevices ) { state = 'denied'; return null; } // (a page not on https or localhost)
		state = 'asking';
		return asking = navigator.mediaDevices.getUserMedia( { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false } ).then( ( s ) => {

			if ( closed ) { s.getTracks().forEach( ( t ) => t.stop() ); return; }
			mic = s; micTrack = s.getAudioTracks()[ 0 ]; micTrack.enabled = false;
			micAnalyser = audio().createAnalyser(); micAnalyser.fftSize = 512; micBuf = new Float32Array( 512 );
			ctx.createMediaStreamSource( s ).connect( micAnalyser );
			state = 'ready';
			sync();

		} ).catch( ( e ) => { console.warn( 'microphone:', e ); state = 'denied'; } ).finally( () => { asking = null; } );

	};

	const transmitting = () => !! micTrack && on() && ( input === 'open' || ( input === 'ptt' && holding ) );
	const applyTx = () => { if ( micTrack ) micTrack.enabled = transmitting(); };

	// a voice arriving: through an (unheard) audio element — Chrome plays a remote WebRTC stream into Web Audio only while
	// an element holds it — then its own gain (mute), into the master volume
	const hear = ( id, stream ) => {

		audio();
		const old = remotes.get( id );
		if ( old && old.stream.getAudioTracks()[ 0 ] === stream.getAudioTracks()[ 0 ] ) return;
		old?.source.disconnect();
		const el = new Audio(); el.srcObject = stream; el.muted = true; el.play().catch( () => {} );
		const source = ctx.createMediaStreamSource( stream ), gain = ctx.createGain(), analyser = ctx.createAnalyser();
		analyser.fftSize = 512;
		source.connect( analyser ); source.connect( gain ).connect( master );
		gain.gain.value = mutedIds.has( id ) ? 0 : 1;
		remotes.set( id, { stream, el, source, gain, analyser, buf: new Float32Array( 512 ), heard: 0 } );

	};
	const drop = ( id ) => {

		const r = remotes.get( id );
		if ( r ) { r.source.disconnect(); r.gain.disconnect(); r.el.srcObject = null; remotes.delete( id ); }
		const p = peers.get( id );
		if ( p?.sender && p.conn.connectionState !== 'closed' ) { try { p.conn.removeTrack( p.sender ); } catch { /* closed */ } }
		peers.delete( id );

	};

	// the connections: each admitted player's: listen for their voice; send mine while voice is on (the track's added
	// once: Netlib renegotiates; then only enabled and disabled)
	function sync() {

		if ( state === 'unavailable' || closed ) return;
		const ids = new Set( session.members.map( ( m ) => m.id ).filter( ( id ) => id !== session.me ) );
		for ( const id of [ ...peers.keys() ] ) if ( ! ids.has( id ) ) drop( id );
		for ( const id of ids ) {

			const conn = transport.peerConnection( id );
			if ( ! conn || conn.connectionState === 'closed' ) { if ( peers.has( id ) ) drop( id ); continue; }
			let p = peers.get( id );
			if ( p && p.conn !== conn ) { drop( id ); p = null; }
			if ( ! p ) {

				peers.set( id, p = { conn, sender: null } );
				conn.addEventListener( 'track', ( e ) => { if ( e.track.kind === 'audio' && ! closed ) hear( id, e.streams[ 0 ] ?? new MediaStream( [ e.track ] ) ); } );
				// (a track that came before this listener: picked up from the receivers)
				for ( const r of conn.getReceivers() ) if ( r.track?.kind === 'audio' && r.track.readyState === 'live' && ! remotes.has( id ) ) hear( id, new MediaStream( [ r.track ] ) );

			}
			if ( on() && micTrack && ! p.sender ) p.sender = conn.addTrack( micTrack, mic );
			else if ( ! on() && p.sender ) { try { conn.removeTrack( p.sender ); } catch { /* closed */ } p.sender = null; }

		}
		applyTx();

	}
	const timer = setInterval( sync, 500 );
	session.on( 'roster', sync );
	session.on( 'config', () => { if ( on() && input === 'open' ) askMic(); sync(); } );
	const rms = ( an, buf ) => { an.getFloatTimeDomainData( buf ); let s = 0; for ( const v of buf ) s += v * v; return Math.sqrt( s / buf.length ); };

	return {
		get state() { return on() ? state : 'none'; },
		get transmitting() { return transmitting(); },
		get speaking() { return transmitting() && performance.now() - mySpoke < 300; },
		get input() { return input; },
		set input( v ) { input = v; if ( v === 'open' && on() ) askMic(); applyTx(); },
		get volume() { return volume; },
		set volume( v ) { volume = v; if ( master ) master.gain.value = v; },
		talk( v ) { holding = v; if ( v && on() && input === 'ptt' && ! mic ) askMic(); applyTx(); },
		mute( id, v = ! mutedIds.has( id ) ) { if ( v ) mutedIds.add( id ); else mutedIds.delete( id ); const r = remotes.get( id ); if ( r ) r.gain.gain.value = v ? 0 : 1; },
		muted: ( id ) => mutedIds.has( id ),
		talking: ( id ) => { const r = remotes.get( id ); return !! r && ! mutedIds.has( id ) && performance.now() - r.heard < 300; },
		update() {

			if ( ! ctx || ! on() ) return;
			const now = performance.now();
			for ( const r of remotes.values() ) if ( rms( r.analyser, r.buf ) > SPEAK_LEVEL ) r.heard = now;
			if ( micAnalyser && transmitting() && rms( micAnalyser, micBuf ) > SPEAK_LEVEL ) mySpoke = now;

		},
		close() {

			closed = true; clearInterval( timer );
			for ( const t of [ 'pointerdown', 'keydown', 'touchstart' ] ) removeEventListener( t, gesture, { capture: true } );
			for ( const id of new Set( [ ...peers.keys(), ...remotes.keys() ] ) ) drop( id );
			mic?.getTracks().forEach( ( t ) => t.stop() ); mic = micTrack = null;
			ctx?.close().catch( () => {} ); ctx = null;

		},
		get remotes() { return remotes; } // (tests)
	};

}
