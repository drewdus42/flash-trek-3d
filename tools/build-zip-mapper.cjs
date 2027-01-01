// Builds standalone offline Zip-Material-Mapper.html with Three.js + Archivo font embedded.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
process.chdir(root);

const read = f => fs.readFileSync(f, 'utf8');
const b64 = f => fs.readFileSync(f).toString('base64');

const imports = {
  'vendor/three/three.core.min.js': 'data:text/javascript;base64,' + b64('vendor/three/three.core.min.js'),
  'three': 'data:text/javascript;base64,' + Buffer.from(
    read('vendor/three/three.module.min.js').replace(
      /\bfrom\s*["']\.\/three\.core\.min\.js["']/g,
      'from "vendor/three/three.core.min.js"'
    )
  ).toString('base64')
};

const html = read('tools/zip-material-mapper.html')
  .replace('FONT_DATA', () => b64('vendor/archivo.woff2'))
  .replace('/*IMPORTS*/', () => JSON.stringify({ imports }));

fs.writeFileSync('Zip-Material-Mapper.html', html, 'utf8');
console.log('Built Zip-Material-Mapper.html', fs.statSync('Zip-Material-Mapper.html').size, 'bytes');
