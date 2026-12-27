import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ClerkAuthGuard } from './guards/clerk-auth.guard';
import { CurrentTenant } from './decorators/current-tenant.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { generateApiKey } from './api-key.util';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  @Get('me')
  @UseGuards(ClerkAuthGuard)
  async getMe(@CurrentTenant() tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, createdAt: true },
    });
    return { tenant };
  }

  @Get('keys')
  @UseGuards(ClerkAuthGuard)
  async getKeys(@CurrentTenant() tenantId: string) {
    // Never return the stored key hash or a raw key after generation.
    // Rotation reveals a new raw key only once.
    return { 
      apiKey: 'mrd_live_' + '•'.repeat(24) + tenantId.slice(-8),
      tenantId 
    };
  }

  @Post('keys/regenerate')
  @UseGuards(ClerkAuthGuard)
  async regenerateKey(@CurrentTenant() tenantId: string) {
    const { raw, hash } = generateApiKey();
    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { apiKeyHash: hash },
    });
    return { apiKey: raw };
  }

}
