"use client";

import { ArrowUpRight, Check, Globe, Layers, ShieldCheck, Sparkles, Workflow } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

const AI_PRESETS = [
  {
    id: "nps",
    label: "Post-onboarding NPS",
    prompt: "Build a 3-step onboarding pulse with a follow-up for detractors",
    questions: [
      { kind: "NPS 0–10", text: "How smoothly did your workspace setup go?" },
      { kind: "Conditional jump", text: "If score ≤ 6 → Ask what slowed the team down" },
      { kind: "Follow-up", text: "Send Slack alert + automated thank-you email" },
    ],
  },
  {
    id: "lead",
    label: "Enterprise lead intake",
    prompt: "Qualify inbound enterprise leads and sync directly to Salesforce",
    questions: [
      { kind: "Single select", text: "What team size are you rolling out across?" },
      { kind: "Hidden fields", text: "Capture utm_campaign, referrer, and region silently" },
      { kind: "CRM sync", text: "Create Lead in Salesforce + route to account owner" },
    ],
  },
  {
    id: "research",
    label: "Global user research",
    prompt: "Collect multi-language product feedback with save and resume",
    questions: [
      { kind: "Auto-locale", text: "Serve in English, Spanish, French, or Arabic automatically" },
      { kind: "Safe hide", text: "Retire seasonal questions without losing historical data" },
      { kind: "Export", text: "Clean Excel & CSV exports with your own brand IDs" },
    ],
  },
] as const;

const INTEGRATIONS = [
  {
    name: "Salesforce",
    category: "CRM",
    object: "Lead / Contact",
    mappings: [
      { source: "Work email", target: "Email" },
      { source: "Company size", target: "NumberOfEmployees" },
      { source: "Onboarding score", target: "NPS_Score__c" },
    ],
  },
  {
    name: "HubSpot",
    category: "CRM",
    object: "Contact / Deal",
    mappings: [
      { source: "Work email", target: "email" },
      { source: "Role", target: "jobtitle" },
      { source: "Use case", target: "lifecyclestage" },
    ],
  },
  {
    name: "Zoho CRM",
    category: "CRM",
    object: "Leads",
    mappings: [
      { source: "Full name", target: "Last_Name" },
      { source: "Work email", target: "Email" },
      { source: "Priority", target: "Rating" },
    ],
  },
  {
    name: "Google Sheets",
    category: "Spreadsheet",
    object: "Append Row",
    mappings: [
      { source: "Submitted at", target: "Column A" },
      { source: "Response summary", target: "Column B" },
      { source: "UTM source", target: "Column C" },
    ],
  },
] as const;

