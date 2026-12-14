import { useNavigate } from "@tanstack/react-router";
import { ClipboardPaste, Code, Github, Minus, Plus, Sparkles, Loader2, Gamepad2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { NeuButton, NeuCard, NeuInput, NeuTabs } from "@/components/neu";
import { DIFFICULTIES, LANGUAGES, type Difficulty } from "@/data/samples";
import { api, isValidRepoUrl } from "@/services/api";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Reveal } from "./Reveal";
import Prism from "prismjs";
import "prismjs/components/prism-python";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-typescript";
import "prismjs/components/prism-java";
import "prismjs/components/prism-go";
import "prismjs/components/prism-rust";
import { JumpingGame } from "./JumpingGame";

type Source = "github" | "code";

const PRISM_LANGUAGE_MAP: Record<string, string> = {
  JavaScript: "javascript",
  TypeScript: "typescript",
  Python: "python",
  Go: "go",
  Java: "java",
  Rust: "rust",
};

export function QuizInput() {
  const navigate = useNavigate();
  const [source, setSource] = useState<Source>("github");
  const [url, setUrl] = useState("");
  const [touched, setTouched] = useState(false);
  const [code, setCode] = useState("");
  const [language, setLanguage] = useState<string>(LANGUAGES[0]);
  const [difficulty, setDifficulty] = useState<Difficulty>("Mixed");
  const [count, setCount] = useState(10);
  const [loading, setLoading] = useState(false);
  const [showGame, setShowGame] = useState(false);

  const editorRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);
  const [highlighted, setHighlighted] = useState<string>("");

  useEffect(() => {
    const prLang = PRISM_LANGUAGE_MAP[language] || "markup";
    let html = Prism.highlight(code, Prism.languages[prLang], prLang);
    if (!Prism.languages[prLang]) {
      html = code.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }
    setHighlighted(html);
  }, [code, language]);

  const syncScroll = useCallback(() => {
    if (!textareaRef.current || !highlightRef.current) return;
    highlightRef.current.scrollTop = textareaRef.current.scrollTop;
    highlightRef.current.scrollLeft = textareaRef.current.scrollLeft;
  }, []);

  const urlValid = isValidRepoUrl(url);
  const canSubmit = source === "github" ? urlValid : code.trim().length > 10;

  const paste = async () => {
    try {
      setUrl((await navigator.clipboard.readText()).trim());
      setTouched(true);
    } catch {
      /* clipboard unavailable */
    }
  };

  const submit = async () => {
    setTouched(true);
    if (!canSubmit) return;
    setLoading(true);
    setShowGame(false);
    const toastId = toast.loading("Analyzing codebase and generating AI flashcards...");

    try {
      const quiz = await api.createQuiz({ source, repoUrl: url, code, language, difficulty, count });
      toast.success("Quiz generated successfully!", { id: toastId });
      navigate({ to: "/quiz" });
    } catch (err: any) {
      const isConnectionError = err.message?.includes("Failed to fetch") || err.message?.includes("connection");
      toast.error(
        isConnectionError
          ? "Could not connect to the quiz server. Make sure the backend is running: cd server && npm run dev"
          : err.message || "Failed to generate quiz. Check server and API key.",
        { id: toastId },
      );
    } finally {
      setLoading(false);
      setShowGame(false);
    }
  };

  return (
    <section id="start" className="mx-auto max-w-3xl scroll-mt-24 px-4 py-10 sm:px-6 sm:py-16">
      <Reveal>
        <NeuCard className="p-4 sm:p-8">
          <h2 className="mb-1 text-xl font-bold sm:text-2xl">Create your quiz</h2>
          <p className="mb-5 text-sm text-muted-foreground">Pick a source, set the challenge, and play.</p>

          <NeuTabs
            value={source}
            onChange={setSource}
            tabs={[
              { value: "github", label: "GitHub Repository", icon: <Github className="h-4 w-4 shrink-0" /> },
              { value: "code", label: "Paste Code", icon: <Code className="h-4 w-4 shrink-0" /> },
            ]}
          />

          <div className="mt-6">
            {source === "github" ? (
              <div>
                <label htmlFor="repo" className="mb-2 block text-sm font-semibold">Repository URL</label>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                  <NeuInput
                    id="repo"
                    inputMode="url"
                    autoComplete="off"
                    placeholder="github.com/owner/repo"
                    value={url}
                    invalid={touched && !!url && !urlValid}
                    onChange={(e) => setUrl(e.target.value)}
                    onBlur={() => setTouched(true)}
                  />
                  <NeuButton size="icon" onClick={paste} aria-label="Paste from clipboard" className="h-12 w-12">
                    <ClipboardPaste className="h-5 w-5" />
                  </NeuButton>
                </div>
                <div className="mt-3 flex min-h-6 flex-wrap items-center gap-3">
                  {touched && url && !urlValid ? (
                    <p className="text-sm text-destructive">Use the format github.com/owner/repo</p>
                  ) : null}
                  <button
                    onClick={() => { setUrl(api.sampleRepoUrl); setTouched(true); }}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-red neu-interactive"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Try sample repo
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid gap-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <label htmlFor="code" className="text-sm font-semibold">Your code</label>
                  <select
                    aria-label="Language"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="min-h-11 rounded-xl bg-background px-3 text-sm neu-raised-sm outline-none hover:shadow-[var(--shadow-raised-sm),var(--glow)]"
                  >
                    {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
                  </select>
                </div>
                <div
                  ref={editorRef}
                  onClick={() => textareaRef.current?.focus()}
                  className="code-editor-wrapper relative min-h-48 w-full resize-y rounded-2xl neu-inset outline-none focus-within:shadow-[var(--shadow-inset),var(--glow)]"
                >
                  <pre
                    aria-hidden="true"
                    ref={highlightRef}
                    className="code-editor-highlight"
                    dangerouslySetInnerHTML={{
                      __html: highlighted ? highlighted + "\n" : highlighted,
                    }}
                  />
                  <textarea
                    id="code"
                    ref={textareaRef}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    onScroll={syncScroll}
                    placeholder={"function hello() {\n  return 'world';\n}"}
                    spellCheck={false}
                    className="code-editor-input"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
            <div className="min-w-0">
              <p className="mb-2 text-sm font-semibold">Difficulty</p>
              <div role="radiogroup" className="grid grid-cols-2 gap-2 rounded-2xl p-1.5 neu-inset sm:grid-cols-4">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d}
                    role="radio"
                    aria-checked={difficulty === d}
                    onClick={() => setDifficulty(d)}
                    className={cn(
                      "min-h-11 rounded-xl px-2 text-sm font-semibold transition-all duration-250",
                      difficulty === d ? "neu-raised-sm text-red hover:shadow-[var(--shadow-raised-sm),var(--glow)]" : "text-muted-foreground hover:text-foreground hover:shadow-[var(--glow)]",
                    )}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold">Questions</p>
              <div className="flex items-center justify-between gap-3 rounded-2xl p-1.5 neu-inset md:justify-start">
                <NeuButton size="icon" aria-label="Fewer questions" onClick={() => setCount((c) => Math.max(5, c - 5))} disabled={count <= 5}>
                  <Minus className="h-4 w-4" />
                </NeuButton>
                <span className="w-10 text-center font-display text-xl font-bold tabular-nums" aria-live="polite">{count}</span>
                <NeuButton size="icon" aria-label="More questions" onClick={() => setCount((c) => Math.min(30, c + 5))} disabled={count >= 30}>
                  <Plus className="h-4 w-4" />
                </NeuButton>
              </div>
            </div>
          </div>

          <NeuButton size="lg" variant="primary" onClick={submit} disabled={loading} className="mt-8 w-full min-h-16 text-lg">
            <Sparkles className="h-5 w-5" /> {loading ? "Preparing…" : "Generate Quiz"}
          </NeuButton>

          {/* Gamepad button on right side (white circle area in screenshot).
              Sirf loading ke time dikhta hai — page waise ka waisa rehta hai. */}
          {loading ? (
            <div className="fixed top-24 right-4 z-50">
              <button
                type="button"
                onClick={() => setShowGame((s) => !s)}
                aria-label={showGame ? "Hide game" : "Play jumping game"}
                title={showGame ? "Hide game" : "Play game while quiz loads"}
                className={cn(
                  "relative grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white transition-all duration-200",
                  "shadow-[0_0_24px_rgba(229,37,75,0.55),0_0_0_1px_rgba(229,37,75,0.35)]",
                  "hover:scale-105 active:scale-95",
                  showGame && "ring-2 ring-red",
                )}
              >
                <Gamepad2 className="h-7 w-7 text-[#1a060c]" />
                <span className="absolute -top-1.5 -right-1.5 h-3.5 w-3.5 rounded-full bg-red animate-pulse" />
              </button>
            </div>
          ) : null}

          {/* Game: Generate Quiz button ke neeche, page ke andar inline play hota hai.
              Icon par click karne par khulta hai, X/icon se band hota hai. */}
          {loading && showGame ? (
            <div className="mt-6 rounded-2xl p-3 neu-inset sm:p-4">
              <JumpingGame onClose={() => setShowGame(false)} />
            </div>
          ) : null}
        </NeuCard>
      </Reveal>
    </section>
  );
}
