export type JwtPayload = {
  sub: string;
  username: string;
  tenantId: string | null;
  userRole: 'platform_admin' | 'tenant_admin';
};
