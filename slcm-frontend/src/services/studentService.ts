import {
  MOCK_STUDENT_ACTIVITY,
  MOCK_STUDENT_USER,
  MOCK_SUGGESTED_PROMPTS,
} from '@/mock';
import type {
  AcademicActivityItem,
  SuggestedPolicyPrompt,
  UserProfile,
} from '@/types';
import { apiClient } from './apiClient';
import { mapApiUser, type ApiUser } from './backendAdapter';

const USE_REMOTE_API = import.meta.env.VITE_API_MODE === 'remote' || Boolean(import.meta.env.VITE_API_BASE_URL);

export const studentService = {
  async getProfile(signal?: AbortSignal): Promise<UserProfile> {
    if (USE_REMOTE_API) {
      const profile = await apiClient.get<Omit<ApiUser, 'role'> & { demo_data: boolean }>('/api/v1/students/me', { signal });
      return mapApiUser({ ...profile, role: 'student' });
    }
    return MOCK_STUDENT_USER;
  },

  async getAcademicActivity(
    signal?: AbortSignal,
  ): Promise<AcademicActivityItem[]> {
    if (USE_REMOTE_API) {
      void signal;
      return [];
    }
    return MOCK_STUDENT_ACTIVITY;
  },
  getSuggestedPrompts(): SuggestedPolicyPrompt[] {
    return MOCK_SUGGESTED_PROMPTS;
  },
};



