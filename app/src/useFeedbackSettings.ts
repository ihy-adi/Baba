import { useEffect, useState } from 'react';
import { getFeedbackSettings, setFeedbackSettings, onFeedbackSettings } from './feedback';

/** React hook for the device's sound and haptics preferences. */
export function useFeedbackSettings() {
  const [s, setS] = useState(getFeedbackSettings());
  useEffect(() => onFeedbackSettings(() => setS(getFeedbackSettings())), []);
  return [s, setFeedbackSettings] as const;
}