export const Features = () => {
  const [selectedChoice, setSelectedChoice] = useState<string>("Product onboarding");
  const [selectedPreset, setSelectedPreset] = useState<string>("nps");
  const [selectedIntegration, setSelectedIntegration] = useState<string>("Salesforce");

  const activePreset = AI_PRESETS.find((p) => p.id === selectedPreset) ?? AI_PRESETS[0];
  const activeIntegration = INTEGRATIONS.find((i) => i.name === selectedIntegration) ?? INTEGRATIONS[0];

  const followUpReply: Record<string, string> = {
    "Product onboarding":
      "Got it. Jumping to the 2-question activation check and tagging this response for Product.",
    "Enterprise sales": "Routing straight to your Salesforce Lead mapping with UTM attribution attached.",
    "Customer research": "Enabling save-and-resume and auto-detecting respondent language from the browser.",
  };

  return (
    <div id="features" className="bg-[#141414] text-white">
      {/* 1. Split Feature — Conversational Logic on Twilight Atmospheric Frame */}
      <section id="interactive-demo" className="mx-auto max-w-[1352px] px-6 py-20 sm:px-10 lg:py-28">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <h2 className="font-serif text-[clamp(2.25rem,4vw,3.35rem)] font-normal leading-[1.12] tracking-[-0.02em] text-white [text-wrap:balance]">
              Make every form feel like a conversation
            </h2>
            <p className="mt-6 max-w-[46ch] text-[17px] leading-[1.5] text-[#b1bcd2]">
              Skip irrelevant questions with real-time branching logic, pass hidden UTM parameters silently,
              and let respondents pause and resume whenever they need.
            </p>
            <p className="mt-4 max-w-[46ch] text-[16px] leading-[1.5] text-[#7b8499]">
              Embed inside your app, share via link, or trigger contextually when users finish a key workflow.
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="relative overflow-hidden rounded-[20px] border border-white/[0.12] p-6 sm:p-10">
              <Image
                src="/images/hark/sky-twilight.jpg"
                alt=""
                fill
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-br from-[#14192b]/35 to-[#141414]/45"
              />

              {/* Interactive Conversational Thread Preview (Hark-style dark translucent bubbles) */}
              <div className="relative z-10 mx-auto flex max-w-[540px] flex-col gap-3.5">
                <div className="self-end rounded-2xl bg-[#344061]/90 px-4 py-3 text-sm text-white/95 backdrop-blur-md">
                  What are you collecting feedback for today?
                </div>

                {/* Clickable Respondent Choices */}
                <div className="flex flex-wrap gap-2 self-start">
                  {Object.keys(followUpReply).map((choice) => {
                    const active = selectedChoice === choice;
                    return (
                      <button
                        key={choice}
                        type="button"
                        onClick={() => setSelectedChoice(choice)}
                        className={`cursor-pointer rounded-full px-4 py-2 text-xs font-medium transition-[background-color,color,border-color,transform] duration-200 active:scale-[0.97] ${
                          active
                            ? "border border-white bg-white text-[#141414]"
                            : "border border-white/15 bg-[#1e2230]/85 text-white/90 backdrop-blur-md hover:border-white/40 hover:bg-[#2a2f42]"
                        }`}>
                        {choice}
                      </button>
                    );
                  })}
                </div>

                <div className="max-w-[88%] self-start rounded-2xl border border-white/[0.08] bg-[#1e2230]/90 px-4 py-3.5 text-sm leading-relaxed text-white/90 backdrop-blur-md">
                  {followUpReply[selectedChoice]}
                </div>

                <div className="self-end rounded-2xl bg-[#344061]/85 px-4 py-3 text-sm text-white/90 backdrop-blur-md">
                  Can I retire a question next quarter without losing old answers?
                </div>

                <div className="max-w-[88%] self-start rounded-2xl border border-white/[0.08] bg-[#1e2230]/90 px-4 py-3.5 text-sm leading-relaxed text-white/90 backdrop-blur-md">
                  Yes. Toggle <span className="font-medium text-white">Hide question</span> to stop showing it
                  to new visitors while keeping every historical record intact.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Split Feature (Media First) — AI Form Builder on Sunset Peach Frame */}
      <section className="mx-auto max-w-[1352px] px-6 py-20 sm:px-10 lg:py-28">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="order-2 lg:order-1 lg:col-span-7">
            <div className="relative overflow-hidden rounded-[20px] border border-white/[0.12] p-6 sm:p-10">
              <Image
                src="/images/hark/sky-peach.jpg"
                alt=""
                fill
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-black/10"
              />

              {/* Crisp Floating Light Action Sheet inside Peach Sky (Hark Tap-Off Motif) */}
              <div className="relative z-10 mx-auto max-w-[520px] space-y-3">
                {/* Interactive Preset Selector Pills */}
                <div className="flex flex-wrap gap-2">
                  {AI_PRESETS.map((preset) => {
                    const active = preset.id === activePreset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setSelectedPreset(preset.id)}
                        className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-[background-color,color,transform] duration-200 active:scale-[0.97] ${
                          active
                            ? "bg-[#141414] text-white"
                            : "bg-white/85 text-[#141414] backdrop-blur-md hover:bg-white"
                        }`}>
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {/* Prompt Bar */}
                <div className="flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3.5 text-[#141414] shadow-sm backdrop-blur-md">
                  <Sparkles className="h-4 w-4 shrink-0 text-[#2e4fff]" strokeWidth={1.75} />
                  <p className="text-sm font-medium leading-snug">{activePreset.prompt}</p>
                </div>

                {/* Generated Schema Rows */}
                <div className="space-y-2">
                  {activePreset.questions.map((item) => (
                    <div
                      key={item.text}
                      className="flex items-center justify-between gap-4 rounded-2xl bg-white/[0.92] px-4 py-3 text-[#141414] shadow-sm backdrop-blur-md">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-[#5f687a]">{item.kind}</p>
                        <p className="truncate text-sm font-medium text-[#141414]">{item.text}</p>
                      </div>
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f3f5fa] text-[#141414]">
                        <Check className="h-3.5 w-3.5" strokeWidth={2} />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="order-1 lg:order-2 lg:col-span-5">
            <h2 className="font-serif text-[clamp(2.25rem,4vw,3.35rem)] font-normal leading-[1.12] tracking-[-0.02em] text-white [text-wrap:balance]">
              Describe what you need. Ship in seconds.
            </h2>
            <p className="mt-6 max-w-[46ch] text-[17px] leading-[1.5] text-[#b1bcd2]">
              Bring your own OpenAI, Anthropic, or Google API key to generate complete multi-step surveys,
              branching rules, and follow-up emails from plain language.
            </p>
            <p className="mt-4 max-w-[46ch] text-[16px] leading-[1.5] text-[#7b8499]">
              Every generated question stays fully editable in the visual studio, with no black boxes and no
              vendor lock-in.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Rhythm-Breaking Full-Width Band — Connected CRM & Workflow Integrations */}
      <section id="integrations" className="mx-auto max-w-[1352px] px-6 py-20 sm:px-10 lg:py-24">
        <div className="rounded-[20px] border border-white/[0.08] bg-[#1e1f24] p-7 sm:p-12">
          <div className="max-w-[60ch]">
            <h2 className="font-serif text-[clamp(2.1rem,3.6vw,3rem)] font-normal leading-[1.14] tracking-[-0.02em] text-white [text-wrap:balance]">
              Synced to your CRM without brittle glue code
            </h2>
            <p className="mt-4 text-[17px] leading-[1.5] text-[#b1bcd2]">
              Connect Salesforce, HubSpot, Zoho CRM, Google Sheets, Slack, and Notion with visual field
              mapping, automatic retries, and full delivery logs.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Selector List */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:col-span-5 lg:grid-cols-1">
              {INTEGRATIONS.map((integration) => {
                const active = integration.name === activeIntegration.name;
                return (
                  <button
                    key={integration.name}
                    type="button"
                    onClick={() => setSelectedIntegration(integration.name)}
                    className={`flex cursor-pointer items-center justify-between rounded-2xl border px-5 py-4 text-left transition-[background-color,border-color,transform] duration-200 active:scale-[0.98] ${
                      active
                        ? "border-white/20 bg-[#141414] text-white"
                        : "border-white/[0.06] bg-transparent text-[#b1bcd2] hover:border-white/[0.14] hover:text-white"
                    }`}>
                    <div>
                      <p className="text-[15px] font-medium text-white">{integration.name}</p>
                      <p className="mt-0.5 text-xs text-[#7b8499]">{integration.object}</p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                        active ? "bg-white text-[#141414]" : "bg-white/[0.06] text-[#b1bcd2]"
                      }`}>
                      {integration.category}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Right Recessed Live Field Mapping Inspector */}
            <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#141414] p-6 sm:p-8 lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                  <div className="flex items-center gap-2.5">
                    <Workflow className="h-4 w-4 text-[#a6b4fa]" strokeWidth={1.75} />
                    <span className="text-sm font-medium text-white">
                      {activeIntegration.name} · {activeIntegration.object}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1 text-xs text-[#b1bcd2]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Idempotent delivery
                  </span>
                </div>

                <div className="mt-5 space-y-3">
                  {activeIntegration.mappings.map((row) => (
                    <div
                      key={row.source}
                      className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl border border-white/[0.06] bg-[#1e1f24]/70 px-4 py-3 text-sm">
                      <span className="truncate text-[#b1bcd2]">{row.source}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#7b8499]" />
                      <span className="truncate text-right font-mono text-xs text-white">{row.target}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4 text-xs text-[#7b8499]">
                <span>Signed OAuth state · One-click retry on failed deliveries</span>
                <Link
                  href="/auth/signup"
                  className="font-medium text-white transition-colors hover:text-[#a6b4fa]">
                  Connect your stack →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Split Feature — Live Analytics & Custom Workspace Panels on Daylight Sky */}
      <section className="mx-auto max-w-[1352px] px-6 py-20 sm:px-10 lg:py-28">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <h2 className="font-serif text-[clamp(2.25rem,4vw,3.35rem)] font-normal leading-[1.12] tracking-[-0.02em] text-white [text-wrap:balance]">
              Built for teams who own their data
            </h2>
            <p className="mt-6 max-w-[46ch] text-[17px] leading-[1.5] text-[#b1bcd2]">
              Watch completions update in real time, review clean rebranded Excel and CSV exports, and serve
              global audiences automatically in their native language.
            </p>
            <p className="mt-4 max-w-[46ch] text-[16px] leading-[1.5] text-[#7b8499]">
              Zero-egress file uploads via Cloudflare R2 and serverless PostgreSQL keep performance fast and
              costs predictable as you scale.
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="relative overflow-hidden rounded-[20px] border border-white/[0.12] bg-[#5a8bc2] p-5 sm:p-8">
              <Image
                src="/images/hark/sky-twilight.jpg"
                alt=""
                fill
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="object-cover opacity-55 brightness-[1.55] contrast-[0.9] saturate-[1.1]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-[#497fbe]/55 via-[#8db6df]/45 to-[#dbe6f2]/75"
              />

              {/* Hark-style 2×2 Light Frosted Dashboard Bento Panels */}
              <div className="relative z-10 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {/* Panel 1: Completion Pulse */}
                <div className="rounded-2xl bg-white/[0.92] p-5 text-[#141414] shadow-sm backdrop-blur-md">
                  <div className="flex items-center gap-2 text-xs text-[#647084]">
                    <Layers className="h-3.5 w-3.5 text-[#2e4fff]" />
                    <span>Q4 Onboarding Survey</span>
                  </div>
                  <p className="mt-3 text-xs text-[#647084]">Completion rate</p>
                  <p className="mt-1 font-sans text-3xl font-medium tabular-nums tracking-tight text-[#141414]">
                    94.2%
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-black/[0.06] pt-3 text-xs">
                    <div>
                      <span className="text-[#647084]">Responses</span>
                      <p className="mt-0.5 font-medium tabular-nums text-[#141414]">4,812</p>
                    </div>
                    <div>
                      <span className="text-[#647084]">Median time</span>
                      <p className="mt-0.5 font-medium tabular-nums text-[#141414]">48 sec</p>
                    </div>
                  </div>
                </div>

                {/* Panel 2: Weekly Volume Bars */}
                <div className="rounded-2xl bg-white/[0.92] p-5 text-[#141414] shadow-sm backdrop-blur-md">
                  <p className="text-xs font-medium text-[#647084]">Response velocity · 7d</p>
                  <p className="mt-1.5 text-xs text-[#4b5563]">
                    Steady conversion across link and in-app triggers.
                  </p>
                  <div className="mt-5 flex h-20 items-end justify-between gap-2 px-1">
                    {[38, 54, 46, 72, 66, 88, 94].map((height, idx) => (
                      <div key={idx} className="flex h-full flex-1 flex-col items-center justify-end">
                        <div
                          className={`w-full rounded-full ${idx === 6 ? "bg-[#141414]" : "bg-[#141414]/15"}`}
                          style={{ height: `${height}%` }}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex justify-between text-[10px] text-[#647084]">
                    <span>Mon</span>
                    <span>Wed</span>
                    <span>Fri</span>
                    <span>Sun</span>
                  </div>
                </div>

                {/* Panel 3: Multi-Language Coverage */}
                <div className="rounded-2xl bg-white/[0.92] p-5 text-[#141414] shadow-sm backdrop-blur-md">
                  <div className="flex items-center gap-2 text-xs text-[#647084]">
                    <Globe className="h-3.5 w-3.5 text-[#141414]" />
                    <span>Auto-translated locales</span>
                  </div>
                  <div className="mt-4 space-y-2.5">
                    {[
                      { lang: "English (US)", pct: "62%" },
                      { lang: "Español", pct: "21%" },
                      { lang: "Français", pct: "17%" },
                    ].map((row) => (
                      <div key={row.lang}>
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-[#141414]">{row.lang}</span>
                          <span className="tabular-nums text-[#647084]">{row.pct}</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06]">
                          <div className="h-full rounded-full bg-[#141414]" style={{ width: row.pct }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Panel 4: Delivery & Security Status */}
                <div className="rounded-2xl bg-white/[0.92] p-5 text-[#141414] shadow-sm backdrop-blur-md">
                  <div className="flex items-center justify-between text-xs text-[#647084]">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#141414]" />
                      Workspace health
                    </span>
                    <span className="font-medium text-emerald-700">Operational</span>
                  </div>
                  <div className="mt-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between rounded-xl bg-[#f3f5fa] px-3 py-2">
                      <span className="font-medium text-[#141414]">Salesforce sync</span>
                      <span className="text-[#525b6e]">24ms</span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-[#f3f5fa] px-3 py-2">
                      <span className="font-medium text-[#141414]">Cloudflare R2 proxy</span>
                      <span className="text-[#525b6e]">0 egress</span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-[#f3f5fa] px-3 py-2">
                      <span className="font-medium text-[#141414]">Multi-tenant isolation</span>
                      <span className="text-[#525b6e]">Verified</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
