import { createClient } from
'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://nqtutivfrvbwmyyrppzq.supabase.co';
const SUPABASE_KEY = 'sb_publishable_McxZCZSegWLAO9pxpCQ-kw_OEycP0Gt';

export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);
