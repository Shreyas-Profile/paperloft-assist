// Skills marketplace. Each skill is a per-user toggle: the user chooses
// which skills their assistant can call. Enabled state lives in Postgres
// (EnabledSkill table), keyed by (userEmail, skillId).
//
// Adding a skill: add an entry to SKILLS below AND to KNOWN_SKILLS in
// src/app/api/skills/[skillId]/toggle/route.ts (that check keeps the API
// from writing rows for skill ids the UI doesn't know about).

import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell/app-shell";
import { isAdmin } from "@/lib/admin";
import { listEnabledSkills } from "@/lib/enabled-skills";
import { SkillCard } from "./skill-card";
import { prisma } from "@/lib/db";
import { TelegramConnect } from "../settings/telegram-connect";
import { ByoSkillsPanel } from "./byo-skills-panel";
import { MAX_SKILLS_PER_USER } from "@/lib/user-skills";

type SkillEntry = {
  id: string;
  name: string;
  category: string;
  description: string;
  price: string;
  needs?: string;
  publisher?: string;
};

// telegram_mcp (Telegram bridge — BYO-bot MCP marketplace item) removed.
// Redundant now that /skills shows a first-class Telegram delivery card
// backed by @PaperloftAssistantBot at the top of this page.
// browser_agent (client-side Chrome via extension) removed. Replaced by
// always-on hosted browser_* tools backed by globalion/browser-mcp on
// Hetzner — same names, always available, no local machine needed.
const SKILLS: SkillEntry[] = [
  {
    id: "projectdoc_mcp",
    name: "ProjectDoc",
    category: "External MCP · Globalion",
    description:
      "Turn any project brief into a full docs pack in ~30 seconds: project plan (vision, success criteria, milestones, team, risks), user flows (personas + happy/unhappy paths), technical architecture (stack, data model, integrations, ASCII diagram), and a cost report (manual vs Nova+BuildOps in ₹). No account needed — powered by projectdoc.paperloft.uk.",
    price: "Free",
    needs: "Google sign-in",
    publisher: "Globalion (Shreyas)",
  },
  {
    id: "docs_mcp",
    name: "Docs (RAG)",
    category: "External MCP · Globalion",
    description:
      "Upload any Word/Excel/PDF/PowerPoint and query it back with page citations. Vision-model extraction handles scans, charts, and tables — nothing gets lost in plain-text stripping. On enable, we provision you a private tenant on docs.paperloft.uk — your docs are never visible to other paperloft users. First 100 pages free from Paperloft's platform pool; more available on request.",
    price: "100 pages free · overage from Paperloft pool",
    needs: "Google sign-in",
    publisher: "Globalion (Shreyas)",
  },
  {
    id: "video_render_mcp",
    name: "Video render",
    category: "External MCP · Globalion",
    description:
      "Turns a script into a Hyperplexed-style motion-graphics MP4. Free voice via Microsoft Edge Neural TTS, Remotion-powered animation, no watermark.",
    price: "Free (20/day)",
    needs: "Google sign-in",
    publisher: "Globalion (Pawan)",
  },
  {
    id: "reminders",
    name: "Reminders & Prescriptions",
    category: "Notifications · Telegram",
    description:
      "General reminders (meetings, birthdays, deadlines) plus medication schedules with Taken/Skip acks and prescription intake — snap a prescription photo or paste text and the assistant auto-schedules the meds and follow-up. Delivered via Telegram (@PaperloftAssistantBot). Fair-use cap: 200 active reminders per account, minimum recurrence 5 minutes (so the fleet doesn't blow up).",
    price: "Free · max 200 active",
    needs: "Telegram sign-in",
    publisher: "Globalion (Shreyas, forked from Pakki10/nova-reminders)",
  },
  {
    id: "email_mcp",
    name: "Email (Gmail)",
    category: "External MCP · Globalion",
    description:
      "Read, search, draft, send, and reply to Gmail from chat. One-off Google sign-in on email.paperloft.uk grants scope; from then on the assistant can triage your inbox and send on your behalf — always asking you to confirm before actually sending. On enable, we provision you a private tenant on email.paperloft.uk; your Gmail tokens live only on that server. First 100 emails free from Paperloft's platform pool.",
    price: "100 emails free · overage from Paperloft pool",
    needs: "Google sign-in on email.paperloft.uk",
    publisher: "Globalion (Shreyas)",
  },
  {
    id: "web_watcher",
    name: "Web watcher",
    category: "Notifications · Telegram",
    description:
      "Watch any webpage for changes and get a Telegram DM when something updates. Useful for job pages, exam results, UCAS updates, product restocks, pricing pages, competitor sites — anything you'd otherwise reload manually every day. Just tell the assistant 'watch example.com every 6 hours' in chat; the first poll establishes a baseline (no notification), then every change after that pings you. No external account needed.",
    price: "Free",
    needs: "Telegram sign-in (for notifications)",
    publisher: "Globalion (Shreyas)",
  },
];

