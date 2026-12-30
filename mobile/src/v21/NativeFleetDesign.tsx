'use dom';

import React from 'react';
import FleetDesign, { type FleetDesignProps } from './FleetDesign';

// Keep the Expo bridge at the native boundary. Vite imports FleetDesign directly.
export default function NativeFleetDesign(
  props: FleetDesignProps & { homeRequest: number; dom?: import('expo/dom').DOMProps },
) {
  // Reset just the dashboard, not the native WebView, on an explicit Home request.
  return (
    <FleetDesign key={props.homeRequest} {...props} initial={props.homeRequest ? 'Home' : 'Manage'} />
  );
}
