import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { Request } from "express";
import { AuthenticationService } from "./auth.service";

export interface AuthenticatedRequest extends Request {
  auth?: import("./auth-principal").AuthPrincipal;
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly authentication: AuthenticationService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const providedCorrelation = request.headers["x-correlation-id"];
    const correlationId = Array.isArray(providedCorrelation)
      ? (providedCorrelation[0] ?? randomCorrelationId())
      : typeof providedCorrelation === "string" && providedCorrelation.length <= 128
        ? providedCorrelation
        : randomCorrelationId();
    request.auth = await this.authentication.validateRequest(request, correlationId);
    return true;
  }
}

function randomCorrelationId(): string {
  return randomUUID();
}
