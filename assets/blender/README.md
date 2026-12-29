# Editable fusuma pull

`error-models.blend` contains the sliding-door pull. The runtime export is `public/models/error/pull.glb` and uses the game's material library. The file may still show two masks of an earlier version; the masks the game wears are modelled in `app/figures/`.

To rebuild with Blender 4.5 LTS:

1. `node --experimental-transform-types scripts/export-blender-bases.mjs`
2. `blender --background --factory-startup --python-exit-code 1 --python scripts/build-error-models.py`

The export retains UVs, normals and cavity vertex colors; the browser converts glTF UV orientation for the shared texture loader. Blender itself and review renders are local tools under ignored `work/`, not shipped with the game.
