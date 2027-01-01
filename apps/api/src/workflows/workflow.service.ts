import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { PrismaRepositories, PrismaDatabase } from "@repo/database";
import type { AuthPrincipal } from "../auth/auth-principal";
import { ResourceAuthorizationService } from "../authorization/resource-authorization.service";
import type { Team } from "@repo/domain";

const APPROVED_SCALE = [0, 0.2, 0.4, 0.6, 0.8, 1];

export interface CompetitionInput {
  name: string;
  competitionDate: string;
  venue: string;
  festivalType: string;
}

export interface TeamInput {
  name: string;
  teamNumber: string;
  coachName: string;
  performanceTheme: string;
  performanceOrder: number;
  status?: "ACTIVE" | "INACTIVE";
}

export interface ProgressResult {
  competitionId: string;
  teams: Team[];
  progress: Array<{
    judgeId: string;
    judgeNumber?: string;
    teamId: string;
    teamNumber: string;
    status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
    revision: number;
    submittedAt: Date | null;
  }>;
}

export interface ExportResult {
  teams: Team[];
  submissions: Array<{
    submittedAt: Date;
    form: {
      status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
      team: { name: string; teamNumber: string };
      assignment: { judgeId: string; judgeNumber: string | null };
      configuration: { version: number };
    };
    snapshots: Array<{
      criterionId: string;
      criterionKeySnapshot: string;
      submittedValue: unknown;
    }>;
    effectiveValues: Array<{ criterionId: string; value: unknown }>;
    configuration: { version: number };
  }>;
}

@Injectable()
export class WorkflowService {
  constructor(
    @Inject(PrismaRepositories) private readonly repositories: PrismaRepositories,
    @Inject(PrismaDatabase) private readonly database: PrismaDatabase,
    private readonly authorization: ResourceAuthorizationService,
  ) {}

  async listCompetitions(principal: AuthPrincipal) {
    this.authorization.requireRole(principal, "READ_COMPETITION");
    const competitions = await this.repositories.competitions.list();
    return competitions.map((competition) => ({
      id: competition.id,
      name: competition.name,
      competitionDate: competition.competitionDate,
      venue: competition.venue,
      festivalType: competition.festivalType,
    }));
  }

  async listTeams(principal: AuthPrincipal, competitionId: string) {
    await this.authorization.requireCompetitionRead(principal, competitionId);
    const teams = await this.repositories.teams.listByCompetition(competitionId);
    return teams.map((team) => ({
      id: team.id,
      name: team.name,
      teamNumber: team.teamNumber,
      competitionId: team.competitionId,
      performanceOrder: team.performanceOrder,
    }));
  }

  async listJudges(principal: AuthPrincipal) {
    this.authorization.requireRole(principal, "MANAGE_JUDGE_ACCOUNT");
    const users = await this.database.client.user.findMany({
      where: { role: "JUDGE", accountStatus: "ACTIVE" },
      orderBy: { displayName: "asc" },
    });
    return users.map((user) => ({
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      judgeNumber: user.judgeNumber,
    }));
  }

  async listSubmissions(principal: AuthPrincipal, competitionId: string) {
    this.authorization.requireRole(principal, "MANAGE_COMPETITION");
    const submissions = await this.database.client.finalSubmission.findMany({
      where: { form: { competitionId } },
      include: { form: { include: { team: true } } },
      orderBy: { submittedAt: "desc" },
    });
    return submissions.map((submission) => ({
      id: submission.id,
      teamName: submission.form.team.name,
      teamNumber: submission.form.team.teamNumber,
      submittedAt: submission.submittedAt,
    }));
  }

  async listCorrectionCriteria(
    principal: AuthPrincipal,
    competitionId: string,
    submissionId: string,
  ) {
    await this.authorization.requireCorrection(principal, competitionId, submissionId, "List correction criteria");
    const snapshots = await this.database.client.criterionSnapshot.findMany({
      where: { finalSubmissionId: submissionId },
      orderBy: { displayOrderSnapshot: "asc" },
    });
    return snapshots.map((snapshot) => ({
      id: snapshot.criterionId,
      name: snapshot.criterionNameSnapshot ?? snapshot.criterionKeySnapshot,
    }));
  }

