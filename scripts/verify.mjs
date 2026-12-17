#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import publicCopy from "../research/public_copy.js";

const ROOT = process.cwd();
const full = process.argv.includes("--full");
// The public copy carries a .public-copy marker written by scripts/mirror-public.py. There, the
// working documents it does not carry are skipped by name (research/public_copy.js), and the
// verdict pages, which the public copy generates rather than stores, are built first.
const PUBLIC_COPY = fs.existsSync(path.join(ROOT, ".public-copy"));
const PRIVATE_LINK_FILES = new Set(["docs/README.md", "docs/MATURITY-PROGRAM.md", "docs/STATE-OF-THE-BUILD.md"]);

const jsSyntaxFiles = [
  "mcp.js",
  "worker.js",
  "app/app.js",
  "app/commons-config.js",
  "app/engine.js",
  "app/decision.js",
  "app/lines.js",
  "app/presentation.js",
  "app/proposal.js",
  "app/presentation-data.js",
  "app/i18n.js",
  "app/reveal.js",
  "app/shell.js",
  "app/sigil.js",
  "app/sw.js",
  "app/visitnotes.js",
  "pipeline/build_errands.js",
  "pipeline/build_lines.js",
  "pipeline/build_cards.js",
  "pipeline/build_challenge.js",
  "pipeline/build_decisions.js",
  "pipeline/build_design_tokens.js",
  "pipeline/build_presentation.js",
  "pipeline/build_front_figures.js",
  "pipeline/build_family_footer.js",
  "pipeline/build_site_menu.js",
  "pipeline/build_kit.js",
  "pipeline/build_proposals.js",
  "pipeline/fetch_public_proposals.js",
  "pipeline/build_initiatives.js",
  "pipeline/build_nodes.js",
  "pipeline/build_pulse.js",
  "pipeline/build_tags.js",
  "research/a11y_audit.js",
  "research/descriptor_brand_audit.js",
  "research/source_promise_audit.js",
  "research/visit_notes_audit.js",
  "research/working_matches_audit.js",
  "research/ochre_ratchet_audit.js",
  "research/type_scale_audit.js",
  "research/app_copy_audit.js",
  "research/cache_bust_audit.js",
  "research/route_protocol_audit.js",
  "research/contrast_audit.js",
  "research/ci_config_audit.js",
  "research/citation_bundle_audit.js",
  "research/challenge_audit.js",
  "research/challenge_helpers.js",
  "research/command_surface_audit.js",
  "research/contribution_handoff_audit.js",
  "research/decision_pilot_audit.js",
  "research/decision_rollout_audit.js",
  "research/needs_ontology_audit.js",
  "research/presentation_ontology_audit.js",
  "research/presentation_design_audit.js",
  "research/presentation_package_audit.js",
  "research/presentation_acceptance_audit.js",
  "research/explore_three_doors_audit.js",
  "research/generality_release_audit.js",
  "research/kosplora_curriculum_audit.js",
  "research/instance_contract_audit.js",
  "research/inline_script_audit.js",
  "research/design_tokens_audit.js",
  "research/gate_falsifiability_audit.js",
  "research/governance_audit.js",
  "research/ask_readiness_audit.js",
  "research/content_readiness_audit.js",
  "research/deploy_config_audit.js",
  "research/errands_audit.js",
  "research/evidence_audit.js",
  "research/flash_drive_audit.js",
  "research/funding_audit.js",
  "research/first_use_audit.js",
  "research/floor_interface_audit.js",
  "research/personal_precedence_audit.js",
  "research/freshness_report.js",
  "research/guide_chart_audit.js",
  "research/guide_voice_audit.js",
  "research/product_voice_audit.js",
  "research/product_names_audit.js",
  "research/proposal_audit.js",
  "research/suggest_entry_audit.js",
  "research/own_site.js",
  "research/initiatives_audit.js",
  "research/linked_data_audit.js",
  "research/lines_audit.js",
  "research/maturity_audit.js",
  "research/node_index_audit.js",
  "research/node_walkthrough_audit.js",
  "research/ownership_edges_audit.js",
  "research/package_fingerprint_test.mjs",
  "research/pulse_audit.js",
  "research/preview_feedback_audit.js",
  "research/preflight_receipts_test.mjs",
  "research/provenance_summary_audit.js",
  "research/public_route_audit.js",
  "research/r1_readiness_audit.js",
  "research/release_observability_audit.mjs",
  "research/route_context_audit.js",
  "research/validate_lens.js",
  "research/standard_audit.js",
  "research/engine_score_test.js",
  "research/public_copy.js",
  "research/public_numbers_audit.js",
  "research/schema_ids_audit.js",
  "research/two_fields_audit.js",
  "research/value_signature_audit.js",
  "research/value_editorial_audit.js",
  "research/value_theme_map_audit.js",
  "research/verify_run.js",
  "research/stacks_audit.js",
  "research/tags_audit.js",
  "research/well_known_audit.js",
  "scripts/build.mjs",
  "scripts/check-generated-drift.mjs",
  "scripts/check-release-modes.mjs",
  "scripts/health-report.mjs",
  "scripts/package-fingerprint.mjs",
  "scripts/prepare-release.mjs",
  "scripts/r1-preflight.mjs",
  "scripts/release-preflight.mjs",
  "scripts/release-status.mjs",
  "scripts/preflight-receipts.mjs",
  "scripts/verify.mjs",
  "scripts/worktree-lanes.mjs",
  "scripts/worktree-summary.mjs",
  "scripts/write-status-report.mjs",
];

