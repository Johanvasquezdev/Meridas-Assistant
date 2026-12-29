import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { verifyToken } from '@clerk/backend';
import { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { generateApiKey } from '../api-key.util';

type ClerkRequest = Request & {
  user?: {
    authType: 'clerk';
    userId: string;
    email?: string;
    tenantId: string;
  };
};

@Injectable()
export class ClerkAuthGuard implements CanActivate {
  private readonly logger = new Logger(ClerkAuthGuard.name);

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ClerkRequest>();
    const token = this.extractBearerToken(request);

    if (!token) {
      throw new UnauthorizedException('Missing bearer token');
    }

    const secretKey = this.config.get<string>('CLERK_SECRET_KEY');

    if (!secretKey) {
      throw new UnauthorizedException('Clerk is not configured');
    }

    let stage = 'configuration';
    try {
      const production = this.config.get<string>('NODE_ENV') === 'production';
      const origins = (this.config.get<string>('CLERK_AUTHORIZED_PARTIES') || this.config.get<string>('FRONTEND_URL') || '').split(',').map(value => value.trim()).filter(Boolean);
      if (production && origins.length === 0) {
        throw new UnauthorizedException('Clerk authorized parties are not configured');
      }
      stage = 'token-verification';
      const verified = await verifyToken(token, {
        secretKey,
        clockSkewInMs: 5000,
        ...(origins.length ? { authorizedParties: origins } : {}),
      });
      stage = 'origin-validation';
      if (production && (!verified.azp || !origins.includes(String(verified.azp)))) {
        throw new UnauthorizedException('Unauthorized token origin');
      }
      const userId = String(verified.sub ?? '');

      if (!userId) {
        throw new UnauthorizedException('Invalid Clerk token');
      }

      const email = typeof verified.email === 'string' ? verified.email : undefined;
      stage = 'workspace-resolution';
      const tenantId = await this.resolveTenantId(userId);

      request.user = {
        authType: 'clerk',
        userId,
        email,
        tenantId,
      };

      return true;
    } catch (e) {
      const reason = (e as { reason?: unknown })?.reason;
      // Stable reason codes for operators, without tokens, emails, user IDs,
      // tenant IDs or raw provider error messages.
      const diagnostic =
        reason === 'token-invalid-authorized-parties' ? 'token-origin-not-allowed' :
        reason === 'token-expired' ? 'token-expired' :
        reason === 'token-invalid-issuer' ? 'token-issuer-invalid' :
        stage === 'workspace-resolution' && e instanceof UnauthorizedException &&
          e.message === 'Workspace enrollment required' ? 'workspace-enrollment-required' :
        stage;
      this.logger.warn('Clerk authorization rejected: ' + diagnostic);
      if (diagnostic === 'workspace-enrollment-required') {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'WORKSPACE_ENROLLMENT_REQUIRED',
          message: 'Your signed-in account has not been assigned to a workspace.',
        });
      }
      throw new UnauthorizedException('Authentication failed');
    }
  }

  private extractBearerToken(request: Request): string | undefined {
    const header = request.header('authorization');
    const [type, token] = header?.split(' ') ?? [];

    if (type?.toLowerCase() !== 'bearer') {
      return undefined;
    }

    return token;
  }

  private async resolveTenantId(userId: string): Promise<string> {
    // A Clerk subject is immutable; emails and supplied tenant IDs are not identity proof.
    const existing = await this.prisma.user.findUnique({
      where: { clerkId: userId },
      select: { tenantId: true },
    });
    if (existing) return existing.tenantId;

    // Production admission requires explicit enrollment in Clerk before enabling provisioning.
    if (this.config.get<string>('NODE_ENV') === 'production' &&
        this.config.get<string>('ALLOW_WORKSPACE_PROVISIONING') !== 'true') {
      throw new UnauthorizedException('Workspace enrollment required');
    }
    try {
      const user = await this.prisma.user.create({
        data: {
          clerkId: userId,
          email: `clerk-${userId}@users.invalid`,
          tenant: { create: {
            name: `User ${userId.slice(0, 8)} Workspace`,
            apiKeyHash: generateApiKey().hash,
          } },
        },
        select: { tenantId: true },
      });
      return user.tenantId;
    } catch (error) {
      // Concurrent first requests cannot leave orphan workspaces; nested creation is atomic.
      if ((error as { code?: string })?.code !== 'P2002') throw error;
      const winner = await this.prisma.user.findUnique({
        where: { clerkId: userId },
        select: { tenantId: true },
      });
      if (!winner) throw error;
      return winner.tenantId;
    }
  }
}
