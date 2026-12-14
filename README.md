# SPC Electrotech dynamic website

Run with Node.js 24 LTS (built-in SQLite support). No packages or build step are required.

```sh
node server.mjs
```

Open http://127.0.0.1:4173/index.html. Use the navigation for Home, Products, Industries, Company, and Contact. The catalogue displays six product families without search controls. Existing filtered URLs and the API remain supported. Edit catalogue.json to update product data. The server reads it on every request. /api/products returns the same catalogue as JSON and accepts q and category. Product enquiry links preselect equipment on the contact form. See the delivery configuration below.

## Deployment

Use a Node-capable host. Deploy these files to staging first. Configure the existing site's reverse proxy to route /index.html, /products.html, /industries.html, /company.html, /contact.html, and /api/products to this service. Route / as well if it currently serves the homepage. Leave all other legacy routes and assets with their existing origin. Keep preview pages out of search indexing. Set SPC_LIVE=1 only for the production service on spcelectrotech.com. If an upstream host requires a listen address or port, set HOST and PORT to the values it specifies.

The Company page includes published manufacturing details and historical certification documentation. The Contact page uses the existing email and phone details. Equipment photos still load from the existing website, so retain the existing /images/marquee/ files. Keep a copy of the previous route configuration and homepage before rollout. Verify all eight routes, existing filtered URLs, images, and contact workflows on staging. Restoring the old proxy routing is the rollback.


## Enquiry delivery and map

Local preview works without an account. To test successful submissions with sample data only, set SPC_PREVIEW_LOG to an absolute path in a private directory outside this project before running the server. The preview writes one JSON line per accepted submission and clearly indicates that no email was sent.

For production, set RESEND_API_KEY and SPC_FROM_EMAIL using a verified sender domain. The destination is spc@spcelectrotech.com and the visitor's email is used for replies. Enable request rate limiting for POST /contact.html at the reverse proxy. Verify an approved test message reaches the destination mailbox before release. Keep secrets out of source control and do not enable the preview log in production.

The map searches for the business name and published Badarpur address. Verify the result in Google Maps before release and use its official place embed if available. The written address and directions link remain visible.

The favicon is the supplied SPC logo at /favicon.webp. Include this route in the existing reverse proxy configuration.

The company page includes two supplied historic certification images. Include /certificate-iso.png and /certificate-marks.png in reverse proxy routing.

The Industries page uses three representative stock-style views in /industry-stock.webp. The images are illustrative, generated for the redesign. Include this asset route in the reverse proxy configuration.

The company work-practice cards use generated illustrative stock-style images from /practice-stock.webp. Include this asset route in reverse proxy routing.

## Media
The homepage and products introductions use the same illustrative Pexels industrial-control-panel footage by Dominik Zitka (https://www.pexels.com/video/industrial-control-panel-with-colorful-buttons-31751401/). The MP4 is externally served, with local switchgear imagery as the fallback. Visitors who prefer reduced motion or use a data-saving setting see the still image. The decorative video plays briefly, then holds a still frame. It has no visible media controls.
SPC's original equipment gallery and certificate files remain intact. The new still photographs are generated representative stock-style imagery. Include /hero-contact.webp, /hero-industry.webp, /hero-switchgear.webp, /upgrade-panel.webp and /equipment-icons.svg in the reverse proxy routes.

The Company hero uses the generated representative image /hero-company.webp. Include this asset in reverse proxy routing. Product family and existing filtered URLs remain supported; the catalogue has no category or keyword search UI.

Typography uses Poppins from Google Fonts with Segoe UI, Arial and sans-serif fallbacks.

## Industry solution pages and search indexing
Three editorial landing pages are linked from Home and Industries:
- /industries/industrial-process-plants
- /industries/commercial-residential-buildings
- /industries/hospitals-institutions

Edit industry-articles.json to update article copy. Related product cards are drawn from catalogue.json by product title. Route /industries/*, /robots.txt, /sitemap.xml and the three individual industry WebP images through the Node service. The sitemap lists all eight canonical pages in production only (SPC_LIVE=1). Preview pages retain noindex and a disallow-all robots.txt. Production articles include breadcrumb structured data. Industry hero photographs are representative stock-style illustrations.

Also route the three /solution-*.webp assets through the Node service for the technical solution photographs.

## Content review
See CONTENT-VERIFICATION.md for source references, scope of verification and outstanding company approvals.


## Article CMS

Open http://localhost:4173/admin after running node server.mjs. On a fresh local-only preview, create your own first administrator with a unique password (12 characters minimum). There is no default password. The public Resources centre is at http://localhost:4173/resources; it links the three migrated industry landing pages. Additional articles, guides and verified case studies become public when published. The three original industry articles keep their URLs, layouts and original publication status.

### Editorial workflow

- Use All content or Industry pages; create Articles, Technical guides or Case studies using the New buttons.
- The native structured editor supports headings, paragraphs, lists, quotes, tables (pipe-delimited), images and links. It purposely does not accept arbitrary HTML. Upload JPEG/PNG/WebP via Media library, then select the asset from the editor. Supply descriptive alt text.
- Save draft or submit for review; draft updates do not replace existing published versions. Save & preview opens an authenticated, noindex preview. Editors and admins publish or archive; authors edit their own content and submit for review. Industry pages cannot be archived. Published article slugs are locked. Revision history supports restoring old snapshots as a draft.
- Administrators can add users and manage categories/tags. Use separate named accounts, not shared admin accounts.
- The public site renders published documents on the server, lists recent resources on the home page, supports search/category filtering, pagination, related products and industry links, generates article metadata and updates the production sitemap automatically.

### Persistence and deployment

By default, the SQLite database lives in .cms-data/cms.sqlite in the project directory. It is not included in this ZIP. The first run imports the existing 3 industry records. Set SPC_CMS_DATA to a persistent private directory outside the public web root on the server. The database includes uploaded image bytes, users, sessions, content and revisions. Back up the database using SQLite's online backup or stop the service and copy the entire data directory (including WAL files if present). Never commit this directory. Verify restore on staging.

Local initial setup is available only when SPC_LIVE is not 1, the connection is loopback, the Host is localhost/127.0.0.1 and no accounts exist. For production provision the initial admin through environment variables SPC_CMS_ADMIN_USER and SPC_CMS_ADMIN_PASSWORD (strong unique secret, use host secret manager). Remove the bootstrap secret after initial provisioning. Set SPC_LIVE=1 only behind HTTPS; admin cookies are Secure in live mode. Restrict admin access further at the proxy, enforce request throttling and backup policies. No messages are sent during the CMS tests.

Route /admin, /admin/*, /resources, /resources/*, /media/* and /industries/* in addition to existing site routes. Only published media is publicly accessible; admin/drafts are noindex and not in sitemap. Do not expose the database or project files directly through a static web server. Test HTTPS, monitoring, login rate limiting at proxy and backup/restore before launch.

### Test

Run node test-cms.mjs from the project folder. It creates an isolated temporary database with synthetic credentials and content, exercises HTTP routes, permissions, publishing, preview, archive, media and sitemap, and removes the temporary database. It does not modify a running website database.
#   S P C - E l e c t r o t e c h - W e b s i t e  
 #   S P C - E l e c t r o t e c h - W e b s i t e  
 