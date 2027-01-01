"""Blender 5 background import for the user-supplied OBJ bundles without MTL files."""
import bpy, zipfile, tempfile, traceback, math
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'assets/models/wholock'
names='autolycus excalibur typhoon fleet_operations jupiter luna maputo onaca phalanx roanoke sol_station temporal_research terran_hangar unimatrix protostar_nx theurgy waldeinsamkeit'.split()
archives=sorted(root.rglob('*.zip'))
assert len(archives)==len(names)
for path,name in zip(archives,names):
	try:
		out=root/{'terran_hangar':'Terran','unimatrix':'Borg'}.get(name,'Federation')/(name+'.glb')
		if out.exists():continue
		out.parent.mkdir(exist_ok=True)
		bpy.ops.wm.read_factory_settings(use_empty=True)
		with tempfile.TemporaryDirectory() as tmp,zipfile.ZipFile(path) as z:
			files=z.namelist()
			assert all(Path(f).name==f and ':' not in f for f in files)
			z.extractall(tmp)
			mats={}
			for i in range(sum(f.endswith('.obj') for f in files)):
				yup=name in ('sol_station','typhoon','protostar_nx','theurgy','waldeinsamkeit')
				bpy.ops.wm.obj_import(filepath=str(Path(tmp)/f'model_{i}.obj'),forward_axis='NEGATIVE_Z' if yup else 'NEGATIVE_Y',up_axis='Y' if yup else 'Z')
				o=bpy.context.object
				if name=='typhoon':o.rotation_euler.z=math.pi/2
				key=str(i+1) if name in ('autolycus','luna') else '1'
				if name=='unimatrix':key=f'Borg_{i+1}'
				if name=='excalibur':key='Ex1'
				if name=='typhoon':key=['F_TyphoonR','F_TyphoonRLogo'][i]
				if name=='protostar_nx':key=['Protostar_Diffuse','Registry_Protostar'][i]
				if name=='waldeinsamkeit':key=next(f[:-4] for f in files if ('secondary' if i==0 else 'primary') in f and 'diffuse' in f)
				if key not in mats:
					m=mats[key]=bpy.data.materials.new(key)
					m.use_nodes=True
					tree=m.node_tree
					bs=tree.nodes.get('Principled BSDF')
					bs.inputs['Base Color'].default_value=(.24,.29,.36,1)
					bs.inputs['Metallic'].default_value=.25
					for f,socket in [(key+'.png','Base Color'),(next((x for x in [key+'ci.png',key+'ic.png',key+'cic.png',key+'_Illum2.png','Protostar_Emissive.png' if key=='Protostar_Diffuse' else ''] if x in files),''),'Emission Color')]:
						if f in files:
							n=tree.nodes.new('ShaderNodeTexImage')
							n.image=bpy.data.images.load(str(Path(tmp)/f))
							n.image.scale(min(n.image.size[0],1024),min(n.image.size[1],1024))
							tree.links.new(n.outputs[0],bs.inputs[socket])
							if socket=='Emission Color':bs.inputs['Emission Strength'].default_value=.5
							elif key in ('Registry_Protostar','F_TyphoonRLogo'):tree.links.new(n.outputs[1],bs.inputs['Alpha'])
				o.data.materials.clear()
				o.data.materials.append(mats[key])
			total=sum(len(o.data.polygons) for o in bpy.context.scene.objects)
			if total>95000:
				for o in bpy.context.scene.objects:
					if len(o.data.polygons)>500:
						bpy.context.view_layer.objects.active=o
						bpy.ops.object.select_all(action='DESELECT')
						o.select_set(True)
						bpy.ops.object.mode_set(mode='EDIT')
						bpy.ops.mesh.select_all(action='SELECT')
						bpy.ops.mesh.remove_doubles(threshold=.00001)
						bpy.ops.object.mode_set(mode='OBJECT')
						o.modifiers.new('LOD','DECIMATE').ratio=80000/total
			bpy.ops.export_scene.gltf(filepath=str(out),export_apply=True,export_image_format='AUTO')
			print('DONE',name,total,out.stat().st_size,flush=True)
	except Exception:traceback.print_exc()
