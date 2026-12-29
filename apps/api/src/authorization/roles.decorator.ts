import { SetMetadata } from "@nestjs/common";
import type { ApplicationRole } from "@repo/domain";

export const ROLES_KEY = "authorization_roles";
export const Roles = (...roles: ApplicationRole[]) => SetMetadata(ROLES_KEY, roles);