  async createCompetition(principal: AuthPrincipal, input: CompetitionInput) {
    this.authorization.requireRole(principal, "MANAGE_COMPETITION");
    const competition = await this.repositories.competitions.save({
      name: input.name,
      competitionDate: new Date(`${input.competitionDate}T00:00:00.000Z`),
      venue: input.venue,
      festivalType: input.festivalType,
    });
    await this.appendAudit(principal, "COMPETITION_CREATED", "SUCCESS", competition.id, competition.id, null, competition);
    return competition;
  }

  async updateCompetition(principal: AuthPrincipal, competitionId: string, input: Partial<CompetitionInput>) {
    this.authorization.requireRole(principal, "MANAGE_COMPETITION");
    const before = await this.repositories.competitions.findById(competitionId);
    if (!before) throw new ForbiddenException("Forbidden");
    const competition = await this.repositories.competitions.save({
      id: competitionId,
      name: input.name ?? before.name,
      competitionDate: input.competitionDate
        ? new Date(`${input.competitionDate}T00:00:00.000Z`)
        : before.competitionDate,
      venue: input.venue ?? before.venue,
      festivalType: input.festivalType ?? before.festivalType,
    });
    await this.appendAudit(principal, "COMPETITION_UPDATED", "SUCCESS", competition.id, competition.id, before, competition);
    return competition;
  }

  async createTeam(principal: AuthPrincipal, competitionId: string, input: TeamInput) {
    this.authorization.requireRole(principal, "MANAGE_TEAM");
    if (!(await this.repositories.competitions.findById(competitionId))) {
      throw new ForbiddenException("Forbidden");
    }
    const team = await this.database.client.$transaction(async (transaction) => {
      const existingTeams = await transaction.team.findMany({
        where: { competitionId },
        orderBy: { performanceOrder: "asc" },
      });

      for (let index = 0; index < existingTeams.length; index += 1) {
        await transaction.team.update({
          where: { id: existingTeams[index]!.id },
          data: { performanceOrder: -(index + 1) },
        });
      }

      for (const existing of existingTeams) {
        if (existing.performanceOrder >= input.performanceOrder) {
          await transaction.team.update({
            where: { id: existing.id },
            data: { performanceOrder: existing.performanceOrder + 1 },
          });
        } else {
          await transaction.team.update({
            where: { id: existing.id },
            data: { performanceOrder: existing.performanceOrder },
          });
        }
      }

      return transaction.team.create({
        data: {
          competitionId,
          name: input.name,
          teamNumber: input.teamNumber,
          coachName: input.coachName,
          performanceTheme: input.performanceTheme,
          performanceOrder: input.performanceOrder,
          status: input.status ?? "ACTIVE",
        },
      });
    });
    const savedTeam = await this.repositories.teams.findById(team.id);
    if (!savedTeam) throw new BadRequestException("Team creation could not be verified");
    await this.appendAudit(principal, "TEAM_CREATED", "SUCCESS", savedTeam.id, savedTeam.id, null, savedTeam);
    return savedTeam;
  }

  async updateTeam(principal: AuthPrincipal, teamId: string, input: Partial<TeamInput>) {
    this.authorization.requireRole(principal, "MANAGE_TEAM");
    const before = await this.repositories.teams.findById(teamId);
    if (!before) throw new ForbiddenException("Forbidden");
    const team = await this.repositories.teams.save({
      id: teamId,
      competitionId: before.competitionId,
      name: input.name ?? before.name,
      teamNumber: input.teamNumber ?? before.teamNumber,
      coachName: input.coachName ?? before.coachName,
      performanceTheme: input.performanceTheme ?? before.performanceTheme,
      performanceOrder: input.performanceOrder ?? before.performanceOrder,
      status: input.status ?? before.status,
    });
    await this.appendAudit(principal, "TEAM_UPDATED", "SUCCESS", team.id, team.id, before, team);
    return team;
  }

