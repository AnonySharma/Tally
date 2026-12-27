# Tally: guide for coding agents

Read this whole file before changing anything. It holds the product rules, the architecture, how to build and check work on a real phone, every gotcha found so far, the release routine, and the working style the owner expects.

## 1. What Tally is

Tally is a native Android app (Expo SDK 58, React Native 0.88, TypeScript, plus a local Kotlin Expo module) that **forces the user to tag every UPI payment**. It reads UPI and bank notifications through a `NotificationListenerService`, so small payments that never produce an SMS are still caught. Everything stays on the device. The audience is Indian users with several bank accounts, cards and cash.

The product is one idea: "tag every payment". Balances, budgets, insights, the nightly check, recurring items and so on exist only to support that. **Do not add features the owner did not ask for.**

Package id `app.tally.spends`. Version lives in four places that must move together (see section 13). Repo: private `AnonySharma/tally` on GitHub; `origin` is that repo and nothing else.

## 2. Hard rules (never break these)

- **Privacy first.** The only network use is the **optional update check** (`src/updates.ts`; `updateCheck` in the config, off by default; one GET to the GitHub releases API, nothing from the phone in it). That is why `INTERNET` is declared in the manifest (and `REQUEST_INSTALL_PACKAGES`, for tapping Update; see the update section). Nothing else may use the network. No analytics, no crash reporters, no cloud backup (`allowBackup=false` plus `data_extraction_rules.xml`, which also excludes device transfer). From a notification only amount, merchant, app and time are stored, never its text. Never add anything that sends data off the device. Files leave the phone only when the user exports.
- **Never commit personal data**: real names, emails, bank account numbers, phone numbers, merchant history, UPI ids, device addresses, or machine paths. Test fixtures must be generic and obviously fake (the parser test uses `9876543210`). The only identity in the repo is the public handle `AnonySharma`.
- **Do not read SMS.** Bank SMS reach the app only as notifications from the messaging app. There is no SMS permission and there must never be one.
- **Never delete the user's real payments or add fake ones on their phone** while testing. The nightly check "preview" uses made-up sample payments that are display only and never stored. Do not enter the user's PIN or fingerprint to unlock the phone or the app.
- **No account numbers are stored or shown.** Card faces show name, kind and balance only.
- **Git identity**: commits are authored as `AnonySharma <56964985+AnonySharma@users.noreply.github.com>` (repo-local git config; run `git config user.email` before committing). Commit trailer: `Co-Authored-By: Claude <model name> <noreply@anthropic.com>` using whatever attribution the session's instructions give.
- **Push only when the owner asks**, and only to `origin` (the private repo). Never to any employer or other GitHub. **Do not cut a release (tag, GitHub release, version bump) unless asked.** Do not treat an ambiguous "yes" as approval of an optional extra.
- Money maths lives in `accounts.ts` (`mine`, `debit`, `balanceOf`, `liquid`) and `insights.ts`. Reuse them. Do not recompute `share ?? amount` ad hoc, and do not read `t.tag` for spending (use `lines()` / `spend()` / `tagLabel`).
- Parser changes need a case in `ParserTest.kt`. Any new rule that rejects or accepts notifications is a parser change.
- Prefer `rg`, `fd`, `jq` over grep, find, cat for searching.

## 3. Tech stack and repo layout

