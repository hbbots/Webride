import React, { createContext, useContext } from 'react';

export interface GmpStatusContextValue {
  googleMapsActive: boolean;
  quotaExceeded: boolean;
  trafficEnabled: boolean;
  setTrafficEnabled: (enabled: boolean) => void;
}

export const GmpStatusContext = createContext<GmpStatusContextValue>({
  googleMapsActive: false,
  quotaExceeded: false,
  trafficEnabled: true,
  setTrafficEnabled: () => {},
});

export function useGmpStatus(): GmpStatusContextValue {
  return useContext(GmpStatusContext);
}
