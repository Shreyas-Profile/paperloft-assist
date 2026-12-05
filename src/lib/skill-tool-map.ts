// Which chat tools each marketplace-toggle skill provides.
//
// One entry per skill id shown on /skills. When a user toggles a skill on,
// the chat route filters the LLM's tool set to include only tools listed
// here for enabled skills.
//
// Adding a new skill: add its id to SKILL_TOOLS AND to KNOWN_SKILLS in
// src/app/api/skills/[skillId]/toggle/route.ts AND to SKILLS[] in
// src/app/skills/page.tsx.

export const SKILL_TOOLS: Record<string, string[]> = {
  // Hosted MCPs — remote-tool wiring hasn't shipped yet, so enabling these
  // records the toggle but doesn't add tools to the LLM's toolbelt.
  // video-render-mcp — Fireship-style motion-graphics videos from a
  // ScenePlan. Uses a shared paperloft-service key (VIDEO_RENDER_MCP_KEY)
  // rather than per-user provisioning (upstream has no /provision-user
  // endpoint yet). Jobs are tagged with metadata.userEmail for accounting.
  // ProjectDoc — turns a project brief into 4 Markdown artefacts (plan,
  // flows, architecture, cost report). Stateless upstream, no per-user
  // provisioning — same shared-endpoint pattern as cron-mcp.
  projectdoc_mcp: ["projectdoc_generate", "projectdoc_generate_one"],
  video_render_mcp: ["video_plan", "video_render", "video_status"],
  // Docs (docs-mcp) — vector RAG over any uploaded document. Toggling this
  // on provisions a sub-account on docs.paperloft.uk via /api/platform/provision-user
  // and stores the key in SkillConnection. Every tool call routes through
  // that per-user key so data stays isolated at the docs-mcp DB level.
  docs_mcp: [
    "docs_upload",
    "docs_list",
    "docs_get",
    "docs_search",
    "docs_delete",
    "docs_balance",
  ],
  // Email (email-mcp) — read + send Gmail on the user's behalf. Aggregator
  // pattern like docs: paperloft provisions a sub-account on
  // email.paperloft.uk and stores the key in SkillConnection. First-time users
  // must ALSO complete Google OAuth on email.paperloft.uk itself (grants
  // gmail.send + gmail.readonly to their sub-account). The provisioning
  // call handles the paperloft side; the OAuth handoff is one extra click.
  email_mcp: [
    "list_recent_emails",
    "search_emails",
    "get_email",
    "send_email",
    "reply_to_email",
    "mark_read",
  ],
  // Web-watcher skill — poll any URL on a schedule, DM the user on Telegram
  // when something changes (new heading, new link, body hash change).
  // Paperloft-native: no external MCP, data lives in the WebWatcher table,
  // polled by /api/web-watcher/poll on a hosted cron.
  web_watcher: ["web_watcher_add", "web_watcher_list", "web_watcher_remove"],
  // Nova-reminders skill — general/medication/appointment reminders plus
  // prescription intake (image/PDF/text).
  reminders: [
    "reminder_create",
    "reminder_list",
    "reminder_get",
    "reminder_update",
    "reminder_delete",
    "reminder_delete_many",
    "reminder_ack",
    "reminder_missed",
    "prescription_ingest",
    "prescription_confirm",
    "prescription_list",
    "prescription_star",
    "channel_prefs_get",
    "channel_prefs_update",
  ],
};

// Tools that are always on (not gated by any skill).
//
// Kept intentionally small — the assistant is positioned as a reminders-first
// personal assistant right now, so we do NOT put generic web-browsing or
// fetch tools on the toolbelt. The skill modules (`hosted-browser`,
// `hosted-tor`, `findOpportunitiesTool` / `fetch_url`) still exist and can
// be re-enabled here later without any code changes.
//
// - cron_*: hosted cron scheduling (cron-mcp).
export const ALWAYS_ON_TOOLS = [
  "cron_schedule",
  "cron_list",
  "cron_delete",
  "cron_pause",
  "cron_resume",
];

// Given the set of skill ids enabled for a user, return the flat set of
// chat tool names they should see.
export function toolsForEnabledSkills(enabledSkillIds: Set<string>): Set<string> {
  const names = new Set<string>(ALWAYS_ON_TOOLS);
  for (const skillId of enabledSkillIds) {
    for (const tool of SKILL_TOOLS[skillId] ?? []) {
      names.add(tool);
    }
  }
  return names;
}
