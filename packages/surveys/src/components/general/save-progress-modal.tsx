import { JSX } from "preact";
import { useState } from "preact/hooks";
import { useTranslation } from "react-i18next";

export type TPrepareSaveResult =
  | { ok: true; responseId: string; blockId?: string }
  | { ok: false; reason: "preview" | "empty" | "failed" };

interface SaveProgressModalProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  surveyId: string;
  /** Stores the answers entered so far and tells which response they belong to */
  prepareSave: () => Promise<TPrepareSaveResult>;
  saveProgressApiUrl: string;
}

interface SaveProgressResponse {
  success: boolean;
  resumeLink?: string;
  emailSent?: boolean;
  message?: string;
}

export const SaveProgressModal = ({
  open,
  setOpen,
  surveyId,
  prepareSave,
  saveProgressApiUrl,
}: SaveProgressModalProps) => {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [resumeLink, setResumeLink] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const handleSave = async (e: JSX.TargetedEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const prepared = await prepareSave();

      if (!prepared.ok) {
        const messages = {
          preview: t("save_progress.not_available_in_preview"),
          empty: t("save_progress.no_progress_to_save"),
          failed: t("save_progress.error_occurred"),
        };
        setError(messages[prepared.reason]);
        return;
      }

      const res = await fetch(saveProgressApiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          surveyId,
          responseId: prepared.responseId,
          blockId: prepared.blockId,
          email,
        }),
      });

      if (res.status === 429) {
        setError(t("save_progress.too_many_attempts"));
        return;
      }

      if (!res.ok) {
        throw new Error("Failed to save progress");
      }

      const data: SaveProgressResponse = await res.json();
      setSuccess(true);
      setResumeLink(data.resumeLink || null);
      setEmailSent(data.emailSent || false);
    } catch {
      setError(t("save_progress.error_occurred"));
    } finally {
      setLoading(false);
    }
  };

  const handleCopyLink = async () => {
    if (resumeLink) {
      try {
        await navigator.clipboard.writeText(resumeLink);
        setLinkCopied(true);
        setTimeout(() => setLinkCopied(false), 2000);
      } catch {
        // Fallback for older browsers
        const textArea = document.createElement("textarea");
        textArea.value = resumeLink;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
        setLinkCopied(true);
        setTimeout(() => setLinkCopied(false), 2000);
      }
    }
  };

  // Answers may change after saving, so opening the dialog again always starts a new save
  const handleClose = () => {
    setOpen(false);
    setSuccess(false);
    setError("");
    setResumeLink(null);
    setEmailSent(false);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1001] flex items-center justify-center bg-black/50 p-4 transition-opacity"
      onClick={() => handleClose()}
      aria-modal="true"
      aria-label={t("save_progress.save_and_continue_later")}
      role="dialog">
      <div
        className="bg-survey-bg relative w-full max-w-md rounded-lg shadow-xl ring-1 ring-slate-900/5 transition-all"
        onClick={(e) => e.stopPropagation()}>
        <div className="p-6">
          <div className="mb-4">
            <h2 className="text-heading text-xl font-bold">{t("save_progress.save_and_continue_later")}</h2>
            {!success && (
              <p className="text-subheading mt-2 text-sm">{t("save_progress.enter_email_to_resume")}</p>
            )}
          </div>

          {success ? (
            <div className="text-center">
              <div className="mb-4 flex justify-center">
                <svg
                  className="h-12 w-12 text-emerald-500"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <p className="text-heading mb-4 font-medium">
                {emailSent ? t("save_progress.link_sent") : t("save_progress.progress_saved")}
              </p>

              {/* Show resume link if email wasn't sent */}
              {!emailSent && resumeLink && (
                <div className="mb-4 rounded-lg bg-slate-100 p-3 text-left">
                  <p className="text-subheading mb-2 text-xs">{t("save_progress.copy_link_to_resume")}</p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={resumeLink}
                      className="min-w-0 flex-1 truncate rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="shrink-0 rounded bg-slate-900 px-3 py-1 text-xs font-medium text-white hover:bg-slate-800">
                      {linkCopied ? t("save_progress.copied") : t("save_progress.copy")}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                className="bg-brand text-on-brand focus:ring-focus focus:outline-hidden w-full rounded-md px-4 py-2 font-medium hover:opacity-90 focus:ring-2 focus:ring-offset-2"
                onClick={() => handleClose()}>
                {t("save_progress.close")}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSave}>
              <div className="space-y-4">
                <div>
                  <label htmlFor="save-progress-email" className="text-heading block text-sm font-medium">
                    {t("save_progress.email_address")}
                  </label>
                  <input
                    id="save-progress-email"
                    type="email"
                    placeholder="name@example.com"
                    required
                    value={email}
                    onInput={(e) => setEmail(e.currentTarget.value)}
                    className="border-border bg-input-bg text-heading placeholder:text-placeholder focus:border-brand focus:ring-brand shadow-xs mt-1 block w-full rounded-md sm:text-sm"
                  />
                </div>

                {error && <p className="text-sm text-red-500">{error}</p>}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    className="text-heading hover:bg-input-bg focus:ring-focus focus:outline-hidden rounded-md px-4 py-2 text-sm font-medium focus:ring-2 focus:ring-offset-2"
                    onClick={() => handleClose()}>
                    {t("save_progress.cancel")}
                  </button>
                  <button
                    type="submit"
                    className="bg-brand text-on-brand focus:ring-focus focus:outline-hidden rounded-md px-4 py-2 text-sm font-medium hover:opacity-90 focus:ring-2 focus:ring-offset-2 disabled:opacity-50"
                    disabled={loading}>
                    {loading ? t("save_progress.sending") : t("save_progress.send_link")}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
