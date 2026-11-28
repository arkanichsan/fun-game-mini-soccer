export type AnalyticsPageType = 'directory' | 'ongoing_tab' | 'history_tab' | 'event_detail';

export async function trackPageView(pageType: AnalyticsPageType, slug?: string) {
  try {
    let visitorId = localStorage.getItem('fg_analytics_visitor');
    if (!visitorId) {
      visitorId = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `fg-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem('fg_analytics_visitor', visitorId);
    }
    await fetch('/api/analytics/track', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
      body: JSON.stringify({ page_type: pageType, visitor_id: visitorId, ...(slug ? { slug } : {}) }),
    });
  } catch {
    // Analytics must never interrupt event browsing or registration.
  }
}
