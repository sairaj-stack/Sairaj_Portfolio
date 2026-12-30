Sairaj Watkar | Portfolio

Run and deploy
--------------
Extract the ZIP. The folder containing index.html is ready to upload to Netlify
or any static host. No package installation, build step or CDN is required.
All fonts, animation libraries, images and laptop frames are included.

For the full Three.js version, use the hosted page or start a local HTTP server
from the extracted folder. For example, run the following command with Python 3.

    python -m http.server 8000

Then visit http://localhost:8000 in a current desktop browser. Opening index.html
directly from disk uses the rendered frames because WebGL texture access on
local file URLs varies across browsers.

Motion
------
Scroll down from the mountain scene to pull the camera out of the laptop.
Continue through Selected work to change the screen, or scroll back to reverse.
The filter buttons control which projects appear in the sequence. Each View concept
link opens a larger preview. Use the close button or Escape to dismiss it.

On wide screens with WebGL 2, studio.js draws a hinged laptop in real time.
The original 96 frames are used for smaller screens or unavailable 3D support.
Narrow layouts show a separate laptop with each project. Reduced motion,
data saving, very slow connections and short viewports use a still introduction.
Touch and keyboard scrolling stay native.

Edit the portfolio
------------------
index.html contains the copy, links, contact details and project order.
style.css sets the layout and typography. fx.css and fx.js handle the title
animation, grain, vignette, mist and stars. motion.css and motion.js control
the project layout, desktop smoothing, reveals and responsive motion.
cinema.js coordinates the camera path and frame fallback. script.js handles
navigation, filtering, preview dialogs and copying the email address.

AnantWebs
---------
Select Try page editor in the first project. Use Edit gallery to change the
heading, column count, search field and short descriptions. Add module lets
you insert an article. Preview page hides the editing controls. Open the
navigation menu and choose Edit page to return. Reset or close to start over.

This browser-only demo recreates the AnantWebs editor using the public logo
and gallery artwork from https://anantwebs.com/. No sign-in is required.
No records are requested or saved. Demo changes last until the dialog closes.
The layout is in the anant-demo template in index.html, with behavior in
anant.js and styling in anant.css. The laptop uses anant-gallery.webp and
anant-editor.webp in assets/previews. The other three preview images are
illustrative concepts. To change them, replace booking.webp, auction.webp or
access.webp with 16:9 WebP files and update their labels in index.html.

Keep all 96 files in assets/sequence together. The portrait, resume and
contact details belong to Sairaj Watkar. Several project links lead to his
GitHub profile. Replace those URLs with individual repository links if desired.

Libraries
---------
vendor/ includes GSAP and ScrollTrigger 3.13.0, Lenis 1.3.11 and a browser
bundle of Three.js r180. Retain the license files and source headers.
GSAP license terms are available at https://gsap.com/standard-license/
