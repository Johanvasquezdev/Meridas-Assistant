"use client";

import { useCallback } from "react";
import useSWR from "swr";
import { useAuth } from "@clerk/nextjs";
import { useApi } from "./use-api";
import { apiFailure } from "@/lib/api-errors";

export function useAnalytics() {
  const api = useApi();
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const ready = Boolean(isLoaded && isSignedIn);
  const shouldRetryOnError = (error: unknown) => apiFailure(error).retryable;

  const fetcher = useCallback(
    async (url: string) => {
      const token = await getToken();
      const res = await api.get(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      return res.data;
    },
    [api, getToken],
  );

  const { data: overview, error: overviewError, isLoading: overviewLoading, mutate: refreshOverview } = useSWR(
    ready ? "/analytics/overview" : null,
    fetcher,
    { refreshInterval: 30000, shouldRetryOnError },
  );

  const { data: usage, error: usageError, isLoading: usageLoading, mutate: refreshUsage } = useSWR(
    ready ? "/analytics/usage" : null,
    fetcher,
    { refreshInterval: 60000, shouldRetryOnError },
  );

  const { data: conversations, error: conversationsError, isLoading: conversationsLoading, mutate: refreshConversations } = useSWR(
    ready ? "/analytics/conversations" : null,
    fetcher,
    { refreshInterval: 30000, shouldRetryOnError },
  );

  const { data: documents, error: documentsError, isLoading: documentsLoading, mutate: refreshDocuments } = useSWR(
    ready ? "/analytics/documents" : null,
    fetcher,
    { refreshInterval: 60000, shouldRetryOnError },
  );

  const { data: health, error: healthError, isLoading: healthLoading, mutate: refreshHealth } = useSWR(
    ready ? "/analytics/health" : null,
    fetcher,
    { refreshInterval: 300000, shouldRetryOnError },
  );

  return {
    overview,
    usage,
    conversations,
    documents,
    health,
    isLoading:
      !ready ||
      overviewLoading ||
      usageLoading ||
      conversationsLoading ||
      documentsLoading ||
      healthLoading,
    error: overviewError || usageError || conversationsError || documentsError || healthError,
    retry: () => Promise.allSettled([refreshOverview(), refreshUsage(), refreshConversations(), refreshDocuments(), refreshHealth()]),
    isError: Boolean(
      ready &&
        (overviewError || usageError || conversationsError || documentsError || healthError),
    ),
  };
}
