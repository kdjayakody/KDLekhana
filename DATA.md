# Data and attribution

The open checkpoint uses rendered glyphs and CC0 word crops. The optional external recipe at the end is independent of the open build.

## Word scans

Hasindu Koshitha, [Sinhala OCR Training Data, Kaggle version 10](https://www.kaggle.com/datasets/hasindukoshitha/sinhala-ocr-training-data), marked CC0 in the dataset metadata. Downloaded archive SHA-256 6464038693e9893da6fdfc095d3327bda85bee52e2987d675c940bb51a314d42. The original archive is omitted.

Preparation deduplicates identical image files, selects a subset of handwritten words, thresholds blue ink, removes small components, splits on gaps and matches the resulting parts against the transcription. There were 354 candidate crops. Review excluded 50 likely segmentation or labeling errors. The remaining 304 crops span 81 of 372 classes. Some noise and mislabeled examples can remain. The network also trains on skeletonized, thickened and spatially perturbed examples. These are the inherited 0.1 inputs. Some classes still rely entirely on synthetic data.

tests/crops.json contains 129 hand-selected character crops from 60 other source images with no byte-identical source file shared with the training candidates. Each row contains a Unicode label, source filename, left and right crop bounds on a thumbnail up to 190 × 52, width, height and a base64 8-bit ink mask. The source words include punctuation or marks excluded by the training filter. Text labels were visually reviewed. This is a small development check with uneven label frequencies. We do not know if handwriting authors overlap.

The 0.2 refinement also uses training/support.json, 252 manually segmented and reviewed CC0 word fragments spanning 69 classes. Its source filenames are disjoint from tests/crops.json. Features and thumbnails of these training examples allow a bounded adjustment to the model ranking. This development set was consulted when designing the adjustment. The external holdout images are excluded from both the support vectors and the training banks.

## Rendered glyphs

bank.npz contains 64 × 64 rasterized masks for 2,976 font examples plus the candidate crops. Training skips six potentially missing font glyphs. Original font files are not distributed. For regeneration, put these files in fonts/ sorted by filename. Abhaya Libre by Pushpananda Ekanayake, Sol Matas and Mooniak, Gemunu Libre, Stick No Bills and Yaldevi by their respective project authors, and the Noto Sinhala fonts by Google and contributors are available under the SIL Open Font License.

- [AbhayaLibre-Regular.ttf](https://github.com/google/fonts/tree/main/ofl/abhayalibre)
- [GemunuLibre[wght].ttf](https://github.com/google/fonts/tree/main/ofl/gemunulibre)
- NotoSansSinhala-Bold.ttf and NotoSansSinhala-Regular.ttf from fonts-noto-core
- NotoSerifSinhala-Bold.ttf and NotoSerifSinhala-Regular.ttf from fonts-noto-core
- [StickNoBills[wght].ttf](https://github.com/google/fonts/tree/main/ofl/sticknobills)
- [Yaldevi[wght].ttf](https://github.com/google/fonts/tree/main/ofl/yaldevi)

Font revisions or rasterizer differences will affect regeneration. The included bank fixes the inputs for this build.

## Optional external experiment only

The optional training/rebuild.sh script uses the public ML dataset [Sinhala Letter and Modifications](https://www.kaggle.com/datasets/sathiralamal/sinhala-letter-454) by Sathira Lamal. Kaggle metadata lists version 1 and “Data files © Original Authors”. The source files and derived training/test arrays from this archive are excluded from the deliverables. The dataset listing does not establish commercial permissions. Review the author's terms before commercial distribution. The example [Unicode mapping](https://www.kaggle.com/code/sathiralamal/example-usage-of-sinhala-handwritten-dataset) was used to interpret numeric class IDs. training/map.json contains the corresponding subset with corrections made after checking example glyphs. Ambiguous labels and unsupported forms were excluded, including partial vowel marks.

Reference archive SHA-256 ae21c2ea1a37b67150534e90beb748b98a917e09b3120ba5ff27344d1e62d640. The processing script regroups the combined input splits. The holdout uses numeric stems 25–29 and 121–145 in each selected class. Every other filename is a training candidate. The original split was not used for these results. Cleaning applies an ink threshold, connected component size filter and aspect constraints. 95 unusable masks were rejected before splitting. Within each label, normalized 28×28 cosine similarity above .965 suppresses redundant samples. Training candidates above .84 similarity to any retained holdout in the same class are dropped. The pipeline also excludes identical normalized masks across partitions regardless of class. These checks do not prove writer separation or remove every possible near-duplicate.

Final counts are 15,920 train and 6,094 holdout examples across 252 classes. Recognition always ranks all 372 classes in the main comparison. Results on this set test already segmented and cleaned handwriting from the same dataset, so they cannot be extrapolated to all writers or all classes.
