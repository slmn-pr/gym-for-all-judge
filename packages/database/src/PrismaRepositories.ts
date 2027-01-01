import { Role } from "@prisma/client";
import type {
  AuditEvent,
  AuditEventRepository,
  Competition,
  CompetitionRepository,
  CorrectionRepository,
  CriterionSnapshot,
  DraftCriterionValue,
  EffectiveCriterionValue,
  JudgeAssignment,
  JudgeAssignmentRepository,
  FinalSubmission,
  ScoringForm,
  ScoringFormRepository,
  Session,
  SessionRepository,
  ScoreCorrection,
  SubmissionRepository,
  Team,
  TeamRepository,
  User,
  UserRepository,
} from "@repo/domain";
import { PrismaDatabase } from "./PrismaDatabase.js";

function roleToPrisma(role: User["role"]): Role {
  return role === "COMPETITION_SECRETARY"
    ? Role.COMPETITION_SECRETARY
    : role === "ADMINISTRATOR"
      ? Role.ADMINISTRATOR
      : Role.JUDGE;
}

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly db: PrismaDatabase) {}

  async findById(id: string): Promise<User | null> {
    const user = await this.db.client.user.findUnique({ where: { id } });
    return user
      ? {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          judgeNumber: user.judgeNumber ?? undefined,
          role: user.role === "COMPETITION_SECRETARY"
            ? "COMPETITION_SECRETARY"
            : user.role === "ADMINISTRATOR"
              ? "ADMINISTRATOR"
              : "JUDGE",
          accountStatus: user.accountStatus === "DEACTIVATED" ? "DEACTIVATED" : "ACTIVE",
        }
      : null;
  }

  async findByUsername(username: string): Promise<User | null> {
    const normalized = username.trim().toLowerCase();
    if (!normalized) return null;
    const user = await this.db.client.user.findUnique({ where: { username: normalized } });
    return user ? this.findById(user.id) : null;
  }

  async updateUsername(id: string, username: string): Promise<User> {
    const normalized = username.trim().toLowerCase();
    const saved = await this.db.client.user.update({
      where: { id },
      data: { username: normalized },
    });
    return this.findById(saved.id) as Promise<User>;
  }

  async save(
    user: Omit<User, "id"> & { id?: string },
  ): Promise<User> {
    const normalizedUsername = user.username.trim().normalize("NFKC").toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(normalizedUsername)) {
      throw new Error("Username must be 3-64 characters and use lowercase letters, numbers, dots, underscores, or hyphen");
    }
    const data = {
      username: normalizedUsername,
      displayName: user.displayName,
      judgeNumber: user.judgeNumber,
      role: roleToPrisma(user.role),
      accountStatus: user.accountStatus,
    };
    const saved = user.id
      ? await this.db.client.user.update({ where: { id: user.id }, data })
      : await this.db.client.user.create({
          data,
        });
    return this.findById(saved.id) as Promise<User>;
  }
}

export class PrismaCompetitionRepository implements CompetitionRepository {
  constructor(private readonly db: PrismaDatabase) {}

  async findById(id: string): Promise<Competition | null> {
    const competition = await this.db.client.competition.findUnique({ where: { id } });
    return competition
      ? {
          id: competition.id,
          name: competition.name,
          competitionDate: competition.competitionDate,
          venue: competition.venue,
          festivalType: competition.festivalType,
        }
      : null;
  }

  async save(
    competition: Omit<Competition, "id"> & { id?: string },
  ): Promise<Competition> {
    const data = {
      name: competition.name,
      competitionDate: competition.competitionDate,
      venue: competition.venue,
      festivalType: competition.festivalType,
    };
    const saved = competition.id
      ? await this.db.client.competition.update({
          where: { id: competition.id },
          data,
        })
      : await this.db.client.competition.create({
          data,
        });
    return (await this.findById(saved.id)) as Competition;
  }

  async list(): Promise<Competition[]> {
    const competitions = await this.db.client.competition.findMany({
      orderBy: { competitionDate: "asc" },
    });
    return competitions.map((competition) => ({
      id: competition.id,
      name: competition.name,
      competitionDate: competition.competitionDate,
      venue: competition.venue,
      festivalType: competition.festivalType,
    }));
  }
}

export class PrismaTeamRepository implements TeamRepository {
  constructor(private readonly db: PrismaDatabase) {}

