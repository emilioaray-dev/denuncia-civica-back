export enum CaseStatus {
  DRAFT = 'draft',
  SUBMITTED = 'submitted',
  UNDER_REVIEW = 'under_review',
  VERIFIED = 'verified',
  REJECTED = 'rejected',
  INFO_REQUESTED = 'info_requested',
}

export const VALID_TRANSITIONS: Record<CaseStatus, CaseStatus[]> = {
  [CaseStatus.DRAFT]: [CaseStatus.SUBMITTED],
  [CaseStatus.SUBMITTED]: [CaseStatus.UNDER_REVIEW],
  [CaseStatus.UNDER_REVIEW]: [CaseStatus.VERIFIED, CaseStatus.REJECTED, CaseStatus.INFO_REQUESTED],
  [CaseStatus.VERIFIED]: [],
  [CaseStatus.REJECTED]: [],
  [CaseStatus.INFO_REQUESTED]: [CaseStatus.UNDER_REVIEW],
};
