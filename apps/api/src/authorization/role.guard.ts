import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { ApplicationRole } from "@repo/domain";
import type { AuthenticatedRequest } from "../auth/session.guard";
import { ROLES_KEY } from "./roles.decorator";
import { PUBLIC_KEY } from "./public.decorator";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<ApplicationRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (requiredRoles !== undefined) {
      if (requiredRoles.length === 0) {
        throw new ForbiddenException("Forbidden");
      }
      const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
      if (!request.auth) {
        throw new UnauthorizedException("Authentication required");
      }
      if (!requiredRoles.includes(request.auth.role)) {
        throw new ForbiddenException("Forbidden");
      }
      return true;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic === true) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.auth) {
      throw new UnauthorizedException("Authentication required");
    }
    throw new ForbiddenException("Forbidden");
  }
}
