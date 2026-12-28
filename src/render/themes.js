// The places: light, sky, the land's colours and shapes, the stage's tiles. (song: one it borrows, till it has its own)
export const TILES = { ice: 0x9fdcff, iceB: 0xd9f3ff, pad: 0x3556e8, padB: 0x6fd0ff, cap: 0xa13be0, spot: 0xfff2fb, stem: 0xf3e3cf, solar: 0x1d3fb8, solarB: 0x8fc4ff, rock: 0x8d8496, rockB: 0x5c5468, boost: 0xe8362f, boostB: 0xffe14a, spook: 0x1d6f66, spookB: 0x2f9a86, glow: 0x9dffb8 }; // (unless a place has its own)
export const THEMES = {
	meadow: {
		sun: [ 0.45, 0.72, 0.35 ], sunCol: 0xffebc0, strength: 3.1, zenith: 0x1c6ae0, horizon: 0xc6e8fa, golden: 0.04, cover: 0.49, haze: 480, fill: [ 0xa8cff5, 0x6a7a4a, 1.4 ], river: - 2.6, farm: true, apart: true,
		ground: 0x5b8f35, rock: 0x8a8f86, cap: 0xf4f8ff, capAt: 95, grass: 0x6aa23a, blades: 1, land: 'hills',
		trees: [ 'round', 'round', 'round', 'pine', 'pine' ], thick: 0.02, flowers: [ 0xe83a2f, 0xffd23f, 0xffffff, 0x4f7ff0, 0xa56be8, 0xff7fb0 ], leaves: [ 0x5f9e38, 0x7fb53e, 0x4c8a3a, 0x93b847 ], pines: [ 0x2c6a3c, 0x37763f ],
		tiles: { tileA: 0x3fb6e8, tileB: 0xe9f7ff, moveA: 0xff9d2e, moveB: 0xffe3ab, side: 0x2b6fb0, rail: 0xffd23f, wall: 0xf25c54, bumper: 0xff4d8d }
	},
	canyon: {
		sun: [ - 0.6, 0.36, 0.5 ], sunCol: 0xffc98a, strength: 3.1, zenith: 0x1f74dc, horizon: 0xe9e4da, golden: 0.12, mottle: 0.5, cover: 0.44, haze: 620, fill: [ 0xd0d0e0, 0x8a6a4a, 1.4 ], river: - 2.6, water: [ 0x14998f, 0x2fc4b2 ], railway: true, strata: 1, apart: true,
		ground: 0xd9a868, rock: 0xb0563a, cap: 0xdf9a5e, capAt: 60, grass: 0xb9a04a, blades: 0.35, land: 'mesas',
		trees: [ 'cactus', 'cactus', 'cactus', 'bush', 'bush', 'rock' ], thick: 0.06, leaves: [ 0x4f9150, 0x6fa54c, 0x83ad58 ], pines: [ 0xb0563a, 0xc26a44 ],
		tiles: { plankA: 0x8a5a33, plankB: 0xc4915a, tileA: 0xe8623c, tileB: 0xffe2b8, moveA: 0x2fb5a8, moveB: 0xc9fff3, side: 0x8e3626, stem: 0xc79a4e, rail: 0xffc53d, wall: 0x3a6ea5, bumper: 0x8f4dff }
	},
	peaks: {
		sun: [ 0.3, 0.5, - 0.6 ], sunCol: 0xffeadc, strength: 2.4, zenith: 0x0c1a52, horizon: 0x6f8fd6, golden: 0, cover: - 1, stars: 0.6, aurora: 1, mottle: 0.12, haze: 480, fill: [ 0xa9c4ff, 0x8a9cd0, 1.5 ], apart: true, // (a polar evening)
		ground: 0xe4edf8, rock: 0x6f7c92, cap: 0xffffff, capAt: 30, grass: 0xd3e4f2, blades: 0.5, land: 'peaks',
		trees: [ ...Array( 12 ).fill( 'snowpine' ), 'crystals', 'igloo', 'snowman' ], near: [ ...Array( 6 ).fill( 'snowpine' ), 'crystals', 'crystals', 'igloo', 'snowman', 'snowman' ], thick: 0.1, leaves: [ 0xeaf3ff ], pines: [ 0x2f6652, 0x3a7560 ],
		crystal: [ 0x7fe3ff, 0x9fc4ff, 0xb9a8ff ], bright: [ 0xe8362f, 0x2f7fe8, 0xffb52e, 0x21b8a6, 0xff5fa2 ],
		tiles: { tileA: 0x7a5cff, tileB: 0xece6ff, moveA: 0xff5fa2, moveB: 0xffd9ea, side: 0x3b2f8f, rail: 0x59e0ff, wall: 0x2f7fe0, bumper: 0xff8a2b }
	},
	jungle: {
		sun: [ 0.35, 0.8, - 0.25 ], sunCol: 0xfff1b8, strength: 2.9, zenith: 0x2b8fc0, horizon: 0xd6f2c4, golden: 0.12, cover: 0.5, haze: 260, fill: [ 0xb9e6c0, 0x3f6a35, 1.4 ], river: - 2.6, water: [ 0x178f86, 0x37bfa8 ], sand: 0xb3a262, temple: true, // (a lost one: temple.js)
		ground: 0x3f7d2c, rock: 0x6f7a5a, cap: 0x4d8c38, capAt: 60, grass: 0x4f9a2e, blocks: true, blades: 1, land: 'jungle', seed: 51,
		trees: [ 'canopy', 'canopy', 'palm', 'fern', 'fern' ], near: [ 'fern', 'palm', 'blossom' ], thick: 0.55, flowers: [ 0xff5fa2, 0xffd23f, 0xff7a2f, 0xffffff ], bright: [ 0xff3f6e, 0xffa02e, 0xff5fc0, 0xb35cff ], leaves: [ 0x2f8a34, 0x4aa53a, 0x237a3c, 0x7bbf3a ], pines: [ 0x2c6a3c ],
		tiles: { tileA: 0x2fa66a, tileB: 0xf3e7b0, moveA: 0xb5702c, moveB: 0xe6b56a, side: 0x6b4a2b, rail: 0x8fd14a, wall: 0x9aa184, bumper: 0xff5d3b, cap: 0xf0503c, stem: 0x8a6238, pad: 0x2f9e4a, padB: 0xc6ef6a }
	},
	shrooms: { // (a hollow in an old wood by night: all the light there is, the moon's and the mushrooms' own)
		sun: [ - 0.5, 0.62, - 0.3 ], sunCol: 0xbfe0ff, strength: 1.75, zenith: 0x061428, horizon: 0x17565e, golden: 0, cover: - 1, stars: 0.8, moon: 0.12, lume: 1, haze: 240, mottle: 0.5, fill: [ 0x7fb0d8, 0x3a6a70, 1.7 ], apart: true, hollow: true, river: - 2.6, water: [ 0x0a7f8c, 0x1fc4bc ], sand: 0x2b6a68,
		ground: 0x1c4a3e, rock: 0x33415c, cap: 0x3a6a70, capAt: 70, grass: 0x23614a, blades: 0.9, land: 'hills', seed: 67,
		trees: [ 'shroom', 'shroom', 'puffs' ], near: [ 'puffs', 'puffs', 'shroom' ], thick: 0.12, leaves: [ 0x14d8c4, 0xff4fae, 0xffa02e, 0x8f5bff ], pines: [ 0xffffff ],
		tiles: { tileA: 0x8a48e0, tileB: 0xffe2f6, moveA: 0x22b8a6, moveB: 0xc6fff2, side: 0x4a2f8a, rail: 0xffb52e, wall: 0xe04fa8, bumper: 0x21c0e8, cap: 0xff3f8e, stem: 0xffeedd }
	},
	breezy: { // (sunny green hills over checkered earth)
		sun: [ 0.4, 0.75, - 0.4 ], sunCol: 0xfff6d8, strength: 3.1, zenith: 0x1f6fe5, horizon: 0xbfe9ff, golden: 0, cover: 0.5, haze: 460, fill: [ 0xaedcff, 0x5d7a3a, 1.4 ],
		ground: 0x4fae35, rock: 0xb0713a, cap: 0x6cc24a, capAt: 90, grass: 0x58c03a, blades: 1, land: 'hills', seed: 83, sea: - 3.4,
		trees: [ 'palm', 'palm', 'round', 'bloom', 'bloom' ], near: [ 'bloom', 'bloom', 'palm' ], thick: 0.2, leaves: [ 0x36a83a, 0x55c23f, 0x2b9440 ], pines: [ 0x2c6a3c ],
		tiles: { tileA: 0x46b83c, tileB: 0xa6e05a, moveA: 0x2f7fe8, moveB: 0xcfe8ff, side: 0xa8602c, sideB: 0xe2a052, rail: 0xffd23f, wall: 0xc9803c, bumper: 0xff4d5e, pad: 0xe8362f, padB: 0xffe9d0 }
	},
	space: { // (no land: stars, a ringed planet, rocks afloat)
		sun: [ 0.5, 0.62, 0.3 ], sunCol: 0xfff3e2, strength: 3, zenith: 0x070a24, horizon: 0x2b1a55, golden: 0, cover: - 1, haze: 1500, stars: 1, fill: [ 0x8f9cff, 0x5a3f9c, 1.7 ],
		ground: 0x000000, rock: 0x8d8496, cap: 0x000000, capAt: 90, grass: 0x000000, blades: 0, land: 'space', trees: [], leaves: [ 0xffffff ], pines: [ 0xffffff ],
		tiles: { tileA: 0x5a62d8, tileB: 0xdfe6ff, moveA: 0x6a35e0, moveB: 0x35d6e8, side: 0x2a2f78, rail: 0xff5fc8, wall: 0xd9dfee, bumper: 0xff8a2b }
	},
	carnival: { // (a fair at dusk)
		sun: [ - 0.55, 0.42, 0.45 ], sunCol: 0xffc48a, strength: 3, zenith: 0x4a3fa8, horizon: 0xffb58f, golden: 0.45, cover: 0.44, haze: 480, fill: [ 0xcdb8ff, 0x7a5a68, 1.5 ],
		ground: 0x5e9a48, rock: 0x8a7a86, cap: 0x7fb65a, capAt: 120, grass: 0x6aa84e, blades: 0.8, land: 'fair', seed: 91,
		trees: [ 'tent', 'round', 'balloons', 'round', 'stall', 'round' ], near: [ 'stall', 'balloons', 'tent' ], thick: 0.15, leaves: [ 0x5f9e48, 0x7fb550, 0x4c8a4a ], pines: [ 0x2c6a3c ], bright: [ 0xe8362f, 0x2f7fe8, 0xffb52e, 0x8f4dff, 0x21b8a6, 0xff5fa2 ],
		tiles: { tileA: 0xe5383b, tileB: 0xfff3dd, moveA: 0x2f6fe0, moveB: 0xffd23f, side: 0x8c2f39, rail: 0xffc53d, wall: 0x2f6fe0, bumper: 0xff4d8d, stem: 0xf7efe4 }
	},
	candy: { // (pink icing, sweets for trees)
		sun: [ 0.42, 0.7, - 0.38 ], sunCol: 0xfff0e2, strength: 2.7, zenith: 0x9a86f0, horizon: 0xffd3e8, golden: 0.06, cover: 0.5, haze: 420, fill: [ 0xffd9ef, 0xd08ab0, 1.5 ], apart: true,
		ground: 0xff9fc6, rock: 0xa8674a, cap: 0xfff4f8, capAt: 42, grass: 0xffb6d5, blades: 0.45, land: 'hills', seed: 29,
		trees: [ 'lolly', 'cane', 'gumdrops', 'floss', 'cupcake', 'lolly', 'floss' ], near: [ 'gumdrops', 'cane', 'lolly' ], thick: 0.12, leaves: [ 0xff5f9e, 0x5fd6c4, 0xffc845, 0xa97bff, 0x5fb4ff ], pines: [ 0xffffff ],
		tiles: { tileA: 0xff86ba, tileB: 0xfff3f8, moveA: 0x46c9b8, moveB: 0xdffff6, side: 0x8a5238, sideB: 0xa8694a, rail: 0xffd98a, wall: 0x9b7bff, bumper: 0xff3d7f, ice: 0xffc4e2, iceB: 0xfff0fa, cap: 0xff5f9e, stem: 0xfff6ec, pad: 0xff5fa2, padB: 0xfff0a8 }
	},
	sky: { // (no land either: a sea of clouds far below, and balloons)
		sun: [ 0.45, 0.62, 0.4 ], sunCol: 0xfff3da, strength: 3, zenith: 0x1f78e0, horizon: 0xd6f0ff, golden: 0, cover: 0.5, haze: 900, fill: [ 0xc6e2ff, 0xbcd0f0, 1.6 ],
		ground: 0xffffff, rock: 0xffffff, cap: 0xffffff, capAt: 90, grass: 0xffffff, blades: 0, land: 'sky', trees: [], leaves: [ 0xffffff ], pines: [ 0xffffff ],
		tiles: { tileA: 0x38a4f0, tileB: 0xf2fbff, moveA: 0xff9d2e, moveB: 0xffe9bd, side: 0x3f6fc4, sideB: 0x5a8ade, rail: 0xffc93d, wall: 0xf4583e, bumper: 0xffffff, stem: 0xfff6e6, pad: 0xff5a4a, padB: 0xffe9d0, boost: 0xf2392f, boostB: 0xffe14a }
	},
	casino: { // (a city of neon by night, no land: its towers stand about the stage)
		sun: [ 0.4, 0.68, - 0.3 ], sunCol: 0xffe2c4, strength: 2.7, zenith: 0x0d0628, horizon: 0x5a1a78, golden: 0, cover: - 1, haze: 700, stars: 0.6, fill: [ 0xc7a4ff, 0x9a4f9c, 1.75 ],
		ground: 0x000000, rock: 0x4a4260, cap: 0x000000, capAt: 90, grass: 0x000000, blades: 0, land: 'casino', trees: [], leaves: [ 0xffffff ], pines: [ 0xffffff ],
		tiles: { tileA: 0x0f8a50, tileB: 0x1fb46c, moveA: 0xc21f3a, moveB: 0xffd36a, side: 0x5a1846, sideB: 0x7a2560, rail: 0xffc73a, wall: 0x7d2fd6, bumper: 0xff2f92, stem: 0xfff8ea, pad: 0x2f6fff, padB: 0xffe14a, boost: 0xe8246c, boostB: 0xffe14a }
	},
	haunted: { // (a graveyard by moonlight, old houses with their lights on)
		sun: [ - 0.42, 0.55, 0.62 ], sunCol: 0xc9d4ff, strength: 2.5, zenith: 0x140c33, horizon: 0x5c4590, golden: 0, cover: - 1, haze: 260, mottle: 0.6, stars: 0.8, fill: [ 0xa698f0, 0x8c7cc0, 1.9 ], apart: true,
		ground: 0x3c4a4a, rock: 0x4a4260, cap: 0x5a5270, capAt: 60, grass: 0x4d6a58, blades: 0.8, land: 'hills', seed: 13,
		trees: [ 'bare', 'grave', 'bare', 'pumpkin', 'manor', 'grave', 'fence' ], near: [ 'grave', 'pumpkin', 'bare', 'fence' ], thick: 0.16, leaves: [ 0x8d86a8, 0x7a7494, 0xa09ab8 ], pines: [ 0xffffff ],
		tiles: { tileA: 0x5b3a78, tileB: 0xd8c9ea, moveA: 0x9a5b34, moveB: 0xe0a45c, side: 0x34264e, sideB: 0x46345f, rail: 0xf2a63c, wall: 0x9672b8, bumper: 0xff7a1f, stem: 0xf1e8d6, pad: 0xe8602c, padB: 0xffd98a }
	}
};
/** the song that goes with a place */
export const song = ( theme ) => THEMES[ theme ]?.song ?? theme ?? 'title';
