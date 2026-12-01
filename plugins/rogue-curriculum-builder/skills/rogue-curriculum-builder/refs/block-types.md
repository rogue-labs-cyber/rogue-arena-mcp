# Block Types Reference

`curriculum_write` writes a chapter's (or CTF node's) blocks in one call: `curriculum_write({ chapter: "<chapter id>", content: [...] })`, or `node` in place of `chapter`. `content` is one flat list with one item per block, nested blocks too, and the call writes every item or none. An item's `id` says what it is:

- **No `id`, or a short name** that only links items (such as a container its children name in `parentId`): a new block. New blocks go after the block named in `after`, or at the start, in the order sent, and get their UUIDs from the curriculum service.
- **A block's UUID** (from `curriculum_read` with `show: "blocks"`): that block is replaced whole, wherever it stands. Send the whole block, not only the fields that change. A UUID the chapter does not hold is refused.

A block inside a tabbed widget tab or a column sets `parentId` to the container's `id` and `slot` to the tab (0-1) or column (0-based); a top-level block has neither. The answer's `blocks` are the chapter's blocks as they now stand, and `written` lists each block sent with its id and whether it was added, changed or unchanged. The tables below list each block's own fields beside those links.

## Rich Text Block

Type value: `"richText"` (use in the `type` field)

| Field | Type | Required | Default |
|-------|------|----------|---------|
| type | `"richText"` | Yes | — |
| slate | `SlateNode[]` | Yes | — |
| color | `string` | No | `"#ffffff"` |
| lineHeight | `number` | No | `1.5` |

### Slate Structure

The `slate` field is an array of Slate.js element nodes. Each element has a `type` and `children`.

**Element Types:**
- `heading-1`, `heading-2`, `heading-3` — Headings
- `body-1`, `body-2`, `body-3` — Body text (body-1 is default)
- `bulleted-list` — Unordered list container
- `numbered-list` — Ordered list container (has `listStyleType` and `startNumber`)
- `list-item` — List item (only inside list containers)

**Text Marks (combinable on any text node):**
- `bold: true` — Bold text
- `italic: true` — Italic text
- `underline: true` — Underlined text
- `strikethrough: true` — Strikethrough text
- `code: true` — Inline code
- `smallCaps: true` — Small caps
- `color: "#hex"` — Custom text color

### Examples

**Paragraph with bold:**
```json
{ "type": "body-1", "children": [
  { "text": "This is " },
  { "text": "bold text", "bold": true },
  { "text": " in a paragraph." }
]}
```

**Heading:**
```json
{ "type": "heading-1", "children": [{ "text": "Main Title" }] }
```

**Bulleted list:**
```json
{ "type": "bulleted-list", "children": [
  { "type": "list-item", "children": [{ "text": "First item" }] },
  { "type": "list-item", "children": [{ "text": "Second item" }] }
]}
```

**Numbered list:**
```json
{ "type": "numbered-list", "listStyleType": "decimal", "startNumber": 1, "children": [
  { "type": "list-item", "children": [{ "text": "Step one" }] },
  { "type": "list-item", "children": [{ "text": "Step two" }] }
]}
```

**Mixed formatting:**
```json
{ "type": "body-1", "children": [
  { "text": "Run " },
  { "text": "npm install", "code": true },
  { "text": " to install " },
  { "text": "all", "bold": true, "italic": true },
  { "text": " dependencies." }
]}
```

**Complete rich text block:**
```json
{
  "type": "richText",
  "color": "#ffffff",
  "lineHeight": 1.5,
  "slate": [
    { "type": "heading-1", "children": [{ "text": "Network Configuration" }] },
    { "type": "body-1", "children": [
      { "text": "Configure the network using " },
      { "text": "JSON", "code": true },
      { "text": " format:" }
    ]},
    { "type": "numbered-list", "listStyleType": "decimal", "startNumber": 1, "children": [
      { "type": "list-item", "children": [{ "text": "Set the IP address" }] },
      { "type": "list-item", "children": [{ "text": "Configure DNS" }] }
    ]}
  ]
}
```

## Code Block

Type value: `"code"`

| Field | Type | Required |
|-------|------|----------|
| type | `"code"` | Yes |
| codeLanguage | enum | Yes |
| code | `string` | Yes |

Languages: `javascript`, `python`, `java`, `csharp`, `cpp`, `html`, `css`, `sql`, `bash`, `powershell`, `json`, `xml`, `yaml`

## Divider Block

Type value: `"divider"`

| Field | Type | Default |
|-------|------|---------|
| type | `"divider"` | — |
| color | `string` | `"#444444"` |
| thickness | `number` | `1` |

## Callout Block

Type value: `"callout"`

| Field | Type | Required |
|-------|------|----------|
| type | `"callout"` | Yes |
| variant | enum | Yes |
| title | `string` | Yes |
| content | `string` | Yes |

