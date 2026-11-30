# Studio Thapas Blog Guide

How to add blog posts to studiothapas.com.np, what every field does, and how each one affects
recommendations and Google.

**Contents**

1. [What the blog is for](#1-what-the-blog-is-for)
2. [Three ways to add a post](#2-three-ways-to-add-a-post)
3. [Every field, explained](#3-every-field-explained)
4. [Writing the post (formatting)](#4-writing-the-post-formatting)
5. [Photos](#5-photos)
6. [How recommendations work](#6-how-recommendations-work)
7. [How the blog helps Google (SEO)](#7-how-the-blog-helps-google-seo)
8. [Checklist before you publish](#8-checklist-before-you-publish)
9. [Instructions for AI agents](#9-instructions-for-ai-agents)
10. [Fixing problems](#10-fixing-problems)

---

## 1. What the blog is for

The blog brings new visitors in from Google and interests them in what the studio offers.
Every post leads readers on to a **service**, its **packages** and its **photos**, so a reader
can go from "reading a tip" to "booking a session" in a couple of clicks.

- The blog is linked from the **menu** and the **footer**. It does not appear on the home page
  or on service pages: the blog points to services, not the other way round.
- **Blog page** (`/blog/`): one featured post at the top, then the other posts as cards,
  9 per page. There is a search box and category buttons.
- **Post page** (`/blog/post/?p=page-address`). From top to bottom it shows:
  1. The title, summary, author, date and reading time.
  2. The cover photo, then the post itself.
  3. The post's tags and share buttons (WhatsApp, Facebook, copy link).
  4. Links to the previous and next posts.
  5. **Explore [service]**: the related service, with up to 3 of its packages.
  6. **Our [service] work**: up to 8 photos from that service, which open full screen with zoom.
  7. **You may also like**: 3 recommended posts (see [section 6](#6-how-recommendations-work)).
  8. A "Ready to make memories?" band with enquiry and WhatsApp buttons.

New posts go live about **1 minute** after saving.

---

## 2. Three ways to add a post

All three produce the same result. Pick whichever is easiest.

### A. Fill in the form in the admin (simplest)

1. Go to **studiothapas.com.np/admin/** and sign in with GitHub.
2. Click **Blog Posts**, then **New Post**.
3. Fill in the fields ([section 3](#3-every-field-explained) explains each one).
4. Click **Save**. The post is live in about a minute.

### B. Write somewhere else, then paste into the admin

If you write in Google Docs, ChatGPT, Claude or Notion:

1. Get the post as **Markdown** (ask the AI tool for "Markdown").
2. In the admin, open the post, find the **Post** field and switch the editor to
   **Markdown** (raw) mode with the toggle in the editor's toolbar.
3. Paste. Headings, bold, lists, links, quotes and tables are all kept.
4. Fill in the other fields (title, summary, cover…) and **Save**.

### C. Upload a ready-made `.md` file (no form at all)

A post is a single Markdown file: the settings at the top, between two `---` lines, and
the post below. A ready-to-copy example is in
[`docs/blog-post-template.md`](blog-post-template.md).

1. Prepare the file (yourself or with an AI agent; see [section 9](#9-instructions-for-ai-agents)).
   Name it after its page address, e.g. `what-to-wear-family-portrait-session.md`.
2. If the post uses new photos, upload them first (see [section 5](#5-photos)).
3. Open **github.com/bidheyakthapa/studiothapas**, go into the **content/blog** folder,
   click **Add file → Upload files**, drag in the `.md` file and click **Commit changes**.
4. It is live in about a minute, and it also appears in the admin under Blog Posts, where
   anyone can edit it later with the form.

- **To update** a post this way: upload a file with the **same file name**. It replaces the old one.
- **To remove** a post: tick **Draft** in the admin (it is hidden but kept), or delete the
  file on GitHub.

> Uploading to GitHub needs the same GitHub access as the admin (repository write access).

---

## 3. Every field, explained

**Required** fields must be filled in. Fields marked *optional* can be left empty.

| Field (name in the file) | Required? | What it does on the website | Effect on recommendations and Google |
|---|---|---|---|
| **Title** (`title`) | Required | The big heading on the post, the card title, the browser tab, and the link text in Google. | Google shows it as **"Title \| Studio Thapas Blog"**. Keep it under about **45 characters** so Google does not cut it off; use a longer "Title in Google" (below) if needed. Searched first by the blog search. |
| **Page address** (`slug`) | Required | The post's web address: `/blog/post/?p=`**`your-address`**. Lowercase words and dashes only. | Words in the address help Google a little. **Set it once.** Changing it later breaks links people have shared or saved. |
| **Date** (`date`) | Required | The date shown on the post. Posts are listed newest first. | Tells Google when it was published. Decides "Previous post / Next post". |
| **Last updated** (`updated`) | *optional* | Not shown to readers. | Set it after a **big** change to an old post. It tells Google to look at the post again. |
| **Category** (`category`) | Required | Small gold label on cards and posts. The blog page gets a button for each category. | **+3 points** for posts in the same category ([section 6](#6-how-recommendations-work)). Each category gets its own page Google can show. Use a **small fixed set** of names, spelled exactly the same every time. |
| **Tags** (`tags`) | *optional*, 2–5 recommended | Shown under the post. Clicking a tag lists all posts with that tag. | **+1 point per shared tag** for recommendations. Added to the post's keywords. Searchable. Use simple lowercase words: `wedding`, `newborn`, `printing`. |
| **Related service** (`service`) | Strongly recommended | Shows **"Explore [service]"** under the post: the service card, up to 3 of its packages, and up to 8 of its photos. | **+4 points**, the strongest recommendation signal. Tells Google what the post is about. Without it, the post shows recent photos from all services and no packages. |
| **Cover photo** (`cover`) | Required | The photo on the blog card and at the top of the post. | It becomes the **preview image** on WhatsApp, Facebook and Messenger (cropped to a wide 1200×630 shape, so keep the subject in the middle). Also listed for Google Images. **Landscape works best.** |
| **Describe the cover photo** (`cover_alt`) | Recommended | Read aloud by screen readers. Shown if the photo cannot load. | Helps the photo appear in **Google Images**. Describe what is in the photo: "Bride and groom under a floral arch at their Kathmandu wedding". |
| **Short summary** (`excerpt`) | Required | The text on the blog card and the line under the title on the post. | Used as the **description in Google** and in WhatsApp/Facebook previews. Aim for **140–160 characters**, one or two sentences, and include the main topic words. |
| **Post** (`body`, or everything below the `---` in a file) | Required | The article itself ([section 4](#4-writing-the-post-formatting)). | The full text is given to Google. Reading time is worked out from it. Searched by the blog search. |
| **Author** (`author`) | *optional* (default "Studio Thapas") | Shown in the byline. | "Studio Thapas" is presented to Google as the business; any other name as a person. |
| **Feature at the top** (`featured`) | *optional* | Pins the post as the large card at the top of the Blog page. If several are featured, the newest one wins; if none is, the newest post is shown there. | None. |
| **Draft** (`draft`) | *optional* | **Hides the post completely**: not on the blog, not in search, not in recommendations, not on Google. | Use it while a post is unfinished. Untick it to publish. |
| **Google & sharing** (`seo`: `title`, `description`, `keywords`) | *optional* | Not shown on the page. | Replaces the title and/or description **only in Google and share previews**. Leave empty to use the Title and Short summary. Useful when the on-page title is short or catchy but you want a clearer, keyword-rich title in Google. |

### Categories in use

Reuse these spellings exactly. A new spelling creates a new category button.

- `Wedding Guides`
- `Portrait Tips`
- `Printing & Frames`

Ideas for later: `Behind the Scenes`, `Studio News`, `Film & Video`, `Business & Products`.

### Related service values

When writing a **file** (method C), `service` must be one of these. In the admin you just pick
from a list.

| `service:` value | Service |
|---|---|
| `wedding` | Wedding & Event Photography |
| `cinematography` | Cinematography & Video Production |
| `newborn-maternity` | Newborn, Baby & Maternity |
| `family-portraits` | Family, Couple & Portraits |
| `graduation` | Graduation & Institutional |
| `product-corporate` | Product & Corporate Photography |
| `printing-frames` | Photo Printing & Custom Frames |
| `design-editing` | Design, Editing & Restoration |
| `gifts-printing` | Personalised Gifts & Printing |

If services are added or renamed in the admin, the value is that service's **Page address**.

---

## 4. Writing the post (formatting)

The post is written in **Markdown**, the format the admin editor and AI tools produce.
These are supported:

| You write | You get |
|---|---|
| `## Section heading` | Section heading (use these to split the post into parts) |
| `### Smaller heading` | Sub-heading |
| `**bold**` | **bold** |
| `*italic*` | *italic* |
| `~~old~~` | ~~strikethrough~~ |
| `[link text](/service/?s=wedding)` | A link (to our own pages or other websites) |
| `- item` | Bullet list (indent by 2 spaces for a list inside a list) |
| `1. step` | Numbered list |
| `> A key point` | Large italic quote |
| `![description](/images/blog/photo.webp "Caption")` | Photo with a caption; it opens full screen with zoom when clicked |
| A table with `\|` columns and a `\|---\|---\|` line | Table (scrolls sideways on phones) |
| `---` on its own line | Decorative divider ✦ ✦ ✦ |
| `` `code` `` | Code style |

Good to know:

- **Do not** put the title in the post. It is added automatically. A `# Heading` inside the
  post is shown as a section heading.
- The **first paragraph** is shown larger, with a gold first letter, so make it a strong introduction.
- HTML code (such as `<div>` or `<iframe>`) is **not** run, for safety; it shows as plain text.
  `<br>` (line break) is the only exception. Videos and embeds cannot be placed inside a
  post; link to them instead.
- **Link to services and other posts** inside the text, for example
  `[wedding packages](/service/?s=wedding#svcPackages)` or `[our gallery](/gallery/)`.
  Readers and Google both follow these links.

Good length: **600–1,500 words**, with a `##` heading every few paragraphs.

---

## 5. Photos

**In the admin:** use the image button in the editor (or the Cover photo field). Photos uploaded
there are automatically converted to a high-quality WebP file and stored in `images/blog/`.

**For file uploads (method C):**

1. Prepare the photos as **JPG or WebP**, about **2400 px on the long side**, ideally
   **under 1 MB** each. GitHub uploads are not resized automatically.
2. On GitHub, open the **images/blog** folder → **Add file → Upload files** → commit.
   (If the folder does not exist yet, upload through the admin once, or create it on GitHub.)
3. In the post, refer to them as `/images/blog/file-name.webp`.

You can also use any photo already on the website, e.g. `/images/gallery/…`
(see **Gallery Albums** in the admin for file names).

Use real Studio Thapas photos wherever possible. Do not use photos you do not have the rights to.

---

## 6. How recommendations work

Recommendations depend on **three fields**: Related service, Category and Tags.

### "You may also like" (3 posts under every post)

Every other published post gets points:

| If the other post… | Points |
|---|---|
| has the **same Related service** | **+4** |
| has the **same Category** | **+3** |
| shares a **Tag** | **+1 per shared tag** (capital letters do not matter) |

The 3 posts with the most points are shown. When posts have equal points, the **newest** comes
first. If fewer than 3 posts score any points, the newest posts fill the gaps, so the section
is never empty (once there are at least 2 posts).

**Example.** The post being read has service `wedding`, category `Wedding Guides` and tags
`wedding, planning, Kathmandu`.

| Other post | Service | Category | Shared tags | Score |
|---|---|---|---|---|
| "Choosing Your Wedding Album" | wedding (+4) | Wedding Guides (+3) | wedding (+1) | **8** |
| "Pre-Wedding Shoot Locations" | wedding (+4) | Portrait Tips | wedding, Kathmandu (+2) | **6** |
| "Family Portrait Outfits" | family-portraits | Portrait Tips | none | **0** |

**What this means for writers:**

- Always set the **Related service**. It is the strongest signal.
- Keep **categories** few and consistent.
- Reuse the **same tags** across related posts. `wedding` and `weddings` count as different tags.

### Other connections

- **Previous / Next post**: by date (older and newer), regardless of topic.
- **Explore [service]** and **Our [service] work**: come only from the **Related service**.
  The packages shown are that service's packages, centred on the "Popular choice". If the
  service has fewer than 4 photos, a mix of recent photos from all services is shown instead.
- **Featured post** on the Blog page: the newest post with "Feature at the top" ticked.
- **Blog search** matches the title first, then the summary, category, tags and service name,
  then the post text. Every word typed must appear somewhere in the post.

---

## 7. How the blog helps Google (SEO)

All of this happens **automatically** from the fields above. There is nothing technical to do:

- Each post gets its own **title, description, keywords and share preview** (WhatsApp,
  Facebook, X), built from Title, Short summary, Tags, Category and Cover photo.
- Google also receives the post as a **structured "article"**: headline, dates, author,
  image, category, full text and word count. This helps it show the post well in search results.
- The post text is included in the page itself, so Google can read it straight away.
- The post and its photos are added to the **sitemap** (`/sitemap.xml`) and the **RSS feed**
  (`/blog/feed.xml`) as soon as it is published.
- **Drafts are never shown to Google.**

**Tips that make the biggest difference:**

1. **Write for one clear question** people search for, e.g. "what to wear for family photos".
   Use those words in the **Title**, the **Short summary**, the **first paragraph** and one `##` heading.
2. Mention **Kathmandu / Nepal** where it is natural. Local searches matter most for the studio.
3. Write a **summary of 140–160 characters**. It is what people read in Google before clicking.
4. **Describe every photo** (cover and in-post) in plain words.
5. **Link** to the relevant service and to 1–2 other posts.
6. Publish regularly, even **one good post a month** helps, and update older posts when
   things change (set **Last updated**).

To check how a post looks when shared, paste its link into
**developers.facebook.com/tools/debug/** and click **Scrape Again**. This also refreshes
the WhatsApp and Facebook preview after you change a post.

---

## 8. Checklist before you publish

- [ ] Title is clear and under about 45 characters (or a "Title in Google" is set).
- [ ] Page address is lowercase-with-dashes and final.
- [ ] Date is set.
- [ ] Category uses an existing spelling.
- [ ] 2–5 tags, reusing existing tags where they fit.
- [ ] Related service is selected.
- [ ] Cover photo is landscape, with the subject in the middle, and it is described.
- [ ] Short summary is 140–160 characters.
- [ ] The post has `##` section headings, at least one link to a service, and described photos.
- [ ] "Draft" is **unticked** when you are ready to publish.

---

## 9. Instructions for AI agents

Copy this section into the AI tool together with the topic.

> Write a blog post for Studio Thapas, a photography, film and printing studio in Kageshwori
> Manohara, Kathmandu, Nepal. Output **one Markdown file only**, exactly in this format:
>
> ```markdown
> ---
> title: "Post title, under 45 characters if possible"
> slug: lowercase-words-with-dashes
> date: YYYY-MM-DD
> category: One of: Wedding Guides, Portrait Tips, Printing & Frames
> tags:
>   - 2 to 5 lowercase tags
> service: one of: wedding, cinematography, newborn-maternity, family-portraits, graduation, product-corporate, printing-frames, design-editing, gifts-printing
> cover: /images/blog/cover-file-name.webp
> cover_alt: "Plain description of the cover photo"
> excerpt: "140–160 character summary that includes the main search phrase."
> author: Studio Thapas
> featured: false
> draft: true
> ---
>
> Post body in Markdown...
> ```
>
> Rules:
> - Do **not** repeat the title in the body. Start with a strong 2–3 sentence introduction.
> - Use `##` for section headings (4–7 sections) and `###` for sub-headings. Do not use `#`.
> - Supported: **bold**, *italic*, links, bullet and numbered lists, `>` quotes, tables,
>   images as `![description](/images/blog/file.webp "caption")`. **No HTML** and no embeds.
> - 600–1,500 words. British English spelling. Warm, helpful, plain language.
> - Mention Kathmandu/Nepal naturally. Link to the related service as
>   `[service name](/service/?s=SERVICE)` at least once, and end with a short call to action
>   (enquire, WhatsApp or visit the studio).
> - Do **not** invent prices, package contents, awards, client names, reviews or statistics.
>   Say "ask us" instead of guessing studio-specific details.
> - Put **all quotes and colons** in the header values inside double quotes.
> - Keep `draft: true`. A person reviews and publishes it.

Leaving `draft: true` means an AI-written post is uploaded but stays hidden until a person
reads it in the admin and unticks **Draft**.

---

## 10. Fixing problems

| Problem | What to check |
|---|---|
| The post is not on the website | Wait 1–2 minutes and refresh. Is **Draft** ticked? Is the **date** valid (YYYY-MM-DD)? For uploaded files, the Cloudflare build log lists any skipped post and the reason (e.g. `SKIPPED my-post.md: "title" is missing`). |
| An uploaded file was skipped | The header must start on the **very first line** with `---` and end with `---`. `title` is required. `slug` must be lowercase-with-dashes and not used by another post. Values containing `:` or `"` must be in double quotes. |
| A photo does not show | Check the path starts with `/images/` and matches the file name exactly, including capital letters and the extension. |
| Two category buttons for the same thing | The spelling differs (e.g. "Portrait Tips" and "Portrait tips"). Make them identical. |
| "You may also like" shows unrelated posts | Add the Related service, and reuse category and tag names (see [section 6](#6-how-recommendations-work)). |
| The WhatsApp/Facebook preview is old | Use the Facebook Sharing Debugger and click **Scrape Again** ([section 7](#7-how-the-blog-helps-google-seo)). |
| Changed the page address and old links break | Change it back. Page addresses should stay fixed once published. |

**Technical note (for developers):** each post is stored as `content/blog/<slug>.md`. On every
deploy, `tools/build-blog.mjs` turns those files into `content/blog.json`, which the website
reads. To preview locally, run `node tools/build-blog.mjs` and then serve the folder
(see `README.txt`).
