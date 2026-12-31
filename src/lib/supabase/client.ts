import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.',
  )
}

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    flowType: 'pkce',
    detectSessionInUrl: false,
  },
})

/**
 * R162: a throwaway client for the password reset screen, the only exception to the single client.
 * The session made by the emailed code stays in this instance's memory, so it never signs the app in.
 */
export function createRecoveryClient() {
  return createClient<Database>(supabaseUrl!, supabaseAnonKey!, {
    auth: {
      flowType: 'implicit',
      detectSessionInUrl: false,
      persistSession: false,
      autoRefreshToken: false,
      storageKey: 'gachanote-password-recovery',
    },
  })
}
