# Hearth playbook: strategy, money, launch

This is the honest version. Read the reality check first.

---

## 1. Reality check on the original plan

**The demand is real.** "Slop" was named Word of the Year for 2025 by Merriam-Webster. In Kapwing's test of a brand-new account, about 21% of the first 500 videos YouTube recommended were AI-generated (one account's feed, not all of YouTube). YouTube has no setting to hide AI videos; its "altered or synthetic content" label does not change recommendations.

**But three parts of the plan need fixing:**

1. **"A no-AI YouTube" can't mean a new video platform.** Hosting video costs serious money (storage, bandwidth), needs moderation and legal compliance, and starts with zero creators. That is how most YouTube competitors die. Hearth is a layer *on top of* YouTube instead: videos play in YouTube's own player, so hosting costs $0 and creators get real views. That last part is why creators will help you.

2. **The obvious tool already exists, many times over.** At least eight "AI blocker" extensions are live: AI Slop Filter, AI Filter for YouTube, AI Content Shield, AiBlock, Clarity, ByeAI, SlopMute, Blokari, HumanFeed. "Human-made" badge services exist too: Guaranteed Human, VerifiedHuman, Verumano, Human Certified, Done By Humans. Launching one more blocker would be launching the 10th of its kind.

3. **"Post one video and traffic comes" almost never happens.** A brand-new channel's first video usually gets a few hundred views. Plan for one video as *one piece* of a launch, not the launch.

## 2. The angle: list the humans, don't hunt the AI

Every competitor tries to **detect AI**. That race is unwinnable: a new AI channel costs nothing to create, detection keeps getting harder, and every false accusation against a real creator costs trust.

Hearth flips it. It keeps a **whitelist of humans**:

- **Human-only mode** (extension): your YouTube shows only channels you subscribe to plus verified human creators. The slop flood can't get past a whitelist, however fast it grows.
- **A destination** (the site): a front page of only verified human creators. This is the "place people can shift to" from your original idea, without hosting a single video.
- **Creators are the growth engine.** Verified creators get a badge, a listing, and real YouTube views from the site. Every one of them has a reason to tell their audience "install Hearth and you'll see my ✓ Human badge." That is distribution you can't buy.
- **Open and appealable.** The lists live on GitHub with public evidence. That is the trust edge over black-box "AI detectors".

**Honest caveat:** the code is easy to copy. A competitor could add a whitelist mode in a week. What can't be copied quickly is **the verified registry, the creator relationships, and the brand**. Those come from your work over months, not from the code. Spend your time there.

## 3. Money: realistic paths, in order

Expect **no meaningful income for 6–12 months**. Browser extensions are hard to monetize directly. The asset you are building is an **audience and a trusted list**. Money comes from that.

| # | Path | When | Notes |
|---|---|---|---|
| 1 | **Newsletter + sponsorships**: "10 great human-made videos this week" | From month 2 | The site's feed writes most of it for you. Sponsorships start making sense around 5–10k subscribers. Cleanest money, no conflict with trust. |
| 2 | **Your own YouTube channel** about the human internet | Ongoing | The topic is in the news. AdSense needs 1,000 subscribers + 4,000 watch hours (or 10M Shorts views); sponsors come before that. |
| 3 | **Brand / agency matching** | Once 200+ creators are verified | Brands increasingly want human creators, not AI. A referral fee for connecting a brand with verified creators who opt in. This is the biggest pot of money. |
| 4 | **Hearth Pro** (~$3/month or $25 lifetime) | Once you have ~10k users | Sync across devices, custom rules, more browsers. Expect 1–3% to pay. Never put core filtering behind a paywall. |
| 5 | **Donations** (GitHub Sponsors, Patreon) | Day 1 | SponsorBlock-style community projects get real support. Small but steady. |

