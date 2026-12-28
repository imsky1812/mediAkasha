# Akasha on the iPhone

The iPhone app is in `ios/`: a small Swift window around the same pages as the Android app. Windows cannot build iPhone apps,
so GitHub's Mac computers do it. Every push builds the app and tests it on simulated iPhones (`.github/workflows/iphone.yml`).
On a Mac: `npm run ios`, then open `ios/Akasha.xcodeproj` in Xcode.

Apple only lets signed apps onto an iPhone. There are two ways.

## Your own iPhone, free

This uses Sideloadly, a free program that is not made by Apple. It asks for your Apple Account and password; its makers say these go only to Apple.
An app installed like this works for 7 days. Sideloadly can renew it by itself when the iPhone is on the same Wi-Fi as the PC, or connected by cable.
Install it again with the same Apple Account, over the old one, and without deleting the app first: deleting it also deletes the journal. To be safe, first save a copy in Akasha: You, Keep a copy.

1. **Get the app.** On GitHub: Actions, iPhone, the newest green run, Artifacts, `Akasha-unsigned`. Unzip it; inside is `Akasha-unsigned.ipa`.
2. **Get the programs.** Sideloadly from https://sideloadly.io , and iTunes and iCloud from Apple's website. The Microsoft Store versions of those two do not work with it; uninstall them first.
3. **Connect the iPhone** by cable and tap Trust on it.
4. **Install.** Drop the `.ipa` file on Sideloadly, enter your Apple Account, press Start.
5. **Allow it on the iPhone.** Settings, General, VPN & Device Management: tap your email, Trust. Then Settings, Privacy & Security, Developer Mode: on.

## With Apple's membership

This needs the Apple Developer Program (99 US dollars a year). No cable, and each build works for 90 days.

1. **Join** at https://developer.apple.com/programs/ with your own Apple Account.
2. **Register the app's id.** https://developer.apple.com/account/resources/identifiers : +, App IDs, App, Explicit, `io.github.imsky1812.akasha`.
3. **Make the app's page.** https://appstoreconnect.apple.com : Apps, +, New App, iOS, a name, and the id from step 2. The name must not be taken by someone else's app.
4. **Make a key for GitHub.** App Store Connect: Users and Access, Integrations, App Store Connect API, Team Keys, +, with the role Admin. Download the `.p8` file; Apple gives it only once. Keep it private.
5. **Give GitHub four values.** In this repository: Settings, Secrets and variables, Actions, New repository secret.

   | Name | What it is |
   |---|---|
   | `APPLE_TEAM_ID` | Ten letters and numbers, under Membership details on developer.apple.com |
   | `APPLE_KEY_ID` | Shown beside the key from step 4 |
   | `APPLE_ISSUER_ID` | Shown above the list of keys |
   | `APPLE_KEY` | Everything inside the `.p8` file, opened in Notepad |

   Type them only there. Never put them in a file in this repository: it is public.
6. **Send it.** Actions, "iPhone to TestFlight", Run workflow.
7. **Install it.** In App Store Connect, TestFlight, add yourself as an internal tester. Install Apple's TestFlight app on the iPhone and accept.

A TestFlight build works for 90 days; run step 6 again for a new one. Putting it in the App Store for everyone is a separate step with Apple's review,
and also needs a page with a privacy policy.
