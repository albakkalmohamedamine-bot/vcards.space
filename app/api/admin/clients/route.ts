import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { checkRateLimit } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ClientAccountSummary {
  id: string;
  email: string;
  mustChangePassword: boolean;
  createdAt: string | null;
  lastSignInAt: string | null;
}

function getEnvConfig() {
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return { supabaseUrl, anonKey, serviceRoleKey };
}

async function verifyAdminRequest(req: NextRequest) {
  const { supabaseUrl, anonKey, serviceRoleKey } = getEnvConfig();

  if (!supabaseUrl || !anonKey) {
    return {
      ok: false as const,
      status: 503,
      error: 'Supabase URL or anon key is not configured.',
    };
  }

  if (!serviceRoleKey) {
    return {
      ok: false as const,
      status: 503,
      error:
        'Server setup required: add SUPABASE_SERVICE_ROLE_KEY in your environment variables to create and manage client accounts.',
    };
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  // 1. Check Authorization: Bearer <token> header first, then fall back to SSR cookies
  const authHeader = req.headers.get('authorization') || '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  let verifiedUserId: string | null = null;

  if (bearerToken) {
    const { data, error } = await adminClient.auth.getUser(bearerToken);
    if (!error && data?.user?.id) {
      verifiedUserId = data.user.id;
    }
  }

  if (!verifiedUserId) {
    const cookieClient = createServerClient(supabaseUrl, anonKey, {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll() {
          // Read-only in API authorization check
        },
      },
    });
    const { data, error } = await cookieClient.auth.getUser();
    if (!error && data?.user?.id) {
      verifiedUserId = data.user.id;
    }
  }

  if (!verifiedUserId) {
    return {
      ok: false as const,
      status: 401,
      error: 'Unauthorized: please sign in as an administrator.',
    };
  }

  // 2. Verify the authenticated user is strictly listed in admin_users
  const { data: adminRow, error: adminErr } = await adminClient
    .from('admin_users')
    .select('id')
    .eq('id', verifiedUserId)
    .maybeSingle();

  if (adminErr || !adminRow?.id) {
    return {
      ok: false as const,
      status: 403,
      error: 'Forbidden: administrator access is required.',
    };
  }

  return { ok: true as const, adminClient, adminUserId: verifiedUserId };
}

function getClientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown'
  );
}

