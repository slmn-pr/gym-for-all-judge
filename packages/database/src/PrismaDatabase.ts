import { PrismaClient } from "@prisma/client";

export class PrismaDatabase {
  readonly client: PrismaClient;

  constructor(client = new PrismaClient()) {
    this.client = client;
  }

  async connect(): Promise<void> {
    await this.client.$connect();
  }

  async disconnect(): Promise<void> {
    await this.client.$disconnect();
  }
}
