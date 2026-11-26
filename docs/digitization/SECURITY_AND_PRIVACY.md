# Security and privacy

Students reach the workspace through their existing session cookie. Next validates the origin on write requests. The gateway supplies a verified identity to the Express service. Service queries constrain documents and folders by owner. The database enforces owner agreement for the folder and source relations. Foreign objects return 404. Private originals and exports are attachments and workspace responses are private and non-cacheable.

| Boundary | Limit or behavior |
| --- | --- |
| Upload | One PDF or up to 12 JPEG/PNG photos, 16 MiB per file and 24 MiB total. MIME is checked against detected signatures. Full decoding runs inside the processor. |
| Parsing | Up to 24 PDF pages, 24 megapixels per photo, normalized JPEG previews and thumbnails, and bounded blocks and figure count. Encrypted or unreadable sources can fail while the upload remains available. |
| Student quota | 100 folders, 100 documents, five pending jobs and 512 MiB of stored binary assets. Version history is limited to 60 entries per document. |
| Worker | Bounded JSON over stdin, no host file mounts, no network, read-only root, non-root user, dropped capabilities and a temporary filesystem. |
| Review and export | React text escaping, KaTeX trust disabled, generated HTML with CSP and generated TeX with shell escape disabled. |

Job errors are deliberately generic and the worker reports operational state without logging source content. Original files and their hashes are retained. A production deployment still needs a user-facing retention and deletion policy, database and backup access controls, and a live authorization test across two students.