export default async function SkillsPage() {
  const session = await auth();
  if (!session?.user?.email) redirect("/signin");
  const admin = isAdmin(session.user.email);
  const enabled = await listEnabledSkills(session.user.email);
  const telegramLink = await prisma.telegramLink
    .findUnique({ where: { userEmail: session.user.email } })
    .catch(() => null);
  const byoRows = await prisma.userSkill.findMany({
    where: { userEmail: session.user.email },
    orderBy: { addedAt: "desc" },
    select: {
      id: true,
      name: true,
      mcpUrl: true,
      enabled: true,
      addedAt: true,
      tools: true,
    },
  });
  const byoSkills = byoRows.map((r) => ({
    id: r.id,
    name: r.name,
    mcpUrl: r.mcpUrl,
    enabled: r.enabled,
    addedAt: r.addedAt.toISOString(),
    toolCount: Array.isArray(r.tools) ? r.tools.length : 0,
  }));

  return (
    <AppShell>
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-5xl mx-auto px-6 py-10">
          <div className="mb-10">
            <div className="text-xs uppercase tracking-widest text-accent font-semibold">
              Skills
            </div>
            <h1 className="text-3xl font-semibold tracking-tight mt-2">
              What Paperloft Assist can do.
            </h1>
            <p className="text-muted-foreground mt-3 max-w-2xl">
              Toggle a skill on and your assistant can call it. Off means it
              stays out of the agent's toolbelt entirely. Everything below is
              free during beta
              {admin ? " — and you're an admin, so it stays free" : ""}.
            </p>
          </div>

          <ByoSkillsPanel initial={byoSkills} max={MAX_SKILLS_PER_USER} />

          {/* Telegram — first-class connect card, not a toggle. Was on Settings; moved
              here because it's a capability, not an account preference. */}
          <section className="mb-6 p-5 rounded-xl border border-border bg-foreground/[0.02]">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <div className="text-[11px] uppercase tracking-widest text-accent font-semibold">
                  Delivery channel
                </div>
                <h2 className="text-lg font-semibold mt-1">Telegram</h2>
                <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
                  Chat with Paperloft on Telegram (@PaperloftAssistantBot) and receive
                  reminders / notifications there. One-time link — same account, both surfaces.
                </p>
              </div>
            </div>
            <TelegramConnect
              linkedUsername={telegramLink?.username ?? null}
              linkedFirstName={telegramLink?.firstName ?? null}
            />
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SKILLS.map((s) => (
              <SkillCard
                key={s.id}
                id={s.id}
                name={s.name}
                category={s.category}
                description={s.description}
                price={admin ? "Free (admin)" : s.price}
                needs={s.needs}
                publisher={s.publisher}
                initiallyEnabled={enabled.has(s.id)}
              />
            ))}
          </div>
        </div>
      </main>
    </AppShell>
  );
}
