import { useState } from "react";
import { Loader2, Save } from "lucide-react";
import { saveClientAnswers } from "@/features/client-portal/services/portal";

export default function PortalQuestions({ token, questions, onSaved }) {
  const [answers, setAnswers] = useState(() =>
    Object.fromEntries(questions.map((entry) => [entry.question, entry.answer || ""])),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedAt, setSavedAt] = useState("");

  const dirty = questions.some((entry) => (answers[entry.question] || "") !== (entry.answer || ""));

  const save = async () => {
    setError("");
    setBusy(true);
    try {
      const result = await saveClientAnswers({
        data: {
          token,
          answers: questions.map((entry) => ({
            question: entry.question,
            answer: answers[entry.question] || "",
          })),
        },
      });
      if (!result?.ok) {
        setError(result?.message || "Your answers could not be saved.");
        return;
      }
      setSavedAt(
        new Date().toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
      onSaved(result.portal);
    } catch {
      setError("Your answers could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="surface p-5 sm:p-6">
      <h2 className="font-heading text-[15px] font-semibold text-ink">A few questions</h2>
      <p className="mt-1 text-[12px] text-muted-foreground">
        Your consultant needs these answers to prepare your case. Save them as you go — you can come back to
        this link.
      </p>

      <div className="mt-4 space-y-4">
        {questions.map((entry) => (
          <label key={entry.question} className="block">
            <span className="text-[12.5px] font-medium text-ink">{entry.question}</span>
            <textarea
              value={answers[entry.question] || ""}
              onChange={(event) =>
                setAnswers((current) => ({
                  ...current,
                  [entry.question]: event.target.value,
                }))
              }
              rows={2}
              maxLength={2000}
              className="mt-1.5 w-full resize-y rounded-lg border border-input bg-white px-3 py-2 text-[13px] text-ink shadow-sm focus:border-brand/50 focus:outline-none focus:ring-2 focus:ring-brand/20"
              placeholder="Type your answer"
            />
          </label>
        ))}
      </div>

      {error && (
        <p className="mt-3 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11.5px] text-rose-700">{error}</p>
      )}
      {savedAt && !error && (
        <p className="mt-3 text-[11.5px] text-emerald-700">Answers saved at {savedAt}.</p>
      )}

      <button
        type="button"
        disabled={busy || !dirty}
        onClick={save}
        className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-[12.5px] font-medium text-white transition hover:bg-brand-strong disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
        {busy ? "Saving…" : "Save answers"}
      </button>
    </section>
  );
}
