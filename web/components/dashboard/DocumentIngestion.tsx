"use client";

import { useState, useRef, FormEvent } from "react";
import { PlusIcon, CheckIcon } from "./icons";

export interface Fact {
  resource_type: string;
  quantity: number;
  unit: string;
  frequency: string;
  confidence: number;
  source_snippet: string;
}

interface DocumentIngestionProps {
  onLogFact: (fact: Fact) => void;
}

export function DocumentIngestion({ onLogFact }: DocumentIngestionProps) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [facts, setFacts] = useState<Fact[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isMock, setIsMock] = useState(false);
  
  // Track which facts have been logged to the activity feed
  const [loggedFacts, setLoggedFacts] = useState<Set<number>>(new Set());

  const fileInputRef = useRef<HTMLInputElement>(null);

  const extractTextFromPDF = async (file: File): Promise<string> => {
    const pdfjsLib = await import("pdfjs-dist");
    pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map((item: any) => item.str).join(" ");
      fullText += pageText + "\n";
    }
    return fullText;
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError(null);
    try {
      if (file.type === "application/pdf" || file.name.endsWith(".pdf")) {
        const pdfText = await extractTextFromPDF(file);
        setText(pdfText);
      } else {
        const textContent = await file.text();
        setText(textContent);
      }
    } catch (err) {
      console.error("PDF extraction error:", err);
      setError(`Failed to read file: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;

    setLoading(true);
    setError(null);
    setFacts(null);
    setLoggedFacts(new Set());
    setIsMock(false);

    try {
      const res = await fetch("/api/parse-document", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ document: text }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to parse document");
      }

      setFacts(data.facts);
      setIsMock(!!data.isMock);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error occurred");
    } finally {
      setLoading(false);
    }
  };

  const logFact = (fact: Fact, index: number) => {
    onLogFact(fact);
    setLoggedFacts((prev) => new Set(prev).add(index));
  };

  const logAll = () => {
    if (!facts) return;
    facts.forEach((fact, i) => {
      if (!loggedFacts.has(i)) logFact(fact, i);
    });
  };

  return (
    <section className="mt-9" aria-labelledby="doc-ingestion-heading">
      <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-3">
        <h2
          id="doc-ingestion-heading"
          className="flex items-center gap-2.5 font-display text-[14px] font-extrabold tracking-[0.1em] text-transparent bg-clip-text bg-gradient-to-r from-ink to-ink-secondary drop-shadow-sm uppercase"
        >
          Document Ingestion
        </h2>
        <div className="font-mono text-[12px] text-ink-muted">
          Accepts .txt, .md, .pdf
        </div>
      </div>

      <div className="rounded-[16px] border border-border bg-surface/60 backdrop-blur-md p-5 min-[560px]:p-[24px] shadow-lg">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 min-[901px]:flex-row min-[901px]:items-stretch">
            <div className="flex-1">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste document text here, or upload a file..."
                className="h-full min-h-[120px] w-full resize-y rounded-[8px] border border-border/60 bg-surface-2/50 p-4 font-mono text-[12px] text-ink placeholder:text-ink-muted focus:border-teal/50 focus:bg-surface-2/80 focus:shadow-[0_0_15px_rgba(0,245,212,0.1)] focus:outline-none transition-all"
              />
            </div>
            <div className="flex flex-none flex-col gap-3 min-[901px]:w-[240px]">
              <label className="group flex flex-1 cursor-pointer flex-col items-center justify-center gap-2 rounded-[8px] border-2 border-dashed border-border/60 bg-surface-2/30 p-4 text-center transition-all hover:border-teal/50 hover:bg-teal/5 hover:shadow-[0_0_15px_rgba(0,245,212,0.1)]">
                <span className="font-mono text-[11.5px] font-bold text-ink transition-colors group-hover:text-teal">Browse Files</span>
                <span className="text-[11px] text-ink-secondary">.pdf, .txt, .md</span>
                <input
                  type="file"
                  accept=".pdf,.txt,.md"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              <button
                type="submit"
                disabled={loading || !text.trim()}
                className="flex items-center justify-center gap-2 rounded-[8px] bg-gradient-to-r from-teal to-series-4 px-4 py-3 font-mono text-[12px] font-bold text-plane shadow-[0_0_15px_rgba(0,245,212,0.3)] transition-all hover:opacity-90 hover:shadow-[0_0_25px_rgba(0,245,212,0.5)] hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none"
              >
                {loading ? "Parsing..." : "Extract Facts"}
              </button>
            </div>
          </div>
        </form>

        {error && (
          <div className="mt-4 rounded-[6px] border border-critical/35 bg-critical/8 px-4 py-3 text-[12.5px] text-ink-secondary">
            {error}
          </div>
        )}

        {facts && (
          <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h3 className="font-mono text-[12px] font-semibold text-ink">Extracted Facts</h3>
              <div className="flex items-center gap-3">
                {isMock && (
                  <span className="font-mono text-[11px] text-warning">using local mock extraction</span>
                )}
                {facts.length > 0 && loggedFacts.size < facts.length && (
                  <button
                    onClick={logAll}
                    className="rounded-[6px] border border-teal/40 bg-teal/10 px-3 py-1.5 text-[11px] font-bold text-teal transition-all hover:border-teal hover:bg-teal/20 hover:shadow-[0_0_12px_rgba(0,245,212,0.2)]"
                  >
                    Log All
                  </button>
                )}
              </div>
            </div>

            {facts.length === 0 ? (
              <p className="text-[12.5px] text-ink-secondary">No structured facts extracted yet — upload a document or paste text above.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[12px] text-ink-secondary">
                  <thead>
                    <tr className="border-b border-border font-mono text-[10.5px] uppercase tracking-wider text-ink-muted">
                      <th className="pb-2 pr-3 font-normal">Resource</th>
                      <th className="pb-2 pr-3 font-normal">Quantity</th>
                      <th className="pb-2 pr-3 font-normal">Freq</th>
                      <th className="pb-2 pr-3 font-normal">Confidence</th>
                      <th className="pb-2 pr-3 font-normal">Snippet</th>
                      <th className="pb-2 font-normal text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {facts.map((fact, i) => (
                      <tr key={i} className="group">
                        <td className="py-2.5 pr-3 align-top font-semibold text-ink capitalize">{fact.resource_type}</td>
                        <td className="py-2.5 pr-3 align-top font-mono">{fact.quantity} {fact.unit}</td>
                        <td className="py-2.5 pr-3 align-top">{fact.frequency}</td>
                        <td className="py-2.5 pr-3 align-top">
                          <span className={`rounded px-1.5 py-0.5 text-[10.5px] ${fact.confidence > 0.8 ? 'bg-teal/10 text-teal' : 'bg-warning/10 text-warning'}`}>
                            {Math.round(fact.confidence * 100)}%
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 align-top text-[11.5px] max-w-[200px] truncate" title={fact.source_snippet}>
                          "{fact.source_snippet}"
                        </td>
                        <td className="py-2.5 align-top text-right">
                          <button
                            onClick={() => logFact(fact, i)}
                            disabled={loggedFacts.has(i)}
                            className="inline-flex h-[28px] items-center justify-center gap-1.5 rounded-[6px] border border-border/80 px-2.5 text-[10.5px] font-bold text-ink-secondary transition-all hover:border-teal hover:bg-teal/10 hover:text-teal hover:shadow-[0_0_10px_rgba(0,245,212,0.2)] disabled:opacity-50 disabled:hover:shadow-none"
                          >
                            {loggedFacts.has(i) ? (
                              <>
                                <CheckIcon className="text-teal" /> Logged
                              </>
                            ) : (
                              <>
                                <PlusIcon /> Log
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
