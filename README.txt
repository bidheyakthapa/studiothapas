STUDIO THAPAS WEBSITE
=====================

Live site:   https://studiothapas.com.np/
Admin:       https://studiothapas.com.np/admin/
Repository:  https://github.com/bidheyakthapa/studiothapas (branch: main)

Plain HTML/CSS/JS with no build step, plus a small Cloudflare Worker (worker.js)
that adds search-engine and sharing details to each page. Every save in the admin is a commit to
`main`, and the host redeploys the site automatically (about a minute).


PAGES
- /                       Home: hero, services, packages, gallery preview, contact
- /service/?s=<address>   One page per service: description, packages, photos, related services
- /gallery/               Full gallery with filters and pagination (?service=<address>&page=2)
- /blog/                  Blog: search, categories, tags, featured post, pagination (?q=, ?category=, ?tag=, ?page=)
- /blog/post/?p=<address> One page per post, with its service, packages and photos, and related posts
- /sitemap.xml            Made automatically from the content (pages and photos), for Google
- /blog/feed.xml          RSS feed of the latest posts
- /404.html               Not-found page


USING THE ADMIN (/admin/)
Sign in with GitHub. Only GitHub accounts with write access to the repository
can sign in (GitHub repo > Settings > Collaborators > Add people).

Home Page
  Hero heading, intro text and hero photos (at least one; with two or more
  they play as a slideshow). For each photo, describe it and choose which part
  to keep in view when the screen crops it (e.g. "Top" for portrait photos
  with faces near the top). "Seconds per photo" and "Slideshow effect"
  (Slide or Fade) set the timing and style. Also the "Also available" note,
  and the packages intro and note.

Contact & Social Links
  Phone, WhatsApp number (enquiries open WhatsApp to it), address, opening
  hours and the footer links (Facebook, Instagram, ...). Links open in a new tab.

Services
  Add, edit, remove and drag to reorder. Each service has a name, a page
  address (e.g. "wedding"; set it once, because albums and packages are
  linked to it), a short name for the gallery buttons, a small label, a short
  description, a cover photo, a full description and "What's included".

SEO & Sharing
  The home page title and description shown in Google and in WhatsApp/Facebook
  previews, keywords, the default share photo, the gallery and blog page
  descriptions, the Google Search Console code and (optionally) the studio's
  map coordinates. Services and blog posts each have an optional
  "Google & sharing" section to override their title and description.

Blog Posts  (full guide for staff and AI tools: docs/BLOG-GUIDE.md)
  Each post is one Markdown file in content/blog/. Posts can be written in the
  admin, or a ready-made .md file can be uploaded to content/blog/ on GitHub
  (template: docs/blog-post-template.md).
  New Post > title, page address (set it once), date, category (use the same
  spelling each time, e.g. "Portrait Tips"), tags, related service, cover
  photo, short summary and the post itself. Use "Heading 2" for section
  titles; photos added in the post open full screen when clicked, and the
  image "title" becomes its caption. Linking a related service shows that
  service, its packages and photos under the post. "Feature" pins a post to
  the top of the Blog page; "Draft" hides it from the website.

Gallery Albums
  New Album > title (the caption), service, date, photos (select many at
  once; drag to reorder). Newest albums (by date) appear first. To remove a
  single photo: open the album, click Remove under it, Save. To remove the
  file for good, delete it in the Asset Library (image icon, top left), but
  only if it is not used in any album.

Packages
  Add, edit, remove and drag to reorder. Optionally link a package to a
  service so it also appears on that service's page. "Highlight as Popular
  choice" adds the gold tag.

Photo quality: uploads are converted in the browser to WebP at quality 92,
long edge up to 4096px (smaller photos are never enlarged), and camera
EXIF/GPS data is removed. Upload camera or Lightroom exports in sRGB. Do not
upload photos that were sent through WhatsApp or Messenger: those apps shrink
them (WhatsApp to 1600px), and the website cannot restore the lost detail.


