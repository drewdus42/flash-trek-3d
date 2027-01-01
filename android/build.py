"""Build a locally signed, offline APK with Android SDK 36 and JDK 21."""
import json, os, re, subprocess, tempfile, zipfile
from pathlib import Path
android=Path(__file__).resolve().parent
root=android.parent
fallback=root.parents[1]/'Edex Launcher'/'.tools'
sdk=Path(os.getenv('ANDROID_HOME') or os.getenv('ANDROID_SDK_ROOT') or fallback/'android-sdk')
jdk=Path(os.getenv('JAVA_HOME') or fallback/'jdk-21.0.13+9')/'bin'
bt=sdk/'build-tools'/'36.0.0'
api=sdk/'platforms'/'android-36'/'android.jar'
local=android/'.local'
local.mkdir(exist_ok=True)
key=local/'meridian-dev.p12'
apk=root/'Meridian.apk'
active=json.loads(subprocess.check_output(['node','-p',"JSON.stringify(require('./src/catalog.js').activeModels)"],cwd=root))
def run(*args):
	subprocess.run([str(a) for a in args],check=True,cwd=root)
def read(path):
	return path.read_text(encoding='utf-8-sig')
def sign(*args):
	run(jdk/'java.exe','-jar',bt/'lib/apksigner.jar',*args)
def pack(z):
	def put(name,data):
		z.writestr('assets/game/'+name,data)
	html=read(root/'index.html').replace('<html lang="en">','<html lang="en" class="touch" data-android="true">')
	html=re.sub(r'<script type="importmap">.*?</script>','',html)
	audio=subprocess.check_output(['node','tools/sound-pack.cjs'],cwd=root).decode('ascii')
	html=html.replace('</body>',audio+'</body>')
	put('index.html',html)
	for folder in ['src','vendor']:
		for p in (root/folder).rglob('*'):
			if not p.is_file(): continue
			name=p.relative_to(root).as_posix()
			if p.suffix=='.js':
				data=re.sub(r'''(\bfrom\s*)["']three["']''',r'\1"/vendor/three/three.module.min.js"',read(p))
				put(name,data)
			else: put(name,p.read_bytes())
	models=root/'assets/models'
	credits=read(models/'wholock/CREDITS.md')+'\n\n'+read(root/'vendor/three/LICENSE')+'\n\n'+read(root/'vendor/archivo-LICENSE')
	put('assets/models/wholock/CREDITS.md',credits)
	for name in active:
		source=models/'wholock'/(name+'.glb')
		lod=models/'runtime'/source.relative_to(models/'wholock')
		p=lod if lod.exists() else source
		z.write(p,'assets/game/'+p.relative_to(root).as_posix())
if not key.exists():
	run(jdk/'keytool.exe','-genkeypair','-storetype','PKCS12','-keystore',key,'-storepass','android',
		'-keypass','android','-alias','meridian','-keyalg','RSA','-keysize','3072','-validity','10000',
		'-dname','CN=Meridian Local Development')
with tempfile.TemporaryDirectory(dir=local) as build:
	tmp=Path(build)
	classes=tmp/'classes';classes.mkdir()
	dex=tmp/'dex';dex.mkdir()
	java=tmp/'MainActivity.java'
	java.write_text(read(android/'src/MainActivity.java'),encoding='utf-8')
	run(jdk/'javac.exe','-encoding','UTF-8','--release','11','-classpath',api,'-d',classes,java)
	run(jdk/'java.exe','-cp',bt/'lib/d8.jar','com.android.tools.r8.D8','--release','--min-api','26',
		'--lib',api,'--output',dex,*classes.rglob('*.class'))
	run(bt/'aapt2.exe','compile','--dir',android/'res','-o',tmp/'resources.zip')
	raw=tmp/'base.apk'
	run(bt/'aapt2.exe','link','-I',api,'--manifest',android/'AndroidManifest.xml','-o',raw,tmp/'resources.zip')
	with zipfile.ZipFile(raw,'a',compression=zipfile.ZIP_DEFLATED,compresslevel=4) as z:
		z.write(dex/'classes.dex','classes.dex')
		pack(z)
	run(bt/'zipalign.exe','-f','4',raw,tmp/'aligned.apk')
	final=tmp/'Meridian.apk'
	sign('sign','--ks',key,'--ks-pass','pass:android','--ks-key-alias','meridian','--v4-signing-enabled','false','--out',final,tmp/'aligned.apk')
	sign('verify','--verbose',final)
	run(bt/'zipalign.exe','-c','4',final)
	with zipfile.ZipFile(final) as z:
		assert z.testzip() is None
		assert len([n for n in z.namelist() if n.endswith('.glb')])==len(active)
		assert 'classes.dex' in z.namelist() and 'AndroidManifest.xml' in z.namelist()
	final.replace(apk)
	print('Built',apk,apk.stat().st_size,'bytes')
