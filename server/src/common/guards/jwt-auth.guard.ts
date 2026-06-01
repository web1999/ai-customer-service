import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { PrismaService } from '../../database/prisma.service';
import { JwtPayload } from '../types/jwt-payload.type';

type RawAdminTenantIdentity = {
  tenant_id: bigint | null;
  user_role: string | null;
};

type AdminUserTenantIdentity = {
  id: bigint;
  tenantId?: bigint | null;
  userRole?: string | null;
};

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: JwtPayload }>();
    const token = this.extractToken(request);

    if (!token) {
      throw new UnauthorizedException('请先登录');
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.configService.get<string>('jwt.secret')
      });
      request.user = await this.hydratePayload(payload);
      return true;
    } catch {
      throw new UnauthorizedException('登录已过期，请重新登录');
    }
  }

  private extractToken(request: Request) {
    const authorization = request.headers.authorization;
    if (!authorization) {
      return undefined;
    }

    const [type, token] = authorization.split(' ');
    return type === 'Bearer' ? token : undefined;
  }

  private async hydratePayload(payload: JwtPayload): Promise<JwtPayload> {
    const userId = this.parseUserId(payload.sub);
    const user = await this.prisma.adminUser.findFirst({
      where: {
        id: userId,
        isDeleted: false
      }
    });
    if (!user || user.status !== 1) {
      throw new UnauthorizedException('登录已过期，请重新登录');
    }
    const identity = await this.getTenantIdentity(user);

    return {
      sub: user.id.toString(),
      username: user.username,
      tenantId: identity.tenantId ? identity.tenantId.toString() : null,
      userRole: identity.userRole as JwtPayload['userRole']
    };
  }

  private parseUserId(value: string) {
    if (!/^\d+$/.test(value)) {
      throw new UnauthorizedException('登录已过期，请重新登录');
    }

    return BigInt(value);
  }

  private async getTenantIdentity(user: AdminUserTenantIdentity) {
    if (user.tenantId !== undefined && user.userRole !== undefined) {
      return {
        tenantId: user.tenantId || null,
        userRole: user.userRole || 'tenant_admin'
      };
    }

    const rows = await this.prisma.$queryRaw<RawAdminTenantIdentity[]>`
      SELECT tenant_id, user_role
      FROM t_admin_user
      WHERE id = ${user.id} AND is_deleted = false
      LIMIT 1
    `;
    const identity = rows[0];

    return {
      tenantId: identity?.tenant_id || null,
      userRole: identity?.user_role || 'tenant_admin'
    };
  }
}
