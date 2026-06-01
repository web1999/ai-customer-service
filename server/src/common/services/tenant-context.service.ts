import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException
} from '@nestjs/common';
import { JwtPayload } from '../types/jwt-payload.type';

@Injectable()
export class TenantContextService {
  requireTenant(payload?: JwtPayload) {
    if (!payload) {
      throw new UnauthorizedException('请先登录');
    }
    if (payload.userRole !== 'tenant_admin' || !payload.tenantId) {
      throw new ForbiddenException('仅租户管理员可访问该功能');
    }

    return BigInt(payload.tenantId);
  }

  requireTenantForWrite(payload?: JwtPayload, requestedTenantId?: string | null) {
    if (!payload) {
      throw new UnauthorizedException('请先登录');
    }
    if (payload.userRole === 'tenant_admin' && payload.tenantId) {
      return BigInt(payload.tenantId);
    }
    if (payload.userRole === 'platform_admin') {
      if (!requestedTenantId) {
        throw new BadRequestException('平台超管操作租户资源时必须指定租户');
      }

      return this.parseTenantId(requestedTenantId);
    }

    throw new ForbiddenException('当前账号未绑定有效租户');
  }

  resolveTenantScope(payload?: JwtPayload, requestedTenantId?: string | null) {
    if (!payload) {
      throw new UnauthorizedException('请先登录');
    }
    if (payload.userRole === 'platform_admin') {
      return requestedTenantId ? this.parseTenantId(requestedTenantId) : undefined;
    }
    if (payload.userRole === 'tenant_admin' && payload.tenantId) {
      return BigInt(payload.tenantId);
    }

    throw new ForbiddenException('当前账号未绑定有效租户');
  }

  requirePlatformAdmin(payload?: JwtPayload) {
    if (!payload) {
      throw new UnauthorizedException('请先登录');
    }
    if (payload.userRole !== 'platform_admin') {
      throw new ForbiddenException('仅平台超级管理员可访问该功能');
    }
  }

  isPlatformAdmin(payload?: JwtPayload) {
    return payload?.userRole === 'platform_admin';
  }

  private parseTenantId(value: string) {
    if (!/^\d+$/.test(value)) {
      throw new BadRequestException('租户 ID 格式不正确');
    }

    return BigInt(value);
  }
}
