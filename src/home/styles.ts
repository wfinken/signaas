/*
 * The homepage is a piece of stationery: pink paper, cobalt ink, one red stamp.
 *
 * - Everything readable is ink on paper. Red is only ever a shape (the stamp and
 *   the envelope edge), because red text on pink is hard to read.
 * - Besley, a Clarendon, sets the page; Courier Prime sets anything you would
 *   type. The tones bring their own lettering, listed in hands.ts.
 * - At night the desk goes dark and the ink turns pink. The letter itself stays
 *   pale, because it is still a sheet of paper.
 */
export const CSS = `
:root {
  color-scheme: light dark;
  --desk: light-dark(#f9c3cf, #131a5e);
  --ink: light-dark(#1d2bb8, #ffd3dc);
  --rule: light-dark(rgb(29 43 184 / .28), rgb(255 211 220 / .26));
  --sheet: light-dark(#fffdfb, #0d1348);
  --field: light-dark(#fffdfb, #1d2577);
  --solid: light-dark(#1d2bb8, #ffd3dc);
  --on-solid: light-dark(#fffdfb, #131a5e);
  --band: light-dark(#1d2bb8, #0a0f3b);
  --paper: #fffdfb;
  --pen: #1d2bb8;
  --pink: #f9c3cf;
  --red: #ee3f2c;
  --text: "Besley", "Rockwell", "Roboto Slab", Georgia, serif;
  --type: "Courier Prime", "Courier New", Courier, monospace;
  --gutter: max(5vw, 18px);
}
* { box-sizing: border-box; min-width: 0; }
html { -webkit-text-size-adjust: 100%; scroll-behavior: smooth; }
body {
  margin: 0; background: var(--desk); color: var(--ink);
  font: 400 17px/1.55 var(--text); overflow-x: clip;
}
h1, h2, h3, p, ul, dl, dd, pre { margin: 0; padding: 0; }
h1, h2 { font-weight: 600; line-height: 1.06; letter-spacing: -.02em; text-wrap: balance; }
h1 { font-size: clamp(34px, 3.7vw, 52px); }
h2 { font-size: clamp(30px, 3.4vw, 46px); }
h3 { font-size: 20px; font-weight: 600; line-height: 1.25; }
a { color: inherit; text-underline-offset: .18em; text-decoration-thickness: 1px; }
a:hover { text-decoration-thickness: 2px; }
code, pre { font-family: var(--type); }
code { overflow-wrap: anywhere; }
button, input, select { font: inherit; color: inherit; }
button { cursor: pointer; }
:focus-visible { outline: 3px solid var(--red); outline-offset: 2px; }
.wrap { max-width: 1280px; margin-inline: auto; }
.skip { position: absolute; left: -9999px; z-index: 9; background: var(--solid); color: var(--on-solid); padding: 12px 18px; }
.skip:focus { left: 0; top: 0; }

/* The header is the lip of an envelope; the letter slides out from under it. */
.lip { position: relative; z-index: 2; background: var(--desk); }
.lip::after {
  content: ""; display: block; height: 12px;
  background: repeating-linear-gradient(-55deg,
    var(--red) 0 22px, var(--paper) 22px 40px, #1d2bb8 40px 62px, var(--paper) 62px 80px);
}
.lip .wrap { display: flex; flex-wrap: wrap; align-items: center; gap: 0 28px; margin-inline: auto; padding: 10px var(--gutter); max-width: calc(1280px + 2 * var(--gutter)); }
.brand { font-size: 25px; font-weight: 700; letter-spacing: -.03em; text-decoration: none; margin-right: auto; }
.lip nav { display: flex; gap: 24px; }
.lip nav a { text-decoration: none; padding: 10px 0; }
.lip nav a:hover { text-decoration: underline; }

.desk { padding: 0 var(--gutter) 56px; overflow: clip; }
.desk .wrap {
  display: grid; column-gap: clamp(32px, 5vw, 76px);
  grid-template: "say letter" auto "form letter" 1fr / minmax(270px, 370px) minmax(0, 1fr);
}
.say { grid-area: say; padding-top: clamp(32px, 5vw, 64px); }
.say p { margin-top: 16px; }

.letter {
  grid-area: letter; position: relative; background: var(--paper); color: var(--pen);
  min-height: min(660px, 82vh); padding: 44px clamp(22px, 5vw, 72px) 56px;
  display: flex; flex-direction: column;
  box-shadow: 0 1px 0 rgb(19 26 94 / .16), 14px 16px 0 light-dark(#ee9fb1, #0a0f3b);
}
.tail { max-width: 33em; font-size: 16px; }
.stamp-space { float: right; width: 190px; height: 160px; }
.ending { margin-block: auto; padding-block: 34px 26px; min-height: 270px; align-content: center; }
.hand { font-family: var(--hand), cursive; font-size: calc(var(--size) * var(--scale, 1)); line-height: 1.22; }
#message { --size: clamp(38px, 5vw, 70px); }
#message.mid { --size: clamp(33px, 4.2vw, 58px); }
#message.long { --size: clamp(28px, 3.3vw, 45px); }
#message span, #signer span { display: inline-block; }
#signer { --size: clamp(32px, 3.6vw, 50px); margin-top: .5em; }
#role { font-family: var(--type); font-size: 16px; margin-top: 10px; min-height: 1.55em; overflow-wrap: anywhere; }
.pen { position: absolute; left: 0; top: 0; width: 1px; height: 1px; overflow: visible; pointer-events: none; z-index: 1; }

.stamp { position: absolute; top: 34px; right: clamp(20px, 3.4vw, 44px); width: 120px; transform: rotate(3deg); }
.stamp-face {
  height: 144px; padding: 15px 12px 12px; background: var(--red); color: #fff;
  display: flex; flex-direction: column; justify-content: flex-end; text-align: center;
  font-size: 13px; line-height: 1.2;
  -webkit-mask: linear-gradient(#000 0 0) center / calc(100% - 12px) calc(100% - 12px) no-repeat, radial-gradient(circle at 6px 6px, #0000 3.4px, #000 3.9px) -6px -6px / 12px 12px;
  mask: linear-gradient(#000 0 0) center / calc(100% - 12px) calc(100% - 12px) no-repeat, radial-gradient(circle at 6px 6px, #0000 3.4px, #000 3.9px) -6px -6px / 12px 12px;
}
.stamp-face svg { height: 56px; margin-bottom: auto; }
.stamp b { display: block; font-size: 25px; line-height: 1.1; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
.postmark { position: absolute; left: -100px; top: 10px; width: 132px; fill: none; stroke: var(--pen); stroke-width: 1.6; }

form { grid-area: form; margin-top: 26px; display: grid; gap: 14px; align-content: start; }
form label { display: grid; gap: 4px; font-size: 15px; }
.pair { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
input, select {
  width: 100%; height: 46px; padding: 0 13px; font-size: 17px;
  border: 1.5px solid var(--ink); border-radius: 0; background: var(--field); color: var(--ink);
}
input::placeholder { color: var(--ink); opacity: .62; }
select {
  appearance: none; -webkit-appearance: none; padding-right: 38px;
  background-image: linear-gradient(45deg, #0000 50%, var(--ink) 50%), linear-gradient(-45deg, #0000 50%, var(--ink) 50%);
  background-size: 7px 7px; background-position: right 21px center, right 14px center; background-repeat: no-repeat;
}
.btn {
  display: inline-block; min-height: 48px; padding: 10px 20px; font-weight: 600; line-height: 26px; text-align: center; text-decoration: none;
  border: 1.5px solid var(--ink); border-radius: 0; background: transparent; color: var(--ink);
}
.btn:hover { background: var(--field); }
.btn.main { background: var(--solid); color: var(--on-solid); }
.btn.main:hover { background: light-dark(#131d8c, #fff); }
.acts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 4px; }
.acts .btn { padding-inline: 8px; }
.take { display: grid; gap: 10px; margin-top: 8px; padding-top: 16px; border-top: 1.5px solid var(--rule); }
.take fieldset { display: flex; align-items: center; gap: 22px; margin: 0; padding: 0; border: 0; }
.take legend { float: left; font-size: 15px; }
.take label { display: flex; align-items: center; gap: 8px; min-height: 44px; font-size: 17px; }
.take input { width: 20px; height: 20px; margin: 0; accent-color: var(--red); }
.take p { font-size: 15px; line-height: 1.45; }
.letter.black .ending { color: #1a1a1a; }

/* The same line, the way a program receives it. */
.wire { background: var(--band); color: #ffe3e8; padding: 34px var(--gutter) 38px; }
.wire .wrap { display: grid; grid-template-columns: minmax(270px, 370px) minmax(0, 1fr); gap: 20px clamp(32px, 5vw, 76px); }
.wire h2 { font-size: 26px; }
.kinds { display: flex; margin-top: 16px; }
.kinds button { min-height: 44px; padding: 0 16px; border: 1.5px solid var(--pink); border-left-width: 0; background: none; }
.kinds button:first-child { border-left-width: 1.5px; }
.kinds button[aria-pressed=true] { background: var(--pink); color: #131a5e; font-weight: 600; }
.keep { display: flex; align-items: center; gap: 10px; margin-top: 12px; font-size: 16px; min-height: 44px; }
.keep[hidden] { display: none; }
.keep input { width: 22px; height: 22px; accent-color: var(--red); flex: none; }
.call { display: flex; align-items: center; gap: 16px; border-bottom: 1px solid rgb(249 195 207 / .4); padding-bottom: 14px; }
.call code { flex: 1; font-size: 16px; }
.call button { min-height: 44px; padding: 0 16px; border: 1.5px solid var(--pink); background: none; white-space: nowrap; }
.call button:hover, .kinds button:not([aria-pressed=true]):hover { background: rgb(249 195 207 / .16); }
.reply img { display: block; max-width: 100%; height: auto; margin-bottom: 14px; padding: 12px 16px; background: var(--paper); }
.reply { margin-top: 14px; font-size: 16px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; min-height: 6em; }
#status { font-size: 15px; min-height: 1.5em; }

.band { padding: clamp(56px, 7vw, 104px) var(--gutter); }
.lead { max-width: 40em; margin-top: 16px; }
.sheet { background: var(--sheet); }
.tones { list-style: none; margin-top: 40px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: clamp(24px, 4vw, 60px); }
.tones li { border-top: 1.5px solid var(--rule); padding: 0 0 22px; }
.tones button { display: block; width: 100%; padding: 16px 0 6px; border: 0; background: none; text-align: left; }
.tones .hand { --size: 37px; display: flex; align-items: center; height: 58px; white-space: nowrap; }
.tones button:hover .hand { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: .16em; }
.tones [aria-pressed=true] .hand::before { content: ""; width: 13px; height: 13px; margin-right: 12px; background: var(--red); border-radius: 50%; flex: none; }
.tones p { font-size: 16px; line-height: 1.45; }
.tones .slugs { font-size: 15px; margin-top: 6px; }

.two { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 40px clamp(32px, 6vw, 96px); align-items: start; }
.defs > div { display: grid; grid-template-columns: 12.5em minmax(0, 1fr); gap: 4px 20px; padding: 13px 0; border-top: 1.5px solid var(--rule); }
.defs dt { font-family: var(--type); font-weight: 700; overflow-wrap: anywhere; }
.defs + h3 { margin-top: 44px; }
h3 + .defs { margin-top: 14px; }
.examples { display: grid; gap: 22px; }
.examples pre { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 16px; line-height: 1.5; }
.examples pre b { display: block; margin-bottom: 4px; }
.aside > * + * { margin-top: 18px; }
.aside > .examples { margin-top: 44px; }
.file { background: var(--paper); color: var(--pen); padding: 30px clamp(20px, 3vw, 40px) 34px; box-shadow: 12px 14px 0 light-dark(#ee9fb1, #0a0f3b); }
.file p { font-family: var(--type); font-weight: 700; padding-bottom: 14px; margin-bottom: 16px; border-bottom: 1.5px solid rgb(29 43 184 / .28); }
.file pre { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 16px; }
.file mark { background: var(--pink); color: inherit; padding: 2px 4px; margin-left: -4px; }
footer { background: var(--band); color: #ffe3e8; padding: 34px var(--gutter); }
footer .wrap { display: flex; flex-wrap: wrap; gap: 10px 30px; }
footer span { margin-right: auto; }

@media (max-width: 980px) {
  .tones { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .two { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 820px) {
  .desk .wrap { grid-template: "say" "letter" "form" / minmax(0, 1fr); }
  /* Stacked, the letter follows the headline instead of the envelope. */
  .say { padding-top: 30px; padding-bottom: 28px; }
  .letter { min-height: 0; padding-top: 30px; margin-right: 10px; }
  .ending { min-height: 230px; }
  form { margin-top: 46px; }
  .wire .wrap { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 560px) {
  .lip nav { gap: 18px; font-size: 16px; }
  .stamp { width: 96px; top: 20px; right: 16px; }
  .stamp-face { height: 120px; padding-top: 12px; font-size: 13px; }
  .stamp-face svg { height: 38px; }
  .stamp b { font-size: 21px; }
  .stamp-space { width: 108px; height: 128px; }
  .postmark { display: none; }
  .tones { grid-template-columns: minmax(0, 1fr); }
  .defs > div { grid-template-columns: minmax(0, 1fr); }
  .call { flex-wrap: wrap; }
  .call code { flex: 1 1 100%; }
}
@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
`;