  async updateTeamOrder(
    principal: AuthPrincipal,
    competitionId: string,
    entries: Array<{ teamId: string; performanceOrder: number }>,
  ) {
    this.authorization.requireRole(principal, "MANAGE_TEAM");
    if (new Set(entries.map((entry) => entry.teamId)).size !== entries.length ||
      new Set(entries.map((entry) => entry.performanceOrder)).size !== entries.length) {
      throw new BadRequestException("Team order entries must be unique");
    }
    const before = await this.repositories.teams.listByCompetition(competitionId);
    if (entries.length !== before.length) {
      throw new BadRequestException("Team order must include every team");
    }
    const beforeById = new Map(before.map((team) => [team.id, team]));
    if (entries.some((entry) => beforeById.get(entry.teamId)?.competitionId !== competitionId)) {
      throw new ForbiddenException("Forbidden");
    }

    await this.database.client.$transaction(async (transaction) => {
      const teamsInCompetition = await transaction.team.findMany({
        where: { competitionId },
        orderBy: { performanceOrder: "asc" },
      });
      for (let index = 0; index < teamsInCompetition.length; index += 1) {
        await transaction.team.update({
          where: { id: teamsInCompetition[index]!.id },
          data: { performanceOrder: -(index + 1) },
        });
      }
      for (const entry of entries) {
        await transaction.team.update({
          where: { id: entry.teamId },
          data: { performanceOrder: entry.performanceOrder },
        });
      }
    });
    const after = await this.repositories.teams.listByCompetition(competitionId);
    await this.appendAudit(
      principal,
      "TEAM_ORDER_UPDATED",
      "SUCCESS",
      competitionId,
      competitionId,
      before.map((team) => ({ teamId: team.id, performanceOrder: team.performanceOrder })),
      after.map((team) => ({ teamId: team.id, performanceOrder: team.performanceOrder })),
    );
    return after;
  }

  async assignJudge(
    principal: AuthPrincipal,
    competitionId: string,
    judgeId: string,
    judgeNumber?: string,
  ) {
    this.authorization.requireRole(principal, "MANAGE_JUDGE_ASSIGNMENT");
    const judge = await this.repositories.users.findById(judgeId);
    if (!judge || judge.role !== "JUDGE") throw new BadRequestException("Judge account is invalid");
    const competition = await this.repositories.competitions.findById(competitionId);
    if (!competition) throw new ForbiddenException("Forbidden");
    const assignment = await this.repositories.judgeAssignments.save({
      competitionId,
      judgeId,
      judgeNumber,
      status: "ACTIVE",
    });
    await this.appendAudit(principal, "JUDGE_ASSIGNED", "SUCCESS", assignment.id, assignment.id, null, assignment);
    return assignment;
  }

  async setAssignmentStatus(
    principal: AuthPrincipal,
    assignmentId: string,
    status: "ACTIVE" | "INACTIVE",
  ) {
    this.authorization.requireRole(principal, "MANAGE_JUDGE_ASSIGNMENT");
    const before = await this.repositories.judgeAssignments.findById(assignmentId);
    if (!before) throw new ForbiddenException("Forbidden");
    const assignment = await this.repositories.judgeAssignments.save({
      id: assignmentId,
      competitionId: before.competitionId,
      judgeId: before.judgeId,
      judgeNumber: before.judgeNumber,
      status,
    });
    await this.appendAudit(principal, "JUDGE_ASSIGNMENT_STATUS_UPDATED", "SUCCESS", assignment.id, assignment.id, before, assignment);
    return assignment;
  }

  async createConfiguration(
    principal: AuthPrincipal,
    competitionId: string,
    input: {
      version: number;
      sections: Array<{
        key: string;
        displayName?: string;
        displayOrder: number;
        criteria: Array<{
          key: string;
          displayName?: string;
          displayOrder: number;
          required: boolean;
        }>;
      }>;
    },
  ) {
    this.authorization.requireRole(principal, "MANAGE_COMPETITION");
    if (!await this.repositories.competitions.findById(competitionId)) {
      throw new ForbiddenException("Forbidden");
    }
    const configuration = await this.database.client.$transaction(async (transaction) => {
      const existing = await transaction.scoringConfiguration.findUnique({
        where: { competitionId_version: { competitionId, version: input.version } },
      });
      if (existing) throw new ConflictException("Scoring configuration version already exists");
      const saved = await transaction.scoringConfiguration.create({
        data: { competitionId, version: input.version, isActive: false },
      });
      for (const section of input.sections) {
        const savedSection = await transaction.scoringSection.create({
          data: {
            configurationId: saved.id,
            key: section.key,
            displayName: section.displayName,
            displayOrder: section.displayOrder,
          },
        });
        await transaction.scoringCriterion.createMany({
          data: section.criteria.map((criterion) => ({
            configurationId: saved.id,
            sectionId: savedSection.id,
            key: criterion.key,
            displayName: criterion.displayName,
            displayOrder: criterion.displayOrder,
            required: criterion.required,
            isActive: true,
          })),
        });
      }
      return saved;
    });
    await this.appendAudit(principal, "SCORING_CONFIGURATION_CREATED", "SUCCESS", configuration.id, configuration.id, null, { id: configuration.id, version: configuration.version });
    return configuration;
  }

