STUDIO THAPAS WEBSITE
=====================

Live site:   https://studiothapas.com.np/
Admin:       https://studiothapas.com.np/admin/
Repository:  https://github.com/bidheyakthapa/studiothapas (branch: main)

Plain HTML/CSS/JS with no build step. Every save in the admin is a commit to
`main`, and the host redeploys the site automatically (about a minute).


PAGES
- /                       Home: hero, services, packages, gallery preview, contact
- /service/?s=<address>   One page per service: description, packages, photos, related services
- /gallery/               Full gallery with filters and pagination (?service=<address>&page=2)
- /404.html               Not-found page


USING THE ADMIN (/admin/)
Sign in with GitHub. Only GitHub accounts with write access to the repository
can sign in (GitHub repo > Settings > Collaborators > Add people).

Home Page
  Hero heading, intro text and hero photos (at least one; with two or more
  they fade from one to the next), the "Also available" note, and the
  packages intro and note.

Contact & Social Links
  Phone, WhatsApp number (enquiries open WhatsApp to it), address, opening
  hours and the footer links (Facebook, Instagram, ...). Links open in a new tab.

Services
  Add, edit, remove and drag to reorder. Each service has a name, a page
  address (e.g. "wedding"; set it once, because albums and packages are
  linked to it), a short name for the gallery buttons, a small label, a short
  description, a cover photo, a full description and "What's included".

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

Done so far: nameservers moved to Cloudflare, Worker connected to the GitHub
repo (studiothapas.bidheyakthapa321.workers.dev), studiothapas.com.np attached,
Images > Transformations enabled.

Still to do:
 1. Worker "studiothapas" > Settings > Domains & Routes > Add > Custom domain >
    www.studiothapas.com.np  (Cloudflare creates the DNS record and HTTPS.
    Worker domains do not appear as normal records on the DNS page.)
 2. Worker "studiothapas" > Settings > Build > Build watch paths (if offered):
    Include: *     Exclude: images/*
    (The admin uploads each photo in its own commit and saves the album text
    last. This skips a build for every photo-only commit, so one save = one
    build. The final build still publishes all the photos.)
 3. Admin sign-in: deploy the Sveltia CMS Authenticator as a second Worker
    (https://github.com/sveltia/sveltia-cms-auth, "Deploy to Cloudflare Workers"),
    register its GitHub App (Redirect URI: <authenticator URL>/callback), install
    the app on the studiothapas repository, and set the Worker variables
    GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET (as a secret) and
    ALLOWED_DOMAINS = studiothapas.com.np, www.studiothapas.com.np
 4. Then in admin/config.yml replace `site_domain: studiothapas.netlify.app`
    with `base_url: <authenticator URL>`.
    Until then, "Sign In with GitHub" keeps using the old Netlify site.
 5. After step 4 works, delete the Netlify site (not before: the admin login
    depends on it until then).

Storage limits with photos in GitHub: each photo is about 1-2 MB, and GitHub
recommends keeping a repository under about 5 GB, so roughly 3,000+ photos.
If that ever gets close, photos can move to Cloudflare R2 (10 GB free, but it
needs a payment card on the account) without changing the website.


FILES
- index.html, service/index.html, gallery/index.html, 404.html   Pages
- wrangler.jsonc, .assetsignore                                  Cloudflare Worker settings
- style.css, script.js                                           Design and behaviour
- content/home.json, settings.json, services.json,
  gallery.json, packages.json                                    Content (written by the admin)
- images/gallery/                                                Photos uploaded so far
- admin/index.html, admin/config.yml                             The admin (Sveltia CMS 0.256.1, pinned)
- favicon.svg, favicon.ico, apple-touch-icon.png                 Browser and phone icons

To preview locally, serve this folder over HTTP, e.g. `python3 -m http.server`,
then open http://localhost:8000/ (opening index.html directly will not load content).


IMPORTANT
- Service cover photos and the wedding feature photo are Unsplash samples.
  Replace them with Studio Thapas originals in the admin.
- Wedding package inclusions are indicative website copy only. Confirm event
  days, crew, deliverables, album details and extras in a written quotation.
- The enquiry form opens WhatsApp; it does not store submissions.
