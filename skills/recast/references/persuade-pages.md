# Persuade and Experience Pages

Load for landing pages, launches, product stories, and portfolios. [Craft recipes](./senior-craft-recipes.md) cover controls, tables, and forms. This file covers the page that has to earn attention and then take an order.

## See it working first

[`examples/tuk.html`](../examples/tuk.html) is a finished page for a fictional spring water. Render it, scroll it, order from it, then list its techniques:

```sh
grep -n "PATTERN [a-z]" <skill-dir>/examples/tuk.html
```

Read the code under the few patterns you need. Take the reasoning, never the look: its bottle, geology, palette, fonts, and section order belong to that product. If your result could be mistaken for Tuk, start the direction again.

## 1. Find the one idea

Finish this sentence before layout: "Scrolling this page feels like ___, because the product ___." Tuk falls through a mountain because its water did. If the reason would suit a competitor, look further into the product: how it is made, what it weighs, how long it takes, what wears out.

- Choose **one object** that stays from the first screen to the order form. It should change when the reader learns or chooses something.
- Give each chapter its own ground, taken from the subject. Give one colour a single meaning and keep it for that.
- Alternate loud and calm chapters. The order form is calm.

## 2. UX before scenery

1. **Say what it is, for whom, and what to do next** on the first screen at 390px, with the main action visible.
2. **Ask for the need before the product.** Let people describe their situation, then hand over a filled-in choice they can change. Never open on an empty cart and a total of zero.
3. **Show cost and limits early:** deposit, delivery fee, date, minimum, maximum. A limit explains itself when it is reached.
4. **Make mistakes cheap.** Keep input after an error, offer Undo instead of a question for reversible removal, and keep a half-filled form and the order after a closed tab. A placed order can be reopened and cancelled.
5. **Tell the truth.** Label invented figures. A prototype says that nothing was sent.

Each async step is one tagged value, such as `idle | checking | ok | outside | invalid | failed`. Give reviewers a way to reach the rare ones, for example `?net=slow` and `?net=fail`.

## 3. Motion with a job

Write one line per animation: "It shows ___." Cut it if the line is empty. Useful jobs: where something went, how much there is, what changed, what a control is attached to.

- **Scroll drives a value the reader can name** (depth, year, amount). Write that value on the page too. Never take over the scroll itself.
- **Change state first, then animate.** Closing the tab mid-animation must lose nothing.
- **Give motion that runs over 5 seconds by itself a visible pause button** and remember the choice.
- **Reduced motion** removes travel, loops, and spin. It keeps every fact and every control.

## 4. Canvas and WebGL

Use a scene only when the product gains from being seen that way. Words, prices, and controls stay in the DOM.

- Run one animation loop. Cancel the pending frame before drawing directly, or each resize adds another loop.
- Stop drawing when the scene is off screen, paused, or settled.
- Cap pixel ratio, and lower resolution before dropping frames.
- Provide a finished page without the scene, for missing WebGL, a lost context, and forced colours.
- Measure on a real GPU. Headless browsers often draw on the CPU and report false slowness.

## 5. Check before showing it

```sh
node <skill-dir>/scripts/page-check.mjs index.html
```

Fix what it reports and run it again until it passes. It audits both themes, eight widths, touch sizes, reduced motion, pause controls, and resizing. It cannot use the page for you, so also try these by hand or in a script:

- Type a full postcode or code, then delete one digit at once. No answer may appear for the old value.
- Fail the request, retry, reload with a half-filled form, then place, reopen, and cancel an order.
- Swipe a sheet away, and use the skip link. The dialog really closes, and focus lands in the target.
- With a scene: take WebGL away while the page runs. The page stays complete.

Then run the full [QA](./stateful-qa-critic.md).

*License: see [`../LICENSE`](../LICENSE) and [`../NOTICE.md`](../NOTICE.md).*