  async findById(id: string): Promise<Team | null> {
    const team = await this.db.client.team.findUnique({ where: { id } });
    return team
      ? {
          id: team.id,
          competitionId: team.competitionId,
          name: team.name,
          teamNumber: team.teamNumber,
          coachName: team.coachName,
          performanceTheme: team.performanceTheme,
          performanceOrder: team.performanceOrder,
          status: team.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
        }
      : null;
  }

  async listByCompetition(competitionId: string): Promise<Team[]> {
    const teams = await this.db.client.team.findMany({
      where: { competitionId },
      orderBy: { performanceOrder: "asc" },
    });
    return teams.map((team) => ({
      id: team.id,
      competitionId: team.competitionId,
      name: team.name,
      teamNumber: team.teamNumber,
      coachName: team.coachName,
      performanceTheme: team.performanceTheme,
      performanceOrder: team.performanceOrder,
      status: team.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
    }));
  }

  async save(team: Omit<Team, "id"> & { id?: string }): Promise<Team> {
    const data = {
      name: team.name,
      teamNumber: team.teamNumber,
      coachName: team.coachName,
      performanceTheme: team.performanceTheme,
      performanceOrder: team.performanceOrder,
      status: team.status,
    };
    const saved = team.id
      ? await this.db.client.team.update({ where: { id: team.id }, data })
      : await this.db.client.team.create({
          data: { competitionId: team.competitionId, ...data },
        });
    return (await this.findById(saved.id)) as Team;
  }
}

export class PrismaJudgeAssignmentRepository implements JudgeAssignmentRepository {
  constructor(private readonly db: PrismaDatabase) {}

  async findById(id: string): Promise<JudgeAssignment | null> {
    const assignment = await this.db.client.judgeAssignment.findUnique({ where: { id } });
    return assignment
      ? {
          id: assignment.id,
          competitionId: assignment.competitionId,
          judgeId: assignment.judgeId,
          judgeNumber: assignment.judgeNumber ?? undefined,
          status: assignment.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
        }
      : null;
  }

  async find(competitionId: string, judgeId: string): Promise<JudgeAssignment | null> {
    const assignment = await this.db.client.judgeAssignment.findUnique({
      where: { competitionId_judgeId: { competitionId, judgeId } },
    });
    return assignment
      ? {
          id: assignment.id,
          competitionId: assignment.competitionId,
          judgeId: assignment.judgeId,
          judgeNumber: assignment.judgeNumber ?? undefined,
          status: assignment.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
        }
      : null;
  }

  async listByCompetition(competitionId: string): Promise<JudgeAssignment[]> {
    const assignments = await this.db.client.judgeAssignment.findMany({ where: { competitionId } });
    return assignments.map((assignment) => ({
      id: assignment.id,
      competitionId: assignment.competitionId,
      judgeId: assignment.judgeId,
      judgeNumber: assignment.judgeNumber ?? undefined,
      status: assignment.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
    }));
  }

  async save(
    assignment: Omit<JudgeAssignment, "id"> & { id?: string },
  ): Promise<JudgeAssignment> {
    const saved = assignment.id
      ? await this.db.client.judgeAssignment.update({
          where: { id: assignment.id },
          data: { judgeNumber: assignment.judgeNumber, status: assignment.status },
        })
      : await this.db.client.judgeAssignment.create({
          data: {
            competitionId: assignment.competitionId,
            judgeId: assignment.judgeId,
            judgeNumber: assignment.judgeNumber,
            status: assignment.status,
          },
        });
    return (await this.findById(saved.id)) as JudgeAssignment;
  }
}

export class PrismaSessionRepository implements SessionRepository {
  constructor(private readonly db: PrismaDatabase) {}

  async findById(id: string): Promise<Session | null> {
    const session = await this.db.client.session.findUnique({ where: { id } });
    return session
      ? {
          id: session.id,
          userId: session.userId,
          tokenHash: session.tokenHash,
          status: session.status,
          createdAt: session.createdAt,
          lastActivityAt: session.lastActivityAt,
          invalidationAt: session.invalidationAt ?? undefined,
          invalidationReason: session.invalidationReason ?? undefined,
        }
      : null;
  }

