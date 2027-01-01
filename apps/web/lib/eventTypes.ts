export const EVENT_TYPES = ['hackathon', 'workshop', 'career-fair', 'conference', 'meetup', 'webinar'] as const;
export type EventType = (typeof EVENT_TYPES)[number];
