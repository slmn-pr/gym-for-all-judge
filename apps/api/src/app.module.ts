import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { HealthModule } from "./health/health.module";
import { validateEnvironment } from "./environment";
import { DatabaseModule } from "./database/database.module";
import { AuthModule } from "./auth/auth.module";
import { AuthorizationModule } from "./authorization/authorization.module";
import { WorkflowModule } from "./workflows/workflow.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnvironment,
    }),
    HealthModule,
    DatabaseModule,
    AuthModule,
    AuthorizationModule,
    WorkflowModule,
  ],
})
export class AppModule {}
