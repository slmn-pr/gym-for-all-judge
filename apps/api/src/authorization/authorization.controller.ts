import { Controller, Get, Param, Req, UseGuards } from "@nestjs/common";
import type { AuthenticatedRequest } from "../auth/session.guard";
import { SessionGuard } from "../auth/session.guard";
import { RolesGuard } from "./role.guard";
import { Roles } from "./roles.decorator";
import { ResourceAuthorizationService } from "./resource-authorization.service";

@Controller("competitions")
@UseGuards(SessionGuard, RolesGuard)
export class AuthorizationController {
  constructor(private readonly authorization: ResourceAuthorizationService) {}

  @Get(":competitionId")
  @Roles("JUDGE", "COMPETITION_SECRETARY", "ADMINISTRATOR")
  async readCompetition(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
  ) {
    await this.authorization.requireCompetitionRead(request.auth!, competitionId);
    return { authorizedCompetitionId: competitionId };
  }

  @Get(":competitionId/teams")
  @Roles("JUDGE", "COMPETITION_SECRETARY", "ADMINISTRATOR")
  async readTeams(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
  ) {
    await this.authorization.requireTeamRead(request.auth!, competitionId);
    return { competitionId };
  }

  @Get(":competitionId/forms/:formId")
  @Roles("JUDGE", "ADMINISTRATOR")
  async readJudgeForm(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
    @Param("formId") formId: string,
  ) {
    const form = await this.authorization.requireJudgeFormRead(
      request.auth!,
      formId,
      competitionId,
    );
    return {
      id: form.id,
      competitionId: form.competitionId,
      teamId: form.teamId,
      status: form.status,
      revision: form.revision,
    };
  }

  @Get(":competitionId/submissions/:submissionId/effective")
  @Roles("COMPETITION_SECRETARY", "ADMINISTRATOR")
  async readEffectiveResults(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
    @Param("submissionId") submissionId: string,
  ) {
    const values = await this.authorization.listEffectiveValues(
      request.auth!,
      competitionId,
      submissionId,
    );
    return {
      submissionId,
      competitionId,
      values: values.map((value) => ({
        criterionId: value.criterionId,
        value: value.value,
        effectiveResultVersion: value.effectiveResultVersion,
      })),
    };
  }

  @Get(":competitionId/submissions/:submissionId/corrections")
  @Roles("ADMINISTRATOR")
  async readCorrectionHistory(
    @Req() request: AuthenticatedRequest,
    @Param("competitionId") competitionId: string,
    @Param("submissionId") submissionId: string,
  ) {
    const corrections = await this.authorization.listCorrectionHistory(
      request.auth!,
      competitionId,
      submissionId,
    );
    return { submissionId, competitionId, corrections };
  }
}
