# Media Workflow Reference

Use `curriculum_read` with `show: "mediaSearch"` to find media by keyword (a `storage` and a `query`), or `show: "mediaBrowse"` to browse by folder (no `storage` lists the storages; then a `storage`, and a `folder` or none for its root). Both views are self-documented — see their parameter descriptions for usage.

## Uploading New Media

If the library doesn't have what you need, use `curriculum_upload_media` to upload a fresh image, video, PDF, or downloadable file. The tool returns the media `id` you then drop into the appropriate block type below (image / video / pdf / fileDownload). Confirm with the user before uploading large files.

## Inserting Media Blocks

After finding media via search/browse, use the returned `id` in the appropriate block type. Each object below is one item of `curriculum_write`'s `content` list (see `block-types.md`); its short `id` only links items, so the block is new:

### Image
```json
{
  "id": "img1",
  "type": "image",
  "imageId": "<media-id>",
  "alt": "Description of image",
  "caption": "Optional caption",
  "widthPct": 80,
  "alignment": "center"
}
```

### Video
```json
{
  "id": "vid1",
  "type": "video",
  "videoId": "<media-id>",
  "title": "Video title"
}
```

### PDF
```json
{
  "id": "pdf1",
  "type": "pdf",
  "pdfId": "<media-id>",
  "title": "Document title",
  "pageStart": 1,
  "pageEnd": 10,
  "allowDownloadForAllPages": false
}
```