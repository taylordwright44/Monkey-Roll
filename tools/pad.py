# A pretend Xbox controller, plugged in for as long as this runs (Linux; needs to be let write /dev/uinput). In: "b a 1", "x lx -1". Out: "rumble <heavy> <light>".
import fcntl, os, struct, sys, threading
W = lambda n, s: 1 << 30 | s << 16 | 0x55 << 8 | n
RW = lambda n, s: 3 << 30 | s << 16 | 0x55 << 8 | n
B = dict( a=0x130, b=0x131, x=0x133, y=0x134, lb=0x136, rb=0x137, view=0x13a, menu=0x13b, ls=0x13d, rs=0x13e )
X = dict( lx=0, ly=1, lt=2, rx=3, ry=4, rt=5, dx=16, dy=17 )
f = os.open( '/dev/uinput', os.O_RDWR )
for e in ( 1, 3, 0x15 ): fcntl.ioctl( f, W( 100, 4 ), e )
for k in ( *B.values(), 0x13c ): fcntl.ioctl( f, W( 101, 4 ), k )
fcntl.ioctl( f, W( 107, 4 ), 0x50 )
for n, c in X.items():
	lo, hi = ( 0, 255 ) if n in ( 'lt', 'rt' ) else ( -1, 1 ) if n[ 0 ] == 'd' else ( -32768, 32767 )
	fcntl.ioctl( f, W( 103, 4 ), c ); fcntl.ioctl( f, W( 4, 28 ), struct.pack( 'Hxx6i', c, 0, lo, hi, 0, 0, 0 ) )
fcntl.ioctl( f, W( 3, 92 ), struct.pack( '4H80sI', 3, 0x045e, 0x028e, 0x110, b'Microsoft X-Box 360 pad', 16 ) )
fcntl.ioctl( f, 0x5501 )
say = lambda t: print( t, flush=True )
def feel():
	had = {}
	while True:
		_, _, t, c, v = struct.unpack( 'qqHHi', os.read( f, 24 ) )
		if t == 0x101 and c == 1:
			q = bytearray( 104 ); struct.pack_into( 'I', q, 0, v ); fcntl.ioctl( f, RW( 200, 104 ), q )
			i = struct.unpack_from( 'h', q, 10 )[ 0 ]; had[ i ] = struct.unpack_from( 'HH', q, 24 ); struct.pack_into( 'i', q, 4, 0 ); fcntl.ioctl( f, W( 201, 104 ), q )
		elif t == 0x101 and c == 2:
			q = bytearray( 12 ); struct.pack_into( 'I', q, 0, v ); fcntl.ioctl( f, RW( 202, 12 ), q ); fcntl.ioctl( f, W( 203, 12 ), q )
		elif t == 0x15 and c in had: say( 'rumble %.2f %.2f' % tuple( z / 65535 for z in had[ c ] ) if v else 'rumble 0 0' )
threading.Thread( target=feel, daemon=True ).start(); say( 'ready' )
for l in sys.stdin:
	k, n, v = l.split(); v = float( v )
	t, c, v = ( 1, B[ n ], int( v ) ) if k == 'b' else ( 3, X[ n ], int( v * 255 ) if n in ( 'lt', 'rt' ) else int( v ) if n[ 0 ] == 'd' else int( v * 32767 ) )
	for e in ( ( t, c, v ), ( 0, 0, 0 ) ): os.write( f, struct.pack( 'qqHHi', 0, 0, *e ) )
fcntl.ioctl( f, 0x5502 )
