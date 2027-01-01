import { useContext } from 'react';
import { SettingsContext } from '../contexts/settingsContext';
import { DEFAULT_TIMEZONE, isValidTimezone, toZonedInput } from '../utils/datetime';
import { useNow } from './useNow';

const CLOCK_TICK_MS = 60_000;

/**
 * The hospital's clock: its time zone (the rota and "today" follow it, not the viewer's own zone) and today's
 * date there. UTC until the settings are loaded, which is also the backend's default.
 */
export const useHospitalClock = (): { timeZone: string; today: string; now: number } => {
  const configured = useContext(SettingsContext)?.settings?.hospital?.timezone;
  const timeZone = configured && isValidTimezone(configured) ? configured : DEFAULT_TIMEZONE;
  const now = useNow(CLOCK_TICK_MS);
  return { timeZone, today: toZonedInput(new Date(now), timeZone).slice(0, 10), now };
};
