# KrishiAI landing page

A separate Next.js page: a 3D spiral of glass cards, a short intro, and a scroll that turns night into day.
It does not change the main app in `frontend/`.

```bash
npm install
npm run dev
```

- Words, links and card titles: `lib/content.ts`
- Card pictures: `public/cards/01.jpg` to `12.jpg`, 512 × 768. A missing one becomes a colour gradient.
- Shape of the spiral: `lib/spiral.ts`. Glass: `components/glass.ts`.
- Intro: `components/useIntro.ts`. Scroll steps, in percent: `components/useScrollScene.ts`.
- `public/fan.webp` is the picture shown without WebGL. Make a new one after you change the cards.

To put it online, make a new Vercel project from this repository with `landing` as its root directory.

The rice leaf photos are from the
[IoT-RiceMobileNet set](https://huggingface.co/datasets/Project-AgML/rice_leaf_disease_classification_bd)
by Masud et al. (2026), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), cropped.
