# AxlePulse — Manual Interface Flow Test Cases & Bug Hunt Report

**Scope:** Both **Web App** (`src/`, Vite on `http://127.0.0.1:5173/`) and **Mobile App** (`mobile/`, Expo Web on `http://127.0.0.1:8089/` at `390×844`).  
**Mode:** Safe UI walkthrough (`Offline Demo Mode` when `AuthGate` renders, keeping live Supabase tables untouched).  
**Status Legend:** `PASS` · `FIXED` (failed initially, fixed in code, re-verified `PASS`)

---

## Interface Test Case Matrix (TC-01 to TC-28)

### Flow 1 — Auth Gate & Side Navigation
| ID | Flow / Area | Step-by-Step Interface Actions | Web Result | Mobile (Expo Web) Result |
| :--- | :--- | :--- | :--- | :--- |
| **TC-01** | Auth Gate & Offline Demo Entry | Load app; verify invalid/empty Sign-In handling if AuthGate renders, then enter **Offline Demo Mode**. | `PASS` (loaded cleanly into Home; 0 errors) | `PASS` (empty submit showed validation error; Offline Demo entered Home) |
| **TC-02** | Side Menu Drawer | Open top-left hamburger menu → inspect links, alert badges (`Tyre 5`, `Oil 3`), Masters/App items, and bottom auth bar. | `PASS` | `FIXED` (removed `href: null` in `(tabs)/_layout.tsx` so `/masters` & `/settings` route cleanly) |

### Flow 2 — Home (`Truck at glance`)
| ID | Flow / Area | Step-by-Step Interface Actions | Web Result | Mobile Result |
| :--- | :--- | :--- | :--- | :--- |
| **TC-03** | Home Scroll & `ScrollHeader` | Scroll down on Home and verify top header scrolls naturally with page content. | `PASS` | `PASS` (`ScrollHeader` intentionally scrolls with content per owner spec) |
| **TC-04** | Fleet Mileage Hero Card | Inspect Fleet Efficiency (`3.93 km/L`), total distance (`31,660 km`), diesel filled (`8,063 L`), `en-IN` commas, zero billing text. | `PASS` | `PASS` |
| **TC-05** | Quick Actions & Fleet Lorries | Tap Quick Actions (`Log Trip`, `Manage`, `Chassis`, `Insights`) and lorry rows (`TN 88 K 9014`). | `PASS` | `PASS` |
| **TC-06** | Needs Action Queue | Expand `See all 23 ›`, collapse `Show less`, tap priority alert to jump directly to lorry/tab. | `PASS` | `PASS` |
| **TC-07** | Last Handover Strip → `TripDetailModal` | Tap **Last Handover Strip** on Home. | `FIXED` (wired `onOpenLastTrip` in `HomeScreen` + `App.tsx`, added `role="dialog"`) | `PASS` (wired `openTripDetail(lastTrip)` directly) |

