import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { AuthController } from "./auth.controller";
import { AuthenticationService } from "./auth.service";
import { CredentialVerifier, EnvironmentCredentialVerifier } from "./credential-verifier";
import { CsrfOriginGuard } from "./csrf.guard";
import { SessionGuard } from "./session.guard";
import { AuthorizationModule } from "../authorization/authorization.module";
import { RolesGuard } from "../authorization/role.guard";

@Module({
  imports: [DatabaseModule, AuthorizationModule],
  controllers: [AuthController],
  providers: [
    AuthenticationService,
    SessionGuard,
    CsrfOriginGuard,
    RolesGuard,
    {
      provide: CredentialVerifier,
      useFactory: () => new EnvironmentCredentialVerifier(process.env.AUTH_CREDENTIALS),
    },
  ],
  exports: [AuthenticationService, SessionGuard],
})
export class AuthModule {}
