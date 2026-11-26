# Figures

Embedded raster images in PDFs become figure candidates when their page-relative size is plausible. A numbered caption immediately below an overlapping image is linked when found. The review editor supports adding a figure on any page, editing its caption or question association and adjusting the normalized top, left, width and height. It overlays the region on the original preview.

The reader lazily displays the selected crop of the page raster. Background processing prepares a smaller thumbnail and an optimized preview per source page. Export generates real JPEG crops from the validated bounds at up to the stored preview resolution, with no upscaling. Their originals and coordinates remain available independently of the export. Whole-page scans, scanned diagrams and PDF vector drawings can be added by manual crop. Automatic assignment to a question is based on reading order and nearby caption matching.

Optional vectorization remains a separate evaluation. A controlled OpenCV Hough-lines baseline can propose axes or segments. A candidate would need geometric fidelity checks, explicit user approval and a paired raster fallback. Arbitrary user-provided SVG or TikZ should never be moved into the web or PDF renderer as trusted source.
