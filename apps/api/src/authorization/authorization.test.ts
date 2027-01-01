import { Reflector } from "@nestjs/core";
import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from "@nestjs/common";
import { AuthorizationPolicy } from "./authorization-policy";
import { RolesGuard } from "./role.guard";
import { ResourceAuthorizationService } from "./resource-authorization.service";
import { Public } from "./public.decorator";
import { Roles } from "./roles.decorator";

function principal(role: "JUDGE" | "COMPETITION_SECRETARY" | "ADMINISTRATOR", userId = "judge-a") {
  return {
    userId,
    username: "test_user",
    role,
    displayName: "Test",
    sessionId: "session",
  };
}

describe("authorization policy", () => {
  test("denies Secretary correction history and correction creation", () => {
    const policy = new AuthorizationPolicy();
    expect(policy.can("COMPETITION_SECRETARY", "READ_CORRECTION_HISTORY")).toBe(false);
    expect(policy.can("COMPETITION_SECRETARY", "CORRECT_SUBMITTED_SCORE")).toBe(false);
  });

  test("allows only Administrator correction and Judge owns drafts", () => {
    const policy = new AuthorizationPolicy();
    expect(policy.can("ADMINISTRATOR", "CORRECT_SUBMITTED_SCORE")).toBe(true);
    expect(policy.can("JUDGE", "SAVE_OWN_DRAFT")).toBe(true);
    expect(policy.can("JUDGE", "READ_CORRECTION_HISTORY")).toBe(false);
  });
});

describe("role guard", () => {
  test("uses server principal role and ignores client role fields", () => {
    const reflector = {
      getAllAndOverride: () => ["ADMINISTRATOR"],
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    const context = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          auth: principal("JUDGE"),
          body: { role: "ADMINISTRATOR" },
        }),
      }),
    } as unknown as ExecutionContext;

    expect(() => guard.canActivate(context)).toThrow("Forbidden");
  });

  class GuardMetadataFixture {
    unannotated() {}

    @Public()
    publicEndpoint() {}

    @Roles("JUDGE")
    judgeRoute() {}

    @Roles("ADMINISTRATOR")
    administratorRoute() {}

    @Roles("COMPETITION_SECRETARY")
    secretaryRoute() {}

    @Public()
    @Roles("ADMINISTRATOR")
    publicAndProtectedRoute() {}
  }

  function guardContext(
    handler: (...args: never[]) => unknown,
    auth?: ReturnType<typeof principal>,
  ): ExecutionContext {
    return {
      getHandler: () => handler,
      getClass: () => GuardMetadataFixture,
      switchToHttp: () => ({
        getRequest: () => ({
          auth,
          body: { role: "ADMINISTRATOR", userId: "client-supplied-id" },
        }),
      }),
    } as unknown as ExecutionContext;
  }

  const fixture = new GuardMetadataFixture();

  test("denies authenticated principal on route without role metadata", () => {
    const guard = new RolesGuard(new Reflector());
    expect(() =>
      guard.canActivate(guardContext(
        fixture.unannotated as (...args: never[]) => unknown,
        principal("JUDGE"),
      )),
    ).toThrow(ForbiddenException);
  });

  test("denies unauthenticated principal on protected route without role metadata", () => {
    const guard = new RolesGuard(new Reflector());
    expect(() =>
      guard.canActivate(guardContext(
        fixture.unannotated as (...args: never[]) => unknown,
      )),
    ).toThrow(UnauthorizedException);
  });

  test("denies unauthenticated principal on explicitly protected route", () => {
    const guard = new RolesGuard(new Reflector());
    expect(() =>
      guard.canActivate(guardContext(
        fixture.judgeRoute as (...args: never[]) => unknown,
      )),
    ).toThrow(UnauthorizedException);
  });

  test("allows Judge on Judge-authorized route", () => {
    const guard = new RolesGuard(new Reflector());
    expect(guard.canActivate(guardContext(
      fixture.judgeRoute as (...args: never[]) => unknown,
      principal("JUDGE"),
    ))).toBe(true);
  });

  test("denies Judge on Administrator-only route", () => {
    const guard = new RolesGuard(new Reflector());
    expect(() =>
      guard.canActivate(guardContext(
        fixture.administratorRoute as (...args: never[]) => unknown,
        principal("JUDGE"),
      )),
    ).toThrow(ForbiddenException);
  });

  test("denies Secretary on Administrator correction route", () => {
    const guard = new RolesGuard(new Reflector());
    expect(() =>
      guard.canActivate(guardContext(
        fixture.administratorRoute as (...args: never[]) => unknown,
        principal("COMPETITION_SECRETARY"),
      )),
    ).toThrow(ForbiddenException);
  });

  test("allows Administrator on Administrator-authorized route", () => {
    const guard = new RolesGuard(new Reflector());
    expect(guard.canActivate(guardContext(
      fixture.administratorRoute as (...args: never[]) => unknown,
      principal("ADMINISTRATOR"),
    ))).toBe(true);
  });

  test("allows explicitly public endpoint", () => {
    const guard = new RolesGuard(new Reflector());
    expect(guard.canActivate(guardContext(
      fixture.publicEndpoint as (...args: never[]) => unknown,
    ))).toBe(true);
  });

  test("public metadata cannot override explicit protected route metadata", () => {
    const guard = new RolesGuard(new Reflector());
    expect(() =>
      guard.canActivate(guardContext(
        fixture.publicAndProtectedRoute as (...args: never[]) => unknown,
        principal("JUDGE"),
      )),
    ).toThrow(ForbiddenException);
  });
});

