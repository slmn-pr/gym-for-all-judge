import { ForbiddenException, Inject, Injectable } from "@nestjs/common";
import { PrismaRepositories } from "@repo/database";
import type { AuthPrincipal } from "../auth/auth-principal";
import { AuthorizationPolicy, type AuthorizationCapability } from "./authorization-policy";

@Injectable()
export class ResourceAuthorizationService {
  private readonly policy = new AuthorizationPolicy();

  constructor(@Inject(PrismaRepositories) private readonly repositories: PrismaRepositories) {}

  requireRole(principal: AuthPrincipal, capability: AuthorizationCapability): void {
    this.policy.require(principal.role, capability);
  }

  async requireCompetitionRead(
    principal: AuthPrincipal,
    competitionId: string,
  ): Promise<void> {
    this.requireRole(principal, "READ_COMPETITION");
    const competition = await this.repositories.competitions.findById(competitionId);
    if (!competition) {
      throw new ForbiddenException("Forbidden");
    }
    if (principal.role === "JUDGE") {
      const assignment = await this.repositories.judgeAssignments.find(
        competitionId,
        principal.userId,
      );
      if (!assignment || assignment.status !== "ACTIVE") {
        throw new ForbiddenException("Forbidden");
      }
    }
  }

  async requireTeamRead(
    principal: AuthPrincipal,
    competitionId: string,
    teamId?: string,
  ): Promise<void> {
    await this.requireCompetitionRead(principal, competitionId);
    this.requireRole(principal, "READ_TEAM");
    if (teamId) {
      const team = await this.repositories.teams.findById(teamId);
      if (!team || team.competitionId !== competitionId) {
        throw new ForbiddenException("Forbidden");
      }
    }
  }

  async requireJudgeFormAccess(
    principal: AuthPrincipal,
    formId: string,
    competitionId: string,
    teamId: string,
  ): Promise<void> {
    if (principal.role !== "JUDGE" && principal.role !== "ADMINISTRATOR") {
      throw new ForbiddenException("Forbidden");
    }
    this.requireRole(principal, "READ_OWN_FORM");
    const form = await this.repositories.scoringForms.findById(formId);
    if (!form ||
      form.competitionId !== competitionId ||
      form.teamId !== teamId) {
      throw new ForbiddenException("Forbidden");
    }
    if (principal.role === "JUDGE") {
      const assignment = await this.repositories.judgeAssignments.findById(form.assignmentId);
      if (
        !assignment ||
        assignment.status !== "ACTIVE" ||
        assignment.judgeId !== principal.userId ||
        assignment.competitionId !== competitionId
      ) {
        throw new ForbiddenException("Forbidden");
      }
    }
  }

  async requireJudgeFormRead(
    principal: AuthPrincipal,
    formId: string,
    competitionId: string,
  ) {
    if (principal.role !== "JUDGE" && principal.role !== "ADMINISTRATOR") {
      throw new ForbiddenException("Forbidden");
    }
    this.requireRole(principal, "READ_OWN_FORM");
    const form = await this.repositories.scoringForms.findById(formId);
    if (!form || form.competitionId !== competitionId) {
      throw new ForbiddenException("Forbidden");
    }
    if (principal.role === "JUDGE") {
      const assignment = await this.repositories.judgeAssignments.findById(form.assignmentId);
      if (
        !assignment ||
        assignment.status !== "ACTIVE" ||
        assignment.judgeId !== principal.userId ||
        assignment.competitionId !== competitionId
      ) {
        throw new ForbiddenException("Forbidden");
      }
    }
    return form;
  }

  async requireOwnDraftMutation(
    principal: AuthPrincipal,
    formId: string,
    expectedRevision: number,
  ): Promise<void> {
    this.requireRole(principal, "SAVE_OWN_DRAFT");
    const form = await this.repositories.scoringForms.findById(formId);
    if (
      !form ||
      form.status === "COMPLETED" ||
      form.revision !== expectedRevision
    ) {
      throw new ForbiddenException("Forbidden");
    }
    const assignment = await this.repositories.judgeAssignments.findById(form.assignmentId);
    if (
      !assignment ||
      assignment.status !== "ACTIVE" ||
      assignment.judgeId !== principal.userId ||
      assignment.competitionId !== form.competitionId
    ) {
      throw new ForbiddenException("Forbidden");
    }
  }

