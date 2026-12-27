<div align="center">

# Tally

**Tag every UPI payment. Nothing else.**

An Android app that catches every UPI payment from your notifications and will not let you ignore it.<br>
Everything stays on your phone.

![Android](https://img.shields.io/badge/Android-native-3DDC84?logo=android&logoColor=white)
![Internet: update check only](https://img.shields.io/badge/internet-update%20check%20only-e8b84b)
![Stack](https://img.shields.io/badge/Expo%20SDK%2058-Kotlin%20module-1c1c1c)

<img src="docs/hero.png" alt="Tally screens: home wallet, an account card pulled out, the tagging queue, insights and the light theme" width="100%">

</div>

## Why Tally

- **It catches the small ones.** Chai, auto fare, a recharge: UPI payments under a threshold often send no SMS. Tally reads the UPI and bank notifications instead, so they are caught too.
- **It makes you tag them.** A full-screen queue asks which account paid and what it was for. There is no way around it, and that is the point. A tally you can skip is not a tally.
- **It stays on your phone.** No account, no cloud, no analytics, and no network use except an optional update check (off by default) that only asks GitHub for the latest release (and, if you tap Update, downloads that release file and checks its SHA-256 before Android installs it). Only the amount, merchant, app and time are saved from a notification. The text is thrown away.
- **It looks like a receipt.** Slips with torn edges, dotted leaders, mono figures, an "ALL TAGGED" stamp and a wallet of account cards. Four ink strokes struck through by a gold line: a tally of five.

## A look around

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/home.png" alt="Home: today's receipt and the wallet of accounts"><br><b>Home</b><br>Today's receipt, with every account in a wallet below it.</td>
    <td align="center" width="33%"><img src="docs/screenshots/card.png" alt="An account card pulled out of the wallet"><br><b>Pull a card out</b><br>It comes out of its sleeve and leaves a gap until you put it back.</td>
    <td align="center" width="33%"><img src="docs/screenshots/tag.png" alt="The tagging queue showing an untagged payment"><br><b>Tag it</b><br>Pick the account and the category. Split group bills.</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/insights.png" alt="Insights: spend by section"><br><b>Insights</b><br>Where it went, repeat charges and habits.</td>
    <td align="center"><img src="docs/screenshots/history.png" alt="History: every payment, grouped by day"><br><b>History</b><br>Search, filter, select and delete.</td>
    <td align="center"><img src="docs/screenshots/nightly.png" alt="The nightly check"><br><b>Nightly check</b><br>A full-screen end-of-day review at a time you pick.</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/settings.png" alt="Settings"><br><b>Settings</b><br>Everyday things on the page, the rest in menus.</td>
    <td align="center"><img src="docs/screenshots/about.png" alt="About and privacy"><br><b>About and privacy</b><br>The privacy facts, in plain words.</td>
    <td align="center"><img src="docs/screenshots/light.png" alt="The light theme"><br><b>Light theme</b><br>Dark, Light or Auto.</td>
  </tr>
</table>

<sub>Screenshots use made-up accounts and payments.</sub>

## What it does

**Capture**
- Reads GPay, PhonePe, Paytm, BHIM, CRED, super.money and any other UPI app on the phone, plus bank alerts, through notification access.
- Keeps completed debits only. It ignores credits, refunds, OTPs, payment requests, failures and offers.
- Never reads SMS. There is no SMS permission.

**Tag**
- A full-screen queue that blocks the app until everything is tagged. Pick the paying account or cash, a category, an optional note.
- Learns which merchant goes with which category and pre-selects it. You still confirm.
- Group bills: split by head-count or an exact share, track what friends owe you, mark it settled. One payment can also be split across categories.
- A nightly full-screen check at a time you choose, plus a widget and a quick-add notification for cash and missed spends.

**Know**
- Balances per account (banks, cash and credit cards), updated as you tag. Re-set a balance any time.
- Credit cards with what they owe, a statement day, a limit and an optional goal.
- Insights by section and category, repeat-charge detection, late-night and micro-spend habits, and a month bill.
- Monthly budgets by category and section with a nudge at 80%, recurring payments, refunds, and a rough "safe per day".

**Keep it yours**
- App lock (fingerprint, face or PIN), balances hidden by default, Dark, Light and Auto themes.
- CSV export with the balance after each payment, JSON backup and restore.

## Privacy

| | |
|---|---|
| Internet permission | Declared for one thing: the optional update check (off by default, a plain GET to the GitHub releases API with nothing from your phone in it). Needs the repo to be public. |
| Install permission | `REQUEST_INSTALL_PACKAGES`, only so the Update button can hand the downloaded release to Android's installer. Android still asks you to allow it and to confirm every install. |
| Account, sign-in, cloud, analytics | None. |
| Android backup and device transfer | Off. |
| What is saved from a notification | Amount, merchant, app and time. The text is discarded. |
| SMS | Not read. |
| Where data goes | Nowhere, unless you export it yourself. |

## Install

Download the latest APK from the repository's Releases page and open it on your phone. It is a universal build (all four ABIs), signed with a stable key, so later versions update in place and keep your ledger.

**First run.** Grant notification access in the intro. If the switch is greyed out (it is, for sideloaded apps), open App info, tap the menu, choose **Allow restricted settings**, then try again. The in-app guide is at Settings, Help and about, Setup guide.

## Build

Needs Node 20+, JDK 17 and the Android SDK.

```
cd app && npm install
npx tsc --noEmit
cd android && ./gradlew :tally-capture:testDebugUnitTest assembleRelease
adb install -r app/build/outputs/apk/release/app-release.apk
```

## How it is built

Expo SDK 58, React Native 0.88 and TypeScript, with a local Kotlin Expo module (`app/modules/tally-capture`) for the notification listener, the on-device ledger, the nightly alarm and the widget. The notification parser is plain Kotlin with JVM unit tests. Fonts are IBM Plex Sans and Mono (OFL 1.1). The icons are drawn by `tools/make_icons.py`.

| | |
|---|---|
| `app/src` | The app: screens, components, money logic |
| `app/modules/tally-capture` | The Kotlin module and its parser tests |
| `app/android` | The committed Android project |
| `docs` | README images |
| `CLAUDE.md` | Design philosophy and notes for contributors and coding agents |

## Made by

[AnonySharma](https://github.com/AnonySharma), for a phone full of UPI apps.
