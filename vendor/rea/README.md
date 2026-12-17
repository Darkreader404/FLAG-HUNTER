# REA attribution

This directory contains a JavaScript adaptation of [morluto/rea](https://github.com/morluto/rea/tree/838baacb3e1685920a1479f4e2d0db19960422dd) at commit `838baacb3e1685920a1479f4e2d0db19960422dd`, distributed under the [MIT license](LICENSE).

The digest and prefixed identifier logic comes from [canonicalDigest.ts](https://github.com/morluto/rea/blob/838baacb3e1685920a1479f4e2d0db19960422dd/src/domain/canonicalDigest.ts) (blob `24a35d607b560b3b029e67ff66690f3aa451b112`). We removed type annotations, the standalone text serializer and the optional key cache, and inlined the UTF-8 hash from [sha256Hex.ts](https://github.com/morluto/rea/blob/838baacb3e1685920a1479f4e2d0db19960422dd/src/kernel/sha256Hex.ts). Coverage includes cases from upstream canonicalDigest.test.ts.

FLAG-HUNTER uses this code to identify snapshots of documented facts. It has its own report format. It does not produce REA evidence bundles, require the upstream runtime, or register tools outside this project.
