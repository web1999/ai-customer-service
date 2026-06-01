import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../database/prisma.service';

type RawAdminTenantIdentity = {
  tenant_id: bigint | null;
  user_role: string | null;
};

type AdminUserWithOptionalTenant = {
  id: bigint;
  tenantId?: bigint | null;
  userRole?: string | null;
};

@Injectable()
export class UsersService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService
  ) {}

  async onModuleInit() {
    await this.bootstrapAdmin();
    await this.bootstrapDefaultTenantAdmin();
  }

  async findByUsername(username: string) {
    const user = await this.prisma.adminUser.findFirst({
      where: {
        username,
        isDeleted: false
      }
    });
    return this.withTenantIdentity(user);
  }

  async findById(id: bigint) {
    const user = await this.prisma.adminUser.findFirst({
      where: {
        id,
        isDeleted: false
      }
    });
    return this.withTenantIdentity(user);
  }

  toSafeUser(user: {
    id: bigint;
    username: string;
    displayName: string;
    avatarUrl: string;
    status: number;
    lastLoginAt: Date | null;
    tenantId?: bigint | null;
    userRole?: string | null;
  }) {
    return {
      id: user.id.toString(),
      username: user.username,
      tenantId: user.tenantId ? user.tenantId.toString() : null,
      userRole: user.userRole || 'tenant_admin',
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      status: user.status,
      lastLoginAt: user.lastLoginAt
    };
  }

  private async withTenantIdentity<T extends AdminUserWithOptionalTenant | null>(user: T) {
    if (!user) {
      return user;
    }

    if (user.tenantId !== undefined && user.userRole !== undefined) {
      return user;
    }

    const rows = await this.prisma.$queryRaw<RawAdminTenantIdentity[]>`
      SELECT tenant_id, user_role
      FROM t_admin_user
      WHERE id = ${user.id} AND is_deleted = false
      LIMIT 1
    `;
    const identity = rows[0];
    if (!identity) {
      return user;
    }

    return {
      ...user,
      tenantId: identity.tenant_id,
      userRole: identity.user_role || 'tenant_admin'
    };
  }

  async updateLoginInfo(id: bigint, ip: string) {
    await this.prisma.adminUser.update({
      where: { id },
      data: {
        lastLoginAt: new Date(),
        lastLoginIp: ip
      }
    });
  }

  private async bootstrapAdmin() {
    const username = this.configService.get<string>('ADMIN_USERNAME') || 'admin';
    const password = this.configService.get<string>('ADMIN_PASSWORD');

    if (!password) {
      return;
    }

    const existingAdmin = await this.findByUsername(username);
    if (existingAdmin) {
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await this.prisma.adminUser.create({
      data: {
        username,
        passwordHash,
        displayName: '管理员',
        userRole: 'platform_admin',
        status: 1
      }
    });
  }

  private async bootstrapDefaultTenantAdmin() {
    const username = this.configService.get<string>('TENANT_ADMIN_USERNAME');
    const password = this.configService.get<string>('TENANT_ADMIN_PASSWORD');
    if (!username || !password) {
      return;
    }

    const existing = await this.findByUsername(username);
    if (existing) {
      return;
    }

    const tenant = await this.prisma.tenant.findFirst({
      where: {
        tenantCode: 'default',
        isDeleted: false
      }
    });
    if (!tenant) {
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await this.prisma.adminUser.create({
      data: {
        tenantId: tenant.id,
        userRole: 'tenant_admin',
        username,
        passwordHash,
        displayName: '默认租户管理员',
        status: 1
      }
    });
  }
}