  async findByTokenHash(tokenHash: string): Promise<Session | null> {
    const session = await this.db.client.session.findUnique({
      where: { tokenHash },
    });
    return session
      ? {
          id: session.id,
          userId: session.userId,
          tokenHash: session.tokenHash,
          status: session.status === "REPLACED"
            ? "REPLACED"
            : session.status === "REVOKED"
              ? "REVOKED"
              : session.status === "LOGGED_OUT"
                ? "LOGGED_OUT"
                : session.status === "EXPIRED"
                  ? "EXPIRED"
                  : "ACTIVE",
          createdAt: session.createdAt,
          lastActivityAt: session.lastActivityAt,
          invalidationAt: session.invalidationAt ?? undefined,
          invalidationReason: session.invalidationReason ?? undefined,
        }
      : null;
  }

  async findActiveByUser(userId: string): Promise<Session | null> {
    const session = await this.db.client.session.findFirst({
      where: { userId, status: "ACTIVE" },
    });
    return session
      ? {
          id: session.id,
          userId: session.userId,
          tokenHash: session.tokenHash,
          status: "ACTIVE",
          createdAt: session.createdAt,
          lastActivityAt: session.lastActivityAt,
        }
      : null;
  }

  async touchIfActive(id: string, lastActivityAt: Date): Promise<boolean> {
    const result = await this.db.client.session.updateMany({
      where: { id, status: "ACTIVE" },
      data: { lastActivityAt },
    });
    return result.count === 1;
  }

  async invalidateIfActive(
    id: string,
    status: "REVOKED" | "LOGGED_OUT" | "EXPIRED",
    reason: string,
    invalidatedAt: Date,
  ): Promise<boolean> {
    const result = await this.db.client.session.updateMany({
      where: { id, status: "ACTIVE" },
      data: {
        status,
        invalidationAt: invalidatedAt,
        invalidationReason: reason,
      },
    });
    return result.count === 1;
  }

  async save(
    session: Omit<Session, "id" | "createdAt" | "lastActivityAt"> & {
      id?: string;
      createdAt?: Date;
      lastActivityAt?: Date;
    },
  ): Promise<Session> {
    const saved = session.id
      ? await this.db.client.session.update({
          where: { id: session.id },
          data: {
            status: session.status,
            lastActivityAt: session.lastActivityAt,
            invalidationAt: session.invalidationAt,
            invalidationReason: session.invalidationReason,
          },
        })
      : await this.db.client.session.create({
          data: {
            userId: session.userId,
            tokenHash: session.tokenHash,
            status: session.status,
          },
        });
    return (await this.findById(saved.id)) as Session;
  }

  async invalidateActiveForUser(
    userId: string,
    reason: string,
    invalidatedAt: Date,
  ): Promise<number> {
    const result = await this.db.client.session.updateMany({
      where: { userId, status: "ACTIVE" },
      data: {
        status: "REVOKED",
        invalidationAt: invalidatedAt,
        invalidationReason: reason,
      },
    });
    return result.count;
  }

  async replaceActiveSession(
    userId: string,
    session: Omit<Session, "id" | "createdAt" | "lastActivityAt" | "userId"> & {
      id?: string;
      tokenHash: string;
    },
  ): Promise<Session> {
    return this.db.client.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
      const account = await transaction.user.findUnique({
        where: { id: userId },
        select: { accountStatus: true },
      });
      if (!account || account.accountStatus === "DEACTIVATED") {
        throw new Error("Account inactive");
      }
      await transaction.session.updateMany({
        where: { userId, status: "ACTIVE" },
        data: {
          status: "REPLACED",
          invalidationAt: new Date(),
          invalidationReason: "Replaced by a newer session",
        },
      });
      const replacement = await transaction.session.create({
        data: {
          userId,
          tokenHash: session.tokenHash,
          status: "ACTIVE",
          lastActivityAt: new Date(),
          invalidationAt: session.invalidationAt,
          invalidationReason: session.invalidationReason,
        },
      });
      return {
        id: replacement.id,
        userId: replacement.userId,
        tokenHash: replacement.tokenHash,
        status: "ACTIVE",
        createdAt: replacement.createdAt,
        lastActivityAt: replacement.lastActivityAt,
        invalidationAt: replacement.invalidationAt ?? undefined,
        invalidationReason: replacement.invalidationReason ?? undefined,
      };
    });
  }
}

export class PrismaScoringFormRepository implements ScoringFormRepository {
  constructor(private readonly db: PrismaDatabase) {}

