# Lumi

Lumi is a standalone guide app and an embeddable guide implementation for Ziran apps.
It lives in the independent [Lumi repository](https://git.waozi.xyz/waozi/lumi).
The canonical checkout is `apps/waozi/lumi` beside the host apps in the Ziran SDK.
Habits imports the same guide implementation used by Lumi itself.

`guide/tour.ts` owns progression, replay, dismissal and owner-scope invalidation.
A host supplies its step count, eligibility, automatic-start policy and completion
write. Failed completion writes preserve the current step for retry. Scope changes
clear manual progress; a completion crossing an owner change cannot dismiss the
new owner's guide. The controller imports only the Ziran signal API.

`guide/view.tsx` supplies the navigation icons, the translated-label contract and
Lumi herself: `guide/sprite.tsx` shows her original flight sheet
(`assets/guide-flight.webp`, sixteen 192 by 157 frames on a 200 by 165 grid) as
eight right-facing frames that a CSS keyframe animation steps through at ten
frames a second. The guide does not name itself; the host's title label names
the dialog for assistive technology.

`guide/spotlight.tsx` owns anchor reveal, placement and the target outline.
Target shapes can be rounded rectangles or pills. Nothing shades the app behind
the guide: only the outline marks the target, and the panel has its own surface
and border. The panel takes the larger free band above or below the target and
sizes to its content inside that band, so placement reads only the target's
bounds. When neither band is usable, the panel rests at the bottom of the window.
Long text scrolls inside the panel. Next receives initial focus. Enter and Space
activate the focused button; Left/Right move between steps, and Escape closes the
guide. The panel also advances on a press outside its controls. The last step's
button uses the `finish_button` label.

The host imports the `ziran/mui` stylesheets listed in `app.tsx` before its own
styles. Material tokens supply button contrast, control shape, surfaces, focus
and system-scaled typography.

Hosts provide all guide text and labels, own persistence and route changes, and
choose stable anchor IDs. Importing Lumi does not read app data, select accounts
or start networking.
The standalone app stores only its language and completion flag under `lumi`.
Its 109 exposed language catalogs have complete key coverage; new prose uses
machine translations and still needs native-speaker review.

```tsx
import {createTour} from "../lumi/guide/tour";
import {Guide} from "../lumi/guide/view";
```

Keep app-specific anchors, eligibility and saved-progress writes in the host.
Lumi has no Entity or Habits dependency. It uses the `ziran/scroll` package to
reveal the target.

Run `ziran install` from the Lumi project directory after cloning. Run
`ziran update` from the same directory to refresh the local packages and the
lockfile. Declare dependencies in `ziran.toml` and commit changes to `ziran.lock` with the app.

Run the existing check from the enclosing SDK.

```sh
npm run check:lumi
./ziran build apps/waozi/lumi/lumi.tsx --target web -o build/lumi-web
./ziran build apps/waozi/lumi/lumi.tsx --target native -o build/lumi
```

Temporary local checks exercise the controller's completion failure and owner
race, the compiled Habits seven-step flow, scrim transparency, keyboard controls,
responsive placement and scrolling in a short viewport. Full original Habits
parity remains work in progress.
