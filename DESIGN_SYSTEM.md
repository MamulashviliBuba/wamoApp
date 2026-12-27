# Wamo design system

Keep the original illustrated Georgian mark. Use photography as the focus and reserve rose for actions, selection and favorites. Champagne identifies savings. Mint signals positive outcomes.

| Token | Night | Day |
| --- | --- | --- |
| Background | #120f12 | #fff9f3 |
| Surface | #211c21 | #ffffff |
| Text | #fff9f7 | #25171d |
| Rose | #ff8199 | #ae204c |
| Gold | #ffda95 | #854a04 |

Use GeorgianMain from assets/fonts/georgianMain.ttf across all screens. Noto Sans Georgian and Arial cover missing glyphs. Keep Georgian in natural case. Headlines scale from 25 to 36px with a 1.28 line height. Use tabular figures for prices. Body text starts at 15px.

Use 8px control gaps, 16px gutters, 18px image corners and 22px panels. Aim for 44px controls. The weekly calendar compresses on small phones. Preserve environment safe areas and room for the bottom dock. At 700px grids expand to three columns. At 840px navigation moves to a sticky left column.

A featured slide combines photography, a price comparison and a separate heart button. Standard tiles link to an offer or venue. Entries are compact timeline and map rows. Native dialogs host transient tasks. Use 220ms feedback with opacity and transforms. Reduced motion disables transitions and animation.

## Icon, label and count alignment

On every new or redesigned screen, center the visible text and digits vertically against the icon, including trailing chevrons. Use the shared .icon-label layout for inline groups, --font-control for labels and .icon-count for numbers. Center the combined icon and count above its caption. Keep icon-only controls centered without shifting the SVG. Avoid per-button offsets.

Before shipping, check Georgian, English and Russian at phone widths in both themes. Inspect the visible shapes as well as the element boundaries. Check zero and multi-digit counts, button pairs, settings rows and theme switches.

Include helper text with icons (such as the birthday privacy note), search and input fields, travel labels, navigation and section headings in alignment reviews. Inspect both single-line and wrapped copy. Use the shared control font for inline text and preserve the centered layout of stacked icons and captions.
