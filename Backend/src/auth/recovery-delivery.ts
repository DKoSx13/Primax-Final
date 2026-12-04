import { createTransport } from 'nodemailer';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const recoveryExpiry = new Intl.DateTimeFormat('es-PE', {
  dateStyle: 'long',
  timeStyle: 'medium',
  timeZone: 'America/Lima',
  hourCycle: 'h23',
});

@Injectable()
export class RecoveryDelivery {
  constructor(private readonly config: ConfigService) {}
  get mode(): string {
    return this.config.get<string>('PASSWORD_RESET_DELIVERY') ?? 'disabled';
  }
  private transport() {
    const user = this.config.get<string>('SMTP_USER');
    return createTransport({
      host: this.config.getOrThrow<string>('SMTP_HOST'),
      port: Number(this.config.get('SMTP_PORT') ?? 587),
      secure: String(this.config.get('SMTP_SECURE')) === 'true',
      requireTLS: true,
      ...(!user
        ? {}
        : {
            auth: {
              user,
              pass: this.config.getOrThrow<string>('SMTP_PASSWORD'),
            },
          }),
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  }
  async verify() {
    if (this.mode !== 'smtp') throw new Error('Configure SMTP first');
    await this.transport().verify();
  }

  async send(email: string, code: string, expiresAt: Date) {
    if (this.mode === 'smtp') {
      const expiry = recoveryExpiry.format(expiresAt);
      const validity = `El código es válido hasta el ${expiry} (hora de Lima).`;
      const notice = 'Si no solicitaste este cambio, ignora este correo.';
      const safeCode = code.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
      await this.transport().sendMail({
        from: this.config.getOrThrow<string>('SMTP_FROM'),
        to: email,
        subject: 'Primax Prime: código de recuperación',
        text: `Primax Prime\n\nTu código de recuperación es ${code}.\n${validity}\n\n${notice}`,
        html: `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;background:#edf1f5;color:#18324f;font-family:Arial,sans-serif">
  <div style="max-width:520px;margin:24px auto;background:#ffffff;border-radius:16px;overflow:hidden">
    <div style="background:#003b71;border-top:5px solid #ff651c;color:#ffffff;padding:20px 24px;font-size:21px;font-weight:bold">PRIMAX PRIME</div>
    <div style="padding:24px">
      <h1 style="margin:0 0 16px;color:#003b71;font-size:24px">Recupera tu contraseña</h1>
      <p style="margin:0 0 16px;line-height:1.5">Ingresa este código en Primax Prime para actualizar tu contraseña.</p>
      <p style="margin:0 0 16px;padding:16px 8px;border:1px solid #ffd2b8;border-radius:12px;background:#fff4eb;color:#003b71;text-align:center;font:700 32px/1.2 monospace;letter-spacing:3px">${safeCode}</p>
      <p style="margin:0 0 24px;line-height:1.5">${validity}</p>
      <p style="margin:0;padding-top:16px;border-top:1px solid #dce3ea;color:#435a70;font-size:14px;line-height:1.5">${notice}</p>
    </div>
  </div>
</body></html>`,
      });
      return;
    }
    if (this.mode !== 'disabled')
      throw new Error('Use SMTP; fake mailboxes are disabled');
  }

  async sendAdminVerification(email: string, token: string, expiresAt: Date) {
    if (this.mode !== 'smtp')
      throw new Error('Email verification requires configured SMTP delivery');
    const base =
      this.config.get<string>('PRIMAX_CONTROL_PUBLIC_URL') ??
      'http://localhost:3003';
    await this.transport().sendMail({
      from: this.config.getOrThrow<string>('SMTP_FROM'),
      to: email,
      subject: 'Primax Control: verifica tu correo',
      text: `Verifica tu correo para solicitar acceso a Primax Control: ${base}/#/verify?token=${encodeURIComponent(token)}\nEl enlace vence: ${expiresAt.toISOString()}`,
    });
  }
}
