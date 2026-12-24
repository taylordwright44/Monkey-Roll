// The places: light, sky, the land's colours and shapes, the stage's tiles.
export const THEMES = {
	meadow: {
		sun: [ 0.45, 0.72, 0.35 ], sunCol: 0xfff0d0, strength: 3, zenith: 0x2f7fdc, horizon: 0xcfeaf6, golden: 0, cover: 0.52, haze: 420, fill: [ 0xa8cff5, 0x58704a, 1.35 ],
		ground: 0x5b8f35, rock: 0x8a8f86, cap: 0xf4f8ff, capAt: 95, grass: 0x6aa23a, blades: 1, land: 'hills',
		trees: [ 'round', 'round', 'pine' ], leaves: [ 0x5f9e38, 0x7fb53e, 0x4c8a3a, 0x93b847 ], pines: [ 0x2c6a3c, 0x37763f ],
		tiles: { tileA: 0x3fb6e8, tileB: 0xe9f7ff, moveA: 0xff9d2e, moveB: 0xffe3ab, side: 0x2b6fb0, rail: 0xffd23f, wall: 0xf25c54, bumper: 0xff4d8d }
	},
	canyon: {
		sun: [ - 0.6, 0.36, 0.5 ], sunCol: 0xffc98a, strength: 3.1, zenith: 0x4a7fc4, horizon: 0xffdcb0, golden: 0.75, mottle: 0.7, cover: 0.42, haze: 460, fill: [ 0xd8c0c8, 0x8a5a3a, 1.35 ],
		ground: 0xc98a4e, rock: 0xb0563a, cap: 0xdf9a5e, capAt: 60, grass: 0xb9a04a, blades: 0.35, land: 'mesas',
		trees: [ 'cactus', 'rock', 'cactus' ], leaves: [ 0x5d8a45, 0x6f9950 ], pines: [ 0xb0563a, 0xc26a44 ],
		tiles: { tileA: 0xe8623c, tileB: 0xffe2b8, moveA: 0x2fb5a8, moveB: 0xc9fff3, side: 0x8e3626, rail: 0xffc53d, wall: 0x3a6ea5, bumper: 0x8f4dff }
	},
	peaks: {
		sun: [ 0.3, 0.5, - 0.6 ], sunCol: 0xfff4e4, strength: 2.7, zenith: 0x2a5fb8, horizon: 0xe3eefc, golden: 0, cover: 0.44, mottle: 0.12, haze: 380, fill: [ 0xb8d2ff, 0x8fa4c4, 1.5 ],
		ground: 0xe4edf8, rock: 0x6f7c92, cap: 0xffffff, capAt: 30, grass: 0xd3e4f2, blades: 0.5, land: 'peaks',
		trees: [ 'snowpine' ], leaves: [ 0xeaf3ff ], pines: [ 0x2f6652, 0x3a7560 ],
		tiles: { tileA: 0x7a5cff, tileB: 0xece6ff, moveA: 0xff5fa2, moveB: 0xffd9ea, side: 0x3b2f8f, rail: 0x59e0ff, wall: 0x2f7fe0, bumper: 0xff8a2b }
	}
};
