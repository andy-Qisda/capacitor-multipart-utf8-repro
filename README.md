# CapacitorHttp (Android): non-ASCII multipart/form-data file and field names are garbled

Minimal reproduction for a Capacitor Android bug: with `CapacitorHttp` enabled, uploading a
`FormData` whose file name or field name contains non-ASCII characters (Chinese, Japanese,
accented Latin, emoji, ...) sends a corrupted `Content-Disposition` header. The server receives
one byte per character instead of the UTF-8 bytes.

- Capacitor: `@capacitor/core`, `@capacitor/cli`, `@capacitor/android` **8.7.2**
  (the same code is still on `main` / 9.2.1)
- `capacitor.config.json`: `plugins.CapacitorHttp.enabled = true`
- Platform: Android only. iOS and the web build send UTF-8 correctly.
- Upstream issue: https://github.com/ionic-team/capacitor/issues/8833
- Fix: https://github.com/ionic-team/capacitor/pull/8834

## What the app does

`src/main.js` builds this form and sends it with `fetch()`:

```js
const form = new FormData();
form.append('備註', 'hello');
form.append('file', new File(['hello'], '電子發票.txt', { type: 'text/plain' }));
await fetch(url, { method: 'POST', body: form });
```

`server/echo-server.mjs` is a dependency-free Node server that prints every
`Content-Disposition` line of the raw request body, plus its bytes in hex, and returns the
same text to the app.

## Steps to reproduce

```bash
npm install
npm run build
npx cap sync android

# terminal 1: echo server on port 3000
npm run echo-server

# terminal 2: run on a device or emulator
npx cap run android
```

The default URL in the app is `http://10.0.2.2:3000/upload`, which reaches the host from the
Android emulator. On a USB device, run `adb reverse tcp:3000 tcp:3000` and change the URL to
`http://localhost:3000/upload`. (`android:usesCleartextTraffic="true"` is set in
`AndroidManifest.xml` only so the app can reach this local HTTP server.)

Tap **Upload 電子發票.txt**.

## Expected result

The headers arrive as UTF-8, the same way a browser or Node's `fetch()` sends them
(`npm start` and open the page in a desktop browser to compare):

```
Content-Disposition: form-data; name="備註"
  hex: ... 6e 61 6d 65 3d 22 e5 82 99 e8 a8 bb 22

Content-Disposition: form-data; name="file"; filename="電子發票.txt"
  hex: ... 66 69 6c 65 6e 61 6d 65 3d 22 e9 9b bb e5 ad 90 e7 99 bc e7 a5 a8 2e 74 78 74 22
```

## Actual result (Android, CapacitorHttp enabled)

Echo server output from a physical Android 10 device (debug build of this app):

```
Content-Disposition: form-data; name="�;"
  hex: ... 6e 61 6d 65 3d 22 99 3b 22

Content-Disposition: form-data; name="file"; filename="�P|h.txt"
  hex: ... 66 69 6c 65 6e 61 6d 65 3d 22 fb 50 7c 68 2e 74 78 74 22
```

Each character is cut down to its low byte: `電子發票` (U+96FB U+5B50 U+767C U+7968) arrives
as `fb 50 7c 68`, and `備註` (U+5099 U+8A3B) as `99 3b`. Servers cannot recover the original
names. File content and field values are not affected.

## Cause

`android/capacitor/src/main/java/com/getcapacitor/plugin/util/CapacitorHttpUrlConnection.java`,
`writeFormDataRequestBody()`, writes the two `Content-Disposition` lines with
`DataOutputStream.writeBytes(String)`, which discards the high eight bits of every `char`.
The field value on the next line is already written with `getBytes(StandardCharsets.UTF_8)`,
and iOS (`CapacitorUrlRequest.swift`) uses `.data(using: .utf8)` for the same headers.

Writing those two lines with `os.write(... .getBytes(StandardCharsets.UTF_8))` fixes it. With that
change applied to `node_modules/@capacitor/android`, the same device sends the expected bytes above.
