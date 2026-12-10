import type {
  ConversationSummary,
  ConversationThread,
  SourceCitation,
} from '@/types';

export const CITATION_LIBRARY: Record<string, SourceCitation> = {
  attendance: {
    id: 'cit-1',
    documentId: 'doc-reg-2026',
    documentCode: 'POL-ACD-104',
    documentTitle: 'Undergraduate Academic Regulations 2026–27',
    documentVersion: 'v4.2',
    sectionRef: 'Section 6.3 — Attendance Condonation',
    pageNumber: 14,
    excerpt:
      'A shortfall of up to 10% below the 75% threshold may be condoned on medical grounds when certified by the Institute Medical Officer within seven working days.',
    effectiveTerm: 'Autumn 2026',
    sourceUrl: '/policies/POL-ACD-104.html',
  },
  overload: {
    id: 'cit-overload',
    documentId: 'doc-reg-2026',
    documentCode: 'POL-ACD-104',
    documentTitle: 'Undergraduate Academic Regulations 2026–27',
    documentVersion: 'v4.2',
    sectionRef: 'Section 9.1 — Credit Overload & Standing',
    pageNumber: 22,
    excerpt:
      'Students in Good Academic Standing with a CGPA of 7.50 or above may register for up to four (4) additional elective credits per regular semester.',
    effectiveTerm: 'Autumn 2026',
    sourceUrl: '/policies/POL-ACD-104.html',
  },
  makeupBase: {
    id: 'cit-2',
    documentId: 'doc-exam-2025',
    documentCode: 'POL-EXM-201',
    documentTitle: 'Examination & Grading Handbook',
    documentVersion: 'v3.0',
    sectionRef: 'Clause 11.2 — Make-Up Registration',
    pageNumber: 28,
    excerpt:
      'Applications for make-up examinations must be filed within five working days of official grade release. Personal travel does not qualify for fee exemption.',
    effectiveTerm: '2025–26',
    sourceUrl: '/policies/POL-EXM-201.html',
    conflictPosition: '5 working days window · Strict fee waiver scope',
  },
  makeupCircular: {
    id: 'cit-3',
    documentId: 'doc-circ-2026',
    documentCode: 'CIR-EXM-019',
    documentTitle: 'Autumn 2026 Examination Addendum',
    documentVersion: 'v1.1',
    sectionRef: 'Item 4 — Extended Window',
    pageNumber: 2,
    excerpt:
      'For Autumn 2026, students may submit make-up examination forms up to seven working days post-result, with automatic waiver on first-time medical filings.',
    effectiveTerm: 'Autumn 2026',
    sourceUrl: '/policies/CIR-EXM-019.html',
    conflictPosition: '7 working days window · Expanded medical waiver',
  },
  scholarship: {
    id: 'cit-4',
    documentId: 'doc-aid-2026',
    documentCode: 'POL-FIN-088',
    documentTitle: 'Merit-cum-Means Scholarship & Fee Remission Charter',
    documentVersion: 'v2.3',
    sectionRef: 'Section 4.1 — Renewal Criteria',
    pageNumber: 7,
    excerpt:
      'Recipients must maintain a cumulative grade point average (CGPA) of 7.00 or higher at the conclusion of each academic year with zero active sanctions.',
    effectiveTerm: 'Spring 2027',
    sourceUrl: '/policies/POL-FIN-088.html',
  },
  hostelRetention: {
    id: 'cit-5',
    documentId: 'doc-hst-2026',
    documentCode: 'POL-HST-302',
    documentTitle: 'Hostel Residency & Vacation Retention Policy',
    documentVersion: 'v1.8',
    sectionRef: 'Section 5.2 — Vacation Hostel Retention',
    pageNumber: 11,
    excerpt:
      'Students undertaking Institute-endorsed summer research projects on campus may apply for vacation hostel retention upon faculty mentor endorsement.',
    effectiveTerm: 'Autumn 2026',
    sourceUrl: '/policies/POL-HST-302.html',
  },
};

