/**
 * Centralized environment variable parsing and validation.
 * IMPORTANT: Never reference service-role keys or secrets in frontend code.
 */
export interface AppEnv {
  appName: string;
  appVersion: string;
  environment: 'development' | 'staging' | 'production';
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
  isSupabaseConfigured: boolean;
  defaultCurrency: 'MAD';
  defaultLocale: 'fr-MA';
}

function readOptionalEnv(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

function readEnvironment(value: string | undefined): AppEnv['environment'] {
  if (value === 'production' || value === 'staging') {
    return value;
  }
  return 'development';
}

const supabaseUrl = readOptionalEnv(import.meta.env.VITE_SUPABASE_URL);
const supabaseAnonKey = readOptionalEnv(import.meta.env.VITE_SUPABASE_ANON_KEY);

export const env: AppEnv = {
  appName: readOptionalEnv(import.meta.env.VITE_APP_NAME) ?? 'FacturationPro',
  appVersion: readOptionalEnv(import.meta.env.VITE_APP_VERSION) ?? '0.1.0-fondation',
  environment: readEnvironment(import.meta.env.VITE_APP_ENV),
  supabaseUrl,
  supabaseAnonKey,
  isSupabaseConfigured: Boolean(supabaseUrl && supabaseAnonKey),
  defaultCurrency: 'MAD',
  defaultLocale: 'fr-MA',
};
