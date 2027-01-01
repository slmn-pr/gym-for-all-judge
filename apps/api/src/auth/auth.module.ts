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
  judge2: {
    id: "00000000-0000-0000-0000-000000000004",
    username: "judge2",
    password: "Judge2!123",
    displayName: "داور آزمایشی 2",
    role: "JUDGE" as const,
    judgeNumber: "2",
  },
  judge3: {
    id: "00000000-0000-0000-0000-000000000005",
    username: "judge3",
    password: "Judge3!123",
    displayName: "داور آزمایشی 3",
    role: "JUDGE" as const,
    judgeNumber: "3",
  },
  secretary2: {
    id: "00000000-0000-0000-0000-000000000006",
    username: "secretary2",
    password: "Secretary2!123",
    displayName: "دبیر آزمایشی 2",
    role: "COMPETITION_SECRETARY" as const,
  },
};

class DevelopmentAccountSeed implements OnModuleInit {
  constructor(@Inject(PrismaDatabase) private readonly database: PrismaDatabase) {}

  private async seedTournamentData(): Promise<void> {
    const competitionId = "10000000-0000-4000-8000-000000000001";
    await this.database.client.competition.upsert({
      where: { id: competitionId },
      create: {
        id: competitionId,
        name: "مسابقه آزمایشی گیمنور",
        competitionDate: new Date("2027-01-20T00:00:00.000Z"),
        venue: "تهران - مجموعه ورزشی قیانوری",
        festivalType: "ژیمناستیک همگانی",
      },
      update: {
        name: "مسابقه آزمایشی گیمنور",
        competitionDate: new Date("2027-01-20T00:00:00.000Z"),
        venue: "تهران - مجموعه ورزشی قیانوری",
        festivalType: "ژیمناستیک همگانی",
      },
    });

    for (const team of [
      { id: "20000000-0000-4000-8000-000000000001", name: "تیم ستاره", teamNumber: "1", coachName: "مریم احمدی", performanceTheme: "ریتمیک", performanceOrder: 1 },
      { id: "20000000-0000-4000-8000-000000000002", name: "تیم شکوه", teamNumber: "2", coachName: "سارا رضایی", performanceTheme: "حرکتی آزاد", performanceOrder: 2 },
    ]) {
      await this.database.client.team.upsert({
        where: { id: team.id },
        create: { ...team, competitionId, status: "ACTIVE" },
        update: { ...team, competitionId, status: "ACTIVE" },
      });
    }

    for (const judgeId of [
      TEST_ACCOUNTS.judge.id,
      TEST_ACCOUNTS.judge2.id,
      TEST_ACCOUNTS.judge3.id,
    ]) {
      await this.database.client.judgeAssignment.upsert({
        where: {
          competitionId_judgeId: { competitionId, judgeId },
        },
        create: {
          competitionId,
          judgeId,
          judgeNumber: judgeId === TEST_ACCOUNTS.judge.id
            ? "1"
            : judgeId === TEST_ACCOUNTS.judge2.id ? "2" : "3",
          status: "ACTIVE",
        },
        update: {
          status: "ACTIVE",
        },
      });
    }

    const configurationId = "30000000-0000-4000-8000-000000000001";
    await this.database.client.scoringConfiguration.upsert({
      where: { id: configurationId },
      create: { id: configurationId, competitionId, version: 1, isActive: true, approvedAt: new Date("2027-01-01T00:00:00.000Z") },
      update: { isActive: true, approvedAt: new Date("2027-01-01T00:00:00.000Z") },
    });

    const sectionId = "40000000-0000-4000-8000-000000000001";
    await this.database.client.scoringSection.upsert({
      where: { id: sectionId },
      create: { id: sectionId, configurationId, key: "overall", displayName: "ارزیابی کلی", displayOrder: 1, isActive: true },
      update: { displayName: "ارزیابی کلی", displayOrder: 1, isActive: true },
    });

    await this.database.client.scoringCriterion.upsert({
      where: { id: "50000000-0000-4000-8000-000000000001" },
      create: {
        id: "50000000-0000-4000-8000-000000000001",
        configurationId,
        sectionId,
        key: "composition",
        displayName: "ترکیب حرکتی",
        displayOrder: 1,
        required: true,
        isActive: true,
      },
      update: { displayName: "ترکیب حرکتی", required: true, isActive: true },
    });
  }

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
      credentials[account.username] = await hashPasswordAsync(account.password);
    }

    await this.seedTournamentData();
    process.env.AUTH_CREDENTIALS = JSON.stringify(credentials);
    console.table(
      Object.values(TEST_ACCOUNTS).map((account) => ({
        role: account.role,
        username: account.username,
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