export const MOCK_CONVERSATIONS: ConversationThread[] = [
  {
    id: 'conv-attendance-medical',
    title: 'Medical condonation threshold for lab courses',
    topic: 'Attendance & Leave',
    updatedAt: 'Today, 09:40 AM',
    updatedAtIso: '2026-12-10T09:40:00+05:30',
    messageCount: 2,
    lastEvidenceStatus: 'answered',
    isSeededDemo: true,
    preview:
      'Minimum 75% attendance applies per course; up to 10% medical condonation requires Institute Medical Officer endorsement within 7 working days.',
    messages: [
      {
        id: 'msg-101',
        conversationId: 'conv-attendance-medical',
        role: 'user',
        content:
          'What is the maximum medical attendance condonation allowed for laboratory courses in Semester 5?',
        timestamp: '09:38 AM',
        createdAtIso: '2026-12-10T09:38:00+05:30',
      },
      {
        id: 'msg-102',
        conversationId: 'conv-attendance-medical',
        role: 'assistant',
        content: [
          'Under the **Undergraduate Academic Regulations (2026–27)**, attendance is evaluated independently for every registered theory and laboratory course.',
          '',
          '- **Baseline requirement:** Minimum **75% attendance** per course.',
          '- **Medical condonation ceiling:** Up to **10% shortfall** (down to **65%**) may be condoned by the Dean of Academics.',
          '- **Verification deadline:** Medical certificates must be countersigned by the Institute Medical Officer within **7 working days** of resuming classes.',
        ].join('\n'),
        timestamp: '09:38 AM',
        createdAtIso: '2026-12-10T09:38:15+05:30',
        evidenceStatus: 'answered',
        citations: [CITATION_LIBRARY.attendance],
      },
    ],
  },
  {
    id: 'conv-makeup-exam',
    title: 'Eligibility for end-semester make-up examination',
    topic: 'Examinations & Grading',
    updatedAt: 'Yesterday, 04:15 PM',
    updatedAtIso: '2026-12-09T16:15:00+05:30',
    messageCount: 2,
    lastEvidenceStatus: 'conflicting_evidence',
    isSeededDemo: true,
    preview:
      'Two active circulars specify different registration deadlines and fee-waiver rules for make-up exams.',
    messages: [
      {
        id: 'msg-201',
        conversationId: 'conv-makeup-exam',
        role: 'user',
        content:
          'What is the registration deadline and fee waiver rule for the make-up end-semester exam?',
        timestamp: '04:14 PM',
        createdAtIso: '2026-12-09T16:14:00+05:30',
      },
      {
        id: 'msg-202',
        conversationId: 'conv-makeup-exam',
        role: 'assistant',
        content: [
          'Two active documents in the approved corpus give **conflicting timelines and waiver rules** for make-up examination registration:',
          '',
          '- **Examination & Grading Handbook (`POL-EXM-201`):** Requires filing within **5 working days** of grade release and limits fee waivers strictly to bereavement or hospitalization.',
          '- **Autumn 2026 Examination Addendum (`CIR-EXM-019`):** Extends the filing window to **7 working days** for Autumn 2026 and allows an automatic waiver on first-time medical filings.',
          '',
          'Because `CIR-EXM-019` is an active term addendum without an explicit clause superseding `POL-EXM-201`, please confirm your applicable deadline with the **Controller of Examinations** before submitting.',
        ].join('\n'),
        timestamp: '04:15 PM',
        createdAtIso: '2026-12-09T16:15:00+05:30',
        evidenceStatus: 'conflicting_evidence',
        citations: [CITATION_LIBRARY.makeupBase, CITATION_LIBRARY.makeupCircular],
      },
    ],
  },
  {
    id: 'conv-hostel-research-leave',
    title: 'Summer hostel retention for unpaid internships',
    topic: 'Hostel & Campus Life',
    updatedAt: 'Dec 4, 2026',
    updatedAtIso: '2026-12-04T11:02:00+05:30',
    messageCount: 2,
    lastEvidenceStatus: 'insufficient_evidence',
    isSeededDemo: true,
    preview:
      'Approved corpus covers on-campus faculty-mentored research retention but lacks fee exemption rules for unpaid external internships.',
    messages: [
      {
        id: 'msg-301',
        conversationId: 'conv-hostel-research-leave',
        role: 'user',
        content:
          'Are students doing unpaid external research internships exempt from summer hostel retention fees?',
        timestamp: '11:02 AM',
        createdAtIso: '2026-12-04T11:02:00+05:30',
      },
      {
        id: 'msg-302',
        conversationId: 'conv-hostel-research-leave',
        role: 'assistant',
        content: [
          'The approved policy corpus does **not contain sufficient evidence** to confirm whether unpaid external internships qualify for summer hostel fee exemptions.',
          '',
          'While the **Hostel Residency Policy (`POL-HST-302`)** covers on-campus summer research endorsed by a faculty mentor, fee schedules for off-campus internships are deferred to an unindexed annual circular. Contact the **Chief Warden Office** for an official written ruling.',
        ].join('\n'),
        timestamp: '11:02 AM',
        createdAtIso: '2026-12-04T11:02:18+05:30',
        evidenceStatus: 'insufficient_evidence',
        citations: [CITATION_LIBRARY.hostelRetention],
      },
    ],
  },
];

export const MOCK_CONVERSATION_SUMMARIES: ConversationSummary[] =
  MOCK_CONVERSATIONS.map(({ messages: _messages, ...summary }) => summary);
