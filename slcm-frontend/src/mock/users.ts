import type { UserProfile } from '@/types';

// Illustrative synthetic user fixtures for standalone local preview.
// These do not represent live institutional student or faculty records.
export const MOCK_STUDENT_USER: UserProfile = {
  id: 'usr_stu_240842',
  name: 'Aarav Kulkarni',
  email: 'aarav.kulkarni@example.edu',
  role: 'student',
  registrationNumber: 'REG-2024-0842',
  department: 'Computer Science & Engineering',
  program: 'B.Tech. Honours',
  semester: 5,
  academicYear: '2026–27 (Autumn)',
  advisorName: 'Dr. Meera Subramanian',
  standing: 'Good Academic Standing',
  cgpa: '8.74',
  creditsCompleted: 112,
  creditsRequired: 160,
};

export const MOCK_ADMIN_USER: UserProfile = {
  id: 'usr_adm_1041',
  name: 'Prof. Nandini Deshmukh',
  email: 'policy.admin@example.edu',
  role: 'admin',
  registrationNumber: 'FAC-REG-1041',
  department: 'Office of Academic Affairs',
  program: 'Policy & Curriculum Governance',
  semester: null,
  academicYear: '2026–27 (Autumn)',
  standing: 'Policy Administrator',
};
