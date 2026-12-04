// One-time bootstrap for an empty Primax V2 academic Neon staging database.
const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');

const EXPECTED_MIGRATIONS = [
  '20261008235020_init',
  '20261008235100_constraints',
  '20261009120000_postpago_wallet',
  '20261009130000_authorization_dispensing',
  '20261009131000_dispense_progress',
  '202610120001_v9_debt_profile',
  '202610120002_v9_credit_constraints',
  '20261017000000_critical_transaction_integrity',
  '20261020000000_points_divisor',
  '20261021000000_membership_number_counter',
  '20261022000000_business_alerts',
  '20261022000000_guest_prepay_unique_documents',
  '20261022010000_align_prisma_constraints',
  '20261022010000_identity_and_recovery',
  '20261023000000_payment_lifecycle',
  '20261023000000_v11_inventory_welcome',
  '20261023010000_online_orders',
  '20261023010000_refund_reward_trace',
  '20261026000000_v12_1_operational_foundations',
  '20261026010000_v12_1_inventory_reservations',
  '20261026020000_v12_1_inventory_lifecycle',
  '20261027010000_v12_1_inventory_reconciliation',
  '20261028000000_operational_incidents',
  '20261029000000_primax_control_foundation',
  '20261029000000_reconcile_staging_membership_numbers',
  '20261029010000_primax_control_operations',
  '20261029020000_primax_control_customers_receipts',
  '20261030020000_v2_assistance',
  '20261030020100_v2_assistance_invariants',
  '20261030050000_v2_prime_numbering',
  '20261105000000_terminal_independent_operation',
  '20261107000000_receipt_numbering',
  '20261107010000_terminal_always_available',
  '20261107020000_legacy_admin_block_recovery',
  '20261109000000_operation_number_op01',
  '20261109010000_active_pump_exclusion',
  '20261130000000_academic_identity',
  '20261130010000_account_verification',
];

const MIGRATIONS_DIR = join(__dirname, '..', 'prisma', 'migrations');
const TERMINALS = [['03', 'PRIMAX-V2-STAGING-T01'], ['04', 'PRIMAX-V2-STAGING-T02']];
const NEON_PARAMETERS = new Set([
  'sslmode', 'sslaccept', 'schema', 'channel_binding', 'connect_timeout',
  'connection_limit', 'pool_timeout', 'pgbouncer',
]);

const SEEDED_TABLES = [
  'Station', 'Fuel', 'FuelInventory', 'InventoryActivation', 'InventoryMovement',
  'Pump', 'Terminal', 'TerminalPumpAssignment', 'User', 'UserPermissionGrant',
  'AdminControlAccount', 'AdminControlGrant', 'AdminStationAssignment',
  'Membership', 'MembershipCodeAlias', 'Vehicle', 'Benefit',
];

const USERS = [
  ['STAGING_ADMIN_EMAIL', 'STAGING_ADMIN_PASSWORD'],
  ['STAGING_CONTROL_ADMIN_EMAIL', 'STAGING_CONTROL_ADMIN_PASSWORD'],
  ['STAGING_ENCARGADO_EMAIL', 'STAGING_ENCARGADO_PASSWORD'],
  ['STAGING_PRIME_EMAIL', 'STAGING_PRIME_PASSWORD'],
];

function isPlaceholder(password) {
  return /(?:^REPLACE[_-]|\b(?:replace|change|your|placeholder|example)\b|<[^>]+>|^password\d*$|^changeme|^secret\d*$)/i.test(password);
}