**Never do these** (each would end the project):
- Charge creators for the badge, or let money affect who gets verified.
- Inject affiliate links or ads into YouTube pages. This is how the Honey extension lost its reputation, and the Chrome Web Store bans it.
- Sell browsing data. The privacy promise is part of the product.
- Run ads around embedded YouTube videos without first reading [YouTube's API Services Developer Policies](https://developers.google.com/youtube/terms/developer-policies). They restrict this. The newsletter and sponsorships avoid the question.

## 4. Launch plan: 30 days

Startup cost: **about $20** (Chrome Web Store developer fee $5 one-time, a domain ~$12/year, everything else free).

### Week 1: set up
- [ ] Pick the final name (check trademark, domain, and the Chrome store; "Hearth" is a working name).
- [x] Push this project to GitHub and fill in the repo URLs (done: github.com/joshi-arjun/hearth).
- [ ] Make the repo public, then turn on Pages (Settings → Pages → Source: GitHub Actions).
- [ ] Install the extension yourself (`chrome://extensions` → Developer mode → Load unpacked → `extension/`). Use it daily on real YouTube and fix what breaks. **This build was tested on mock YouTube pages, not live YouTube.**
- [ ] Submit to the Chrome Web Store and Firefox Add-ons (`npm run package`). Review can take 1–3 weeks, so do this early. The privacy policy is in `PRIVACY.md`.

### Weeks 1–3: founding creators (the most important step)
- [ ] Make a list of 150 small and mid-size human creators (1k–200k subscribers) who have spoken out against AI slop, or whose work is obviously hand-made: woodworking, music, art, science explainers, cooking, vlogs.
- [ ] Send the outreach message in `LAUNCH_KIT.md`. Expect 1 in 5 to reply.
- [ ] Goal: **30–50 verified founding creators before launch day.** An empty front page kills the launch.
- [ ] Ask each to post a community post or a mention on launch day. 30 creators × a small mention each beats any single video.

### Week 4: launch day (one coordinated day)
- [ ] Your launch video goes live (script in `LAUNCH_KIT.md`).
- [ ] Reddit: a genuine post in r/youtube and in subreddits that already discuss AI slop. Read each subreddit's self-promotion rules first.
- [ ] Hacker News "Show HN". The open, appealable registry is the hook for that crowd.
- [ ] A 45-second Short / TikTok / Reel: before-and-after of a slop-filled home page vs human-only mode.
- [ ] Founding creators post their mentions.
- [ ] Pitch tech reporters who have covered the Kapwing study or AI slop (pitch in `LAUNCH_KIT.md`).

### After launch: keep the fire going
- Weekly: newsletter, verify new applicants within 7 days, answer appeals first.
- Write one evergreen page: **"How to block AI videos on YouTube (2026)"**. People search for this every day. Be honest in it, competitors included.
- Monthly: publish your numbers (users, creators verified, reports, appeals, mistakes). Openness is the brand.

## 5. Numbers to watch (and when to change course)

| Metric | Good sign at 90 days | If it isn't happening |
|---|---|---|
| Verified creators | 150+ | Creator pitch isn't landing: rewrite the offer, talk to 10 creators about why |
| Weekly active extension users | 2,000+ | Distribution problem: more creator mentions, fewer posts of your own |
| Users with human-only mode on | 25%+ of actives | The whitelist is too small to be useful: prioritize verification speed |
| Newsletter subscribers | 1,000+ | Make the picks better, not the marketing |
| Appeals overturned | Under 10% of listings | Reviews are too loose: tighten the AI list rules |

## 6. Risks

| Risk | What to do |
|---|---|
| YouTube ships its own "hide AI" filter | Good for the cause, bad for a blocker. The verified registry, creator network and front page still stand. That is why they are the core. |
| YouTube changes its page layout and the extension breaks | It will happen. Selectors are in one list at the top of `content.js`. Watch store reviews and fix within days. |
| A real creator gets wrongly listed as AI | Appeals first, same-day removal, public correction. Careful wording ("reported as…") always. |
| People report competitors to the AI list | Evidence required, maintainers decide, bad-faith reporters get blocked. |
| Trademark complaint ("YouTube" in your copy) | Keep "YouTube" out of the product name. Use it only to describe what the product works with ("for YouTube"), with the "not affiliated" line. Get a lawyer's view before any paid launch. |
| You burn out reviewing applications | Recruit 2–3 trusted volunteer reviewers from the founding creators by month 2. |

## Sources

- Competitor extensions: [AI Slop Filter](https://addons.mozilla.org/en-US/firefox/addon/ai-slop-filter-block-ai-videos/), [AI Filter for YouTube](https://addons.mozilla.org/en-US/firefox/addon/ai-slop-filter-for-youtube/), [AI Content Shield](https://www.aicontentshield.app/), [AiBlock](https://chromewebstore.google.com/detail/aiblock-for-youtube/opehoedgoiggiecjdlmmgjgdegjgoaim), [Clarity](https://chromewebstore.google.com/detail/clarity-hide-ai-videos-on/gjngfjkebjejpaagdlbkdibdameiolfk), [ByeAI](https://chromewebstore.google.com/detail/byeai-%E2%80%94-hide-ai%E2%80%91generated/jlfiolhhniidjlekkdapmoobngimknke?hl=en), [SlopMute](https://www.slopmute.com/remove-ai-from-youtube/), [Blokari](https://blokari.com/blog/youtube-ai-label-hide-ai-videos), [HumanFeed](https://chromewebstore.google.com/detail/humanfeed-%E2%80%94-content-authe/kcidmmidcfpoebfmeambanekkpikdicp)
- Human-made badge services: [Guaranteed Human](https://guaranteedhuman.com/), [VerifiedHuman](https://www.verifiedhuman.info/verifiedhuman-for-content-creators), [Verumano](https://lochness-paris.com/verumano/), [Human Certified](https://humancertifiedbadge.com/), [Done By Humans](https://www.thisisdonebyhumans.org/)
- AI slop data: [Kapwing AI Slop Report](https://www.kapwing.com/blog/ai-slop-report-the-global-rise-of-low-quality-ai-videos/), [TechSpot coverage](https://www.techspot.com/news/110735-over-21-youtube-now-ai-slop-report.html)
- No native YouTube filter: [PureFeed](https://purefeed.io/blog/how-to-stop-ai-videos-on-youtube), [Yahoo](https://uk.style.yahoo.com/youtube-wont-block-ai-content-184700565.html)
- [YouTube API Services Developer Policies](https://developers.google.com/youtube/terms/developer-policies)
