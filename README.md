# KDLekhana · සිංහල අත්අකුරු

**Draw a Sinhala letter and get five Unicode suggestions, entirely on your device.** KDLekhana recognizes one isolated character at a time using a small C++ inference engine compiled to WebAssembly.

[Download the offline writing pad](https://github.com/kdjayakody/KDLekhana/raw/refs/heads/main/dist/KDLekhana.html) · [JavaScript SDK](dist/kdlekhana.js) · [Training data](DATA.md) · [MIT license](LICENSE)

Save the HTML file locally, then open it in your browser. The bundled demo works directly from a local file in a modern browser with WebAssembly and a Sinhala system font. No server, API key, GPU or installation is needed for inference.

## පටන් ගන්න

1. `dist/KDLekhana.html` browser එකෙන් විවෘත කරන්න. පළමු උදාහරණය “ල” අකුරයි.
2. මූසිකයෙන්, ඇඟිල්ලෙන් හෝ පෑනකින් පුවරුවේ එක අකුරක් ලියන්න. පැහැදිලි පසුබිමක තනි අකුරක් ඇති රූපයක් ද තෝරාගත හැකියි.
3. කහ පාටින් පෙන්නුවොත් “තහවුරු කරන්න” ඔබා අකුර තෝරන්න. අනෙක් අවස්ථාවල පළමු යෝජනාව හරි නම් “පෙළට එක් කරන්න” ඔබන්න. වෙනත් යෝජනාවක් හරි නම් ඒ අකුර ඔබන්න. පහළින් පිලි සහ හිස්තැන් එකතු කරන්න.
4. වැරදුණොත් මකන්න කලින් “නිවැරදි කරන්න” ඔබා නිවැරදි අකුර තෝරන්න. සුරැකි සාම්පල “මගේ සාම්පල” හරහා JSON ගොනුවකට ගන්න. ගොනුව වෙනත් තැනකට ගෙන යන්න කලින් මෙය කරන්න.

## Open model

This repository pairs the 0.2 runtime with a separately trained checkpoint using the bundled font renders and CC0 handwriting. Both the HTML and JavaScript files contain this open checkpoint. The optional experiment using Sinhala Letter and Modifications has separate data terms. Its weights and raw images are excluded.

| Test on the same 129 character crops | Top 1 | Top 5 |
|---|---:|---:|
| Original 0.1 baseline | 65 / 129 (50.39%) | 94 / 129 (72.87%) |
| KDLekhana 0.2 Open | 78 / 129 (60.47%) | 109 / 129 (84.50%) |

These are development results on 51 represented labels, scored against all 372 candidates. The samples come from the same corpus as some training examples. Writer independence is unknown. Corrections made by the user are excluded. Review warnings are fallible, so check the output before using it.

## Scope

60 single Unicode symbols including ං and 312 consonant/mark combinations. The 26 consonants කගචජටඩණතථදධනපබභමයරලවශෂසහළෆ each have 12 extra forms. See labels.json for the exact order. Use the 60-symbol mode to limit guesses. The output editor allows further marks to be added manually. This is a closed-set model. It may guess an unrelated letter for an unsupported symbol, scribble or photograph. No word detection, page segmentation, handwriting verification or language model. Use a tightly cropped character with a clear background. Results require human review.

## JavaScript SDK

The browser global is `KDLekhana`. The legacy `KDJLekhana` alias is also available. The self-contained dist/kdlekhana.js includes weights and WebAssembly. Use Node 18+ or a classic browser script tag. Instantiate once per worker. The API is synchronous. For a strict Content Security Policy allow WebAssembly compilation.

```js
const KDLekhana = require('./dist/kdlekhana.js')
const engine = KDLekhana.create()
// Browser usage after loading the script uses window.KDLekhana.create().
const [label, file, left, right, width, height, base64] = require('./tests/crops.json')[0]
const ink = Buffer.from(base64, 'base64') // 0 = background, 255 = stroke
console.log(engine.predict(ink, width, height, { limit: 5 }))
engine.teach(label, KDLekhana.normalize(ink, width, height))
const json = engine.save()
engine.restore(json)
```

For a browser canvas use `engine.recognize(ctx.getImageData(0,0,w,h), {baseOnly:true})`. Input may be RGBA with transparent paper or black or white backgrounds. Use `engine.predict` for grayscale ink masks. An empty input returns an empty list. Each result has label, raw score and gap from the highest score. These values are uncalibrated. Only load trusted model binaries. Local samples are stored as normalized ink masks, which can reveal handwriting. Exported data is plain JSON. Local browser storage for file URLs can be temporary or depend on the file path. Export backups before moving or clearing browser data. Import replaces the saved set.

### Review-aware decisions

```js
const result = engine.decide(ink, width, height)
if (result.needsReview) {
  console.log('Confirm the character', result.choices)
} else {
  console.log('Suggested character', result.label)
}
```

The SDK keeps predict() available for ranked candidates. decide() returns null as the proposed label on uncertain inputs and blank masks. Each choice exposes needsReview, margin and remembered. The review flag uses the score margin, the winning score, stability under thickness perturbation, and changes induced by matching word fragments. No threshold guarantees correctness. Review the text before use even when no warning appears. The demo never silently inserts a guess. Use “නිවැරදි කරන්න” to search by Sinhala prefix, add a corrected letter, or explicitly teach a sample. Export and import the 0.1 JSON format to move existing personal examples.

## Implementation

The C++17 inference engine has five 3×3 convolutional layers, ReLU, three max pools, a 192-value embedding and a 372-way classifier. KDL1 stores signed 8-bit weights, float scales per output channel and fused biases. The runtime expands weights to float32 in memory. Download size differs from working RAM. Image preprocessing, ranking and personalization run in JavaScript. Teaching saves up to 300 normalized exemplars and uses cosine similarity in pixel and embedding space to rerank future guesses. This leaves the base weights unchanged. On close decisions the runtime combines three views of the same normalized glyph. It also uses compiled support vectors from a separate bank of CC0 writing samples. The standalone JavaScript bundle selects SIMD WebAssembly when supported and falls back to scalar WebAssembly. The bare C++ API exposes the CNN only. Use the bundled SDK for the additional ranking logic and review policy used in the reported evaluation.

For native integration compile src/lekhana.cpp together with your application, include src/lekhana.h and use a little-endian target with 32-bit floats. Fill the buffer returned by kdl_data with exactly kdl_size bytes from dist/lekhana.kdl, call kdl_init with the byte count, then fill kdl_input with a normalized 32×32 row-major float mask in [0,1] before each kdl_run. See normalize in src/engine.js for area sampling, padding and stroke normalization. kdl_run returns 372 logits in labels.json order. kdl_features returns the last 192 floats of the hidden representation. The native buffers are shared and overwritten by later calls. Serialize calls or use separate WASM instances. No platform-specific installer or signed binary is included.

## Build and tests

The release already contains all runtime files. From the project directory run the following to test the SDK using only Node.

```sh
node tests/smoke.js
node tests/eval.js
```

Full integration tests also need a C++17 compiler, npm and a POSIX shell. The UI test runs in jsdom with a raster canvas. A physical phone, stylus and browser-specific clipboard permissions have not been tested.

```sh
npm install
npm test
```

Rebuild dist from the shipped weights with Python 3.12 and Zig 0.13.0.

```sh
python -m pip install ziglang==0.13.0
sh build.sh
```

## Retrain the open model

Use a fresh clone because training overwrites generated files. Python 3.12, Node 18+, a POSIX shell and the dependencies below are required. A CPU PyTorch wheel is sufficient.

```sh
python -m pip install -r training/requirements.txt
sh training/open.sh
npm test
```

The default recipe starts from the bundled 0.1 checkpoint and runs 600 refinement batches with 252 additional handwritten examples. Run `sh training/open.sh --from-scratch` to first repeat the 3,800-step original training run. Append exported sample JSON paths to personalize the training. Hardware and library versions can affect the output.

## Evaluation

```sh
node tests/compare.js tests/crops.json baseline
node tests/compare.js tests/crops.json current
```

See [results/open.json](results/open.json) for the review count and frequent errors. These tests use clean, cropped masks. They do not evaluate camera capture or document layout.

## Optional external experiment

The separate `sh training/rebuild.sh /path/to/dataset.zip` recipe uses the third-party archive described in [DATA.md](DATA.md). It overwrites the local build. Keep this experiment in a separate checkout. Verify the dataset terms for your use before sharing any resulting files.

## Contributing

To report an error, include the expected Unicode character, the suggestions, and whether you used the 60-symbol or 372-form mode. Only share isolated handwriting you have permission to publish. Remove personal information from sample images. Run `npm test` before submitting a change.

## License

The KDLekhana source and bundled open weights are available under the [MIT License](LICENSE). See [data and attribution notes](DATA.md) for the origins of training examples and third-party notices.
