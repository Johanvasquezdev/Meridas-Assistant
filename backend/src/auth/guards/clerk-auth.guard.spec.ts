import { Logger } from '@nestjs/common';
import { verifyToken } from '@clerk/backend';
import { ClerkAuthGuard } from './clerk-auth.guard';

jest.mock('@clerk/backend', () => ({ verifyToken: jest.fn() }));
const verify = verifyToken as jest.Mock;
const origin = 'https://app.example.com';
const config = {
  get: (key: string) => ({ NODE_ENV: 'production', CLERK_SECRET_KEY: 'synthetic', FRONTEND_URL: origin, DEFAULT_TENANT_ID: 'never-used' } as any)[key],
};
function request() {
  const req = { header: () => 'Bearer synthetic', user: undefined as any };
  return { req, context: { switchToHttp: () => ({ getRequest: () => req }) } };
}
describe('production Clerk workspace isolation', () => {
  beforeEach(() => jest.resetAllMocks());
  it('binds verified immutable subject to the correct tenant and limits skew', async () => {
    verify.mockResolvedValue({ sub: 'subject-A', azp: origin, email: 'spoof@example.test' });
    const prisma = { user: { findUnique: jest.fn().mockResolvedValue({ tenantId: 'tenant-A' }), create: jest.fn() } };
    const guard = new ClerkAuthGuard(config as any, prisma as any);
    const { req, context } = request();
    await expect(guard.canActivate(context as any)).resolves.toBe(true);
    expect(req.user.tenantId).toBe('tenant-A');
    expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { clerkId: 'subject-A' }, select: { tenantId: true } });
    expect(verify).toHaveBeenCalledWith('synthetic', expect.objectContaining({ clockSkewInMs: 5000, authorizedParties: [origin] }));
    expect(prisma.user.create).not.toHaveBeenCalled();
  });
  it('rejects unknown subjects even if email and shared tenant config exist', async () => {
    verify.mockResolvedValue({ sub: 'unmapped', azp: origin, email: 'existing@example.test' });
    const prisma = { user: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn() } };
    const guard = new ClerkAuthGuard(config as any, prisma as any);
    await expect(guard.canActivate(request().context as any)).rejects.toMatchObject({ status: 403, response: { code: 'WORKSPACE_ENROLLMENT_REQUIRED' } });
    expect(prisma.user.create).not.toHaveBeenCalled();
  });
  it.each(['https://other.example.com', undefined])('rejects unauthorized or missing origin (%s)', async azp => {
    verify.mockResolvedValue({ sub: 'subject-A', azp });
    const prisma = { user: { findUnique: jest.fn() } };
    const guard = new ClerkAuthGuard(config as any, prisma as any);
    await expect(guard.canActivate(request().context as any)).rejects.toThrow('Authentication failed');
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });
  it('does not resolve tenant for an invalid or expired token', async () => {
    verify.mockRejectedValue(new Error('token expired'));
    const prisma = { user: { findUnique: jest.fn() } };
    const guard = new ClerkAuthGuard(config as any, prisma as any);
    await expect(guard.canActivate(request().context as any)).rejects.toThrow('Authentication failed');
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('logs only a safe origin rejection reason without token or provider message', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    try {
      verify.mockRejectedValue({ reason: 'token-invalid-authorized-parties', message: 'sensitive-provider-detail' });
      const prisma = { user: { findUnique: jest.fn(), create: jest.fn() } };
      const guard = new ClerkAuthGuard(config as any, prisma as any);
      await expect(guard.canActivate(request().context as any)).rejects.toThrow('Authentication failed');
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalledWith('Clerk authorization rejected: token-origin-not-allowed');
      expect(JSON.stringify(warn.mock.calls)).not.toContain('sensitive-provider-detail');
      expect(JSON.stringify(warn.mock.calls)).not.toContain('synthetic');
    } finally {
      warn.mockRestore();
    }
  });

  it('distinguishes a verified but unenrolled Clerk subject without creating a workspace', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    try {
      verify.mockResolvedValue({ sub: 'unmapped-private-subject', azp: origin });
      const prisma = { user: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn() } };
      const guard = new ClerkAuthGuard(config as any, prisma as any);
      await expect(guard.canActivate(request().context as any)).rejects.toMatchObject({ status: 403, response: { code: 'WORKSPACE_ENROLLMENT_REQUIRED' } });
      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalledWith('Clerk authorization rejected: workspace-enrollment-required');
      expect(JSON.stringify(warn.mock.calls)).not.toContain('unmapped-private-subject');
    } finally {
      warn.mockRestore();
    }
  });
});