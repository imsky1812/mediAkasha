# Akasha on the iPhone

The iPhone app is in `ios/`: a small Swift window around the same pages as the Android app. Windows cannot build iPhone apps,
so GitHub's Mac computers do it. Every push builds the app and tests it on simulated iPhones (`.github/workflows/iphone.yml`).
On a Mac: `npm run ios`, then open `ios/Akasha.xcodeproj` in Xcode.

## Putting it on a real iPhone

Apple only lets signed apps onto an iPhone. This needs the Apple Developer Program (99 US dollars a year).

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
