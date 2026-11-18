import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PolicyModule } from '../policy/policy.module.js';
import { FILE_STORAGE } from './file-storage.js';
import { LocalVolumeStorage } from './local-volume-storage.js';
import { MaterialsController } from './materials.controller.js';
import { MaterialsService } from './materials.service.js';
import { MaterialUploadInterceptor } from './upload.interceptor.js';
import {
  MATERIALS_ACCESS,
  unavailableMaterialsAccess,
  type MaterialsAccess,
} from './materials-access.js';
import { MaterialsGuard, MaterialUploadGuard } from './materials.guard.js';

@Module({
  imports: [AuthModule, PolicyModule],
  controllers: [MaterialsController],
  providers: [
    MaterialsService,
    MaterialUploadInterceptor,
    MaterialsGuard,
    MaterialUploadGuard,
    { provide: MATERIALS_ACCESS, useValue: unavailableMaterialsAccess },
    { provide: FILE_STORAGE, useClass: LocalVolumeStorage },
  ],
  exports: [MaterialsService],
})
export class MaterialsModule {
  static withAccess(provider: Provider<MaterialsAccess>): DynamicModule {
    return { module: MaterialsModule, providers: [provider] };
  }
}
