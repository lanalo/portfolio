# lanaloncar – portfolio

Static portfolio site (plain HTML + CSS, no build step), hosted on GitHub Pages.

## Publish

1. Create a new repo on GitHub, e.g. `lana-loncar.github.io` (use your username) or `portfolio`.
2. Push this folder:
   ```bash
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin gh-pages
   ```
3. In the repo: **Settings → Pages → Source: Deploy from a branch → `gh-pages` / root → Save**.
4. After a minute the site is live at `https://<you>.github.io/` (or `/<repo>/`).

## Custom domain (optional)

Add a `CNAME` file with your domain (e.g. `lanaloncar.com`) and point the DNS to GitHub Pages.

## Assets

Images and videos are still loaded from Framer's CDN and Cloudinary. To own them fully,
download them into `assets/` and update the `src` paths in `index.html`.
