# Makes public/models/monkey.glb and ball.glb from the downloaded sources (Blender, no window):
#   blender -b --disable-autoexec --python tools/make-models.py -- <monkey .blend> <Ball_mesh.fbx> <out folder>
# The monkey: 116,000 vertices down to about 9,000 (its weights kept), its eyes joined on to the head bone, its
# textures made smaller, its bones as they were (src/render/monkey.js moves them). The ball: as it is, one unit wide.
import bpy, sys, os
src, ball, out = sys.argv[ sys.argv.index( '--' ) + 1 : ][ :3 ]
os.makedirs( out, exist_ok = True )

bpy.ops.wm.open_mainfile( filepath = src )
arm = next( o for o in bpy.data.objects if o.type == 'ARMATURE' )
for b in arm.pose.bones:
    for c in list( b.constraints ): b.constraints.remove( c )
arm.data.pose_position = 'REST'
body = bpy.data.objects[ 'Monkey' ]
def only( o ):
    bpy.ops.object.select_all( action = 'DESELECT' ); o.select_set( True ); bpy.context.view_layer.objects.active = o
only( body )
d = body.modifiers.new( 'Fewer', 'DECIMATE' ); d.ratio = 0.075
bpy.ops.object.modifier_move_to_index( modifier = 'Fewer', index = 0 )
bpy.ops.object.modifier_apply( modifier = 'Fewer' )
for e in [ o for o in bpy.data.objects if o.name.startswith( 'Blue Eye' ) ]:
    only( e )
    d = e.modifiers.new( 'Fewer', 'DECIMATE' ); d.ratio = 0.2
    bpy.ops.object.modifier_apply( modifier = 'Fewer' )
    m = e.matrix_world.copy(); e.parent = None; e.matrix_world = m
    e.vertex_groups.clear()
    e.vertex_groups.new( name = 'spine.006' ).add( range( len( e.data.vertices ) ), 1.0, 'REPLACE' )
    mod = e.modifiers.new( 'Armature', 'ARMATURE' ); mod.object = arm
    e.parent = arm; e.matrix_parent_inverse = arm.matrix_world.inverted()
for i in bpy.data.images:
    if i.size[ 0 ] > 1: i.scale( *( [ 512, 512 ] if 'Eye' in i.name else [ 1024, 1024 ] ) )
for o in bpy.data.objects:
    if o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = True
arm.data.pose_position = 'POSE'
print( 'MONKEY', len( body.data.vertices ) )
bpy.ops.export_scene.gltf( filepath = os.path.join( out, 'monkey.glb' ), export_format = 'GLB', export_animations = False, export_image_format = 'WEBP', export_image_quality = 85, export_yup = True )

bpy.ops.wm.read_factory_settings( use_empty = True )
bpy.ops.import_scene.fbx( filepath = ball )
b = next( o for o in bpy.data.objects if o.type == 'MESH' )
only( b )
bpy.ops.object.transform_apply( location = True, rotation = True, scale = True )
for i, m in enumerate( b.data.materials ):
    c = [ v.co for p in b.data.polygons if p.material_index == i for v in [ b.data.vertices[ k ] for k in p.vertices ] ]
    print( 'BALL', m.name, [ ( round( min( v[ a ] for v in c ), 3 ), round( max( v[ a ] for v in c ), 3 ) ) for a in range( 3 ) ] )
bpy.ops.export_scene.gltf( filepath = os.path.join( out, 'ball.glb' ), export_format = 'GLB', export_yup = True )
