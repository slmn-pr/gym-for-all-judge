import { Controller, Get } from "@nestjs/common";
import type { HealthResponse } from "@repo/contracts";
import { Public } from "../authorization/public.decorator";

@Controller("health")
@Public()
export class HealthController {
  @Get()
  getHealth(): HealthResponse {
    return {
      status: "ok",
      timestamp: new Date().toISOString(),
    };
  }
}
