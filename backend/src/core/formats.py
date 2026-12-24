"""Every format the site can convert, by kind. The website's list is frontend/src/config/formats.ts."""

# kind: (icon and name in Telegram messages, formats)
KINDS: dict[str, tuple[str, str, tuple[str, ...]]] = {
    "image": ("🖼", "Image", ("jpg", "jfif", "png", "webp", "avif", "heic", "gif", "bmp", "tiff", "svg", "ico")),
    "video": ("🎬", "Video", ("mp4", "mov", "webm", "mkv", "avi", "wmv", "flv", "3gp", "mpg", "ts")),
    "audio": ("🎵", "Audio", ("mp3", "wav", "m4a", "aac", "ogg", "opus", "flac", "wma", "aiff", "amr", "m4r")),
    "pdf": ("📕", "PDF", ("pdf",)),
    "document": ("📄", "Document", (
        "docx", "doc", "odt", "rtf", "txt", "xlsx", "xls", "ods", "csv", "pptx", "ppt", "odp",
    )),
    "data": ("🧩", "Data", ("json", "yaml", "xml", "tsv", "md", "html", "zip")),
}
KIND_OF = {fmt: kind for kind, (_, _, formats) in KINDS.items() for fmt in formats}

WRITER = ("docx", "doc", "odt", "rtf", "txt")
SHEETS = ("xlsx", "xls", "ods", "csv")
SLIDES = ("pptx", "ppt", "odp")
# What the server converts. Everything else happens in the visitor's browser.
SERVER_TARGETS: dict[str, tuple[str, ...]] = {
    **{f: ("pdf", "docx", "odt", "rtf", "txt") for f in WRITER},
    **{f: ("pdf", "xlsx", "ods", "csv") for f in SHEETS},
    **{f: ("pdf", "pptx", "odp") for f in SLIDES},
    "pdf": ("docx",),
}


def can_convert(source: str, target: str) -> bool:
    return source != target and target in SERVER_TARGETS.get(source, ())
