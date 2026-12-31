import { ROLE_DEFINITIONS } from '../../config/roles';
import { getSupabaseClient } from '../supabase/supabaseClient';
import { readLocal, removeLocal, writeLocal } from '../storage/localStorageAdapter';
import type { AuthSession, UserRole } from '../../types';

const SESSION_KEY = 'session';

export interface AuthorizedAccessPayload {
  workspaceId: string;
  accessCode: string;
}

export interface AuthResult {
  ok: boolean;
  session?: AuthSession;
  error?: string;
}

/**
 * Authentication adapter for Phase 1 (Foundation).
 *
 * IMPORTANT:
 * - No customer Email/Password accounts are introduced.
 * - No licensing system is invented in this phase.
 * - `requestAuthorizedAccess` is the clean extension point for future
 *   authorized Supabase backend validation (e.g. device/workspace validation).
 */
export function getStoredSession(): AuthSession | null {
  const session = readLocal<AuthSession | null>(SESSION_KEY, null);
  if (!session || !session.role || !(session.role in ROLE_DEFINITIONS)) {
    return null;
  }
  return session;
}

export function createDemoSession(role: UserRole, displayName?: string): AuthSession {
  const roleInfo = ROLE_DEFINITIONS[role];
  const session: AuthSession = {
    id: `demo-${role}`,
    displayName: displayName?.trim() || `${roleInfo.label} (Démo)`,
    role,
    workspaceName: 'Atelier Démo Casablanca',
    mode: 'demo',
    authenticatedAt: new Date().toISOString(),
  };
  writeLocal(SESSION_KEY, session);
  return session;
}

export function switchSessionRole(current: AuthSession, role: UserRole): AuthSession {
  const roleInfo = ROLE_DEFINITIONS[role];
  const updated: AuthSession = {
    ...current,
    role,
    displayName:
      current.mode === 'demo' ? `${roleInfo.label} (Démo)` : current.displayName,
  };
  writeLocal(SESSION_KEY, updated);
  return updated;
}

export async function requestAuthorizedAccess(
  payload: AuthorizedAccessPayload
): Promise<AuthResult> {
  const workspaceId = payload.workspaceId.trim();
  const accessCode = payload.accessCode.trim();

  if (!workspaceId || !accessCode) {
    return {
      ok: false,
      error: 'Veuillez renseigner votre identifiant d’espace et votre code d’accès.',
    };
  }

  const db = getSupabaseClient();
  if (!db) return { ok: false, error: 'Supabase n’est pas configuré. Utilisez le mode démonstration.' };
  const { data, error } = await db.auth.signInWithPassword({ email: workspaceId, password: accessCode });
  if (error || !data.user) return { ok: false, error: 'Connexion refusée : vérifiez l’email et le mot de passe.' };
  const session: AuthSession = {
    id: data.user.id, displayName: data.user.email ?? 'Administrateur', role: 'admin',
    workspaceName: 'FacturationPro', mode: 'authorized', authenticatedAt: new Date().toISOString(),
  };
  writeLocal(SESSION_KEY, session);
  return { ok: true, session };
}

export function clearSession(): void {
  removeLocal(SESSION_KEY);
  void getSupabaseClient()?.auth.signOut({ scope: 'local' });
}
