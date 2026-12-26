[Castellano](README.md) · [Galego](README.gl.md) · **English**

# Plane pin-jointed structures

An interactive web app for defining statically determinate plane pin-jointed structures (trusses) and studying their solution step by step: reactions, method of joints and method of sections. It was prepared as a learning tool for students of the course **Fundamentos Físicos para la Arquitectura 1** (Physical Foundations of Architecture 1) at the School of Architecture of A Coruña (Universidade da Coruña).

**Open the app:** https://pepe-vazquez.github.io/estructuras-articuladas-isostaticas/?lang=en

It is a static website: it needs no installation and no server of its own. It works in any current browser on a computer, tablet or phone, and also by opening `index.html` straight from disk.

## What it does

- **Define the structure on the drawing:** joints, members, pinned and roller supports (also inclined) and point loads at the joints, in any direction.
  - With “Select”, clicking an element opens its edit window. Joints, members, supports and loads can be dragged. Supports and loads are rotated with their handle.
  - Snapping to the grid, to member midpoints, to perpendiculars and to horizontal and vertical guide lines through the joints.
  - Dimensions are edited in place, by typing or with the mouse wheel. Dimensions and joints can be locked with a padlock.
  - Multiple selection, undo and redo, zoom and fit.
- **Check static determinacy:** the structure is classified live as statically determinate, a mechanism, statically indeterminate (internally or externally) or a critical form. A warning is also shown when it is close to an unstable configuration.
- **Reactions and global equilibrium** step by step, with a diagram for each equation.
  - With more than three reactions, the structure is split at its hinge, as in three-hinged frames.
  - With two interior hinges, it is split into three bodies.
- **Method of joints:**
  - zero-force members recognisable without calculation;
  - automatic solution order, or one chosen by the student (including the starting joint);
  - at each step, ΣFx = 0 and ΣFy = 0, the rearranged equation and the check;
  - free-body diagram of the joint and force polygon to scale.
- **Method of sections:**
  - a cut through three members chosen on the diagram; if the cut is not valid, the reason is explained;
  - a suggested part, which can be changed;
  - moment (Ritter) or projection equations, with dimensioned sketches and a check.
- **Results:** members in tension, in compression and zero-force members, with colours, values and a thickness proportional to the axial force. The table of axial forces is linked to the drawing.
- **Hide results to solve by hand first:** on when the app opens. Each value is revealed by clicking it.
- **Examples and exams:** simple examples, trusses and compound structures. Also five real exams (1988, 1990, 2000, 2015 and 2025), with their statement and teaching notes.
- **Theory on one page:** eight quick-reference blocks with sketches.
- **Save, export and import:**
  - “Save” keeps the structure in “My structures” in this browser.
  - “Export” downloads the current structure as SVG or JSON, or a backup of all the saved structures. The SVG is at scale 1:100 in millimetres, with layers for members, joints, supports, loads, dimensions and labels.
  - “Import” opens any of those files.
  - Structures drawn as SVG in other programs can also be imported. A preview with the scale is shown before opening them.
- **Exercise PDF** (Export → Exercise · PDF): a document for students to check an exercise solved by hand.
  - It contains the problem statement: dimensioned diagram, data table and what is asked.
  - It adds the parts of the solution that are ticked: reactions, method of joints, method of sections, and table of axial forces with the final diagram. With none ticked, only the statement is downloaded.
  - It is created in the browser itself, in the active language, with vector figures and always in light colours.
- **Three languages:** Spanish, Galician and English, with the selector in the header (ES · GL · EN). See “Languages”.
- **Light and dark mode.**

Units: m and kN. Results should be checked against the course material on the virtual campus and in the course Teams group.

## Languages

- The first time, the app opens in the browser’s language: Spanish, Galician or English. With any other language, it opens in English. After that it remembers the chosen language.
- You can link straight to a language by adding `?lang=es`, `?lang=gl` or `?lang=en` to the address. For example: https://pepe-vazquez.github.io/estructuras-articuladas-isostaticas/?lang=en
- Numbers use each language’s format: decimal comma in Spanish and Galician, decimal point in English.
- Switching language keeps the work in progress.
- Files exported in any language open in the app in any other.

