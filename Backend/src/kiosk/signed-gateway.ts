import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThrottlerModuleOptions } from '@nestjs/throttler';
import { Request } from 'express';

export function signedGatewayRequest(
  request: Request,
  config: ConfigService,
  verify: () => void,
): boolean {
  if (!request.header('x-kiosk-signature') || !config.get('KIOSK_GATEWAY_SECRET'))
    return false;
  try {
    verify();
    return true;
  } catch (error) {
    if (error instanceof UnauthorizedException || error instanceof ForbiddenException)
      return false;
    throw error;
  }
}

// Signed traffic retains its per-terminal Redis limits after HMAC verification.
export function signedGatewayThrottler(kiosk: {
  isSignedGatewayRequest(request: Request): boolean;
}): ThrottlerModuleOptions {
  return [{
    ttl: 60000,
    limit: 120,
    skipIf: (context) => kiosk.isSignedGatewayRequest(context.switchToHttp().getRequest<Request>()),
  }];
}