function assertTarget(env) {
  if (env.APP_MODE !== 'academic' || env.PAYMENT_ENV !== 'demo' ||
      env.DATABASE_PURPOSE !== 'academic-demo' || env.STAGING_SEED_CONFIRM !== 'primax-v2-staging')
    throw new Error('Primax V2 staging bootstrap requires exact academic/demo/staging confirmation');

  let pooled, direct;
  try {
    if (!env.DATABASE_URL || !env.DATABASE_URL_UNPOOLED) throw new Error('missing URL');
    pooled = new URL(env.DATABASE_URL);
    direct = new URL(env.DATABASE_URL_UNPOOLED);
  } catch {
    throw new Error('Both pooled and direct Neon database URLs are required');
  }
  const validUrl = url => ['postgresql:', 'postgres:'].includes(url.protocol) &&
    url.hostname.endsWith('.neon.tech') && ['', '5432'].includes(url.port) && !url.hash &&
    url.pathname === '/primax_v2_staging' && url.username && url.password &&
    url.searchParams.getAll('sslmode').join(',') === 'require' &&
    url.searchParams.getAll('sslaccept').join(',') === 'strict' &&
    ['', 'public'].includes(url.searchParams.getAll('schema').join(',')) &&
    [...url.searchParams.keys()].every(key => NEON_PARAMETERS.has(key));
  if (!validUrl(pooled) || !validUrl(direct) ||
      pooled.hostname !== direct.hostname.replace('.', '-pooler.') ||
      pooled.username !== direct.username || pooled.password !== direct.password ||
      direct.hostname !== env.STAGING_V2_NEON_HOST)
    throw new Error('Pooled and direct URLs must match the dedicated TLS Neon staging target');


  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(env.KIOSK_STATION_ID || ''))
    throw new Error('KIOSK_STATION_ID must be a UUID');

  for (const [emailKey, passwordKey] of USERS) {
    const email = env[emailKey] || '';
    const password = env[passwordKey] || '';
    const passwordBytes = Buffer.byteLength(password, 'utf8');
    const isPrime = emailKey === 'STAGING_PRIME_EMAIL';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 8 || passwordBytes > 72 || isPlaceholder(password) ||
        isPrime && (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)))
      throw new Error(`${emailKey} and a valid 8-72 byte ${passwordKey} are required`);
  }
  if (new Set(USERS.map(([emailKey]) => env[emailKey].toLowerCase())).size !== USERS.length)
    throw new Error('Staging users must have distinct emails');
  if (new Set(USERS.map(([, key]) => env[key])).size !== USERS.length)
    throw new Error('Staging users must have distinct passwords');
}

function checksum(name) {
  return createHash('sha256').update(readFileSync(join(MIGRATIONS_DIR, name, 'migration.sql'))).digest('hex');
}

async function assertMigrationLedger(tx) {
  const rows = await tx.$queryRaw`
    SELECT migration_name, checksum, finished_at, rolled_back_at
    FROM public."_prisma_migrations"
    ORDER BY migration_name
  `;
  if (rows.length !== EXPECTED_MIGRATIONS.length || rows.some((row, index) =>
    row.finished_at === null || row.rolled_back_at !== null ||
    row.migration_name !== EXPECTED_MIGRATIONS[index] || row.checksum !== checksum(row.migration_name)))
    throw new Error('Expected exactly the 38 completed Primax V2 migrations with matching checksums');
}

async function migrateEmptyDatabase(db) {
  const tables = await db.$queryRaw`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  `;
  if (tables.length) {
    if (tables.some(row => row.tablename === '_prisma_migrations')) {
      await assertMigrationLedger(db);
      return;
    }
    throw new Error('Academic database must be empty or already have the verified migration ledger');
  }
  const result = spawnSync(process.execPath, [
    require.resolve('prisma/build/index.js'), 'migrate', 'deploy',
  ], { env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL_UNPOOLED }, stdio: 'ignore' });
  if (result.status !== 0)
    throw new Error('Academic migration failed. Inspect the dedicated Neon migration ledger before retrying.');
}

async function assertDatabaseReady(tx) {
  await assertMigrationLedger(tx);

  for (const table of SEEDED_TABLES) {
    const rows = await tx.$queryRawUnsafe(`SELECT COUNT(*)::int AS count FROM public."${table}"`);
    if (rows[0].count !== 0)
      throw new Error(`Bootstrap target table ${table} is not empty; no changes made`);
  }
  const counter = await tx.membershipNumberCounter.findUnique({ where: { id: 1 } });
  if (!counter)
    throw new Error('MembershipNumberCounter row 1 is missing; no changes made');
}

