"""Run with Python, optionally passing the Blender binary to simplify dense hulls."""
from pathlib import Path
import io, json, struct, subprocess, sys
from PIL import Image
root=Path(__file__).resolve().parents[1]/'assets/models'
rows=json.loads(subprocess.check_output(['node','-e',"console.log(JSON.stringify(require('./src/roster.js').additions))"]))
for _,name,*_ in rows:
	src=root/'wholock'/(name+'.glb')
	out=root/'runtime'/(name+'.glb')
	out.parent.mkdir(exist_ok=True,parents=True)
	if out.exists() and out.stat().st_mtime>=src.stat().st_mtime and out.stat().st_size<11000000:continue
	data=src.read_bytes()
	n=struct.unpack_from('<I',data,12)[0]
	d=json.loads(data[20:20+n])
	if len(sys.argv)>1 and len(data)-sum(d['bufferViews'][i['bufferView']]['byteLength'] for i in d.get('images',[]))>5500000:
		subprocess.run([sys.argv[1],'-b','--factory-startup','-t','5','-P','tools/reduce.py','--','--asset',name],check=True)
		if out.exists():
			data=out.read_bytes()
			n=struct.unpack_from('<I',data,12)[0]
			d=json.loads(data[20:20+n])
	images={i['bufferView']:i for i in d.get('images',[])}
	buf=bytearray()
	for idx,v in enumerate(d['bufferViews']):
		a=28+n+v.get('byteOffset',0)
		b=data[a:a+v['byteLength']]
		if idx in images and len(b)>45000:
			im=Image.open(io.BytesIO(b)).convert('RGBA')
			im.thumbnail((1024,1024),Image.Resampling.LANCZOS)
			tmp=io.BytesIO()
			if im.getextrema()[3][0]<255:
				im.save(tmp,'PNG')
				mime='image/png'
			else:
				im.convert('RGB').save(tmp,'JPEG',quality=88)
				mime='image/jpeg'
			if tmp.tell()<len(b):
				b=tmp.getvalue()
				images[idx]['mimeType']=mime
		buf.extend(bytes(-len(buf)%4))
		v.update(byteOffset=len(buf),byteLength=len(b))
		buf.extend(b)
	buf.extend(bytes(-len(buf)%4))
	d['buffers']=[dict(byteLength=len(buf))]
	h=json.dumps(d,separators=(',',':')).encode()
	h+=b' '*(-len(h)%4)
	out.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(h)+len(buf),len(h),b'JSON')+h+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
	print(name,len(buf),flush=True)
