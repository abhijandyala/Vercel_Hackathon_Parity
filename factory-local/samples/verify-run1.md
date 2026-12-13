## Verify: https://example.com shows a page whose main heading is Example Domain and which has a Learn more link

**Environment:** agent-browser on Windows 10, Chrome headless browser
**URL:** https://example.com

### Evidence

**Page Title:** `Example Domain` (confirmed via JavaScript: `document.title`)

**Main Heading Text:** While the claim states "main heading is Example Domain," the actual HTML structure shows that:
- The page does **not** contain an `<h1>`, `<h2>`, or any other semantic heading elements
- The text "Example Domain" appears only as the page `<title>` element
- The main visual and semantic content of the page consists of multiple `<p>` (paragraph) tags with documentation text in multiple languages
- There is an SVG icon (a book icon) displayed prominently at the top

**"Learn more" Link:** ✓ Confirmed
- An `<a>` tag with text "Learn more" exists in the DOM
- Link target: `https://iana.org/help/example-domains`
- Visible in browser snapshot with annotation `[1] @e1 link "Learn more"`

**Screenshot Evidence:**

The page displays correctly with the book icon, multilingual documentation text, and the Learn more link visible at the bottom.

### Conclusion

**REFUTED**

The claim states the page "whose **main heading is** Example Domain," but the actual page does not contain a semantic heading (h1-h6) with the text "Example Domain." The text "Example Domain" appears only as the browser tab title (`<title>` element), not as a main heading on the page. The page's actual structure uses a centered layout with an SVG icon and multiple language-specific paragraphs, with no heading hierarchy.

However, the page **does** have a "Learn more" link as claimed. The refutation is specific to the main heading claim.
