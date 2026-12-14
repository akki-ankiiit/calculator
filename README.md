# Adhikar product calculator

Independent React + Vite project for grout and tile adhesive estimates. The local catalogue, fonts, packaging photos, 3D models and calculation tests are included. No login, API, database, spreadsheet or other repository is required to run it.

## Run locally

Use Node.js 22.13+ or 24 LTS with npm. From this folder:

```sh
npm ci
npm run dev
```

Open http://localhost:5193/ to choose a material, http://localhost:5193/#grout for grout, http://localhost:5193/#adhesive for adhesive, or http://localhost:5193/?lang=hi for Hindi. The calculator starts in light mode. The header theme switch and saved grout estimates use this browser's local storage. Advanced options include wastage and optional grout density in kg/L. Without a density, the calculator uses workbook joint geometry and wastage to estimate litres. A data-sheet density entered by the user enables a project-specific pack count and is recorded with the estimate, never as verified catalogue data.

## Test and deploy

```sh
npm test
npm run build
npm run preview
```

The build type-checks the TypeScript calculation engine and outputs a static site in `dist/`. On a Git-connected static host, use `npm run build` and publish `dist`. Relative asset paths support deployment under a repository subdirectory. Use HTTPS for clipboard and native sharing features.

## Product data

- `src/ProductCalculator.jsx` is the React entry point. `src/data/products.js` contains only calculator products. Local product media is under `public/assets/`.
- K50, K60, K80 and K90 have provisional adhesive rates. Confirm the rates before using them for orders. Bondure products require a catalogue entry with `brand: "Bondure"`, `packSizes` in kg, and `coverage` containing a positive `kgPerSqmPerMm` and `verified: true`.
- Kamdhenu Tile Grout comes in 1 kg bags and Kamdhenu Infinia Epoxy in 1 kg or 5 kg kits. Both await verified density. To enable automatic pack counts, provide an approved `groutConfig` in the catalogue with `verificationStatus: "verified"`, `calculationMethod: "mykl-reference"`, `densityKgPerM3`, `packSizesKg`, `category`, and `packagingLabel`. Epoxy packs must be complete usable kits. Add `minJointWidthMm`, `maxJointWidthMm`, `colours`, and `technicalDataSource` when supplied. See `src/lib/calculators/groutProducts.js`.
- In development, **Try workbook example** uses a separate reference product. The example is excluded from production. For 1,000 sq ft with 10% wastage, the reference case needs 13.98 kg, or three 5 kg kits.
- `src/lib/calculators/grout.ts` implements the MYKL June16 Sheet1 calculation. The regression tests use cached values from the workbook, including square feet and running metres/feet. Wastage reduces coverage before rounding up the purchase quantity.

## Push to a new GitHub repository

Create an empty repository on GitHub. If you extracted the ZIP, first run `git init -b main`, `git add .`, and `git commit -m "Initial calculator project"`. In the original local repository the initial commit is already present. Replace `YOUR-USERNAME` below:

```sh
git remote add origin https://github.com/YOUR-USERNAME/adhikar-calculator.git
git push -u origin main
```

`node_modules/`, `dist/` and local environment files are ignored. Commit the lockfile with dependency changes.
