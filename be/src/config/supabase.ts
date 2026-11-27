import { createClient } from '@supabase/supabase-js';
import { ENV } from './env';

const fallbackUrl = ENV.SUPABASE_URL || 'https://wkmcbzgmbloishuxcntt.supabase.co';
const fallbackKey = ENV.SUPABASE_KEY || 'sb_publishable_cePa2olv3p4GgPLvREzE-w_2eTQEScq';

export const supabase = createClient(fallbackUrl, fallbackKey);
