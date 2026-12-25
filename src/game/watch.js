/** who to watch, of those still at it: the same one, or `step` on from them (round again at the ends); whoever's first if they're gone */
export function watched( on, id, step = 0 ) {

	const i = on.findIndex( ( o ) => o.id === id );
	return i < 0 ? on[ 0 ] : on[ ( ( i + step ) % on.length + on.length ) % on.length ];

}
