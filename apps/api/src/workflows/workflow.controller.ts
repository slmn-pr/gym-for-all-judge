import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { randomUUID } from "node:crypto";
import ExcelJS from "exceljs";
import { z } from "zod";
import type { AuthenticatedRequest } from "../auth/session.guard";
import { SessionGuard } from "../auth/session.guard";
import { CsrfOriginGuard } from "../auth/csrf.guard";
import { Roles } from "../authorization/roles.decorator";
import { RolesGuard } from "../authorization/role.guard";
import { WorkflowService } from "./workflow.service";

const competitionSchema = z.object({
  name: z.string().trim().min(1),
  competitionDate: z.string().transform(normalizeDateDigits).pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    if (year === undefined || month === undefined || day === undefined) return false;
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year
      && date.getUTCMonth() === month - 1
      && date.getUTCDate() === day;
  }, "Invalid competition date"),
  venue: z.string().trim().min(1),
  festivalType: z.string().trim().min(1),
});

const teamSchema = z.object({
  name: z.string().trim().min(1),
  teamNumber: z.string().trim().min(1),
  coachName: z.string().trim().min(1),
  performanceTheme: z.string().trim().min(1),
  performanceOrder: z.number().int().min(1),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});

const teamOrderSchema = z.object({
  entries: z.array(z.object({
    teamId: z.string().uuid(),
    performanceOrder: z.number().int().min(1),
  })).min(1),
});

const configurationSchema = z.object({
  version: z.number().int().min(1),
  sections: z.array(z.object({
    key: z.string().trim().min(1),
    displayName: z.string().trim().optional(),
    displayOrder: z.number().int().min(1),
    criteria: z.array(z.object({
      key: z.string().trim().min(1),
      displayName: z.string().trim().optional(),
      displayOrder: z.number().int().min(1),
      required: z.boolean(),
    })).min(1),
  })).min(1),
});

const draftSchema = z.object({
  expectedRevision: z.number().int().min(0),
  values: z.array(z.object({
    criterionId: z.string().uuid(),
    value: z.number(),
  })),
});

const submitSchema = z.object({
  idempotencyKey: z.string().trim().min(1).max(128),
  submittedRevision: z.number().int().min(0),
  values: z.array(z.object({
    criterionId: z.string().uuid(),
    value: z.number(),
  })),
});

const correctionSchema = z.object({
  criterionId: z.string().uuid(),
  newValue: z.number(),
  reason: z.string().trim().min(1),
});

const assignmentSchema = z.object({
  judgeId: z.string().uuid(),
  judgeNumber: z.string().trim().optional(),
});

const assignmentStatusSchema = z.object({
  status: z.enum(["ACTIVE", "INACTIVE"]),
});

@Controller()
@UseGuards(SessionGuard, RolesGuard)
export class WorkflowController {
  constructor(private readonly workflows: WorkflowService) {}

  @Get("competitions")
  @Roles("JUDGE", "COMPETITION_SECRETARY", "ADMINISTRATOR")
  async listCompetitions(@Req() request: AuthenticatedRequest) {
    return this.workflows.listCompetitions(request.auth!);
  }

  @Get("competitions/:competitionId/teams")
  @Roles("JUDGE", "COMPETITION_SECRETARY", "ADMINISTRATOR")
  async listTeams(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
  ) {
    return this.workflows.listTeams(request.auth!, competitionId);
  }

  @Get("judges")
  @Roles("ADMINISTRATOR")
  async listJudges(@Req() request: AuthenticatedRequest) {
    return this.workflows.listJudges(request.auth!);
  }

  @Get("competitions/:competitionId/submissions")
  @Roles("ADMINISTRATOR")
  async listSubmissions(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
  ) {
    return this.workflows.listSubmissions(request.auth!, competitionId);
  }

  @Get("competitions/:competitionId/submissions/:submissionId/criteria")
  @Roles("ADMINISTRATOR")
  async listCorrectionCriteria(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
    @Param("submissionId") submissionId: string,
  ) {
    return this.workflows.listCorrectionCriteria(request.auth!, competitionId, submissionId);
  }

  @Post("competitions")
  @Roles("ADMINISTRATOR")
  @UseGuards(CsrfOriginGuard)
  async createCompetition(@Req() request: AuthenticatedRequest, @Body() body: unknown) {
    return this.workflows.createCompetition(request.auth!, competitionSchema.parse(body));
  }

  @Patch("competitions/:competitionId")
  @Roles("ADMINISTRATOR")
  @UseGuards(CsrfOriginGuard)
  async updateCompetition(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
    @Body() body: unknown,
  ) {
    return this.workflows.updateCompetition(request.auth!, competitionId, competitionSchema.partial().parse(body));
  }

  @Post("competitions/:competitionId/teams")
  @Roles("ADMINISTRATOR")
  @UseGuards(CsrfOriginGuard)
  async createTeam(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
    @Body() body: unknown,
  ) {
    return this.workflows.createTeam(request.auth!, competitionId, teamSchema.parse(body));
  }

  @Patch("teams/:teamId")
  @Roles("ADMINISTRATOR")
  @UseGuards(CsrfOriginGuard)
  async updateTeam(
    @Req() request: AuthenticatedRequest,
    @Param("teamId") teamId: string,
    @Body() body: unknown,
  ) {
    return this.workflows.updateTeam(request.auth!, teamId, teamSchema.partial().parse(body));
  }

  @Post("competitions/:competitionId/team-order")
  @Roles("ADMINISTRATOR")
  @UseGuards(CsrfOriginGuard)
  async updateTeamOrder(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
    @Body() body: unknown,
  ) {
    const input = teamOrderSchema.parse(body);
    return this.workflows.updateTeamOrder(request.auth!, competitionId, input.entries);
  }

