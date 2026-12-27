import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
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

    try {
      const production = this.config.get<string>('NODE_ENV') === 'production';
      const origins = (this.config.get<string>('CLERK_AUTHORIZED_PARTIES') || this.config.get<string>('FRONTEND_URL') || '').split(',').map(value => value.trim()).filter(Boolean);
      if (production && origins.length === 0) {
        throw new UnauthorizedException('Clerk authorized parties are not configured');
      }
      const verified = await verifyToken(token, {
        secretKey,
        clockSkewInMs: 5000,
        ...(origins.length ? { authorizedParties: origins } : {}),
      });
      if (production && (!verified.azp || !origins.includes(String(verified.azp)))) {
        throw new UnauthorizedException('Unauthorized token origin');
      }
      const userId = String(verified.sub ?? '');

      if (!userId) {
        throw new UnauthorizedException('Invalid Clerk token');
      }

      const email = typeof verified.email === 'string' ? verified.email : undefined;
      const tenantId = await this.resolveTenantId(userId);

      request.user = {
        authType: 'clerk',
        userId,
        email,
        tenantId,
      };

      return true;
    } catch (e) {
      this.logger.warn('Authentication or workspace resolution failed');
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
