# Launch kit

Everything you need to post, ready to adapt. Rewrite it in your own voice. People can hear a template.

---

## 1. Launch video (6–8 minutes)

**Working titles** (pick one, test two thumbnails):
- I made YouTube human again
- I built a button that deletes AI slop from YouTube
- YouTube won't filter AI videos, so I did

**Thumbnail:** split screen. Left: a home feed full of glossy AI thumbnails, grayed out. Right: the same feed in human-only mode, warm, with ✓ Human badges. Your face in the middle, real reaction. No AI-generated thumbnail, obviously. People will check.

**Script**

> **[0:00 Hook, on camera]**
> I made a new YouTube account last week. Within the first scroll: a fake documentary narrated by a robot voice, a "true story" that never happened, and an AI cat solving a crime. Researchers who tried this found about one in five videos shown to a new account was AI-generated. So I stopped complaining and built something.

> **[0:30 The problem, screen recording]**
> Show the slop-filled feed. Point at the signs: the same synthetic voice, the uncanny faces, a channel posting 40 videos a day. "YouTube labels some of this. Labels don't change what it recommends to you."

> **[1:30 Why blockers don't work, on camera]**
> There are already apps that try to *detect* AI. Here's the problem: making a new AI channel costs nothing. You're playing whack-a-mole against a machine that makes infinite moles. So I flipped it around.

> **[2:15 The idea]**
> Instead of hunting the AI, list the humans. Hearth has a mode called human-only. Turn it on and YouTube shows you only two kinds of channels: ones you already subscribe to, and creators who proved a real person makes their videos.

> **[3:00 Demo, screen recording]**
> Install. Click "Import subscriptions" and it trusts everyone you follow. Flip human-only mode. Reload the home page and the slop is gone. Show the ✓ Human badge. Show the "Not human" button on a thumbnail. Show the warning when you open a flagged video.

> **[4:30 The front page]**
> If you don't want an extension, there's a website: a front page of only verified human creators. Videos play in YouTube's own player, so they count as real views for the people who made them.

> **[5:15 How verification works, on camera]**
> It's free and it's public. A creator proves they own the channel and shows a person behind it. Every decision is written down on GitHub. If we get one wrong, there's an appeal, and it's fixed in public.

> **[6:00 The ask]**
> Two things. If you make videos yourself, apply. The first creators get listed on launch day. And if you know a creator who deserves it, send them this video. That's how this grows: not from me, from the people who still make things.

> **[6:45 Close]**
> Link in the description. It's free, it never tracks what you watch, and it's open source. Let's make YouTube human again.

**Description:** one line on what it is, links (extension, site, apply, source), the "not affiliated with YouTube" line, chapters.

## 2. Short / TikTok / Reel (≤ 45 seconds)

> **[0–3s]** Screen: slop-filled home feed. Text: "My YouTube, before"
> **[3–8s]** Click human-only mode. Reload. Text: "after"
> **[8–25s]** Scroll the clean feed with ✓ Human badges. Voice-over: "Only channels I follow and creators verified as real people. Everything AI is gone."
> **[25–40s]** "It's called Hearth, it's free, and it doesn't track you. Creators: you can get verified."
> **[40–45s]** Loop back to the "before" frame.

## 3. Founding creator outreach (email / DM)

> Subject: A ✓ Human badge for [channel name]
>
> Hi [first name],
>
> I'm launching Hearth, a free tool that lets viewers switch YouTube to "human-only": they see only channels made by real people. It's my answer to the AI slop flooding recommendations.
>
> I'd love [channel name] to be one of the first verified creators. It takes about five minutes: a short form and a one-line code in your channel description. You get a ✓ Human badge for everyone using the extension, and your new uploads appear on our human-only front page. Videos play in YouTube's player, so it's all real views for you.
>
> It's free, now and later. No catch, no data selling. Everything is open on GitHub.
>
> We launch on [date]. If you're in, here's the form: [link]
>
> Thanks for making things by hand,
> [your name]

Follow up once after 5 days. Never more than once.

## 4. Reddit post

Check each subreddit's rules on self-promotion first, and be ready to answer every comment.

> **Title:** I got tired of AI slop in my recommendations, so I built a "human-only mode" for YouTube (free, open source)
>
> Most "AI blockers" try to detect AI videos, which is a losing game. New AI channels are free to make. I went the other way: Hearth keeps a public list of creators verified as real people. Turn on human-only mode and YouTube shows only channels you subscribe to plus verified humans.
>
> - one click imports your subscriptions as trusted
> - "Not human" button on any thumbnail
> - a front page of only verified creators (plays in YouTube's player, so creators get the views)
> - runs on your device, no tracking, all lists public with an appeal process
>
> It's early. [N] creators are verified so far. Feedback very welcome, especially from creators.

## 5. Show HN

> **Show HN: Hearth – a whitelist of human YouTube creators instead of an AI detector**
>
> AI detection is an arms race the defender loses: generating a new channel costs nothing. Hearth flips it to a whitelist: a public, Git-based registry of creators verified as human (channel ownership via a code in the channel description, plus evidence of a person behind the work, reviewed in public issues with appeals).
>
> Two clients read it: a MV3 extension with a "human-only" mode (shows only your subscriptions plus verified creators) and a static front page built hourly from YouTube's public RSS feeds by a GitHub Action. No API key, no backend, $0 hosting.
>
> I'd especially like feedback on the verification process and how to scale review without losing trust.

## 6. Press pitch (short)

> Subject: YouTube won't filter AI slop. These creators built a "human-only" list instead.
>
> Hi [name], I saw your piece on [the Kapwing AI slop study / their article]. I'm launching Hearth on [date]: instead of trying to detect AI videos, it's a public, appealable list of creators verified as real people, plus a "human-only mode" for YouTube. [N] creators have joined as founding members, including [1–2 names who agreed to be named]. Happy to share early numbers or connect you with creators. [Links]

## 7. Store listing (Chrome Web Store / Firefox Add-ons)

**Name:** Hearth: Human-only mode for YouTube
**Short description (≤132 chars):** See only real human creators on YouTube. Hide AI-generated channels, badge verified humans, flag slop in one click.

**Long description:**
> Tired of AI slop in your recommendations? Hearth gives you human-only mode.
>
> HUMAN-ONLY MODE: your home page, search and recommendations show only channels you trust and creators verified as real people.
> ✓ HUMAN BADGES on verified creators, everywhere on YouTube.
> ONE-CLICK "NOT HUMAN": flag a channel from its thumbnail and never see it again.
> IMPORT SUBSCRIPTIONS: trust everyone you already follow in one click.
> COMMUNITY AI LIST: channels confirmed as AI content farms, with public evidence and appeals.
> Optional: blur instead of hide, hide Shorts, warnings before flagged videos.
>
> PRIVATE BY DESIGN: everything stays on your device. Hearth never sends what you watch anywhere. The only download is the public community list.
>
> Hearth is independent and not affiliated with YouTube or Google.

**Permissions justification:** `storage` (your lists and settings, on device), `alarms` (refresh the community list every 6 hours), host access to youtube.com (to hide and badge videos) and raw.githubusercontent.com (to download the public lists).

**Screenshots to take:** the home feed with ✓ Human badges; human-only mode on vs off; the "Not human" button; the popup; the flagged-video warning.
