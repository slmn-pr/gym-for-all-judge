import { Module, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaDatabase, PrismaRepositories } from "@repo/database";

@Module({
  providers: [
    PrismaDatabase,
    {
      provide: PrismaRepositories,
      inject: [PrismaDatabase],
      useFactory: (database: PrismaDatabase) => new PrismaRepositories(database),
    },
  ],
  exports: [PrismaDatabase, PrismaRepositories],
})
export class DatabaseModule implements OnModuleInit, OnModuleDestroy {
  constructor(private readonly database: PrismaDatabase) {}

  async onModuleInit(): Promise<void> {
    await this.database.connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.database.disconnect();
  }
}
