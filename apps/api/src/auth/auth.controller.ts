import { Body, Controller, Get, Post, Req, Res, UseGuards } from "@nestjs/common";
import type { Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { AuthenticationService } from "./auth.service";
import { SessionGuard, AuthenticatedRequest } from "./session.guard";
import { CsrfOriginGuard } from "./csrf.guard";
import { Public } from "../authorization/public.decorator";
import { Roles } from "../authorization/roles.decorator";
import { RolesGuard } from "../authorization/role.guard";

@Controller("auth")
export class AuthController {
  constructor(private readonly authentication: AuthenticationService) {}

  @Post("login")
  @Public()
  @UseGuards(CsrfOriginGuard)
  async login(
    @Body() body: Record<string, unknown>,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const username = typeof body.username === "string"
      ? body.username
      : typeof body.accountId === "string" ? body.accountId : "";
    const password = typeof body.password === "string" ? body.password : "";
    const correlationId = correlationIdFrom(request);
    const result = await this.authentication.login(username, password, correlationId);
    this.authentication.setSessionCookie(response, result.sessionToken);
    return {
      userId: result.principal.userId,
      username: result.principal.username,
      role: result.principal.role,
      displayName: result.principal.displayName,
      judgeNumber: result.principal.judgeNumber,
    };
  }

  @Post("logout")
  @Roles("JUDGE", "COMPETITION_SECRETARY", "ADMINISTRATOR")
  @UseGuards(CsrfOriginGuard, SessionGuard, RolesGuard)
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authentication.logout(request.auth!, correlationIdFrom(request));
    this.authentication.clearSessionCookie(response);
    return { loggedOut: true };
  }

  @Get("me")
  @Roles("JUDGE", "COMPETITION_SECRETARY", "ADMINISTRATOR")
  @UseGuards(SessionGuard, RolesGuard)
  async me(@Req() request: AuthenticatedRequest) {
    return {
      userId: request.auth!.userId,
      username: request.auth!.username,
      role: request.auth!.role,
      displayName: request.auth!.displayName,
      judgeNumber: request.auth!.judgeNumber,
    };
  }
}

function correlationIdFrom(request: Request): string {
  const value = request.headers["x-correlation-id"];
  const candidate = Array.isArray(value) ? value[0] : value;
  return candidate && candidate.length <= 128 ? candidate : randomUUID();
}
