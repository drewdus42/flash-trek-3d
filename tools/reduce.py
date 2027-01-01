"""Blender background build for the dense static GLBs. Originals stay in wholock/.
Run blender -b --factory-startup --python-exit-code 1 -P tools/reduce.py
"""
import bpy, json, math, struct, sys
from pathlib import Path
import numpy as np
from mathutils.bvhtree import BVHTree
import subprocess
def smaller_texture(data, mime):
	# Reduce large dock maps for the normal top-down game view.
	if len(data)<45000: return data
	if mime not in ('image/jpeg','image/png'): return data
	codec = ['-c:v','png','-compression_level','9'] if mime=='image/png' else ['-c:v','mjpeg','-q:v','3']
	cmd=['ffmpeg','-hide_banner','-loglevel','error','-i','pipe:0','-vf','scale=iw/2:ih/2:flags=lanczos','-frames:v','1',*codec,'-f','image2pipe','pipe:1']
	result=subprocess.run(cmd,input=bytes(data),stdout=subprocess.PIPE,check=True,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
	return result.stdout if 0<len(result.stdout)<len(data) else data

root = Path(__file__).resolve().parents[1] / 'assets/models'
budgets = {
	'type_1_drydock_star_trek': 200000,
	'uss_essex_ncc-1952_star_trek_fan_design_ship': 88000,
	'uss_zheng_he': 65000,
	'star_trek_dedication_class_starship': 66000,
	'uss_voyager_4k_textures_star_trek_intrepid': 68000,
	'prometheus_nx_59650': 58000,
	'odessey_class__enterprise_f': 60000,
}
def flat(a): return np.ascontiguousarray(a.reshape(-1))
def simplify(pos, idx, uv, ratio):
	# Rejoin split normals before collapsing edges, keeping UVs on corners.
	vertices, remap = np.unique(pos, axis=0, return_inverse=True)
	faces = np.int32(remap.reshape(-1)[idx])
	valid = (faces[:,0]!=faces[:,1]) & (faces[:,1]!=faces[:,2]) & (faces[:,2]!=faces[:,0])
	faces = faces[valid]
	if len(faces)<100: return None
	mesh = bpy.data.meshes.new('source')
	mesh.vertices.add(len(vertices))
	mesh.vertices.foreach_set('co',flat(vertices))
	mesh.loops.add(faces.size)
	mesh.loops.foreach_set('vertex_index',flat(faces))
	mesh.polygons.add(len(faces))
	mesh.polygons.foreach_set('loop_start',np.arange(0,faces.size,3,dtype=np.int32))
	mesh.update(calc_edges=True)
	if uv is not None:
		layer = mesh.uv_layers.new()
		layer.uv.foreach_set('vector',flat(uv[idx[valid]]))
	mesh.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
	mesh.set_sharp_from_angle(angle=math.radians(44))
	obj = bpy.data.objects.new('Hull',mesh)
	bpy.context.collection.objects.link(obj)
	mod = obj.modifiers.new('Simplify','DECIMATE')
	mod.ratio = max(ratio,64/len(faces))
	mod.use_collapse_triangulate = True
	try:
		result = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
		if not len(result.polygons): return None
		n = len(result.loops)
		verts = np.empty((len(result.vertices),3),np.float32)
		result.vertices.foreach_get('co',verts.reshape(-1))
		# Planar edge collapses sometimes extrapolate well beyond the hull.
		# Constrain any outliers to the closest original surface.
		bvh=BVHTree.FromPolygons(vertices.tolist(),faces.tolist(),all_triangles=True)
		eps=np.ptp(vertices,axis=0).max()*.001
		for k,co in enumerate(verts):
			pt,_,_,d=bvh.find_nearest(co)
			if pt is not None and d>eps: verts[k]=pt
		np.clip(verts,vertices.min(0),vertices.max(0),out=verts)
		vi = np.empty(n,np.int32)
		result.loops.foreach_get('vertex_index',vi)
		normals = np.empty((n,3),np.float32)
		result.corner_normals.foreach_get('vector',normals.reshape(-1))
		parts = [verts[vi],np.round(normals,5)]
		if uv is not None:
			coords = np.empty((n,2),np.float32)
			result.uv_layers[0].uv.foreach_get('vector',coords.reshape(-1))
			parts.append(np.round(coords,6))
		new, inv = np.unique(np.column_stack(parts),axis=0,return_inverse=True)
		tri = np.empty((len(result.loop_triangles),3),np.int32)
		result.loop_triangles.foreach_get('loops',tri.reshape(-1))
		assert np.isfinite(new).all()
		return new, inv.reshape(-1)[tri]
	finally:
		bpy.data.objects.remove(obj,do_unlink=True)
		bpy.data.meshes.remove(mesh)

def build(src, target):
	data = src.read_bytes()
	size = struct.unpack_from('<I',data,12)[0]
	doc = json.loads(data[20:20+size])
	assert 'skins' not in doc
	doc.pop('animations',None)  # runtime uses the static pose
	raw = memoryview(data)[28+size:]
	def original(i):
		v = doc['bufferViews'][i]
		start = v.get('byteOffset',0)
		return raw[start:start+v['byteLength']]
	def array(i):
		a = doc['accessors'][i]
		buf = a['bufferView']
		dtype=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']])
		n={'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']]
		stride=doc['bufferViews'][buf].get('byteStride',n*dtype.itemsize)
		return np.ndarray((a['count'],n),dtype,original(buf),a.get('byteOffset',0),(stride,dtype.itemsize)).reshape(-1)
	def check_uv(d):
		if isinstance(d,list):
			for c in d: check_uv(c)
		if isinstance(d,dict):
			assert not d.get('texCoord')
			for c in d.values(): check_uv(c)
	if '--asset' in sys.argv:
		# These exports duplicate UV0 for the lighting channels except for
		# a secondary ambient occlusion unwrap. Drop the baked AO at low LOD.
		for m in doc['materials']:
			m.pop('occlusionTexture',None)
			for group in [m,m.get('pbrMetallicRoughness',{}),*m.get('extensions',{}).values()]:
				for slot in group.values():
					if isinstance(slot,dict):slot.pop('texCoord',None)
	check_uv(doc['materials'])
	views,accessors,output = [],[],bytearray()
	def add_view(b):
		output.extend(bytes(-len(output)%4))
		views.append(dict(buffer=0,byteOffset=len(output),byteLength=len(b)))
		output.extend(b)
		return len(views)-1
	def add_normal(a):
		# KHR_mesh_quantization uses a four-byte vertex stride for signed XYZ.
		for field in ('extensionsUsed','extensionsRequired'):
			if 'KHR_mesh_quantization' not in doc.setdefault(field,[]):
				doc[field].append('KHR_mesh_quantization')
		data=np.zeros((len(a),4),dtype=np.int8)
		data[:,:3]=np.rint(np.clip(a,-1,1)*127).astype(np.int8)
		view=add_view(data.tobytes())
		views[view].update(byteStride=4,target=34962)
		accessors.append(dict(bufferView=view,count=len(a),componentType=5120,normalized=True,type='VEC3'))
		return len(accessors)-1
	def add(a,kind):
		acc = dict(bufferView=add_view(a.tobytes()),count=len(a),componentType=5126,type=kind)
		if kind=='VEC3':
			acc.update(min=a.min(0).tolist(),max=a.max(0).tolist())
		if kind=='SCALAR': acc['componentType']=5123 if a.itemsize==2 else 5125
		accessors.append(acc)
		return len(accessors)-1
	for image in doc.get('images',[]):
		b=original(image['bufferView'])
		if src.stem.startswith('type_1'): b=smaller_texture(b,image['mimeType'])
		image['bufferView']=add_view(b)
	prims = [p for mesh in doc['meshes'] for p in mesh['primitives']]
	before = sum(doc['accessors'][p['indices']]['count']//3 for p in prims if p.get('mode',4)==4)
	ratio = target/before
	after = 0
	for p in prims:
		assert p.get('mode',4) in [1,4] and 'targets' not in p
		line=p.get('mode')==1
		attrs = p['attributes']
		pos = array(attrs['POSITION']).reshape(-1,3)
		idx = array(p['indices']).reshape(-1,2 if line else 3)
		uv = array(attrs['TEXCOORD_0']).reshape(-1,2) if 'TEXCOORD_0' in attrs else None
		part_ratio=ratio
		if src.stem.startswith('uss_essex'):
			# Most source polygons are in the docked shuttles and engine bulbs.
			matname=doc['materials'][p['material']].get('name','')
			part_ratio=.025 if matname=='Default' or 'Bulb' in matname else .34
		simple = simplify(pos,idx,uv,part_ratio) if not line and len(idx)>210 else None
		if simple is not None:
			v,idx = simple
			pos,norm = v[:,:3],v[:,3:6]
			if uv is not None: uv = v[:,6:8]
		else: norm = array(attrs['NORMAL']).reshape(-1,3) if 'NORMAL' in attrs else None
		p['attributes'] = dict(POSITION=add(pos,'VEC3'))
		if norm is not None: p['attributes']['NORMAL']=add_normal(norm)
		if uv is not None: p['attributes']['TEXCOORD_0']=add(uv,'VEC2')
		p['indices']=add(flat(idx).astype('<u2' if len(pos)<65536 else '<u4'),'SCALAR')
		if not line: after+=len(idx)
	output.extend(bytes(-len(output)%4))
	doc.update(accessors=accessors,bufferViews=views,buffers=[dict(byteLength=len(output))])
	doc['asset']['generator']='Meridian static mesh reduction / Blender '+bpy.app.version_string
	header=json.dumps(doc,separators=(',',':')).encode()
	header+=b' '*(-len(header)%4)
	assert 0<after<before
	out=root/'runtime'/src.relative_to(root/'wholock')
	out.parent.mkdir(exist_ok=True,parents=True)
	with out.open('wb') as f:
		f.write(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(output),len(header),b'JSON'))
		f.write(header)
		f.write(struct.pack('<I4s',len(output),b'BIN\0'))
		f.write(output)
	print(src.stem, before, '->',after, 'triangles,',round(len(data)/1e6,2),'->',round(out.stat().st_size/1e6,2),'MB',flush=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
only=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
if only and only[0]=='--asset':
	build(root/'wholock'/(only[1]+'.glb'),60000)
for stem,budget in reversed(budgets.items()):
	if only and stem not in only: continue
	build(root/'wholock'/'Federation'/(stem+'.glb'),budget)
