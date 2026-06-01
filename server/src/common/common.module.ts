import { Global, Module } from '@nestjs/common';
import { PlatformAdminGuard } from './guards/platform-admin.guard';
import { TenantAdminGuard } from './guards/tenant-admin.guard';
import { TenantAccessService } from './services/tenant-access.service';
import { TenantContextService } from './services/tenant-context.service';
import { CryptoService } from './utils/crypto.service';

@Global()
@Module({
  providers: [
    CryptoService,
    TenantContextService,
    TenantAccessService,
    PlatformAdminGuard,
    TenantAdminGuard
  ],
  exports: [
    CryptoService,
    TenantContextService,
    TenantAccessService,
    PlatformAdminGuard,
    TenantAdminGuard
  ]
})
export class CommonModule {}
