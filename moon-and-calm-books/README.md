# moonandcalm-books.netlify.app

`public/` is the whole book site. It was copied from the live site on 2026-12-29, because no source was kept anywhere else.

- Edit the pages directly, then deploy all of `public/` to the Netlify project `moonandcalm-books`.
- Keep `data-netlify="true"` on the `sample` and `group-license` forms. Netlify removes it from the pages it serves, and a deploy without it stops those forms.
- `_headers` was rebuilt from the live response headers.
- The monthly puzzle sign-up on `/free/` is the beehiiv form, the same one as on moonandcalm.netlify.app.
- Since 2027-01-01 the site lists 20 books. The five word puzzle books (`cat: "words"`) have `sample: false` in `books.js` because their sample PDFs and inside pages are not here yet. To add them, put `samples/<id>-sample.pdf` and `img/<id>-p1..p3.jpg` in place, remove `sample: false`, and add the sample form to the book page.
- The Complete Library bundle holds 14 books. `words` and `saju` are left out of it in `index.html`.
