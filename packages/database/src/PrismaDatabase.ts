import { PrismaClient } from "@prisma/client";

export class PrismaDatabase {
  readonly client = new PrismaClient();

  async connect(): Promise<void> {
    await this.client.$connect();
  }

  async disconnect(): Promise<void> {
    await this.client.$disconnect();
  }
}
