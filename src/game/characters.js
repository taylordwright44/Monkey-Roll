// Who can be in the ball. feet: how far below the ball's middle they stand (m, in a ball of 0.62 m as they were made for);
// fur: the things of theirs that can be another colour: [ which, its name ];
// once: where their leaps begin and how fast they're played, where not as the monkey's (render/moves.js)
export const CHARACTERS = {
	monkey: { name: 'Monkey', feet: - 0.475, fur: [ [ 'fur', 'Fur' ], [ 'fur2', 'Face, belly, hands and feet' ] ] },
	snailcat: { name: 'Snailcat', feet: - 0.35, fur: [ [ 'fur', 'Shell' ], [ 'fur3', 'Shell swirl' ], [ 'fur2', 'Fur' ] ], once: { Jump: [ 0.3, 1.1 ], Super_Jump: [ 0.3, 1.35 ] } }
};
export const known = ( id ) => ( Object.hasOwn( CHARACTERS, id ?? '' ) ? id : 'monkey' );