**Adding a new language.** The translations are in `js/idiomas/`, one file per language. The key of each text is the Spanish text itself.

1. Copy `gl.js` with the code of the new language: `pt.js`, `fr.js`…
2. Translate the values, never the keys.
3. Add the language to the `IDIOMAS` list in `js/i18n.js` and the file to `index.html`.

`{0}`, `{1}`… are placeholders filled with values. If a translation is missing, the Spanish text is shown. `node pruebas/idiomas.test.js` lists the missing texts.

## Repository structure

| File or folder | Contents |
|---|---|
| `index.html` | The page and the loading order of the scripts |
| `css/estilos.css` | Styles |
| `js/` | Code: calculation core, editor, teaching procedures, graphics, files and PDF, languages |
| `datos/ejemplos.js` | Examples and exams (data only) |
| `img/` | Logos |
| `docs/` | Development notes and documentation of each phase (in Spanish) |
| `pruebas/` | Automated tests (Node and browser) |
| `README.md` | This document, in Spanish |
| `README.gl.md` | This document, in Galician |
| `README.en.md` | This document, in English |
| `LICENSE` | MIT licence |

The technical details of each part are in `docs/desarrollo.md` (in Spanish).

## Publishing a new version

1. Upload the files and folders of the new version with **Add file → Upload files**, keeping the folders.
2. In the commit message, give the version and what is new. For example: `v1.1 – …`.
3. Optionally, create a **Release** tagged with the version.

GitHub Pages updates the published page within a minute or two.

## Version history

| Version | Date | What is new |
|---|---|---|
| v.07 | December 2026 | Structure editor and calculation engine: classification, reactions and axial forces |
| v.08 | December 2026 | Display of results: colours, values, thicknesses, table and step-by-step global equilibrium |
| v.09 | December 2026 | Step-by-step method of joints, with zero-force members, free-body diagrams and force polygon |
| v.10 | December 2026 | Method of sections: cut through three members, Ritter or projection equations, and sketches |
| v.11 | December 2026 | Teaching, graphic and mathematical review; choice of the starting joint; structures with two interior hinges |
| v1.0 | December 2026 | First complete version: “Theory on one page”, loaded example shown, and “Hide results” next to the selector |
| v1.1 | December 2026 | Spanish, Galician and English; five real exams; “My structures”, SVG and JSON export and import; exercise PDF; “Hide results” highlighted and on when the app opens; README in three languages |
| v1.2 | December 2026 | The diagram of each equation shows the x and y components of inclined forces and dimensions every lever arm in metres to two decimals: the perpendicular distance when it can be read directly, otherwise the horizontal and vertical ones; also in the checks, the equilibrium of bodies and the method of sections |

## Tests

```
node pruebas/modelo.test.js        # and the other pruebas/*.test.js files
node pruebas/editor.e2e.js <path to playwright> <path to Chrome>
```

## Authorship and credits

- **Author:** Pepe Vázquez-Rodríguez, PhD architect, member of the educational innovation group Design of Architectural Structures. Associate Professor (Profesor titular) in Architectural Structures at the School of Architecture, Universidade da Coruña.
- The app was developed with Claude (Anthropic) as lead developer and ChatGPT as supervisor of the work.
- The method of joints was adapted from the app “Diagramas de esfuerzos en estructuras isostáticas planas”, by the same author. It was copied and adapted without creating any dependency between the two apps.

## Licence

Distributed under the **MIT licence** (see `LICENSE`). You may copy, modify and redistribute the app freely, provided the original authorship notice is kept.

The institutional logos shown in the app belong to their respective owners and are not covered by this licence:

- Department of Architectural, Civil and Aeronautical Constructions and Structures
- School of Architecture
- Universidade da Coruña

The PDF embeds a subset of the **DejaVu Sans** font, under a free licence (Bitstream Vera / DejaVu) that allows embedding and redistribution.