MOVING TO CLOUDFLARE (one-time setup, free plan, no payment card needed)
The site runs as a Cloudflare Worker named "studiothapas" that serves the files
in this repository (settings in wrangler.jsonc; .assetsignore lists files that
are not published). Photos stay in the GitHub repository; Cloudflare serves them
and makes small thumbnails for the gallery automatically.

Done: nameservers moved to Cloudflare, Worker "studiothapas" connected to the
GitHub repo and attached to studiothapas.com.np, Images > Transformations
enabled, admin sign-in through the "sveltia-cms-auth" Worker
(https://sveltia-cms-auth.bidheyakthapa321.workers.dev), which uses the
"Studio Thapas Admin" OAuth app on GitHub (callback: <worker URL>/callback;
Worker variables GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, ALLOWED_DOMAINS).

Still to do:
 1. Worker "studiothapas" > Domains > Add Domain > www.studiothapas.com.np
    (Cloudflare creates the DNS record and HTTPS itself.)
 2. Worker "studiothapas" > Settings > Build > Build watch paths (if offered):
    Include: *     Exclude: images/*
    (The admin uploads each photo in its own commit and saves the album text
    last. This skips a build for every photo-only commit, so one save = one
    build. The final build still publishes all the photos.)
 3. Delete the old Netlify site.

Storage limits with photos in GitHub: each photo is about 1-2 MB, and GitHub
recommends keeping a repository under about 5 GB, so roughly 3,000+ photos.
If that ever gets close, photos can move to Cloudflare R2 (10 GB free, but it
needs a payment card on the account) without changing the website.


FILES
- index.html, service/, gallery/, blog/, blog/post/, 404.html   Pages
- wrangler.jsonc, .assetsignore                                  Cloudflare Worker settings
- worker.js                                                      Adds titles, descriptions, sharing tags and Google
                                                                 structured data to each page from the content;
                                                                 serves sitemap.xml and blog/feed.xml
- style.css, script.js                                           Design and behaviour
- lib/content.js, lib/markdown.js, lib/seo.js                    Shared by script.js and worker.js
- robots.txt                                                     Tells search engines where the sitemap is
- content/home.json, settings.json, seo.json, services.json,
  gallery.json, packages.json                                    Content (written by the admin)
- content/blog/*.md                                              Blog posts, one file each (admin or GitHub upload)
- tools/build-blog.mjs                                           Runs on every deploy: content/blog/*.md -> content/blog.json
- docs/BLOG-GUIDE.md, docs/blog-post-template.md                 How to write blog posts (staff, AI tools)
- images/blog/                                                   Photos uploaded in blog posts
- images/gallery/                                                Photos uploaded so far
- admin/index.html, admin/config.yml                             The admin (Sveltia CMS 0.256.1, pinned)
- favicon.svg, favicon.ico, apple-touch-icon.png                 Browser and phone icons

To preview locally, serve this folder over HTTP, e.g. `python3 -m http.server`,
then open http://localhost:8000/ (opening index.html directly will not load content).
Run `node tools/build-blog.mjs` first so the blog has its content/blog.json.
That preview shows the pages but not the Worker's additions (sitemap, sharing tags);
`npx wrangler dev` runs those too.


SEARCH ENGINES (one-time setup)
1. Google Search Console (https://search.google.com/search-console): add
   studiothapas.com.np, choose the "HTML tag" method, paste only the code into
   Admin > SEO & Sharing > Google Search Console code, save, then click Verify.
2. In Search Console > Sitemaps, submit: sitemap.xml
3. Google Business Profile: use the same name, address and phone as the website.
To check a page's sharing preview, paste its link into
https://developers.facebook.com/tools/debug/ (also refreshes WhatsApp/Facebook previews).


IMPORTANT
- Service cover photos and the wedding feature photo are Unsplash samples.
  Replace them with Studio Thapas originals in the admin.
- Wedding package inclusions are indicative website copy only. Confirm event
  days, crew, deliverables, album details and extras in a written quotation.
- The enquiry form opens WhatsApp; it does not store submissions.
- The four starter blog posts are general guidance written for the website.
  Review them in the admin and adjust anything that does not match how the
  studio works (or tick "Draft" to hide them).