```
Tally/
  CLAUDE.md            this file
  README.md            public page: pitch, screenshots, features, privacy table (keep in step with the app)
  docs/                README images: hero.png, social-preview.png (upload in repo settings by hand), screenshots/*.png. All made from the web harness with made-up data; never use phone screenshots
  tools/make_icons.py          draws the app icon + adaptive/monochrome/splash into app/assets
  tools/sync_android_icons.py  copies those assets into the committed android res folders
  app/
    App.tsx            root: gates, layers, BackHandler, AppState, data loading
    index.ts, app.json, package.json, tsconfig.json
    assets/            icon.png, android-icon-*.png, splash-icon.png, author.png (About avatar)
    src/
      config.tsx       Config type, DEFAULT_TAGS (a large default category set) and DEFAULT_SECTIONS, parseConfig, withOthers, withoutCats, uniqueId, moveTags, learnedTag, suggestion, ConfigCtx/useConfig
      accounts.ts      balanceOf, mine, debit, liquid, safePerDay, cycleSpend/cycleStart, balanceTimeline, bankStyle (colours), isCard
      insights.ts      compute, subscriptions (repeat charges), habits (late-night, micro-spends), spend(), lines(), claims ("Owed to you")
      budgets.ts       per-category and per-section budgets; spend is bounded to the calendar month of `now`, so past months work
      history.ts       search + filters (period, account, section, amount range, dates; `parseDay`)
      summary.ts       the month bill
      recurring.ts     dueRecurring (catches up missed months, max 12), lastPosted
      exporter.ts      CSV (with balance_after, formula-injection guard) and JSON backup, parseBackup
      format.ts        rupees(), dates
      about.ts         APP_VERSION, AUTHOR, GITHUB_URL, REPO_URL, ISSUES_URL, PACKAGE_ID (leave a URL empty to hide its row)
      theme.tsx        tokens, THEMES, useStyles(mk), onPaper, mono font name
      ui.tsx           Text/TextInput (IBM Plex), Slip, Cap, Rule, Leader, Mark, Btn, IconBtn, Seg, Header
      components/      AccountIcon, AccountRow, AccountsEditor, AskEvery, BalanceCards, CategoryForm, CategorySplit, Donut, DragList, Keypad, NoteField, PaymentRow, SettingsKit, Sheet, SplitPanel, TagGrid
      screens/         Clear (home), Gate (tag queue), Nightly, Insights, History, Summary, Settings, Sheets (Add/Edit/Details), Onboarding, Setup, Intro, Lock
      screens/settings/  Organise (categories, sections, groups), Pages (nightly, theme, apps, budgets, recurring, guide, about), Help (FAQ, capture status)
    modules/tally-capture/   local Expo module
      src/index.ts     typed JS API + Txn/Account types
      android/src/main/java/expo/modules/tallycapture/
        TallyCaptureModule.kt  Expo bridge (28 functions/events)
        Parser.kt              notification text -> debit (pure Kotlin, JVM tested)
        Store.kt               SharedPreferences ledger/config/accounts JSON
        TallyListener.kt       NotificationListenerService
        Notifier.kt            our own notifications
        Review.kt              nightly alarm + ReviewReceiver + BootReceiver
        Upi.kt                 discovers installed UPI apps
        TallyWidget.kt         home-screen widget
      android/src/test/.../ParserTest.kt   the parser's unit tests
      android/src/main/res/    widget layout, drawables (incl. tally_notif.xml, the status-bar icon), colours (+ night variant)
    android/           COMMITTED prebuild (do not regenerate with `expo prebuild` casually: it holds manifest merges, icons, the signing config, gradle settings)
```

Stack: Expo SDK 58, RN 0.88, TypeScript (strict, `npx tsc --noEmit` must be clean), react-native-reanimated, expo-linear-gradient, expo-haptics, expo-local-authentication, lucide-react-native icons. Fonts: IBM Plex Sans and Mono bundled in `android/app/src/main/assets/fonts` (OFL 1.1).

## 4. Build, install, test

```
cd app && npm install
npx tsc --noEmit                                                     # must print nothing
cd android && ./gradlew :tally-capture:testDebugUnitTest assembleRelease -q   # silent on success, ~3-5 minutes cold
adb install -r app/android/app/build/outputs/apk/release/app-release.apk      # from repo root; also copied to app/build/outputs/apk/release/
adb shell am start -n app.tally.spends/.MainActivity
```
- A failed Kotlin build leaves the old APK in place and `adb install` will happily install it. Always read the Gradle output, never assume.
- `tsc` and the JS bundle are separate: the release build bundles JS, so a JS-only change still needs `assembleRelease`.
- Release APKs are universal (4 ABIs, about 91.7 MB) and signed with the committed debug keystore (`android/app/debug.keystore`). That is deliberate for a sideloaded personal app. Keep `reactNativeArchitectures=armeabi-v7a,arm64-v8a,x86,x86_64`.
- The module has its own JVM unit tests (`ParserTest.kt`). Run them through Gradle as above. There are no JS unit tests: logic is checked by `tsc`, the web harness and the phone.
- Icons: edit `tools/make_icons.py`, run it (needs Pillow), then **`python3 tools/sync_android_icons.py`**: the prebuild is committed, so assets alone never reach the APK.
- `BSD sed -i` on macOS needs `sed -i ''`. When a multi-line edit is awkward, use a short python script.

### Checking on a real phone (wireless adb)
- Pair/connect with `adb pair` / `adb connect <ip>:<port>`; the port changes every time wireless debugging restarts, so re-run `adb devices`.
- Before touching the phone: `adb shell dumpsys activity activities | rg topResumedActivity` and check the keyguard. **If another app is in front, or the screen is locked, the owner is using the phone: do not interfere.** After an install the package-update dialog may be on top; run `am start` for Tally.
- Screenshots come back at 1080x2424 but display at about 891x2000, so multiply viewed coordinates by about 1.21 before `adb shell input tap`. Prefer `uiautomator dump` (content-desc + bounds) over guessing coordinates: the app gives every pressable an `accessibilityLabel` ("Open <account>", "Settings", ...). Dump to the device then `adb pull`, since `exec-out` is unreliable for it. `run-as` does not work on release builds.
- Animations cannot be caught by `screencap` (too slow). Use `adb shell screenrecord --time-limit 3 --bit-rate 8000000 /sdcard/r.mp4`, tap while it runs, pull it, then `ffmpeg -vf fps=30,crop=...,scale=270:-1 frames/f%03d.png` and tile a few frames with PIL. Delete the recording afterwards.
- **Screenshots can contain personal data** (notification shade, home screen, other apps, real balances, the Accounts page). Avoid them, crop hard, or use redacted `uiautomator` checks. Delete every phone screenshot and recording once viewed. Balances are hidden by default on the home screen (the eye), which is why home-stack frames are usually safe.
- Keep temp files (frames, scripts, harness) out of the repo: use a scratch directory.

