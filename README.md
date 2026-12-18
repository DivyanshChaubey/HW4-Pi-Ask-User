# ask_user for Pi

Give the person using Pi a say when an important choice is still open.
The extension uses Pi's native selector and text input. It never chooses a default on dismissal.

## Run

Use Node.js 22.19+ or 24 and npm. From the repository root run

```sh
npm ci
npm test
npm run demo
```

The offline demo uses the pinned Pi SDK, a terminal UI adapter and Pi's scripted
Faux provider. It needs no API key. Try 2 to route a locked account to Identity
Support, 1 to confirm recovery, 4 to type a response, or Enter to cancel.
The second model turn reads the actual tool result. All ticket changes are simulated.

## Use with an interactive model

With a configured Pi provider, start the pinned CLI from this directory.

```sh
npx pi -e ./ask-user.js
```

If needed, use `/login` in Pi. Try the following prompt.

> Draft a VPN ticket update. Use ask_user to ask whether access is restored,
> the account is locked, or the connection still fails. Only mark it resolved
> after explicit confirmation. Otherwise keep it open.

## Tool contract

Pass a nonblank `question` and optionally an array of nonblank `options`.
Omitting the list or passing an empty list opens free text directly.
With choices, the final menu item opens custom input. The tool returns the
same object in `details` and as JSON text for the model.

```json
{"status":"answered","answer":"Account locked","source":"option"}
```

Typed answers use `source` of `custom`. A dismissed prompt, empty response or
abort returns `cancelled`. A missing interactive UI returns `unavailable`.
Both have null answer and source. Pause dependent work in either case.
Never request passwords or one-time codes. Answers enter the model transcript.

The tests exercise both UI paths, cancellation, missing UI, aborts, label
collisions and a complete Pi agent turn. The VPN example is separate from
the generic extension.
