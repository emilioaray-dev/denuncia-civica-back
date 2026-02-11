export enum CaseCategory {
  PEACEFUL_PROTEST = 'peaceful_protest',
  FREEDOM_OF_EXPRESSION = 'freedom_of_expression',
  HUMAN_RIGHTS = 'human_rights',
  COMMUNITY_LEADERSHIP = 'community_leadership',
  STUDENT_PROTEST = 'student_protest',
  LEGAL_DEFENSE = 'legal_defense',
  JOURNALISM = 'journalism',
  OTHER = 'other',
}

export const CATEGORY_LABELS: Record<CaseCategory, string> = {
  [CaseCategory.PEACEFUL_PROTEST]: 'Manifestación pacífica',
  [CaseCategory.FREEDOM_OF_EXPRESSION]: 'Libertad de expresión',
  [CaseCategory.HUMAN_RIGHTS]: 'Derechos humanos',
  [CaseCategory.COMMUNITY_LEADERSHIP]: 'Liderazgo comunitario',
  [CaseCategory.STUDENT_PROTEST]: 'Protesta estudiantil',
  [CaseCategory.LEGAL_DEFENSE]: 'Defensa legal',
  [CaseCategory.JOURNALISM]: 'Periodismo',
  [CaseCategory.OTHER]: 'Otro',
};
