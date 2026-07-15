const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('--- Building Client Web App ---');
try {
  execSync('node node_modules/vite/bin/vite.js build', { cwd: path.join(__dirname, 'client'), stdio: 'inherit' });
} catch (error) {
  console.error('Client build failed:', error);
  process.exit(1);
}

const publicDir = path.join(__dirname, 'server', 'public');
const distDir = path.join(__dirname, 'client', 'dist');

console.log('--- Cleaning server/public directory ---');
if (fs.existsSync(publicDir)) {
  fs.rmSync(publicDir, { recursive: true, force: true });
}
fs.mkdirSync(publicDir, { recursive: true });

console.log('--- Copying build artifacts to server/public ---');
function copyFolderSync(from, to) {
  fs.mkdirSync(to, { recursive: true });
  fs.readdirSync(from).forEach(element => {
    const fromPath = path.join(from, element);
    const toPath = path.join(to, element);
    if (fs.lstatSync(fromPath).isDirectory()) {
      copyFolderSync(fromPath, toPath);
    } else {
      fs.copyFileSync(fromPath, toPath);
    }
  });
}

if (fs.existsSync(distDir)) {
  copyFolderSync(distDir, publicDir);
  console.log('--- Build deployment files copy completed successfully! ---');
} else {
  console.error('Vite build dist directory not found at client/dist');
  process.exit(1);
}
