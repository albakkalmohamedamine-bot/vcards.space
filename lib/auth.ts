import { supabase } from './supabase';
import { Session, User } from '@supabase/supabase-js';

export const AUTH_DISABLED_FOR_DEVELOPMENT = false;

export type UserRole = 'admin' | 'client' | null;

const DEV_MOCK_USER: User = {
  id: 'dev-admin-user',
  app_metadata: {},
  user_metadata: { name: 'Admin (Dev Mode)' },
  aud: 'authenticated',
  created_at: new Date().toISOString(),
  email: 'admin@dev.local',
} as unknown as User;

const DEV_MOCK_SESSION: Session = {
  access_token: 'dev-token',
  token_type: 'bearer',
  expires_in: 3600,
  refresh_token: 'dev-refresh',
  user: DEV_MOCK_USER,
} as unknown as Session;

// Strictly allow internal relative paths only (prevents open-redirect attacks)
export function getSafeRedirectUrl(target: string | null | undefined, fallback = '/'): string {
  if (!target) return fallback;
  const trimmed = target.trim();
  if (
    trimmed.startsWith('/') &&
    !trimmed.startsWith('//') &&
    !trimmed.startsWith('/\\') &&
    !trimmed.includes('://') &&
    !trimmed.toLowerCase().startsWith('/javascript:') &&
    !trimmed.toLowerCase().startsWith('/data:')
  ) {
    return trimmed;
  }
  return fallback;
}

export async function getSession(): Promise<Session | null> {
  if (AUTH_DISABLED_FOR_DEVELOPMENT) {
    return DEV_MOCK_SESSION;
  }

  try {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) {
      return null;
    }
    return data.session;
  } catch (err) {
    console.error('Error fetching auth session:', err);
    return null;
  }
}

export async function getUser(): Promise<User | null> {
  if (AUTH_DISABLED_FOR_DEVELOPMENT) {
    return DEV_MOCK_USER;
  }

  try {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      return null;
    }
    return data.user;
  } catch (err) {
    console.error('Error fetching auth user:', err);
    return null;
  }
}

export async function getUserRole(): Promise<{
  user: User | null;
  role: UserRole;
  email: string;
  mustChangePassword: boolean;
}> {
  if (AUTH_DISABLED_FOR_DEVELOPMENT) {
    return {
      user: DEV_MOCK_USER,
      role: 'admin',
      email: (DEV_MOCK_USER.email || '').toLowerCase(),
      mustChangePassword: false,
    };
  }

  const user = await getUser();
  if (!user) {
    return { user: null, role: null, email: '', mustChangePassword: false };
  }

  const email = (user.email || '').trim().toLowerCase();

  try {
    const { data, error } = await supabase
      .from('admin_users')
      .select('id')
      .eq('id', user.id)
      .maybeSingle();

    if (!error && data?.id) {
      return { user, role: 'admin', email, mustChangePassword: false };
    }
  } catch (err) {
    console.error('Error verifying admin role:', err);
  }

  const mustChangePassword = user.user_metadata?.must_change_password === true;
  return { user, role: 'client', email, mustChangePassword };
}

export async function isAuthenticated(): Promise<boolean> {
  if (AUTH_DISABLED_FOR_DEVELOPMENT) {
    return true;
  }
  const user = await getUser();
  return user !== null;
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ success: boolean; session?: Session | null; error?: string }> {
  const trimmedEmail = email.trim().toLowerCase();

  if (!trimmedEmail || !password) {
    return { success: false, error: 'Please enter both email and password.' };
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: trimmedEmail,
      password,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    if (!data.session) {
      return { success: false, error: 'Unable to start session. Please try again.' };
    }

    return { success: true, session: data.session };
  } catch (err: any) {
    console.error('Sign in error:', err);
    return { success: false, error: err?.message || 'An unexpected authentication error occurred.' };
  }
}

export async function updateMyPassword(
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  if (!newPassword || newPassword.length < 8) {
    return { success: false, error: 'Password must be at least 8 characters long.' };
  }
  if (newPassword.length > 128) {
    return { success: false, error: 'Password must be 128 characters or less.' };
  }

  try {
    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
      data: { must_change_password: false },
    });

    if (error) {
      return { success: false, error: error.message || 'Unable to update password.' };
    }

    if (!data.user) {
      return { success: false, error: 'Unable to verify updated user session.' };
    }

    return { success: true };
  } catch (err: any) {
    console.error('Update password error:', err);
    return { success: false, error: err?.message || 'Unexpected error updating password.' };
  }
}

export function generateTempPassword(length = 10): string {
  // Unambiguous alphanumeric characters (omits 0/O, 1/l/I) for easy typing from WhatsApp
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const all = upper + lower + digits;

  const getRandomChar = (charset: string) => {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return charset[buf[0] % charset.length];
    }
    return charset[Math.floor(Math.random() * charset.length)];
  };

  const chars = [
    getRandomChar(upper),
    getRandomChar(upper),
    getRandomChar(lower),
    getRandomChar(lower),
    getRandomChar(digits),
    getRandomChar(digits),
  ];

  while (chars.length < length) {
    chars.push(getRandomChar(all));
  }

  // Shuffle securely
  for (let i = chars.length - 1; i > 0; i--) {
    const j =
      typeof crypto !== 'undefined' && crypto.getRandomValues
        ? crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1)
        : Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

export async function signOut(): Promise<{ success: boolean }> {
  if (AUTH_DISABLED_FOR_DEVELOPMENT) {
    return { success: true };
  }
  try {
    await supabase.auth.signOut();
    return { success: true };
  } catch (e) {
    console.error('Sign out error:', e);
    return { success: false };
  }
}
