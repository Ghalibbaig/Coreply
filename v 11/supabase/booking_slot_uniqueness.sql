-- Review existing duplicate slots before rollout. This fails rather than deleting records.
-- Rollback: DROP INDEX public.calendar_events_booking_slot;
CREATE UNIQUE INDEX IF NOT EXISTS calendar_events_booking_slot
  ON public.calendar_events (workspace_id, event_date, event_time)
  WHERE appointment_id IS NOT NULL;