  async findById(id: string): Promise<ScoringForm | null> {
    const form = await this.db.client.scoringForm.findUnique({ where: { id } });
    return form
      ? {
          id: form.id,
          competitionId: form.competitionId,
          teamId: form.teamId,
          assignmentId: form.assignmentId,
          configurationId: form.configurationId,
          status: form.status,
          revision: form.revision,
          acknowledgedAt: form.acknowledgedAt ?? undefined,
        }
      : null;
  }

  async findByIdentity(
    competitionId: string,
    teamId: string,
    assignmentId: string,
  ): Promise<ScoringForm | null> {
    const form = await this.db.client.scoringForm.findUnique({
      where: {
        competitionId_teamId_assignmentId: { competitionId, teamId, assignmentId },
      },
    });
    return form
      ? {
          id: form.id,
          competitionId: form.competitionId,
          teamId: form.teamId,
          assignmentId: form.assignmentId,
          configurationId: form.configurationId,
          status: form.status,
          revision: form.revision,
          acknowledgedAt: form.acknowledgedAt ?? undefined,
        }
      : null;
  }

  async save(form: Omit<ScoringForm, "id"> & { id?: string }): Promise<ScoringForm> {
    const saved = form.id
      ? await this.db.client.scoringForm.update({
          where: { id: form.id },
          data: {
            status: form.status,
            revision: form.revision,
            acknowledgedAt: form.acknowledgedAt,
          },
        })
      : await this.db.client.scoringForm.create({
          data: {
            competitionId: form.competitionId,
            teamId: form.teamId,
            assignmentId: form.assignmentId,
            configurationId: form.configurationId,
            status: form.status,
            revision: form.revision,
            acknowledgedAt: form.acknowledgedAt,
          },
        });
    return (await this.findById(saved.id)) as ScoringForm;
  }

