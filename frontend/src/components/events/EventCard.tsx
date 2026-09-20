import { Link } from 'react-router-dom';
import { CalendarDays, ImageIcon, MapPin } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { Event } from '@/types/types';
import { formatEventDate, formatEventPlace } from '@/utils/event';

export function EventCard({ event }: { event: Event }) {
  const cover = event.media?.[0];
  const place = formatEventPlace(event);

  return (
    <Link
      to={`/events/${event.eventID}`}
      className="group block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Card className="h-full gap-0 py-0 transition group-hover:shadow-[0_0_28px_-8px_var(--primary)] group-hover:ring-primary/60">
        <div className="aspect-4/3 w-full overflow-hidden bg-muted">
          {cover ? (
            <img
              src={cover}
              alt=""
              loading="lazy"
              className="size-full object-cover transition-transform group-hover:scale-105"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-muted-foreground">
              <ImageIcon aria-hidden className="size-10" />
            </div>
          )}
        </div>
        <div className="space-y-1.5 p-4">
          <h3 className="line-clamp-2 text-lg leading-snug font-semibold">{event.title}</h3>
          {event.startDateTime && (
            <p className="flex items-center gap-1.5 text-sm">
              <CalendarDays aria-hidden className="size-4 text-muted-foreground" />
              {formatEventDate(event.startDateTime)}
            </p>
          )}
          {place && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin aria-hidden className="size-4 shrink-0" />
              <span className="truncate">{place}</span>
            </p>
          )}
        </div>
      </Card>
    </Link>
  );
}
