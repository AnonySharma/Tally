# Tally: guide for coding agents

Tally is a native Android app (Expo SDK 58, React Native 0.88, TypeScript, plus a local Kotlin module) that forces the user to tag every UPI payment. It reads UPI and bank notifications through a NotificationListenerService, so small payments that never produce an SMS are still caught. Everything stays on the device.

## Layout
- `app/App.tsx`: root. Screen chain: Intro -> Setup (permissions) -> Onboarding (accounts) -> Gate (tag queue, blocks the app) -> Nightly check -> Insights / Settings / Clear (home).
- `app/src/`: screens, components, `config.tsx` (user config, parseConfig, learnedTag), `accounts.ts` (balanceOf, mine, debit), `insights.ts` (compute, subscriptions), `budgets.ts` (spend is bounded to the calendar month of `now`, so past months work), `history.ts` (search and filters), `summary.ts` (month bill), `recurring.ts`, `theme.tsx` (tokens and `useStyles`), `exporter.ts`.
- `app/modules/tally-capture/`: Kotlin module. `Parser.kt` (pure, JVM tested), `Store.kt` (SharedPreferences JSON ledger, `delete` for History delete), `TallyListener.kt`, `Notifier.kt`, `Review.kt` (nightly alarm), `Upi.kt` (UPI app discovery), `TallyWidget.kt`. JS API in `src/index.ts`.
- `app/android/`: committed prebuild. `tools/make_icons.py`: regenerates `app/assets` icons.

## Commands
```
cd app && npm install
npx tsc --noEmit                                   # typecheck, must be clean
cd android && ./gradlew :tally-capture:testDebugUnitTest assembleRelease -q
adb install -r app/build/outputs/apk/release/app-release.apk
adb shell am start -n app.tally.spends/.MainActivity
```
The phone must be awake and unlocked for adb installs and screenshots.

## Rules
- Privacy first. No internet permission (it is removed in the manifest), no analytics, no cloud backup (`allowBackup=false`). Only amount, merchant, app and time are stored from a notification, never its text. Do not add features that send data off the device.
- Never commit personal data: real names, emails, bank account numbers, phone numbers, merchant history, or machine paths. Test fixtures must be generic. Commits use the repo-local git identity; check `git config user.email` before committing.
- Do not read SMS. Bank SMS reach the app only as notifications from the messaging app.
- Do not add features the user did not ask for. The product is "tag every payment".
- Money maths lives in `accounts.ts` (`mine`, `debit`, `balanceOf`) and `insights.ts`. Reuse them, do not recompute `share ?? amount` ad hoc.
- Look: the "bill" theme. The desk is the app background and paper slips lie on it (`Slip` in `src/ui.tsx`, which switches children to paper colours via `onPaper`). Content inside a `Slip` needs paper styles: a child component calling `useStyles(mk)`, or `useStyles((t) => mk(onPaper(t)))`. Import `Text`/`TextInput` from `src/ui`, not `react-native`: they map to bundled IBM Plex (`android/app/src/main/assets/fonts`, OFL).
- Navigation: `App.tsx` keeps a layer stack (settings, insights, preview, intro, history, summary) over home; one BackHandler pops it. Settings sub-pages handle Back through `backRef`.
- Settings: `src/screens/Settings.tsx` is one scrolling home of everyday things under a capture-status row: Money (accounts, recurring, budgets, insights), Tagging (categories, nightly check) and Privacy and look (hide balances and app lock switches, theme). Rarely touched things sit behind a "More" slip of three menus: Capture (tracking and quick-add switches, payment apps), Data (export, backup, restore) and Help and about (setup guide, capture status, FAQ, About). About also shows as the footer. Editors open their own page via a page stack (accounts included, `AccountsEditor` with `fill`). About shows the author avatar bundled as `assets/author.png` (the app has no network). Add/edit forms (category, section, group, recurring) are full-screen pages too: `FormSheet` in `SettingsKit` is a `Modal` page with a Back header, not a bottom sheet. Help holds the Setup guide, `settings/Help.tsx` (FAQ and a read-only capture status) and About. Leaf pages live in `src/screens/settings/Organise.tsx` (categories, sections, groups; reordering inside a section reorders `section.tags`) and `settings/Pages.tsx` (nightly, theme, apps, budgets, recurring, guide, about). Shared pieces are in `src/components/SettingsKit.tsx` (`Page`, `Row`, `FormSheet`). Sheet content needs its own child component calling `useStyles`, or it gets desk colours.
- History: long-press a row to select, then delete (`Tally.deleteTxns`). Balances derive from txns, so deleting restores them.
- Add sheet is bottom-anchored (thumb reach). Holding the FAB and sliding onto a section opens Add in that section (`Clear.tsx`). Split asks the head-count (`config.groupPeople` remembers it per group).
- Sections are the chips above the category grid; each has its own generated "Other" category. Split groups (`config.groups`) are for group bills. Budgets exist per category and per section.
- Styling: use `useStyles(mk)` with theme tokens, never hard-coded colours (category colours are data). Motion is short fades, no springs or bounce. Figures use the `mono` font.
- Parser changes need a case in `ParserTest.kt`.
- Prefer `rg`, `fd`, `jq` over grep, find, cat for searching.

