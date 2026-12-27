# PLUG · Event Discovery

Team 75 · Stella Moumtzi (3220127) and Anais Farchat (3220280)

PLUG suggests events, organizes plans and helps people find company. This version runs the event recommender locally in the browser. The original [AI Studio mockup](https://plug-mockup.ai.studio) and [Part 2 evaluation](PLUG_Prototype_Evaluation_Report.pdf) document the earlier prototype.

## Open PLUG without installing anything

1. Open [index.html](./index.html) at the top level of this repository and click **Download raw file** on GitHub. If you downloaded the whole repository, extract the ZIP first.
2. Double-click the downloaded **index.html** to open it in a browser. The file inside the `PLUG` folder is the developer entry point.
3. Choose **Log in**, keep the prefilled email, enter a fictional password and open **Explore**.

The standalone file includes the app, styles and trained recommendation model. You can try it without Node.js, npm or a server. External photos and fonts require internet access. Some managed browsers restrict local HTML files or local storage.

Use fictional details only. This is a single-profile local demo. **Log in** with the prefilled email and a test password, or create a fictional profile in a fresh browser session. Signing up replaces local profile and event activity.

### Try two different recommendations

1. Open Explore with the default profile. Look for an indie music event near the top. Open it to see which preferences matched.
2. In Profile → Edit, change the city to Berlin, ticket budget to Free and start time to Evening. Tap Done. Explore should favor local, free evening events. The budget is a preference. Set a maximum price of zero in Explore to see only free events.
3. Save an event. Other events in that category receive a boost. Mark an event as going and it leaves recommendations and appears on the calendar. Undo Going in its details to restore eligibility.
4. In a separate fresh browser session, create a profile in Rotterdam with Tech meetups and Tech & gaming. In testing, AI & LLM Student Buildathon ranked first.

## Optional developer setup

To edit the source or run the checks below, use Node.js 24 and run these commands from the repository root.

```sh
cd PLUG
npm install
npm run dev
```

Open http://localhost:3000. The root HTML file is a snapshot. Changes to the source or model appear in the development server and require a new standalone export to appear in the downloaded file.

## 1. Generate synthetic data

From PLUG, run `npm run generate` to regenerate the dataset and fit the model. [The generator](PLUG/model/train.ts) uses seed 7501. [The dataset](PLUG/model/interactions.jsonl.gz) contains gzip-compressed JSON Lines. Each line records a synthetic user number, profile, prior history, candidate event and outcome.

There are 1,800 users with 12 distinct candidates each, giving **21,600 exposures**. Outcomes include 18,704 skips, 1,875 saves and 1,021 Going actions. The generator samples related categories and hobbies, local and distant events, zero to five prior interactions, different budgets and preferred times. It varies prices, dates, distances and crowd sizes across 27 event templates. Profiles with similar preferences can make different decisions because the simulation also varies willingness to travel, enthusiasm and availability.

The [feature code](PLUG/src/features.ts) is shared by training and inference.

| Inputs | How they affect ranking |
| --- | --- |
| Favorite categories, interests, custom interests | Direct category matches and keyword overlap with title, category, tag, venue and description |
| Bio and event-going style | Count of shared words of at least five characters, capped at two |
| Profile city, event location and sample distance | City or area match and proximity within that location |
| Ticket price and optional budget | Price, free entry and whether the price exceeds budget |
| Date, start time and preferred time | Weekend and morning, afternoon or evening fit. Afternoon starts at noon and evening at 18:00 |
| Buddy count | Log-scaled popularity |
| Earlier saves and plans | Whether another event in the same category was saved or joined |

Event IDs link activity and exclude the candidate from its own history. Date and hosting status control eligibility. Names, usernames, email, passwords, photos and age are excluded from training and scoring. End times and display labels are used for presentation. No real user records were used to train the model.

## 2. Train and evaluate

Run `npm run train` inside PLUG to fit logistic regression from the included dataset and rewrite [weights.json](PLUG/src/weights.json). Training starts with zero weights and makes 35 passes using stochastic gradient descent with a decreasing learning rate. A save or Going counts as positive. A skip counts as negative.

The split holds out **users**. Training uses 1,440 users (17,280 rows) and evaluation uses 360 different users (4,320 rows). Event templates are shared across splits. The baseline predicts the training engagement rate for everyone, keeping the randomized candidate order for ties.

| Held-out metric | Constant baseline | Trained model |
| --- | ---: | ---: |
| Precision at 3, higher is better | 13.89% | 35.00% |
| Log loss, lower is better | 0.3922 | 0.2761 |

For every 100 events shown in the first three positions, about 35 received a simulated positive action. The overall held-out positive rate was 13.31%. The simulator uses many of the same signals as the model, so this measures recovery of simulated preferences. Earlier exploratory runs used less correlated profiles, relocated listings and looser text matches. Those changes altered the simulated outcomes, so the scores across runs are not directly comparable. Real attendance, engagement and generalization to new event catalogs remain unverified.

## 3. Connect the model

[The ranking module](PLUG/src/recommend.ts) scores eligible events with the learned weights. Home, Explore and event details share the same scores. Percentages are rounded estimates of simulated engagement. The top three candidates receive recommendation badges. Explanations list matching features, not a causal explanation of the score.

Editing preferences, saving, joining and leaving trigger fresh predictions. The model weights stay fixed until retraining. The browser only needs the exported weights and app code. The training dataset stays outside the production bundle. Buddy suggestions use the existing separate rules.

## 4. Interface checks and fixes

Run `npm test`, `npm run lint` and `npm run build` in PLUG. The regression tests cover preference changes, activity history, eligibility, custom interests and incidental words. Browser checks used Chromium at 390 × 844 with external images and fonts blocked.

- Restored the Vite entry page and moved quick date options onto the active Explore screen. Tonight includes starts from 18:00 today. This weekend means the remaining Saturday and Sunday of this week. The date picker compares the full local date, including year.
- Fixed login clearing interests and categories. Verified signup, edits, ranking changes and saved events after reload.
- Checked event details, joining and leaving. Creation rejects past dates, remembers the event's buddy setting and saves hosted events locally. Fixed negative buddy counts for small events.
- Removed the fixed event-ID scoring bonus and hardcoded match percentages. Tightened text matches after a startup event mentioning food systems was incorrectly linked to Cooking.

### Remaining limitations and work attempted

| Issue | What was tried and what remains |
| --- | --- |
| Accounts and security | Traced login and password forms and found no identity service. Labeled demo behavior, replaced the simulated Google sign-in label and removed the inactive recovery link. Credentials are not authenticated. Real login, recovery and account isolation require an identity provider and server. |
| Local storage | Added browser persistence for preferences, saves, plans and hosted events. Tested reloads and added a warning for hosted-event storage failure. Clearing site data, private browsing and quota limits can still lose changes. There is no cross-device sync. |
| Live events and accurate distances | Replaced expired static dates with a rolling nine-day schedule on page load. Hosted events keep their chosen dates. Demo dates can shift on later visits. Removed fabricated buddy distances and limited proximity scoring to matching locations. A live listing feed and verified coordinates are unavailable. |
| Social activity | Inspected the local contact, chat and permission state. Connected buddy settings to the matching controls. Messages, friend activity and notifications are simulated. No remote delivery service or second connected user exists. |
| External assets | Tested with external requests blocked and added event-image fallbacks. Some profile images and fonts still depend on external hosts and may be unavailable offline. |
