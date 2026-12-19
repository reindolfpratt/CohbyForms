"use client";

import { Check } from "lucide-react";
import { useState } from "react";

const USE_CASES = [
  { key: "A", label: "Product feedback survey" },
  { key: "B", label: "Lead capture & CRM intake" },
  { key: "C", label: "Customer onboarding pulse" },
  { key: "D", label: "Multi-language research" },
] as const;

const DESTINATIONS = ["Salesforce", "HubSpot", "Zoho CRM", "Google Sheets", "Slack"] as const;

export const HeroFormCard = () => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [useCase, setUseCase] = useState<string>("Product feedback survey");
  const [rating, setRating] = useState<number>(5);
  const [destination, setDestination] = useState<string>("Salesforce");
  const [email, setEmail] = useState<string>("");

  const progress = step === 4 ? 100 : (step / 3) * 100;

  return (
    <div className="w-full max-w-[440px] rounded-[20px] border border-white/40 bg-white/[0.95] p-6 text-[#141414] shadow-[0_24px_64px_rgba(20,20,20,0.22)] backdrop-blur-xl sm:p-7">
      {/* Top Progress & Step Indicator */}
      <div className="mb-5 flex items-center justify-between gap-4">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-black/[0.08]">
          <div
            className="h-full rounded-full bg-[#141414] transition-[width] duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="text-[11px] font-medium tabular-nums text-[#647084]">
          {step === 4 ? "Done" : `${step} of 3`}
        </span>
      </div>

      {step === 1 && (
        <div>
          <h2 className="font-serif text-[22px] font-normal leading-[1.25] tracking-[-0.015em] text-[#141414] sm:text-[24px]">
            What kind of form are you building?
          </h2>
          <p className="mt-1.5 text-xs text-[#647084]">Pick one to try a live CohbyForm flow.</p>

          <div className="mt-5 space-y-2">
            {USE_CASES.map((option) => {
              const selected = useCase === option.label;
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => {
                    setUseCase(option.label);
                    setStep(2);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] ${
                    selected
                      ? "border-[#141414] bg-[#f3f5fa] font-medium text-[#141414]"
                      : "border-black/[0.08] bg-white text-[#141414] hover:border-black/25 hover:bg-[#f7f8fb]"
                  }`}>
                  <span className="flex items-center gap-3">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md border border-black/[0.1] bg-[#f7f8fb] text-[11px] font-medium text-[#525b6e]">
                      {option.key}
                    </span>
                    <span>{option.label}</span>
                  </span>
                  {selected && <Check className="h-4 w-4 text-[#141414]" strokeWidth={2} />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {step === 2 && (
        <div>
          <h2 className="font-serif text-[22px] font-normal leading-[1.25] tracking-[-0.015em] text-[#141414] sm:text-[24px]">
            How smooth should filling a form feel?
          </h2>
          <p className="mt-1.5 text-xs text-[#647084]">Selected: {useCase}</p>

          <div className="mt-6 grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((score) => {
              const selected = rating === score;
              return (
                <button
                  key={score}
                  type="button"
                  onClick={() => {
                    setRating(score);
                    setStep(3);
                  }}
                  className={`flex h-12 cursor-pointer items-center justify-center rounded-xl border text-sm font-medium tabular-nums transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96] ${
                    selected
                      ? "border-[#141414] bg-[#141414] text-white"
                      : "border-black/[0.1] bg-[#f7f8fb] text-[#141414] hover:border-black/30 hover:bg-white"
                  }`}>
                  {score}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-[#647084]">
            <span>Standard</span>
            <span>Effortless</span>
          </div>

          <div className="mt-6 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="cursor-pointer text-xs font-medium text-[#647084] transition-colors hover:text-[#141414]">
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="cursor-pointer rounded-full bg-[#141414] px-5 py-2 text-xs font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#2a2b34] active:scale-[0.97]">
              Continue
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setStep(4);
          }}>
          <h2 className="font-serif text-[22px] font-normal leading-[1.25] tracking-[-0.015em] text-[#141414] sm:text-[24px]">
            Where should responses sync?
          </h2>
          <p className="mt-1.5 text-xs text-[#647084]">
            Choose a destination and optionally enter a work email.
          </p>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {DESTINATIONS.map((app) => {
              const selected = destination === app;
              return (
                <button
                  key={app}
                  type="button"
                  onClick={() => setDestination(app)}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.97] ${
                    selected
                      ? "border-[#141414] bg-[#141414] text-white"
                      : "border-black/[0.1] bg-[#f7f8fb] text-[#141414] hover:border-black/25"
                  }`}>
                  {app}
                </button>
              );
            })}
          </div>

          <div className="mt-4">
            <label htmlFor="hero-demo-email" className="block text-xs font-medium text-[#525b6e]">
              Work email (optional)
            </label>
            <input
              id="hero-demo-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="mt-1.5 h-10 w-full rounded-xl border border-black/[0.12] bg-[#f7f8fb] px-3.5 text-sm text-[#141414] transition-colors placeholder:text-[#647084] focus:border-[#141414] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#141414]/10"
            />
          </div>

          <div className="mt-5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="cursor-pointer text-xs font-medium text-[#647084] transition-colors hover:text-[#141414]">
              Back
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-full bg-[#141414] px-5 py-2.5 text-xs font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#2a2b34] active:scale-[0.97]">
              Submit response
            </button>
          </div>
        </form>
      )}

      {step === 4 && (
        <div className="py-3 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#141414] text-white">
            <Check className="h-5 w-5" strokeWidth={2} />
          </div>
          <h2 className="mt-4 font-serif text-2xl font-normal text-[#141414]">Response recorded</h2>
          <p className="mt-2 text-xs leading-relaxed text-[#525b6e]">
            {useCase} · Rated {rating}/5 · Mapped to {destination}
            {email ? ` · ${email}` : ""}
          </p>
          <button
            type="button"
            onClick={() => {
              setStep(1);
              setEmail("");
            }}
            className="mt-6 cursor-pointer rounded-full border border-black/[0.12] bg-[#f3f5fa] px-5 py-2 text-xs font-medium text-[#141414] transition-[background-color,transform] duration-150 hover:bg-[#e7ebf4] active:scale-[0.97]">
            Try again
          </button>
        </div>
      )}
    </div>
  );
};