## Gotchas
- Nightly alarm: newer Android throws SecurityException from `setAlarmClock` without `USE_EXACT_ALARM`. It is declared in the module manifest and `Review.schedule` catches the exception. A throw here crashes the app on every launch.
- Sideloaded APKs hit Android's "Restricted setting" for notification access: App info -> menu -> Allow restricted settings.
- After a Kotlin change always run the Gradle build; a failed build leaves the old APK and `adb install` will happily install it.
- Icons: after `tools/make_icons.py`, run `python3 tools/sync_android_icons.py`, because the prebuild is committed and assets alone never reach the APK.
- Drag lists (`DragList.tsx`) use fixed row heights.
- Transfers and card bills: a section with `moves: true` (default "Money Moves", `moveTags(config)`) is not spending. Insights, the nightly total and the widget (`Store.todaySpend`) skip its categories, but balances still move.
- Deleting categories or sections goes through `withoutCats` (config.tsx) so tags, sections, budgets and recurring items never point at a missing id. New ids come from `uniqueId`.
- Recurring: `dueRecurring` returns every missed month (max 12) stamped on its own day; `last` is the last month posted. New items start from `lastPosted`.
- Sheet (`components/Sheet.tsx`) lifts itself above the keyboard; pass `onBack` to step back inside it on hardware Back.
- Ledger: `Store.MAX` is 20000 (dropping rows makes balances drift). `restoreTxns` sanitises rows and returns the count kept. `isDuplicate` merges only on equal refs or tight same-source windows; two different UPI apps are never merged.
- Parser: payments from chat/mail apps (`NOT_PAYMENT_APPS`), incoming money, dues and promos are rejected. Any new rule needs a case in `ParserTest.kt`.
- Backup: `allowBackup=false` plus `data_extraction_rules.xml` exclude everything, including device transfer.
- Standing notifications: "N to tag" (id 1) and the optional quick-add one (id 2, `Store.quickAdd`, opens `tally://add`) are ongoing, but Android 14+ lets users swipe those away. `TallyListener.onNotificationRemoved` re-posts them on a user swipe (REASON_CANCEL/CANCEL_ALL only, so our own `cancel()` is not undone). This needs notification access to be granted.
- Balance history: re-setting an account balance pushes the old `(asOf, base)` onto `Account.marks` (AccountsEditor), `parseBackup` keeps them, and `balanceTimeline` (accounts.ts) gives each payment's balance-after, written to the CSV as `balance_after`. Money received between two re-sets is not tracked, so each stretch restarts from the balance typed at its start.
- History filters: amount range and dates are typed text (`Filters.min/max/from/to`, parsed by `parseDay`); unreadable values are ignored rather than blocking the list.
- Balances (`components/BalanceCards.tsx`): the figure is tapped to edit (no pencil); each row and the total have an animated eye. `config.hideBalances` (default on) hides them each time the app opens and whenever it goes to the background; revealing is never saved. A hidden balance stays hidden while being edited (the box starts empty).
- Credit cards: `Account.kind` is `'bank' | 'cash' | 'card'`. A card has no balance (`base` 0): `cycle` (statement day 1-28), `cap` (the card's limit) and `goal` (optional spend target) drive `cycleSpend` / `cycleStart` in `accounts.ts`. Card spends never lower `liquid()`, which is what the home total and "safe per day" use. `safePerDay` (payday in `config.payday`, set on the Budgets page) is liquid money minus the cards' open cycle spend, over the days to payday: a rough guess because income is not tracked. Paying a card bill from a bank is not matched to the card (that needs #22).
- Habits (`insights.ts` `habits`), "Always ask" (`config.askEvery`, `suggestion()`), claims bucket ("Owed to you": `gap = amount - share`, ungrouped key `''`) and category parts (`Txn.parts`, set through native `setParts`, read through `lines()`/`spend()`/`tagLabel`) are in place: use those helpers instead of reading `t.tag` for spending.
- Accounts are shown as a card stack (`Stack`/`Popup`/`Face` in `BalanceCards.tsx`): every account is a name-and-amount strip, in a fixed order. Tapping one draws the full card out of its own strip as a pop-up (`Modal`: it starts as the strip, rises out from behind the strips in front of it (the Popup draws dimmed copies of them over the card, fading as it pops forward) and unfolds to the middle of the screen over a dimmed backdrop, leaving an empty slot in the wallet until it goes back, and closing sends it back; it rides up only as far as needed to clear the keyboard; backdrop tap or Back closes it). Balance editing and the eye live on that card, the keyboard never covers it. Faces are gradients of `bankStyle` colour (always dark enough for white text, so they ignore the theme). They show no account numbers, because Tally never stores any. The harness scenes `stack-*` render it (its reanimated shim needs a re-rendering `useSharedValue` for the pop-up to show).
- Account icons: `Account.icon` (ids in `ACCOUNT_ICON_IDS`, pictures in `components/AccountIcon.tsx`) is chosen in the accounts editor and is separate from `kind`, which drives behaviour. Existing accounts have no icon (missing = null) until the user picks one; new accounts start with the icon matching their kind. The editor lists existing accounts first, then "Add another".
