import { ForbiddenException, ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PrismaAuditEventRepository } from "@repo/database";
import { RolesGuard } from "../authorization/role.guard";
import { WorkflowController } from "./workflow.controller";
import { WorkflowService } from "./workflow.service";

function principal(role: "JUDGE" | "COMPETITION_SECRETARY" | "ADMINISTRATOR") {
  return {
    userId: "00000000-0000-0000-0000-000000000001",
    username: "test_user",
    role,
    displayName: "Test User",
    sessionId: "00000000-0000-0000-0000-000000000002",
  };
}

describe("competition route", () => {
  test("inserting a team shifts existing performance orders atomically", async () => {
    const existing = [
      { id: "team-1", performanceOrder: 1 },
      { id: "team-2", performanceOrder: 2 },
    ];
    const updates: Array<{ id: string; performanceOrder: number }> = [];
    const created = {
      id: "team-new",
      competitionId: "competition-1",
      name: "تیم شماره 1",
      teamNumber: "1",
      coachName: "خانم پاشانجاتی",
      performanceTheme: "ریتمیک",
      performanceOrder: 1,
      status: "ACTIVE",
    };
    const transaction = {
      team: {
        findMany: jest.fn(async () => existing),
        update: jest.fn(async ({ where, data }: { where: { id: string }; data: { performanceOrder: number } }) => {
          updates.push({ id: where.id, performanceOrder: data.performanceOrder });
          return {};
        }),
        create: jest.fn(async () => created),
      },
    };
    const repositories = {
      competitions: { findById: jest.fn(async () => ({ id: "competition-1" })) },
      teams: { findById: jest.fn(async () => created) },
      auditEvents: { append: jest.fn(async () => ({})) },
    };
    const authorization = { requireRole: jest.fn() };
    const database = {
      client: {
        $transaction: jest.fn(async (callback: (tx: typeof transaction) => unknown) => callback(transaction)),
      },
    };
    const service = new WorkflowService(repositories as never, database as never, authorization as never);

    await expect(service.createTeam(principal("ADMINISTRATOR"), "competition-1", {
      name: "تیم شماره 1",
      teamNumber: "1",
      coachName: "خانم پاشانجاتی",
      performanceTheme: "ریتمیک",
      performanceOrder: 1,
    })).resolves.toMatchObject({ id: "team-new", performanceOrder: 1 });

    expect(updates).toContainEqual({ id: "team-1", performanceOrder: 2 });
    expect(updates).toContainEqual({ id: "team-2", performanceOrder: 3 });
  });

  test("accepts Persian-Indic digits in the competition date contract", async () => {
    const saved = {
      id: "00000000-0000-0000-0000-000000000011",
      name: "مسابقه 30 دی ماه",
      competitionDate: new Date("2027-01-20T00:00:00.000Z"),
      venue: "قیانوری",
      festivalType: "خیریه",
    };
    const repositories = {
      competitions: { save: jest.fn(async () => saved) },
      auditEvents: { append: jest.fn(async () => ({})) },
    };
    const authorization = { requireRole: jest.fn() };
    const service = new WorkflowService(repositories as never, {} as never, authorization as never);
    const controller = new WorkflowController(service);

    await expect(controller.createCompetition(
      { auth: principal("ADMINISTRATOR") } as never,
      {
        name: "مسابقه 30 دی ماه",
        competitionDate: "۲۰۲۷-۰۱-۲۰",
        venue: "قیانوری",
        festivalType: "خیریه",
      },
    )).resolves.toEqual(saved);
  });

  test("lists competitions through the backend repository", async () => {
    const competitions = [{
      id: "00000000-0000-0000-0000-000000000010",
      name: "مسابقه فهرست",
      competitionDate: new Date("2027-01-20T00:00:00.000Z"),
      venue: "تهران",
      festivalType: "ژیمناستیک",
    }];
    const repositories = {
      competitions: { list: jest.fn(async () => competitions) },
    };
    const authorization = { requireRole: jest.fn() };
    const service = new WorkflowService(
      repositories as never,
      {} as never,
      authorization as never,
    );
    const controller = new WorkflowController(service);

    await expect(controller.listCompetitions(
      { auth: principal("ADMINISTRATOR") } as never,
    )).resolves.toEqual(competitions);
    expect(authorization.requireRole).toHaveBeenCalledWith(
      principal("ADMINISTRATOR"),
      "READ_COMPETITION",
    );
  });

  test("creates a competition for Administrator and serializes audit dates", async () => {
    const saved = {
      id: "00000000-0000-0000-0000-000000000003",
      name: "مسابقه تستی 1",
      competitionDate: new Date("2027-01-20T00:00:00.000Z"),
      venue: "باشگاه قیانوری",
      festivalType: "Gym for all",
    };
    const repositories = {
      competitions: { save: jest.fn(async () => saved) },
      auditEvents: { append: jest.fn(async () => ({})) },
    };
    const authorization = { requireRole: jest.fn() };
    const service = new WorkflowService(
      repositories as never,
      {} as never,
      authorization as never,
    );
    const controller = new WorkflowController(service);

    await expect(controller.createCompetition(
      { auth: principal("ADMINISTRATOR") } as never,
      {
        name: "مسابقه تستی 1",
        competitionDate: "2027-01-20",
        venue: "باشگاه قیانوری",
        festivalType: "Gym for all",
      },
    )).resolves.toEqual(saved);
    expect(repositories.competitions.save).toHaveBeenCalledWith({
      name: "مسابقه تستی 1",
      competitionDate: new Date("2027-01-20T00:00:00.000Z"),
      venue: "باشگاه قیانوری",
      festivalType: "Gym for all",
    });
  });

  test("rejects Judge and Competition Secretary from creating competitions", async () => {
    const authorization = { requireRole: jest.fn(() => {
      throw new ForbiddenException("Forbidden");
    }) };
    const service = new WorkflowService(
      {
        competitions: { save: jest.fn() },
        auditEvents: { append: jest.fn() },
      } as never,
      {} as never,
      authorization as never,
    );

    for (const role of ["JUDGE", "COMPETITION_SECRETARY"] as const) {
      await expect(service.createCompetition(
        principal(role),
        {
          name: "Test",
          competitionDate: "2027-01-20",
          venue: "Venue",
          festivalType: "Gym for all",
        },
      )).rejects.toThrow("Forbidden");
    }
  });

  test("rejects invalid calendar dates at the controller boundary", async () => {
    const controller = new WorkflowController({} as never);

    await expect(controller.createCompetition(
      { auth: principal("ADMINISTRATOR") } as never,
      {
        name: "Test",
        competitionDate: "2027-02-30",
        venue: "Venue",
        festivalType: "Gym for all",
      },
    )).rejects.toBeDefined();
  });

  test("enforces Administrator role metadata on the create route", () => {
    const reflector = new Reflector();
    const guard = new RolesGuard(reflector);
    const handler = WorkflowController.prototype.createCompetition;
    const context = (role: "JUDGE" | "COMPETITION_SECRETARY" | "ADMINISTRATOR") => ({
      getHandler: () => handler,
      getClass: () => WorkflowController,
      switchToHttp: () => ({ getRequest: () => ({ auth: principal(role) }) }),
    }) as unknown as ExecutionContext;

    expect(() => guard.canActivate(context("JUDGE"))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(context("COMPETITION_SECRETARY"))).toThrow(ForbiddenException);
    expect(guard.canActivate(context("ADMINISTRATOR"))).toBe(true);
  });
});

describe("audit event persistence", () => {
  test("converts Date values to JSON-safe ISO strings", async () => {
    const create = jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
      id: "audit-1",
      occurredAt: new Date(),
      ...data,
    }));
    const repository = new PrismaAuditEventRepository({
      client: { auditEvent: { create } },
    } as never);

    await repository.append({
      actorId: principal("ADMINISTRATOR").userId,
      eventType: "COMPETITION_CREATED",
      outcome: "SUCCESS",
      targetType: "ENTITY",
      targetId: "competition-1",
      newValue: {
        name: "Test",
        competitionDate: new Date("2027-01-20T00:00:00.000Z"),
        nested: { createdAt: new Date("2027-01-20T00:00:00.000Z") },
      },
    });

    const firstCall = create.mock.calls[0];
    if (!firstCall) throw new Error("Audit create was not called");
    const data = firstCall[0].data as Record<string, unknown>;
    expect(data.newValue).toEqual({
      name: "Test",
      competitionDate: "2027-01-20T00:00:00.000Z",
      nested: { createdAt: "2027-01-20T00:00:00.000Z" },
    });
  });
});
