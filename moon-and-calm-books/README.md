# moonandcalm-books.netlify.app

`public/` is the whole book site. It was copied from the live site on 2026-12-29, because no source was kept anywhere else.

- Edit the pages directly, then deploy all of `public/` to the Netlify project `moonandcalm-books`.
- Keep `data-netlify="true"` on the `sample` and `group-license` forms. Netlify removes it from the pages it serves, and a deploy without it stops those forms.
- `_headers` was rebuilt from the live response headers.
- The monthly puzzle sign-up on `/free/` is the beehiiv form, the same one as on moonandcalm.netlify.app.
