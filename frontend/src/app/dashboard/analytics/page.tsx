"use client";

import { motion } from 'framer-motion';
import { useAnalytics } from '@/hooks/use-analytics';
import { KPICards } from '@/components/analytics/KPICards';
import dynamic from 'next/dynamic';
const UsageCharts = dynamic(() => import('@/components/analytics/UsageCharts').then(mod => mod.UsageCharts), { 
  ssr: false,
  loading: () => <div className="h-[350px] animate-pulse rounded-[2px] border border-white/10 bg-black/40" />
});
import { InsightsGrid } from '@/components/analytics/InsightsGrid';
import { KnowledgeHealth } from '@/components/analytics/KnowledgeHealth';
import { AlertCircle, RefreshCcw } from 'lucide-react';
import Link from "next/link";
import { apiFailure, knowledgeState } from "@/lib/api-errors";

export default function AnalyticsPage() {
  const { 
    overview, 
    usage, 
    conversations, 
    documents, 
    health, 
    isLoading, 
    isError, error, retry
  } = useAnalytics();

  if (isError) {
    const failure = apiFailure(error);
    return (
      <div role="alert" className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="rounded-full bg-rose-500/10 p-4">
          <AlertCircle className="size-8 text-rose-500" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">{failure.title}</h2>
          <p className="max-w-lg text-muted-foreground">{failure.detail}</p>
        </div>
        {failure.retryable && <button
          onClick={() => void retry()}
          className="flex items-center gap-2 rounded-[2px] bg-muted px-4 py-2 text-sm font-medium transition-colors hover:bg-muted/80"
        >
          <RefreshCcw className="size-4" />
          Retry
        </button>}
      </div>
    );
  }

  const state = !isLoading ? knowledgeState(health) : "unknown";

  return (
    <div className="flex flex-col gap-8 p-6 lg:p-8 font-sans">
      <header className="flex flex-col gap-2">
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
        >
          <h1 className="text-3xl font-bold tracking-tight text-[#F0EEE9]">Performance Analytics</h1>
          <p className="text-muted-foreground">Real-time monitoring of your AI assistant and knowledge base</p>
        </motion.div>
      </header>

      {(state === "no-documents" || state === "not-ready") && (
        <aside className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-5" aria-live="polite">
          <h2 className="text-lg font-semibold text-foreground">{state === "no-documents" ? "Your knowledge base is empty" : "Your sources are not ready yet"}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{state === "no-documents" ? "Upload your first document to start measuring coverage and generating evidence-backed answers." : "Check document indexing and resolve any ingestion failures before relying on knowledge analytics."}</p>
          <Link className="mt-3 inline-block text-sm font-semibold text-[#C9A227] underline" href="/dashboard/documents">Open Knowledge Vault</Link>
        </aside>
      )}
      {/* Main Grid Layout */}
      <div className="flex flex-col gap-8">
        {/* KPI Row */}
        <KPICards data={overview} isLoading={isLoading} />

        {/* Charts Row */}
        <UsageCharts data={usage} isLoading={isLoading} />

        {/* Health Section */}
        {state === "ready" && <KnowledgeHealth data={health} isLoading={isLoading} />}

        {/* Insights Row */}
        <InsightsGrid 
          conversations={conversations} 
          documents={documents} 
          isLoading={isLoading} 
        />
      </div>

      <footer className="mt-8 border-t border-[#2A2832] pt-8 text-center">
        <p className="text-xs text-[#8C8A94] font-mono uppercase tracking-widest opacity-60">
          MERIDAS • Operational Intelligence Analytics v2.0
        </p>
      </footer>
    </div>
  );
}
