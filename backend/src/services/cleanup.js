const { createClient } = require('@supabase/supabase-js');

let supabase = null;

function initializeSupabase() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.warn('[Cleanup] Supabase credentials not found. Cleanup service disabled.');
    return false;
  }

  supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  return true;
}

async function cleanupInactiveConnections() {
  if (!supabase) {
    if (!initializeSupabase()) {
      return;
    }
  }

  try {
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { error, count } = await supabase
      .from('channel_connections')
      .delete()
      .lt('last_activity', thirtyMinutesAgo)
      .select('*', { count: 'exact', head: true });

    if (error) {
      console.error('[Cleanup] Failed to cleanup inactive connections:', error);
    } else {
      console.log(`[Cleanup] Removed ${count || 0} inactive channel connections`);
    }
  } catch (error) {
    console.error('[Cleanup] Error:', error);
  }
}

function startCleanupService(intervalMinutes = 5) {
  if (!initializeSupabase()) {
    return;
  }

  cleanupInactiveConnections();

  const interval = intervalMinutes * 60 * 1000;
  setInterval(cleanupInactiveConnections, interval);
  console.log(`[Cleanup] Service started (interval: ${intervalMinutes} minutes)`);
}

module.exports = {
  cleanupInactiveConnections,
  startCleanupService,
};