  async saveAcknowledgedDraft(
    formId: string,
    expectedRevision: number,
    values: Omit<DraftCriterionValue, "id" | "revision" | "acknowledgedAt" | "formId">[],
  ): Promise<ScoringForm> {
    return this.db.client.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT "id" FROM "ScoringForm" WHERE "id" = ${formId}::uuid FOR UPDATE`;
      const form = await transaction.scoringForm.findUnique({ where: { id: formId } });
      if (!form || form.status === "COMPLETED") {
        throw new Error("Stale or invalid scoring form revision");
      }
      const validCriteria = await transaction.scoringCriterion.findMany({
        where: {
          configurationId: form.configurationId,
          isActive: true,
        },
        select: { id: true },
      });
      const validIds = new Set(validCriteria.map((criterion) => criterion.id));
      const uniqueIds = new Set<string>();
      for (const value of values) {
        if (
          uniqueIds.has(value.criterionId) ||
          !validIds.has(value.criterionId) ||
          ![0, 0.2, 0.4, 0.6, 0.8, 1].includes(value.value)
        ) {
          throw new Error("Invalid criterion draft value");
        }
        uniqueIds.add(value.criterionId);
      }
      const revisionUpdate = await transaction.scoringForm.updateMany({
        where: {
          id: formId,
          revision: expectedRevision,
          status: { not: "COMPLETED" },
        },
        data: {
          status: "IN_PROGRESS",
          revision: expectedRevision + 1,
          acknowledgedAt: new Date(),
        },
      });
      if (revisionUpdate.count !== 1) {
        throw new Error("Stale or invalid scoring form revision");
      }
      const nextRevision = expectedRevision + 1;
      for (const value of values) {
        await transaction.draftCriterionValue.upsert({
          where: { formId_criterionId: { formId, criterionId: value.criterionId } },
          create: {
            formId,
            criterionId: value.criterionId,
            value: value.value,
            revision: nextRevision,
          },
          update: {
            value: value.value,
            revision: nextRevision,
            acknowledgedAt: new Date(),
          },
        });
      }
      const saved = await transaction.scoringForm.findUnique({ where: { id: formId } });
      if (!saved) {
        throw new Error("Scoring form not found after revision update");
      }
      return {
        id: saved.id,
        competitionId: saved.competitionId,
        teamId: saved.teamId,
        assignmentId: saved.assignmentId,
        configurationId: saved.configurationId,
        status: saved.status,
        revision: saved.revision,
        acknowledgedAt: saved.acknowledgedAt ?? undefined,
      };
    });
  }
}

export class PrismaSubmissionRepository implements SubmissionRepository {
  constructor(private readonly db: PrismaDatabase) {}

  async findById(id: string): Promise<FinalSubmission | null> {
    const submission = await this.db.client.finalSubmission.findUnique({ where: { id } });
    return submission
      ? {
          id: submission.id,
          formId: submission.formId,
          configurationId: submission.configurationId,
          idempotencyKey: submission.idempotencyKey,
          requestFingerprint: submission.requestFingerprint,
          submittedAt: submission.submittedAt,
          isImmutable: true,
        }
      : null;
  }

  async findByIdempotencyKey(
    formId: string,
    idempotencyKey: string,
  ): Promise<FinalSubmission | null> {
    const submission = await this.db.client.finalSubmission.findUnique({
      where: { formId_idempotencyKey: { formId, idempotencyKey } },
    });
    return submission
      ? {
          id: submission.id,
          formId: submission.formId,
          configurationId: submission.configurationId,
          idempotencyKey: submission.idempotencyKey,
          requestFingerprint: submission.requestFingerprint,
          submittedAt: submission.submittedAt,
          isImmutable: true,
        }
      : null;
  }

  async save(
    submission: Omit<FinalSubmission, "id" | "submittedAt"> & {
      id?: string;
      submittedAt?: Date;
    },
    snapshots: Omit<CriterionSnapshot, "id" | "finalSubmissionId">[],
    context: {
      assignmentId: string;
      judgeId: string;
      expectedRevision: number;
    },
  ): Promise<FinalSubmission> {
    return this.db.client.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT "id" FROM "ScoringForm" WHERE "id" = ${submission.formId}::uuid FOR UPDATE`;
      const form = await transaction.scoringForm.findUnique({
        where: { id: submission.formId },
      });
      if (
        !form ||
        form.assignmentId !== context.assignmentId ||
        form.revision !== context.expectedRevision
      ) {
        throw new Error("Scoring form is not eligible for final submission");
      }
      const assignment = await transaction.judgeAssignment.findUnique({
        where: { id: context.assignmentId },
      });
      if (
        !assignment ||
        assignment.competitionId !== form.competitionId ||
        assignment.judgeId !== context.judgeId
      ) {
        throw new Error("Scoring form ownership context is invalid");
      }

      const existing = await transaction.finalSubmission.findUnique({
        where: { formId: submission.formId },
      });
      if (existing) {
        if (existing.idempotencyKey !== submission.idempotencyKey) {
          throw new Error("Conflicting idempotency key for submitted form");
        }
        if (
          existing.requestFingerprint !==
          (submission.requestFingerprint ?? "legacy:no-fingerprint")
        ) {
          throw new Error("Conflicting request fingerprint for idempotency key");
        }
        return {
          id: existing.id,
          formId: existing.formId,
          configurationId: existing.configurationId,
          idempotencyKey: existing.idempotencyKey,
          requestFingerprint: existing.requestFingerprint,
          submittedAt: existing.submittedAt,
          isImmutable: true,
        };
      }
      if (form.status !== "IN_PROGRESS") {
        throw new Error("Scoring form is not in progress");
      }

      const configuration = await transaction.scoringConfiguration.findUnique({
        where: { id: form.configurationId },
      });
      if (
        !configuration ||
        submission.configurationId !== form.configurationId ||
        (configuration.competitionId !== null &&
          configuration.competitionId !== form.competitionId)
      ) {
        throw new Error("Scoring configuration is invalid for the form");
      }

      const requiredCriteria = await transaction.scoringCriterion.findMany({
        where: {
          configurationId: submission.configurationId,
          required: true,
          isActive: true,
        },
        include: { section: true },
      });
      if (snapshots.length !== requiredCriteria.length) {
        throw new Error("All required criterion snapshots must be provided");
      }
      const requiredIds = new Set(requiredCriteria.map((criterion) => criterion.id));
      const snapshotIds = new Set<string>();
      for (const snapshot of snapshots) {
        if (snapshotIds.has(snapshot.criterionId) || !requiredIds.has(snapshot.criterionId)) {
          throw new Error("Criterion snapshot identity is invalid");
        }
        snapshotIds.add(snapshot.criterionId);
        if (![0, 0.2, 0.4, 0.6, 0.8, 1].includes(snapshot.submittedValue)) {
          throw new Error("Criterion snapshot value is outside the approved scale");
        }
        const criterion = requiredCriteria.find((item) => item.id === snapshot.criterionId);
        if (
          !criterion ||
          snapshot.sectionKeySnapshot !== criterion.section.key ||
          (snapshot.sectionNameSnapshot ?? null) !== (criterion.section.displayName ?? null) ||
          snapshot.criterionKeySnapshot !== criterion.key ||
          (snapshot.criterionNameSnapshot ?? null) !== (criterion.displayName ?? null) ||
          snapshot.displayOrderSnapshot !== criterion.displayOrder ||
          snapshot.requiredSnapshot !== criterion.required
        ) {
          throw new Error("Criterion snapshot does not match the active configuration");
        }
      }
      if (snapshotIds.size !== requiredIds.size) {
        throw new Error("Required criterion snapshots are incomplete");
      }

      const saved = await transaction.finalSubmission.create({
        data: {
          formId: submission.formId,
          configurationId: submission.configurationId,
          idempotencyKey: submission.idempotencyKey,
          requestFingerprint: submission.requestFingerprint ?? "legacy:no-fingerprint",
        },
      });
      await transaction.criterionSnapshot.createMany({
        data: snapshots.map((snapshot) => ({
          finalSubmissionId: saved.id,
          criterionId: snapshot.criterionId,
          sectionKeySnapshot: snapshot.sectionKeySnapshot,
          sectionNameSnapshot: snapshot.sectionNameSnapshot,
          criterionKeySnapshot: snapshot.criterionKeySnapshot,
          criterionNameSnapshot: snapshot.criterionNameSnapshot,
          displayOrderSnapshot: snapshot.displayOrderSnapshot,
          requiredSnapshot: snapshot.requiredSnapshot,
          submittedValue: snapshot.submittedValue,
        })),
      });
      await transaction.effectiveCriterionValue.createMany({
        data: snapshots.map((snapshot) => ({
          finalSubmissionId: saved.id,
          criterionId: snapshot.criterionId,
          effectiveResultVersion: 0,
          value: snapshot.submittedValue,
          isCurrent: true,
        })),
      });
      const completed = await transaction.scoringForm.updateMany({
        where: {
          id: submission.formId,
          status: "IN_PROGRESS",
          revision: context.expectedRevision,
        },
        data: { status: "COMPLETED" },
      });
      if (completed.count !== 1) {
        throw new Error("Scoring form completion revision conflict");
      }
      return {
        id: saved.id,
        formId: saved.formId,
        configurationId: saved.configurationId,
        idempotencyKey: saved.idempotencyKey,
        requestFingerprint: saved.requestFingerprint,
        submittedAt: saved.submittedAt,
        isImmutable: true,
      };
    });
  }
}