Variants: `danger`, `info`, `success`, `warning`

## Image Block

Type value: `"image"`

| Field | Type | Required |
|-------|------|----------|
| type | `"image"` | Yes |
| imageId | `string` | Yes (from media library) |
| alt | `string` | No (default `""`) |
| caption | `string` | No (default `""`) |
| widthPct | `number` | No (default `100`) |
| alignment | enum | No |

Alignments: `left`, `center`, `right`

## Video Block

Type value: `"video"`

| Field | Type | Required |
|-------|------|----------|
| type | `"video"` | Yes |
| videoId | `string` | Yes (from media library) |
| title | `string` | No |
| description | `string` | No |

## PDF Block

Type value: `"pdf"`

| Field | Type | Required |
|-------|------|----------|
| type | `"pdf"` | Yes |
| pdfId | `string` | Yes (from media library) |
| title | `string` | No |
| pageStart | `number` | No |
| pageEnd | `number` | No |
| allowDownloadForPageRange | `boolean` | No |
| allowDownloadForAllPages | `boolean` | No |

## File Download Block

Type value: `"fileDownload"`

| Field | Type | Required |
|-------|------|----------|
| type | `"fileDownload"` | Yes |
| files | `Array` | Yes |

`files` is `[{ mediaId: string, displayName?: string, caption?: string }]` — one or more downloadable artifacts the student should grab locally (config files, sample payloads, lab packets, scripts). Each entry references an existing item in the media library; pick IDs via `curriculum_read` (`show: "mediaSearch"` or `show: "mediaBrowse"`), or upload net-new files with `curriculum_upload_media` (the `id` it answers is the `mediaId`). The block goes in with `curriculum_write` like any other.

## Question Block

Type value: `"question"`

| Field | Type | Required |
|-------|------|----------|
| type | `"question"` | Yes |
| questionNumber | `number` | No |
| questionText | `string` | Yes |
| questionType | enum | Yes |
| answers | `Array` | For `multiple` / `multi_select` |
| pairs | `Array` | For `matching` |
| distractors | `string[]` | For `matching` (optional noise values on right side) |
| items | `Array` | For `ordering` |
| image | `ImageRef` | For `diagram_selection` |
| regions | `Array` | For `diagram_selection` |
| showHotspots | `boolean` | For `diagram_selection` (default `false`) |

Question types: `short`, `long`, `multiple`, `multi_select`, `matching`, `ordering`, `diagram_selection`, `file_upload`

For `multiple` / `multi_select`, `answers` is: `[{ id: string, text: string, correct: boolean }]`.
- `multiple` enforces exactly one `correct: true`. Binary scoring.
- `multi_select` allows one or more `correct: true`. Students earn partial credit via Jaccard similarity (`|chosen ∩ correct| / |chosen ∪ correct|`).

For `matching`, `pairs` is: `[{ id: string, leftText: string, rightText: string }]`.
- Each pair links one left term to its right counterpart. Aim for 4–8 pairs.
- Students earn partial credit via `correctPairs / totalPairs`.
- Optional `distractors: string[]` — right-side noise values that match no left term. Students must reject them. Keep to ~2–3 max.

For `ordering`, `items` is: `[{ id: string, text: string }]`.
- Array order is the canonical correct order students must reproduce.
- Students earn partial credit via `correctPositions / totalPositions` (each item placed in its canonical slot counts).

For `diagram_selection`, `image` is `{ kind: "inline", base64: string, mimeType: "image/png" | "image/jpeg" }` and `regions` is `[{ id: string, label: string, shape: "rect", coords: { x, y, w, h }, isCorrect: boolean }]`.
- The image must be PNG or JPEG, &le;500KB raw. SVG is rejected at every layer for security.
- Region `coords` are normalized to the 0..1 range.
- Students click the hotspots they think are correct. Grading uses Jaccard similarity on selected region IDs (`|chosen ∩ correct| / |chosen ∪ correct|`).
- `showHotspots: true` renders visible region outlines (pick-from-image mode, easier). Leave unset/false for blind hotspot hunting (harder).

A question is written like any other block: the whole question, with its answers, pairs, items or regions, as one item of `curriculum_write`'s `content`. A new question has no block `id`; the answer's `written` list gives it its id. To change a question (add an option, reword a pair, reorder items, move a region, replace the image), send the block again with its `id`, whole, with the part changed. To delete a question, `curriculum_remove({ kind: "block", ids: ["<question block id>"] })`. Each answer, pair, item and region carries its own short `id`.

### MULTI_SELECT example

Use for "select all that apply" questions. Every option goes in the one block:

```json
{
  "type": "question",
  "questionType": "multi_select",
  "questionText": "Which of these are enumeration tools? (Select all that apply.)",
  "answers": [
    { "id": "a1", "text": "BloodHound", "correct": true },
    { "id": "a2", "text": "Rubeus", "correct": false },
    { "id": "a3", "text": "enum4linux", "correct": true }
  ]
}
// At least one answer must have correct: true.
// Grading: Jaccard — |chosen ∩ correct| / |chosen ∪ correct|.
```

