import { createClient } from '@supabase/supabase-js';

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  const demoWorkspace = process.env.DEMO_WORKSPACE_ID || 'mock-ws';
  const demoUser = process.env.DEMO_USER_ID || 'user-dev-demo';

  if (!url || !key) {
    console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_ANON_KEY) must be set in the environment.');
    process.exit(1);
  }

  const supabase = createClient(url, key as string, {
    auth: { persistSession: false }
  });

  try {
    console.log(`Looking up conversations for workspace '${demoWorkspace}'...`);
    const { data: convs, error: convErr } = await supabase.from('inbox_conversations').select('id').eq('workspace_id', demoWorkspace);
    if (convErr) throw convErr;
    const convIds: string[] = (convs || []).map((c: any) => c.id).filter(Boolean);

    if (convIds.length === 0) {
      console.log('No demo conversations found.');
    } else {
      console.log(`Deleting ${convIds.length} messages for demo conversations...`);
      const { error: delMsgErr } = await supabase.from('inbox_messages').delete().in('conversation_id', convIds);
      if (delMsgErr) throw delMsgErr;

      console.log('Deleting demo conversations...');
      const { error: delConvErr } = await supabase.from('inbox_conversations').delete().in('id', convIds);
      if (delConvErr) throw delConvErr;

      console.log('Deleted demo conversations and messages.');
    }

    // Also remove any messages created by demo user id (if present)
    console.log(`Deleting messages authored by demo user id '${demoUser}' (if any)...`);
    const { error: delByUserErr } = await supabase.from('inbox_messages').delete().eq('created_by', demoUser);
    if (delByUserErr) throw delByUserErr;

    console.log('Purge complete.');
  } catch (err) {
    console.error('Failed to purge demo data:', err);
    process.exitCode = 2;
  }
}

main();
