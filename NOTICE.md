# Third-party notice

The doors, windows and walls found on the plan in the Modify page (`assets/plans/ranch-2520.detections.json`)
and by the optional plan-reading service in `server/` come from the open-source YOLOv8 floor-plan model in
https://github.com/sanatladkat/floor-plan-object-detection (MIT License, Copyright (c) 2023 Sanat N Ladkat).
That project's licence text applies to the model and code taken from it.

## In-browser plan reading

Uploaded plans are read inside the visitor's browser (nothing is sent anywhere):
- `assets/models/floorplan-1024.onnx` is the YOLOv8 floor-plan model from the project above, exported to ONNX with its weights stored at half precision (converted back to full precision when loaded).
- `assets/ort/` holds ONNX Runtime Web (MIT License, Copyright (c) Microsoft Corporation), which runs the model.

## Tesseract.js

Reads the room names and sizes printed on an uploaded plan, in the visitor's browser (files in `assets/ocr/`).
Tesseract.js and Tesseract.js-core: Apache License 2.0, https://github.com/naptha/tesseract.js
English language data (`eng.traineddata`, "best" integer model): Apache License 2.0, https://github.com/tesseract-ocr/tessdata_best

## three.js

Draws the 3D model of the plan in the browser (`assets/vendor/three.min.js`, r128). MIT licence, https://github.com/mrdoob/three.js

## Walkthrough furniture and loader

- Furniture models in `assets/tour/vinish/`: "Three-Seat Sofa", "Armchair", "Coffee Table", "Dining Table", "Dining Chair", "Double Bed", "Wardrobe", "Bookshelf", "Floor Lamp", "Office Desk", "Office Chair" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0. Unmodified except for scaling and tinting fabric colours in the viewer.
- Furniture models in `assets/tour/furniture/`: KayKit Furniture Bits by Kay Lousberg, CC0 1.0 (licence file included).
- `assets/vendor/GLTFLoader.js`: three.js r128, MIT.
- Materials (wood, stone, plaster, tile) are drawn in the browser, so no texture files are used.
