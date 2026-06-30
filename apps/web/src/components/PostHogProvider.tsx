"use client";

import posthog from "posthog-js";
import type { CaptureResult } from "posthog-js";
import { PostHogProvider as PHProvider, usePostHog } from "posthog-js/react";
import { Suspense, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// Firefox raises "Permission denied to access property X" SecurityErrors when
// JS (browser extensions, or rrweb/autocapture walking the DOM) touches a
// property on an element inside a cross-origin iframe. These are third-party
// browser noise, not failures in our own code, so we drop them before they
// reach Error Tracking.
function filterBrowserNoise(event: CaptureResult | null): CaptureResult | null {
  if (event?.event === "$exception") {
    const exceptions = event.properties?.$exception_list ?? [];
    const isCrossOriginNoise = exceptions.some((exception: { value?: string }) =>
      exception?.value?.includes("Permission denied to access property"),
    );
    if (isCrossOriginNoise) {
      return null;
    }
  }
  return event;
}

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
      api_host: "/ph",
      ui_host: "https://eu.posthog.com",
      capture_pageview: false, // We capture pageviews manually
      capture_pageleave: true, // Enable pageleave capture
      capture_exceptions: true, // This enables capturing exceptions using Error Tracking, set to false if you don't want this
      before_send: filterBrowserNoise,
      debug: process.env.NODE_ENV === "development",
    });
  }, []);

  return (
    <PHProvider client={posthog}>
      <SuspendedPostHogPageView />
      {children}
    </PHProvider>
  );
}

function PostHogPageView() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const posthog = usePostHog();

  useEffect(() => {
    if (pathname && posthog) {
      let url = window.origin + pathname;
      const search = searchParams.toString();
      if (search) {
        url += "?" + search;
      }
      posthog.capture("$pageview", { $current_url: url });
    }
  }, [pathname, searchParams, posthog]);

  return null;
}

function SuspendedPostHogPageView() {
  return (
    <Suspense fallback={null}>
      <PostHogPageView />
    </Suspense>
  );
}
