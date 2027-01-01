export interface HealthResponse {
  status: "ok";
  timestamp: string;
}

export interface CompetitionApiDto {
  id: string;
  name: string;
  competitionDate: string;
  venue: string;
  festivalType: string;
}

export interface TeamApiDto {
  id: string;
  competitionId: string;
  name: string;
  teamNumber: string;
  coachName: string;
  performanceTheme: string;
  performanceOrder: number;
  status: "ACTIVE" | "INACTIVE";
}

export interface JudgeAssignmentApiDto {
  id: string;
  competitionId: string;
  judgeId: string;
  judgeNumber?: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface ScoringDraftValueDto {
  criterionId: string;
  value: number;
  revision: number;
  acknowledgedAt: string;
}

export interface ScoringFormApiDto {
  id: string;
  competitionId: string;
  teamId: string;
  assignmentId: string;
  configurationId: string;
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  revision: number;
  acknowledgedAt?: string;
  draftValues?: ScoringDraftValueDto[];
}

export interface FinalSubmissionApiDto {
  submissionId: string;
  formId: string;
  status: "COMPLETED";
  acceptedState: "NEW_OR_REPLAY";
  submittedAt: string;
}

export interface ProgressEntryApiDto {
  judgeId: string;
  judgeNumber?: string;
  teamId: string;
  teamNumber: string;
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  revision: number;
  submittedAt: string | null;
}

export interface EffectiveCriterionApiDto {
  finalSubmissionId: string;
  criterionId: string;
  effectiveResultVersion: number;
  value: number;
  isCurrent: boolean;
  updatedAt: string;
}
export interface AuthPrincipalApiDto {
  userId: string;
  username: string;
  role: "JUDGE" | "COMPETITION_SECRETARY" | "ADMINISTRATOR";
  displayName: string;
  judgeNumber?: string;
}