  async activateConfiguration(principal: AuthPrincipal, configurationId: string) {
    this.authorization.requireRole(principal, "MANAGE_COMPETITION");
    const before = await this.database.client.scoringConfiguration.findUnique({ where: { id: configurationId } });
    if (!before || !before.competitionId) throw new ForbiddenException("Forbidden");
    await this.database.client.$transaction(async (transaction) => {
      await transaction.scoringConfiguration.updateMany({
        where: { competitionId: before.competitionId, isActive: true },
        data: { isActive: false },
      });
      await transaction.scoringConfiguration.update({
        where: { id: configurationId },
        data: { isActive: true, approvedAt: new Date() },
      });
    });
    await this.appendAudit(principal, "SCORING_CONFIGURATION_ACTIVATED", "SUCCESS", configurationId, configurationId, { isActive: before.isActive }, { isActive: true, approvedAt: new Date().toISOString() });
    return this.database.client.scoringConfiguration.findUnique({ where: { id: configurationId } });
  }

  async openForm(principal: AuthPrincipal, competitionId: string, teamId: string) {
    await this.authorization.requireCompetitionRead(principal, competitionId);
    if (principal.role !== "JUDGE") throw new ForbiddenException("Forbidden");
    const team = await this.repositories.teams.findById(teamId);
    if (!team || team.competitionId !== competitionId || team.status !== "ACTIVE") {
      throw new ForbiddenException("Forbidden");
    }
    const assignment = await this.repositories.judgeAssignments.find(competitionId, principal.userId);
    if (!assignment || assignment.status !== "ACTIVE") throw new ForbiddenException("Forbidden");
    const activeConfiguration = await this.database.client.scoringConfiguration.findFirst({
      where: { competitionId, isActive: true },
    });
    if (!activeConfiguration) throw new BadRequestException("No active scoring configuration");
    let form = await this.repositories.scoringForms.findByIdentity(competitionId, teamId, assignment.id);
    if (!form) {
      const created = await this.database.client.scoringForm.create({
        data: {
          competitionId,
          teamId,
          assignmentId: assignment.id,
          configurationId: activeConfiguration.id,
          status: "NOT_STARTED",
          revision: 0,
        },
      });
      form = await this.repositories.scoringForms.findById(created.id);
      await this.appendAudit(principal, "SCORING_FORM_CREATED", "SUCCESS", created.id, created.id, null, { configurationId: activeConfiguration.id });
    }
    if (!form) throw new ForbiddenException("Forbidden");
    const draftValues = await this.database.client.draftCriterionValue.findMany({
      where: { formId: form.id },
      orderBy: { criterionId: "asc" },
    });
    return {
      ...form,
      draftValues: draftValues.map((value) => ({
        criterionId: value.criterionId,
        value: Number(value.value),
        revision: value.revision,
        acknowledgedAt: value.acknowledgedAt,
      })),
    };
  }

  async saveDraft(
    principal: AuthPrincipal,
    formId: string,
    expectedRevision: number,
    values: Array<{ criterionId: string; value: number }>,
  ) {
    await this.authorization.requireOwnDraftMutation(principal, formId, expectedRevision);
    for (const value of values) {
      if (!APPROVED_SCALE.includes(value.value)) throw new BadRequestException("Value is outside the approved scale");
    }
    const form = await this.repositories.scoringForms.saveAcknowledgedDraft(
      formId,
      expectedRevision,
      values.map((value) => ({ criterionId: value.criterionId, value: value.value })),
    );
    await this.appendAudit(principal, "SCORING_DRAFT_SAVED", "SUCCESS", formId, formId, null, { revision: form.revision, criterionCount: values.length });
    return form;
  }

