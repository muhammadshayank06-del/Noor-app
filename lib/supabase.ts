import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// The demo dashboard works without credentials. Add both values to .env.local
// when you are ready to connect the live Supabase project.
export const supabase = url && anonKey ? createClient(url, anonKey) : null;
