# AxlePulse V21 screen comparison

The reference is [the interactive V21 prototype](prototypes/v21/index.html). [FleetDesign](mobile/src/v21/FleetDesign.tsx) renders the same components for Vite and Expo. Expo hosts the screens in a bundled DOM component. The surrounding native shell still handles sign-in, storage, synchronization, the drawer and service tools.

## Screen checks

| V21 view | Implementation and comparison |
| --- | --- |
| Manage lorry | Initial view. The lorry picker, Tyres and Oil & grease switch, chassis, two alert totals and Log trip follow the reference order. |
| Tyres | Pair and Single switch between axle-side and individual tyre selection. Inner and Outer select individual positions. Actual fitted tyres supply run distance, remaining distance and warning colour. |
| Oil & grease | Four service rows on the demo fleet with health labels and usage bars. Selecting a row opens the service tools. |
| Home | Fleet trip count, three tappable status counts, two quick actions, priority reminder and lorry list. The additional handover strip remains in Detailed overview. |
| Filtered fleet | On trip, Idle and In service show matching lorries, trip and tyre actions, and View full fleet. |
| Maintenance alerts | Tyre and oil totals with a per-lorry breakdown. Choosing a lorry opens Manage. |
| Trip register | Count, distance, Log trip and newest-first rows with trip number and distance. |
| Log trip | Selected lorry, route and driver summary, start reading, two numeric fields, calculated distance and mileage. Select the summary to change route, driver or date. |
| Trip preview | Completed status, trip number, summary, calculated metrics, three readings and Done. The pencil respects edit permissions. |
| Edit trip | Opening the pencil loads saved readings. Cancel returns to preview. Save uses the existing correction rules. |
| Fuel efficiency | Weighted fleet mileage, diesel total and one mileage bar and route per lorry. |

## Deliberate differences from sample content

- The app uses stored routes, drivers, tyre wear and oil readings. The highest percentage of tyre wear determines the reminder. Example values in the prototype can differ.
- Only offline demo mode supplies the sample 2,500 km and 625 L. Live entries start blank. The demo footer describes local storage because this app retains trips after reload.
- The AxlePulse name opens the drawer. Detailed overview, service tools, reports, masters and settings remain available. The prototype has no designs for these additional tools or authentication.
- Expo fills the display edge to edge, with safe-area padding inside the background. Only the content between the header and bottom navigation scrolls. The standalone web preview retains the V21 frame.

## Verification

Compared the rendered Vite app and Expo web export to the prototype, including the 390 px Expo layout, 320 px web layout and dark theme. Measured the dimensions of the main sections on each view. Some text rows varied by about 1 px. Native bundles were exported for Android and iOS. Physical-device rendering, native keyboard behaviour and production data were not tested. No live trips were submitted.
