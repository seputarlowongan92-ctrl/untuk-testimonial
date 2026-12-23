import { createClient } from '@supabase/supabase-js';

/**
 * Kredensial Proyek Supabase Anda (Cloud)
 */
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://mpzrqnfqueckiwhbobqh.supabase.co';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1wenJxbmZxdWVja2l3aGJvYnFoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgwMjIwNjYsImV4cCI6MjExMzU5ODA2Nn0.P7bmDamZaVY38YY1j3zALY_oNtXd1I6Sa0gUQarGMrY';

// Inisialisasi client Supabase
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