### Flow 3 — Masters (`Lorries`, `Routes`, `Drivers`, `Tyre History Archive`)
| ID | Flow / Area | Step-by-Step Interface Actions | Web Result | Mobile Result |
| :--- | :--- | :--- | :--- | :--- |
| **TC-08** | Masters → Add / Edit Lorry (`14W-L`) | Add `TN 52 Z 9988` (`14_lift`, `150000 km`), check active chip highlights (`14W-L`, Status), edit axle config. | `PASS` | `FIXED` (wrapped Status chips cleanly below Master Odo so `Idle / Handover` doesn't clip at `390px`) |
| **TC-09** | Masters → Routes CRUD | Add route, edit distance & target `km/L`, verify `"1 trip"` grammar, delete test route. | `FIXED` (`"1 trip"` pluralization fixed in `MastersPanel.tsx`) | `FIXED` (removed horizontal `Target km/L` overflow via `minWidth: 0` in `masters.tsx`) |
| **TC-10** | Masters → Drivers CRUD | Add `"G. Rajesh"`, edit phone number, verify selection in `QuickTripModal`. | `PASS` | `PASS` |
| **TC-11 & TC-12** | Masters → Tyre History Archive | Filter/search archived removed tyres (`Original`/`Retreaded`, brand, lorry). | `FIXED` (added search input + lorry `<select>` filter to `MastersPanel.tsx`) | `PASS` (search input filtered `Apollo`/`Retreaded`/empty state accurately) |

### Flow 4 — Trips & Handover Sync
| ID | Flow / Area | Step-by-Step Interface Actions | Web Result | Mobile Result |
| :--- | :--- | :--- | :--- | :--- |
| **TC-13** | Handover Validation Guards | Submit `Closing Odo <= Starting Odo`; then fix odo and submit `Diesel = 0`. | `FIXED` (added `noValidate` + cleared stale errors on `onChange` in `QuickTripModal.tsx`) | `PASS` |
| **TC-14** | Log Trip + Downstream Sync | Log `TN 28 AB 4521` `+2,500 km` / `625 L` (`4.00 km/L`), verify vehicle odometer & tire/oil progress update. | `PASS` | `PASS` |
| **TC-15** | Trips Filters & `TripDetailModal` | Filter by lorry/driver/search, toggle `+ Add New Driver` phone field (`390px`), inspect `TripDetailModal`. | `PASS` | `FIXED` (all lorries added to `/trips` filter strip; `+91 Phone` `minWidth: 0` overflow fixed) |

### Flow 5 — Chassis & Tyre Lifecycle
| ID | Flow / Area | Step-by-Step Interface Actions | Web Result | Mobile Result |
| :--- | :--- | :--- | :--- | :--- |
| **TC-16** | Chassis Switch (`10W`–`16W`) & Pair/Single | Switch across `12W`, `14W`, `10W`, `16W`; toggle Pair Mode vs Single Mode. | `PASS` | `PASS` |
| **TC-17** | Direct Chassis SVG Tire Taps | Tap `Front Steer Axle 1 · Left/Right`, `Rear Axle 1 · Left Pair`, `Single` Inner/Outer, and clear background; check `390px` floating pill. | `FIXED` (increased pill edge margin `8 → 20` in `src/components/chassis/TireUnit.tsx` so zoomed `390px` pill doesn't clip) | `FIXED` (moved `StaticCabinLayer` behind tires, clamped zoomed pill `[30, 390-pillW]`, added accessible Web hit overlays in `LorryChassisBay.tsx`) |
| **TC-18** | Edit `target_km` | Update target lifespan `40,000 → 45,000 km` and verify live `% used` update. | `PASS` | `PASS` |
| **TC-19** | `TireReplacementModal` & Archive | Select `Retreaded` + Brand suggestion chip, verify sharp active highlight (NOT greyed out), confirm reset to `0 km` & archive. | `PASS` | `PASS` |

### Flow 6 — Oil & Grease Preventive Maintenance
| ID | Flow / Area | Step-by-Step Interface Actions | Web Result | Mobile Result |
| :--- | :--- | :--- | :--- | :--- |
| **TC-20** | Oil & Grease 4 Intervals | Check Engine, Crown, Gearbox Oil & Wheel Hub Grease cards + progress bars. | `PASS` | `PASS` |
| **TC-21** | Update Oil Interval | Edit Wheel Hub Grease interval (`50,000 → 60,000 km`) and save with Enter/button. | `FIXED` (added `Enter`/`Escape` keyboard support & `aria-label` in `OilTrackerPanel.tsx`) | `PASS` |
| **TC-22** | Log Oil Service & History | Log Engine Oil service (`"Castrol Vecton 15W-40"`), verify `0 km` reset & readable History row. | `PASS` | `FIXED` (`flex: 1, marginRight: 8` on note text in `OilTrackerSection.tsx` so date isn't crowded) |

### Flow 7 — Insights Analytics
| ID | Flow / Area | Step-by-Step Interface Actions | Web Result | Mobile Result |
| :--- | :--- | :--- | :--- | :--- |
| **TC-23** | Insights KPIs & Rankings | Verify Fleet avg `km/L`, driver rankings, route variance, Original vs Retreaded avg life, grammar. | `FIXED` (`"1 trip"` + `"1 archived tire"` copy fixed in `InsightsScreen.tsx`) | `FIXED` (`"1 trip"` grammar fixed in `mobile/src/app/(tabs)/insights.tsx`) |

### Flow 8 — Master Settings, Customization, Theme & Responsiveness
| ID | Flow / Area | Step-by-Step Interface Actions | Web Result | Mobile Result |
| :--- | :--- | :--- | :--- | :--- |
| **TC-24** | Customize Home Sections | Toggle sections OFF in `Master Settings`, check Home hides them, click `Reset defaults`. | `PASS` | `PASS` |
| **TC-25** | Dark ↔ Light Theme Contrast | Switch `Obsidian Dark` ↔ `Glacier Light`, check Home, Manage, `QuickTripModal`, `TireReplacementModal`. | `PASS` | `FIXED` (guarded `typeof Appearance.setColorScheme === 'function'` in `ThemeProvider.tsx`) |
| **TC-26** | Mobile Viewport (`390×844`) | Test `390×844` responsiveness, bottom sheet hide/show tab bar, zero horizontal overflow. | `PASS` | `PASS` |
| **TC-27** | Reset Demo Data | Trigger `Restore Sample Namakkal Fleet` and confirm clean restore. | `PASS` | `PASS` |
| **TC-28** | Console & Network Hygiene | Inspect console errors, unhandled exceptions, and failed HTTP requests. | `PASS` (0 console errors, 0 failed requests) | `FIXED` (0 responder warnings, 0 theme TypeErrors, 0 failed requests) |

---

## Bugs Hunted & Fixed

1. **Web `HomeScreen` / `App.tsx` (TC-07):** Last Handover Strip navigated to Trips instead of opening `TripDetailModal`; added `onOpenLastTrip` callback + `role="dialog"` on `TripDetailModal`.
2. **Web `MastersPanel.tsx` (TC-11/12):** Tyre History Archive lacked search & lorry filter; added keyword search input + lorry dropdown.
3. **Web `QuickTripModal.tsx` (TC-13):** Native HTML5 `min="1"` tooltip blocked custom diesel validation and left stale odometer error banners; added `noValidate` and cleared error state on edit.
4. **Web `OilTrackerPanel.tsx` (TC-21):** Inline interval editor didn't submit on `Enter` and lacked save button `aria-label`.
5. **Web & Mobile Copy (`MastersPanel.tsx`, `InsightsScreen.tsx`, `mobile/masters.tsx`, `mobile/insights.tsx`):** Fixed `"1 trips"` → `"1 trip"` and `"1 archived tires"` → `"1 archived tire"`.
6. **Web `TireUnit.tsx` & Mobile `LorryChassisBay.tsx` (TC-17):** Zoomed floating SVG telemetry pill clipped on narrow `390px` viewports; increased edge margin clamping.
7. **Mobile Dependencies (`mobile/package.json`):** Installed `react-native-web` and `react-dom@19.3.0` so `expo start --web` compiles cleanly (`HTTP 200` vs `500 UnableToResolveError`).
8. **Mobile `(tabs)/_layout.tsx` (TC-02, TC-08..12, TC-24):** `href: null` blocked `/masters` and `/settings` routing; removed `href: null` while `GlassTabBar` continues showing strictly the 4 primary tabs.
9. **Mobile `VehicleConfigModal.tsx` (TC-08):** `Status` chips beside `Master Odo` clipped `"Idle / Handover"` at `390px`; moved `Status` to a full-width wrapping row.
10. **Mobile `trips.tsx` & `QuickTripModal.tsx` & `masters.tsx` (TC-09, TC-15):** Exposed all fleet lorries in `/trips` filter strip and added `minWidth: 0` on flex `<TextInput>` fields (`+91 Phone`, `Target km/L`).
11. **Mobile `OilTrackerSection.tsx` (TC-22):** Added `flex: 1, marginRight: 8` on service history note so the date stays neatly right-aligned.
12. **Mobile `ThemeProvider.tsx` (TC-25):** Guarded `Appearance.setColorScheme` on Web to eliminate `TypeError` & LogBox overlay when toggling themes.
13. **Mobile `LorryChassisBay.tsx` (TC-17, TC-28):** Moved `StaticCabinLayer` behind tires, replaced Web SVG responder handlers with accessible percentage-aligned `<Pressable>` overlays, and silenced all 6 `onStartShouldSetResponder` console errors while keeping native `onPress` intact.

---

## Automated Verification After All Fixes

- `pnpm test` (`vitest run`): **2 / 2 files, 9 / 9 tests passed**.
- `pnpm run build` (`tsc -b && vite build`): exited `0` (`2,728` modules transformed in `772ms`).
- `npm --prefix d:\Projects\Truck\mobile run typecheck` (`tsc --noEmit`): exited `0`.
- `node --test d:\Projects\Truck\backend\tests\api.e2e.mjs`: **7 / 7 suites passed**.
- `npx expo export --platform android --output-dir dist-verify` (`EXPO_NO_TELEMETRY=1`): exited `0` (`1,862` modules bundled in `21,217ms`; temporary `dist-verify` cleaned up).
