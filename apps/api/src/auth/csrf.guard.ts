import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import type { Request } from "express";

@Injectable()
export class CsrfOriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (!["POST", "PUT", "PATCH", "DELETE"].includes(request.method.toUpperCase())) {
      return true;
    }
    const origin = request.headers.origin;
    if (!origin) {
      if (process.env.NODE_ENV === "production") {
        throw new ForbiddenException("Cross-origin request rejected");
      }
      return true;
    }
    const configuredOrigin = process.env.PUBLIC_API_ORIGIN;
    let allowedOrigin = configuredOrigin
      ? configuredOrigin.includes("://") ? configuredOrigin : `https://${configuredOrigin}`
      : undefined;
    if (!allowedOrigin) {
      const host = request.get("host");
      if (host) {
        allowedOrigin = `${request.protocol}://${host}`;
      }
    }
    if (!allowedOrigin) {
      throw new ForbiddenException("Cross-origin request rejected");
    }
    try {
      if (new URL(origin).origin !== new URL(allowedOrigin).origin) {
        throw new ForbiddenException("Cross-origin request rejected");
      }
    } catch (error) {
      if (error instanceof ForbiddenException) {
        throw error;
      }
      throw new ForbiddenException("Cross-origin request rejected");
    }
    return true;
  }
}
