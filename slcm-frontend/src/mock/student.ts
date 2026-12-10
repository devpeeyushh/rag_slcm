import type { AcademicActivityItem, SuggestedPolicyPrompt } from '@/types';

export const MOCK_STUDENT_ACTIVITY: AcademicActivityItem[] = [
  {
    id: 'act-1',
    title: 'Autumn 2026 Examination Addendum published',
    detail:
      'Controller of Examinations issued CIR-EXM-019 covering extended make-up registration windows.',
    category: 'policy',
    timestamp: 'Dec 9, 2026',
    documentCode: 'CIR-EXM-019',
    actionTo: '/chat/conv-makeup-exam',
    actionLabel: 'Review conflict thread',
  },
  {
    id: 'act-2',
    title: 'Semester 5 mid-term attendance audit checkpoint',
    detail:
      'Medical condonation requests must be countersigned within 7 working days of returning to studio or lab sessions.',
    category: 'academic',
    timestamp: 'Dec 7, 2026',
    documentCode: 'POL-ACD-104',
    actionTo: '/chat/conv-attendance-medical',
    actionLabel: 'Inspect citation',
  },
  {
    id: 'act-3',
    title: 'Spring 2027 elective & credit overload pre-registration',
    detail:
      'Students with CGPA ≥ 7.50 in Good Academic Standing may request up to 4 additional elective credits via advisor approval.',
    category: 'calendar',
    timestamp: 'Opens Jan 4, 2027',
    documentCode: 'POL-ACD-104',
  },
];

export const MOCK_SUGGESTED_PROMPTS: SuggestedPolicyPrompt[] = [
  {
    id: 'prompt-attendance',
    label: 'Medical attendance condonation limits',
    topic: 'Attendance',
    prompt:
      'What is the maximum medical attendance condonation allowed for lab courses?',
    expectedMode: 'answered',
  },
  {
    id: 'prompt-scholarship',
    label: 'Merit-cum-Means scholarship CGPA rule',
    topic: 'Financial Aid',
    prompt:
      'What minimum CGPA is required to renew my Merit-cum-Means scholarship?',
    expectedMode: 'answered',
  },
  {
    id: 'prompt-makeup',
    label: 'Make-up exam deadline & fee waiver',
    topic: 'Examinations',
    prompt:
      'What is the registration deadline and fee waiver rule for make-up exams?',
    expectedMode: 'conflicting_evidence',
  },
  {
    id: 'prompt-hostel-gap',
    label: 'Unpaid external internship hostel fee',
    topic: 'Hostel',
    prompt:
      'Are unpaid external internships exempt from summer hostel retention fees?',
    expectedMode: 'insufficient_evidence',
  },
];

