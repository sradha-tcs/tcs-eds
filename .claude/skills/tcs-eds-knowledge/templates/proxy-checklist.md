# Proxy extension checklist

Proxy: `proxy-<name>`  Change: add field / exclude Adobe field / template default / runtime behaviour

- [ ] Approval for the property recorded (who, when). Name not used by Adobe (it is persisted).
- [ ] Adobe files untouched: `models/_<name>.json`, `scripts/aem.js` (`CORE-01`).
- [ ] Field added after the Adobe reference in `proxy-<name>.model.json` (section: in the `proxy-section` model).
- [ ] Manifest updated (`blocks/tcs-proxy/shared/upstream-manifest.json`): `tcsExtensions`; or `derivedModels` + `adobeFieldExclusions` + `definitionModels`; or `adobeFieldOverrides` (display keys only); or `definitionTemplateDefaults`; `runtimeFiles` if JS/CSS added.
- [ ] Section only: `section-config.js` (options, default), `resolveSectionConfig`, `enhanceSection`, `proxy-section.css` in sync (section validator checks).
- [ ] Existing content considered: which nodes keep the old model/dialog; no content migration without approval.
- [ ] Runtime hook (if any) wired in both `scripts/scripts.js` `decorateMain` and `scripts/editor-support.js`.
- [ ] `npm run build:json` (both validators, counts), `npm run lint`.
- [ ] `npm run compare:proxy-models -- --ref main`: no new conflicts.
- [ ] Regression row for the component (`blocks/tcs-proxy/shared/README.md`), both section models if section.
- [ ] Proxy README + `proxy-overlays.md` / `section-development.md` + catalog notes + `CHANGELOG.md` updated.
- [ ] No commit/push/PR without approval.
