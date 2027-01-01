import { forwardRef, Inject, Module, OnModuleInit } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { PrismaDatabase } from "@repo/database";
import { AuthController } from "./auth.controller";
import { AuthenticationService } from "./auth.service";
import { CredentialVerifier, EnvironmentCredentialVerifier, hashPasswordAsync } from "./credential-verifier";
import { CsrfOriginGuard } from "./csrf.guard";
import { SessionGuard } from "./session.guard";
import { AuthorizationModule } from "../authorization/authorization.module";
import { RolesGuard } from "../authorization/role.guard";

export const TEST_ACCOUNTS = {
  judge: {
    id: "00000000-0000-0000-0000-000000000001",
    username: "judge",
    password: "Judge!123",
    displayName: "داور آزمایشی",
    role: "JUDGE" as const,
    judgeNumber: "1",
  },
  secretary: {
    id: "00000000-0000-0000-0000-000000000002",
    username: "secretary",
    password: "Secretary!123",
    displayName: "دبیر آزمایشی",
    role: "COMPETITION_SECRETARY" as const,
  },
  administrator: {
    id: "00000000-0000-0000-0000-000000000003",
    username: "administrator",
    password: "Admin!123",
    displayName: "مدیر آزمایشی",
    role: "ADMINISTRATOR" as const,
  },
};

class DevelopmentAccountSeed implements OnModuleInit {
  constructor(@Inject(PrismaDatabase) private readonly database: PrismaDatabase) {}

  async onModuleInit(): Promise<void> {
    if (process.env.DEV_TEST_ACCOUNTS === "false") {
      return;
    }

    const credentials: Record<string, string> = {};
    for (const account of Object.values(TEST_ACCOUNTS)) {
      await this.database.client.user.upsert({
        where: { id: account.id },
        create: {
          id: account.id,
          username: account.username,
          displayName: account.displayName,
          role: account.role,
          judgeNumber: "judgeNumber" in account ? account.judgeNumber : null,
          accountStatus: "ACTIVE",
        },
        update: {
          username: account.username,
          displayName: account.displayName,
          role: account.role,
          judgeNumber: "judgeNumber" in account ? account.judgeNumber : null,
          accountStatus: "ACTIVE",
        },
      });
      credentials[account.id] = await hashPasswordAsync(account.password);
    }
    process.env.AUTH_CREDENTIALS = JSON.stringify(credentials);
    console.table(
      Object.values(TEST_ACCOUNTS).map((account) => ({
        role: account.role,
        accountId: account.id,
        username: account.username,
        password: account.password,
      })),
    );
  }
}

@Module({
  imports: [DatabaseModule, forwardRef(() => AuthorizationModule)],
  controllers: [AuthController],
  providers: [
    AuthenticationService,
    DevelopmentAccountSeed,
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
