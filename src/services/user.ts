export interface UserProfile {
  avatarUrl: string | null;
}

const PROFILE_KEY = 'userProfile';

const loadProfile = (): UserProfile => {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        avatarUrl: parsed.avatarUrl ?? null,
      };
    }
  } catch {
    /* ignore parse errors */
  }
  return { avatarUrl: null };
};

const saveProfile = (profile: UserProfile) => {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
};

export const getProfile = async (): Promise<UserProfile> => loadProfile();

export const updateProfileAvatar = async (avatarUrl: string | null): Promise<UserProfile> => {
  const profile = loadProfile();
  profile.avatarUrl = avatarUrl;
  saveProfile(profile);
  return profile;
};

export const clearProfile = async (): Promise<void> => {
  localStorage.removeItem(PROFILE_KEY);
};
