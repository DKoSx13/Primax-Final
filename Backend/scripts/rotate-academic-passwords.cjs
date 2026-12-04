const fs = require('node:fs');
const { resolve } = require('node:path');
const { parseEnv } = require('node:util');
const { randomBytes } = require('node:crypto');
const { compare, hash } = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const { assertStagingV2 } = require('../../tools/validate-staging-v2.cjs');

const roles = ['CONTROL_ADMIN', 'ENCARGADO', 'PRIME'];

async function rotate() {
  const file = resolve(process.argv[2] || '.env.academic-vm');
  const source = fs.readFileSync(file, 'utf8');
  const env = parseEnv(source);
  if (env.ACADEMIC_DEPLOYMENT !== 'vm-ngrok') throw new Error('Se requiere el perfil académico de VM');
  assertStagingV2(env);

  const accounts = roles.map(role => {
    const email = env['STAGING_' + role + '_EMAIL']?.toLowerCase();
    const key = 'STAGING_' + role + '_PASSWORD';
    if (!email?.endsWith('.test') || !env[key]) throw new Error('Falta la cuenta académica ' + role);
    return { role, key, email, current: env[key], next: 'Ax9!' + randomBytes(24).toString('base64url') };
  });
  if (new Set(accounts.map(account => account.email)).size !== accounts.length)
    throw new Error('Las cuentas académicas deben ser distintas');

  const pending = file + '.rotation-pending';
  const prisma = new PrismaClient({ datasourceUrl: env.DATABASE_URL_UNPOOLED });
  try {
    for (const account of accounts) {
      account.user = await prisma.user.findUnique({
        where: { email: account.email }, select: { id: true, passwordHash: true, active: true },
      });
      if (!account.user?.active || !await compare(account.current, account.user.passwordHash))
        throw new Error('La cuenta activa no coincide con la contraseña actual de ' + account.role);
      account.passwordHash = await hash(account.next, 12);
    }

    let updated = source;
    for (const { key, next } of accounts) {
      const line = new RegExp('^' + key + '=.*$', 'gm');
      if (source.match(line)?.length !== 1) throw new Error('Se requiere una definición para ' + key);
      updated = updated.replace(line, key + '=' + next);
    }
    fs.writeFileSync(pending, updated, { flag: 'wx', mode: 0o600 });
    await prisma.$transaction(async tx => {
      for (const account of accounts) {
        const result = await tx.user.updateMany({
          where: { id: account.user.id, active: true, passwordHash: account.user.passwordHash },
          data: { passwordHash: account.passwordHash, authVersion: { increment: 1 } },
        });
        if (result.count !== 1) throw new Error('La cuenta cambió durante la rotación');
        await tx.passwordReset.deleteMany({ where: { userId: account.user.id } });
      }
    }, { timeout: 30000 });
    fs.renameSync(pending, file);
    console.log('Rotadas las contraseñas académicas de Control, encargado y Prime. Sus sesiones anteriores se invalidaron.');
  } catch (error) {
    if (fs.existsSync(pending)) console.error('Existe un archivo privado de rotación pendiente. Verifica cuál contraseña acepta el backend antes de aplicar el archivo.');
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

rotate().catch(error => {
  console.error(error.code ? 'Error de PostgreSQL o del archivo privado: ' + error.code : error.message.split('\n')[0]);
  process.exitCode = 1;
});
