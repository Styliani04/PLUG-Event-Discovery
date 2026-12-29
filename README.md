# PLUG · Event Discovery

Team 75 · Stella Moumtzi (3220127) and Anais Farchat (3220280)

PLUG suggests events, organizes plans and helps people find company. This version runs the event recommender locally in the browser. The original [AI Studio mockup](https://plug-mockup.ai.studio) and [Part 2 evaluation](PLUG_Prototype_Evaluation_Report.pdf) document the earlier prototype.

## Open PLUG without installing anything

1. Open [index.html](./index.html) at the top level of this repository and click **Download raw file** on GitHub. If you downloaded the whole repository, extract the ZIP first.
2. Double-click the downloaded **index.html** to open it in a browser.
3. Choose **Plug me in** to create a profile, or choose **Log in** and use the prefilled email with a fictional password.

PLUG uses the same mobile layout on every screen. On wider displays, the app stays centered at 480 pixels wide.

The standalone file includes the app, styles and both trained recommendation models. You can try it without Node.js, npm or a server. External photos and fonts require internet access. Some managed browsers restrict local HTML files or local storage.

Use fictional details. PLUG keeps separate demo profiles on this device. To switch, log out and enter the email used at signup. The default demo profile is Alexandra Morgan, a fictional woman with an AI-generated cartoon avatar. Her login email is `alex@example.com`. This is a local simulation with no password protection. Anyone using the browser can open a profile.

**PLUG helps people discover events and make plans.** Going adds an event to your calendar. It never books a ticket. Creators can provide instructions and an optional HTTPS link to their own site. Check with the organizer before attending. The built-in listings are fictional.

### Try it

1. Open **Explore → Recommended**. **Top pick for you** shows the best eligible local option and explains the match. **More picks for you** shows additional matches of 40% or higher. Each pick displays its estimated match percentage. **All events** shows all current listings without scores, including events in other cities and events you have already joined.
2. Select **Not interested**. That event leaves recommendations and reduces the score of similar events. Use **All events** to find it and select **Restore recommendations**.
3. Edit your city, event budget, preferred start time and buddy group size under **Profile → Edit**. For example, try Berlin or Athens. The budget influences ranking. Use the price filter for a strict limit.
4. Choose **I'm going** to add a plan. The details show overlaps with existing plans. The bell opens reminders and group invitations. **Invite friends** adds the event to selected demo chats or lets you copy an invitation for another app.
5. For eligible events, choose **PLUG ME IN** to see potential buddies. In **Profile → Event history**, try rating a past demo event. Your review stays private to your local profile.
6. In **Home → Create an event**, add the entry instructions and an optional organizer link. Log into another local profile in the same browser and find the event under **All events**.

### Catalog, conversations and organizer updates

- **Catalog refresh.** The 187 sample listings recur in a rolling 43-day schedule. Each edition gets a distinct ID. PLUG checks the date on launch, on focus and every 30 seconds. Old saves, plans, reviews and chat references keep pointing to their original editions. Events you create keep their chosen dates and never recur automatically.
- **Conversations.** Send a message, reload the page, log back into the same local profile and open **Matches**. Messages, shared event cards, matches, unread status, conversation order and swipe history are stored per profile. Old messages that disappeared before this version cannot be recovered.
- **Editing.** Open a hosted event from **Profile → Upcoming**, select **Manage event** and review the changes before saving. To test alerts, first save, join or share the event from a second profile in the same browser. After editing as the creator, switch back to that second profile and open the bell. PLUG shows the previous and current title, date, time, venue, city, price, entry instructions or link for fields that changed. Opening the alert takes you to the current listing. Removed listings show a cancellation notice.
- **Delivery.** PLUG compares the latest listing with the last version seen by that profile. Multiple edits between visits appear together. The 40 most recent organizer notices are retained locally. A profile starts tracking changes when it first opens this version and follows an event. There are no emails or remote push notifications.

## Optional developer setup

To edit the source or run the checks below, use Node.js 24 and run these commands from the repository root.

```sh
cd PLUG
npm install
npm run dev
```

Open http://localhost:3000. After changing the code or retraining, run `npm run standalone` inside PLUG. This rebuilds the app and replaces the root HTML snapshot with the latest code and model weights.

## 1. Generate synthetic data

[Download the synthetic event dataset as CSV](https://github.com/Styliani04/PLUG-Event-Discovery/raw/refs/heads/main/PLUG/model/interactions.csv) · 48,000 rows · about 30 MB

The [CSV file](PLUG/model/interactions.csv) contains one row per user and candidate event. The `profile_` and `event_` columns preserve the original fields. Lists and history use JSON inside CSV cells. The `split` column identifies training or test users and `action` is the outcome. Both training commands regenerate this export from the compressed source.

From PLUG, run `npm run generate` to regenerate the dataset and fit the model. [The generator](PLUG/model/train.ts) uses seed 7501. [The dataset](PLUG/model/interactions.jsonl.gz) contains gzip-compressed JSON Lines. Each line records a synthetic user number, profile, prior history, candidate event and outcome.

There are 3,000 users with 16 distinct candidates each, giving **48,000 exposures**. Outcomes include 40,694 skips, 4,783 saves and 2,523 Going actions. The generator samples related categories and hobbies, local and distant events, zero to five prior interactions, different budgets and preferred times. It varies prices, dates, distances and crowd sizes across 187 example listings in 16 cities, including 160 local editions of ten activity types. Profiles with similar preferences can make different decisions because the simulation also varies willingness to travel, enthusiasm and availability.

The [feature code](PLUG/src/features.ts) is shared by training and inference.

| Inputs | How they affect ranking |
| --- | --- |
| Favorite categories, interests, custom interests | Direct category matches and keyword overlap with title, category, tag, venue and description |
| Bio and event-going style | Count of shared words of at least five characters, capped at two |
| Profile city, event location and sample distance | City or area match and proximity within that location |
| Ticket price and optional budget | Price, free entry and whether the price exceeds budget |
| Date, start time and preferred time | Weekend and morning, afternoon or evening fit. Afternoon starts at noon and evening at 18:00 |
| Buddy count | Log-scaled popularity |
| Earlier saves and plans | Similar saves and plans, dismissals and the direction of previous ratings. One or two stars is negative, three neutral and four or five positive |

Event IDs link activity and exclude the candidate from its own history. Date and hosting status control eligibility. Names, usernames, email, passwords, photos and age are excluded from training and scoring. End times and display labels are used for presentation. No real user records were used to train the model.

## 2. Train and evaluate

Run `npm run train` inside PLUG to fit logistic regression from the included dataset and rewrite [weights.json](PLUG/src/weights.json). Training starts with zero weights and makes 35 passes using stochastic gradient descent with a decreasing learning rate. A save or Going counts as positive. A skip counts as negative.

Training uses 2,400 users (38,400 rows). Evaluation uses 600 different users (9,600 rows). Both splits share event templates. A [random forest](PLUG/model/forest.ts) uses 20 bootstrap trees, maximum depth seven and five random features per split. The constant baseline predicts the training engagement rate and keeps randomized input order for ties.

![Precision at three and log loss for event models](PLUG/model/comparison.svg)

| Event model | Precision at 3 ↑ | Log loss ↓ |
| --- | ---: | ---: |
| Constant | 15.06% | 0.4213 |
| Random forest | 43.50% | 0.3056 |
| Logistic regression | **45.11%** | **0.2959** |

We selected logistic regression because it ranked more positive examples in the first three positions and achieved lower log loss. The overall held-out positive rate was 14.92%. These scores evaluate the underlying event models before display filters and diversity adjustments. The same holdout informed selection. The simulator and models share signals, so the results do not establish accuracy on real people or unseen catalogs.

### Buddy model

The training script separately samples six possible introductions per synthetic profile, within each split. The 18,000 pairs are generated in memory from the saved profiles. Outcomes are probabilistic and simulated. A second logistic regression learns from 14,400 pairs using shared interests, favorite categories, same city, event start time relative to each person's preference and group style. On 3,600 held-out pairs its log loss was **0.3852** against **0.4583** for a constant prediction. [Pair features](PLUG/src/buddy.ts) and [learned weights](PLUG/src/buddyWeights.json) power the swipe order. Compatibility estimates never imply consent or actual attendance.

### Classification on held-out users

| Model | Precision | Recall | F1-score | ROC-AUC |
| --- | ---: | ---: | ---: | ---: |
| Event constant | 0.0000 | 0.0000 | 0.0000 | 0.5000 |
| Event random forest | 0.6543 | 0.2591 | 0.3712 | 0.8573 |
| **Event logistic regression** | **0.6377** | **0.3638** | **0.4633** | **0.8664** |
| Buddy logistic regression | 0.6186 | 0.2370 | 0.3427 | 0.7670 |

[Full evaluation results](PLUG/model/metrics.json) are regenerated by training. For classification, scores of 0.50 or higher predict a positive outcome (engagement or a simulated positive introduction). Precision measures how many predicted positives were correct. Recall measures how many actual positives were found. F1 is their harmonic mean. The constant event model predicts no positives at this threshold, so precision and F1 are reported as zero.

ROC-AUC measures how often a positive example outranks a negative one across thresholds, giving ties half credit. The event model ranks well but catches only 36.38% of positive actions at the 0.50 cutoff. The app orders eligible suggestions by score without requiring that cutoff. Precision at 3 measures the share of positive actions among each user's three highest-ranked candidates.

## 3. Connect the models

![Offline training exports two sets of weights to index.html. Browser inputs drive event and buddy scoring, and feedback updates rankings.](PLUG/model/architecture.svg)

[Open the architecture diagram](PLUG/model/architecture.svg)

[Event ranking](PLUG/src/recommend.ts) scores eligible events in the browser. The default feed uses city or district matches. Explore also supports explicit searches across cities. Ended, hosted, dismissed and joined events leave the recommendation pool. Events from the two most recently displayed categories receive a temporary ranking penalty to vary the list. Percentages still show the underlying model estimate of simulated engagement. Explanations identify matching signals.

The 40% cutoff applies to the unrounded model score before any category adjustment. The best local event stays visible even below 40%. If there are no other qualifying picks, you can switch to **All events**. Searches and filters narrow the selected feed. All events also hides match percentages on event details.

We checked the cutoff using the 600 held-out synthetic profiles. For each profile we removed its highest-scoring local candidate and compared the remaining local candidates before and after the cutoff. The share saved or marked Going rose from 511 of 2,666 (19.2%) to 169 of 333 (50.8%). Only 216 profiles retained an additional pick. These figures describe the sampled candidates, not the full live catalog. The 50% threshold in the classification report is separate.

Scores refresh when the profile, saves, plans, ratings or dismissals change. Model weights stay fixed until retraining. The training dataset stays outside the production bundle. Buddy suggestions use the separate pair model after accounting for age, interests, blocked and previously seen profiles. People search retains the original rule-based sorting.

## 4. Interface checks and fixes

Run `npm test`, `npm run lint` and `npm run build` in PLUG. Fourteen regression tests cover feed selection, classification metrics, scoring, activity, eligibility, custom interests, feedback, overnight conflicts, external links, buddy preferences, catalog renewal, leap days and organizer notices. Browser checks used Chromium at widths of 320, 390, 480, 768, 1280 and 1440 pixels with external images and fonts blocked. They covered signup, login, navigation and the mobile layout on larger screens.

- Restored the Vite entry page and moved quick date options onto the active Explore screen. Tonight includes starts from 18:00 today. This weekend means the remaining Saturday and Sunday of this week. The date picker compares the full local date, including year.
- Fixed login clearing interests and categories. Verified signup, edits, ranking changes and saved events after reload.
- Checked event details, joining and leaving. Creation checks dates and HTTPS links, remembers the buddy setting and saves hosted events locally. Fixed negative buddy counts for small events.
- Removed the fixed event-ID scoring bonus and hardcoded match percentages. Tightened text matches after a startup event mentioning food systems was incorrectly linked to Cooking.

### Remaining limitations and work attempted

| Issue | What was tried and what remains |
| --- | --- |
| Accounts and security | Traced login and password forms and found no identity service. Labeled demo behavior, replaced the simulated Google sign-in label and removed the inactive recovery link. Credentials are not authenticated. A shared device provides no security boundary. Real login, recovery and protected storage require an identity provider and server. |
| Local storage | Separated email-based profile storage and persisted preferences, saves, plans, groups, ratings, chats, matches and organizer updates. Published events are intentionally shared between profiles on this browser. Tested reloads and added a warning for hosted-event storage failure. Clearing site data, private browsing and quota limits can still lose changes. For local HTML files, moving or renaming the file may change which storage the browser uses. There is no cross-device sync. |
| Live events and accurate distances | Anchored sample dates to the first visit so they remain stable when browser storage is available. The sample schedule refreshes automatically using recurring fictional listings. Hosted events keep their chosen dates. Times use the browser’s local clock, including for distant cities. Missing end times default to two hours. Removed fabricated buddy distances and limited proximity scoring to matching locations. A live listing feed and verified coordinates are unavailable. |
| Social activity | Inspected the local contact, chat and permission state. Connected buddy settings to matching, added a copyable invitation and displayed calendar reminders in the app. Candidate availability and group styles are simulated. The chat and social feed are local demos. No remote delivery service or second connected user exists. |
| External assets | Tested with external requests blocked and added event and profile image fallbacks. Some profile images and fonts still depend on external hosts and may be unavailable offline. |