  @Post("competitions/:competitionId/assignments")
  @Roles("ADMINISTRATOR")
  @UseGuards(CsrfOriginGuard)
  async assignJudge(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
    @Body() body: unknown,
  ) {
    const input = assignmentSchema.parse(body);
    return this.workflows.assignJudge(request.auth!, competitionId, input.judgeId, input.judgeNumber);
  }

  @Patch("judge-assignments/:assignmentId/status")
  @Roles("ADMINISTRATOR")
  @UseGuards(CsrfOriginGuard)
  async setAssignmentStatus(
    @Req() request: AuthenticatedRequest,
    @Param("assignmentId") assignmentId: string,
    @Body() body: unknown,
  ) {
    const input = assignmentStatusSchema.parse(body);
    return this.workflows.setAssignmentStatus(request.auth!, assignmentId, input.status);
  }

  @Post("competitions/:competitionId/scoring-configurations")
  @Roles("ADMINISTRATOR")
  @UseGuards(CsrfOriginGuard)
  async createConfiguration(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
    @Body() body: unknown,
  ) {
    return this.workflows.createConfiguration(request.auth!, competitionId, configurationSchema.parse(body));
  }

  @Post("scoring-configurations/:configurationId/activate")
  @Roles("ADMINISTRATOR")
  @UseGuards(CsrfOriginGuard)
  async activateConfiguration(
    @Req() request: AuthenticatedRequest,
    @Param("configurationId") configurationId: string,
  ) {
    return this.workflows.activateConfiguration(request.auth!, configurationId);
  }

  @Post("competitions/:competitionId/teams/:teamId/forms/open")
  @Roles("JUDGE")
  @UseGuards(CsrfOriginGuard)
  async openForm(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
    @Param("teamId") teamId: string,
  ) {
    return this.workflows.openForm(request.auth!, competitionId, teamId);
  }

  @Patch("scoring-forms/:formId/draft")
  @Roles("JUDGE")
  @UseGuards(CsrfOriginGuard)
  async saveDraft(
    @Req() request: AuthenticatedRequest,
    @Param("formId") formId: string,
    @Body() body: unknown,
  ) {
    const input = draftSchema.parse(body);
    return this.workflows.saveDraft(request.auth!, formId, input.expectedRevision, input.values);
  }

  @Post("scoring-forms/:formId/submit")
  @Roles("JUDGE")
  @UseGuards(CsrfOriginGuard)
  async submitFinal(
    @Req() request: AuthenticatedRequest,
    @Param("formId") formId: string,
    @Body() body: unknown,
  ) {
    return this.workflows.submitFinal(request.auth!, formId, submitSchema.parse(body));
  }

  @Get("competitions/:competitionId/progress")
  @Roles("COMPETITION_SECRETARY", "ADMINISTRATOR")
  async readProgress(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
  ) {
    return this.workflows.readProgress(request.auth!, competitionId);
  }

  @Get("competitions/:competitionId/submissions/:submissionId/effective")
  @Roles("COMPETITION_SECRETARY", "ADMINISTRATOR")
  async readEffective(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
    @Param("submissionId") submissionId: string,
  ) {
    return this.workflows.readEffective(request.auth!, competitionId, submissionId);
  }

  @Get("competitions/:competitionId/submissions/:submissionId/corrections")
  @Roles("ADMINISTRATOR")
  async correctionHistory(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
    @Param("submissionId") submissionId: string,
  ) {
    return this.workflows.correctionHistory(request.auth!, competitionId, submissionId);
  }

  @Post("competitions/:competitionId/submissions/:submissionId/corrections")
  @Roles("ADMINISTRATOR")
  @UseGuards(CsrfOriginGuard)
  async correct(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
    @Param("submissionId") submissionId: string,
    @Body() body: unknown,
  ) {
    const input = correctionSchema.parse(body);
    return this.workflows.correct(
      request.auth!,
      competitionId,
      submissionId,
      input.criterionId,
      input.newValue,
      input.reason,
      correlationIdFrom(request),
    );
  }

  @Get("competitions/:competitionId/export/xlsx")
  @Roles("COMPETITION_SECRETARY", "ADMINISTRATOR")
  async exportXlsx(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const data = await this.workflows.exportXlsx(request.auth!, competitionId);
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Results");
    sheet.addRow(["Team", "Team Number", "Judge", "Status", "Submitted At", "Criterion", "Submitted Value", "Effective Value", "Configuration Version"]);
    for (const submission of data.submissions) {
      const effectiveByCriterion = new Map(
        submission.effectiveValues.map((value) => [value.criterionId, Number(value.value)]),
      );
      for (const snapshot of submission.snapshots) {
        sheet.addRow([
          submission.form.team.name,
          submission.form.team.teamNumber,
          submission.form.assignment.judgeNumber ?? submission.form.assignment.judgeId,
          submission.form.status,
          submission.submittedAt,
          snapshot.criterionKeySnapshot,
          Number(snapshot.submittedValue),
          effectiveByCriterion.get(snapshot.criterionId) ?? Number(snapshot.submittedValue),
          submission.configuration.version,
        ]);
      }
    }
    const buffer = await workbook.xlsx.writeBuffer();
    response.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    response.setHeader("Content-Disposition", `attachment; filename="competition-${competitionId}.xlsx"`);
    return buffer;
  }
}

function correlationIdFrom(request: Request): string {
  const value = request.headers["x-correlation-id"];
  const candidate = Array.isArray(value) ? value[0] : value;
  return candidate && candidate.length <= 128 ? candidate : randomUUID();
}

function normalizeDateDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
}
