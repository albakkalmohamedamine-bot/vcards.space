import { supabase } from './supabase';
import { AUTH_DISABLED_FOR_DEVELOPMENT } from './auth';

export interface ClientAccountSummary {
  id: string;
  email: string;
  mustChangePassword: boolean;
  createdAt: string | null;
  lastSignInAt: string | null;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (!AUTH_DISABLED_FOR_DEVELOPMENT) {
    const { data } = await supabase.auth.getSession();
    if (data?.session?.access_token) {
      headers.Authorization = `Bearer ${data.session.access_token}`;
    }
  }

  return headers;
}

export async function fetchClientAccounts(): Promise<{
  clients: ClientAccountSummary[];
  error?: string;
}> {
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/admin/clients', {
      method: 'GET',
      headers,
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { clients: [], error: data?.error || 'Unable to load client accounts.' };
    }
    return { clients: Array.isArray(data.clients) ? data.clients : [] };
  } catch (err: any) {
    return { clients: [], error: err?.message || 'Network error loading client accounts.' };
  }
}

export async function createClientAccount(
  email: string,
  password: string
): Promise<{ success: boolean; client?: ClientAccountSummary; error?: string }> {
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/admin/clients', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        action: 'create',
        email: email.trim().toLowerCase(),
        password,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return { success: false, error: data?.error || 'Could not create client account.' };
    }
    return { success: true, client: data.client };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error creating client account.' };
  }
}

export async function resetClientTempPassword(
  email: string,
  password: string
): Promise<{ success: boolean; client?: ClientAccountSummary; error?: string }> {
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/admin/clients', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        action: 'reset_password',
        email: email.trim().toLowerCase(),
        password,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return { success: false, error: data?.error || 'Could not reset client password.' };
    }
    return { success: true, client: data.client };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error resetting password.' };
  }
}

export async function updateClientAccountEmail(
  oldEmail: string,
  newEmail: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/admin/clients', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        action: 'update_email',
        email: oldEmail.trim().toLowerCase(),
        newEmail: newEmail.trim().toLowerCase(),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return { success: false, error: data?.error || 'Could not update client login email.' };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error updating client email.' };
  }
}

export function buildClientLoginWhatsAppMessage(
  email: string,
  tempPassword: string,
  origin?: string
): string {
  const loginBase =
    origin ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://vcards.space');
  return [
    'Your VCARDS SPACE account is ready:',
    `Login link: ${loginBase}/login`,
    `Email: ${email.trim().toLowerCase()}`,
    `Temporary password: ${tempPassword}`,
    '',
    'For your security, you will be asked to set your own private password on your first sign-in.',
  ].join('\n');
}

