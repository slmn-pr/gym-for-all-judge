import { forwardRef, Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { AuthModule } from "../auth/auth.module";
import { SessionGuard } from "../auth/session.guard";
import { AuthorizationPolicy } from "./authorization-policy";
import { ResourceAuthorizationService } from "./resource-authorization.service";
import { RolesGuard } from "./role.guard";
import { AuthorizationController } from "./authorization.controller";

@Module({
  imports: [DatabaseModule, forwardRef(() => AuthModule)],
  controllers: [AuthorizationController],
  providers: [AuthorizationPolicy, ResourceAuthorizationService, RolesGuard, SessionGuard],
  exports: [AuthorizationPolicy, ResourceAuthorizationService, RolesGuard, SessionGuard],
})
export class AuthorizationModule {}