  async submitFinal(
    principal: AuthPrincipal,
    formId: string,
    request: {
      idempotencyKey: string;
      submittedRevision: number;
      values: Array<{ criterionId: string; value: number }>;
    },
  ) {
    await this.authorization.requireOwnSubmissionAccess(principal, formId);
    if (!request.idempotencyKey || request.idempotencyKey.length > 128) {
      throw new BadRequestException("Idempotency key is required");
    }
    const fingerprint = createHash("sha256").update(JSON.stringify({
      submittedRevision: request.submittedRevision,
      values: [...request.values].sort((a, b) => a.criterionId.localeCompare(b.criterionId)),
    })).digest("hex");

    const form = await this.repositories.scoringForms.findById(formId);
    if (!form) throw new ForbiddenException("Forbidden");

    const accepted = await this.database.client.finalSubmission.findUnique({
      where: { formId },
    });
    if (accepted) {
      if (
        accepted.idempotencyKey === request.idempotencyKey &&
        accepted.requestFingerprint === fingerprint
      ) {
        return {
          submissionId: accepted.id,
          formId,
          status: "COMPLETED" as const,
          acceptedState: "NEW_OR_REPLAY" as const,
          submittedAt: accepted.submittedAt,
        };
      }
      const reason = accepted.idempotencyKey !== request.idempotencyKey
        ? "Conflicting idempotency key for submitted form"
        : "Conflicting request fingerprint for idempotency key";
      await this.appendAudit(
        principal,
        "FINAL_SUBMISSION_REJECTED",
        "CONFLICT",
        formId,
        formId,
        null,
        { idempotencyKey: request.idempotencyKey, reason },
      );
      throw new ConflictException(reason);
    }

    const snapshots = await this.buildSnapshots(form.configurationId, request.values);
    try {
      const submission = await this.repositories.submissions.save(
        {
          formId,
          configurationId: form.configurationId,
          idempotencyKey: request.idempotencyKey,
          requestFingerprint: fingerprint,
          isImmutable: true,
        },
        snapshots,
        {
          assignmentId: form.assignmentId,
          judgeId: principal.userId,
          expectedRevision: request.submittedRevision,
        },
      );
      await this.appendAudit(principal, "FINAL_SUBMISSION_ACCEPTED", "SUCCESS", submission.id, submission.id, null, { formId, idempotencyKey: request.idempotencyKey });
      return {
        submissionId: submission.id,
        formId,
        status: "COMPLETED",
        acceptedState: "NEW_OR_REPLAY",
        submittedAt: submission.submittedAt,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Submission conflict";
      if (/idempotency|fingerprint|Conflict|conflict|completed|eligible|revision/i.test(message)) {
        await this.appendAudit(principal, "FINAL_SUBMISSION_REJECTED", "CONFLICT", formId, formId, null, { idempotencyKey: request.idempotencyKey, reason: message });
        throw new ConflictException(message);
      }
      throw error instanceof BadRequestException ? error : new BadRequestException(message);
    }
  }

  async readProgress(principal: AuthPrincipal, competitionId: string): Promise<ProgressResult> {
    this.authorization.requireRole(principal, "READ_JUDGING_STATUS");
    const teams = await this.repositories.teams.listByCompetition(competitionId);
    const assignments = await this.repositories.judgeAssignments.listByCompetition(competitionId);
    const forms = await this.database.client.scoringForm.findMany({
      where: { competitionId },
      include: { finalSubmission: true },
    });
    const formByAssignmentTeam = new Map(
      forms.map((form) => [`${form.assignmentId}:${form.teamId}`, form]),
    );
    return {
      competitionId,
      teams,
      progress: assignments.flatMap((assignment) =>
        teams.map((team) => {
          const form = formByAssignmentTeam.get(`${assignment.id}:${team.id}`);
          return {
            judgeId: assignment.judgeId,
            judgeNumber: assignment.judgeNumber,
            teamId: team.id,
            teamNumber: team.teamNumber,
            status: form?.status ?? "NOT_STARTED",
            revision: form?.revision ?? 0,
            submittedAt: form?.finalSubmission?.submittedAt ?? null,
          };
        }),
      ),
    };
  }

  async readEffective(principal: AuthPrincipal, competitionId: string, submissionId: string) {
    await this.authorization.requireEffectiveResultRead(principal, competitionId, submissionId);
    return this.repositories.corrections.listEffectiveValues(submissionId);
  }

  async correctionHistory(principal: AuthPrincipal, competitionId: string, submissionId: string) {
    return this.authorization.listCorrectionHistory(principal, competitionId, submissionId);
  }

  async correct(
    principal: AuthPrincipal,
    competitionId: string,
    submissionId: string,
    criterionId: string,
    newValue: number,
    reason: string,
    correlationId?: string,
  ) {
    await this.authorization.requireCorrection(principal, competitionId, submissionId, reason);
    if (!APPROVED_SCALE.includes(newValue)) throw new BadRequestException("Value is outside the approved scale");
    const effective = await this.repositories.corrections.listEffectiveValues(submissionId);
    const current = effective.find((value) => value.criterionId === criterionId);
    if (!current) throw new BadRequestException("Criterion is not part of the effective result");
    const submitted = await this.database.client.criterionSnapshot.findUnique({
      where: { finalSubmissionId_criterionId: { finalSubmissionId: submissionId, criterionId } },
    });
    if (!submitted) throw new BadRequestException("Criterion snapshot not found");
    const correction = await this.repositories.corrections.append({
      finalSubmissionId: submissionId,
      criterionId,
      sequence: 0,
      effectiveResultVersion: 0,
      previousValue: current.value,
      newValue,
      effectiveBefore: current.value,
      effectiveAfter: newValue,
      reason,
      actorId: principal.userId,
      correlationId: correlationId ?? randomUUID(),
    });
    return correction;
  }

  async exportXlsx(principal: AuthPrincipal, competitionId: string): Promise<ExportResult> {
    this.authorization.requireRole(principal, "EXPORT_RESULTS");
    const teams = await this.repositories.teams.listByCompetition(competitionId);
    const submissions = await this.database.client.finalSubmission.findMany({
      where: { form: { competitionId } },
      include: {
        form: { include: { assignment: true, team: true, configuration: true } },
        snapshots: true,
        effectiveValues: { where: { isCurrent: true } },
        configuration: true,
      },
      orderBy: { submittedAt: "asc" },
    });
    return {
      teams,
      submissions: submissions as unknown as ExportResult["submissions"],
    };
  }

  private async buildSnapshots(
    configurationId: string,
    values: Array<{ criterionId: string; value: number }>,
  ) {
    const criteria = await this.database.client.scoringCriterion.findMany({
      where: { configurationId, required: true, isActive: true },
      include: { section: true },
    });
    if (values.length !== criteria.length) throw new BadRequestException("All required criterion values must be submitted");
    const valueById = new Map(values.map((value) => [value.criterionId, value.value]));
    if (valueById.size !== values.length) throw new BadRequestException("Duplicate criterion values are not allowed");
    return criteria.map((criterion) => {
      const value = valueById.get(criterion.id);
      if (value === undefined || !APPROVED_SCALE.includes(value)) {
        throw new BadRequestException("Submitted criterion values are incomplete or invalid");
      }
      return {
        criterionId: criterion.id,
        sectionKeySnapshot: criterion.section.key,
        sectionNameSnapshot: criterion.section.displayName ?? undefined,
        criterionKeySnapshot: criterion.key,
        criterionNameSnapshot: criterion.displayName ?? undefined,
        displayOrderSnapshot: criterion.displayOrder,
        requiredSnapshot: criterion.required,
        submittedValue: value,
      };
    });
  }

  private async appendAudit(
    principal: AuthPrincipal,
    eventType: string,
    outcome: string,
    targetId: string,
    teamOrTargetId: string,
    previousValue: unknown,
    newValue: unknown,
  ) {
    await this.repositories.auditEvents.append({
      actorId: principal.userId,
      eventType,
      outcome,
      teamId: teamOrTargetId,
      targetType: "ENTITY",
      targetId,
      previousValue: previousValue as object | undefined,
      newValue: newValue as object | undefined,
      correlationId: principal.sessionId,
    });
  }
}
