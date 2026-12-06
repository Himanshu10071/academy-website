# Prince Academy design

Prince Academy sells recorded video courses. Public pages help visitors evaluate a course and play a free demo. Student screens prioritize learning and purchase decisions. Admin screens prioritize scanning records and acting on them.

## Visual system

- Use warm ivory `#f8f5ee` for the canvas, ink `#222824` for text, and deep green `#265549` for primary actions. Use off-white on raised surfaces and pale sage for the demo section. State messages pair color with plain labels.
- Instrument Serif is the public display face. Geist is the UI and body face. Both are served locally. Use tabular numerals for money and duration.
- Use the original square academy logo from `frontend/public/academy-logo.svg`. Keep the text wordmark beside it in shared navigation for legibility at small sizes.
- Align sections to the same responsive content width. Give public pages space for reading and keep student and admin layouts compact enough for their tasks.
- Keep media at stable aspect ratios. Use course artwork and teacher photos when available. Omit missing or broken artwork in the public catalog. The homepage study image is generated editorial art illustrating recorded study.
- Use a compact dashed drop zone with a keyboard-accessible browse action for admin images, MP4s, and lecture recovery. Keep the preview or filename, progress, and available actions inside the picker. Explain image upload requirements next to publication and activation controls.
- Use a single hero entrance and short control transitions. Reduced-motion preferences disable them. Keep playback controls keyboard-accessible, use native dialogs, and provide clear focus indicators, skip links, and descriptive actions.

## Frontend placement

The public shell is styled in `frontend/src/app/public.css`. The `public-wrap` class sets shared content edges. Reusable controls and icons live in `frontend/src/components/ui`. Data and authorization continue through the existing typed API client and backend.

## Homepage artwork

`frontend/public/study-session.webp` was created with the built-in ImageGen tool and optimized for the web.

> Photorealistic editorial homepage photograph for Prince Academy, a recorded-course coaching academy. Wide 4:3 composition, camera slightly overhead and looking across a dark warm walnut study table. A small tablet on the left shows a believable recorded math lesson: only an instructor's hand writing a simple parabola on a deep forest-green chalkboard, no interface, no face. In the right foreground a slightly opened cream notebook with a few unobtrusive handwritten marks and a sharpened wood pencil. Quiet Indian afternoon window light enters from upper left, warm paper highlights and deep green shadows, warm analog color, deliberate uncluttered magazine composition, real textures. No brand marks, overlays, legible text, watermark, or UI. This is illustrative editorial art, not a portrait of an actual teacher.

## Redesign phases

1. Public catalog, course details, demo player, and not-found screens.
2. Accounts and learning. Sign-in pairs an academy introduction with Google sign-in and stacks on mobile. Account actions share a compact disclosure. My Courses leads with the course action, and the watch page places the lesson title above the player with the curriculum alongside it on wide screens.
3. Checkout separates the catalog price and payment action. Confirmation gives pending, delayed, and failed checks distinct states. Refund requests show the saved deadline, review requirement, and effect on course access, with the status and academy note in history.
4. Admin catalog and video operations. A compact workspace navigation marks the current section. Course publication has a dedicated panel, and teacher and video lists lead with the existing records. Lecture rows keep preview and order controls close to the title and group secondary actions.
5. Admin finance puts payment history and refund requests one step apart. Payment rows reflow on narrow screens, and the refund queue keeps the amount, decision status, and student’s reason together.
