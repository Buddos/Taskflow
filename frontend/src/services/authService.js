import { apiRequest } from './api.js';
import { getSupabaseClient } from './supabaseClient.js';

function throwOnSupabaseError(error) {
  if (error) {
    const requestError = new Error(error.message);
    requestError.code = error.code;
    requestError.status = error.status;
    throw requestError;
  }
}

async function establishBackendSession(session) {
  try {
    return await apiRequest('/auth/supabase/session/', {
      method: 'POST',
      body: { access_token: session.access_token },
    });
  } catch (error) {
    if (error.status === 401) {
      await getSupabaseClient().auth.signOut();
    }
    throw error;
  }
}

export const authService = {
  async register(details) {
    const { data, error } = await getSupabaseClient().auth.signUp({
      email: details.email,
      password: details.password,
      options: {
        data: { full_name: details.name },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    throwOnSupabaseError(error);
    if (!data.session) return { requiresEmailConfirmation: true };
    return establishBackendSession(data.session);
  },

  async login(credentials) {
    const client = getSupabaseClient();
    let result = await client.auth.signInWithPassword(credentials);
    if (result.error?.code === 'invalid_credentials') {
      try {
        await apiRequest('/auth/supabase/bootstrap-staff/', {
          method: 'POST',
          body: credentials,
        });
      } catch (bootstrapError) {
        if (bootstrapError.status === 401) throwOnSupabaseError(result.error);
        throw bootstrapError;
      }
      result = await client.auth.signInWithPassword(credentials);
    }
    throwOnSupabaseError(result.error);
    const { data } = result;
    if (!data.session) throw new Error('Supabase did not return an authenticated session.');
    return establishBackendSession(data.session);
  },

  async logout() {
    const { error } = await getSupabaseClient().auth.signOut();
    throwOnSupabaseError(error);
    return apiRequest('/auth/logout/', { method: 'POST' });
  },

  async currentUser() {
    const { data, error } = await getSupabaseClient().auth.getSession();
    throwOnSupabaseError(error);
    if (data.session) return establishBackendSession(data.session);

    try {
      await apiRequest('/auth/logout/', { method: 'POST' });
    } catch (logoutError) {
      if (logoutError.status !== 401) throw logoutError;
    }
    const errorWithoutSession = new Error('Please sign in.');
    errorWithoutSession.status = 401;
    throw errorWithoutSession;
  },

  requestPasswordReset: (email) => apiRequest('/auth/password-reset/', {
    method: 'POST',
    body: { email },
  }),

  async updatePassword(password) {
    const client = getSupabaseClient();
    const { error } = await client.auth.updateUser({ password });
    throwOnSupabaseError(error);
    const { data, error: sessionError } = await client.auth.getSession();
    throwOnSupabaseError(sessionError);
    if (!data.session) throw new Error('Your recovery link has expired. Request a new one.');
    return establishBackendSession(data.session);
  },
};