async function seedDatabase(db, env) {
  const { hash } = require('bcryptjs');
  const passwords = await Promise.all(USERS.map(([, key]) => hash(env[key], 12)));
  await db.$transaction(async tx => {
    await tx.$queryRaw`
      WITH bootstrap_lock AS MATERIALIZED (
        SELECT pg_advisory_xact_lock(hashtext('primax-v2-staging-bootstrap'))
      )
      SELECT 1 AS locked FROM bootstrap_lock
    `;
    await assertDatabaseReady(tx);

    const station = await tx.station.create({ data: {
      id: env.KIOSK_STATION_ID.toLowerCase(),
      code: 'PRIMAX-SUR',
      name: 'Primax Sur',
      address: 'Lima, Perú (estación académica Primax V2 staging)',
    } });
    for (const [code, name, pricePerGallon] of [
      ['REGULAR', 'Regular', '21.30'],
      ['PREMIUM', 'Premium', '23.50'],
      ['DIESEL', 'Diésel', '26.20'],
    ]) {
      const fuel = await tx.fuel.create({ data: { code, name, pricePerGallon } });
      await tx.fuelInventory.create({ data: { stationId: station.id, fuelId: fuel.id, liters: '5000' } });
    }
    for (const [pumpCode, terminalCode] of TERMINALS) {
      const pump = await tx.pump.create({ data: {
        stationId: station.id, code: pumpCode, name: `Surtidor académico ${pumpCode}`,
      } });
      const terminal = await tx.terminal.create({ data: { stationId: station.id, code: terminalCode } });
      await tx.terminalPumpAssignment.create({ data: {
        stationId: station.id, terminalId: terminal.id, pumpId: pump.id,
      } });
    }
    await tx.benefit.createMany({ data: [
      { code: 'fuel', title: 'Beneficio de combustible', description: 'Canje académico de combustible.', category: 'COMBUSTIBLE', pointsCost: 1 },
      { code: 'coffee', title: 'Beneficio de café', description: 'Canje académico de café.', category: 'DEMO', pointsCost: 2 },
      { code: 'wash', title: 'Beneficio de lavado', description: 'Canje académico de lavado.', category: 'DEMO', pointsCost: 3 },
    ] });

    const admin = await tx.user.create({ data: {
      email: env.STAGING_ADMIN_EMAIL.toLowerCase(),
      name: 'Administrador Primax V2 staging', passwordHash: passwords[0],
    } });
    await tx.userPermissionGrant.create({ data: {
      userId: admin.id, permission: 'SYSTEM_ADMIN', reason: 'Bootstrap académico Primax V2 staging',
    } });
    for (const [role, index, label, permissions] of [
      ['ADMIN', 1, 'Administrador', ['ADMIN_CONTROL_ACCESS', 'ADMIN_DASHBOARD_VIEW', 'ADMIN_TERMINAL_VIEW', 'ADMIN_TERMINAL_MANAGE', 'ADMIN_INCIDENT_VIEW', 'ADMIN_INCIDENT_MANAGE']],
      ['ENCARGADO', 2, 'Encargado', ['ADMIN_CONTROL_ACCESS', 'ADMIN_DASHBOARD_VIEW', 'ADMIN_TERMINAL_VIEW', 'ADMIN_TERMINAL_MANAGE', 'ADMIN_INCIDENT_VIEW', 'ADMIN_INCIDENT_MANAGE']],
    ]) {
      const staff = await tx.user.create({ data: {
        email: env[USERS[index][0]].toLowerCase(), name: `${label} Primax V2 staging`, passwordHash: passwords[index],
      } });
      const account = await tx.adminControlAccount.create({ data: {
        userId: staff.id, role, status: 'APPROVED', emailVerifiedAt: new Date(), approvedAt: new Date(), approvedByUserId: admin.id,
      } });
      await tx.adminStationAssignment.create({ data: { userId: staff.id, accountId: account.id, stationId: station.id, grantedByUserId: admin.id, reason: 'Bootstrap académico Primax V2 staging' } });
      await tx.adminControlGrant.createMany({ data: permissions.map(permission => ({ userId: staff.id, permission, grantedByUserId: admin.id, reason: 'Bootstrap académico Primax V2 staging' })) });
    }
    const prime = await tx.user.create({ data: {
      email: env.STAGING_PRIME_EMAIL.toLowerCase(),
      name: 'Cliente Prime académico V2', passwordHash: passwords[3],
    } });
    const membership = await tx.membership.create({
      data: { number: 'PRIME-001', userId: prime.id, dni: '12345678' },
    });
    const counterUpdate = await tx.$executeRaw`
      UPDATE "MembershipNumberCounter"
      SET "value" = GREATEST("value", 1)
      WHERE "id" = 1
    `;
    if (counterUpdate !== 1) throw new Error('MembershipNumberCounter row 1 update failed');
    await tx.vehicle.create({
      data: { plate: 'ABC-123', label: 'Vehículo académico Primax V2', membershipId: membership.id },
    });
  }, { isolationLevel: 'Serializable', timeout: 30000 });
}

async function main() {
  assertTarget(process.env);
  const { PrismaClient } = require('@prisma/client');
  const packaged = readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  if (JSON.stringify(packaged) !== JSON.stringify(EXPECTED_MIGRATIONS))
    throw new Error('Bootstrap image must contain the exact 38 published migrations');
  const db = new PrismaClient({ datasourceUrl: process.env.DATABASE_URL_UNPOOLED });
  try {
    if (process.argv.includes('--migrate')) await migrateEmptyDatabase(db);
    await seedDatabase(db, process.env);
    console.log('Primax V2 staging bootstrap complete.');
  } finally {
    await db.$disconnect();
  }
}

if (require.main === module)
  main().catch(error => {
    console.error(error instanceof Error && !error.constructor.name.startsWith('Prisma')
      ? error.message : 'Academic database operation failed; database details withheld');
    process.exitCode = 1;
  });

module.exports = { assertTarget, EXPECTED_MIGRATIONS, SEEDED_TABLES, TERMINALS, seedDatabase };
