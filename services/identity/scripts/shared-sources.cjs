const fs = require('node:fs');
const path = require('node:path');

const project = path.resolve(__dirname, '..');
const packagedSources = path.join(project, 'shared-source');
const sharedFiles = [
  'auth/recovery-delivery.ts',
  'config/environment.ts',
  'kiosk/signed-gateway.ts',
  'memberships/profile.dto.ts',
];

function copySharedSources(destination) {
  const source = fs.existsSync(packagedSources)
    ? packagedSources
    : path.resolve(project, '../../Backend/src');
  for (const relative of sharedFiles) {
    const target = path.join(destination, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(source, relative), target);
  }
}

if (require.main === module) {
  const output = process.argv[2];
  if (output) {
    const bundle = path.resolve(output);
    fs.mkdirSync(bundle);
    for (const item of ['src', 'prisma', 'test', 'scripts', 'package.json',
      'package-lock.json', 'tsconfig.json', 'tsconfig.build.json', 'compatibility-manifest.json']) {
      fs.cpSync(path.join(project, item), path.join(bundle, item), { recursive: true });
    }
    copySharedSources(path.join(bundle, 'shared-source'));
  } else {
    const build = path.join(project, 'build');
    fs.rmSync(build, { recursive: true, force: true });
    fs.cpSync(path.join(project, 'src'), build, { recursive: true });
    copySharedSources(path.join(build, 'compatibility'));
  }
}

module.exports = { copySharedSources, sharedFiles };