### The web harness (not in the repo)
UI work is first checked in a throwaway react-native-web harness: esbuild bundles `app/App.tsx` with aliases that swap `react-native` for `react-native-web`, the native module for a mock (`shims/tally.ts` with generic fake accounts/payments), reanimated for a small shim, plus `expo-*`/`lucide`/font shims; Playwright (Chromium, 411x~920 viewport at 2x) drives scenes by `aria-label` (`tap('Settings')`, `click('[aria-label^="Accounts"]')`) and writes PNGs. Notes if you rebuild it:
- The reanimated shim's `useSharedValue` must re-render on assignment (a static ref leaves pop-ups at opacity 0), and it needs an `Easing` export.
- Loaders: `.png` as dataurl, `.ttf` as file. Query string `?s=home&theme=light` selects start screen/theme.
- Console errors like "React does not recognize the `accessibilityElementsHidden` prop" are harmless web-only noise.
- The harness proves layout, not performance, keyboard behaviour or gesture feel; confirm those on the phone.

## 5. App flow and navigation

- `App.tsx` screen chain: Intro -> Setup (permissions) -> Onboarding (accounts) -> Gate (tag queue, blocks the app until every payment is tagged) -> Nightly check (when due) -> home (`Clear`), with Insights / Settings / History / Summary / Preview / Intro as **layers** on top.
- `App.tsx` keeps a `layers` stack (`'settings' | 'insights' | 'preview' | 'intro' | 'history' | 'summary'`); one `BackHandler` pops it. When Settings is the top layer it first calls `settingsBack.current?.()` (Settings' own page stack), and only closes if that returns false.
- The `Gate` is intentionally unskippable: its purpose is the product. Quick-add (`tally://add`), the widget "+" and the FAB open the Add sheet; `wantAdd` carries that request across app start.
- `App.tsx` reloads `txns`/`accounts`/`config` when the native module emits `changed` (Store.onChange) and when the app returns to the foreground.
- App lock (`Lock.tsx`, `expo-local-authentication`, `config.lock`) covers the app on start and when it returns from the background. `config.hideBalances` (default on) re-hides balances on open/background.

## 6. Native module (Kotlin)

**Storage** (`Store.kt`, SharedPreferences file `tally`): `txns` (JSON array, capped at `MAX = 20000` rows because dropping rows makes balances drift), `config` (opaque JSON from JS), `accounts` (raw JSON array), flags `track` (default true) and `quickadd` (default false). `saveConfig`/`saveAccounts` store the raw JSON and call `onChange` (-> JS `changed` event, widget refresh). `restoreTxns` sanitises every row (`sanitize`) and returns how many were kept. `delete` backs History delete. `patch` updates `refund`/`settled`. `setParts`/`cleanParts` store multi-category splits. `todaySpend` feeds the widget/nightly total and skips transfer categories. `isDuplicate` merges only on equal refs or tight same-source windows; two different UPI apps are never merged.

**Capture** (`TallyListener.kt`): receives every posted notification once the user grants notification access, hands title+text to `Parser.parse`, and keeps only the parsed amount, merchant, app, ref and time (the text is discarded). If `Store.tracking` is false it ignores everything. It also re-posts our two standing notifications when the user swipes them away (`onNotificationRemoved`, only REASON_CANCEL / CANCEL_ALL so our own `cancel()` is not undone; needs notification access).

**Parser rules** (`Parser.kt`, pure, ~100 lines of tests): keeps completed debits only. Rejects credits/incoming money ("Ravi paid you", refunds, reversals, cashback credited), OTPs, payment requests/collect requests, failures, pending, reminders, scheduled AutoPay, dues/overdue bills, and offer sentences (promo text is cut out before parsing so a real payment that mentions cashback survives). Payments from messengers, mail and browsers (`NOT_PAYMENT_APPS`: WhatsApp, Telegram, Signal, Truecaller, Gmail, Chrome, Messenger, Instagram) are rejected even though they can open `upi://pay`. Known UPI apps are in `UPI_APPS` (GPay, PhonePe, Paytm, BHIM, CRED, super.money); `Upi.kt` discovers other installed UPI apps at runtime by asking who handles `upi://pay` (`Parser.dynamic`), which needs the `<queries>` block in the module manifest. The super.money package id is unverified.

**Our notifications** (`Notifier.kt`): per-payment "tag this" notification, the "N to tag" summary (id 1) and the optional quick-add notification (id 2, opens `tally://add`). All use the small icon `R.drawable.tally_notif` (four tally strokes with a strike, in `res/drawable/tally_notif.xml`; it must match the app mark: four strokes).

**Nightly check** (`Review.kt`): `setAlarmClock` at the chosen time, re-armed by `BootReceiver` on boot and on `MY_PACKAGE_REPLACED`; `fire` shows a full-screen intent / overlay. Newer Android throws SecurityException without `USE_EXACT_ALARM` (declared in the module manifest) and `Review.schedule` catches it: **a throw here crashes the app on every launch**. `lockScreen(on)` toggles show-when-locked for the check only.

**Widget** (`TallyWidget.kt`): a paper-slip styled widget (light/dark via `values-night`) showing today's spend and the pending count, with a "+" button that opens Add.

**JS API** (`modules/tally-capture/src/index.ts`): `listTxns`, `classify`, `addManual` (accepts `ts` to backdate recurring posts), `setParts`, `deleteTxns`, `patchTxn` (`refund`, `settled`, `ts`: the date can be edited, never into the future), `restoreTxns`, `loadConfig/saveConfig`, `listAccounts/saveAccounts`, `hasAccess`, `openAccessSettings`, `openAppInfo`, `isTracking/setTracking`, `isQuickAdd/setQuickAdd`, `scheduleReview`, `canOverlay`/`canFullScreen` (+ settings openers), `lockScreen`, `installedUpi`, `saveToDownloads`, `onChanged`. **Android gotcha: do not put `selectTextOnFocus` on a text field that is focused from code** (the Add sheet's title lost its first typed character; removing it is the suspected fix, not yet confirmed on a device). **An Expo native `Function` takes at most 8 arguments**: pass JSON for anything bigger. Adding a native function means updating `TallyCaptureModule.kt`, the `TallyNative` interface and the exported wrapper.

## 7. Data model

- `Txn`: `id`, `amount`, `merchant`, `app`, `ts`, `source` ('notif' | 'manual'), `tag` (category id or null = untagged), `account` (id or null), optional `share` (my part; equals `amount` unless a group bill), `parts` (multi-category split: lines add up to `amount`, `tag` is the biggest), `group` (split group name), `note`, `ref`, `refund` (money that came back), `settled` (friends paid back the non-mine part).
- `Account`: `id`, `name`, `kind` ('bank' | 'cash' | 'card'), `base` + `asOf` (balance as typed, and when), `marks` (earlier `(ts, base)` pairs pushed whenever a balance is re-set), and for cards `cycle` (statement day 1-28), `cap` (limit), `goal` (optional spend target). `icon` (ids in `ACCOUNT_ICON_IDS`, pictures in `AccountIcon.tsx`) is separate from `kind`: existing accounts have no icon (null) until chosen; new ones start with the icon matching their kind.
- `Config` (`config.tsx`, parsed defensively by `parseConfig`): `tags` (categories: id/label/icon/color), `sections` (chips of categories; each has its own generated "Other" category via `withOthers`; `moves: true` marks money-movement sections), `groups` (split group names), `groupPeople` (remembered head-count per group), `hints` (merchant -> category), `review` (nightly), `theme`, `introSeen`, `budgets` + `sectionBudgets`, `recurring`, `payday`, `hideBalances`, `lock`, `askEvery` (merchant keys always asked), and so on. New fields need a default in `DEFAULT_CONFIG` and tolerant parsing so old backups still load.
- Balances **derive from txns**: `balanceOf(account, txns)`. Deleting a payment restores the balance. Money received is not tracked, so after salary lands the user re-sets a balance; each re-set starts a new stretch.

## 8. Money logic worth knowing

- Transfers and card bills: a section with `moves: true` (default "Money Moves", `moveTags(config)`) is not spending. Insights, the nightly total, the widget (`Store.todaySpend`) skip its categories, but balances still move.
- Account balances: `base` is true at `asOf`, which the user can set in the account's detail (a `DateField`, "Balance as of"; default now). Typing a new base without picking a time re-bases from now. Only payments after `asOf` move the balance, so back-dating it brings older payments into the figure.
- Credit cards: `base` is what the card **owed** at `asOf` (set in the card editor as "owed right now", or by tapping the card face). `owed(a, txns)` = base + card purchases since `asOf` - transfers into the card since `asOf`, floored at 0; that is the card face's figure. `cycleSpend`/`cycleStart` (gross, payments do not reduce it) drive the limit/goal meters. Card spends never lower `liquid()`, which is what the home total and "safe per day" use. `safePerDay` = liquid money minus the cards' `owed`, over the days to payday (`config.payday`, set on the Budgets page): a rough guess because income is not tracked. Paying a card bill from a bank is not matched to the card (that is backlog #22).
- Group bills: `share` is my part; `gap = amount - share` goes to the "Owed to you" claims bucket (ungrouped key `''`), cleared by `settled`. Split asks the head-count and remembers it per group.
- Refunds reduce what a payment cost (`refund`); the parser rejects incoming refund notifications, so refunds are entered by hand.
- Recurring: `dueRecurring` returns every missed month (max 12) stamped on its own day; `last` is the last month posted; new items start from `lastPosted`. Posts are `addManual` with a backdated `ts`.
- Deleting categories or sections goes through `withoutCats` so tags, sections, budgets and recurring items never point at a missing id. New ids come from `uniqueId`.
- "Always ask" (`askEvery`, `suggestion()`): learned/suggested categories are only pre-selected; the owner still confirms. `learnedTag` learns from history.
- History filters: amount range and dates are typed text (`Filters.min/max/from/to`, parsed by `parseDay`); unreadable values are ignored rather than blocking the list.
- Balance history: `balanceTimeline` gives each payment's balance-after, written to the CSV as `balance_after`.

## 9. Design philosophy

Tally is one idea carried through a handful of consistent metaphors. When you design anything new, check it against these before writing code. Most of them came from the owner correcting a first attempt.

**1. Friction is the product, and it is spent only where it belongs.** The app exists to make a person stop and tag every UPI payment, so the tag queue (`Gate`) cannot be skipped and the nightly check is full-screen. Everything else must be *low* friction so that the one forced step feels worth it: one-handed, few taps, sensible defaults (learned and suggested categories, remembered head-counts, remembered groups, the last-used account), no confirmation dialogs for harmless actions, and an obvious "all tagged" reward state. Never add a second thing the user is forced to do. Never add a way around the first.

**2. The receipt is the metaphor, and it is literal.** The app is a dark desk with paper slips lying on it. Slips have a torn zigzag edge, dotted leaders between a label and its figure (`Leader`), double rules, mono caps captions (`Cap`), a rubber-stamp "ALL TAGGED", a barcode-like footer and a ticket number. Money figures are always mono (IBM Plex Mono); words are IBM Plex Sans. Hierarchy comes from weight, size and caps, not from boxes, shadows or colour fills. The brand mark is four ink strokes struck through by a gold line (a tally of five): the app icon, the in-app `Mark`, the About hero and the status-bar notification icon must all show **four** strokes plus the strike. When in doubt, ask "would this look right printed by a till?" If a new screen looks like a generic Material or iOS settings list, it is wrong.

**3. Motion is physical, honest and short.** An element that leaves a place should visibly come from that place and leave the place marked as empty: an account card is drawn out of its own strip, from behind the cards in front of it, rises to the middle of the screen over a dimmed backdrop, and the wallet keeps an empty slot until it is put back; closing plays it in reverse. Durations are about 300-450 ms with cubic easing; fades are shorter. No springs, no bounce, no overshoot, no decorative looping animation. Motion explains where something went or came from; it is never there to look clever. If you cannot say what the motion explains, cut it. Verify motion on the phone with a screen recording, because a still screenshot cannot show it.

**4. One thing per surface; nothing scrolls inside something that scrolls.** A page has one purpose and one vertical scroller. Forms are full pages with a Back header, a pinned footer and keyboard clearance, not cramped bottom sheets. Sheets are only for quick, small, thumb-reach actions (Add). Never nest vertical scrollers: grow the content and let the page scroll, or paginate. A floating menu that must be capped is the single scroller in its own surface.

**5. Progressive disclosure by frequency.** Ask "what does most of the people use most of the time?" and put exactly that on the main page; group the rest into a few named menus (Capture, Data, Help and about). Do not push everything out onto the page (long and boring) and do not bury everything in sub-menus (empty and tedious). Two or three rows inside a group page is a smell: merge groups or promote the rows. Switches that people flip often sit on the page itself; editors open their own page; rarely used actions live one level down.

**6. Thumb reach.** The owner uses a tall phone one-handed. Primary actions sit in the lower half: the Add sheet is bottom-anchored, the FAB is bottom-right, holding the FAB and sliding onto a section opens Add in that section, and the wallet's pop-up card lands in the middle, clear of the keyboard. Top-of-screen controls are for navigation (Back, History, Insights, Settings), never for the main task.

**7. Privacy is a visible feature, not a footnote.** Balances are hidden behind an eye by default each time the app opens and whenever it goes to the background, and a hidden balance stays hidden while it is edited. No account numbers exist anywhere in the UI. The app has no network use except that opt-in update check, and says so in plain words (About, FAQ, Setup guide) because trust is part of the product. A design that would be better with a network call is not allowed to have one.

**8. Honest numbers.** Never show more certainty than the data has. "Safe per day" is labelled as a rough guess because income is not tracked; balances before the last re-set cannot be reconstructed, and the app says so; the owner re-sets a balance when salary lands. Show counts, ranges and "None" instead of invented values. Sample data in previews is clearly sample and is never stored. When something is unknown, prefer an empty state with one clear next step over a chart of nothing.

**9. Plain words, Indian context.** Copy is short, concrete and kind: say what happened and what to do next ("Open App info, tap the menu, choose Allow restricted settings"), not what the code did. No jargon, no exclamation marks, no emoji, no marketing tone. Use the user's own vocabulary: UPI, GPay/PhonePe/Paytm/BHIM/CRED, rupee amounts with the ₹ sign, cash, cards and bills, "tag", "section", "group". Labels are nouns for things and verbs for actions. Error and empty states always offer the way forward.

**10. One component per job, tokens not colours.** Reuse `Slip`, `Row`, `Page`, `FormSheet`, `Sheet`, `TagGrid`, `Btn`, `Cap`, `Rule`, `Leader`, `Header`, `Toggle`. If two screens need the same thing, extract it; do not fork a near-copy. Colours, radii and fonts come from `theme.tsx` tokens through `useStyles(mk)`, which is how light, dark and auto themes stay right for free. The only fixed colours are category colours (user data) and the gradients on account card faces (always dark enough for white text, so they ignore the theme). Radii are small (4-6 px on controls, 14-16 px on cards); strokes are 1-1.5 px lines, not blobs.

**11. Accessible by construction.** Every pressable has an `accessibilityRole` and a descriptive `accessibilityLabel`; toggles use `role="switch"` with checked state; targets are at least about 44 px; text contrast holds in both themes; dynamic status messages use live regions. These labels also make the screens drivable by `uiautomator` and the web harness, so they are part of how we test. A full TalkBack pass is still backlog #23.

**12. Decide, then show.** When the owner delegates a design choice ("decide properly"), make the call using these principles, build it, show the result, and explain the reasoning briefly. When a choice is large or irreversible (new navigation, removing a feature, a new permission), explain it first and get approval. When their feedback is about a *feeling* ("looks boring", "doesn't come out like a wallet"), find the physical or structural reason behind it rather than tweaking spacing.

**What we do not do:** feature creep beyond tagging; dashboards for their own sake; gamification, streaks or badges; ads, upsells, accounts or sync; dark patterns; pull-to-refresh spinners for local data; skeleton screens (everything is local and instant); decorative gradients (except account cards, which are the one place colour carries identity); icons without a label where meaning is not obvious.

## 10. UI: the "bill" look

The whole app is a desk with paper receipts on it. Keep it; the owner likes it and asked to double down.
- The desk is the app background; content sits on `Slip` (`ui.tsx`: paper colour, torn zigzag bottom edge) which switches children to paper colours via `onPaper`. **Content inside a `Slip` needs paper styles**: write a child component that calls `useStyles(mk)`, or `useStyles((t) => mk(onPaper(t)))`. A style object built outside the Slip gets desk colours and is unreadable.
- `Text`/`TextInput` come from `src/ui` (IBM Plex). Figures use the `mono` font. Section captions use `Cap` (mono, caps, letter-spaced). Dotted leaders (`Leader`/`Rule`) are drawn as clipped text because dotted borders render solid on Android.
- Use theme tokens through `useStyles(mk)`; never hard-code colours. Exceptions: category colours (data), and account card faces, which are gradients from `bankStyle` that are always dark enough for white text.
- Motion: short fades and timing animations. No springs, no bounce.
- **No nested vertical scrollers anywhere** (the owner called this out). A screen or form has one vertical scroller. `TagGrid` is a plain `View`; the only horizontal scrollers are tab/chip strips. The one capped list is `Clear.tsx`'s floating section dial menu (single scroller) and `Sheet`'s height cap.
- Sheets (`components/Sheet.tsx`) lift themselves above the keyboard; pass `onBack` to step back inside one on hardware Back. The Add sheet is bottom-anchored for thumb reach. Add/edit **forms** (category, section, group, recurring) are not sheets: `FormSheet` in `SettingsKit` is a full-screen `Modal` page with a Back header, keyboard-aware padding and a pinned footer (`scroll={false}` for forms that manage their own scroller).
- Drag lists (`DragList.tsx`) use fixed row heights. Reordering inside a section reorders `section.tags`.
- Accessibility: pressables carry `accessibilityRole` and `accessibilityLabel` (the phone-driving tricks above depend on them). A full TalkBack pass is backlog #23.

### Home (`Clear.tsx`) and the account stack (`BalanceCards.tsx`)
- Home shows today's slip (receipt of tagged payments, total, "ALL TAGGED" stamp), the accounts card stack, budgets, and the FAB. Holding the FAB and sliding onto a section opens Add in that section.
- Accounts are a **wallet**: every account is a name-and-amount strip in a fixed order (`strip` height `PEEK + 14`, each overlapping the next by 14, later strips on top via `zIndex`). Tapping one (`lift`) measures the strips with `measureInWindow` and opens `Popup` (an RN `Modal`).
- `Popup` animation (shared value `p`, 420 ms out / 300 ms back, cubic): the card starts exactly on its strip (same top/height/width), rises and unfolds (`top`, `height`, `opacity` interpolated) to the vertical middle of the screen (clamped above the keyboard when a balance is being typed), over a dimmed backdrop. It comes out **from behind the strips in front of it**: `FrontStrip` draws dimmed copies of the strips after it above the card and fades them out as it pops forward. The wallet keeps an **empty slot** (`s.slot`) where the card was until it goes back. Backdrop tap, the Back key or `close()` reverses it.
- Balance editing and the eye live on the pulled-out card (`Face`); the figure is tapped to edit (no pencil); each row and the total have an animated eye. A hidden balance stays hidden while edited (the box starts empty). Revealing is never saved.
- `Stack` keeps a ref per strip; `Popup` takes `at` (its own strip's rect) and `front` (rects of later strips).

### Settings (`Settings.tsx`)
One scrolling home of everyday things under a capture-status row ("Catching your payments" / "Not catching payments", re-read on app foreground): **Money** (Accounts and balances, Recurring payments, Budgets and payday, Insights), **Tagging** (Categories & sections, Nightly check), **Privacy and look** (Hide balances, App lock and Check for updates switches, Theme). Rarely used things sit behind a **More** slip of three menus: **Capture** (Track from notifications, Quick-add notification, Payment apps), **Data** (Export CSV, Full backup, Restore; its status message shows on that page), **Help and about** (Setup guide, Check capture status, FAQ and fixes, About and privacy, Check for updates now). About is also the footer. Editors open their own page through a page stack (`stack: Page[]`, `go`/`back`; `backRef` lets App ask Settings to step back first). The accounts page embeds `AccountsEditor` with a pinned Save. Leaf pages: `settings/Organise.tsx`, `settings/Pages.tsx`, `settings/Help.tsx`; shared pieces in `SettingsKit.tsx` (`Page`, `Row`, `Toggle`, `FormSheet`). **About** is redesigned: hero, "Made by" card with the bundled avatar `assets/author.png` (the app has no network, so images must be bundled), a Privacy slip, and "The app" links. Restore needs a second tap to confirm.
The owner's rule for Settings: keep what most users touch often on the page, group the rest into menus; do not hide everything and do not dump everything.

### Other screens
- `Gate`: tag queue (pick account or cash, category via `TagGrid`, optional note, split/group/parts). `Nightly`: full-screen end-of-day review. `Insights`: spend, habits, subscriptions, claims. `History`: search, filters, long-press to select then delete (`Tally.deleteTxns`). `Summary`: the month bill. `Intro`/`Setup`/`Onboarding`: first run (permissions need the "Restricted setting" workaround for sideloaded APKs).
- Account editor (`AccountsEditor`): lists existing accounts first, then "Add another"; re-setting a balance pushes the old `(asOf, base)` onto `marks`; kind and icon pickers; card fields.

## 11. Gotchas (each one cost time once)

- Sideloaded APKs hit Android's "Restricted setting" for notification access: App info -> menu -> Allow restricted settings. The in-app guide and FAQ say so.
- Standing notifications ("N to tag", quick-add) can be swiped away on Android 14+; the listener re-posts them (needs notification access).
- Backup: `allowBackup=false` plus `data_extraction_rules.xml` exclude everything including device transfer. Do not weaken this.
- The release keystore is the debug one on purpose (sideloaded personal app); updating over an install works because the key is stable. Changing the signing key forces an uninstall, which wipes the ledger.
- `adb install -r` keeps data. A fresh install after uninstall loses everything: never uninstall on the owner's phone.
- Manifest: `MainActivity` is `showWhenLocked`/`turnScreenOn` for the nightly check; JS turns it off again outside the check with `lockScreen`.
- Expo module function arity limit is 8 (see section 6). Native `saveAccounts`/`saveConfig` store raw JSON: JS owns the schema, so keep parsing tolerant.
- Reanimated shared values read in a Modal: the Modal content mounts on the next frame; the first frame can flash, so initial opacity is 0 and fades in.
- `Pressable` refs for `measureInWindow` need `collapsable={false}`.
- Keyboard: `useKeyboardReveal` (in `BalanceCards.tsx`) is still used by Clear/Nightly for their scroll padding; the popup card handles its own keyboard clearance.
- The popup `Face` is a plain `View` on purpose: the card measures its own height (`onLayout`) to know where to stop, so avoid layout-animation wrappers around it.
- Windows/IDE paths and device addresses must never be written into committed files.

## 12. Verification checklist before saying "done"

The owner has twice been told UI was finished when screens were missing. So:
1. `npx tsc --noEmit` clean.
2. Gradle build clean (and `ParserTest` passes if the parser changed).
3. Look at **every screen you touched** in the harness, dark and light where colours matter; look at the real phone for gestures, keyboard, animation (screenrecord), and anything that depends on real Android behaviour.
4. State plainly what was and was not seen on the phone. Do not say "done" for views you did not look at.
5. Delete temporary screenshots/recordings. Do not leave phone state changed (settings toggled, test payments added).
6. Update this file and `README.md` if behaviour, layout or rules changed.

Things not yet verified on a real phone (as of this writing): Insights Habits, "Owed to you", the Add sheet's split, the account icon picker, credit-card editing, the widget, the quick-add notification, the `balance_after` CSV, the Nightly keyboard reveal, closing animation of the account card. There is no Kotlin test for `Store.cleanParts`.

## 13. Releases

Only when the owner asks. Current release: v1.0.3 (v1.0.2, v1.0.1 and v1.0.0 before it); the repo may have more local commits than the latest tag.
1. Bump the version everywhere: `app/app.json` (`version`, `android.versionCode`), `app/android/app/build.gradle` (`versionCode`, `versionName`), `app/src/about.ts` (`APP_VERSION`), and `README.md` if it mentions it. versionCode must increase.
2. `npx tsc --noEmit`, then the Gradle build (section 4); install on the phone and sanity-check start-up (a crash on launch has happened twice: nightly alarm, bad config parse).
3. Commit, push to `origin`, tag `vX.Y.Z`, then `gh release create vX.Y.Z --repo AnonySharma/tally` with the APK renamed `Tally-vX.Y.Z.apk` as the asset (universal, about 91.7 MB) and notes shaped like earlier ones (Added / Changed / Fixed and hardened / Notes). Use the `gh` CLI, never the employer's GitHub.
4. Releases stay universal (4 ABIs). Do not ship an ABI-split build.

## 14. Backlog and known gaps

- #22 Destination account on own-account transfers: **built** (uncommitted until the user asks; not yet tried on the phone). `Txn.to` (set only through `patchTxn`/`Extra.to`, never an 9th native arg). `balanceOf` adds `credit(t)` to the destination, `owed` subtracts what was paid into a card, `balanceTimeline` follows (a card's `balance_after` is what it owes). The destination is asked for in the Gate (a step after picking a money-moves category), the Add sheet and the Edit sheet, and is optional ("Not one of my accounts"). History shows "SBI → HDFC"; the CSV has `to_account`.
- #23 Accessibility pass with TalkBack. Not started.
- #24 Verify the capture/accuracy/money batches with real notifications; blocked until the owner makes a real small payment. Do not fake payments.
- Credit card accounts, cycle, cap, safe-per-day: implemented; phone verification of card editing still pending.
- Money received is not tracked (no income), so "safe per day" is a rough guess.
- The super.money package id is unverified.

## 15. Working style the owner expects

- **Explain big plans first and get approval before implementing** ("explain the tasks first, I approve then implement"). Small, clearly requested changes can just be done. When the owner delegates a design decision ("decide properly"), decide, then show it.
- Do not claim UI is done until you have seen every screen (harness plus phone). Report honestly, including gaps.
- In their words "groups" can mean sections (the chips of categories), not split groups: confirm ambiguous terms.
- They think like a user of a real wallet/receipt: animations should be physical (a card comes out of its sleeve, behind the cards in front, leaving a gap), forms should be full pages, nothing should scroll inside something that scrolls, and an icon should match the brand mark exactly (four tally strokes).
- Keep screenshots of personal screens out of conversation; do not touch the phone while they are using it.
- Keep replies short and plain; give a recommendation instead of an option list; end with the next concrete step (push? release?) as its own question.
- The owner's phone is the test device. Never push or release without being asked, and check `git status` and `git log origin/main..HEAD` before reporting what is local.

### Update check (built, uncommitted until the user asks)
Opt-in (`config.updateCheck`, off by default; Settings > Privacy and look). `src/updates.ts` `latestRelease()` does one GET to `api.github.com/repos/AnonySharma/tally/releases/latest` (8 s timeout, `'none'` on 404, `'error'` on any failure, failures are silent). `App.tsx` checks on open and again on return to the app after 6 h (`autoCheck`), and shows `components/UpdateSheet.tsx` (version, the release notes with Markdown flattened to plain lines by `plainNotes`, View release / Later / Skip it; the skipped version is `config.updateSkip`). The sheet waits for the tag queue, nightly check and app lock to be out of the way. Settings > More > Help and about has "Check for updates now" (works even with the switch off, since the user asked). If the release has an `.apk` asset whose API `digest` is `sha256:<64 hex>`, `latestRelease` also returns `apk {url, sha256, size}` (the url must be under `github.com/anonysharma/tally/`, case-insensitively) and the sheet's button becomes **Update**: native `ApkUpdater` (`modules/tally-capture/.../ApkUpdater.kt`) enqueues a `DownloadManager` download into the app's external Download folder, `apkProgress` is polled every 400 ms, the file's SHA-256 is verified (mismatch deletes it), then `apkInstall` fires `ACTION_VIEW` through `TallyFileProvider` (authority `<applicationId>.tallyfiles`) so Android's own installer takes over; if install-from-this-app is not allowed yet it opens that settings page and the sheet says to tap Install again. Without an asset or digest the sheet only offers View release. Declared for this: `REQUEST_INSTALL_PACKAGES` (module manifest). Limits: the update only installs if signed with the same key (the release key is the public debug keystore, see above), and the checksum comes from the same GitHub response as the file, so it guards against corruption, not against a compromised repo. Releases must upload exactly one `.apk` (the universal build). It only works while the repo is **public** (a private repo's API answers 404, which shows as "No release found"). `INTERNET` is now declared in the manifest and `app.json` no longer blocks it. Write release notes (the GitHub release body) for people: they are what the sheet shows.