### MATCHING example

Use when content pairs naturally (term/definition, tool/purpose). Every pair goes in the one block:

```json
{
  "type": "question",
  "questionType": "matching",
  "questionText": "Match each enumeration tool with what it primarily enumerates.",
  "pairs": [
    { "id": "p1", "leftText": "enum4linux", "rightText": "SMB shares & users" },
    { "id": "p2", "leftText": "nmap --script smb-enum-shares", "rightText": "SMB share enumeration" }
  ],
  "distractors": ["Kerberos tickets"]
}
```

To fix a pair's wording, send the block again with its `id` and every pair, the one pair changed:

```json
{
  "id": "<question block id>",
  "type": "question",
  "questionType": "matching",
  "questionText": "Match each enumeration tool with what it primarily enumerates.",
  "pairs": [
    { "id": "p1", "leftText": "enum4linux -a", "rightText": "SMB shares, users, and groups" },
    { "id": "p2", "leftText": "nmap --script smb-enum-shares", "rightText": "SMB share enumeration" }
  ],
  "distractors": ["Kerberos tickets"]
}
// Grading: correctPairs / totalPairs. Each leftID matched with the rightID
// belonging to the same pair counts as one correct match.
```

### ORDERING example

Use for sequential steps (kill chain, command pipeline, recipe). List the items in the canonical correct order (the order sent IS the correct order):

```json
{
  "type": "question",
  "questionType": "ordering",
  "questionText": "Place the Cyber Kill Chain phases in order.",
  "items": [
    { "id": "i1", "text": "Reconnaissance" },
    { "id": "i2", "text": "Weaponization" },
    { "id": "i3", "text": "Delivery" },
    { "id": "i4", "text": "Exploitation" }
  ]
}
// To reorder or relabel items later, send the block again with its id and
// every item, in the new canonical order.
// Grading: correctPositions / totalPositions. Each item placed in its
// canonical slot counts.
```

### DIAGRAM_SELECTION example

Use for "click the X on this diagram" questions. Best for network diagrams, kill-chain visuals, ICS topology callouts. The image is attached inline as base64 on the question block; only PNG and JPEG are accepted (SVG is rejected for security). Maximum image size is 500KB raw (~670KB base64). Regions are rectangles in normalized 0..1 coordinates.

```json
{
  "type": "question",
  "questionType": "diagram_selection",
  "questionText": "Click each subnet that holds an internet-facing host.",
  "image": { "kind": "inline", "base64": "<base64 of PNG or JPEG, <=500KB raw>", "mimeType": "image/png" },
  "regions": [
    {
      "id": "r1",
      "label": "DMZ",
      "shape": "rect",
      "coords": { "x": 0.10, "y": 0.20, "w": 0.18, "h": 0.12 },
      "isCorrect": true
    },
    {
      "id": "r2",
      "label": "Internal LAN",
      "shape": "rect",
      "coords": { "x": 0.40, "y": 0.45, "w": 0.20, "h": 0.15 },
      "isCorrect": false
    }
  ]
}

// To add, change or delete a hotspot, or replace the image, send the block
// again with its id, its image and every region as they should stand.

// Grading: Jaccard similarity on selected region IDs
// = |chosen ∩ correct| / |chosen ∪ correct|.
// Only PNG and JPEG mime types are accepted. SVG is rejected by the bridge
// validator with a clear error message. Image must be <=500KB raw.
```

## Tabbed Widget Block

Type value: `"tabbedWidget"`

| Field | Type | Required |
|-------|------|----------|
| type | `"tabbedWidget"` | Yes |
| tabName1 | `string` | Yes |
| tabName2 | `string` | Yes |
| defaultTab | `number` | No (default `0`) |

The widget item lists no tabs: each block inside a tab is its own item in the same flat list, with `parentId` set to the widget's `id` and `slot` to the tab (`0` or `1`). Example: `[{"id":"tabs","type":"tabbedWidget","tabName1":"Linux","tabName2":"Windows","defaultTab":0},{"id":"l","parentId":"tabs","slot":0,"type":"code","codeLanguage":"bash","code":"ls -la"},{"id":"w","parentId":"tabs","slot":1,"type":"code","codeLanguage":"powershell","code":"Get-ChildItem"}]`.

## Column Layout Block

Type value: `"columns"`

| Field | Type | Required |
|-------|------|----------|
| type | `"columns"` | Yes |
| layoutType | enum | Yes |

Layout types: `two_column`, `three_column`

The columns item lists no columns: each block inside a column is its own item, with `parentId` set to the columns block's `id` and `slot` to the column (0-based: 0-1 for `two_column`, 0-2 for `three_column`).