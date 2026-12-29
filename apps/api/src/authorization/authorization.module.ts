import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { AuthorizationPolicy } from "./authorization-policy";
import { ResourceAuthorizationService } from "./resource-authorization.service";
import { RolesGuard } from "./role.guard";
import { AuthorizationController } from "./authorization.controller";

@Module({
  imports: [DatabaseModule],
  controllers: [AuthorizationController],
  providers: [AuthorizationPolicy, ResourceAuthorizationService, RolesGuard],
  exports: [AuthorizationPolicy, ResourceAuthorizationService, RolesGuard],
})
export class AuthorizationModule {}
