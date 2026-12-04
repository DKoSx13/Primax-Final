import { ForbiddenException, Type, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThrottlerModuleOptions } from '@nestjs/throttler';
import { Request } from 'express';

function signedGatewayRequest(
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
type GatewayVerifier = { verifyGateway(request: Request): void };

export function kioskThrottlerOptions(verifier: Type<GatewayVerifier>) {
  return {
    inject: [verifier, ConfigService],
    useFactory: (gateway: GatewayVerifier, config: ConfigService): ThrottlerModuleOptions => [{
      ttl: 60000,
      limit: 120,
      skipIf: (context) => {
        const request = context.switchToHttp().getRequest<Request>();
        return signedGatewayRequest(request, config, () => gateway.verifyGateway(request));
      },
    }],
  };
}