export async function GET(req: NextRequest) {
  try {
    const rate = checkRateLimit(`admin_clients_get:${getClientIp(req)}`, {
      limit: 60,
      windowMs: 60000,
    });
    if (!rate.success) {
      return NextResponse.json(
        { error: 'Too many requests. Please slow down.' },
        { status: 429 }
      );
    }

    const auth = await verifyAdminRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { adminClient } = auth;

    const [{ data: adminRows }, { data: usersData, error: usersErr }] =
      await Promise.all([
        adminClient.from('admin_users').select('id, email'),
        adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      ]);

    if (usersErr) {
      console.error('Error listing auth users:', usersErr);
      return NextResponse.json(
        { error: 'Could not load client accounts.' },
        { status: 500 }
      );
    }

    const adminIds = new Set((adminRows || []).map((r: any) => r.id));
    const clients: ClientAccountSummary[] = (usersData?.users || [])
      .filter((u) => !adminIds.has(u.id) && Boolean(u.email))
      .map((u) => ({
        id: u.id,
        email: (u.email || '').trim().toLowerCase(),
        mustChangePassword: u.user_metadata?.must_change_password === true,
        createdAt: u.created_at || null,
        lastSignInAt: u.last_sign_in_at || null,
      }))
      .sort((a, b) => a.email.localeCompare(b.email));

    return NextResponse.json({ clients });
  } catch (err) {
    console.error('Admin clients GET error:', err);
    return NextResponse.json(
      { error: 'Internal server error.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const rate = checkRateLimit(`admin_clients_post:${getClientIp(req)}`, {
      limit: 30,
      windowMs: 60000,
    });
    if (!rate.success) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait a moment and try again.' },
        { status: 429 }
      );
    }

    const auth = await verifyAdminRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { adminClient } = auth;

    let body: any = null;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON request body.' },
        { status: 400 }
      );
    }

    const action = typeof body?.action === 'string' ? body.action.trim() : '';
    const rawEmail = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const rawNewEmail =
      typeof body?.newEmail === 'string' ? body.newEmail.trim().toLowerCase() : '';

    if (!['create', 'reset_password', 'update_email'].includes(action)) {
      return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
    }

    if (!rawEmail || !EMAIL_REGEX.test(rawEmail) || rawEmail.length > 150) {
      return NextResponse.json(
        { error: 'Please enter a valid client email address.' },
        { status: 400 }
      );
    }

    const [{ data: adminRows }, { data: usersData, error: listErr }] =
      await Promise.all([
        adminClient.from('admin_users').select('id, email'),
        adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      ]);

    if (listErr) {
      console.error('Error listing users:', listErr);
      return NextResponse.json(
        { error: 'Unable to verify existing accounts.' },
        { status: 500 }
      );
    }

    const adminIds = new Set((adminRows || []).map((r: any) => r.id));
    const adminEmails = new Set(
      (adminRows || [])
        .map((r: any) => (r.email || '').trim().toLowerCase())
        .filter(Boolean)
    );

    const existingUsers = usersData?.users || [];
    const targetUser = existingUsers.find(
      (u) => (u.email || '').trim().toLowerCase() === rawEmail
    );

    if (adminEmails.has(rawEmail) || (targetUser && adminIds.has(targetUser.id))) {
      return NextResponse.json(
        { error: 'This email belongs to an administrator account.' },
        { status: 400 }
      );
    }

    if (action === 'create') {
      if (password.length < 8 || password.length > 128) {
        return NextResponse.json(
          { error: 'Temporary password must be between 8 and 128 characters.' },
          { status: 400 }
        );
      }

      if (targetUser) {
        return NextResponse.json(
          {
            error:
              'An account with this email already exists. Select them from existing clients or reset their temporary password.',
          },
          { status: 409 }
        );
      }

      const { data: created, error: createErr } =
        await adminClient.auth.admin.createUser({
          email: rawEmail,
          password,
          email_confirm: true,
          user_metadata: {
            must_change_password: true,
            role: 'client',
          },
        });

      if (createErr || !created?.user) {
        console.error('Error creating client user:', createErr);
        return NextResponse.json(
          { error: createErr?.message || 'Failed to create client account.' },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        client: {
          id: created.user.id,
          email: rawEmail,
          mustChangePassword: true,
          createdAt: created.user.created_at || null,
          lastSignInAt: null,
        },
      });
    }

    if (action === 'reset_password') {
      if (password.length < 8 || password.length > 128) {
        return NextResponse.json(
          { error: 'Temporary password must be between 8 and 128 characters.' },
          { status: 400 }
        );
      }

      if (!targetUser) {
        // If card had an owner_email before auth accounts existed, create their login cleanly now
        const { data: created, error: createErr } =
          await adminClient.auth.admin.createUser({
            email: rawEmail,
            password,
            email_confirm: true,
            user_metadata: {
              must_change_password: true,
              role: 'client',
            },
          });

        if (createErr || !created?.user) {
          console.error('Error provisioning missing client account:', createErr);
          return NextResponse.json(
            { error: createErr?.message || 'Failed to set temporary password.' },
            { status: 400 }
          );
        }

        return NextResponse.json({
          success: true,
          createdAccount: true,
          client: {
            id: created.user.id,
            email: rawEmail,
            mustChangePassword: true,
            createdAt: created.user.created_at || null,
            lastSignInAt: null,
          },
        });
      }

      const { data: updated, error: updateErr } =
        await adminClient.auth.admin.updateUserById(targetUser.id, {
          password,
          email_confirm: true,
          user_metadata: {
            ...(targetUser.user_metadata || {}),
            must_change_password: true,
            role: 'client',
          },
        });

      if (updateErr || !updated?.user) {
        console.error('Error resetting client password:', updateErr);
        return NextResponse.json(
          { error: updateErr?.message || 'Failed to reset temporary password.' },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        createdAccount: false,
        client: {
          id: updated.user.id,
          email: rawEmail,
          mustChangePassword: true,
          createdAt: updated.user.created_at || null,
          lastSignInAt: updated.user.last_sign_in_at || null,
        },
      });
    }

    // action === 'update_email'
    if (
      rawNewEmail &&
      (!EMAIL_REGEX.test(rawNewEmail) || rawNewEmail.length > 150)
    ) {
      return NextResponse.json(
        { error: 'Please enter a valid new email address.' },
        { status: 400 }
      );
    }

    if (rawNewEmail && rawNewEmail === rawEmail) {
      return NextResponse.json(
        { error: 'New email must be different from the current email.' },
        { status: 400 }
      );
    }

    if (rawNewEmail && adminEmails.has(rawNewEmail)) {
      return NextResponse.json(
        { error: 'Cannot transfer client cards to an administrator email.' },
        { status: 400 }
      );
    }

    if (rawNewEmail && targetUser) {
      const conflictingUser = existingUsers.find(
        (u) =>
          u.id !== targetUser.id &&
          (u.email || '').trim().toLowerCase() === rawNewEmail
      );

      if (!conflictingUser) {
        const { error: updateEmailErr } =
          await adminClient.auth.admin.updateUserById(targetUser.id, {
            email: rawNewEmail,
            email_confirm: true,
          });

        if (updateEmailErr) {
          console.error('Error updating auth user email:', updateEmailErr);
          return NextResponse.json(
            { error: updateEmailErr.message || 'Failed to update client login email.' },
            { status: 400 }
          );
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Admin clients POST error:', err);
    return NextResponse.json(
      { error: 'Internal server error.' },
      { status: 500 }
    );
  }
}