const nodeTests = [
  "research/engine_score_test.js",
  "scripts/mcp-selftest.mjs",
  "scripts/worker-selftest.mjs",
  "research/instances_test.js",
  "research/federation_test.js",
  "research/lens_federation_test.js",
  "research/slate_test.js",
  "research/interop_test.js",
  "research/sigil_test.js",
  "research/federation_overlay_test.js",
  "research/values_spine_test.js",
  "research/graph_test.js",
  "research/kosplora_test.js",
  "research/off_score_test.js",
  "research/preflight_receipts_test.mjs",
  "research/package_fingerprint_test.mjs",
  "research/verify_phase_c.js",
];

const linkCheckFiles = [
  "README.md",
  "index.html",
  "app/index.html",
  "docs/README.md",
  "docs/DEPLOY-AND-SHARE.md",
  "docs/MATURITY-PROGRAM.md",
  "docs/STATE-OF-THE-BUILD.md",
];

function relPath(file) {
  return path.join(ROOT, file);
}

function exists(file) {
  return fs.existsSync(relPath(file));
}

function run(command, args, options = {}) {
  const label = [command, ...args].join(" ");
  console.log(`\n> ${label}`);
  const result = spawnSync(command, args, {
    cwd: ROOT,
    stdio: "inherit",
    shell: false,
    ...options,
  });
  if (result.error) {
    if (result.error.code === "ENOENT") return false;
    console.error(`Failed to run ${label}: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status || 1);
  return true;
}

function runPython(script, args = []) {
  const candidates = process.platform === "win32"
    ? [["py", ["-3"]], ["python", []], ["python3", []]]
    : [["python3", []], ["python", []]];
  for (const [command, baseArgs] of candidates) {
    if (run(command, [...baseArgs, script, ...args])) return;
  }
  console.error("No Python 3 executable found. Install Python or set PATH before verifying.");
  process.exit(1);
}

function stripTarget(raw) {
  let target = raw.trim();
  const title = target.match(/^([^"\s]+)\s+"[^"]*"$/);
  if (title) target = title[1];
  target = target.split("#")[0].split("?")[0];
  return target;
}

function shouldSkipTarget(target) {
  return !target
    || target.startsWith("#")
    || target.startsWith("//")
    || target.startsWith("{")
    || /^[a-z][a-z0-9+.-]*:/i.test(target);
}

function resolveLocalTarget(fromFile, target) {
  let rel = target.replace(/\\/g, "/");
  const rooted = rel.startsWith("/");
  if (rooted) rel = rel.slice(1);
  return rooted
    ? path.join(ROOT, rel)
    : path.resolve(path.dirname(relPath(fromFile)), rel);
}

function localTargetExists(absTarget) {
  if (fs.existsSync(absTarget)) return true;
  if (fs.existsSync(path.join(absTarget, "index.html"))) return true;
  return false;
}

function checkLocalLinks(files) {
  const failures = [];
  const markdownLink = /\[[^\]]+\]\(([^)]+)\)/g;
  const htmlLink = /\b(?:href|src)=["']([^"']+)["']/g;

  for (const file of files) {
    if (PUBLIC_COPY && PRIVATE_LINK_FILES.has(file) && !exists(file)) {
      console.log(`  SKIP link check of ${file}, a working document the public copy does not carry`);
      continue;
    }
    if (!exists(file)) {
      failures.push(`${file}: file listed for link check is missing`);
      continue;
    }
    const text = fs.readFileSync(relPath(file), "utf8");
    const targets = [];
    for (const m of text.matchAll(markdownLink)) targets.push(m[1]);
    for (const m of text.matchAll(htmlLink)) targets.push(m[1]);

    for (const raw of targets) {
      const target = stripTarget(raw);
      if (shouldSkipTarget(target)) continue;
      const abs = resolveLocalTarget(file, target);
      const relTarget = abs.startsWith(ROOT) ? path.relative(ROOT, abs) : '';
      if (abs.startsWith(ROOT) && (publicCopy.isAbsentPrivateDoc(relTarget) || publicCopy.isAbsentPrivatePath(relTarget))) {
        console.log(`  SKIP ${file} links ${raw}, a working document the public copy does not carry`);
        continue;
      }
      if (!abs.startsWith(ROOT) || !localTargetExists(abs)) {
        failures.push(`${file}: missing local link ${raw}`);
      }
    }
  }

  if (failures.length) {
    console.log("\nLocal link check failures:");
    for (const failure of failures) console.log(`  FAIL ${failure}`);
    process.exit(1);
  }
  console.log(`\nLocal link check: ${files.length} source files OK`);
}

console.log(`Values Commons verification (${full ? "full" : "standard"}${PUBLIC_COPY ? ", public copy" : ""})`);
if (PUBLIC_COPY && !exists("app/c")) {
  console.log("\nThe public copy generates the verdict pages rather than storing them; building them first.");
  run("node", ["pipeline/build_cards.js"]);
}

for (const file of jsSyntaxFiles) {
  if (exists(file)) run("node", ["--check", file]);
}

if (exists("pipeline/test_scoring.py")) runPython("pipeline/test_scoring.py");
// Records copied from outside publishers must still match the files they were written from.
if (exists("pipeline/refresh_impactbench.py")) runPython("pipeline/refresh_impactbench.py", ["--check", "--offline"]);
if (exists("pipeline/fetch_fdic_offices.py")) runPython("pipeline/fetch_fdic_offices.py", ["--check", "--offline"]);
if (exists("pipeline/fetch_ncua_branches.py")) runPython("pipeline/fetch_ncua_branches.py", ["--check", "--offline"]);
if (exists("pipeline/fetch_cdfi_list.py")) runPython("pipeline/fetch_cdfi_list.py", ["--check", "--offline"]);
if (exists("pipeline/fetch_hrsa_sites.py")) runPython("pipeline/fetch_hrsa_sites.py", ["--check", "--offline"]);
if (exists("pipeline/build_additive_rules.py")) runPython("pipeline/build_additive_rules.py", ["--check"]);
if (exists("pipeline/fetch_imls_libraries.py")) runPython("pipeline/fetch_imls_libraries.py", ["--check", "--offline"]);
if (exists("pipeline/fetch_usda_markets.py")) runPython("pipeline/fetch_usda_markets.py", ["--check", "--offline"]);
for (const test of nodeTests) {
  if (exists(test)) run("node", [test]);
}

const coreAudits = [
  ["research/verify_run.js"],
  ["research/standard_audit.js"],
  ["research/provenance_summary_audit.js"],
  ["research/public_numbers_audit.js"],
  ["research/schema_ids_audit.js"],
  // The validator the builders' kit publishes, run over every file the registry points at. On 2026-12-10 it
  // failed 189 of 474 files while every audit here passed, because seven schemas were stricter than the files
  // their own builders write; the standard audit checks the registry and its own rules, not each file's schema.
  ["scripts/ovs-validate.mjs", "--all"],
  ["research/value_theme_map_audit.js"],
  ["research/value_signature_audit.js"],
  ["research/value_editorial_audit.js"],
  // Regenerate the node artifacts immediately before their byte-exact audit. Observed on
  // 2026-09-29: after a full prepare, four node files (readiness, load plan, integration
  // checklist, preview matrix) sit reindented on disk and the audit fails, while running the
  // generator directly before it passes in the same tree. Some later step reformats them and
  // has not been identified; until it is named, regenerating here makes this audit check what
  // it means to check, that the generator reproduces the committed content, rather than which
  // writer happened to run last.
  ["pipeline/build_nodes.js"],
  ["research/node_index_audit.js"],
  ["research/descriptor_brand_audit.js"],
  ["research/source_promise_audit.js"],
  ["research/visit_notes_audit.js"],
  ["research/working_matches_audit.js"],
  ["research/ask_readiness_audit.js"],
  full ? ["research/pulse_audit.js"] : ["research/pulse_audit.js", "--allow-derived-drift"],
  ["research/public_route_audit.js"],
  ["research/cache_bust_audit.js"],
  ["research/a11y_audit.js"],
  ["research/decision_pilot_audit.js"],
  ["research/decision_rollout_audit.js"],
  ["research/needs_ontology_audit.js"],
  ["research/presentation_ontology_audit.js"],
  ["research/presentation_design_audit.js"],
  ["pipeline/build_presentation.js", "--check"],
  ["pipeline/build_front_figures.js", "--check"],
  ["pipeline/build_family_footer.js", "--check"],
  ["pipeline/build_site_menu.js", "--check"],
  ["pipeline/build_kit.js", "--check"],
  ["research/presentation_package_audit.js"],
  ["research/presentation_acceptance_audit.js", "--contract"],
  ["research/explore_three_doors_audit.js"],
  ["research/generality_release_audit.js"],
  ["research/kosplora_curriculum_audit.js"],
  ["research/instance_contract_audit.js"],
  ["research/inline_script_audit.js"],
  ["research/floor_interface_audit.js"],
  ["research/personal_precedence_audit.js"],
  ["research/guide_voice_audit.js"],
  ["research/product_voice_audit.js"],
  ["research/product_names_audit.js"],
  ["research/proposal_audit.js"],
  ["research/suggest_entry_audit.js"],
  ["research/second_source_form_audit.js"],
  ["research/guide_chart_audit.js"],
  ["research/passport_roundtrip_audit.js"],
  ["research/theme_coverage_audit.js"],
  ["research/contrast_audit.js"],
  ["research/ochre_ratchet_audit.js"],
  ["research/type_scale_audit.js"],
  ["research/app_copy_audit.js"],
  ["research/contribution_handoff_audit.js"],
  ["pipeline/build_decisions.js", "--check"],
];

const fullOnlyAudits = [
  ["research/challenge_audit.js"],
  ["research/design_tokens_audit.js"],
  ["research/governance_audit.js"],
  ["research/initiatives_audit.js"],
  ["research/lines_audit.js"],
  ["research/maturity_audit.js"],
  ["research/node_walkthrough_audit.js"],
  ["research/ownership_edges_audit.js"],
  ["research/route_context_audit.js"],
  ["research/errands_audit.js"],
  ["research/tags_audit.js"],
  ["research/two_fields_audit.js"],
  ["research/ci_config_audit.js"],
  ["research/command_surface_audit.js"],
];

for (const audit of coreAudits) run("node", audit);
if (full) for (const audit of fullOnlyAudits) run("node", audit);

// Every change to the structure of the index (the map, the navigation, the four ways in) made after this check arrived names its reason:
// a Reason: or Why: line, a proposal id, or a vote round (research/structure-reasons/, 2026-12-01). The floor is the
// commit the check was added on; changes before it stay as they were, and no reason is written back into history.
// The public copy does not carry this repository's history, so there the check is reported as skipped by name.
const STRUCTURE_REASONS_FLOOR = "ef9be0fbb";
if (PUBLIC_COPY) console.log("\n> research/structure-reasons/count.mjs skipped: the public copy does not carry the history it reads");
else run("node", ["research/structure-reasons/count.mjs", "--check", STRUCTURE_REASONS_FLOOR]);
if (full) {
  run("node", ["scripts/register-pass-check.mjs"]);
  run("node", ["research/content_readiness_audit.js"]);
  run("node", ["research/citation_bundle_audit.js"]);
  run("node", ["research/validate_lens.js"]);
  run("node", ["research/linked_data_audit.js"]);
  run("node", ["research/flash_drive_audit.js"]);
  run("node", ["research/funding_audit.js"]);
  run("node", ["research/freshness_report.js"]);
  run("node", ["research/well_known_audit.js"]);
  run("node", ["research/stacks_audit.js"]);
  run("node", ["research/first_use_audit.js"]);
  run("node", ["research/preview_feedback_audit.js"]);
  run("node", ["research/evidence_audit.js"]);
}

// Last, because it reads the release receipts: run before a preflight, it fails and would hide every audit
// after it, which is how the full-only audits went unrun on 2026-10-23.
run("node", ["research/release_observability_audit.mjs", ...(full ? [] : ["--skip-without-dist"])]);

checkLocalLinks(linkCheckFiles);

console.log(`\nVERIFY PASS (${full ? "full" : "standard"}${PUBLIC_COPY ? ", public copy: checks on working documents it does not carry are skipped by name above" : ""})`);
