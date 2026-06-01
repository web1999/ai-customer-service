import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Request } from 'express';
import { TenantContextService } from '../services/tenant-context.service';
import { JwtPayload } from '../types/jwt-payload.type';

@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(private readonly tenantContext: TenantContextService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request & { user?: JwtPayload }>();
    this.tenantContext.requirePlatformAdmin(request.user);
    return true;
  }
}