describe("resource authorization", () => {
  function createRepositories(overrides: Record<string, unknown> = {}) {
    return {
      competitions: {
        findById: async (id: string) => id === "competition-a"
          ? { id, name: "A" }
          : null,
      },
      teams: {
        findById: async (id: string) => id === "team-a"
          ? { id, competitionId: "competition-a" }
          : null,
      },
      judgeAssignments: {
        find: async (competitionId: string, judgeId: string) =>
          competitionId === "competition-a" && judgeId === "judge-a"
            ? { id: "assignment-a", competitionId, judgeId, status: "ACTIVE" }
            : null,
        findById: async (id: string) => id === "assignment-a"
          ? {
              id,
              competitionId: "competition-a",
              judgeId: "judge-a",
              status: "ACTIVE",
            }
          : null,
      },
      scoringForms: {
        findById: async (id: string) => id === "form-a"
          ? {
              id,
              competitionId: "competition-a",
              teamId: "team-a",
              assignmentId: "assignment-a",
              status: "IN_PROGRESS",
              revision: 2,
            }
          : null,
      },
      submissions: {
        findById: async (id: string) => id === "submission-a"
          ? { id, formId: "form-a" }
          : null,
      },
      corrections: {
        listBySubmission: async () => [],
        listEffectiveValues: async () => [],
      },
      ...overrides,
    };
  }

  test("Judge cannot access another Judge's form", async () => {
    const service = new ResourceAuthorizationService(createRepositories() as never);
    await expect(
      service.requireJudgeFormRead(principal("JUDGE", "judge-b"), "form-a", "competition-a"),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  test("cross-competition form access is denied", async () => {
    const service = new ResourceAuthorizationService(createRepositories() as never);
    await expect(
      service.requireJudgeFormRead(principal("JUDGE", "judge-a"), "form-a", "competition-b"),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  test("Secretary cannot read correction history or create corrections", async () => {
    const service = new ResourceAuthorizationService(createRepositories() as never);
    await expect(
      service.requireCorrectionHistoryRead(
        principal("COMPETITION_SECRETARY"),
        "competition-a",
        "submission-a",
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.requireCorrection(
        principal("COMPETITION_SECRETARY"),
        "competition-a",
        "submission-a",
        "Approved reason",
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  test("Administrator correction requires a reason", async () => {
    const service = new ResourceAuthorizationService(createRepositories() as never);
    await expect(
      service.requireCorrection(
        principal("ADMINISTRATOR"),
        "competition-a",
        "submission-a",
        " ",
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.requireCorrection(
        principal("ADMINISTRATOR"),
        "competition-a",
        "submission-a",
        "Data entry correction",
      ),
    ).resolves.toBeUndefined();
  });

  test("completed form draft mutation is denied", async () => {
    const repositories = createRepositories();
    repositories.scoringForms.findById = async (id: string) => id === "form-a"
      ? {
          id,
          competitionId: "competition-a",
          teamId: "team-a",
          assignmentId: "assignment-a",
          status: "COMPLETED",
          revision: 3,
        }
      : null;
    const service = new ResourceAuthorizationService(repositories as never);
    await expect(
      service.requireOwnDraftMutation(principal("JUDGE"), "form-a", 3),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
