const {test}=require('node:test'),assert=require('node:assert/strict');
const {assertStagingV2}=require('./validate-staging-v2.cjs');
const fixture=()=>({APP_MODE:'academic',DATABASE_PURPOSE:'academic-demo',PAYMENT_ENV:'demo',DEMO_WALLET_ENABLED:'true',KIOSK_SESSION_NAMESPACE:'primax-v2-staging',SHOW_DEMO_ADMIN_CREDENTIALS:'false',PLATE_RECOGNITION_ENABLED:'true',
 FUELFLOW_PUBLIC_ORIGIN:'https://fuel-v2.test',PRIME_PUBLIC_ORIGIN:'https://prime-v2.test',PRIMAX_CONTROL_PUBLIC_URL:'https://control-v2.test',BACKEND_ORIGIN:'https://api-v2.test',PLATE_RECOGNITION_URL:'https://ocr-v2.test',KIOSK_REDIS_REST_URL:'https://redis-v2.test',
 PRIME_API_BASE_URL:'https://api-v2.test/api/v1',PRIMAX_CONTROL_API_URL:'/api/v1',CORS_ORIGINS:'https://fuel-v2.test,https://prime-v2.test,https://control-v2.test',STAGING_V2_NEON_HOST:'ep-v2.us-east-2.aws.neon.tech',STAGING_V2_NEON_PROJECT_ID:'project-v2',
 DATABASE_URL:'postgresql://fixture:fixture@ep-v2-pooler.us-east-2.aws.neon.tech/primax_v2_staging?sslmode=require&sslaccept=strict',DATABASE_URL_UNPOOLED:'postgresql://fixture:fixture@ep-v2.us-east-2.aws.neon.tech/primax_v2_staging?sslmode=require&sslaccept=strict',JWT_SECRET:'j'.repeat(48),KIOSK_API_KEY:'k'.repeat(48),KIOSK_GATEWAY_SECRET:'g'.repeat(48),KIOSK_REDIS_REST_TOKEN:'r'.repeat(48),OCR_SERVICE_SECRET:'o'.repeat(48),KIOSK_OPERATOR_PASSWORD_HASH:'$2b$12$'+'a'.repeat(53),KIOSK_STATION_ID:'11111111-1111-4111-8111-111111111111'});
test('accepts a complete isolated V2 configuration without contacting cloud',()=>assert.equal(assertStagingV2(fixture()).valid,true));
for(const [key,value]of Object.entries({FUELFLOW_PUBLIC_ORIGIN:'http://fuel-v2.test',PRIME_API_BASE_URL:'https://old.test/api/v1',CORS_ORIGINS:'*',KIOSK_SESSION_NAMESPACE:'v12-1',DATABASE_URL:'postgresql://fixture:fixture@ep-v2.us-east-2.aws.neon.tech/neondb?sslmode=require&sslaccept=strict',OCR_SERVICE_SECRET:'short',PRIMAX_CONTROL_PUBLIC_URL:'https://primax-v12-1.vercel.app',SHOW_DEMO_ADMIN_CREDENTIALS:'true'}))test('rejects unsafe/mismatched '+key,()=>assert.throws(()=>assertStagingV2({...fixture(),[key]:value})));

function vmFixture() {
  const base = fixture();
  return {
    ...base,
    ACADEMIC_DEPLOYMENT: 'vm-ngrok',
    ACADEMIC_TLS_DIR: '/tmp/academic-fixture',
    KIOSK_OPERATOR_USER: 'operador-academico-fixture',
    FUELFLOW_T02_PUBLIC_ORIGIN: 'https://fuel-t02-v2.test',
    CORS_ORIGINS: base.CORS_ORIGINS + ',https://fuel-t02-v2.test',
    PLATE_RECOGNITION_URL: 'https://plate-recognition:8000',
    KIOSK_REDIS_REST_URL: 'https://cache-fixture.upstash.io',
    STAGING_SEED_CONFIRM: 'primax-v2-staging',
    STAGING_ADMIN_EMAIL: 'admin@academic.test', STAGING_ADMIN_PASSWORD: 'Fixture-System!42',
    STAGING_CONTROL_ADMIN_EMAIL: 'control@academic.test', STAGING_CONTROL_ADMIN_PASSWORD: 'Fixture-Control!42',
    STAGING_ENCARGADO_EMAIL: 'encargado@academic.test', STAGING_ENCARGADO_PASSWORD: 'Fixture-Manager!42',
    STAGING_PRIME_EMAIL: 'prime@academic.test', STAGING_PRIME_PASSWORD: 'Fixture-Prime!42',
  };
}

test('the VM preflight binds two FuelFlow origins to the isolated academic profile', () => {
  const valid = vmFixture();
  assert.equal(assertStagingV2(valid).origins.length, 5);
  for (const patch of [
    { FUELFLOW_T02_PUBLIC_ORIGIN: valid.FUELFLOW_PUBLIC_ORIGIN },
    { CORS_ORIGINS: fixture().CORS_ORIGINS },
    { PLATE_RECOGNITION_URL: 'http://plate-recognition:8000' },
    { ACADEMIC_TLS_DIR: './tls' },
    { KIOSK_GATEWAY_SECRET: valid.JWT_SECRET },
    { STAGING_PRIME_EMAIL: 'prime@example.com' },
    { DATABASE_URL_UNPOOLED: valid.DATABASE_URL },
  ]) assert.throws(() => assertStagingV2({ ...valid, ...patch }));
});