  async requireOwnFinalSubmission(
    principal: AuthPrincipal,
    formId: string,
    expectedRevision: number,
  ): Promise<void> {
    this.requireRole(principal, "FINALIZE_OWN_FORM");
    const form = await this.repositories.scoringForms.findById(formId);
    if (!form || form.status === "COMPLETED" || form.revision !== expectedRevision) {
      throw new ForbiddenException("Forbidden");
    }
    const assignment = await this.repositories.judgeAssignments.findById(form.assignmentId);
    if (
      !assignment ||
      assignment.status !== "ACTIVE" ||
      assignment.judgeId !== principal.userId ||
      assignment.competitionId !== form.competitionId
    ) {
      throw new ForbiddenException("Forbidden");
    }
  }

  async requireOwnSubmissionAccess(
    principal: AuthPrincipal,
    formId: string,
  ): Promise<void> {
    this.requireRole(principal, "FINALIZE_OWN_FORM");
    const form = await this.repositories.scoringForms.findById(formId);
    if (!form) {
      throw new ForbiddenException("Forbidden");
    }
    const assignment = await this.repositories.judgeAssignments.findById(form.assignmentId);
    if (
      !assignment ||
      assignment.status !== "ACTIVE" ||
      assignment.judgeId !== principal.userId ||
      assignment.competitionId !== form.competitionId
    ) {
      throw new ForbiddenException("Forbidden");
    }
  }

  async requireSubmittedResultRead(
    principal: AuthPrincipal,
    competitionId: string,
    submissionId: string,
  ): Promise<void> {
    this.requireRole(principal, "READ_SUBMITTED_RESULTS");
    await this.requireSubmissionCompetitionScope(principal, competitionId, submissionId);
  }

  async requireEffectiveResultRead(
    principal: AuthPrincipal,
    competitionId: string,
    submissionId: string,
  ): Promise<void> {
    this.requireRole(principal, "READ_EFFECTIVE_RESULTS");
    await this.requireSubmissionCompetitionScope(principal, competitionId, submissionId);
  }

  async requireCorrectionHistoryRead(
    principal: AuthPrincipal,
    competitionId: string,
    submissionId: string,
  ): Promise<void> {
    this.requireRole(principal, "READ_CORRECTION_HISTORY");
    await this.requireSubmissionCompetitionScope(principal, competitionId, submissionId);
  }

  async requireCorrection(
    principal: AuthPrincipal,
    competitionId: string,
    submissionId: string,
    reason: unknown,
  ): Promise<void> {
    this.requireRole(principal, "CORRECT_SUBMITTED_SCORE");
    if (typeof reason !== "string" || reason.trim().length === 0) {
      throw new ForbiddenException("Correction reason is required");
    }
    await this.requireSubmissionCompetitionScope(principal, competitionId, submissionId);
  }

  async listEffectiveValues(
    principal: AuthPrincipal,
    competitionId: string,
    submissionId: string,
  ) {
    await this.requireEffectiveResultRead(principal, competitionId, submissionId);
    return this.repositories.corrections.listEffectiveValues(submissionId);
  }

  async listCorrectionHistory(
    principal: AuthPrincipal,
    competitionId: string,
    submissionId: string,
  ) {
    await this.requireCorrectionHistoryRead(principal, competitionId, submissionId);
    return this.repositories.corrections.listBySubmission(submissionId);
  }

  private async requireSubmissionCompetitionScope(
    principal: AuthPrincipal,
    competitionId: string,
    submissionId: string,
  ): Promise<void> {
    const submission = await this.repositories.submissions.findById(submissionId);
    if (!submission) {
      throw new ForbiddenException("Forbidden");
    }
    const form = await this.repositories.scoringForms.findById(submission.formId);
    if (!form || form.competitionId !== competitionId) {
      throw new ForbiddenException("Forbidden");
    }
    if (principal.role === "JUDGE") {
      throw new ForbiddenException("Forbidden");
    }
  }
}
