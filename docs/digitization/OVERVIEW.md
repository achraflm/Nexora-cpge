# Digital Document Workspace

Open [Nexora](http://localhost:3000/login), sign in as a student, then use the scan icon in the navigation or follow a digitization action inside a course, TD, concours paper or classical problem. The workspace route is `/documents`.

Students choose a folder, preserve a PDF or an ordered set of photos, review a structured draft against the sources and validate their version. Personal files and exports stay behind the existing student session and ownership checks. The transcription of a TD response is a reading aid. The student's mathematical reasoning still needs independent review.

## Scientific digitization

[System architecture](SYSTEM_ARCHITECTURE.md) · [Model selection](MODEL_SELECTION.md) · [Dataset strategy](DATASET_STRATEGY.md) · [Training pipeline](TRAINING_PIPELINE.md) · [Measured results](EVALUATION_REPORT.md) · [Reconstruction](DOCUMENT_RECONSTRUCTION.md) · [API integration](API_INTEGRATION.md) · [Local deployment](DEPLOYMENT_GUIDE.md) · [Known limitations](KNOWN_LIMITATIONS.md)

## Local setup

Follow the [main setup](../../README.md) to start PostgreSQL, apply the schema to a dedicated development database, create test accounts if needed and run Express and Next. Build the processor from the repository root and start its worker in a separate terminal.

```powershell
docker build --file backend/document-processor/Dockerfile --tag nexora-documents:local .
npm --prefix backend run documents:worker -w exam-submission-service
```

`DOCUMENT_PROCESSOR_IMAGE` in `backend/.env` defaults to the tag above. The worker must be able to run Docker containers. A processor failure appears in the document's job state. Restart the worker or fix its processor configuration, then retry from the original that was saved.

The default extraction processor uses embedded PDF text and raster images. With the configured local scientific reader, students can explicitly start recognition on a PDF or on photographs. PDF pages are rasterized in Docker before local recognition. See [recognition and evaluation](AI_PIPELINE.md), [workflow coverage](IMPLEMENTATION_STATUS.md) and [HTTP routes](ARCHITECTURE.md).
