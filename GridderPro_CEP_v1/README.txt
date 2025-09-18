Creative Forge – Gridder Pro (CEP Extension)
===========================================

Install (development mode)
--------------------------
1. Copy the entire `GridderPro_CEP_v1` folder into the CEP extensions directory for your platform.
   - **macOS:** `/Library/Application Support/Adobe/CEP/extensions` (system-wide) or `~/Library/Application Support/Adobe/CEP/extensions` (per user).
   - **Windows:** `C:\Program Files (x86)\Common Files\Adobe\CEP\extensions` (system-wide) or `%APPDATA%\Adobe\CEP\extensions` (per user).
2. Enable debug extensions by setting the `PlayerDebugMode` flag for CSXS 11.
   - **macOS:** `defaults write com.adobe.CSXS.11 PlayerDebugMode 1`
   - **Windows:** add a string value `PlayerDebugMode` = `1` under `HKEY_CURRENT_USER\Software\Adobe\CSXS.11`.
3. Restart Adobe Illustrator (versions 27.0 through 30.99 supported).

Opening the panel
-----------------
* Illustrator ➜ **Window → Extensions (Legacy) → Gridder Pro**

Quick start
-----------
1. Choose **Isometric** or **Ratio (Fractal)** from the System menu.
2. For Isometric grids, enter the spacing and enable the desired line families (0°, 30°, 150°).
3. For Ratio grids, pick Fibonacci or enter a custom numeric sequence and set repeat counts for X/Y.
4. Set the artboard scope (active/all/selected) and choose the construction layer and stroke width.
5. Use **Preview** (auto-debounced) to visualise the grid, then **Apply** to commit paths or guides.
6. **Clear Preview** removes the temporary preview layer.

Known limits
------------
* Illustrator treats points and pixels equivalently; mm/cm/in conversions are resolved in the host script.
* The extension guards against generating more than 15,000 lines per operation. Reduce repeats or increase spacing if you hit the limit.
* Stroke width defaults to 0.25 pt. Adjust the "Stroke width" field before applying if you require a different construction weight.

Packaging notes
---------------
* For distribution, package the folder into a ZXP and sign it with Adobe's `ZXPSignCmd` (or a compatible signer) targeting the `CSXS/manifest.xml` bundle id `com.creativeforge.gridderpro`.
* Update the manifest version as needed before signing, and ensure the certificate trusted by your install base is used.
