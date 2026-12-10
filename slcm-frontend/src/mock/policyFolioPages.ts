export interface FolioPage {
  pageNumber: number;
  sectionHeading: string;
  body: string[];
  highlightedClause?: string;
}

export interface PolicyFolio {
  documentCode: string;
  documentTitle: string;
  effectiveTerm: string;
  pages: FolioPage[];
}

export const POLICY_FOLIOS: Record<string, PolicyFolio> = {
  'POL-ACD-104': {
    documentCode: 'POL-ACD-104',
    documentTitle: 'Undergraduate Academic Regulations 2026–27',
    effectiveTerm: 'Autumn 2026',
    pages: [
      {
        pageNumber: 1,
        sectionHeading: 'Section 1.1 — Scope & Academic Standing',
        body: [
          'Sample policy fixture for local MIT Manipal SLCM preview. These illustrative regulations govern full-time undergraduate degree candidates effective Autumn 2026.',
          'Each registered student is evaluated at the conclusion of every regular semester on cumulative grade point average (CGPA), earned credit velocity, and course-level attendance.',
        ],
      },
      {
        pageNumber: 14,
        sectionHeading: 'Section 6.3 — Attendance Condonation',
        body: [
          'Every undergraduate student must maintain a minimum of 75% attendance in each registered theory, tutorial, and laboratory course independently.',
        ],
        highlightedClause:
          'A shortfall of up to 10% below the 75% threshold (down to 65%) may be condoned on medical grounds when certified by a registered physician and countersigned by the Institute Medical Officer within seven (7) working days of resuming classes.',
      },
      {
        pageNumber: 22,
        sectionHeading: 'Section 9.1 — Credit Overload & Elective Velocity',
        body: [
          'Standard semester load is 20 to 22 credits. Students seeking accelerated honours pathways may request an overload during add/drop week.',
        ],
        highlightedClause:
          'Students in Good Academic Standing with a CGPA of 7.50 or above may register for up to four (4) additional elective credits per regular semester with faculty advisor endorsement.',
      },
    ],
  },
  'POL-EXM-201': {
    documentCode: 'POL-EXM-201',
    documentTitle: 'Examination & Grading Handbook',
    effectiveTerm: '2025–26',
    pages: [
      {
        pageNumber: 19,
        sectionHeading: 'Clause 8.4 — Grade Re-Evaluation',
        body: [
          'Students requesting answer-script inspection or re-totaling must submit an online request within three (3) working days of provisional grade publication.',
        ],
      },
      {
        pageNumber: 28,
        sectionHeading: 'Clause 11.2 — Make-Up Examination Registration',
        body: [
          'Make-up examinations are administered for students missing an end-semester assessment due to documented medical emergencies or sanctioned institute representation.',
        ],
        highlightedClause:
          'Applications for make-up examinations must be filed within five (5) working days of official grade release. Fee waivers apply strictly to bereavement or hospitalization; personal travel does not qualify.',
      },
    ],
  },
  'CIR-EXM-019': {
    documentCode: 'CIR-EXM-019',
    documentTitle: 'Autumn 2026 Examination Addendum',
    effectiveTerm: 'Autumn 2026',
    pages: [
      {
        pageNumber: 1,
        sectionHeading: 'Item 1 — Applicability & Term Scope',
        body: [
          'Issued by the Controller of Examinations for the Autumn 2026 evaluation cycle to accommodate rescheduled laboratory assessments.',
        ],
      },
      {
        pageNumber: 2,
        sectionHeading: 'Item 4 — Extended Make-Up Registration Window',
        body: [
          'Students seeking make-up registration for Autumn 2026 courses receive an extended administrative grace window.',
        ],
        highlightedClause:
          'For Autumn 2026, students may submit make-up examination forms up to seven (7) working days post-result, with automatic fee waiver on first-time medical filings pending verification.',
      },
    ],
  },
  'POL-FIN-088': {
    documentCode: 'POL-FIN-088',
    documentTitle: 'Merit-cum-Means Scholarship & Fee Remission Charter',
    effectiveTerm: 'Spring 2027',
    pages: [
      {
        pageNumber: 4,
        sectionHeading: 'Section 2.2 — Eligibility Brackets',
        body: [
          'Tuition remission awards are reviewed annually prior to Spring registration based on verified family income documentation and academic transcript standing.',
        ],
      },
      {
        pageNumber: 7,
        sectionHeading: 'Section 4.1 — Renewal Criteria',
        body: [
          'Continuation of the Merit-cum-Means award requires sustained academic progress across consecutive terms.',
        ],
        highlightedClause:
          'Recipients must maintain a cumulative grade point average (CGPA) of 7.00 or higher at the conclusion of each academic year with zero active disciplinary sanctions and no backlog carried past two consecutive semesters.',
      },
    ],
  },
  'POL-HST-302': {
    documentCode: 'POL-HST-302',
    documentTitle: 'Hostel Residency & Vacation Retention Policy',
    effectiveTerm: 'Autumn 2026',
    pages: [
      {
        pageNumber: 11,
        sectionHeading: 'Section 5.2 — Vacation Hostel Retention',
        body: [
          'Campus residence halls normally close during the six-week summer recess for maintenance and room reallocation.',
        ],
        highlightedClause:
          'Students undertaking Institute-endorsed summer research projects or laboratory fellowships on campus may apply for vacation hostel retention upon written endorsement from their faculty mentor and Head of Department.',
      },
      {
        pageNumber: 12,
        sectionHeading: 'Section 5.4 — Off-Campus Internships Note',
        body: [
          'Fee schedules and exemption rules for external off-campus internships are governed separately by annual Chief Warden circular and require case-by-case approval.',
        ],
      },
    ],
  },
};