export class PrismaCorrectionRepository implements CorrectionRepository {
  constructor(private readonly db: PrismaDatabase) {}

  async listBySubmission(finalSubmissionId: string): Promise<ScoreCorrection[]> {
    const corrections = await this.db.client.scoreCorrection.findMany({
      where: { finalSubmissionId },
      orderBy: { sequence: "asc" },
    });
    return corrections.map((correction) => ({
      id: correction.id,
      finalSubmissionId: correction.finalSubmissionId,
      criterionId: correction.criterionId,
      sequence: correction.sequence,
      effectiveResultVersion: correction.effectiveResultVersion,
      previousValue: Number(correction.previousValue),
      newValue: Number(correction.newValue),
      effectiveBefore: Number(correction.effectiveBefore),
      effectiveAfter: Number(correction.effectiveAfter),
      reason: correction.reason,
      actorId: correction.actorId,
      correlationId: correction.correlationId ?? undefined,
      correctedAt: correction.correctedAt,
    }));
  }

  async append(
    correction: Omit<ScoreCorrection, "id" | "correctedAt"> & {
      id?: string;
      correctedAt?: Date;
    },
  ): Promise<ScoreCorrection> {
    if (!correction.reason.trim()) {
      throw new Error("Correction reason must not be empty");
    }
    if (![0, 0.2, 0.4, 0.6, 0.8, 1].includes(correction.newValue)) {
      throw new Error("Corrected value is outside the approved scale");
    }

    return this.db.client.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${correction.finalSubmissionId}::text, 0))`;
      const submission = await transaction.finalSubmission.findUnique({
        where: { id: correction.finalSubmissionId },
        include: { form: true },
      });
      if (!submission) {
        throw new Error("Final submission not found");
      }

      const latest = await transaction.effectiveCriterionValue.findFirst({
        where: {
          finalSubmissionId: correction.finalSubmissionId,
          criterionId: correction.criterionId,
          isCurrent: true,
        },
        orderBy: { effectiveResultVersion: "desc" },
      });
      let latestValue: number;
      if (latest) {
        latestValue = Number(latest.value);
      } else {
        const snapshot = await transaction.criterionSnapshot.findUnique({
          where: {
            finalSubmissionId_criterionId: {
              finalSubmissionId: correction.finalSubmissionId,
              criterionId: correction.criterionId,
            },
          },
        });
        if (!snapshot) {
          throw new Error("Corrected criterion snapshot not found");
        }
        latestValue = Number(snapshot.submittedValue);
      }
      if (
        correction.previousValue !== latestValue ||
        correction.effectiveBefore !== latestValue ||
        correction.effectiveAfter !== correction.newValue
      ) {
        throw new Error("Correction conflicts with the latest effective value");
      }

      const lastCorrection = await transaction.scoreCorrection.findFirst({
        where: { finalSubmissionId: correction.finalSubmissionId },
        orderBy: [{ sequence: "desc" }],
      });
      const lastEffective = await transaction.effectiveCriterionValue.findFirst({
        where: { finalSubmissionId: correction.finalSubmissionId },
        orderBy: [{ effectiveResultVersion: "desc" }],
      });
      const sequence = (lastCorrection?.sequence ?? 0) + 1;
      const effectiveResultVersion =
        (lastEffective?.effectiveResultVersion ?? 0) + 1;

      await transaction.effectiveCriterionValue.updateMany({
        where: {
          finalSubmissionId: correction.finalSubmissionId,
          criterionId: correction.criterionId,
          isCurrent: true,
        },
        data: { isCurrent: false, updatedAt: new Date() },
      });
      await transaction.effectiveCriterionValue.create({
        data: {
          finalSubmissionId: correction.finalSubmissionId,
          criterionId: correction.criterionId,
          effectiveResultVersion,
          value: correction.newValue,
          isCurrent: true,
        },
      });
      const saved = await transaction.scoreCorrection.create({
        data: {
          finalSubmissionId: correction.finalSubmissionId,
          criterionId: correction.criterionId,
          sequence,
          effectiveResultVersion,
          previousValue: latestValue,
          newValue: correction.newValue,
          effectiveBefore: latestValue,
          effectiveAfter: correction.newValue,
          reason: correction.reason.trim(),
          actorId: correction.actorId,
          correlationId: correction.correlationId,
        },
      });
      await transaction.auditEvent.create({
        data: {
          actorId: correction.actorId,
          eventType: "SCORE_CORRECTION_RECORDED",
          outcome: "SUCCESS",
          competitionId: submission.form.competitionId,
          teamId: submission.form.teamId,
          targetType: "CRITERION",
          targetId: correction.criterionId,
          previousValue: { value: latestValue },
          newValue: { value: correction.newValue },
          reason: correction.reason.trim(),
          correlationId: correction.correlationId,
        },
      });
      return {
        id: saved.id,
        finalSubmissionId: saved.finalSubmissionId,
        criterionId: saved.criterionId,
        sequence: saved.sequence,
        effectiveResultVersion: saved.effectiveResultVersion,
        previousValue: Number(saved.previousValue),
        newValue: Number(saved.newValue),
        effectiveBefore: Number(saved.effectiveBefore),
        effectiveAfter: Number(saved.effectiveAfter),
        reason: saved.reason,
        actorId: saved.actorId,
        correlationId: saved.correlationId ?? undefined,
        correctedAt: saved.correctedAt,
      };
    });
  }

  async listEffectiveValues(finalSubmissionId: string): Promise<EffectiveCriterionValue[]> {
    const values = await this.db.client.effectiveCriterionValue.findMany({
      where: { finalSubmissionId, isCurrent: true },
      orderBy: [{ criterionId: "asc" }, { effectiveResultVersion: "desc" }],
    });
    return values.map((value) => ({
      id: value.id,
      finalSubmissionId: value.finalSubmissionId,
      criterionId: value.criterionId,
      effectiveResultVersion: value.effectiveResultVersion,
      value: Number(value.value),
      isCurrent: value.isCurrent,
      updatedAt: value.updatedAt,
    }));
  }
}

function toJsonValue(value: unknown): object | undefined {
  if (value === null || value === undefined) return undefined;
  const normalized = normalizeJsonValue(value);
  return normalized !== null && typeof normalized === "object"
    ? normalized as object
    : { value: normalized };
}

function normalizeJsonValue(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(normalizeJsonValue);
  if (value && typeof value === "object") {
    if (typeof (value as { toJSON?: unknown }).toJSON === "function") {
      return normalizeJsonValue((value as { toJSON: () => unknown }).toJSON());
    }
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, entry]) => entry !== undefined)
        .map(([key, entry]) => [key, normalizeJsonValue(entry)]),
    );
  }
  return value;
}

export class PrismaAuditEventRepository implements AuditEventRepository {
  constructor(private readonly db: PrismaDatabase) {}

  async append(
    event: Omit<AuditEvent, "id" | "occurredAt"> & {
      id?: string;
      occurredAt?: Date;
    },
  ): Promise<AuditEvent> {
    const saved = await this.db.client.auditEvent.create({
      data: {
        id: event.id,
        actorId: event.actorId,
        eventType: event.eventType,
        outcome: event.outcome,
        occurredAt: event.occurredAt,
        competitionId: event.competitionId,
        teamId: event.teamId,
        targetType: event.targetType,
        targetId: event.targetId,
        previousValue: toJsonValue(event.previousValue),
        newValue: toJsonValue(event.newValue),
        reason: event.reason,
        correlationId: event.correlationId,
      },
    });
    return {
      id: saved.id,
      actorId: saved.actorId ?? undefined,
      eventType: saved.eventType,
      outcome: saved.outcome,
      occurredAt: saved.occurredAt,
      competitionId: saved.competitionId ?? undefined,
      teamId: saved.teamId ?? undefined,
      targetType: saved.targetType ?? undefined,
      targetId: saved.targetId ?? undefined,
      previousValue: saved.previousValue ?? undefined,
      newValue: saved.newValue ?? undefined,
      reason: saved.reason ?? undefined,
      correlationId: saved.correlationId ?? undefined,
    };
  }

  async findById(id: string): Promise<AuditEvent | null> {
    const event = await this.db.client.auditEvent.findUnique({ where: { id } });
    return event
      ? {
          id: event.id,
          actorId: event.actorId ?? undefined,
          eventType: event.eventType,
          outcome: event.outcome,
          occurredAt: event.occurredAt,
          competitionId: event.competitionId ?? undefined,
          teamId: event.teamId ?? undefined,
          targetType: event.targetType ?? undefined,
          targetId: event.targetId ?? undefined,
          previousValue: event.previousValue ?? undefined,
          newValue: event.newValue ?? undefined,
          reason: event.reason ?? undefined,
          correlationId: event.correlationId ?? undefined,
        }
      : null;
  }

  async listByCorrelation(correlationId: string): Promise<AuditEvent[]> {
    const events = await this.db.client.auditEvent.findMany({
      where: { correlationId },
      orderBy: { occurredAt: "asc" },
    });
    return events.map((event) => ({
      id: event.id,
      actorId: event.actorId ?? undefined,
      eventType: event.eventType,
      outcome: event.outcome,
      occurredAt: event.occurredAt,
      competitionId: event.competitionId ?? undefined,
      teamId: event.teamId ?? undefined,
      targetType: event.targetType ?? undefined,
      targetId: event.targetId ?? undefined,
      previousValue: event.previousValue ?? undefined,
      newValue: event.newValue ?? undefined,
      reason: event.reason ?? undefined,
      correlationId: event.correlationId ?? undefined,
    }));
  }
}

export class PrismaRepositories {
  readonly users: PrismaUserRepository;
  readonly competitions: PrismaCompetitionRepository;
  readonly teams: PrismaTeamRepository;
  readonly judgeAssignments: PrismaJudgeAssignmentRepository;
  readonly sessions: PrismaSessionRepository;
  readonly scoringForms: PrismaScoringFormRepository;
  readonly submissions: PrismaSubmissionRepository;
  readonly corrections: PrismaCorrectionRepository;
  readonly auditEvents: PrismaAuditEventRepository;

  constructor(db: PrismaDatabase) {
    this.users = new PrismaUserRepository(db);
    this.competitions = new PrismaCompetitionRepository(db);
    this.teams = new PrismaTeamRepository(db);
    this.judgeAssignments = new PrismaJudgeAssignmentRepository(db);
    this.sessions = new PrismaSessionRepository(db);
    this.scoringForms = new PrismaScoringFormRepository(db);
    this.submissions = new PrismaSubmissionRepository(db);
    this.corrections = new PrismaCorrectionRepository(db);
    this.auditEvents = new PrismaAuditEventRepository(db);
  }
}
