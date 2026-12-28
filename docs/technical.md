# Lumi technical documentation

[Back to the overview](../README.md)

Lumi opens in chat. The [standalone app](../app.tsx) and the Breeze tab share
`Chat` and `createChat` from `waozi/lumi/chat`. A host supplies a user scope,
app navigation and the actions it supports. See [the Breeze integration](../../breeze/src/shell/lumi.tsx).

## Conversation

Local commands work offline. Try `hello`, `/help`, `theme forest`, `/dark`,
`/system`, `open diary` or `start tai chi`. Practice commands match complete
requests, including spacing and punctuation variants. Android asks the installed
Practice service to start the exercise and checks its reply. Breeze opens the
embedded runner. Breeze also supplies task and habit operations.

Each user has a separate local history. Opening a conversation reads its newest
20 messages. Earlier messages load on request. Changing scope discards the
current draft, outstanding choice and connection. The standalone app uses the signed-in account scope, with a separate local
conversation when signed out.

Right-click a saved message (or focus it and press Shift+F10) for reactions,
copy text, reuse in the composer and confirmed deletion. Reactions persist in
the current user's history; choosing the same reaction removes it. Deleted
messages and their attachments are removed from the conversation and AI context.
The shared chat supplies these actions in both Lumi and Breeze.

The compact composer keeps the image picker on the left, with commands and
emoji beside the send control. JPEG, PNG and
WebP files up to 5 MiB work offline. Select a saved image to attach it again.
Only a new send in online mode sends image bytes. Online images go directly in
the current request. Lumi keeps the name and byte count, without creating a
remote file. The selected provider controls its own retention. Local attachment
usage counts the original bytes of saved images and voice clips. Ordinary messages are excluded.
The microphone records a voice clip up to 60 seconds. Finish to preview, send or
discard it. Sent clips remain on this device, can be played after reopening, and
count toward saved attachment usage. Draft clips are temporary and do not count.
Hosts can provide `transcribe(audio)` and `canTranscribe()` to convert a draft to
text with their connected service. The callback receives standard base64 mono
16 kHz PCM WAV and returns cancellable `poll()` results (`pending`, `done` with
`text`, or `failed`). Transcription inputs are temporary and are not saved in
history; a failed conversion keeps the draft for retry. Scope changes cancel
recording, playback and transcription. No audio goes to the external AI provider.
Clear history in the wrench menu removes this user's messages and saved attachments.

The first conversation asks whether to use the connected account server. Agree
to enable online answers, or choose Not now to keep commands offline. The choice
is remembered for that account. No server URL or API key is required. Hosts
supply `ask(messages)` and `canAsk()` using their existing account connection;
owner changes and clearing history cancel outstanding answers. Account-server
requests include up to twenty recent, undeleted text messages.

Custom server is optional. Enter an OpenAI-compatible or Anthropic Messages base
URL and an optional key, then select or enter a model. Custom-provider consent
is remembered, but reconnecting requires an explicit action because keys remain
in memory only. This path includes the current message and up to three prior
text messages, and supports image attachments. The account chat endpoint accepts
text; selecting an online image there keeps the draft and asks for a custom
image-capable provider. Recognized local commands stay local in either mode.

## Guides

Apps that need onboarding can import `waozi/lumi/guide-tour`,
`waozi/lumi/guide-view` and `waozi/lumi/locale` independently of chat.

`guide/tour.ts` owns progression, replay, dismissal and owner-scope invalidation.
A host supplies its step count, eligibility, automatic-start policy and completion
write. Failed completion writes preserve the current step for retry. Scope changes
clear manual progress; a completion crossing an owner change cannot dismiss the
new owner's guide. The controller imports only the Ziran signal API.

`guide/view.tsx` supplies navigation icons and the translated-label contract.
The host's title label names the dialog for assistive technology. The decorative
character in `guide/sprite.tsx` shares one local Ziran Three model with chat.
The face, curved eyelids, smile, irises, antennae and wings use indexed meshes
from `guide/surfaces.tsx`. The three local maps in `guide/materials` supply the
velvet, honey and wing veins. Each iris uses a vertex gradient and one catchlight.
The blush is interpolated across the face mesh.
The arms share mirrored joints rooted in the torso. The elbows lead each
gesture, followed by a wrist roll and a gentle curl of the fingers.
The guide reserves 72 × 59 logical pixels and chat reserves 37 × 31. A scene-only
frame callback moves the wings, head, antennae and eyes at up to 25 updates per
second. Only a boolean indicating a draft or recording drives the eased downward glance. Older replies hold their pose. System reduced motion also holds the
current reply and guide still. No model download or host callback is needed.

Run `../../ziran/ziran/ziran run portrait.test.tsx` to inspect the idle, blink
and turn side by side. `guide.test.tsx` mounts the shared guide over the real
standalone chat with the composer as its target.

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
The guide has 109 language catalogs. The chat has ten catalogs.

```tsx
import {createTour} from "waozi/lumi/guide-tour";
import {Guide} from "waozi/lumi/guide-view";
```

Keep app-specific anchors, eligibility and saved-progress writes in the host.
The guide module has no Entity or Habits dependency. It uses `ziran/scroll` to
reveal the target.

## Local build

In `../../waozi/lumi`, install the pinned source snapshot. Keep local development
links consistent across the dependency graph when working on sibling packages.

```sh
../../ziran/ziran/ziran install
```

Run these commands from `Projects/ziran/ziran`.

```sh
PATH="$PWD/node_modules/.bin:$PATH" python3 tools/check-installed-types.py ../../waozi/lumi/tsconfig.json
./ziran check ../../waozi/lumi/lumi.tsx
./ziran run ../../waozi/lumi/lumi.tsx
ZIRAN_ANDROID_ABIS=arm64-v8a sh ../../waozi/lumi/android/build.sh build
```
