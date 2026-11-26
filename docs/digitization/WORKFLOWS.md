# Workflows

| Start | Context carried forward | Review |
| --- | --- | --- |
| Course title or course PDF | Subject, requested level and course identifier or source URL | Organize the draft into headings, definitions, theorems and proofs. Check equation blocks against the original. |
| Chapter TD, supplementary TD or exercise PDF | Existing chapter, material, exercise or external TD reference | Upload the student's handwritten answer. Arrange photos, add numbered questions, enter formulas and validate privately. |
| Concours viewer in study mode | The existing paper ID identifies the session and subject | Review problems, parts, questions and subquestions. Select a problem in the validated version to create a separate linked document. |
| Classical problem or workspace | Existing problem and optional course context, or editable associations | Reconstruct the statement, tables, figures and questions. |

The creation form lets students select an existing folder, enter a suggested folder name and description, or leave the document unfiled. Folders can be renamed, archived and restored. Moving a document uses its details form. The list supports title and description search plus type, subject, folder and academic-reference filters.

```mermaid
stateDiagram-v2
  [*] --> Metadata
  Metadata --> Queued: Save originals
  Queued --> Running: Worker claims job
  Queued --> Cancelled: Cancel
  Running --> Cancelled: Cancel
  Running --> Failed: Processing error
  Cancelled --> Queued: Retry
  Failed --> Queued: Retry
  Running --> Draft: Store previews and blocks
  Draft --> Corrected: Save corrections
  Draft --> Validated: Validate
  Corrected --> Validated: Validate
  Validated --> Corrected: Save new corrections
  Validated --> Export: Generate export
```

On the document page, select or drop one PDF or up to 12 JPEG, PNG or WebP photos. The selection shows the upload order, file sizes and total size. Students can add, reorder or remove files before sending them. Selection errors show immediately and the server validates the uploaded bytes.

The status shows upload percentage first and the current processing page after the job is claimed. The ordered originals remain downloadable even when processing fails. The workspace shows originals, the automatic draft, subsequent corrections and validated versions. The reader has a page selector, thumbnails, zoom, a search over the version and a table of contents.

In **Déposer mon travail**, choosing an image starts the upload and transcription automatically. The dialog shows a waiting message during upload and compilation. It stays open until the student accepts or rejects the displayed transcription. If the upload or transcription fails, the student can abandon the draft and choose another image. A saved draft can be reopened after a page reload.

Inside a personal pochette, the sheet selector groups sheets by subfolder. Each sheet keeps one ordered sequence of Markdown notes and document references. Notes are editable in place and use KaTeX for inline and display math. Insert blocks between existing cards or at the bottom and use the arrows to change their order. The order is saved in the browser with the sheet. The PDF action in the sheet header exports the sequence in that order. It renders notes and recognized documents, including figure assets, and inserts the original pages of imported PDFs awaiting digitization. Deposited copies still provide direct access to their transcription, copy and correction.
