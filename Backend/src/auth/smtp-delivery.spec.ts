import { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import { RecoveryDelivery } from './recovery-delivery';
import { validateEnvironment } from '../config/environment';
import { demoAdminEnabled } from './admin.controller';
jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));
const base = {
  DATABASE_URL: 'postgresql://test',
  JWT_SECRET: 'x'.repeat(32),
  KIOSK_API_KEY: 'y'.repeat(32),
};
describe('SMTP configuration and local credential boundary', () => {
  beforeEach(() => jest.clearAllMocks());
  it('SMTP sends code through authenticated TLS without exposing it in the response', async () => {
    const sendMail = jest
      .fn()
      .mockResolvedValue({ accepted: ['person@example.test'] });
    (createTransport as jest.Mock).mockReturnValue({ sendMail });
    const delivery = new RecoveryDelivery(
      new ConfigService({
        PASSWORD_RESET_DELIVERY: 'smtp',
        SMTP_HOST: 'smtp.example.test',
        SMTP_PORT: '587',
        SMTP_SECURE: 'false',
        SMTP_USER: 'fixture',
        SMTP_PASSWORD: 'fixture-only',
        SMTP_FROM: 'no-reply@example.test',
      }),
    );
    expect(
      await delivery.send('person@example.test', '12345678', new Date('2026-12-04T06:05:32Z')),
    ).toBeUndefined();
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.example.test',
        port: 587,
        requireTLS: true,
        secure: false,
        auth: { user: 'fixture', pass: 'fixture-only' },
      }),
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'person@example.test',
        text: expect.stringContaining('Tu código de recuperación es 12345678.'),
        html: expect.stringMatching(/text-align:center;[^>]*>12345678</),
      }),
    );
    const { text, html } = sendMail.mock.calls[0][0];
    for (const content of [text, html]) {
      expect(content).toContain('4 de diciembre de 2026');
      expect(content).toContain('01:05:32 (hora de Lima)');
      expect(content).toContain('Si no solicitaste este cambio, ignora este correo.');
      expect(content).not.toContain('2026-12-04T06:05:32Z');
    }
  });
  it.each(['SMTP_HOST', 'SMTP_FROM'])('SMTP rejects missing %s', (key) => {
    const env: Record<string, unknown> = {
      ...base,
      PASSWORD_RESET_DELIVERY: 'smtp',
      SMTP_HOST: 'smtp.example.test',
      SMTP_FROM: 'test@example.test',
    };
    delete env[key];
    expect(() => validateEnvironment(env)).toThrow();
  });
  it('verifies implicit TLS connectivity without sending a recovery code', async () => {
    const verify = jest.fn().mockResolvedValue(true);
    const sendMail = jest.fn();
    (createTransport as jest.Mock).mockReturnValue({ verify, sendMail });
    const delivery = new RecoveryDelivery(new ConfigService({
      PASSWORD_RESET_DELIVERY: 'smtp', SMTP_HOST: 'smtp.example.test',
      SMTP_PORT: '465', SMTP_SECURE: 'true', SMTP_USER: 'fixture',
      SMTP_PASSWORD: 'fixture-only',
    }));
    await delivery.verify();
    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({
      port: 465, secure: true, requireTLS: true,
    }));
    expect(verify).toHaveBeenCalledTimes(1);
    expect(sendMail).not.toHaveBeenCalled();
  });
  it.each(['PASSWORD_RESET_TTL_MINUTES', 'PASSWORD_RESET_MAX_ATTEMPTS'])(
    'rejects invalid recovery configuration %s',
    (key) => {
      expect(() => validateEnvironment({ ...base, [key]: '0' })).toThrow();
    },
  );
  it('demo admin requires explicit local mode and enabled switch', () => {
    for (const env of [
      { APP_MODE: '', SHOW_DEMO_ADMIN_CREDENTIALS: '' },
      { APP_MODE: 'production', SHOW_DEMO_ADMIN_CREDENTIALS: 'true' },
      { APP_MODE: 'local', SHOW_DEMO_ADMIN_CREDENTIALS: 'false' },
    ])
      expect(demoAdminEnabled(new ConfigService(env))).toBe(false);
    expect(
      demoAdminEnabled(
        new ConfigService({
          APP_MODE: 'local',
          SHOW_DEMO_ADMIN_CREDENTIALS: 'true',
        }),
      ),
    ).toBe(true);
  });
  it('production rejects demo credentials and unsupported delivery modes', () => {
    expect(() =>
      validateEnvironment({
        ...base,
        APP_MODE: 'production',
        SHOW_DEMO_ADMIN_CREDENTIALS: 'true',
      }),
    ).toThrow();
    expect(() =>
      validateEnvironment({
        ...base,
        APP_MODE: 'production',
        PASSWORD_RESET_DELIVERY: 'unsupported',
      }),
    ).toThrow();
  });
});
