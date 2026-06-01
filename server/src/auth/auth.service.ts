import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { TenantAccessService } from '../common/services/tenant-access.service';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly tenantAccessService: TenantAccessService
  ) {}

  async login(dto: LoginDto, ip: string) {
    const user = await this.usersService.findByUsername(dto.username);
    if (!user || user.status !== 1) {
      throw new UnauthorizedException('账号或密码错误');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('账号或密码错误');
    }

    await this.usersService.updateLoginInfo(user.id, ip);

    const payload: JwtPayload = {
      sub: user.id.toString(),
      username: user.username,
      tenantId: user.tenantId?.toString() || null,
      userRole: user.userRole as JwtPayload['userRole']
    };

    return {
      accessToken: await this.jwtService.signAsync(payload),
      ...(await this.buildAuthContext({
        ...user,
        lastLoginAt: new Date()
      }))
    };
  }

  async me(payload: JwtPayload) {
    const user = await this.usersService.findById(BigInt(payload.sub));
    if (!user || user.status !== 1) {
      throw new UnauthorizedException('请先登录');
    }

    return this.buildAuthContext(user);
  }

  private async buildAuthContext(user: Awaited<ReturnType<UsersService['findById']>>) {
    if (!user) {
      throw new UnauthorizedException('请先登录');
    }

    const safeUser = this.usersService.toSafeUser(user);
    if (user.userRole !== 'tenant_admin' || !user.tenantId) {
      return {
        user: safeUser,
        tenant: null,
        plan: null
      };
    }

    const access = await this.tenantAccessService.getTenantAccess(user.tenantId);
    return {
      user: safeUser,
      tenant: access.tenant,
      plan: access.plan
    };
  }
}
